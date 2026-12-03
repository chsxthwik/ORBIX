// ORBIX website. One script for every page. Links between the site's own pages swap the page in place (with a
// cross-fade where the browser has view transitions), so the music never stops between pages. Each page's own
// behaviour starts in mount() and is torn down in unmount() when the next page comes in.

// Motion shared by every page: sections that start below the fold rise in once as they are scrolled to, and the
// header gains a ground once the page moves. Anything already on screen is never hidden, so nothing flashes.
function initMotion() {
  const bar = document.querySelector('.bar');
  const ground = () => bar.classList.toggle('on', scrollY > 8);
  if (bar) { addEventListener('scroll', ground, { passive: true }); ground(); }
  const off = () => { if (bar) removeEventListener('scroll', ground); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return off;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.remove('pre'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px' });
  for (const el of document.querySelectorAll('.band > *, .sec, .plan, .foot')) {
    if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('pre'); io.observe(el); }
  }
  return () => { off(); io.disconnect(); };
}

// The field behind the page: a black hole rendered live. Every pixel follows one ray of light as gravity bends it
// around the hole and through the disc of matter falling in. The words sit inside the shadow.
// The camera never moves. WebGL 1, no libraries, no images. Paused in hidden tabs and when scrolled away, one still frame with prefers-reduced-motion,
// and the picture gets coarser by itself on a slow GPU. Without WebGL the page is plain dark.
function initField() {
  const cv = document.querySelector('[data-field]');
  if (!cv) return null;
  const gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) { cv.hidden = true; return null; }

  const VERT = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';
  const FRAG = `
precision highp float;
uniform vec2 uC;      // centre of the hole, buffer pixels
uniform float uRs;    // radius of the shadow, buffer pixels
uniform float uT;     // seconds
uniform vec2 uCam;    // elevation, azimuth
const float D = 30.0;     // camera distance, in Schwarzschild radii
const float BC = 2.598;   // rays closer than this fall in
const float RIN = 2.0;
const float ROUT = 9.5;

float hash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; }
  return s;
}
// Streaks of the disc at radius r and angle a, long along the orbit and fine across it.
float streaks(float r, float a) {
  return fbm(vec3(r * 3.4, cos(a) * r * 0.42, sin(a) * r * 0.42));
}
vec3 disc(vec3 hit, vec3 v) {
  float r = length(hit.xz);
  if (r < RIN || r > ROUT) return vec3(0.0);
  float a = atan(hit.z, hit.x);
  float w = 1.9 * pow(r, -1.5);
  // Inner orbits run faster than outer ones. Two copies of the pattern, half a cycle apart, are cross-faded
  // so the shear never winds the streaks into nothing.
  float T = 26.0;
  float p1 = fract(uT / T), p2 = fract(uT / T + 0.5);
  float base = uT * 0.03;
  float n = streaks(r, a - base - w * T * (p1 - 0.5)) * (1.0 - abs(2.0 * p1 - 1.0))
          + streaks(r + 31.0, a - base - w * T * (p2 - 0.5)) * (1.0 - abs(2.0 * p2 - 1.0));
  float edge = smoothstep(RIN, RIN + 0.25, r) * (1.0 - smoothstep(ROUT * 0.45, ROUT, r));
  float heat = pow(RIN / r, 1.7);
  float e = edge * heat * (0.05 + 5.5 * pow(n, 3.6));
  // The side turning toward the camera is brighter and cooler, the side turning away dimmer and warmer.
  vec3 tang = normalize(vec3(-hit.z, 0.0, hit.x));
  float g = dot(tang, -normalize(v)) * sqrt(RIN / r);
  e *= pow(max(1.0 + 0.62 * g, 0.05), 3.2);
  vec3 tint = mix(vec3(1.0, 0.72, 0.46), vec3(0.86, 0.92, 1.0), clamp(0.45 + 0.9 * g + 0.4 * heat, 0.0, 1.0));
  return tint * e;
}
void main() {
  vec2 q = (gl_FragCoord.xy - uC) / uRs;
  float roll = -0.3;
  q = mat2(cos(roll), -sin(roll), sin(roll), cos(roll)) * q;
  vec3 ro = D * vec3(cos(uCam.x) * sin(uCam.y), sin(uCam.x), cos(uCam.x) * cos(uCam.y));
  vec3 fw = -normalize(ro), rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0))), up = cross(rt, fw);
  vec3 v = normalize(fw + (rt * q.x + up * q.y) * (BC / D));
  vec3 col = vec3(0.0);
  float glow = 0.0;
  // Skip the empty space: start where the ray enters the sphere of radius 16.
  float b = dot(ro, v), c = dot(ro, ro) - 256.0, dd = b * b - c;
  if (dd > 0.0) {
    vec3 p = ro + v * (-b - sqrt(dd));
    vec3 hv = cross(p, v);
    float h2 = dot(hv, hv);
    for (int i = 0; i < 110; i++) {
      float r2 = dot(p, p), r = sqrt(r2);
      if (r < 1.0) break;
      if (r > 16.5) break;
      float dt = max(0.03, 0.1 * (r - 0.9));
      v += -1.5 * h2 * p / (r2 * r2 * r) * dt;
      vec3 pn = p + v * dt;
      if (p.y * pn.y < 0.0) col += disc(mix(p, pn, p.y / (p.y - pn.y)), v) * (1.0 - min(1.0, dot(col, vec3(0.25))));
      float rr = length(p.xz);
      glow += dt * exp(-abs(p.y) * 1.6) * smoothstep(RIN - 0.6, RIN + 1.0, rr) * pow(RIN / max(rr, RIN), 3.0);
      p = pn;
    }
  }
  col += vec3(1.0, 0.88, 0.74) * glow * 0.05;
  col = 1.0 - exp(-col * 1.25);
  col = pow(col, vec3(1.08));
  // Grain, so the dark gradients do not band.
  col += (hash(vec3(gl_FragCoord.xy, uT)) - 0.5) / 255.0;
  gl_FragColor = vec4(max(col, vec3(0.0235, 0.0275, 0.0275)), 1.0);
}`;

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { cv.hidden = true; return null; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, 'p');
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(prog, n);
  const uC = U('uC'), uRs = U('uRs'), uT = U('uT'), uCam = U('uCam');

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let w = 0, h = 0, scale = 0.75, raf = 0, prev = 0, slow = 0, frames = 0;
  const t0 = performance.now() - 40000;

  const size = () => {
    w = cv.clientWidth; h = cv.clientHeight;
    scale = Math.min(scale, Math.sqrt(7.5e5 / Math.max(1, w * h)));
    cv.width = Math.max(1, Math.round(w * scale)); cv.height = Math.max(1, Math.round(h * scale));
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform2f(uC, cv.width / 2, cv.height * 0.51);
    gl.uniform1f(uRs, Math.min(cv.height * 0.42, cv.width * 0.8));
  };
  const paint = (now) => {
    gl.uniform1f(uT, (now - t0) / 1000);
    gl.uniform2f(uCam, 1.16, 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const frame = (now) => {
    raf = 0;
    const dt = now - prev; prev = now;
    paint(now);
    // Three slow seconds in a row: draw fewer pixels.
    if (++frames > 20 && dt > 30 && scale > 0.4) { if (++slow > 90) { slow = 0; scale *= 0.8; size(); } } else if (slow > 0) slow--;
    run();
  };
  let seen = true;
  const run = () => { if (!dead && !raf && seen && !document.hidden && !still.matches) { prev = performance.now(); raf = requestAnimationFrame(frame); } };

  let rt = 0, dead = false;
  const resize = () => { clearTimeout(rt); rt = setTimeout(() => { if (!dead) { size(); paint(performance.now()); } }, 120); };
  addEventListener('resize', resize, { passive: true });
  // Scrolled out of view: stop drawing.
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); });
  io.observe(cv);
  document.addEventListener('visibilitychange', run);
  still.addEventListener('change', run);
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cv.hidden = true; });
  size();
  paint(performance.now());
  run();
  // Leaving the page: stop drawing and hand the GPU context back.
  return () => {
    dead = true; seen = false;
    cancelAnimationFrame(raf); raf = 0; clearTimeout(rt);
    removeEventListener('resize', resize); io.disconnect();
    document.removeEventListener('visibilitychange', run); still.removeEventListener('change', run);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
}

