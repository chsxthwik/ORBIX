// ORBIX local server: static UI, JSON API and one SSE event stream. Binds to 127.0.0.1 only; everything except
// /api/ping and the OpenRouter sign-in callback needs the per-launch token cookie.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { ROOT, VERSION, log, uid, safeLink } from './util.mjs';
import { Backend, runProc, isWinPath } from './backend.mjs';
import { AgentProc } from './engine/proc.mjs';
import { HarnessProc } from './harness/proc.mjs';
import { Machines, receiveFiles, openTeleport } from './cloud.mjs';
import { Ptys } from './pty.mjs';
import { AgentRegistry, isAgentId, cleanCustomAgent } from './harness/registry.mjs';
import { mcpRoutes } from './engine/mcp.mjs';
import { DATA_DIR } from './store.mjs';
import { Automations } from './automations.mjs';
import { findDevServers } from './devservers.mjs';
import { discoverSkills, parseFrontmatter, saveSkill, trashSkill } from './engine/skills.mjs';
import { EngineConfig, listAgentSessions, deleteAgentSessions, listTrash, restoreFromTrash, emptyTrash, renameAgentSession, isAgentSessionPath, appendEntry, closeSession, createSession } from './engine/store.mjs';
import { modelChoice } from './engine/proc-models.mjs';
import { clientFor, LIST_TIMEOUT } from './engine/providers.mjs';
import * as oauth from './engine/oauth.mjs';
import * as pkce from './engine/oauth-pkce.mjs';
import { webSearch } from './engine/websearch.mjs';
import { detectCheck } from './engine/verify.mjs';
import { userInstructionsPath, projectRules } from './engine/context.mjs';
import { analytics, profile } from './analytics.mjs';
import { readHooksFile, listHooks, userHooksPath, projectHooksPath, hooksTrusted } from './engine/hooks.mjs';
import { collect as collectDiagnostics } from './diagnostics.mjs';
import * as fsapi from './fsapi.mjs';
import * as gitapi from './gitapi.mjs';
import * as projectapi from './project.mjs';
import { RunController, runRoutes } from './runctl.mjs';
import { openExternal } from './launcher.mjs';
import { ConversationSearch } from './conversation-search.mjs';
import { portableTranscript, TRANSCRIPT_MAX_BYTES } from '../web/js/portable-transcript.mjs';

export { VERSION };

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};

/** extension_ui_request methods that wait for an answer (the rest are notifications). */
const ASK_METHODS = new Set(['select']);

/** Keep `open` (id -> request) in step with a session's events: questions it asks, cancels, and a finished turn. */
export function trackOpenUi(open, ev) {
  if (ev.type === 'extension_ui_request') {
    if (ASK_METHODS.has(ev.method) && ev.id != null) open.set(ev.id, ev);
    else if (ev.method === 'cancel') open.delete(ev.targetId);
  } else if (ev.type === 'agent_end' && ev.isTerminal !== false) open.clear();
}

