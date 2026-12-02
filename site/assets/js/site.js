// Motion shared by every page: sections that start below the fold rise in once as they are scrolled to, and the
// header gains a ground once the page moves. Anything already on screen is never hidden, so nothing flashes.
(() => {
  const bar = document.querySelector('.bar');
  const ground = () => bar.classList.toggle('on', scrollY > 8);
  if (bar) { addEventListener('scroll', ground, { passive: true }); ground(); }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.remove('pre'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px' });
  for (const el of document.querySelectorAll('.band > *, .sec, .plan, .foot')) {
    if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('pre'); io.observe(el); }
  }
})();

// The field behind the page: a black hole rendered live. Every pixel follows one ray of light as gravity bends it
// around the hole and through the disc of matter falling in. The words sit inside the shadow.
// The camera never moves. WebGL 1, no libraries, no images. Paused in hidden tabs and when scrolled away, one still frame with prefers-reduced-motion,
// and the picture gets coarser by itself on a slow GPU. Without WebGL the page is plain dark.
(() => {
  const cv = document.querySelector('[data-field]');
  if (!cv) return;
  const gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) { cv.hidden = true; return; }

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
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { cv.hidden = true; return; }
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
  const run = () => { if (!raf && seen && !document.hidden && !still.matches) { prev = performance.now(); raf = requestAnimationFrame(frame); } };

  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { size(); paint(performance.now()); }, 120); }, { passive: true });
  // Scrolled out of view: stop drawing.
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }).observe(cv);
  document.addEventListener('visibilitychange', run);
  still.addEventListener('change', run);
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cv.hidden = true; });
  size();
  paint(performance.now());
  run();
})();

// Sound: an original score made live in the browser, no audio files. A deep drone, slow chords that drift through
// a filter, a heartbeat pulse and far-off chimes, all in one reverb. Off until you press Sound; the choice is
// remembered, but browsers still need one click or key press on the page before any sound can start.
(() => {
  const btn = document.querySelector('[data-sound]');
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!btn || !AC) { if (btn) btn.hidden = true; return; }
  const KEY = 'orbix-sound';
  let ctx, master, bus, timer, step = 0, playing = false;

  const CHORDS = [[38, 50, 57, 62, 65, 69], [34, 46, 53, 58, 62, 65], [41, 53, 57, 60, 64, 67], [36, 48, 55, 60, 62, 67]];
  const SCALE = [74, 76, 77, 79, 81, 84, 86];
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function build() {
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ctx.destination);
    const len = ctx.sampleRate * 5, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    const rev = ctx.createConvolver(); rev.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.55; rev.connect(wet); wet.connect(master);
    bus = ctx.createBiquadFilter(); bus.type = 'lowpass'; bus.frequency.value = 700; bus.Q.value = 0.8;
    const dry = ctx.createGain(); dry.gain.value = 0.45; bus.connect(dry); dry.connect(master); bus.connect(rev);
    const lfo = ctx.createOscillator(), depth = ctx.createGain(); lfo.frequency.value = 0.035; depth.gain.value = 450;
    lfo.connect(depth); depth.connect(bus.frequency); lfo.start();
    const sub = ctx.createOscillator(), subG = ctx.createGain(); sub.type = 'sine'; sub.frequency.value = hz(26); subG.gain.value = 0.16;
    sub.connect(subG); subG.connect(master); sub.start();
  }

  function pad(chord, t) {
    for (const m of chord) for (const det of [-6, 6]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = m < 48 ? 'triangle' : 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det;
      const peak = m < 48 ? 0.05 : 0.018;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 3); g.gain.setValueAtTime(peak, t + 7); g.gain.linearRampToValueAtTime(0, t + 11);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + 11.2);
    }
  }
  function pulse(t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(72, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.35);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.7);
  }
  function chime(t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = hz(SCALE[(Math.random() * SCALE.length) | 0]);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.035, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 3);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 3.1);
  }
  // Every 8 seconds: the next chord, a heartbeat on each 2-second beat, and a few chimes.
  function bar() {
    const t = ctx.currentTime + 0.1;
    pad(CHORDS[step++ % CHORDS.length], t);
    for (let b = 0; b < 4; b++) pulse(t + b * 2);
    for (let i = 0; i < 3; i++) if (Math.random() < 0.7) chime(t + 1 + Math.random() * 6);
  }

  function set(on) {
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on');
  }
  async function play() {
    if (!ctx) build();
    await ctx.resume();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0.5, ctx.currentTime, 1.2);
    if (!timer) { bar(); timer = setInterval(bar, 8000); }
    playing = true; set(true); localStorage.setItem(KEY, 'on');
  }
  function stop(remember = true) {
    if (ctx) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0, ctx.currentTime, 0.3); }
    clearInterval(timer); timer = null;
    setTimeout(() => { if (!playing && ctx) ctx.suspend(); }, 1500);
    playing = false; set(false); if (remember) localStorage.setItem(KEY, 'off');
  }
  btn.addEventListener('click', () => (playing ? stop() : play()));
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) { clearInterval(timer); timer = null; ctx.suspend(); }
    else if (playing) { ctx.resume(); if (!timer) { bar(); timer = setInterval(bar, 8000); } }
  });
  set(false);
  if (localStorage.getItem(KEY) === 'on') {
    const first = (e) => { if (e.target.closest && e.target.closest('[data-sound]')) return; removeEventListener('pointerdown', first); removeEventListener('keydown', first); play(); };
    addEventListener('pointerdown', first); addEventListener('keydown', first);
  }
})();
