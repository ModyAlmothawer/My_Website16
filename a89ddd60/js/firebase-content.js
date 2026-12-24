(() => {
  'use strict';
  const CONFIG = {
    apiKey: 'AIzaSyCKQq8Ws_n2ciah7xvRFkJV2IptWQ57sm0',
    authDomain: 'black-chat-ai.firebaseapp.com',
    projectId: 'black-chat-ai',
    storageBucket: 'black-chat-ai.firebasestorage.app',
    messagingSenderId: '3508900234',
    appId: '1:3508900234:web:ecf30fc2ac0a123422b873'
  };
  const SDK_BASE = 'https://www.gstatic.com/firebasejs/10.14.1/';
  const SDK_FILES = ['firebase-app-compat.js', 'firebase-firestore-compat.js', 'firebase-auth-compat.js', 'firebase-storage-compat.js'];
  const state = { ready: false, error: '', db: null, storage: null, auth: null, lessonUnsubscribe: null, siteSettingsUnsubscribe: null };
  let readyPromise = null;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const existing = [...document.scripts].find((item) => item.src === src);
      if (existing?.dataset.loaded === 'true') return resolve();
      if (existing?.dataset.loading === 'true') {
        existing.addEventListener('load', resolve, { once: true });
        existing.addEventListener('error', () => reject(new Error('تعذر تحميل مكتبة Firebase.')), { once: true });
        return;
      }
      const script = existing || document.createElement('script');
      script.src = src;
      script.async = true;
      script.dataset.loading = 'true';
      script.addEventListener('load', () => { script.dataset.loaded = 'true'; resolve(); }, { once: true });
      script.addEventListener('error', () => { script.dataset.loading = 'false'; reject(new Error('تعذر تحميل مكتبات Firebase. تحقق من الإنترنت أو إعدادات الحجب.')); }, { once: true });
      if (!existing) document.head.appendChild(script);
    });
  }
  async function ensureReady() {
    if (state.ready) return true;
    if (!readyPromise) {
      readyPromise = (async () => {
        try {
          for (const file of SDK_FILES) await loadScript(SDK_BASE + file);
          if (!window.firebase?.initializeApp) throw new Error('مكتبات Firebase لم تُحمّل بنجاح.');
          const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(CONFIG);
          state.db = firebase.firestore(app);
          state.storage = firebase.storage(app);
          state.auth = firebase.auth(app);
          state.ready = true;
          state.error = '';
          return true;
        } catch (error) {
          state.error = error?.message || 'تعذر تهيئة Firebase.';
          readyPromise = null;
          console.warn('[Shadow_19 Firebase]', state.error);
          throw new Error(state.error);
        }
      })();
    }
    return readyPromise;
  }
  function init() { return ensureReady(); }
  function friendlyError(error) {
    const code = String(error?.code || '');
    if (code.includes('auth/operation-not-allowed')) return 'تسجيل البريد وكلمة المرور غير مفعّل في Firebase Authentication. فعّل Email/Password من Sign-in method.';
    if (code.includes('permission-denied') || code.includes('storage/unauthorized')) return 'Firebase رفض العملية بسبب Security Rules. اسمح بقراءة الدروس المنشورة وكتابة المدير فقط.';
    if (code.includes('storage/canceled')) return 'تم إلغاء رفع الملف.';
    if (code.includes('storage/quota-exceeded')) return 'تم تجاوز حصة التخزين المتاحة في Firebase.';
    if (code.includes('storage/unauthenticated')) return 'Firebase Storage يتطلب تسجيل دخول حسب القواعد الحالية.';
    return error?.message || 'حدث خطأ غير معروف في Firebase.';
  }
  function requireCloudManager() {
    if (!state.auth?.currentUser) throw new Error('سجّل الدخول بحساب مدير Firebase من لوحة الرفع أولًا.');
  }
  async function signInCloudManager(email, password) {
    await ensureReady();
    if (!email || !password) throw new Error('اكتب بريد حساب المدير وكلمة المرور.');
    const result = await state.auth.signInWithEmailAndPassword(email.trim(), password);
    return result.user;
  }
  async function signOutCloudManager() { await ensureReady(); if (state.auth?.currentUser) await state.auth.signOut(); }
  function onManagerState(callback) {
    let stopped = false, unsubscribe = null;
    ensureReady().then(() => { if (!stopped) unsubscribe = state.auth.onAuthStateChanged((user) => callback?.(user || null)); })
      .catch((error) => { if (!stopped) callback?.(null, new Error(friendlyError(error))); });
    return () => { stopped = true; unsubscribe?.(); };
  }
  async function uploadLesson(file, metadata, onProgress) {
    await ensureReady();
    requireCloudManager();
    if (!(file instanceof File)) throw new Error('اختار ملفًا صالحًا من الهاتف أو الكمبيوتر.');
    const allowed = /\.(pdf|epub|txt|mp3|wav|m4a|mp4|webm)$/i;
    if (!allowed.test(file.name)) throw new Error('الأنواع المسموحة: PDF وEPUB وTXT وMP3 وWAV وM4A وMP4 وWebM.');
    if (file.size > 50 * 1024 * 1024) throw new Error('الحد الأقصى لحجم الملف 50 ميجابايت.');
    const id = `s19_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const safeName = file.name.replace(/[^\p{L}\p{N}._-]+/gu, '_').slice(-100) || 'lesson-file';
    const path = `shadow19/lessons/${id}/${safeName}`;
    const ref = state.storage.ref().child(path);
    const task = ref.put(file, { contentType: file.type || 'application/octet-stream', customMetadata: { app: 'SHADOW_19', lessonId: id } });
    await new Promise((resolve, reject) => task.on('state_changed', (snapshot) => {
      if (typeof onProgress === 'function') onProgress(Math.round((snapshot.bytesTransferred / Math.max(1, snapshot.totalBytes)) * 100));
    }, reject, resolve));
    try {
      const fileUrl = await task.snapshot.ref.getDownloadURL();
      const doc = {
        id, title: String(metadata.title || file.name).trim().slice(0, 120),
        description: String(metadata.description || '').trim().slice(0, 2400),
        category: String(metadata.category || 'عام').slice(0, 60),
        fileName: file.name, fileSize: file.size, contentType: file.type || 'application/octet-stream',
        fileUrl, storagePath: path, published: false,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(), app: 'SHADOW_19', schemaVersion: 1
      };
      await state.db.collection('shadow19_lessons').doc(id).set(doc);
      return { id, fileUrl, doc };
    } catch (error) {
      try { await task.snapshot.ref.delete(); } catch (cleanupError) { console.warn('[Shadow_19] Storage cleanup failed:', cleanupError); }
      throw new Error(friendlyError(error));
    }
  }
  async function publishLesson(id) {
    await ensureReady(); requireCloudManager();
    if (!id) throw new Error('ارفع الملف أولًا ثم اضغط نشر للمستخدمين.');
    await state.db.collection('shadow19_lessons').doc(id).update({ published: true, publishedAt: firebase.firestore.FieldValue.serverTimestamp() });
    return true;
  }
  async function uploadVisualAsset(file, kind = 'wallpaper', onProgress) {
    await ensureReady(); requireCloudManager();
    if (!(file instanceof File) || !String(file.type || '').startsWith('image/')) throw new Error('اختار صورة صالحة من الجهاز.');
    if (file.size > 8 * 1024 * 1024) throw new Error('حجم الصورة بعد الضغط يجب ألا يتجاوز 8 ميجابايت.');
    const safeName = String(file.name || `${kind}.webp`).replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-80);
    const path = `shadow19/visuals/${kind}-${Date.now()}-${safeName}`;
    const ref = state.storage.ref().child(path);
    const task = ref.put(file, { contentType: file.type || 'image/webp', customMetadata: { app: 'SHADOW_19', kind } });
    await new Promise((resolve, reject) => task.on('state_changed', (snapshot) => {
      if (typeof onProgress === 'function') onProgress(Math.round((snapshot.bytesTransferred / Math.max(1, snapshot.totalBytes)) * 100));
    }, reject, resolve));
    return { url: await task.snapshot.ref.getDownloadURL(), path };
  }
  async function publishSiteSettings(settings) {
    await ensureReady(); requireCloudManager();
    const clean = {
      app: 'SHADOW_19', published: true,
      visual: {
        wallpaper: String(settings?.wallpaper || '').slice(0, 3000),
        sticker: String(settings?.sticker || '').slice(0, 3000),
        text: String(settings?.text || '').slice(0, 80),
        symbol: String(settings?.symbol || '⛨').slice(0, 8),
        position: String(settings?.position || 'top-left').slice(0, 20),
        size: Math.max(60, Math.min(180, Number(settings?.size || 100))),
        showBrand: settings?.showBrand !== false
      },
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };
    await state.db.collection('shadow19_site_settings').doc('global').set(clean, { merge: true });
    return clean;
  }
  function subscribeSiteSettings(onData, onError) {
    let stopped = false, unsubscribe = null;
    ensureReady().then(() => {
      if (stopped) return;
      state.siteSettingsUnsubscribe?.();
      state.siteSettingsUnsubscribe = state.db.collection('shadow19_site_settings').doc('global').onSnapshot((snapshot) => {
        if (snapshot.exists) onData?.(snapshot.data());
      }, (error) => onError?.(new Error(friendlyError(error))));
      unsubscribe = state.siteSettingsUnsubscribe;
    }).catch((error) => { if (!stopped) onError?.(new Error(friendlyError(error))); });
    return () => { stopped = true; unsubscribe?.(); };
  }
  function subscribeLessons(onData, onError) {
    let stopped = false, unsubscribe = null;
    ensureReady().then(() => {
      if (stopped) return;
      if (state.lessonUnsubscribe) state.lessonUnsubscribe();
      state.lessonUnsubscribe = state.db.collection('shadow19_lessons').where('published', '==', true).onSnapshot((snapshot) => {
        const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        items.sort((a, b) => (b.publishedAt?.toMillis?.() || b.createdAt?.toMillis?.() || 0) - (a.publishedAt?.toMillis?.() || a.createdAt?.toMillis?.() || 0));
        onData?.(items);
      }, (error) => onError?.(new Error(friendlyError(error))));
      unsubscribe = state.lessonUnsubscribe;
    }).catch((error) => { if (!stopped) onError?.(new Error(friendlyError(error))); });
    return () => { stopped = true; unsubscribe?.(); };
  }
  window.Shadow19Cloud = {
    init, ensureReady, get ready() { return state.ready; }, get error() { return state.error; },
    get currentUser() { return state.auth?.currentUser || null; },
    signInCloudManager, signOutCloudManager, onManagerState, uploadLesson, publishLesson,
    subscribeLessons, uploadVisualAsset, publishSiteSettings, subscribeSiteSettings, friendlyError
  };
})();
