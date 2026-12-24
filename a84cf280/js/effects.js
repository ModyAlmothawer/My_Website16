(() => {
  'use strict';
  let clickAudioContext = null;
  document.addEventListener('click', (event) => {
    const button = event.target.closest('button, [role=button]');
    if (!button || button.disabled || button.dataset.noClickSound === 'true') return;
    try {
      clickAudioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      if (clickAudioContext.state === 'suspended') clickAudioContext.resume();
      const oscillator = clickAudioContext.createOscillator();
      const gain = clickAudioContext.createGain();
      oscillator.type = 'sine'; oscillator.frequency.value = 720;
      gain.gain.setValueAtTime(0.018, clickAudioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, clickAudioContext.currentTime + 0.045);
      oscillator.connect(gain); gain.connect(clickAudioContext.destination);
      oscillator.start(); oscillator.stop(clickAudioContext.currentTime + 0.05);
    } catch {}
  }, { passive: true });
  const canvas = document.getElementById('matrixRain');
  if (!canvas) return;
  const wordLayer = document.createElement('div');
  wordLayer.className = 'matrix-word-rain';
  wordLayer.setAttribute('aria-hidden', 'true');
  const wordSets = ['SHADOW_19', 'RORO', 'CYBER DEFENSE', 'SYSTEM ONLINE', 'SECURE MODE', 'DIGITAL SHIELD', 'NETWORK WATCH', 'ACCESS VERIFIED', 'DATA FLOW', 'THREAT MONITOR'];
  for (let i = 0; i < 13; i += 1) {
    const column = document.createElement('span');
    column.className = 'matrix-word-column';
    column.textContent = Array.from({length: 7}, (_, j) => wordSets[(i + j * 3) % wordSets.length]).join('   •   ');
    column.style.left = `${(i * 8.1) + 1}%`;
    column.style.animationDuration = `${18 + (i % 5) * 4}s`;
    column.style.animationDelay = `${-((i * 2.7) % 22)}s`;
    column.style.setProperty('--word-shift', `${(i % 3) * 18}px`);
    wordLayer.appendChild(column);
  }
  document.body.appendChild(wordLayer);
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;
  const glyphs = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロ<>[]{}#$%&*+-/\\';
  let width = 0, height = 0, columns = [], fontSize = 15, lastFrame = 0, raf = 0;
  const reduceMotion = () => document.body.classList.contains('reduce-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 0.8 : 1);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * ratio);
    canvas.height = Math.floor(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    fontSize = width < 600 ? 22 : width < 1100 ? 20 : 18;
    const count = Math.ceil(width / fontSize) + 2;
    columns = Array.from({ length: count }, (_, index) => ({ y: Math.random() * -height / fontSize, speed: .32 + Math.random() * .42, phase: index % 7 }));
    ctx.clearRect(0, 0, width, height);
  }
  function draw(time) {
    raf = 0;
    if (document.hidden || reduceMotion()) return;
    if (time - lastFrame < (width < 700 ? 75 : 55)) { raf = requestAnimationFrame(draw); return; }
    lastFrame = time;
    ctx.fillStyle = 'rgba(0, 5, 2, 0.075)';
    ctx.fillRect(0, 0, width, height);
    ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Consolas, monospace`;
    ctx.shadowBlur = width < 600 ? 9 : 13;
    ctx.shadowColor = '#00ff55';
    columns.forEach((stream, index) => {
      const x = index * fontSize;
      const y = stream.y * fontSize;
      const char = glyphs[Math.floor(Math.random() * glyphs.length)];
      ctx.globalAlpha = .68 + Math.random() * .3;
      ctx.fillStyle = Math.random() > .08 ? '#00e84b' : '#63ff91';
      ctx.fillText(char, x, y);
      if (y - fontSize > 0) {
        ctx.globalAlpha = Math.random() > .45 ? .96 : .72;
        ctx.fillStyle = '#d8ffe3';
        ctx.fillText(glyphs[Math.floor(Math.random() * glyphs.length)], x, y - fontSize);
      }
      if (y > height && Math.random() > .972) {
        stream.y = -Math.random() * 45;
        stream.speed = .32 + Math.random() * .48;
      } else {
        stream.y += stream.speed;
      }
    });
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(draw);
  }
  function start() {
    wordLayer.hidden = reduceMotion() || document.hidden;
    if (reduceMotion() || document.hidden) return;
    if (!raf) raf = requestAnimationFrame(draw);
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; wordLayer.hidden = true; }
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
