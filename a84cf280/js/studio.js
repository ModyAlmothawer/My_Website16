(() => {
  'use strict';

  const ADMIN_CODE = 'RA1213'; // UI-only gate; never treat a client-side code as server security.
  const APP_VERSION = '3.2.0';
  const STUDIO_KEY = 'shadow19_visual_studio_v1';
  const WALLPAPER_MIGRATION_KEY = 'shadow19_wallpaper_default_310';
  const ADMIN_THEME_KEY = 'shadow19_admin_controls_v1';
  const LOGIN_KEY = 'shadow19_admin_session_v1';
  const UPDATE_DISMISS_KEY = 'shadow19_update_dismissed_v1';
  const $ = (id) => document.getElementById(id);
  const parse = (value, fallback) => { try { return JSON.parse(value) ?? fallback; } catch { return fallback; } };
  const readStudio = () => parse(localStorage.getItem(STUDIO_KEY), { wallpaper: 'assets/custom/roro-red-wallpaper.jpg', text: 'SHADOW_19 • RORO', symbol: '19', position: 'top-left', size: 100, showBrand: true });
  const readAdminSettings = () => parse(localStorage.getItem(ADMIN_THEME_KEY), { theme: 'green', intensity: 90, green: true, red: true });
  let visual = readStudio();
  if (!visual.wallpaper) visual.wallpaper = 'assets/custom/roro-red-wallpaper.jpg';
  let adminSettings = readAdminSettings();
  let pendingWallpaper = '';
  let pendingSticker = '';
  let latestUpdate = null;
  let lockUntil = 0;
  let failedLogins = 0;

  function notice(message, type = 'success') {
    const region = $('toastRegion');
    if (!region) return;
    const item = document.createElement('div');
    item.className = `toast ${type}`;
    item.textContent = message;
    region.appendChild(item);
    window.setTimeout(() => item.remove(), 3600);
  }

  function validImageSource(value) {
    return typeof value === 'string' && (/^https:\/\//i.test(value) || /^data:image\/(?:webp|png|jpeg|jpg|gif);base64,/i.test(value) || /^(?:\.\/)?assets\/custom\/[a-z0-9._-]+\.(?:webp|png|jpe?g|gif)$/i.test(value));
  }

  function safeBackground() {
    if (visual.wallpaper && validImageSource(visual.wallpaper)) {
      const source = visual.wallpaper.replace(/["\\\n\r]/g, '');
      document.body.style.backgroundImage = `linear-gradient(rgba(2,7,10,.42),rgba(2,7,10,.55)),url("${source}")`;
      document.body.style.backgroundPosition = 'center center';
      document.body.style.backgroundSize = 'cover';
      document.body.style.backgroundAttachment = window.matchMedia('(max-width: 700px)').matches ? 'scroll' : 'fixed';
    } else {
      document.body.style.backgroundImage = '';
      document.body.style.backgroundPosition = '';
      document.body.style.backgroundSize = '';
      document.body.style.backgroundAttachment = '';
    }
  }

  function makeBrandOverlay() {
    let root = $('liveBrandOverlay');
    if (!root) {
      root = document.createElement('div');
      root.id = 'liveBrandOverlay';
      root.className = 'custom-brand-overlay';
      root.setAttribute('aria-hidden', 'true');
      document.body.appendChild(root);
    }
    root.replaceChildren();
    if (visual.showBrand === false) { root.hidden = true; return; }
    root.hidden = false;
    if (visual.sticker && validImageSource(visual.sticker)) {
      const img = document.createElement('img');
      img.src = visual.sticker;
      img.alt = '';
      img.className = 'custom-brand-image';
      root.appendChild(img);
    }
    const badge = document.createElement('b');
    badge.className = 'custom-brand-symbol';
    badge.textContent = visual.symbol || '⛨';
    const caption = document.createElement('span');
    caption.className = 'custom-brand-caption';
    caption.textContent = visual.text || 'SHADOW_19 • OPERATIONS CENTER';
    root.append(badge, caption);
    root.dataset.position = visual.position || 'top-left';
    root.style.setProperty('--brand-scale', String(Math.min(1.8, Math.max(.6, Number(visual.size || 100) / 100))));
  }

  function applyStudio() {
    safeBackground();
    makeBrandOverlay();
    if ($('wallpaperUrl')) $('wallpaperUrl').value = visual.wallpaper && /^https:\/\//i.test(visual.wallpaper) ? visual.wallpaper : '';
    if ($('overlayTextInput')) $('overlayTextInput').value = visual.text || '';
    if ($('overlaySymbolInput')) $('overlaySymbolInput').value = visual.symbol || '⛨';
    if ($('overlayPosition')) $('overlayPosition').value = visual.position || 'top-left';
    if ($('overlayImagePath')) $('overlayImagePath').value = visual.sticker && !visual.sticker.startsWith('data:') ? visual.sticker : '';
    if ($('overlaySize')) $('overlaySize').value = String(visual.size || 100);
    if ($('overlaySizeLabel')) $('overlaySizeLabel').textContent = `${visual.size || 100}%`;
    updatePreview();
  }

  function updatePreview() {
    const preview = $('studioPreview');
    const sticker = $('studioPreviewSticker');
    if (!preview || !sticker) return;
    preview.style.backgroundImage = visual.wallpaper && validImageSource(visual.wallpaper)
      ? `linear-gradient(rgba(0,0,0,.42),rgba(0,0,0,.57)),url("${visual.wallpaper.replace(/["\\\n\r]/g, '')}")`
      : 'radial-gradient(circle at 75% 25%,rgba(0,255,92,.18),transparent 35%),linear-gradient(135deg,#020605,#07130c 58%,#030609)';
    $('studioPreviewSymbol').textContent = visual.symbol || '⛨';
    $('studioPreviewText').textContent = visual.text || 'SHADOW_19 • OPERATIONS CENTER';
    sticker.dataset.position = visual.position || 'top-left';
    sticker.style.setProperty('--brand-scale', String(Math.min(1.8, Math.max(.6, Number(visual.size || 100) / 100))));
    if (visual.sticker && validImageSource(visual.sticker)) {
      let img = sticker.querySelector('img');
      if (!img) { img = document.createElement('img'); img.alt = ''; sticker.prepend(img); }
      img.src = visual.sticker;
    } else sticker.querySelector('img')?.remove();
  }

  async function compressImage(file, maxDimension = 1500, quality = .78) {
    if (!file || !file.type.startsWith('image/')) throw new Error('اختار ملف صورة صالحًا.');
    if (file.size > 12 * 1024 * 1024) throw new Error('حجم الصورة أكبر من 12 ميجابايت.');
    let bitmap;
    try { bitmap = await createImageBitmap(file); }
    catch { throw new Error('تعذر قراءة الصورة. جرّب PNG أو JPG أو WebP.'); }
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('المتصفح لا يستطيع معالجة الصورة.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    return canvas.toDataURL('image/webp', quality);
  }

  function downloadDataImage(dataUrl, filename) {
    if (!dataUrl || !/^data:image\//i.test(dataUrl)) return false;
    const anchor = document.createElement('a');
    anchor.href = dataUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    return true;
  }

  function exportStudioImages() {
    const bg = pendingWallpaper || visual.wallpaper;
    const sticker = pendingSticker || visual.sticker;
    let count = 0;
    if (bg && downloadDataImage(bg, 'shadow-wallpaper.webp')) count += 1;
    if (sticker && downloadDataImage(sticker, 'shadow-overlay.webp')) count += 1;
    if (!count) return notice('لا توجد صور محلية للتصدير. ارفع صورة أولًا أو استخدم رابطًا مباشرًا.', 'error');
    notice('تم تنزيل الصور. ضعها داخل assets/custom ثم استخدم مسارها في محرر الخلفية.');
  }

  function saveVisual() {
    visual = {
      ...visual,
      text: String($('overlayTextInput')?.value || '').trim().slice(0, 48),
      symbol: String($('overlaySymbolInput')?.value || '⛨').trim().slice(0, 5),
      position: $('overlayPosition')?.value || 'top-left',
      size: Number($('overlaySize')?.value || 100),
      showBrand: true,
      wallpaper: pendingWallpaper || visual.wallpaper || '',
      sticker: pendingSticker || visual.sticker || ''
    };
    try {
      localStorage.setItem(STUDIO_KEY, JSON.stringify(visual));
      pendingWallpaper = '';
      pendingSticker = '';
      applyStudio();
      notice('تم حفظ الخلفية والعلامة على هذا الجهاز.');
    } catch (error) {
      notice('مساحة التخزين امتلأت. استخدم صورة أصغر أو صدّر التصميم.', 'error');
    }
  }

  function downloadJSON(filename, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function compareVersions(a, b) {
    const left = String(a || '0').split('.').map((x) => Number.parseInt(x, 10) || 0);
    const right = String(b || '0').split('.').map((x) => Number.parseInt(x, 10) || 0);
    for (let i = 0; i < Math.max(left.length, right.length); i += 1) {
      const delta = (left[i] || 0) - (right[i] || 0);
      if (delta) return delta > 0 ? 1 : -1;
    }
    return 0;
  }

  async function checkForUpdates(showResult = false) {
    try {
      const response = await fetch(`./updates.json?check=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!data || typeof data.version !== 'string') throw new Error('Invalid update manifest');
      latestUpdate = data;
      const available = compareVersions(data.version, APP_VERSION) > 0;
      const banner = $('updateNotice');
      if (banner && available && sessionStorage.getItem(UPDATE_DISMISS_KEY) !== data.version) {
        $('updateNoticeTitle').textContent = data.title || 'تحديث جديد متاح';
        $('updateNoticeText').textContent = data.message || 'يتوفر إصدار جديد من Shadow_19.';
        $('updateNoticeVersion').textContent = `الإصدار الحالي ${APP_VERSION} ← الجديد ${data.version}`;
        banner.hidden = false;
      } else if (banner && !available) banner.hidden = true;
      if (showResult) notice(available ? `يوجد تحديث ${data.version} متاح للمستخدمين.` : `التطبيق محدث على الإصدار ${APP_VERSION}.`, available ? 'success' : 'success');
      return available;
    } catch (error) {
      if (showResult) notice('لم أستطع قراءة updates.json. تأكد أنه مرفوع في جذر الموقع.', 'error');
      return false;
    }
  }

  async function applyAvailableUpdate() {
    const button = $('updateNowBtn');
    if (button) { button.disabled = true; button.textContent = 'جارٍ تجهيز التحديث…'; }
    try {
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration) await registration.unregister();
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.filter((key) => key.startsWith('shadow19-')).map((key) => caches.delete(key)));
      }
      window.location.reload();
    } catch {
      window.location.reload();
    }
  }

  function requireAdmin() {
    const isLogged = sessionStorage.getItem(LOGIN_KEY) === 'active';
    $('adminLoginPanel').hidden = isLogged;
    $('adminWorkspace').hidden = !isLogged;
    if (isLogged) {
      $('adminThemeSelect').value = adminSettings.theme || 'green';
      $('matrixIntensity').value = String(adminSettings.intensity ?? 90);
      $('matrixIntensityLabel').textContent = `${adminSettings.intensity ?? 90}%`;
      $('greenLightToggle').checked = adminSettings.green !== false;
      $('redLightToggle').checked = adminSettings.red !== false;
    }
  }

  function addLessonFromAdmin() {
    const title = $('newLessonTitle').value.trim();
    const body = $('newLessonBody').value.trim();
    const practice = $('newLessonPractice').value.trim();
    const example = $('newLessonExample').value.trim();
    if (title.length < 4 || body.length < 40) {
      notice('اكتب عنوانًا واضحًا وشرحًا لا يقل عن 40 حرفًا.', 'error');
      return;
    }
    const blocks = [['الفكرة والشرح الأساسي', body]];
    if (practice) blocks.push(['خطوات وتطبيق عملي آمن', practice]);
    if (example) blocks.push(['نقاط إضافية ومراجعة', example]);
    try {
      const item = window.Shadow19Academy?.addLesson({ title, time: $('newLessonDuration').value.trim() || '15 دقيقة', blocks, example: example || 'راجع المفاهيم الأساسية وطبّقها في بيئة تدريب تملكها.' });
      if (!item) throw new Error('واجهة الأكاديمية غير جاهزة.');
      $('newLessonTitle').value = '';
      $('newLessonBody').value = '';
      $('newLessonPractice').value = '';
      $('newLessonExample').value = '';
      notice('تمت إضافة الدرس إلى الأكاديمية على هذا الجهاز. نزّل ملف المحتوى لنشره للكل.');
    } catch (error) { notice(error.message || 'تعذر إضافة الدرس.', 'error'); }
  }

  function exportLessons() {
    const lessons = window.Shadow19Academy?.getAllCustomLessons?.() || [];
    downloadJSON('custom-lessons.json', { schemaVersion: 1, lessons });
    notice('تم تنزيل ملف الدروس. ارفعه إلى data/custom-lessons.json.');
  }

  function exportUpdateManifest() {
    const version = $('releaseVersion').value.trim();
    const title = $('releaseTitle').value.trim();
    const message = $('releaseNotes').value.trim();
    if (!/^\d+\.\d+\.\d+$/.test(version) || compareVersions(version, APP_VERSION) <= 0) {
      notice(`اكتب إصدارًا أحدث من ${APP_VERSION} بصيغة 2.3.0.`, 'error');
      return;
    }
    if (!title || message.length < 8) { notice('اكتب عنوانًا وملاحظات مفيدة للمستخدمين.', 'error'); return; }
    downloadJSON('updates.json', { version, title, message, publishedAt: new Date().toISOString(), mandatory: false, minVersion: APP_VERSION });
    notice('ملف التحديث جاهز. ارفعه باسم updates.json إلى جذر المستودع.');
  }

  function saveAdminControls() {
    adminSettings = {
      theme: $('adminThemeSelect').value,
      intensity: Number($('matrixIntensity').value),
      green: $('greenLightToggle').checked,
      red: $('redLightToggle').checked
    };
    localStorage.setItem(ADMIN_THEME_KEY, JSON.stringify(adminSettings));
    document.documentElement.dataset.theme = adminSettings.theme;
    const canvas = $('matrixRain');
    if (canvas) canvas.style.opacity = String(adminSettings.intensity / 100);
    const wordRain = document.querySelector('.matrix-word-rain');
    if (wordRain) wordRain.style.opacity = String(Math.min(0.58, adminSettings.intensity / 170));
    document.body.classList.toggle('green-light-off', !adminSettings.green);
    document.body.classList.toggle('red-light-off', !adminSettings.red);
    const themeChoices = document.querySelectorAll('.theme-choice');
    themeChoices.forEach((button) => button.classList.toggle('selected', button.dataset.theme === adminSettings.theme));
    notice('تم حفظ إعدادات غرفة العمليات على هذا الجهاز.');
  }

  function exportSiteSettings() {
    if ((visual.wallpaper && visual.wallpaper.startsWith('data:image/')) || (visual.sticker && visual.sticker.startsWith('data:image/'))) {
      notice('الصورة محفوظة داخل المتصفح. نزّلها بزر «تنزيل الصور للمشروع»، ارفعها إلى assets/custom، ثم استخدم مسارها قبل تصدير site-settings.json.', 'error');
      return;
    }
    downloadJSON('site-settings.json', {
      theme: adminSettings.theme,
      matrixIntensity: adminSettings.intensity,
      greenLight: adminSettings.green,
      redLight: adminSettings.red,
      visual: { ...visual, wallpaper: visual.wallpaper || '', sticker: visual.sticker || '' }
    });
    notice('تم تصدير ملف إعدادات التصميم.');
  }

  async function loadPublishedSiteSettings() {
    try {
      const response = await fetch(`./site-settings.json?v=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) return;
      const data = await response.json();
      const localVisualRaw = localStorage.getItem(STUDIO_KEY);
      const localAdminRaw = localStorage.getItem(ADMIN_THEME_KEY);
      visual = { ...(data.visual || {}), ...(localVisualRaw ? readStudio() : {}) };
      adminSettings = { ...(data.controls || {}), ...(localAdminRaw ? readAdminSettings() : {}) };
      applyStudio();
      saveAdminControlsInitial();
    } catch (error) {
      console.info('Published site settings are not available; local defaults remain active.', error);
    }
  }

  function wireStudio() {
    $('wallpaperFile')?.addEventListener('change', async (event) => {
      const file = event.target.files?.[0]; if (!file) return;
      try { pendingWallpaper = await compressImage(file, 1600, .76); visual.wallpaper = pendingWallpaper; updatePreview(); notice('تم تجهيز الخلفية للمعاينة. اضغط حفظ لتطبيقها.'); }
      catch (error) { notice(error.message, 'error'); }
    });
    $('overlayImagePath')?.addEventListener('input', (event) => {
      const value = event.target.value.trim();
      if (!value) return;
      if (!validImageSource(value)) return notice('استخدم رابط HTTPS أو مسارًا مثل assets/custom/shadow-overlay.webp.', 'error');
      visual.sticker = value; pendingSticker = ''; updatePreview();
    });
    $('overlayImageFile')?.addEventListener('change', async (event) => {
      const file = event.target.files?.[0]; if (!file) return;
      try { pendingSticker = await compressImage(file, 600, .84); visual.sticker = pendingSticker; updatePreview(); notice('تم تجهيز الشعار للمعاينة. اضغط حفظ لحفظه.'); }
      catch (error) { notice(error.message, 'error'); }
    });
    $('applyWallpaperBtn')?.addEventListener('click', () => {
      const url = $('wallpaperUrl').value.trim();
      if (!url) { if (pendingWallpaper) { visual.wallpaper = pendingWallpaper; updatePreview(); return notice('الخلفية جاهزة. اضغط حفظ كل التعديلات.'); } return notice('اختار صورة من زر اختيار صورة من الهاتف أولًا.', 'error'); }
      if (!validImageSource(url)) return notice('استخدم رابط HTTPS أو مسارًا داخل assets/custom مثل assets/custom/wallpaper.webp.', 'error');
      visual.wallpaper = url; pendingWallpaper = ''; updatePreview(); notice('تم تجهيز الرابط للمعاينة. اضغط حفظ.');
    });
    $('clearWallpaperBtn')?.addEventListener('click', () => { visual.wallpaper = ''; pendingWallpaper = ''; $('wallpaperUrl').value = ''; updatePreview(); notice('تمت إزالة الخلفية من المعاينة. احفظ التغييرات للتأكيد.'); });
    $('overlaySize')?.addEventListener('input', (event) => { $('overlaySizeLabel').textContent = `${event.target.value}%`; visual.size = Number(event.target.value); updatePreview(); });
    ['overlayTextInput','overlaySymbolInput','overlayPosition'].forEach((id) => $(id)?.addEventListener('input', () => {
      visual.text = $('overlayTextInput').value; visual.symbol = $('overlaySymbolInput').value; visual.position = $('overlayPosition').value; updatePreview();
    }));
    $('saveOverlayBtn')?.addEventListener('click', saveVisual);
    $('saveStudioBtn')?.addEventListener('click', saveVisual);
    $('exportStudioImagesBtn')?.addEventListener('click', exportStudioImages);
    $('removeOverlayBtn')?.addEventListener('click', () => { visual.text = ''; visual.symbol = ''; visual.sticker = ''; pendingSticker = ''; visual.showBrand = false; localStorage.setItem(STUDIO_KEY, JSON.stringify(visual)); applyStudio(); notice('تمت إزالة العلامة والشعار.'); });
    $('resetStudioBtn')?.addEventListener('click', () => { visual = { wallpaper:'assets/custom/roro-red-wallpaper.jpg', text:'SHADOW_19 • RORO', symbol:'19', position:'top-left', size:100, showBrand:true }; pendingSticker = ''; pendingWallpaper = ''; localStorage.removeItem(STUDIO_KEY); applyStudio(); notice('تم إرجاع الخلفية والعلامة إلى تصميم Shadow_19 الأصلي.'); });

    $('adminLoginForm')?.addEventListener('submit', (event) => {
      event.preventDefault();
      if (Date.now() < lockUntil) return notice('تم إيقاف محاولات الدخول مؤقتًا. حاول بعد قليل.', 'error');
      const entered = $('adminAccessCode').value;
      if (entered === ADMIN_CODE) {
        failedLogins = 0;
        sessionStorage.setItem(LOGIN_KEY, 'active');
        $('adminAccessCode').value = '';
        requireAdmin();
        notice('تم فتح غرفة الإدارة.');
      } else {
        failedLogins += 1;
        if (failedLogins >= 5) { lockUntil = Date.now() + 30000; failedLogins = 0; }
        notice('رمز الإدارة غير صحيح.', 'error');
      }
    });
    $('adminLogoutBtn')?.addEventListener('click', () => { sessionStorage.removeItem(LOGIN_KEY); requireAdmin(); notice('تم إنهاء جلسة الإدارة.'); });
    $('addLessonBtn')?.addEventListener('click', addLessonFromAdmin);
    $('exportLessonsBtn')?.addEventListener('click', exportLessons);
    $('exportUpdateBtn')?.addEventListener('click', exportUpdateManifest);
    $('matrixIntensity')?.addEventListener('input', (event) => $('matrixIntensityLabel').textContent = `${event.target.value}%`);
    $('saveAdminSettingsBtn')?.addEventListener('click', saveAdminControls);
    $('downloadSiteSettingsBtn')?.addEventListener('click', exportSiteSettings);
    $('adminCheckUpdateBtn')?.addEventListener('click', () => checkForUpdates(true));
    $('clearLocalStudioBtn')?.addEventListener('click', () => {
      if (!window.confirm('هل تريد مسح الخلفية والعلامة والإعدادات البصرية المحفوظة على هذا الجهاز؟')) return;
      localStorage.removeItem(STUDIO_KEY); localStorage.removeItem(ADMIN_THEME_KEY); visual = { wallpaper:'assets/custom/roro-red-wallpaper.jpg', text:'SHADOW_19 • RORO', symbol:'19', position:'top-left', size:100, showBrand:true }; localStorage.setItem(STUDIO_KEY, JSON.stringify(visual)); adminSettings = { theme: 'green', intensity: 90, green: true, red: true }; applyStudio(); saveAdminControls(); notice('تم مسح التخصيص المحلي والعودة إلى الخلفية الأصلية.');
    });
    $('updateLaterBtn')?.addEventListener('click', () => {
      if (latestUpdate?.version) sessionStorage.setItem(UPDATE_DISMISS_KEY, latestUpdate.version);
      $('updateNotice').hidden = true;
    });
    $('updateNowBtn')?.addEventListener('click', applyAvailableUpdate);
  }

  function initialize() {
    visual = readStudio();
    if (localStorage.getItem(WALLPAPER_MIGRATION_KEY) !== 'done') {
      if (!visual.wallpaper) visual.wallpaper = 'assets/custom/roro-red-wallpaper.jpg';
      localStorage.setItem(STUDIO_KEY, JSON.stringify(visual));
      localStorage.setItem(WALLPAPER_MIGRATION_KEY, 'done');
    }
    adminSettings = readAdminSettings();
    applyStudio();
    requireAdmin();
    saveAdminControlsInitial();
    wireStudio();
    loadPublishedSiteSettings();
    checkForUpdates(false);
    window.setInterval(() => checkForUpdates(false), 5 * 60 * 1000);
  }

  function saveAdminControlsInitial() {
    document.documentElement.dataset.theme = adminSettings.theme || 'green';
    const canvas = $('matrixRain');
    if (canvas) canvas.style.opacity = String((adminSettings.intensity ?? 90) / 100);
    const wordRain = document.querySelector('.matrix-word-rain');
    if (wordRain) wordRain.style.opacity = String(Math.min(0.58, (adminSettings.intensity ?? 90) / 170));
    document.body.classList.toggle('green-light-off', adminSettings.green === false);
    document.body.classList.toggle('red-light-off', adminSettings.red === false);
  }

  document.addEventListener('DOMContentLoaded', initialize);
})();