// Sound: a slowed edit (85% speed, a touch of echo) of "Heavy (Dark Deep House)" by 9JackJack8 (Pixabay Content
// License: free for use on websites, edits allowed, no attribution needed), cut to start on the drop. One player for
// the whole visit, so it keeps playing from page to page. Every visit tries to play it. Browsers hold sound until the
// visitor clicks, taps or presses a key, so until then the button reads "Tap for sound" and the first touch anywhere
// starts it. Turning it off holds for the rest of the visit.
const sound = (() => {
  const KEY = 'orbix-sound-off';
  const audio = new Audio('assets/audio/orbix-theme.mp3?v=2');
  audio.loop = true; audio.preload = 'auto'; audio.volume = 1;
  let want = false, btn = null;
  const EVENTS = ['pointerdown', 'keydown', 'touchend', 'click'];
  const show = () => {
    if (!btn) return;
    const playing = want && !audio.paused;
    btn.setAttribute('aria-pressed', String(playing));
    btn.classList.toggle('wait', want && audio.paused);
    btn.setAttribute('aria-label', playing ? 'Turn sound off' : 'Turn sound on');
    const label = btn.querySelector('span');
    if (label) label.textContent = want && audio.paused ? 'Tap for sound' : 'Sound';
  };
  const unlock = (e) => { if (e.target.closest?.('[data-sound]')) return; if (want) audio.play().catch(() => {}); };
  const listen = (v) => EVENTS.forEach((n) => (v ? addEventListener : removeEventListener)(n, unlock, true));
  audio.addEventListener('playing', () => { listen(false); show(); });
  audio.addEventListener('pause', show);
  const start = () => { want = true; show(); audio.play().catch(() => { listen(true); show(); }); };
  const stop = () => { want = false; listen(false); audio.pause(); show(); };
  const toggle = () => {
    if (want && !audio.paused) { stop(); sessionStorage.setItem(KEY, '1'); }
    else { sessionStorage.removeItem(KEY); start(); }
  };
  document.addEventListener('visibilitychange', () => { if (!want) return; document.hidden ? audio.pause() : audio.play().catch(() => {}); });
  localStorage.removeItem('orbix-sound');
  return {
    // Each page brings its own button; the player and its state carry over.
    bind(el) {
      if (btn) btn.removeEventListener('click', toggle);
      btn = el;
      if (!btn) return;
      btn.addEventListener('click', toggle);
      show();
    },
    boot() { if (!sessionStorage.getItem(KEY)) start(); else show(); },
  };
})();

