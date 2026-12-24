(() => {
  'use strict';

  const ADMIN_CODE = 'RA1213'; // UI-only gate; never treat a client-side code as server security.
  const APP_VERSION = '3.3.0';
  const STUDIO_KEY = 'shadow19_visual_studio_v1';
  const WALLPAPER_MIGRATION_KEY = 'shadow19_wallpaper_default_310';
  const ADMIN_THEME_KEY = 'shadow19_admin_controls_v1';
  const LOGIN_KEY = 'shadow19_admin_session_v1';
  const UPDATE_DISMISS_KEY = 'shadow19_update_dismissed_v2';
  const VISUAL_DB = 'shadow19_visual_assets_v1';
  const VISUAL_STORE = 'images';
  let selectedWallpaperFile = null;
  let selectedStickerFile = null;
  let cloudSettingsUnsubscribe = null;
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
    return typeof value === 'string' && (/^https:\/\//i.test(value) || /^blob:/i.test(value) || /^data:image\/(?:webp|png|jpeg|jpg|gif);base64,/i.test(value) || /^(?:\.\/)?assets\/custom\/[a-z0-9._-]+\.(?:webp|png|jpe?g|gif)$/i.test(value));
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
    if ($('overlayTextInput')) $('overlayTextInput').value = visual.text || '';
    if ($('overlaySymbolInput')) $('overlaySymbolInput').value = visual.symbol || '⛨';
    if ($('overlayPosition')) $('overlayPosition').value = visual.position || 'top-left';
    if ($('overlayImagePath')) $('overlayImagePath').value = visual.sticker && !/^(?:data:|blob:)/i.test(visual.sticker) ? visual.sticker : '';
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

  function openVisualDB() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('التخزين الآمن للصور غير مدعوم في هذا المتصفح.'));
      const request = indexedDB.open(VISUAL_DB, 1);
      request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(VISUAL_STORE)) request.result.createObjectStore(VISUAL_STORE); };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('تعذر فتح مساحة الصور.'));
    });
  }
  async function imageStore(key, blob) {
    const db = await openVisualDB();
    await new Promise((resolve, reject) => { const tx = db.transaction(VISUAL_STORE, 'readwrite'); tx.objectStore(VISUAL_STORE).put(blob, key); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
    db.close();
  }
  async function imageLoad(key) {
    const db = await openVisualDB();
    const blob = await new Promise((resolve, reject) => { const request = db.transaction(VISUAL_STORE, 'readonly').objectStore(VISUAL_STORE).get(key); request.onsuccess = () => resolve(request.result || null); request.onerror = () => reject(request.error); });
    db.close();
    return blob ? URL.createObjectURL(blob) : '';
  }
  async function persistVisual() {
    const stored = { ...visual };
    for (const key of ['wallpaper', 'sticker']) {
      const value = stored[key];
      if (typeof value === 'string' && (value.startsWith('data:image/') || value.startsWith('blob:'))) {
        const blob = await (await fetch(value)).blob();
        await imageStore(key, blob);
        stored[key] = `idb:${key}`;
      }
    }
    localStorage.setItem(STUDIO_KEY, JSON.stringify(stored));
  }
  async function restoreVisualImages() {
    let migratedLegacyImage = false;
    for (const key of ['wallpaper', 'sticker']) {
      const value = String(visual[key] || '');
      try {
        if (/^data:image\//i.test(value)) {
          const blob = await (await fetch(value)).blob();
          await imageStore(key, blob);
          visual[key] = await imageLoad(key) || value;
          visual.localOverride = true;
          migratedLegacyImage = true;
        } else if (value.startsWith('idb:')) {
          visual[key] = await imageLoad(key) || (key === 'wallpaper' ? 'assets/custom/roro-red-wallpaper.jpg' : '');
        }
      } catch {
        visual[key] = key === 'wallpaper' ? 'assets/custom/roro-red-wallpaper.jpg' : '';
      }
    }
    if (migratedLegacyImage) await persistVisual().catch(() => {});
  }
  function loadImageElement(file) {
    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => { URL.revokeObjectURL(objectUrl); resolve(image); };
      image.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error('تعذر قراءة الصورة. جرّب JPG أو PNG أو WebP.')); };
      image.src = objectUrl;
    });
  }
  async function compressImage(file, maxDimension = 1280, quality = .66) {
    if (!file || !(file.type || '').startsWith('image/')) throw new Error('اختار صورة JPG أو PNG أو WebP من الجهاز.');
    if (file.size > 15 * 1024 * 1024) throw new Error('الصورة أكبر من 15 ميجابايت. اختار صورة أصغر.');
    let width, height, drawable, bitmap = null;
    if ('createImageBitmap' in window) {
      try { bitmap = await createImageBitmap(file); drawable = bitmap; width = bitmap.width; height = bitmap.height; } catch { /* use HTMLImageElement fallback */ }
    }
    if (!drawable) { drawable = await loadImageElement(file); width = drawable.naturalWidth; height = drawable.naturalHeight; }
    if (!width || !height) throw new Error('ملف الصورة لا يحتوي على أبعاد صالحة.');
    const scale = Math.min(1, maxDimension / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale)); canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d', { alpha: true });
    if (!context) { bitmap?.close?.(); throw new Error('المتصفح لا يستطيع معالجة الصورة.'); }
    context.drawImage(drawable, 0, 0, canvas.width, canvas.height); bitmap?.close?.();
    let output = canvas.toDataURL('image/webp', quality);
    if (!output.startsWith('data:image/webp')) output = canvas.toDataURL('image/jpeg', .72);
    if (output.length > 5_500_000) output = canvas.toDataURL('image/jpeg', .55);
    return output;
  }
  async function dataUrlToFile(dataUrl, filename) {
    const blob = await (await fetch(dataUrl)).blob();
    return new File([blob], filename, { type: blob.type || 'image/webp' });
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

  async function exportStudioImages() {
    const assets = [
      [pendingWallpaper || visual.wallpaper, 'shadow-wallpaper.webp'],
      [pendingSticker || visual.sticker, 'shadow-overlay.webp']
    ].filter(([value]) => value && /^(?:data:image\/|blob:)/i.test(value));
    if (!assets.length) return notice('لا توجد صور محلية للتصدير. اختر صورة من جهازك أولًا.', 'error');
    try {
      for (const [source, filename] of assets) {
        const blob = await (await fetch(source)).blob();
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename;
        document.body.appendChild(anchor); anchor.click(); anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1800);
      }
      notice('تم تنزيل الصور. ضعها داخل assets/custom ثم استخدم مسارها عند تصدير إعدادات التصميم.');
    } catch (error) { notice(`تعذر تصدير الصورة من مساحة الجهاز: ${error.message || 'خطأ غير معروف'}`, 'error'); }
  }

  async function saveVisual() {
    visual = {
      ...visual,
      localOverride: true,
      text: String($('overlayTextInput')?.value || '').trim().slice(0, 48),
      symbol: String($('overlaySymbolInput')?.value || '⛨').trim().slice(0, 5),
      position: $('overlayPosition')?.value || 'top-left',
      size: Number($('overlaySize')?.value || 100),
      showBrand: true,
      wallpaper: pendingWallpaper || visual.wallpaper || '',
      sticker: pendingSticker || visual.sticker || ''
    };
    applyStudio();
    try {
      await persistVisual();
      pendingWallpaper = ''; pendingSticker = '';
      notice('تم حفظ الخلفية والعلامة على الجهاز.');
    } catch (error) {
      notice(`تم تطبيق الصورة، لكن تعذر حفظها محليًا: ${error.message || 'مساحة التخزين غير متاحة'}`, 'error');
    }
  }
  async function publishVisualToCloud() {
    const cloud = window.Shadow19Cloud;
    if (!cloud?.currentUser) return notice('افتح غرفة الإدارة وسجّل الدخول إلى Firebase أولًا، ثم أعد النشر.', 'error');
    const button = $('publishVisualBtn');
    if (button) { button.disabled = true; button.textContent = 'جارٍ رفع الصورة…'; }
    try {
      let wallpaper = visual.wallpaper || '';
      let sticker = visual.sticker || '';
      if (pendingWallpaper || /^(?:data:image\/|blob:)/i.test(wallpaper)) {
        const file = await dataUrlToFile(pendingWallpaper || wallpaper, 'shadow19-wallpaper.webp');
        wallpaper = (await cloud.uploadVisualAsset(file, 'wallpaper')).url;
      }
      if (pendingSticker || /^(?:data:image\/|blob:)/i.test(sticker)) {
        const file = await dataUrlToFile(pendingSticker || sticker, 'shadow19-overlay.webp');
        sticker = (await cloud.uploadVisualAsset(file, 'overlay')).url;
      }
      const published = { ...visual, wallpaper, sticker };
      await cloud.publishSiteSettings(published);
      visual = published; delete visual.localOverride; pendingWallpaper = ''; pendingSticker = ''; selectedWallpaperFile = null; selectedStickerFile = null;
      await persistVisual(); applyStudio();
      notice('تم رفع الخلفية ونشر إعدادات التصميم للمستخدمين المتصلين.');
    } catch (error) { notice(error.message || 'تعذر نشر الخلفية. راجع تسجيل دخول Firebase وقواعد Storage/Firestore.', 'error'); }
    finally { if (button) { button.disabled = false; button.textContent = 'نشر الخلفية لجميع المستخدمين'; } }
  }
  function subscribePublishedVisuals() {
    if (cloudSettingsUnsubscribe || !window.Shadow19Cloud?.subscribeSiteSettings) return;
    cloudSettingsUnsubscribe = window.Shadow19Cloud.subscribeSiteSettings((data) => {
      if (!data?.published || data.app !== 'SHADOW_19' || !data.visual) return;
      const remote = data.visual;
      // Do not replace an image while the manager is actively editing this device.
      if (document.getElementById('page-theme-editor')?.classList.contains('active')) return;
      visual = { ...visual, ...remote };
      applyStudio();
      persistVisual().catch(() => {});
    }, (error) => console.info('[SHADOW_19] Cloud visual settings unavailable:', error.message));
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

  function notifyNewRelease(data) {
    const notifiedKey = `shadow19_notified_${data.version}`;
    if (localStorage.getItem(notifiedKey) === '1' || window.Notification?.permission !== 'granted') return;
    localStorage.setItem(notifiedKey, '1');
    if (navigator.serviceWorker?.getRegistration) {
      navigator.serviceWorker.getRegistration().then((reg) => {
        if (reg) return reg.showNotification(data.title || 'تحديث SHADOW_19 متاح', { body: data.message || 'افتح التطبيق لمراجعة التحديث وتثبيته.', tag: `shadow19-${data.version}`, data: { url: './' } });
        new Notification('تحديث SHADOW_19 متاح', { body: data.message || 'افتح التطبيق لمراجعة التحديث.' });
      }).catch(() => {});
    } else new Notification('تحديث SHADOW_19 متاح', { body: data.message || 'افتح التطبيق لمراجعة التحديث.' });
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
        notifyNewRelease(data);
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
      const registration = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
      if (registration) { registration.waiting?.postMessage({ type: 'SKIP_WAITING' }); }
      if (registration) {
        await registration.update();
        const candidate = registration.installing || registration.waiting;
        if (candidate && candidate.state !== 'activated') {
          await new Promise((resolve) => {
            let settled = false;
            const finish = () => { if (settled) return; settled = true; clearTimeout(timer); candidate.removeEventListener('statechange', onState); resolve(); };
            const onState = () => { if (candidate.state === 'activated' || candidate.state === 'redundant') finish(); };
            const timer = window.setTimeout(finish, 8000);
            candidate.addEventListener('statechange', onState);
            onState();
          });
        }
      }
      // Cache cleanup is handled by the newly activated service worker. Deleting caches
      // here could accidentally remove the cache that belongs to the new release.
      const refreshUrl = new URL(window.location.href);
      refreshUrl.searchParams.set('s19refresh', String(Date.now()));
      window.location.replace(refreshUrl.href);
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
    downloadJSON('updates.json', { version, title, message, publishedAt: new Date().toISOString(), mandatory: false, minVersion: APP_VERSION, updateType: 'hosted-web-release', refreshPath: './' });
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
    if ([visual.wallpaper, visual.sticker].some((value) => /^(?:data:image\/|blob:|idb:)/i.test(String(value || '')))) {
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

  const FIRESTORE_PUBLIC_SETTINGS_URL = 'https://firestore.googleapis.com/v1/projects/black-chat-ai/databases/(default)/documents/shadow19_site_settings/global?key=AIzaSyCKQq8Ws_n2ciah7xvRFkJV2IptWQ57sm0';
  function decodeFirestoreValue(value) {
    if (!value || typeof value !== 'object') return null;
    if ('stringValue' in value) return value.stringValue;
    if ('booleanValue' in value) return value.booleanValue;
    if ('integerValue' in value) return Number(value.integerValue);
    if ('doubleValue' in value) return Number(value.doubleValue);
    if ('timestampValue' in value) return value.timestampValue;
    if ('nullValue' in value) return null;
    if (value.mapValue?.fields) return Object.fromEntries(Object.entries(value.mapValue.fields).map(([k,v])=>[k,decodeFirestoreValue(v)]));
    if (value.arrayValue?.values) return value.arrayValue.values.map(decodeFirestoreValue);
    return null;
  }
  async function loadRemoteVisualSettings() {
    if (visual.localOverride === true) return false;
    try {
      const response = await fetch(`${FIRESTORE_PUBLIC_SETTINGS_URL}&v=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) return false;
      const raw = await response.json();
      const data = Object.fromEntries(Object.entries(raw.fields || {}).map(([k,v])=>[k,decodeFirestoreValue(v)]));
      if (data.app !== 'SHADOW_19' || data.published !== true || !data.visual) return false;
      visual = { ...visual, ...data.visual };
      applyStudio();
      await persistVisual().catch(()=>{});
      return true;
    } catch (error) {
      console.info('[SHADOW_19] Cloud visual settings not available; local settings remain active.', error);
      return false;
    }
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
    await loadRemoteVisualSettings();
  }

  function wireStudio() {
    $('wallpaperFile')?.addEventListener('change', async (event) => {
      const file = event.target.files?.[0]; if (!file) return;
      try {
        selectedWallpaperFile = file;
        pendingWallpaper = await compressImage(file, 1120, .62);
        visual.wallpaper = pendingWallpaper;
        applyStudio();
        await saveVisual();
        notice('تم اختيار الخلفية وضغطها بنجاح. استخدم زر النشر السحابي لإرسالها لكل المستخدمين.');
      } catch (error) { notice(error.message || 'تعذر تجهيز الصورة.', 'error'); }
      finally { event.target.value = ''; }
    });
    $('overlayImagePath')?.addEventListener('input', (event) => {
      const value = event.target.value.trim();
      if (!value) return;
      if (!validImageSource(value)) return notice('استخدم رابط HTTPS أو مسارًا مثل assets/custom/shadow-overlay.webp.', 'error');
      visual.sticker = value; pendingSticker = ''; updatePreview();
    });
    $('overlayImageFile')?.addEventListener('change', async (event) => {
      const file = event.target.files?.[0]; if (!file) return;
      try { selectedStickerFile = file; pendingSticker = await compressImage(file, 600, .76); visual.sticker = pendingSticker; updatePreview(); notice('تم تجهيز الشعار للمعاينة. اضغط حفظ أو انشره للمستخدمين.'); }
      catch (error) { notice(error.message || 'تعذر تجهيز الشعار.', 'error'); }
      finally { event.target.value = ''; }
    });
    $('clearWallpaperBtn')?.addEventListener('click', () => { visual.wallpaper = ''; pendingWallpaper = ''; updatePreview(); notice('تمت إزالة الخلفية من المعاينة. احفظ التغييرات للتأكيد.'); });
    $('overlaySize')?.addEventListener('input', (event) => { $('overlaySizeLabel').textContent = `${event.target.value}%`; visual.size = Number(event.target.value); updatePreview(); });
    ['overlayTextInput','overlaySymbolInput','overlayPosition'].forEach((id) => $(id)?.addEventListener('input', () => {
      visual.text = $('overlayTextInput').value; visual.symbol = $('overlaySymbolInput').value; visual.position = $('overlayPosition').value; updatePreview();
    }));
    $('saveOverlayBtn')?.addEventListener('click', saveVisual);
    $('saveStudioBtn')?.addEventListener('click', saveVisual);
    $('publishVisualBtn')?.addEventListener('click', publishVisualToCloud);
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
      localStorage.removeItem(STUDIO_KEY); localStorage.removeItem(ADMIN_THEME_KEY); imageStore('wallpaper', new Blob([])).then(() => imageStore('sticker', new Blob([]))).catch(() => {}); visual = { wallpaper:'assets/custom/roro-red-wallpaper.jpg', text:'SHADOW_19 • RORO', symbol:'19', position:'top-left', size:100, showBrand:true }; localStorage.setItem(STUDIO_KEY, JSON.stringify(visual)); adminSettings = { theme: 'green', intensity: 90, green: true, red: true }; applyStudio(); saveAdminControls(); notice('تم مسح التخصيص المحلي والعودة إلى الخلفية الأصلية.');
    });
    $('updateLaterBtn')?.addEventListener('click', () => {
      if (latestUpdate?.version) sessionStorage.setItem(UPDATE_DISMISS_KEY, latestUpdate.version);
      $('updateNotice').hidden = true;
    });
    $('updateNowBtn')?.addEventListener('click', applyAvailableUpdate);
  }

  async function initialize() {
    visual = readStudio();
    await restoreVisualImages();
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
    window.setInterval(() => checkForUpdates(false), 2 * 60 * 1000);
    window.setInterval(() => { if (!document.hidden) loadRemoteVisualSettings(); }, 2 * 60 * 1000);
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
