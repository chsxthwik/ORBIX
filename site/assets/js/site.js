// The field behind the page: streams of particles fall in from every side and settle into one orbit.
// Each stream is drawn in the plane of a tilted disc; the words sit in its open centre.
// Canvas 2D only, paused in hidden tabs, one still frame with prefers-reduced-motion.
(() => {
  const cv = document.querySelector('[data-field]');
  const ctx = cv && cv.getContext('2d', { alpha: false });
  if (!ctx) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const BG = '6, 7, 7';
  const TINTS = ['#dfe8ff', '#ffffff', '#ffe9cf'];
  const ARMS = 7;

  let w = 0, h = 0, dpr = 1, rx = 0, ry = 0, n = 0;
  let th, r, band, sp, age, life, z, head;
  let spin = 0, rot = -0.2, tilt = 1, mx = 0.5, my = 0.5, raf = 0, prev = 0;

  const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 1.15;

  const spawn = (i, settled) => {
    const arm = (i % ARMS) / ARMS * Math.PI * 2;
    const halo = i % 6 === 0;
    band[i] = 1 + gauss() * (halo ? 0.34 : 0.05);
    head[i] = i % 900 === 0 ? 1 : 0;
    if (band[i] < 0.72) band[i] = 0.72 + Math.random() * 0.1;
    r[i] = settled ? band[i] + Math.random() * 1.6 * Math.random() : 2.2 + Math.random() * 1.1;
    th[i] = arm + spin + gauss() * 0.22 + (settled ? Math.random() * Math.PI * 2 : 0);
    sp[i] = 0.85 + Math.random() * 0.3;
    life[i] = 10 + Math.random() * 14;
    age[i] = settled ? Math.random() * life[i] : 0;
    z[i] = gauss();
  };

  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    w = cv.clientWidth; h = cv.clientHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ry = h * 0.4;
    rx = Math.max(w * 0.4, ry * 1.3);
    const want = Math.round(Math.min(16000, Math.max(5000, w * h / 85)));
    if (want !== n) {
      n = want;
      th = new Float32Array(n); r = new Float32Array(n); band = new Float32Array(n); sp = new Float32Array(n);
      age = new Float32Array(n); life = new Float32Array(n); z = new Float32Array(n); head = new Uint8Array(n);
      for (let i = 0; i < n; i++) spawn(i, true);
    }
    ctx.fillStyle = `rgb(${BG})`; ctx.fillRect(0, 0, w, h);
  };

  const step = (dt) => {
    spin += dt * 0.035;
    for (let i = 0; i < n; i++) {
      age[i] += dt;
      if (age[i] > life[i]) { spawn(i, false); continue; }
      r[i] += (band[i] - r[i]) * 0.2 * dt;
      th[i] += dt * 0.34 * sp[i] / Math.pow(r[i] < 0.4 ? 0.4 : r[i], 1.5);
    }
  };

  const draw = (fade) => {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = `rgba(${BG}, ${fade})`;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    const cx = w / 2, cy = h * 0.5, c = Math.cos(rot), s = Math.sin(rot), ryt = ry * tilt, thick = ry * 0.02;
    for (let t = 0; t < 3; t++) {
      ctx.fillStyle = TINTS[t];
      for (let i = t; i < n; i += 3) {
        const a = th[i], rr = r[i];
        const depth = 0.5 + 0.5 * Math.sin(a);
        const x0 = Math.cos(a) * rr * rx, y0 = Math.sin(a) * rr * ryt + z[i] * thick * (0.6 + rr);
        const x = cx + x0 * c - y0 * s, y = cy + x0 * s + y0 * c;
        if (x < -4 || y < -4 || x > w + 4 || y > h + 4) continue;
        const d = (rr - 1) / 0.13;
        const ring = 0.22 + 0.78 * Math.exp(-d * d);
        const fin = age[i] < 1.5 ? age[i] / 1.5 : 1, fout = life[i] - age[i] < 2.5 ? (life[i] - age[i]) / 2.5 : 1;
        const al = ring * fin * fout * (0.25 + 0.75 * depth);
        if (head[i]) {
          ctx.globalAlpha = al * 0.16; ctx.fillRect(x - 4, y - 4, 9, 9);
          ctx.globalAlpha = al * 0.4; ctx.fillRect(x - 1.5, y - 1.5, 4, 4);
          ctx.globalAlpha = Math.min(1, al * 1.6); ctx.fillRect(x - 0.5, y - 0.5, 2, 2);
          continue;
        }
        ctx.globalAlpha = al * 0.7;
        const sz = 0.8 + depth * 1.0;
        ctx.fillRect(x, y, sz, sz);
      }
    }
  };

  const frame = (now) => {
    raf = 0;
    const dt = Math.min(0.05, (now - prev) / 1000 || 0.016); prev = now;
    rot += (-0.2 + (mx - 0.5) * 0.22 - rot) * 0.04;
    tilt += (1 + (my - 0.5) * 0.24 - tilt) * 0.04;
    step(dt);
    draw(0.1);
    run();
  };
  const run = () => { if (!raf && !document.hidden && !still.matches) { prev = performance.now(); raf = requestAnimationFrame(frame); } };

  // A formed picture from the first paint: run the motion ahead, then lay down the trails.
  const settle = () => {
    for (let k = 0; k < 240; k++) step(0.05);
    for (let k = 0; k < 40; k++) { step(0.016); draw(0.1); }
  };

  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') { mx = e.clientX / w; my = e.clientY / h; } }, { passive: true });
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { size(); settle(); }, 120); }, { passive: true });
  document.addEventListener('visibilitychange', run);
  still.addEventListener('change', run);
  size();
  settle();
  run();
})();