const CSP = [
  "default-src 'self'",
  "img-src 'self' data: blob:",
  "media-src data:",
  "style-src 'self'",
  "script-src 'self'",
  "connect-src 'self'",
  // The side panel's Browser tab previews web apps running on this computer, and nothing else.
  "frame-src http://localhost:* http://127.0.0.1:*",
  "worker-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');
// In the Windows app the Browser tab is a <webview> that may show any web page (locked down in electron/browser.mjs);
// a web browser gets frames from this computer only.
// Electron's <webview> adds one style to its shadow root, ":host { display: flex; }": allowed by its hash, nothing else.
const CSP_DESKTOP = CSP.replace('frame-src http://localhost:* http://127.0.0.1:*', 'frame-src http: https:').replace("style-src 'self'", "style-src 'self' 'sha256-XNfYdUW7S7AWSxlvq47SGsGIxvvzKwvUGdsFQQ/zXf4='");
/** The desktop window loads the interface from orbix://app/ (no HTTP): the same policy as the app window before. */
export const DESKTOP_CSP = CSP_DESKTOP;
const cspFor = (req) => (/\bElectron\//.test(req?.headers['user-agent'] || '') ? CSP_DESKTOP : CSP);

/** On every response: no sniffing, no framing, no referrer, and no use of our responses by other origins. */
const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'cross-origin-resource-policy': 'same-origin',
};

/** Strip bulky, UI-irrelevant fields from a model descriptor. */
export function slimModel(m) {
  if (!m) return m;
  return {
    id: m.id,
    provider: m.provider,
    name: m.name,
    reasoning: !!m.reasoning,
    input: m.input,
    contextWindow: m.contextWindow,
    maxTokens: m.maxTokens,
    cost: m.cost,
    // canOff: false for a model that always thinks (no Off in the menu); default: the level it starts at.
    thinking: m.thinking ? { efforts: m.thinking.efforts, mode: m.thinking.mode, canOff: m.thinking.canOff !== false, default: m.thinking.default } : undefined,
  };
}

function shapeResponse(type, res) {
  if (!res.data) return res;
  if (type === 'get_state') return { ...res, data: { ...res.data, model: slimModel(res.data.model) } };
  if (type === 'get_available_models') return { ...res, data: { ...res.data, models: (res.data.models || []).map(slimModel) } };
  return res;
}

const BOOT = Date.now().toString(36); // part of every static file's ETag

/**
 * "Windows 11 Pro (build 26100)" for Settings → About; empty when the system will not say. Windows 11 still calls
 * itself Windows 10 in the registry name os.version() reads, so the build number decides (22000 and up is 11).
 */
export function osName(version = os.version(), release = os.release()) {
  try {
    const [major, , build] = String(release).split('.').map(Number);
    let name = String(version || '').trim();
    if (major === 10 && build) name = name.replace(/^Windows 1[01]\b/, build >= 22000 ? 'Windows 11' : 'Windows 10');
    return build ? `${name} (build ${build})`.trim() : name;
  } catch {
    return '';
  }
}

/** Windows showing the conversation list refresh it (a conversation moved away). */
function loadSessionsHint(s) {
  s.broadcast({ g: 'sessions' });
}

export class AppServer {
  constructor({ store, token, webRoot = path.join(ROOT, 'web'), assetsRoot = path.join(ROOT, 'assets') }) {
    this.store = store;
    this.token = token;
    this.webRoot = webRoot;
    this.assetsRoot = assetsRoot;
    this.backend = new Backend(store.data.backend);
    this.engineCfg = new EngineConfig();
    // Other agent CLIs a conversation can run on (Claude Code, Codex, OpenCode, ACP agents): see harness/.
    this.agents = new AgentRegistry({ backend: this.backend, config: this.engineCfg });
    this.conversationSearch = new ConversationSearch(() => listAgentSessions(this.backend));
    this.agentView = [];
    // Other ORBIX servers you run (ORBIX Cloud), and moving conversations to them: see cloud.mjs.
    this.machines = new Machines(this);
    // The Terminal under the conversation: real shells on a pty, several per project (pty.mjs).
    this.ptys = new Ptys({ backend: this.backend, emit: (m) => this.broadcast(m) });
    this.procs = new Map();
    this.resuming = new Map();
    this.clients = new Set();
    this.listeners = new Set(); // in-process subscribers to every event (the desktop window)
    this.envInfo = {};
    this.envReady = Promise.resolve();
    this.pendingUpdates = new Map();
    this.onQuit = null;
    this.server = http.createServer((req, res) => this.handle(req, res).catch((e) => this.fail(res, e)));
    this.server.keepAliveTimeout = 5000;
    this.runs = new RunController(this);
    // Automations: prompts sent on a schedule, each as a new conversation in its project.
    this.automations = new Automations({
      start: (a) => this.startAutomation(a),
      alive: (id) => {
        const p = this.procs.get(id);
        return !!p && (p.streaming || p.pendingAsk?.size > 0 || p.openUi?.size > 0);
      },
    });
    this.routes = this.buildRoutes();
    setInterval(() => this.heartbeat(), 15000).unref();
  }

  /**
   * Listen on `host` (127.0.0.1 unless a self-hosted server is told otherwise). `allowHosts`: the names a server
   * reached from other machines answers to ("orbix.example.com", "vps:47821"); anything else is refused (DNS rebinding).
   */
  listen(port, { host = '127.0.0.1', allowHosts = [], remote = false } = {}) {
    return new Promise((resolve, reject) => {
      const onErr = (e) => reject(e);
      this.server.once('error', onErr);
      this.server.listen(port, host, () => {
        this.server.off('error', onErr);
        this.port = this.server.address().port;
        this.hosts = new Set([`127.0.0.1:${this.port}`, `localhost:${this.port}`, ...allowHosts.map((x) => String(x).toLowerCase().trim()).filter(Boolean)]);
        // A self-hosted server (headless.mjs) is reached by other machines: it also takes the token as a bearer
        // token. The app's own server takes only its cookie.
        this.remote = remote || host !== '127.0.0.1' || allowHosts.length > 0;
        this.begin();
        resolve(this.port);
      });
    });
  }

  /** First-run backend choice, then a check that it is reachable. Runs after listen(); /api/state waits for it. */
  startEnv() {
    this.envReady = this.store
      .autodetect(this.backend)
      .catch((e) => log('autodetect failed', e))
      .then(() => this.refreshEnv());
    // Which agent CLIs are installed: found in the background, then every window hears it.
    this.envReady.then(() => this.refreshAgents()).then(() => this.broadcast({ g: 'engine', engine: this.engineView() }));
    return this.envReady;
  }

  async refreshEnv() {
    try {
      this.backend.update(this.store.data.backend);
      const p = await this.backend.probe();
      const unreachable = this.backend.isWsl && !p.home;
      this.envInfo = unreachable ? { error: `Can’t reach the WSL distribution "${this.backend.distro}". Make sure it’s installed and can start.` } : {};
    } catch (e) {
      this.envInfo = { error: e.message };
    }
  }

  async shutdown() {
    log('shutdown');
    this.automations.stop();
    await Promise.all([...this.procs.values()].map((p) => p.stop(2500).catch(() => {})));
    for (const c of this.clients) {
      try {
        c.end();
      } catch {}
    }
    pkce.closeAll(); // sign-in callback servers
    this.ptys.closeAll();
    if (this.server.listening) this.server.close();
    this.callbackServer?.close();
  }

  broadcast(msg) {
    // The desktop window hears events over IPC (electron/main.mjs adds itself here); browsers over /api/events.
    if (this.listeners) for (const fn of this.listeners) fn(msg);
    if (!this.clients.size) return;
    const data = `data: ${JSON.stringify(msg)}\n\n`;
    for (const c of this.clients) {
      if (c.writableLength > 16 * 1024 * 1024) {
        this.clients.delete(c);
        c.destroy();
        continue;
      }
      c.write(data);
    }
  }
  heartbeat() {
    for (const c of this.clients) c.write(': ping\n\n');
  }
  /** Start one automation: a new conversation in its project, named after it, with its prompt sent. Returns the proc id. */
  async startAutomation(a) {
    const proc = await this.startProc({ workspace: a.project, model: a.model || undefined });
    proc.automation = a.id;
    await proc.request({ type: 'prompt', message: a.prompt });
    // The conversation file exists once the first message is saved; then it takes the automation's name.
    for (let i = 0; i < 50 && !proc.session; i++) await new Promise((r) => setTimeout(r, 100));
    if (proc.session) await proc.request({ type: 'set_session_name', name: a.name }).catch(() => {});
    this.broadcastProcs();
    return proc.id;
  }

  procList() {
    return [...this.procs.values()].map((p) => ({ automation: p.automation || '', id: p.id, workspace: p.workspace, title: p.title || '', streaming: p.streaming, turnStartedAt: p.streaming ? p.run?.startedAt || null : null, startedAt: p.startedAt, resume: p.opts.resume || null, file: p.session?.file || null, waiting: p.pendingAsk?.size > 0 || p.openUi?.size > 0, worktree: p.worktreeView?.() || null, run: p.runId || '' }));
  }
  broadcastProcs() {
    this.broadcast({ g: 'procs', procs: this.procList() });
  }

  flushUpdates(id) {
    const m = this.pendingUpdates.get(id);
    if (!m) return;
    clearTimeout(m.timer);
    this.pendingUpdates.delete(id);
    for (const ev of m.events.values()) this.broadcast({ p: id, e: ev });
  }

  forward(id, ev) {
    // Coalesce high-frequency snapshot events: each carries the full state, so only the latest matters.
    if (ev.type === 'message_update' || ev.type === 'tool_execution_update') {
      let m = this.pendingUpdates.get(id);
      if (!m) {
        m = { events: new Map(), timer: setTimeout(() => this.flushUpdates(id), 40) };
        this.pendingUpdates.set(id, m);
      }
      const key = ev.type + ':' + (ev.toolCallId || ev.assistantMessageEvent?.contentIndex || '');
      const slim = ev.type === 'message_update' && ev.assistantMessageEvent?.partial ? { ...ev, assistantMessageEvent: stripPartial(ev.assistantMessageEvent) } : ev;
      // A *_start/_end event must never be dropped by a later delta: deliver them immediately.
      const t = ev.assistantMessageEvent?.type || '';
      if (ev.type === 'message_update' && !/_delta$/.test(t)) {
        this.flushUpdates(id);
        this.broadcast({ p: id, e: slim });
        return;
      }
      m.events.set(key, slim);
      return;
    }
    this.flushUpdates(id);
    let out = ev;
    if (ev.type === 'agent_end') {
      const { messages, ...rest } = ev;
      out = { ...rest, messageCount: Array.isArray(messages) ? messages.length : 0 };
    }
    this.broadcast({ p: id, e: out });
  }

  async startProc({ workspace, resume, model, noSession, branch, worktree: given }) {
    if (!workspace) throw new Error('A workspace folder is required');
    // Two agents appending to one saved conversation would interleave it. A conversation still starting counts as
    // open: two quick opens (a double-click) would otherwise both pass this check before either is listed.
    if (resume && (this.resuming.has(resume) || [...this.procs.values()].some((p) => p.opts.resume === resume || p.session?.file === resume))) {
      throw Object.assign(new Error('That conversation is already open in another tab.'), { status: 409 });
    }
    if (!resume) return this._startProc({ workspace, resume, model, noSession, branch, worktree: given });
    const starting = this._startProc({ workspace, resume, model, noSession, branch, worktree: given });
    this.resuming.set(resume, starting);
    try {
      return await starting;
    } finally {
      this.resuming.delete(resume);
    }
  }

  async _startProc({ workspace, resume, model, noSession, branch, worktree: given }) {
    this.backend.update(this.store.data.backend);
    // "Separate branch": the session works in its own git worktree, on a new branch cut from the current commit.
    // `given`: a run continuing in the worktree it already has (no saved conversation to resume from).
    let worktree = given && !resume ? given : null;
    if (branch && !resume && !worktree) {
      const wt = await gitapi.worktreeAdd(this.backend, workspace);
      worktree = { repo: wt.repo, slug: wt.slug, path: wt.path, branch: wt.branch, base: wt.base, baseBranch: wt.baseBranch, source: workspace };
      workspace = wt.workspace;
      log('worktree added', wt.branch, wt.path);
    }
    const id = uid('p');
    const agent = this.agentFor(model, resume);
    const proc = agent
      ? new HarnessProc({ id, backend: this.backend, workspace, resume, model: model && model.includes('/') ? model.slice(model.indexOf('/') + 1) : undefined, noSession, config: this.engineCfg, worktree, agent, registry: this.agents })
      : new AgentProc({ id, backend: this.backend, workspace, resume, model, noSession, config: this.engineCfg, worktree });
    proc.cache = { commands: [] };
    // Questions waiting for the user (approvals, inputs): a window that reloads or reconnects gets them again.
    proc.openUi = new Map();
    proc.on('event', (ev) => {
      if (ev.type === 'available_commands_update') proc.cache.commands = ev.commands || [];
      trackOpenUi(proc.openUi, ev);
      this.forward(id, ev);
      if (ev.type === 'agent_start' || ev.type === 'agent_end' || ev.type === 'prompt_result') this.broadcastProcs();
    });
    proc.on('stderr', (line) => this.broadcast({ p: id, e: { type: 'stderr', line } }));
    proc.on('exit', (code, msg) => {
      this.flushUpdates(id);
      this.dropUnusedWorktree(proc);
      this.broadcast({ p: id, e: { type: 'proc_exit', code, message: msg || '', stderr: proc.stderrTail.slice(-15) } });
      this.procs.delete(id);
      this.broadcastProcs();
    });
    try {
      await proc.start();
    } catch (e) {
      try {
        await proc.stop(500);
      } catch {}
      if (worktree && !given) await gitapi.worktreeRemove(this.backend, worktree).catch((er) => log('worktree cleanup failed', er));
      throw e;
    }
    this.procs.set(id, proc);
    this.runs.adopt(proc); // a saved conversation that belongs to a run keeps recording into it
    this.broadcastProcs();
    return proc;
  }

  /** The skills the agent sees in project `ws` (with yours), or only yours without a project. */
  async skillsOf(ws) {
    const join = (root, rel) => (isWinPath(root) ? path.win32.join(root, rel) : path.posix.join(root, rel));
    if (!ws) return (await discoverSkills({ hostRoot: path.join(DATA_DIR, '.no-project'), displayRoot: '', join }).catch(() => [])).filter((k) => k.scope === 'user');
    return discoverSkills({ hostRoot: this.backend.hostPath(ws), displayRoot: ws, join }).catch(() => []);
  }

  async skillNamed(ws, name) {
    const k = (await this.skillsOf(String(ws || ''))).find((x) => x.name.toLowerCase() === String(name || '').toLowerCase());
    if (!k) throw Object.assign(new Error('That skill is no longer there'), { status: 404 });
    return k;
  }

  /** The agent CLI a new or reopened conversation runs on (null: ORBIX's own agent). */
  agentFor(model, resume) {
    let id = '';
    if (resume) {
      try {
        const head = fs.readFileSync(resume, 'utf8').split('\n', 1)[0];
        const h = JSON.parse(head);
        if (isAgentId(h.engine)) id = h.engine;
      } catch {}
    } else if (model && isAgentId(model.split('/')[0])) id = model.split('/')[0];
    if (!id) return null;
    const a = this.agents.get(id);
    if (!a) throw Object.assign(new Error(`This conversation runs on an agent that is no longer set up (${id}). Add it again in Settings → Agents.`), { status: 400 });
    return a;
  }

  /** Provider status for the UI, with the agent CLIs found on this computer. */
  engineView() {
    return { ...this.engineCfg.publicView(), agents: this.agentView };
  }

  async refreshAgents(force = false) {
    try {
      this.agentView = await this.agents.view(force);
    } catch (e) {
      log('agent detection failed', e);
    }
    return this.agentView;
  }

  /**
   * A branch session closed before anything was saved or changed (no conversation file, no edit, no commit): its
   * worktree and branch are removed, so starting and closing sessions leaves no empty branches behind. Anything with
   * work in it stays until you merge or discard it.
   */
  async dropUnusedWorktree(proc) {
    const wt = proc.worktree;
    if (!wt || proc.session || proc.worktreeState || proc.runId) return; // a run keeps its worktree until you apply or discard it
    try {
      const d = await gitapi.branchDiff(this.backend, wt.path, wt.base);
      if (d.files.length || d.commits || d.pending) return;
      await gitapi.worktreeRemove(this.backend, wt);
      log('unused worktree removed', wt.branch);
    } catch (e) {
      log('unused worktree check failed', e);
    }
  }

  /** The running branch session `id` (410 when it stopped, 400 when it has no branch of its own). */
  branchProc(id) {
    const p = this.proc(id);
    if (!p.worktree) throw Object.assign(new Error('This session works in the project folder, not on its own branch.'), { status: 400 });
    return p;
  }

  proc(id) {
    const p = this.procs.get(id);
    if (!p) throw Object.assign(new Error('This session is no longer running'), { status: 410 });
    return p;
  }

  tokenOk(t) {
    const a = Buffer.from(String(t || ''));
    const b = Buffer.from(this.token);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  /** The token cookie (the app window, a browser), or a bearer token (another ORBIX moving a conversation here). */
  authed(req) {
    const m = /(?:^|;\s*)orbix=([^;]+)/.exec(req.headers.cookie || '');
    if (m && this.tokenOk(m[1])) return true;
    if (!this.remote) return false;
    const bearer = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization || '')?.[1] || req.headers['x-orbix-token'];
    return !!bearer && this.tokenOk(bearer);
  }

  /** A request that came over HTTPS (directly, or through a proxy that says so). */
  secure(req) {
    return !!req.socket.encrypted || String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
  }

  json(res, status, obj) {
    const body = JSON.stringify(obj);
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-length': Buffer.byteLength(body), ...SECURITY_HEADERS });
    res.end(body);
  }

  fail(res, e) {
    log('handler error', e);
    if (res.headersSent) return res.end();
    this.json(res, e.status || 500, { ok: false, error: e.message || String(e) });
  }

  readBody(req, limit = 48 * 1024 * 1024) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let n = 0;
      req.on('data', (d) => {
        n += d.length;
        if (n > limit) {
          reject(Object.assign(new Error('Request too large'), { status: 413 }));
          req.destroy();
        } else chunks.push(d);
      });
      req.on('end', () => {
        if (!n) return resolve({});
        let parsed;
        try {
          // "__proto__" keys are dropped: Object.assign() of such a body (prefs) would swap an object's prototype.
          parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'), (k, v) => (k === '__proto__' ? undefined : v));
        } catch {
          return reject(Object.assign(new Error('Invalid JSON body'), { status: 400 }));
        }
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return reject(Object.assign(new Error('Expected a JSON object'), { status: 400 }));
        resolve(parsed);
      });
      req.on('error', reject);
    });
  }

  async handle(req, res) {
    const url = new URL(req.url, 'http://x');
    // DNS-rebinding guard.
    if (!this.hosts.has((req.headers.host || '').toLowerCase())) return this.json(res, 403, { ok: false, error: 'Bad host' });
    if (url.pathname === '/api/ping') return this.json(res, 200, { app: 'orbix', version: VERSION });

    if (url.pathname === '/' && url.searchParams.get('t')) {
      if (!this.tokenOk(url.searchParams.get('t'))) return this.json(res, 403, { ok: false, error: 'Bad token' });
      res.writeHead(302, { location: '/', 'set-cookie': `orbix=${this.token}; Path=/; HttpOnly; SameSite=Strict${this.secure(req) ? '; Secure' : ''}`, 'cache-control': 'no-store', ...SECURITY_HEADERS });
      return res.end();
    }
    // OpenRouter sign-in comes back from the user's browser, which has no token cookie; it is checked by a one-time state instead.
    if (req.method === 'GET' && url.pathname.startsWith(oauth.CALLBACK_PATH + '/')) return oauth.handleCallback(url, res, this.engineCfg);
    // A page on another port of this host is "same-site" and gets our cookie on plain GETs (<img>, <script>, links)
    // that carry no Origin. Browsers say where a request comes from: only our own pages (or a typed URL) get through.
    const site = req.headers['sec-fetch-site'];
    if (site && site !== 'same-origin' && site !== 'none') return this.json(res, 403, { ok: false, error: 'Cross-site request blocked' });
    if (!this.authed(req)) {
      res.writeHead(401, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', ...SECURITY_HEADERS });
      return res.end(this.remote ? 'ORBIX: open the link with your token (orbix-server prints it, and Settings → Machines in the app opens it for you).' : 'ORBIX: this address only opens inside the ORBIX app.');
    }
    if (url.pathname.startsWith('/api/')) {
      // SameSite does not separate ports: a page on another local port would send our cookie. Browsers add Origin to
      // its cross-origin reads, and to every write.
      const origin = req.headers.origin;
      if ((origin && origin !== `${this.secure(req) ? 'https' : 'http'}://${req.headers.host}`) || (req.method !== 'GET' && req.headers['x-orbix'] !== '1')) return this.json(res, 403, { ok: false, error: 'Cross-site request blocked' });
      const route = this.routes[`${req.method} ${url.pathname}`];
      if (!route) return this.json(res, 404, { ok: false, error: 'No such endpoint' });
      if (url.pathname !== '/api/events') await this.envReady; // the backend is settled before anything uses it
      // A project arriving by Teleport is a raw tarball, read by its route; everything else is JSON.
      const body = req.method === 'GET' || url.pathname === '/api/teleport/files' ? {} : await this.readBody(req);
      const out = await route({ req, res, url, body, q: Object.fromEntries(url.searchParams) });
      if (out === undefined) return; // handler took over the response (SSE)
      return this.json(res, 200, { ok: true, ...out });
    }
    return this.serveStatic(url.pathname, res, req);
  }

  /**
   * The desktop app's engine, without HTTP: one API call, as a route sees it. Returns the same JSON a browser gets
   * ({ ok: true, ... }); errors come back as { ok: false, error, status }.
   */
  async call(method, pathname, body = {}, q = {}) {
    const route = this.routes[`${method} ${pathname}`];
    if (!route || pathname === '/api/events' || pathname === '/api/teleport/files') return { ok: false, error: 'No such endpoint', status: 404 };
    try {
      await this.envReady;
      const out = await route({ req: null, res: null, url: new URL(pathname, 'orbix://app'), body: body && typeof body === 'object' && !Array.isArray(body) ? body : {}, q: q || {} });
      return { ok: true, ...out };
    } catch (e) {
      if (!e.status || e.status >= 500) log('handler error', e);
      return { ok: false, error: e.message || String(e), status: e.status || 500, ...(e.code ? { code: e.code } : {}) };
    }
  }

  /** Start the background work a running app does (automations); listen() does it for an HTTP server. */
  begin() {
    this.automations.begin();
  }

  /** A file of the interface (web/, or /assets/), for the desktop window's orbix:// protocol. */
  staticFile(pathname) {
    let rel;
    try {
      rel = decodeURIComponent(pathname);
    } catch {
      return { status: 400 };
    }
    if (rel.includes('\0')) return { status: 400 };
    if (rel === '/' || rel === '') rel = '/index.html';
    const base = path.resolve(rel.startsWith('/assets/') ? this.assetsRoot : this.webRoot);
    const file = path.resolve(base, rel.startsWith('/assets/') ? rel.slice('/assets/'.length) : rel.slice(1));
    if (!file.startsWith(base + path.sep)) return { status: 403 };
    try {
      return { status: 200, type: MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', body: fs.readFileSync(file) };
    } catch {
      return { status: 404 };
    }
  }

  /**
   * OpenRouter sends its sign-in back to a local address. An HTTP server has one; the desktop app opens a callback
   * listener on 127.0.0.1 for that alone (any other path is refused) and closes it after the sign-in window.
   */
  async callbackPort() {
    if (this.port) return this.port;
    if (!this.callbackServer) {
      const srv = http.createServer((req, res) => {
        const url = new URL(req.url, 'http://x');
        if (req.method === 'GET' && url.pathname.startsWith(oauth.CALLBACK_PATH + '/')) return oauth.handleCallback(url, res, this.engineCfg);
        res.writeHead(404, { 'content-type': 'text/plain' });
        res.end('Not found');
      });
      await new Promise((resolve, reject) => srv.once('error', reject).listen(0, '127.0.0.1', resolve));
      this.callbackServer = srv;
      srv.unref();
    }
    clearTimeout(this.callbackTimer);
    this.callbackTimer = setTimeout(() => {
      this.callbackServer?.close();
      this.callbackServer = null;
    }, 11 * 60 * 1000);
    this.callbackTimer.unref?.();
    return this.callbackServer.address().port;
  }

  serveStatic(pathname, res, req) {
    let rel;
    try {
      rel = decodeURIComponent(pathname);
    } catch {
      return this.json(res, 400, { ok: false, error: 'Bad path' });
    }
    if (rel.includes('\0')) return this.json(res, 400, { ok: false, error: 'Bad path' });
    if (rel === '/') rel = '/index.html';
    const base = path.resolve(rel.startsWith('/assets/') ? this.assetsRoot : this.webRoot);
    const sub = rel.startsWith('/assets/') ? rel.slice('/assets/'.length) : rel.slice(1);
    const file = path.resolve(base, sub);
    if (!file.startsWith(base + path.sep) && file !== base) return this.json(res, 403, { ok: false, error: 'Forbidden' });
    fs.stat(file, (e1, st) => {
      if (e1 || !st.isFile()) return this.json(res, 404, { ok: false, error: 'Not found' });
      // Revalidate with an ETag: instant 304s while the app runs, and edits show up immediately. The tag also carries
      // this start of the server, because files inside the installed app's archive do not have their own dates: an
      // update with a same-sized file would otherwise keep the old copy.
      const etag = `W/"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}-${BOOT}"`;
      const headers = {
        'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'cache-control': 'no-cache',
        etag,
        ...SECURITY_HEADERS,
        'content-security-policy': cspFor(req),
      };
      if (req?.headers['if-none-match'] === etag) {
        res.writeHead(304, headers);
        return res.end();
      }
      fs.readFile(file, (err, buf) => {
        if (err) return this.json(res, 404, { ok: false, error: 'Not found' });
        res.writeHead(200, { ...headers, 'content-length': buf.length });
        res.end(buf);
      });
    });
  }

  stateSnapshot() {
    const d = this.store.data;
    return {
      app: { version: VERSION, pid: process.pid, data: DATA_DIR, os: osName() },
      backend: { kind: d.backend.kind, distro: d.backend.distro, error: this.envInfo.error || null },
      workspaces: d.workspaces,
      ui: d.ui,
      procs: this.procList(),
    };
  }

  buildRoutes() {
    const wsPath = (q) => {
      const p = q.ws || q.root;
      if (!p) throw Object.assign(new Error('Missing workspace'), { status: 400 });
      return p;
    };
    return {
      ...mcpRoutes(this),
      ...runRoutes(this),
      'GET /api/state': async () => ({ ...this.stateSnapshot(), engine: this.engineView() }),

      'GET /api/env': async () => ({ ...(await Backend.wslInfo()), ...this.stateSnapshot().backend }),

      'POST /api/backend': async ({ body }) => {
        const kind = body.kind === 'native' ? 'native' : 'wsl';
        this.store.data.backend = { kind, distro: String(body.distro || '') };
        this.store.data.backendChosen = true;
        this.store.save();
        this.backend.forget(); // "Check again" (a distro just installed or started) must not reuse the old answer
        await this.refreshEnv();
        return this.stateSnapshot();
      },

      'POST /api/prefs': async ({ body }) => {
        if (body.ui && typeof body.ui === 'object') {
          Object.assign(this.store.data.ui, body.ui);
        }
        this.store.saveSoon();
        return { ui: this.store.data.ui };
      },

      'POST /api/workspaces': async ({ body }) => {
        const p = String(body.path || '').trim();
        if (!p) throw Object.assign(new Error('Path required'), { status: 400 });
        const st = await fs.promises.stat(this.backend.hostPath(fsapi.normalizeForUi(p, this.backend))).catch(() => null);
        if (!st?.isDirectory()) throw Object.assign(new Error(`Not a folder: ${p}`), { status: 400 });
        const w = this.store.addWorkspace(fsapi.normalizeForUi(p, this.backend), body.name);
        return { workspace: w, workspaces: this.store.data.workspaces };
      },
      'POST /api/workspaces/remove': async ({ body }) => {
        this.store.removeWorkspace(body.id);
        return { workspaces: this.store.data.workspaces };
      },

      'GET /api/sessions': async () => {
        const own = await listAgentSessions(this.backend).catch(() => []);
        return { sessions: own.sort((a, b) => b.mtime - a.mtime) };
      },
      'GET /api/sessions/search': async ({ q }) => ({ matches: await this.conversationSearch.find(q.q) }),
      'POST /api/sessions/import': async ({ body }) => {
        const project = this.store.data.workspaces.find((w) => w.id === body.projectId);
        if (!project) throw Object.assign(new Error('Choose an existing ORBIX project.'), { status: 400 });
        let transcript;
        try {
          transcript = portableTranscript(body.transcript);
          if (Buffer.byteLength(JSON.stringify(transcript)) > TRANSCRIPT_MAX_BYTES) throw new Error('This portable transcript exceeds 16 MB.');
        } catch (error) {
          throw Object.assign(error, { status: 400 });
        }
        const cwd = project.path;
        const host = this.backend.hostPath(cwd);
        if (!(await fs.promises.stat(host).catch(() => null))?.isDirectory()) {
          throw Object.assign(new Error('The selected project folder is unavailable.'), { status: 404 });
        }
        const entries = [{ type: 'title', title: transcript.title }];
        for (const { role, text } of transcript.messages) {
          entries.push({ type: 'message', message: { role, id: uid(role === 'user' ? 'u' : 'a'), content: [{ type: 'text', text }], timestamp: Date.now(), ...(role === 'assistant' ? { stopReason: 'stop' } : {}) } });
        }
        const { id, file } = createSession({ cwd, keyPath: this.backend.keyPath(cwd), entries });
        loadSessionsHint(this);
        return { session: { id, path: file, cwd, cwdDisplay: this.backend.displayPath(cwd), title: transcript.title } };
      },
      'GET /api/engine': async () => ({ engine: this.engineView() }),
      'POST /api/engine/provider': async ({ body }) => {
        const id = String(body.id || '');
        const p = this.engineCfg.provider(id);
        if (!p) throw Object.assign(new Error('Unknown provider'), { status: 400 });
        if (p.signInOnly && body.key) throw Object.assign(new Error(`${p.name} has no API key. Use Sign in with ${p.name}.`), { status: 400 });
        const typedKey = body.key ? String(body.key).trim() : '';
        const key = typedKey || (await this.engineCfg.getKey(id));
        const baseUrl = p.editableUrl ? String(body.baseUrl || '').trim() : this.engineCfg.baseUrl(id);
        if (!baseUrl) throw Object.assign(new Error('Enter the server address first'), { status: 400 });
        if (!key && !p.keyOptional) throw Object.assign(new Error('Paste an API key first'), { status: 400 });
        // Check with the provider BEFORE saving, so a typo or a wrong address is never stored.
        const models = await clientFor(p.type).listModels({ apiKey: key, baseUrl, providerId: id, signal: AbortSignal.timeout(LIST_TIMEOUT) });
        await this.engineCfg.setProvider(id, { key: typedKey || undefined, baseUrl, models: models.length });
        return { models: models.length, engine: this.engineView() };
      },
      'POST /api/engine/oauth/start': async ({ body }) => {
        const provider = String(body.provider || 'openrouter');
        if (pkce.SPECS[provider]?.device) {
          const { url, state, userCode } = await pkce.startDevice(provider, { config: this.engineCfg });
          if (pkce.isAuthUrl(provider, url)) openExternal(url); // the provider's code page, in the user's default browser
          return { url, state, provider, userCode };
        }
        if (pkce.SPECS[provider]) {
          const { url, state } = await pkce.startPkce(provider, { config: this.engineCfg });
          if (pkce.isAuthUrl(provider, url)) openExternal(url); // the user's default browser
          return { url, state, provider };
        }
        if (provider !== 'openrouter') throw Object.assign(new Error('This provider has no sign-in.'), { status: 400 });
        const { url, state } = oauth.startOpenRouter({ port: await this.callbackPort() });
        if (oauth.isOpenRouterAuthUrl(url)) openExternal(url);
        return { url, state, provider };
      },
      'GET /api/engine/oauth/status': async ({ q }) => {
        const or = oauth.oauthStatus(q.state);
        return { ...(or.status !== 'unknown' ? or : pkce.pkceStatus(q.state)), engine: this.engineView() };
      },
      // The browser could not reach ORBIX's local sign-in port: finish from the address it ended on.
      'POST /api/engine/oauth/paste': async ({ body }) => {
        const r = await pkce.finishFromUrl(String(body.state || ''), String(body.url || ''));
        return { ...r, engine: this.engineView() };
      },
      'POST /api/engine/oauth/cancel': async ({ body }) => {
        oauth.cancelOAuth(body.state);
        pkce.cancelPkce(body.state);
        return {};
      },
      'POST /api/engine/provider/clear': async ({ body }) => {
        this.engineCfg.clearProvider(String(body.id || ''));
        return { engine: this.engineView() };
      },
      'POST /api/engine/settings': async ({ body }) => {
        if (body.approvals !== undefined) {
          this.engineCfg.setApprovals(body.approvals);
          // Conversations on another agent CLI switch its own permission mode now, not only at their next start.
          for (const p of this.procs.values()) p.driver?.setMode?.(this.engineCfg.data.approvals)?.catch?.(() => {});
        }
        if (body.trusted !== undefined) this.engineCfg.setTrusted(body.trusted);
        if (body.noCoAuthor !== undefined) this.engineCfg.setNoCoAuthor(body.noCoAuthor);
        if (body.titlePrompt !== undefined) this.engineCfg.setTitlePrompt(body.titlePrompt);
        if (body.commandGuard !== undefined || body.claudeNoSubagents !== undefined || body.retryMaxWait !== undefined) this.engineCfg.setAgentOptions(body);
        if (body.modelRules !== undefined) this.engineCfg.setModelRules(body.modelRules);
        if (body.network !== undefined) this.engineCfg.setNetwork(body.network || {});
        if (body.verify !== undefined || body.review !== undefined) this.engineCfg.setChecks({ verify: body.verify, review: body.review });
        return { engine: this.engineView() };
      },
      // The check command of one project: the one you chose (or 'off'), and the one ORBIX finds in its files.
      'GET /api/engine/check': async ({ q }) => {
        if (!q.ws) throw Object.assign(new Error('Open a project first.'), { status: 400 });
        return { command: this.engineCfg.checkCommand(this.backend.keyPath(q.ws)), detected: detectCheck(this.backend.hostPath(q.ws), { wsl: !!this.backend.isWsl }) };
      },
      'POST /api/engine/check': async ({ body }) => {
        if (!body.ws) throw Object.assign(new Error('Open a project first.'), { status: 400 });
        this.engineCfg.setCheckCommand(this.backend.keyPath(String(body.ws)), body.command);
        return { command: this.engineCfg.checkCommand(this.backend.keyPath(String(body.ws))), detected: detectCheck(this.backend.hostPath(String(body.ws)), { wsl: !!this.backend.isWsl }) };
      },
      // Your instructions for every project (data/AGENTS.md).
      'GET /api/instructions': async () => {
        const file = userInstructionsPath();
        const text = await fs.promises.readFile(file, 'utf8').catch(() => '');
        return { text, file };
      },
      'POST /api/instructions': async ({ body }) => {
        const text = String(body.text ?? '');
        if (text.length > 24000) throw Object.assign(new Error('Keep your instructions under 24,000 characters.'), { status: 400 });
        const file = userInstructionsPath();
        if (text.trim()) await fs.promises.writeFile(file, text.replace(/\r\n/g, '\n'), 'utf8');
        else await fs.promises.rm(file, { force: true });
        return { text: text.trim() ? text : '', file };
      },
      // Models of every connected provider, for Home and Settings, without opening a conversation.
      'GET /api/engine/models': async () => {
        const ids = this.engineCfg.configuredIds();
        const errors = [];
        const lists = await Promise.all(
          ids.map(async (id) => {
            try {
              const list = await this.engineCfg.listModels(id);
              return list.map((m) => ({ ...modelChoice(id, m), providerName: this.engineCfg.provider(id).name }));
            } catch (e) {
              errors.push(`${this.engineCfg.provider(id).name}: ${e.message}`);
              return [];
            }
          }),
        );
        const agentLists = await Promise.all(
          this.agentView.filter((a) => a.installed).map(async (a) => {
            try {
              return (await this.agents.models(a.id)).map((m) => ({ ...m, provider: a.id, providerName: a.name, agent: true }));
            } catch (e) {
              errors.push(`${a.name}: ${e.message}`);
              return [];
            }
          }),
        );
        return { models: [...lists.flat(), ...agentLists.flat()], errors };
      },
      'GET /api/pty/list': async ({ q }) => ({ ptys: this.ptys.list(String(q.ws || '')) }),
      'POST /api/pty/open': async ({ body }) => ({ pty: this.ptys.open(String(body.ws || ''), { cols: body.cols, rows: body.rows }) }),
      'POST /api/pty/input': async ({ body }) => this.ptys.input(body.id, body.data),
      'POST /api/pty/resize': async ({ body }) => this.ptys.resize(body.id, body.cols, body.rows),
      'POST /api/pty/interrupt': async ({ body }) => this.ptys.interrupt(body.id),
      'POST /api/pty/close': async ({ body }) => this.ptys.close(body.id),
      // ORBIX Cloud: your machines, opening one in the window, and moving a conversation there (cloud.mjs).
      'GET /api/machines': async () => ({ machines: this.machines.view() }),
      'POST /api/machines': async ({ body }) => {
        await this.machines.add(body);
        return { machines: this.machines.view() };
      },
      'POST /api/machines/remove': async ({ body }) => {
        this.machines.remove(String(body.id || ''));
        return { machines: this.machines.view() };
      },
      'POST /api/machines/check': async ({ body }) => {
        const m = this.machines.get(String(body.id || ''));
        const c = await this.machines.check(m);
        m.lastSeen = Date.now();
        m.version = c.version;
        this.machines.save();
        return { ...c, machines: this.machines.view() };
      },
      'POST /api/machines/open': async ({ body }) => ({ url: await this.machines.openUrl(String(body.id || '')) }),
      'POST /api/teleport': async ({ body }) => {
        const r = await this.machines.teleport(String(body.proc || ''), String(body.machine || ''));
        this.broadcastProcs();
        loadSessionsHint(this);
        return r;
      },
      'POST /api/teleport/files': async ({ req }) => receiveFiles(req),
      'POST /api/teleport/open': async ({ body }) => openTeleport(this, body),
      // The agent CLIs on this computer and your own ACP agents (Settings → Agents).
      'GET /api/agents': async ({ q }) => ({ agents: await this.refreshAgents(q.refresh === '1') }),
      'POST /api/agents': async ({ body }) => {
        const list = Array.isArray(body.agents) ? body.agents.map(cleanCustomAgent) : [];
        const ids = new Set();
        for (const a of list) {
          if (ids.has(a.id)) throw Object.assign(new Error(`Two agents are named “${a.name}”`), { status: 400 });
          ids.add(a.id);
        }
        this.engineCfg.data.agents = list;
        this.engineCfg.save();
        this.agents.modelCache.clear();
        return { agents: await this.refreshAgents(true), engine: this.engineView() };
      },
      // Default models for the roles: fast (titles, summaries, helper agents) and plan. '' = use the session's model.
      'POST /api/engine/models': async ({ body }) => {
        const bad = (m) => Object.assign(new Error(m), { status: 400 });
        const next = {};
        for (const role of ['fast', 'plan', 'default']) {
          if (body[role] === undefined) continue;
          const spec = String(body[role] || '').trim();
          if (spec) {
            const i = spec.indexOf('/');
            const pid = i > 0 ? spec.slice(0, i) : '';
            const p = this.engineCfg.provider(pid);
            if (!p) throw bad(`Write the ${role} model as provider/model-id, for example anthropic/claude-haiku-4-5 (pick one from the list).`);
            if (!this.engineCfg.configured(pid)) throw bad(`${p.name} is not set up. Add it in Settings → Providers first.`);
            let list;
            try {
              list = await this.engineCfg.listModels(pid);
            } catch (e) {
              throw bad(`Could not load the models of ${p.name} to check "${spec}": ${e.message}`);
            }
            if (!list.some((m) => m.id === spec.slice(i + 1))) throw bad(`${p.name} has no model "${spec.slice(i + 1)}". Pick one from the list.`);
          }
          next[role] = spec;
        }
        this.engineCfg.setRoles(next);
        if (next.default !== undefined) {
          this.engineCfg.data.defaultModel = next.default;
          this.engineCfg.save();
        }
        return { engine: this.engineView() };
      },
      // Web search service for the web_search tool. The service is tried once before anything is saved.
      'POST /api/engine/search': async ({ body }) => {
        const provider = String(body.provider || '');
        const typed = body.key ? String(body.key).trim() : '';
        const baseUrl = provider === 'searxng' ? String(body.baseUrl || '').trim() : '';
        const old = this.engineCfg.data.search?.provider === provider ? await this.engineCfg.searchConfig().catch(() => null) : null;
        const apiKey = typed || old?.apiKey || null;
        if (provider !== 'searxng' && !apiKey) throw Object.assign(new Error('Paste an API key first'), { status: 400 });
        if (provider === 'searxng' && !/^https?:\/\//i.test(baseUrl || old?.baseUrl || '')) throw Object.assign(new Error('The SearXNG address must start with http:// or https://'), { status: 400 });
        const r = await webSearch({ query: 'ORBIX test', count: 1 }, { provider, apiKey, baseUrl: provider === 'searxng' ? baseUrl || old?.baseUrl : '' });
        if (r.isError) throw Object.assign(new Error(r.text), { status: 400 });
        try {
          await this.engineCfg.setSearch({ provider, key: typed || undefined, baseUrl });
        } catch (e) {
          throw Object.assign(e, { status: 400 });
        }
        return { engine: this.engineView() };
      },
      'POST /api/engine/search/clear': async () => {
        this.engineCfg.clearSearch();
        return { engine: this.engineView() };
      },
      // Hooks (read-only here): your hooks.json and the project's .orbix/hooks.json.
      'GET /api/hooks': async ({ q }) => {
        const view = (r) => ({ file: r.file, exists: r.exists, errors: r.errors, hooks: listHooks(r) });
        const user = readHooksFile(userHooksPath());
        let project = null;
        if (q.ws) {
          const root = this.backend.hostPath(q.ws);
          const r = readHooksFile(projectHooksPath(root));
          project = { ...view(r), trusted: r.count ? hooksTrusted(this.backend.keyPath(q.ws), r.hooks) : null };
        }
        return { user: view(user), project };
      },
      'POST /api/hooks/reveal': async ({ body }) => {
        let target;
        if (body.scope === 'project') {
          if (!body.ws) throw Object.assign(new Error('Open a session first'), { status: 400 });
          const root = this.backend.hostPath(String(body.ws));
          const f = projectHooksPath(root);
          target = fs.existsSync(f) ? f : fs.existsSync(path.dirname(f)) ? path.dirname(f) : root;
        } else {
          const f = userHooksPath();
          if (!fs.existsSync(f)) fs.writeFileSync(f, JSON.stringify({ hooks: {} }, null, 2) + '\n');
          target = f;
        }
        await fsapi.reveal(this.backend, target);
        return { path: target };
      },
      'GET /api/diagnostics': async () => ({ report: await collectDiagnostics(this) }),
      'POST /api/sessions/rename': async ({ body }) => {
        const file = typeof body.path === 'string' ? body.path : '';
        // Still opening (a double-click opens and renames at once): wait for it, then rename it through its session.
        await this.resuming.get(file)?.catch(() => {});
        // An open session (a tab in any window, a running automation, or one still opening) keeps its title in memory
        // and writes it itself: rename it through the session, which saves it and tells every window.
        const open = [...this.procs.values()].find((p) => p.opts.resume === file || p.session?.file === file);
        if (open) {
          const r = await open.request({ type: 'set_session_name', name: body.title });
          this.broadcastProcs();
          return { title: r.data.title };
        }
        return { title: renameAgentSession(file, body.title) };
      },
      'POST /api/sessions/delete': async ({ body }) => {
        const paths = Array.isArray(body.paths) ? body.paths : [];
        if (!paths.length || paths.length > 500) throw Object.assign(new Error('Nothing to delete'), { status: 400 });
        const busy = paths.some((file) => this.resuming.has(file)) || [...this.procs.values()].some((p) => (p.opts.resume && paths.includes(p.opts.resume)) || (p.session?.file && paths.includes(p.session.file)));
        if (busy) throw Object.assign(new Error('That conversation is open. Close it first.'), { status: 409 });
        // Only ORBIX's own conversation files can be deleted; any other path is refused before anything is removed.
        if (!paths.every(isAgentSessionPath)) throw Object.assign(new Error('Only ORBIX conversations can be deleted'), { status: 400 });
        return { removed: await deleteAgentSessions(paths) };
      },

      // Deleted conversations stay restorable for 30 days.
      'GET /api/sessions/trash': async () => ({ items: await listTrash() }),
      'POST /api/sessions/restore': async ({ body }) => ({ path: await restoreFromTrash(body.name) }),
      'POST /api/sessions/trash/empty': async () => ({ removed: await emptyTrash() }),

      // A project's instruction and rule files, for its page in Settings.
      'GET /api/project/rules': async ({ q }) => projectRules(this.backend, wsPath(q)),
      // Skills the agent can use: the project's (.agents/skills, .claude/skills, .orbix/skills) and your own, for Customizations.
      // Settings → Analytics: tokens, models, prompts and agent time over the last 7, 30 or 90 days.
      'GET /api/analytics': async ({ q }) => analytics(q.range),
      'GET /api/profile': async () => profile(),
      'GET /api/skills': async ({ q }) => {
        const ws = q.ws ?? this.store.data.workspaces?.[0]?.path ?? '';
        const skills = await this.skillsOf(ws);
        return { ws, skills: skills.map(({ hostPath, ...s }) => s) };
      },
      // Skills page: read one skill's SKILL.md, write a new or changed one, delete one (to the trash).
      'GET /api/skills/file': async ({ q }) => {
        const k = await this.skillNamed(q.ws, q.name);
        const { meta, body } = parseFrontmatter(await fs.promises.readFile(k.hostPath, 'utf8'));
        return { name: k.name, description: meta.description || '', body, path: k.path, scope: k.scope };
      },
      'POST /api/skills/save': async ({ body }) => {
        const ws = String(body.ws || '');
        const scope = body.scope === 'user' ? 'user' : 'project';
        if (scope === 'project' && !ws) throw Object.assign(new Error('Open a project to add a skill to it'), { status: 400 });
        const old = body.original ? await this.skillNamed(ws, body.original) : null;
        await saveSkill({ hostRoot: ws ? this.backend.hostPath(ws) : '', scope, name: body.original || body.name, description: body.description, body: body.body, hostPath: old?.hostPath });
        return { skills: (await this.skillsOf(ws)).map(({ hostPath, ...s }) => s) };
      },
      'POST /api/skills/delete': async ({ body }) => {
        const k = await this.skillNamed(body.ws, body.name);
        const to = await trashSkill(k.hostPath);
        log('skill moved to trash', k.name, to);
        return { trashed: to, skills: (await this.skillsOf(String(body.ws || ''))).map(({ hostPath, ...s }) => s) };
      },
      'GET /api/devservers': async () => ({ servers: await findDevServers({ skip: [this.port] }) }),

      'GET /api/automations': async () => ({ items: this.automations.view() }),
      'POST /api/automations': async ({ body }) => ({ item: this.automations.upsert(body), items: this.automations.view() }),
      'POST /api/automations/delete': async ({ body }) => ({ removed: this.automations.remove(String(body.id || '')), items: this.automations.view() }),
      'POST /api/automations/run': async ({ body }) => {
        const item = await this.automations.run(String(body.id || ''));
        return { item, items: this.automations.view() };
      },

      'POST /api/proc/start': async ({ body }) => {
        const proc = await this.startProc({ workspace: body.workspace, resume: body.resume, model: body.model, noSession: !!body.noSession, branch: body.branch === true });
        return { id: proc.id, workspace: proc.workspace, title: proc.title, commands: proc.cache.commands, worktree: proc.worktreeView() };
      },

      // Review of a session on its own branch: what it changed, then merge, keep or discard. Merge and discard need
      // `confirm: true`, which the UI sends only after you said yes in its dialog.
      'GET /api/branch': async ({ q }) => {
        const p = this.branchProc(q.proc);
        const wt = p.worktree;
        const [d, main] = await Promise.all([gitapi.branchDiff(this.backend, wt.path, wt.base, { baseBranch: wt.baseBranch }), gitapi.mainState(this.backend, wt.repo).catch(() => null)]);
        return { worktree: p.worktreeView(), ...d, main };
      },
      'GET /api/branch/diff': async ({ q }) => {
        const wt = this.branchProc(q.proc).worktree;
        return { diff: await gitapi.branchFileDiff(this.backend, wt.path, wt.base, q.file, { untracked: q.untracked === '1' }) };
      },
      'POST /api/branch/merge': async ({ body }) => {
        const p = this.branchProc(body.proc);
        if (body.confirm !== true) throw Object.assign(new Error('Merging needs your confirmation.'), { status: 400 });
        if (p.runId) {
          // The conversation of a run: the run applies its own changes, so its state and log stay right.
          const r = await this.runs.apply(p.runId);
          return { result: r.applied ? { merged: true, hash: r.hash } : { merged: false, conflict: true, files: r.files }, worktree: p.worktreeView() };
        }
        if (p.streaming) throw Object.assign(new Error('The agent is still working. Stop it or wait until it is done, then merge.'), { status: 409 });
        const wt = p.worktree;
        const r = await gitapi.merge(this.backend, { repo: wt.repo, wt: wt.path, slug: wt.slug, baseBranch: wt.baseBranch, message: `${p.title || 'ORBIX session'} (ORBIX session ${wt.slug})` });
        if (r.merged) p.setWorktreeState('merged', { hash: r.hash });
        this.broadcastProcs();
        return { result: r, worktree: p.worktreeView() };
      },
      'POST /api/branch/keep': async ({ body }) => {
        const p = this.branchProc(body.proc);
        if (p.runId) return (await this.runs.keep(p.runId), { worktree: p.worktreeView() });
        p.setWorktreeState('kept');
        this.broadcastProcs();
        return { worktree: p.worktreeView() };
      },
      'POST /api/branch/discard': async ({ body }) => {
        const p = this.branchProc(body.proc);
        if (body.confirm !== true) throw Object.assign(new Error('Discarding needs your confirmation.'), { status: 400 });
        if (p.runId && !p.streaming) return (await this.runs.discard(p.runId), { removed: true });
        if (p.streaming) throw Object.assign(new Error('The agent is still working. Stop it first, then discard.'), { status: 409 });
        const wt = p.worktree;
        const file = p.session?.file;
        p.worktreeState = { state: 'discarded', hash: '', at: Date.now() }; // the exit handler must not look at the folder
        await p.stop(3000); // nothing may run in the folder while it is removed
        await gitapi.worktreeRemove(this.backend, wt);
        if (file) {
          appendEntry(file, { type: 'worktree', ...p.worktreeState });
          closeSession(file);
        }
        log('worktree discarded', wt.branch);
        return { removed: true };
      },
      'POST /api/proc/stop': async ({ body }) => {
        const p = this.procs.get(body.proc);
        if (p) await p.stop(3000);
        return {};
      },
      'GET /api/procs': async () => ({ procs: this.procList() }),
      'GET /api/proc/ui': async ({ q }) => ({ requests: [...this.proc(q.proc).openUi.values()] }),

      'POST /api/rpc': async ({ body }) => {
        const proc = this.proc(body.proc);
        if (!body.cmd || typeof body.cmd.type !== 'string') throw Object.assign(new Error('cmd.type required'), { status: 400 });
        try {
          const res = await proc.request(body.cmd, Number.isFinite(body.timeout) ? body.timeout : 600000);
          return { response: shapeResponse(body.cmd.type, res) };
        } catch (e) {
          return { ok: false, error: e.message, code: e.code };
        }
      },

      'POST /api/reply': async ({ body }) => {
        const proc = this.proc(body.proc);
        const t = body.msg?.type;
        if (t !== 'extension_ui_response') throw Object.assign(new Error('Unsupported reply type'), { status: 400 });
        proc.send(body.msg);
        this.runs.onReply(proc, body.msg);
        // Other windows and views showing this question drop it now that it is answered.
        if (body.msg?.id != null) this.broadcast({ p: proc.id, e: { type: 'extension_ui_request', id: `answered-${body.msg.id}`, method: 'cancel', targetId: body.msg.id } });
        if (t === 'extension_ui_response') proc.openUi?.delete(body.msg.id);
        return {};
      },

      'GET /api/events': ({ req, res }) => {
        res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no', ...SECURITY_HEADERS });
        res.write(`retry: 1500\n\n`);
        res.write(`data: ${JSON.stringify({ g: 'hello', procs: this.procList(), t: Date.now() })}\n\n`);
        this.clients.add(res);
        req.on('close', () => this.clients.delete(res));
        return undefined;
      },

      'GET /api/fs/list': async ({ q }) => ({ listing: await fsapi.listDir(this.backend, q.path || '', { dirsOnly: q.dirs === '1' }) }),
      'GET /api/fs/read': async ({ q }) => ({ file: await fsapi.readFile(this.backend, q.path) }),
      'POST /api/fs/stamps': async ({ body }) => ({ stamps: await fsapi.fileStamps(this.backend, body.paths) }),
      'GET /api/fs/find': async ({ q }) => ({ files: await fsapi.findFiles(this.backend, wsPath(q), q.q || '') }),
      'POST /api/fs/reveal': async ({ body }) => {
        await fsapi.reveal(this.backend, String(body.path || ''));
        return {};
      },

      'GET /api/git/status': async ({ q }) => ({ git: await gitapi.status(this.backend, wsPath(q)) }),
      'GET /api/git/diff': async ({ q }) => ({ diff: await gitapi.diff(this.backend, wsPath(q), q.file, { untracked: q.untracked === '1', ignoreWs: q.w === '1' }) }),
      'POST /api/git/stage': async ({ body }) => (await gitapi.stage(this.backend, wsPath(body), body.paths), {}),
      'POST /api/git/unstage': async ({ body }) => (await gitapi.unstage(this.backend, wsPath(body), body.paths), {}),
      'POST /api/git/discard': async ({ body }) => (await gitapi.discard(this.backend, wsPath(body), { tracked: body.tracked, untracked: body.untracked }), {}),
      'POST /api/git/commit': async ({ body }) => ({ commit: await gitapi.commit(this.backend, wsPath(body), body.message) }),
      'GET /api/git/numstat': async ({ q }) => {
        const ws = wsPath(q);
        const st = await gitapi.status(this.backend, ws).catch(() => null);
        return { stats: st?.repo ? await gitapi.numstat(this.backend, ws, st.files.filter((f) => f.untracked).map((f) => f.path)) : {} };
      },
      'GET /api/git/patch': async ({ q }) => ({ patch: await gitapi.patch(this.backend, wsPath(q)) }),
      'POST /api/git/push': async ({ body }) => ({ push: await gitapi.push(this.backend, wsPath(body)) }),
      'POST /api/git/init': async ({ body }) => (await gitapi.init(this.backend, wsPath(body)), {}),
      'GET /api/project/info': async ({ q }) => ({ info: await projectapi.info(this.backend, wsPath(q), gitapi) }),
      'POST /api/project/open': async ({ body }) => (await projectapi.open(this.backend, wsPath(body), String(body.app || 'explorer')), {}),

      'POST /api/open-url': async ({ body }) => {
        try {
          openExternal(safeLink(body.url));
        } catch (e) {
          throw Object.assign(e, { status: 400 });
        }
        return {};
      },

      // Settings → About: the data folder in Explorer. Takes no path, so it can open nothing else.
      'POST /api/reveal-data': async () => {
        await runProc('explorer.exe', [DATA_DIR], { timeout: 5000 }).catch(() => {}); // explorer.exe exits 1 even when it opened the folder
        return {};
      },

      'POST /api/quit': async () => {
        setTimeout(() => this.onQuit?.(), 100);
        return {};
      },
    };
  }
}

function stripPartial(a) {
  const { partial, ...rest } = a;
  return rest;
}
