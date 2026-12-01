// The lens: it follows the pointer, and drifts on its own when the pointer is still or there is none.
// It only writes two CSS variables; the masks in site.css do the drawing.
(() => {
  const stage = document.querySelector('[data-stage]');
  if (!stage) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let w = innerWidth, h = innerHeight;
  let x = w * 0.64, y = h * 0.34, tx = x, ty = y;
  let last = -1e9, raf = 0;
  const put = () => { stage.style.setProperty('--x', x.toFixed(1) + 'px'); stage.style.setProperty('--y', y.toFixed(1) + 'px'); };

  const frame = (now) => {
    raf = 0;
    if (now - last > 2200) {
      const t = now / 1000;
      tx = w * (0.5 + 0.34 * Math.cos(t * 0.19));
      ty = h * (0.46 + 0.3 * Math.sin(t * 0.31));
    }
    const k = now - last > 2200 ? 0.02 : 0.11;
    x += (tx - x) * k; y += (ty - y) * k;
    put();
    run();
  };
  const run = () => { if (!raf && !document.hidden && !still.matches) raf = requestAnimationFrame(frame); };

  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    tx = e.clientX; ty = e.clientY; last = performance.now();
  }, { passive: true });
  addEventListener('resize', () => { w = innerWidth; h = innerHeight; }, { passive: true });
  document.addEventListener('visibilitychange', run);
  still.addEventListener('change', run);
  put();
  run();
})();