// The hero mark: pointing at it sends the moon round its orbit once more.
function initMark() {
  const mark = document.querySelector('.hero-mark svg'), moon = mark?.querySelector('.orb-body');
  if (!moon || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  let spin = null;
  const go = () => {
    if (spin?.playState === 'running') return;
    spin = moon.animate([{ transform: 'rotate(-360deg)' }, { transform: 'rotate(0deg)' }], { duration: 1300, easing: 'cubic-bezier(.3, .7, .15, 1)' });
  };
  mark.addEventListener('pointerenter', go);
  return () => mark.removeEventListener('pointerenter', go);
}

// Page lifecycle.
let cleanups = [];
function mount() {
  cleanups = [initMotion(), initField(), initMark()].filter(Boolean);
  sound.bind(document.querySelector('[data-sound]'));
}
function unmount() { cleanups.forEach((f) => f()); cleanups = []; }

// Soft navigation between the site's own pages: fetch the next page, swap the body, keep the player.
const PAGES = new Set(['', 'index', 'index.html', 'docs', 'product', 'data', 'cloud', 'models', 'plans']);
const internal = (url) => {
  if (url.origin !== location.origin) return false;
  const name = url.pathname.replace(/^\//, '').replace(/\.html$/, '').replace(/\/$/, '');
  return PAGES.has(name) || PAGES.has(name + '.html');
};
let busy = null;
async function go(url, { push = true } = {}) {
  const ctl = new AbortController();
  busy?.abort(); busy = ctl;
  let html;
  try {
    const res = await fetch(url.href, { signal: ctl.signal, headers: { Accept: 'text/html' } });
    if (!res.ok || !(res.headers.get('content-type') || '').includes('text/html')) throw new Error(res.status);
    html = await res.text();
  } catch (e) {
    if (e.name !== 'AbortError') location.href = url.href;
    return;
  }
  if (busy !== ctl) return;
  busy = null;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const swap = () => {
    unmount();
    document.title = doc.title;
    for (const sel of ['meta[name="description"]', 'link[rel="canonical"]', 'meta[property="og:url"]', 'meta[property="og:title"]', 'meta[property="og:description"]']) {
      const next = doc.head.querySelector(sel), cur = document.head.querySelector(sel);
      if (next && cur) for (const at of ['content', 'href']) if (next.hasAttribute(at)) cur.setAttribute(at, next.getAttribute(at));
    }
    document.body.className = doc.body.className;
    document.body.replaceChildren(...doc.body.childNodes);
    if (push) history.pushState({}, '', url.href);
    const target = url.hash && document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (target) target.scrollIntoView(); else scrollTo(0, 0);
    mount();
    document.querySelector('main')?.focus?.({ preventScroll: true });
  };
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(swap);
  else swap();
}

document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest('a[href]');
  if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
  const url = new URL(a.href, location.href);
  if (!internal(url)) return;
  // A link to a section of this same page: let the browser scroll.
  if (url.pathname === location.pathname && url.hash) return;
  e.preventDefault();
  if (url.href === location.href) return;
  go(url);
});
// Prefetch on hover so the swap is instant.
const fetched = new Set();
document.addEventListener('pointerover', (e) => {
  const a = e.target.closest?.('a[href]');
  if (!a) return;
  const url = new URL(a.href, location.href);
  if (!internal(url) || fetched.has(url.pathname)) return;
  fetched.add(url.pathname);
  const l = document.createElement('link'); l.rel = 'prefetch'; l.href = url.pathname; document.head.append(l);
});
addEventListener('popstate', () => go(new URL(location.href), { push: false }));
history.scrollRestoration = 'manual';

mount();
sound.boot();
