#!/usr/bin/env node
// The website's inner pages (docs, product, data, cloud, models, plans), written from the content below so every
// page shares one header and footer. No dependencies.
//
//   node tools/site-pages.mjs     write site/<page>.html, and put the same header nav and footer into site/index.html
//
// The provider table comes from src/engine/providers.mjs, so the Models page cannot drift from the app.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRESETS } from '../src/engine/providers.mjs';

const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
const ORIGIN = 'https://orbix-agent.vercel.app';
const REPO = 'https://github.com/chsxthwik/ORBIX';
const CONTACT = 'https://x.com/chsxthwik';
const CSS_V = 59;
const JS_V = 21;

const index = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
const WORDMARK = index.match(/<svg class="wm"[\s\S]*?<\/svg>/)[0];
// The ORBIX mark as tools/brand/build.mjs inlines it; `n` keeps its mask id unique on the page.
const MARK = index.match(/<svg class="mk"[\s\S]*?<\/svg>/)[0];
const mark = (n) => MARK.replace(/id="mk\d+"/, `id="mk${n}"`).replace(/url\(#mk\d+\)/, `url(#mk${n})`);

const NAV = [['docs', 'Docs'], ['product', 'Product'], ['data', 'Data'], ['cloud', 'Cloud'], ['models', 'Models'], ['plans', 'Plans']];

const nav = (current) => `<nav class="top-nav" aria-label="ORBIX">
        ${NAV.map(([href, name]) => `<a href="${href}"${href === current ? ' aria-current="page"' : ''}>${name}</a>`).join('\n        ')}
        <a href="${REPO}">GitHub</a>
      </nav>`;

const footer = `<footer class="foot wrap">
    <div class="foot-brand">
      <a class="brand" href="./" aria-label="ORBIX, home">${mark(1)}${WORDMARK}</a>
      <p>Created by QUANTUM, founder and CEO of COM-X Innovations, Inc.</p>
    </div>
    <nav aria-labelledby="f-product">
      <h3 id="f-product">Product</h3>
      <a href="product">Overview</a>
      <a href="models">Models</a>
      <a href="cloud">ORBIX Cloud</a>
      <a href="plans">Plans</a>
      <a href="${REPO}/releases/latest">Download</a>
    </nav>
    <nav aria-labelledby="f-resources">
      <h3 id="f-resources">Resources</h3>
      <a href="docs">Docs</a>
      <a href="data">Data</a>
      <a href="${REPO}/blob/main/CHANGELOG.md">Changelog</a>
      <a href="${REPO}">Source code</a>
      <a href="${REPO}/blob/main/LICENSE">MIT License</a>
      <a href="${REPO}/blob/main/SECURITY.md">Security</a>
      <a href="${REPO}/blob/main/CONTRIBUTING.md">Contributing</a>
    </nav>
    <nav aria-labelledby="f-community">
      <h3 id="f-community">COM-X community</h3>
      <a href="https://discord.gg/TcZ2MGCQ">Discord</a>
      <a href="https://t.me/rootmaxhackers">Telegram</a>
      <a href="https://x.com/comxhq">X</a>
      <a href="${REPO}/issues">Report a bug</a>
    </nav>
    <nav aria-labelledby="f-founder">
      <h3 id="f-founder">Founder</h3>
      <a href="${CONTACT}">X</a>
      <a href="https://linktr.ee/sxthwik">Linktree</a>
    </nav>
    <p class="legal">© 2026 COM-X Innovations, Inc. ORBIX is released under the MIT License. Product names and logos belong to their owners and are shown only to say what ORBIX works with.</p>
  </footer>`;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

function page({ slug, title, description, kicker, h1, lead, body }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${title}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="theme-color" content="#060707">
  <meta name="color-scheme" content="dark">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="${ORIGIN}/${slug}">
  <link rel="icon" href="favicon.ico" sizes="48x48">
  <link rel="icon" type="image/svg+xml" href="assets/img/logo.svg?v=13">
  <link rel="apple-touch-icon" href="assets/img/apple-touch-icon.png?v=13">
  <link rel="manifest" href="site.webmanifest">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${ORIGIN}/${slug}">
  <meta property="og:site_name" content="ORBIX">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:image" content="${ORIGIN}/assets/img/og.png?v=18">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="preload" href="assets/fonts/google-sans-flex-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="assets/css/site.css?v=${CSS_V}">
  <script src="assets/js/site.js?v=${JS_V}" defer></script>
</head>

<body class="sub">
  <a class="skip" href="#main">Skip to content</a>
  <div class="bar">
  <header class="top wrap">
    <a class="brand" href="./" aria-label="ORBIX, home">${mark(2)}${WORDMARK}</a>
    ${nav(slug)}
  </header>
  </div>

  <main id="main" class="wrap doc">
    <p class="kicker">${kicker}</p>
    <h1>${h1}</h1>
    <p class="lead">${lead}</p>
${body}
  </main>

  ${footer}
</body>
</html>
`;
}

const table = (head, rows) => `<div class="scroll"><table class="rows"><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>
${rows.map((r) => `      <tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('\n')}
    </tbody></table></div>`;
const sec = (id, title, html) => `    <section class="sec" id="${id}" aria-labelledby="${id}-t">
      <h2 id="${id}-t">${title}</h2>
      ${html}
    </section>`;
const cmd = (s) => `<pre class="cmd"><code>${s}</code></pre>`;
const next = (links) => `    <p class="next">${links.map(([href, name, ghost]) => `<a class="btn${ghost ? ' ghost' : ''}" href="${href}">${name}</a>`).join('')}</p>`;
const DOWNLOAD = [`${REPO}/releases/latest`, 'Download for Windows'];

// ---------------------------------------------------------------- shared facts

const PERMISSIONS = table(['Level', 'File edits', 'Commands'], [
  ['Supervised (default)', 'Ask', 'Ask'],
  ['Auto edits', 'Run, and can be undone', 'Ask'],
  ['Guarded', 'Run, and can be undone', 'Read-only commands such as <code>ls</code>, <code>grep</code> and <code>git status</code> run. Others ask.'],
  ['Full access', 'Run, and can be undone', 'Run'],
]);
const AGENTS = table(['Agent', 'How ORBIX runs it'], [
  ['Claude Code', '<code>claude -p</code>, stream-json with the control protocol'],
  ['Codex', '<code>codex app-server</code> (JSON-RPC)'],
  ['OpenCode, Gemini CLI, any ACP agent', 'Agent Client Protocol'],
]);
const INSTALL_CLOUD = cmd(`curl -fsSL ${ORIGIN}/install.sh | bash`);

// ---------------------------------------------------------------- pages

const product = page({
  slug: 'product',
  title: 'Product: what ORBIX does | ORBIX',
  description: 'ORBIX is a Windows app that runs Claude Code, Codex, OpenCode, Gemini CLI and its own agent on 17 model providers, under one permission setting, one review queue and one undo.',
  kicker: 'Product',
  h1: 'One window for every coding agent.',
  lead: 'ORBIX is an agentic development environment for Windows. Agents plan, write, run and review code in your project, and you decide what ships.',
  body: [
    sec('work', 'How you work', table(['', ''], [
      ['Conversations', 'Questions and everyday changes. The agent’s steps fold into one line, with the changed files, Review and Undo all under the answer.'],
      ['Runs', 'One larger task goes plan, approve, review, apply, in its own git worktree and branch. A conflict changes nothing on either side.'],
      ['Review', 'One queue across projects for everything that waits for you: approvals, plans and finished changes.'],
      ['Loops', 'Prompts on a schedule, or once at a set time. “Every weekday at 9am, run the tests” sets one up.'],
      ['Terminal', 'Real shells in WSL, Linux or PowerShell, beside the conversation.'],
      ['Changes', 'Changed files with line counts and an inline diff. Commit and push writes the message, pushes and links the pull request.'],
      ['Context', 'A meter shows what fills the model’s window and what it costs, with Compact one click away.'],
    ])),
    sec('agents', 'Agents', `<p>ORBIX finds the agent command-line tools installed on your computer and adds each one to the model picker. They keep their own login, plan and history. ORBIX shows their steps and turns their permission requests into ORBIX approvals.</p>
      ${AGENTS}
      <p>The ORBIX agent is built in. It works with 17 model providers, a model on your own PC, or any server that speaks the OpenAI chat API. See <a class="link" href="models">Models</a>.</p>`),
    sec('permissions', 'Permissions', `<p>One setting in the message box decides how far every agent may go without asking, from asking about everything to full access. The <a class="link" href="docs#permissions">four levels</a> are in the docs.</p>
      <p>At every level, destructive commands (recursive delete, push, publish, history rewrite) ask first. Command Guard, on by default, never runs a command that would wipe a disk, a drive or a home folder, even when approved.</p>`),
    sec('extend', 'Extend it', `<p>Give a project its own rules in <code>AGENTS.md</code>, add MCP servers, write skills and slash commands, and run hooks before or after a step. Web search works with Brave Search, Tavily or your own SearXNG. <a class="link" href="docs#extend">Extending ORBIX</a> shows where each one lives.</p>`),
    sec('requirements', 'What you need', `<p>Windows 10 or 11. The installer needs no admin rights and no Node.js, and ORBIX updates itself from GitHub releases. To keep agents working while your PC is off, run the same engine on a Linux machine you own with <a class="link" href="cloud">ORBIX Cloud</a>.</p>`),
    next([DOWNLOAD, ['docs', 'Read the docs', true]]),
  ].join('\n'),
});

const docs = page({
  slug: 'docs',
  title: 'Docs: install and use ORBIX | ORBIX',
  description: 'Install ORBIX on Windows, connect a model or an agent, set permissions, add rules, MCP servers, skills and hooks, and learn the shortcuts and slash commands.',
  kicker: 'Docs',
  h1: 'Install it, connect a model, give it a task.',
  lead: 'Everything you need to start. The deeper reference lives in the repository: architecture, security and contributing.',
  body: `    <div class="doc-grid">
    <nav class="toc" aria-label="On this page">
      <a href="#install">Install</a>
      <a href="#start">Quick start</a>
      <a href="#permissions">Permissions</a>
      <a href="#agents">Agents</a>
      <a href="#extend">Extend</a>
      <a href="#commands">Slash commands</a>
      <a href="#keys">Shortcuts</a>
      <a href="#folder">Your data folder</a>
      <a href="#more">Reference</a>
    </nav>
    <div>
${[
    sec('install', 'Install', `<p>Download <code>ORBIX-Setup</code> from the <a class="link" href="${REPO}/releases/latest">latest release</a> and run it. It needs no admin rights and no Node.js, and ORBIX updates itself afterwards.</p>
      <p>The installer is not code-signed yet. If SmartScreen asks, choose More info, then Run anyway.</p>
      <p>To run the engine on a Linux machine instead, see <a class="link" href="cloud">ORBIX Cloud</a>.</p>`),
    sec('start', 'Quick start', `<ol class="steps">
        <li>Press <kbd>Ctrl</kbd> <kbd>,</kbd> and open Providers. Sign in, paste an API key, or connect a local model.</li>
        <li>Pick a project folder.</li>
        <li>Describe the task and press <kbd>Enter</kbd>.</li>
      </ol>
      <p>If Claude Code, Codex, OpenCode or Gemini CLI is installed, it is already in the model picker and runs on its own login.</p>`),
    sec('permissions', 'Permissions', `<p>The permission chip in the message box sets how far agents may go without asking. It applies to every agent.</p>
      ${PERMISSIONS}
      <p>Destructive commands ask at every level. Files outside the project ask at every level except Full access. MCP servers from a project’s own config start only after you approve them.</p>`),
    sec('agents', 'Agents', `<p>Settings, Agents shows which agent tools are installed, each version and whether it is signed in, with the command to fix it when it is not. Connect (<kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>M</kbd>) adds a provider or an agent in one place. <a class="link" href="product#agents">How each agent runs</a> is on the product page.</p>`),
    sec('extend', 'Extend', table(['What', 'Where'], [
      ['Project rules', '<code>AGENTS.md</code>, or files in <code>.agents/rules/</code>'],
      ['MCP servers', 'Plugins, or <code>.mcp.json</code> in the project'],
      ['Skills', 'A folder with a <code>SKILL.md</code> in <code>.agents/skills</code>'],
      ['Slash commands', 'Markdown files in <code>.claude/commands</code>. <code>$ARGUMENTS</code> and <code>$1</code> to <code>$9</code> are filled in.'],
      ['Hooks', '<code>.orbix/hooks.json</code>. Exit code 2 blocks the step.'],
    ])),
    sec('commands', 'Slash commands', table(['Command', 'Action'], [
      ['<code>/plan</code>', 'Read and plan only'],
      ['<code>/undo</code>', 'Undo the last reply’s edits'],
      ['<code>/retry</code>', 'Answer the last message again'],
      ['<code>/compact</code>', 'Summarize older messages to free context'],
      ['<code>/model</code>', 'Show or switch the model'],
      ['<code>/init</code>', 'Write <code>AGENTS.md</code> for the project'],
      ['<code>/review</code>', 'Review uncommitted changes'],
      ['<code>/commit</code>', 'Commit with a written message'],
      ['<code>/btw</code>', 'Ask about the conversation while the agent keeps working'],
      ['<code>/goal</code>', 'Keep working toward a goal on its own'],
    ])),
    sec('keys', 'Keyboard shortcuts', `${table(['Keys', 'Action'], [
      ['<kbd>Ctrl</kbd> <kbd>K</kbd>', 'Search everything'],
      ['<kbd>Ctrl</kbd> <kbd>N</kbd>', 'New conversation'],
      ['<kbd>Ctrl</kbd> <kbd>2</kbd>, <kbd>Ctrl</kbd> <kbd>3</kbd>', 'Runs, Review'],
      ['<kbd>Ctrl</kbd> <kbd>B</kbd>, <kbd>Ctrl</kbd> <kbd>J</kbd>', 'Sidebar, side panel'],
      ['<kbd>Ctrl</kbd> <kbd>`</kbd>', 'Terminal'],
      ['<kbd>Ctrl</kbd> <kbd>,</kbd>', 'Settings'],
      ['<kbd>1</kbd>', 'Allow once'],
      ['<kbd>2</kbd>', 'Allow for the rest of the conversation'],
      ['<kbd>Esc</kbd>', 'Deny, or stop the agent'],
    ])}
      <p>Change any of them in Settings, Shortcuts.</p>`),
    sec('folder', 'Your data folder', `<p>Conversations, settings and encrypted keys live in <code>%LOCALAPPDATA%\\ORBIX</code>. Nothing is stored anywhere else. <a class="link" href="data">Data</a> lists what leaves your PC and when.</p>`),
    sec('more', 'Reference', `<p><a class="link" href="${REPO}/blob/main/docs/ARCHITECTURE.md">Architecture</a> explains how the engine, the window and the agents fit together. <a class="link" href="${REPO}/blob/main/SECURITY.md">Security</a> lists every protection and how to report a vulnerability. <a class="link" href="${REPO}/blob/main/CONTRIBUTING.md">Contributing</a> covers running from source and the tests. <a class="link" href="${REPO}/blob/main/CHANGELOG.md">Changelog</a> has every release.</p>`),
  ].join('\n')}
    </div>
    </div>`,
});

const data = page({
  slug: 'data',
  title: 'Data: where your code and keys go | ORBIX',
  description: 'ORBIX has no account, no telemetry and no server of its own. Conversations stay on your PC, keys are encrypted for your Windows account, and requests go only to the provider you chose.',
  kicker: 'Data',
  h1: 'Your code goes to the model you chose, and nowhere else.',
  lead: 'ORBIX has no account, no telemetry and no server of its own. This page lists everything it stores and every place it connects to.',
  body: [
    sec('stored', 'What is stored, and where', table(['What', 'Where', 'Protection'], [
      ['Conversations', '<code>%LOCALAPPDATA%\\ORBIX</code> on your PC', 'Plain files only your Windows user can read. They can contain secrets that appeared in a conversation, so treat the folder as sensitive.'],
      ['API keys and sign-ins', 'The same folder', 'Encrypted with Windows DPAPI for your account. Decrypted in memory for a run, never shown to the interface, never logged.'],
      ['Settings and project rules', 'The same folder, and your project', 'Plain files.'],
      ['Logs', '<code>logs/server.log</code> in that folder', 'Capped at 1 MB. Keys, shell commands and MCP arguments are never written to it.'],
    ])),
    sec('leaves', 'What leaves your PC', table(['Goes to', 'What', 'When'], [
      ['The model provider you picked', 'Your messages, project rules, and the files and tool results the agent reads', 'While a conversation or run is working'],
      ['An agent’s own service', 'Whatever that agent sends under its own login. ORBIX never sees or stores that login.', 'When you run Claude Code, Codex, OpenCode or Gemini CLI'],
      ['GitHub', 'A check for a newer release, then the installer', 'On update checks. The installer runs only if its SHA-512 matches the release.'],
      ['models.dev', 'A request for the public list of models, with nothing about you', 'When the model list refreshes'],
      ['Pages and search', 'The address the agent fetches, or your search query to the search service you set up', 'Only when a task needs it. Local and private addresses are refused unless you approve them.'],
      ['MCP servers', 'What each tool call carries', 'Only for servers you added or approved'],
    ]) + `<p>Nothing else. ORBIX sends no usage statistics, no crash reports and no identifiers to COM-X or anyone else.</p>`),
    sec('local', 'Keep everything on your PC', `<p>Connect Ollama or LM Studio and the model runs on your own machine. With a local model, no message or file leaves your PC.</p>`),
    sec('network', 'Nothing listens', `<p>The Windows app opens no network port. Its engine runs inside the app and talks to the window directly. The one exception is a sign-in that must return to a local address: it listens on <code>127.0.0.1</code> for that callback and closes when the sign-in ends.</p>`),
    sec('cloud', 'On ORBIX Cloud', `<p>ORBIX Cloud is the same engine on a Linux machine you own, so its data lives in <code>~/.orbix</code> on that machine. Keys are sealed with AES-256-GCM under a key file only its user can read. It binds to <code>127.0.0.1</code>, and every call needs the token. See <a class="link" href="cloud">Cloud</a>.</p>`),
    sec('delete', 'Delete everything', `<p>Uninstall ORBIX, then delete <code>%LOCALAPPDATA%\\ORBIX</code>. There is no copy anywhere else to ask us to remove.</p>`),
    sec('site', 'This website', `<p>This site sets no cookies, runs no analytics and loads nothing from other sites. It is hosted on Vercel, which keeps ordinary request logs.</p>`),
    next([[`${REPO}/blob/main/SECURITY.md`, 'Read the security notes'], ['docs', 'Docs', true]]),
  ].join('\n'),
});

const cloud = page({
  slug: 'cloud',
  title: 'ORBIX Cloud: the engine on a machine you own | ORBIX',
  description: 'ORBIX Cloud runs the ORBIX engine as a service on your own Linux machine, so agents keep working while your PC is off. One command installs it. You control it from the Windows app.',
  kicker: 'ORBIX Cloud',
  h1: 'The same engine, on a machine you own.',
  lead: 'ORBIX Cloud runs ORBIX with no window on your own Linux machine, so agents keep working while your PC is off. You control it from the Windows app. There is no hosted service and no account.',
  body: [
    sec('install', 'Install', `<p>On Ubuntu or Debian, as your own user:</p>
      ${INSTALL_CLOUD}
      <p>The installer does four things and nothing else:</p>
      <ol class="steps">
        <li>Checks for Node.js 20 or newer, git and tar. It installs Node.js 22 with apt if Node is missing.</li>
        <li>Clones ORBIX into <code>~/.orbix-app</code> from GitHub.</li>
        <li>Writes a systemd user service, <code>orbix.service</code>, that runs the engine as you.</li>
        <li>Starts it and prints the address and the token.</li>
      </ol>`),
    sec('connect', 'Connect the app', `<p>ORBIX Cloud listens on <code>127.0.0.1:47821</code> only. Reach it one of three ways:</p>
      ${table(['Way', 'How'], [
        ['Tailscale', '<code>tailscale serve --bg 47821</code> on the machine'],
        ['SSH tunnel', '<code>ssh -L 47821:127.0.0.1:47821 you@machine</code> from your PC'],
        ['HTTPS', 'Your own reverse proxy with a certificate in front of it'],
      ])}
      <p>Then open Settings, Machines in the Windows app and add the address and the token. The app refuses plain <code>http://</code> to a machine across the internet.</p>`),
    sec('move', 'Move work to it', `<p>Move to a machine sends the project with its git history and uncommitted changes, and the conversation continues there. Dependency and build folders stay behind. A Claude Code session travels with its own session file; for other agents the first new message carries what happened so far.</p>`),
    sec('security', 'How it is protected', table(['', ''], [
      ['Token', 'Every call needs it, as an HttpOnly, SameSite=Strict cookie or a bearer token.'],
      ['Local by default', 'It binds to <code>127.0.0.1</code> unless you tell it otherwise.'],
      ['Request checks', 'Host and Origin are checked against DNS rebinding and other sites, and writes need a custom header.'],
      ['Keys', 'Sealed with AES-256-GCM under a key file only its user can read.'],
      ['Machine tokens', 'Stored encrypted on your PC.'],
    ])),
    sec('remove', 'Uninstall', `${cmd('systemctl --user disable --now orbix &amp;&amp; rm -rf ~/.orbix-app')}
      <p>Your data stays in <code>~/.orbix</code> until you delete it.</p>`),
    next([['docs', 'Read the docs'], ['data', 'How data is handled', true]]),
  ].join('\n'),
});

const ICON = { chatgpt: 'openai', google: 'gemini', 'opencode-go': 'opencode' };
const how = (p) => (p.signInOnly ? 'Sign in' : p.oauth ? 'Sign in or API key' : p.local ? 'No key' : p.editableUrl ? 'Address, key optional' : 'API key');
const provRow = (p) => {
  const icon = ICON[p.id] || p.id;
  const has = fs.existsSync(path.join(SITE, 'assets', 'img', 'brands', `${icon}.svg`));
  return [`<span class="prov">${has ? `<img src="assets/img/brands/${icon}.svg?v=1" width="18" height="18" alt="">` : ''}${p.name}</span>`, how(p), p.note];
};
const hosted = PRESETS.filter((p) => !p.local && !p.editableUrl);
const local = PRESETS.filter((p) => p.local || p.editableUrl);

const models = page({
  slug: 'models',
  title: `Models: ${hosted.length} providers, local models and any compatible server | ORBIX`,
  description: `ORBIX works with ${hosted.length} model providers on your own key or sign-in, with Ollama and LM Studio on your PC, and with any server that speaks the OpenAI chat API. It adds no fee.`,
  kicker: 'Models',
  h1: 'Any model, on your own key or plan.',
  lead: `ORBIX connects straight to ${hosted.length} providers, to models on your own PC, and to any server that speaks the OpenAI chat API. You pay the provider directly, and ORBIX adds no fee.`,
  body: [
    sec('providers', 'Providers', table(['Provider', 'Connect with', 'What you get'], hosted.map(provRow))
      + `<p>Each provider’s model list is fetched live, so a new model appears as soon as the provider serves it.</p>`),
    sec('local', 'On your PC, or your own server', table(['Server', 'Connect with', 'What you get'], local.map(provRow))),
    sec('agents', 'Agents on their own plans', `<p>Claude Code, Codex, OpenCode, Gemini CLI and any ACP agent appear in the same picker and run on the login each already has. ORBIX never sees or stores those logins.</p>`),
    sec('thinking', 'Thinking levels', `<p>Where a model can reason before it answers, the picker offers the levels that model accepts, from off to the highest it supports.</p>`),
    sec('keys', 'Where keys go', `<p>A key is checked with its provider, then stored encrypted for your Windows account. It is sent only to that provider. See <a class="link" href="data">Data</a>.</p>`),
    next([DOWNLOAD, ['docs#start', 'Connect a model', true]]),
  ].join('\n'),
});

const plan = (id, name, price, unit, blurb, items, cta) => `<section class="plan" id="${id}" aria-labelledby="${id}-t">
        <h2 id="${id}-t">${name}</h2>
        <p class="price">${price}${unit ? ` <span>${unit}</span>` : ''}</p>
        <p>${blurb}</p>
        <ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>
        <a class="btn${cta[2] ? ' ghost' : ''}" href="${cta[0]}">${cta[1]}</a>
      </section>`;

const plans = page({
  slug: 'plans',
  title: 'Plans for individuals, teams and enterprises | ORBIX',
  description: 'ORBIX is free and open source for everyone. Individuals, teams and enterprises can buy support, setup and review from the people who build it. Model usage is always paid to your provider.',
  kicker: 'Plans',
  h1: 'Free to use, paid when you want us on call.',
  lead: 'The app is the same MIT-licensed software on every plan. Paid plans buy support, setup and review from the people who build ORBIX.',
  body: [
    `    <div class="plans">
      ${plan('individuals', 'Individuals', '$0', 'forever', 'The whole app, for your own work.', [
        'Every agent and all ' + hosted.length + ' providers',
        'Local models with Ollama and LM Studio',
        'Runs, Review, Loops, plugins and skills',
        'ORBIX Cloud on a machine you own',
        'Help from the COM-X community',
      ], DOWNLOAD)}
      ${plan('pro', 'Pro', '$10', 'per month', 'For one person who works in ORBIX every day.', [
        'Everything in Individuals',
        'Private support, answered within two business days',
        'New builds before they are released',
        'A vote on what gets built next',
        'One-to-one help connecting your models and agents',
      ], [CONTACT, 'Start Pro', true])}
      ${plan('teams', 'Teams', '$20', 'per seat, per month', 'For teams that depend on ORBIX every day.', [
        'Everything in Pro, for every seat',
        'Private support channel, answered within one business day',
        'ORBIX Cloud set up with you on your team’s machine',
        'Review of your shared rules, skills and MCP servers',
        'One invoice for the team',
      ], [CONTACT, 'Start Teams', true])}
      ${plan('enterprises', 'Enterprises', 'Custom', '', 'For companies with security, deployment or contract needs.', [
        'Everything in Teams',
        'Security review of the source and data flow with your team',
        'Deployment behind your own model gateway and private network',
        'A support agreement with agreed response times',
        'Contract and invoicing to your terms',
      ], [CONTACT, 'Talk to us', true])}
    </div>`,
    sec('every', 'On every plan', table(['', ''], [
      ['The software', 'The same open-source app. No feature is held back for a paid plan.'],
      ['Model usage', 'Paid to your provider or agent plan directly. ORBIX adds no fee and never resells tokens.'],
      ['Your data', 'On your PC or your own machine. No account and no telemetry. See <a class="link" href="data">Data</a>.'],
      ['Licence', 'MIT. Use it at work, change it, ship it.'],
    ])),
    sec('faq', 'Questions', `<dl class="faq">
        <dt>Is ORBIX still free?</dt>
        <dd>Yes. The app is free and open source under the MIT License, for personal and commercial use, with no limits.</dd>
        <dt>What does a paid plan buy?</dt>
        <dd>Time from the people who build ORBIX: support with a response time, early builds, setup of ORBIX Cloud, and review of how you or your team use it.</dd>
        <dt>Do paid plans include model usage?</dt>
        <dd>No. You keep paying your model provider or agent plan directly, at their price.</dd>
        <dt>How do I start a paid plan?</dt>
        <dd>Message QUANTUM on X with the plan you want, and your team size if you have one. Plans are billed by invoice.</dd>
        <dt>Can I cancel?</dt>
        <dd>Yes, at the end of any month. The app keeps working exactly as before.</dd>
      </dl>`),
  ].join('\n'),
});

const pages = { product, docs, data, cloud, models, plans };
for (const [slug, html] of Object.entries(pages)) fs.writeFileSync(path.join(SITE, `${slug}.html`), html);

// The home page keeps its own body; its nav and footer are the shared ones.
const home = index
  .replace(/<nav class="top-nav"[\s\S]*?<\/nav>/, nav(''))
  .replace(/<footer class="foot wrap">[\s\S]*?<\/footer>/, footer)
  .replace(/site\.css\?v=\d+/, `site.css?v=${CSS_V}`)
  .replace(/site\.js\?v=\d+/, `site.js?v=${JS_V}`);
fs.writeFileSync(path.join(SITE, 'index.html'), home);

const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(SITE, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['', ...Object.keys(pages)].map((s) => `  <url><loc>${ORIGIN}/${s}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`);
console.log(`Wrote ${Object.keys(pages).map((s) => `${s}.html`).join(', ')}, index.html and sitemap.xml`);
