(() => {
  'use strict';
  // Optional subtle button feedback. Audio is synthesized locally; no sound assets are downloaded.
  const SOUND_KEY = 'shadow19_button_sounds_v1';
  const soundToggle = document.getElementById('buttonSounds');
  let buttonSoundEnabled = localStorage.getItem(SOUND_KEY) !== 'false';
  if (soundToggle) soundToggle.checked = buttonSoundEnabled;
  let soundContext = null;
  function playButtonTick() {
    if (!buttonSoundEnabled) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      soundContext ||= new AudioContext();
      if (soundContext.state === 'suspended') soundContext.resume();
      const oscillator = soundContext.createOscillator();
      const gain = soundContext.createGain();
      oscillator.type = 'sine'; oscillator.frequency.value = 620;
      gain.gain.setValueAtTime(0.0001, soundContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.035, soundContext.currentTime + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, soundContext.currentTime + 0.045);
      oscillator.connect(gain); gain.connect(soundContext.destination);
      oscillator.start(); oscillator.stop(soundContext.currentTime + 0.05);
    } catch { /* Audio feedback is optional; the control action must still work. */ }
  }
  soundToggle?.addEventListener('change', () => {
    buttonSoundEnabled = soundToggle.checked;
    localStorage.setItem(SOUND_KEY, String(buttonSoundEnabled));
    if (buttonSoundEnabled) playButtonTick();
  });
  document.addEventListener('click', (event) => {
    if (!buttonSoundEnabled || event.target.closest('button[disabled]')) return;
    if (event.target.closest('button')) playButtonTick();
  }, true);

  const canvas = document.getElementById('matrixRain');
  if (!canvas) return;
  const lowPowerMode = window.innerWidth < 650 || (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  if (lowPowerMode) document.body.classList.add('low-power-mode');
  const wordLayer = document.createElement('div');
  wordLayer.className = 'matrix-word-rain';
  wordLayer.setAttribute('aria-hidden', 'true');
  const wordSets = ['SHADOW_19', 'RORO', 'CYBER DEFENSE', 'SYSTEM ONLINE', 'SECURE MODE', 'DIGITAL SHIELD', 'NETWORK WATCH', 'ACCESS VERIFIED', 'DATA FLOW', 'THREAT MONITOR'];
  const wordColumnCount = lowPowerMode ? 5 : 13;
  for (let i = 0; i < wordColumnCount; i += 1) {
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
    const ratio = Math.min(window.devicePixelRatio || 1, lowPowerMode ? 0.85 : 1.2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * ratio);
    canvas.height = Math.floor(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    fontSize = width < 600 ? 19 : width < 1100 ? 16 : 18;
    const count = Math.ceil(width / fontSize * (lowPowerMode ? .62 : 1)) + 2;
    columns = Array.from({ length: count }, (_, index) => ({ y: Math.random() * -height / fontSize, speed: .32 + Math.random() * .42, phase: index % 7 }));
    ctx.clearRect(0, 0, width, height);
  }
  function draw(time) {
    raf = 0;
    if (document.hidden || reduceMotion()) return;
    if (time - lastFrame < (lowPowerMode ? 92 : 55)) { raf = requestAnimationFrame(draw); return; }
    lastFrame = time;
    ctx.fillStyle = 'rgba(0, 5, 2, 0.075)';
    ctx.fillRect(0, 0, width, height);
    ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Consolas, monospace`;
    ctx.shadowBlur = lowPowerMode ? 4 : 11;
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
