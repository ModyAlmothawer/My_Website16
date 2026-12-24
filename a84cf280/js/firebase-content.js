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
  const state = { ready: false, error: '', db: null, storage: null, auth: null, lessonUnsubscribe: null, updateUnsubscribe: null };
  function init() {
    try {
      if (!window.firebase?.initializeApp) throw new Error('مكتبات Firebase لم تُحمّل. تحقق من الإنترنت ثم حدّث الصفحة.');
      const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(CONFIG);
      state.db = firebase.firestore(app);
      state.storage = firebase.storage(app);
      state.auth = firebase.auth(app);
      state.ready = true;
      return true;
    } catch (error) {
      state.error = error?.message || 'تعذر تهيئة Firebase.';
      console.warn('[Shadow_19 Firebase]', state.error);
      return false;
    }
  }
  function friendlyError(error) {
    const code = String(error?.code || '');
    if (code.includes('auth/operation-not-allowed')) return 'تسجيل البريد وكلمة المرور غير مفعّل في Firebase Authentication. فعّل Email/Password من Sign-in method.';
    if (code.includes('permission-denied') || code.includes('storage/unauthorized')) return 'Firebase رفض العملية بسبب Security Rules. لازم تسمح القواعد بقراءة الدروس المنشورة ورفع المدير؛ رمز RA1213 وحده لا يمنح صلاحية Firebase.';
    if (code.includes('storage/canceled')) return 'تم إلغاء رفع الملف.';
    if (code.includes('storage/quota-exceeded')) return 'تم تجاوز حصة التخزين المتاحة في Firebase.';
    if (code.includes('storage/unauthenticated')) return 'Firebase Storage يتطلب تسجيل دخول حسب القواعد الحالية.';
    return error?.message || 'حدث خطأ غير معروف في Firebase.';
  }
  function requireCloudManager() {
    if (!state.auth?.currentUser) throw new Error('سجّل الدخول بحساب مدير Firebase من لوحة الرفع أولًا.');
  }
  async function signInCloudManager(email, password) {
    if (!state.ready && !init()) throw new Error(state.error);
    if (!email || !password) throw new Error('اكتب بريد حساب المدير وكلمة المرور.');
    const result = await state.auth.signInWithEmailAndPassword(email.trim(), password);
    return result.user;
  }
  async function signOutCloudManager() { if (state.auth?.currentUser) await state.auth.signOut(); }
  function onManagerState(callback) { if (!state.auth) return () => {}; return state.auth.onAuthStateChanged((user) => callback?.(user || null)); }
  async function uploadLesson(file, metadata, onProgress) {
    if (!state.ready && !init()) throw new Error(state.error);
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
    await new Promise((resolve, reject) => {
      task.on('state_changed', (snapshot) => {
        if (typeof onProgress === 'function') onProgress(Math.round((snapshot.bytesTransferred / Math.max(1, snapshot.totalBytes)) * 100));
      }, reject, resolve);
    });
    let fileUrl = '';
    try {
      fileUrl = await task.snapshot.ref.getDownloadURL();
      const doc = {
        id, title: String(metadata.title || file.name).trim().slice(0, 120),
        description: String(metadata.description || '').trim().slice(0, 2400),
        category: String(metadata.category || 'عام').slice(0, 60),
        fileName: file.name, fileSize: file.size, contentType: file.type || 'application/octet-stream',
        fileUrl, storagePath: path, published: false,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        app: 'SHADOW_19', schemaVersion: 1
      };
      await state.db.collection('shadow19_lessons').doc(id).set(doc);
      return { id, fileUrl, doc };
    } catch (error) {
      // Remove the uploaded object if URL retrieval or Firestore metadata persistence fails.
      try { await task.snapshot.ref.delete(); } catch (cleanupError) { console.warn('[Shadow_19] Storage cleanup failed:', cleanupError); }
      throw new Error(friendlyError(error));
    }
  }
  async function publishLesson(id) {
    if (!state.ready && !init()) throw new Error(state.error);
    requireCloudManager();
    if (!id) throw new Error('ارفع الملف أولًا ثم اضغط نشر للمستخدمين.');
    await state.db.collection('shadow19_lessons').doc(id).update({ published: true, publishedAt: firebase.firestore.FieldValue.serverTimestamp() });
    return true;
  }
  function subscribeLessons(onData, onError) {
    if (!state.ready && !init()) { onError?.(new Error(state.error)); return () => {}; }
    if (state.lessonUnsubscribe) state.lessonUnsubscribe();
    state.lessonUnsubscribe = state.db.collection('shadow19_lessons').where('published', '==', true).onSnapshot((snapshot) => {
      const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      items.sort((a, b) => {
        const ta = a.publishedAt?.toMillis?.() || a.createdAt?.toMillis?.() || 0;
        const tb = b.publishedAt?.toMillis?.() || b.createdAt?.toMillis?.() || 0;
        return tb - ta;
      });
      onData?.(items);
    }, (error) => onError?.(new Error(friendlyError(error))));
    return state.lessonUnsubscribe;
  }
  async function publishUpdate(payload) {
    if (!state.ready && !init()) throw new Error(state.error);
    requireCloudManager();
    const id = `release_${String(payload.version).replace(/[^0-9.]/g, '_')}`;
    await state.db.collection('shadow19_updates').doc(id).set({
      version: String(payload.version), title: String(payload.title || 'تحديث Shadow_19').slice(0, 120),
      message: String(payload.message || '').slice(0, 3000), mandatory: false,
      published: true, publishedAt: firebase.firestore.FieldValue.serverTimestamp(),
      app: 'SHADOW_19'
    });
    return id;
  }
  function subscribeUpdates(onData, onError) {
    if (!state.ready && !init()) { onError?.(new Error(state.error)); return () => {}; }
    if (state.updateUnsubscribe) state.updateUnsubscribe();
    state.updateUnsubscribe = state.db.collection('shadow19_updates').where('published', '==', true).onSnapshot((snapshot) => {
      const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      items.sort((a, b) => String(b.version || '').localeCompare(String(a.version || ''), undefined, { numeric: true }));
      onData?.(items[0] || null);
    }, (error) => onError?.(new Error(friendlyError(error))));
    return state.updateUnsubscribe;
  }
  window.Shadow19Cloud = {
    init, get ready() { return state.ready; }, get error() { return state.error; }, get currentUser() { return state.auth?.currentUser || null; },
    signInCloudManager, signOutCloudManager, onManagerState, uploadLesson, publishLesson, subscribeLessons, publishUpdate, subscribeUpdates, friendlyError
  };
  init();
})();
