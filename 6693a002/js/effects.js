(() => {
  'use strict';
  const canvas = document.getElementById('matrixRain');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;
  const glyphs = '01アイウエオカキクケコサシスセソタチツテトABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>[]{}#$%&*+-/\\';
  let width = 0, height = 0, columns = [], fontSize = 15, lastFrame = 0, raf = 0;
  const reduceMotion = () => document.body.classList.contains('reduce-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.25);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * ratio);
    canvas.height = Math.floor(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    fontSize = width < 600 ? 18 : 22;
    const count = Math.ceil(width / fontSize);
    columns = Array.from({ length: count }, () => Math.random() * -height / fontSize);
  }
  function draw(time) {
    raf = 0;
    if (document.hidden || reduceMotion()) return;
    if (time - lastFrame < 48) { raf = requestAnimationFrame(draw); return; }
    lastFrame = time;
    ctx.fillStyle = 'rgba(5, 10, 14, 0.045)';
    ctx.fillRect(0, 0, width, height);
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#61f2a2';
    ctx.font = `700 ${fontSize}px ui-monospace, monospace`;
    ctx.shadowBlur = width < 600 ? 7 : 10;
    ctx.shadowColor = accent;
    columns.forEach((y, index) => {
      const char = glyphs[Math.floor(Math.random() * glyphs.length)];
      const x = index * fontSize;
      const headY = y * fontSize;
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.56 + Math.random() * 0.34;
      ctx.fillText(char, x, headY);
      if (headY - fontSize * 2 > 0) {
        ctx.fillStyle = '#c9ffe0';
        ctx.globalAlpha = 0.92;
        ctx.fillText(glyphs[Math.floor(Math.random() * glyphs.length)], x, headY - fontSize);
      }
      if (headY > height && Math.random() > 0.975) columns[index] = -Math.random() * 30;
      else columns[index] = y + (width < 600 ? 0.38 : 0.52);
    });
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(draw);
  }
  function start() {
    if (reduceMotion() || document.hidden) return;
    if (!raf) raf = requestAnimationFrame(draw);
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  resize();
  start();
  window.addEventListener('resize', () => { resize(); start(); }, { passive: true });
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  const observer = new MutationObserver(() => {
    if (reduceMotion()) { stop(); ctx.clearRect(0, 0, width, height); }
    else start();
  });
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
})();


