import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, onAuthStateChanged, signOut, updateProfile, setPersistence, browserLocalPersistence } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getDatabase, ref, set, get, push, onValue, query, orderByChild, limitToLast, limitToFirst, startAt, endAt, update, remove, onDisconnect, serverTimestamp, runTransaction } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js';

const firebaseConfig = {
  apiKey: 'AIzaSyAWxQSb1g0AzY-kSijyODxJ1kKZyWeXfkc',
  authDomain: 'wesam-qahtan-chat.firebaseapp.com',
  databaseURL: 'https://wesam-qahtan-chat-default-rtdb.firebaseio.com',
  projectId: 'wesam-qahtan-chat',
  storageBucket: 'wesam-qahtan-chat.firebasestorage.app',
  messagingSenderId: '593595303104',
  appId: '1:593595303104:web:e473834c5d56e6813d9925'
};
const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getDatabase(firebaseApp);
const $ = id => document.getElementById(id);

let currentUser = null;
let currentProfile = {};
let activeRoomId = null, activePrivateUid = null, activePrivateChatId = null;
let cachedRooms = {}, allUsers = {}, allStatuses = {};
let roomsOff = null, usersOff = null, statusOff = null, privateListOff = null;
let roomMessagesOff = null, roomReactionsOff = null, roomPresenceOff = null, activeRoomPresenceRef = null;
let privateMessagesOff = null, privateReactionsOff = null, voiceMembersOff = null, roomAdminsOff = null;
let currentSearchResults = {}, searchTimer = null, pendingReply = null, currentRoomAdmins = {}, isAdmin = false, friendRequestsOff = null, outboxSyncing = false;
const MIC_SEATS = [{id:1,label:'مايك البداية',level:1,feature:'دخول صوتي'},{id:2,label:'مايك التفاعل',level:3,feature:'فلترة ضوضاء'},{id:3,label:'مايك المحاور',level:5,feature:'مؤشر كلام متقدم'},{id:4,label:'مايك النجم',level:10,feature:'إطار متحدث مضيء'},{id:5,label:'مايك VIP',level:15,feature:'شارة VIP وأولوية عرض'},{id:6,label:'مايك الأسطورة',level:20,feature:'مقعد الأسطورة المتوج'}];
let presenceOff = null;
let voiceStream = null, voicePeers = {}, voiceListeners = [], voiceRoomId = null;
let voiceRoomMembers = {}, voiceMuted = false, voiceAudioContext = null, voiceAnalyser = null, voiceMeterFrame = 0;
let lastLocalSpeaking = false;
const XP_PER_MESSAGE = 1;
const MESSAGES_PER_LEVEL = 50;
const COINS_EVERY_MESSAGES = 10;
const STICKER_CAPTIONS = ['أنا مالي بس؟','تم القبض على الضحكة','الحقوني يا جماعة','أنا كنت ساكت والله','محتاج إجازة من الحياة','مين جابني هنا؟','ضحك للصبح','كفاية فضايح','أنا المدير هنا','خلاص اتقفشت'];
const STICKER_FACES = ['😂','🤣','😎','🤡','🐸','🐼','🐵','🐱','🦆','🐔','👻','💀','🥴','😱','🤯','🫠','🤦','🙈','🦖','👑'];
const STICKERS = STICKER_FACES.flatMap((emoji, faceIndex) => STICKER_CAPTIONS.map((caption, captionIndex) => ({id:faceIndex*10+captionIndex,emoji,caption,motion:(faceIndex+captionIndex)%4})));
const THEMES = [{id:'midnight',name:'منتصف الليل',colors:['#0d1018','#151a26','#d6ad55']},{id:'royal',name:'ملكي بنفسجي',colors:['#100c20','#21163c','#b68aff']},{id:'ocean',name:'المحيط',colors:['#071a27','#0d2b3d','#4bd9e8']},{id:'emerald',name:'زمردي',colors:['#071b17','#102d25','#4de0a7']},{id:'rose',name:'وردي ملكي',colors:['#25101c','#3a1c30','#ff8fbe']},{id:'sunset',name:'غروب',colors:['#24120e','#432317','#ffad69']},{id:'ice',name:'جليدي',colors:['#101a26','#1d2c40','#a6d9ff']},{id:'crimson',name:'قرمزي',colors:['#1e0a12','#351321','#ff6f87']},{id:'gold',name:'ذهبي',colors:['#191407','#30250b','#f2ca65']},{id:'cyber',name:'سايبر',colors:['#080d19','#111a32','#67f6f0']}];
const AVATAR_SEEDS = ['Akira','Yuki','ShadowNinja','Mika','Kaito','Sakura','Rin','Hiro','Aiko','Ren','Kira','Haruto','Rei','Hana','Zero','Kenji','Nami','Toshi','Ryu','Mei'];
const HORROR_AVATAR = './assets/nightmare-avatar.svg';


function normalizeNameKey(value) { return String(value || '').trim().toLowerCase().replace(/\s+/g,'').slice(0,40); }
function makePublicProfile(profile) { return {uid:profile.uid || currentUser?.uid,name:profile.name || 'عضو',nameKey:profile.nameKey || normalizeNameKey(profile.name),avatar:profile.avatar || '',nameColor:profile.nameColor || '#d6ad55',nameEffect:profile.nameEffect || 'plain',title:profile.title || '',createdAt:profile.createdAt || Date.now()}; }
function localCacheGet(key, fallback = null) { try { const raw = localStorage.getItem(`wesam_cache_${key}`); return raw ? JSON.parse(raw) : fallback; } catch (_) { return fallback; } }
function localCacheSet(key, value) { try { localStorage.setItem(`wesam_cache_${key}`, JSON.stringify(value)); } catch (_) { toast('مساحة التخزين المحلية ممتلئة؛ امسح بعض بيانات المتصفح.'); } }
function applyTheme(themeId) { const t = THEMES.find(x => x.id === themeId) || THEMES[0]; document.documentElement.dataset.theme = t.id; localStorage.setItem('wesam_theme', t.id); }
function avatarUrl(seed) { const i=Math.max(1,AVATAR_SEEDS.indexOf(seed)+1); return `./assets/avatars/avatar-${String(i).padStart(2,'0')}.webp`; }

const toast = message => {
  const el = $('toast'); if (!el) return;
  el.textContent = message; el.classList.add('show');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('show'), 3200);
};
const clean = value => String(value ?? '').trim();
const safeText = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const timeText = value => value ? new Date(value).toLocaleTimeString('ar', {hour:'2-digit', minute:'2-digit'}) : 'الآن';
const friendlyError = error => ({
  'auth/email-already-in-use':'البريد الإلكتروني مستخدم بالفعل.', 'auth/invalid-email':'البريد الإلكتروني غير صحيح.',
  'auth/missing-email':'اكتب البريد الإلكتروني أولًا.', 'auth/weak-password':'كلمة المرور ضعيفة. استخدم 6 أحرف على الأقل.',
  'auth/invalid-credential':'البريد الإلكتروني أو كلمة المرور غير صحيحة.', 'auth/user-not-found':'الحساب غير موجود.',
  'auth/too-many-requests':'محاولات كثيرة. حاول لاحقًا.', 'auth/network-request-failed':'الاتصال بالإنترنت غير مستقر. حاول مرة أخرى.',
  'auth/operation-not-allowed':'إرسال رسائل استعادة كلمة المرور غير مفعّل في Firebase Authentication.',
  'auth/unauthorized-continue-uri':'عنوان الموقع غير مسموح به في Firebase Authentication. راجع Authorized domains.',
  'auth/invalid-continue-uri':'عنوان إعادة التوجيه غير صحيح.', 'PERMISSION_DENIED':'قواعد قاعدة البيانات لا تسمح بالعملية المطلوبة.'
}[error?.code] || error?.message || 'حصل خطأ غير متوقع.');

// تسجيل الدخول والتسجيل واستعادة كلمة المرور.
document.querySelectorAll('[data-auth-tab]').forEach(btn => btn.addEventListener('click', () => {
  document.querySelectorAll('[data-auth-tab]').forEach(x => x.classList.toggle('active', x === btn));
  $('loginForm').classList.toggle('hidden', btn.dataset.authTab !== 'login');
  $('registerForm').classList.toggle('hidden', btn.dataset.authTab !== 'register');
}));
$('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const submit = $('loginForm').querySelector('[type="submit"]'); submit.disabled = true;
  try { await signInWithEmailAndPassword(auth, clean($('loginEmail').value), $('loginPassword').value); }
  catch (err) { toast(friendlyError(err)); }
  finally { submit.disabled = false; }
});
$('registerForm').addEventListener('submit', async e => {
  e.preventDefault();
  const name = clean($('registerName').value), submit = $('registerForm').querySelector('[type="submit"]'); submit.disabled = true;
  try {
    const cred = await createUserWithEmailAndPassword(auth, clean($('registerEmail').value), $('registerPassword').value);
    const blocked = await get(ref(db, `blockedNames/${normalizeNameKey(name)}`)); if (blocked.exists()) { await signOut(auth); throw new Error('الاسم ده محظور، اختار اسمًا آخر.'); }
    await updateProfile(cred.user, {displayName:name});
    const profile = {uid:cred.user.uid, name, nameKey:normalizeNameKey(name), bio:'', nameColor:'#d6ad55', createdAt:Date.now(), lastSeen:Date.now(), xp:0, level:1, messagesSent:0,coins:0};
    await set(ref(db, `users/${cred.user.uid}`), profile); await set(ref(db, `publicProfiles/${cred.user.uid}`), makePublicProfile(profile));
    toast('أهلاً بيك في WESAM CHAT');
  } catch (err) { toast(friendlyError(err)); }
  finally { submit.disabled = false; }
});
$('forgotPassword').addEventListener('click', async () => {
  const email = clean($('loginEmail').value); if (!email) { $('loginEmail').focus(); return toast('اكتب البريد الإلكتروني المسجل في الحساب الأول.'); }
  const button = $('forgotPassword'); button.disabled = true; button.textContent = 'جاري إرسال الرابط...';
  try { auth.languageCode = 'ar'; await sendPasswordResetEmail(auth, email); toast('لو البريد مرتبط بحساب، هيوصلك رابط إعادة تعيين كلمة المرور. راجع الوارد والرسائل غير المرغوب فيها.'); }
  catch (err) { toast(friendlyError(err)); }
  finally { button.disabled = false; button.textContent = 'نسيت كلمة المرور؟'; }
});
$('logoutBtn').addEventListener('click', async () => {
  try { localStorage.removeItem('wesam_session_hint'); if (currentUser && !currentUser.offlineOnly) await set(ref(db, `status/${currentUser.uid}`), {online:false,lastChanged:serverTimestamp()}); await signOut(auth); }
  catch (err) { toast(friendlyError(err)); }
});

// وضع الكمبيوتر.
const desktopModeBtn = $('desktopModeBtn');
function setDesktopMode(enabled) {
  $('appView').classList.toggle('desktop-mode', enabled);
  document.body.classList.toggle('desktop-mode-active', enabled);
  desktopModeBtn.setAttribute('aria-pressed', String(enabled));
  desktopModeBtn.textContent = enabled ? 'وضع الهاتف' : 'وضع الكمبيوتر';
}
desktopModeBtn.addEventListener('click', () => setDesktopMode(!$('appView').classList.contains('desktop-mode')));

function showView(name) {
  pendingReply=null;
  if (name !== 'private') { if(privateMessagesOff){privateMessagesOff();privateMessagesOff=null;} if(privateReactionsOff){privateReactionsOff();privateReactionsOff=null;} }
  if (name !== 'people' && friendRequestsOff) {friendRequestsOff();friendRequestsOff=null;}
  if (activeRoomId) { if (voiceRoomId) leaveVoiceRoom(); cleanupRoomListeners(); activeRoomId = null; }
  leaveRoomScreen(true);
  document.querySelectorAll('.page-view').forEach(v => v.classList.add('hidden'));
  const target = $(name + 'View'); if (!target) return;
  target.classList.remove('hidden');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === name));
  if (name === 'people') { loadFriendRequests(); if ($('peopleSearch').value.trim().length >= 2) searchPublicProfiles($('peopleSearch').value); }
  if (name === 'private') loadPrivateList();
  if (name === 'profile') loadProfile();
  if (name === 'store') renderStore();
  if (name === 'developer') loadDeveloperPanel();
}
document.querySelectorAll('.nav-btn').forEach(b => b.addEventListener('click', () => showView(b.dataset.view)));

// استعادة الجلسة فورًا: لا نؤخر onAuthStateChanged وراء setPersistence.
const sessionHint = (() => { try { return JSON.parse(localStorage.getItem('wesam_session_hint') || 'null'); } catch (_) { return null; } })();
$('bootScreen').classList.add('hidden');
if (sessionHint?.uid) {
  $('authView').classList.add('hidden'); $('appView').classList.remove('hidden');
  currentProfile = {...currentProfile, name:sessionHint.name || 'عضو'};
  updateHeaderAndProgress(); showView('rooms');
  try { cachedRooms = localCacheGet('rooms',{}); renderRoomList(); } catch (_) {}
} else { $('authView').classList.add('hidden'); $('appView').classList.add('hidden'); $('bootScreen').classList.remove('hidden'); }
setPersistence(auth, browserLocalPersistence).catch(err => console.warn('Local persistence setup:', err));
onAuthStateChanged(auth, async user => {
  currentUser = user;
  if (!user) {
    const savedHint=(()=>{try{return JSON.parse(localStorage.getItem('wesam_session_hint')||'null')}catch(_){return null}})();
    if (savedHint?.uid && !navigator.onLine) { currentUser={uid:savedHint.uid,displayName:savedHint.name||'عضو',offlineOnly:true};currentProfile=localCacheGet(`profile_${savedHint.uid}`,{uid:savedHint.uid,name:savedHint.name||'عضو',level:1,messagesSent:0,coins:0});$('bootScreen').classList.add('hidden'); $('authView').classList.add('hidden'); $('appView').classList.remove('hidden');cachedRooms=localCacheGet('rooms',{});renderRoomList();applyTheme(currentProfile.theme||localStorage.getItem('wesam_theme')||'midnight');toast('وضع عدم الاتصال: ستظهر البيانات المحفوظة على هذا الجهاز.'); return; }
    localStorage.removeItem('wesam_session_hint'); stopListeners(); $('bootScreen').classList.add('hidden'); $('appView').classList.add('hidden'); $('authView').classList.remove('hidden');
    return;
  }
  localStorage.setItem('wesam_session_hint', JSON.stringify({uid:user.uid,name:user.displayName || (user.email || 'عضو').split('@')[0]}));
  $('authView').classList.add('hidden'); $('appView').classList.remove('hidden'); $('bootScreen').classList.add('hidden');
  currentProfile = {uid:user.uid, name:user.displayName || (user.email || 'عضو').split('@')[0], bio:'', nameColor:'#d6ad55', xp:0, level:1, messagesSent:0, coins:0};
  updateHeaderAndProgress(); showView('rooms'); loadRooms(); startPresence();
  try {
    const [snap, banSnap, adminSnap, globalSettingsSnap] = await Promise.all([get(ref(db, `users/${user.uid}`)), get(ref(db, `userBans/${user.uid}`)), get(ref(db, `admins/${user.uid}`)).catch(()=>({val:()=>false})), get(ref(db,'adminSettings')).catch(()=>({val:()=>null}))]);
    if (banSnap.exists() && banSnap.val()?.active !== false) { toast('تم إيقاف هذا الحساب من إدارة الموقع.'); localStorage.removeItem('wesam_session_hint'); await signOut(auth); return; }
    isAdmin = adminSnap.val() === true;
    if (!snap.exists()) {
      await set(ref(db, `users/${user.uid}`), {...currentProfile, createdAt:Date.now(), lastSeen:Date.now(), nameKey:normalizeNameKey(currentProfile.name)});
      await set(ref(db, `publicProfiles/${user.uid}`), makePublicProfile(currentProfile));
    } else {
      currentProfile = {...currentProfile, ...(snap.val() || {})};
      await update(ref(db, `users/${user.uid}`), {lastSeen:Date.now()}).catch(err => console.warn('lastSeen:', err));
      await set(ref(db, `publicProfiles/${user.uid}`), makePublicProfile(currentProfile)).catch(err => console.warn('Public profile:',err));
    }
    updateHeaderAndProgress(); flushOfflineOutbox(); const globalSettings=globalSettingsSnap.val()||{}; if(Array.isArray(globalSettings.micLevels)&&globalSettings.micLevels.length===6)globalSettings.micLevels.forEach((v,i)=>MIC_SEATS[i].level=Math.max(1,Number(v)||MIC_SEATS[i].level)); applyTheme(globalSettings.theme || currentProfile.theme || localStorage.getItem('wesam_theme') || 'midnight');
  } catch (err) { console.warn('Profile bootstrap:', err); toast('تم استعادة الحساب، لكن تعذر تحديث بعض بيانات الملف الشخصي.'); }
}, err => {
  console.error('Auth state:', err);
  if (!sessionHint?.uid) { $('bootScreen').classList.add('hidden'); $('authView').classList.remove('hidden'); }
  else { $('bootScreen').classList.add('hidden'); $('appView').classList.remove('hidden'); toast('تعذر الاتصال بالخادم؛ نعرض النسخة المحفوظة محليًا.'); }
});

function updateHeaderAndProgress() {
  const name = currentProfile.name || currentUser?.displayName || currentUser?.email || 'عضو';
  $('headerName').textContent = name; $('sideName').textContent = name;
  const effect = currentProfile.nameEffect || 'plain'; $('headerName').className = `name-effect-${effect}`;
  const xp = Math.max(0, Number(currentProfile.xp || 0));
  const sent = Math.max(0, Number(currentProfile.messagesSent || 0));
  const level = Math.max(1, Number(currentProfile.levelOverride || Math.floor(sent / MESSAGES_PER_LEVEL) + 1));
  currentProfile.level = level; $('headerName').style.color=currentProfile.nameColor||'#d6ad55';
  const progress = sent % MESSAGES_PER_LEVEL; if ($('storeBalance')) $('storeBalance').textContent = `${Number(currentProfile.coins||0)} نقطة`;
  if ($('levelLabel')) $('levelLabel').textContent = `المستوى ${level}`;
  if ($('xpLabel')) $('xpLabel').textContent = `${progress}/${MESSAGES_PER_LEVEL} رسالة`;
  if ($('xpFill')) $('xpFill').style.width = `${Math.min(100, (progress / MESSAGES_PER_LEVEL) * 100)}%`;
  if ($('messagesSentLabel')) $('messagesSentLabel').textContent = `${Number(currentProfile.messagesSent || 0)} رسالة`;
}

function stopListeners() {
  [roomsOff, usersOff, statusOff, privateListOff, roomMessagesOff, roomReactionsOff, roomPresenceOff,
   privateMessagesOff, privateReactionsOff, presenceOff, friendRequestsOff, voiceMembersOff, roomAdminsOff].forEach(fn => { if (typeof fn === 'function') { try { fn(); } catch (_) {} } });
  roomsOff = usersOff = statusOff = privateListOff = roomMessagesOff = roomReactionsOff = roomPresenceOff = privateMessagesOff = privateReactionsOff = presenceOff = friendRequestsOff = voiceMembersOff = roomAdminsOff = null;
  if (voiceRoomId) leaveVoiceRoom();
  if (activeRoomPresenceRef) remove(activeRoomPresenceRef).catch(() => {});
  if (voiceMembersOff) { voiceMembersOff(); voiceMembersOff=null; } if (roomAdminsOff) {roomAdminsOff();roomAdminsOff=null;}
  activeRoomPresenceRef = null; activeRoomId = activePrivateUid = activePrivateChatId = null;
}

function startPresence() {
  const connectedRef = ref(db, '.info/connected');
  const statusRef = ref(db, `status/${currentUser.uid}`);
  if (presenceOff) presenceOff();
  presenceOff = onValue(connectedRef, snap => {
    if (snap.val() === true) {
      onDisconnect(statusRef).set({online:false,lastChanged:serverTimestamp()})
        .then(() => set(statusRef, {online:true,lastChanged:serverTimestamp()}))
        .catch(err => console.warn('Presence:', err));
    }
  });
}

// تحميل آخر 60 غرفة فقط، بدون الاشتراك في سجل حضور كل غرف الموقع.
function loadRooms() {
  if (roomsOff) roomsOff();
  cachedRooms = localCacheGet('rooms', cachedRooms || {}); renderRoomList();
  const roomsQuery = query(ref(db, 'rooms'), orderByChild('createdAt'), limitToLast(60));
  roomsOff = onValue(roomsQuery, snap => { cachedRooms = snap.val() || {}; localCacheSet('rooms',cachedRooms); renderRoomList(); }, err => toast(friendlyError(err)));
}
function renderRoomList() {
  const list = $('roomList'); if (!list) return;
  list.innerHTML = '';
  const entries = Object.entries(cachedRooms).sort((a,b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));
  if (!entries.length) { list.innerHTML = '<div class="empty-state">مفيش غرف لسه. أنشئ أول غرفة عامة وابدأوا الكلام.</div>'; return; }
  entries.forEach(([id, room]) => {
    const card = document.createElement('article'); card.className = 'room-card';
    card.innerHTML = `<div><h3>${safeText(room.name || 'غرفة عامة')}</h3><p>${safeText(room.description || 'غرفة دردشة عامة')}</p><small class="room-online">${room.createdBy === currentUser?.uid ? '👑 مالك الغرفة' : 'غرفة عامة'} • اضغط للدخول</small></div><button class="primary" type="button">دخول الغرفة ←</button>`;
    card.querySelector('button').addEventListener('click', () => openRoom(id, room)); list.append(card);
  });
}
$('createRoomBtn').addEventListener('click', () => $('roomDialog').showModal());
$('cancelRoom').addEventListener('click', () => $('roomDialog').close());
$('createRoomForm').addEventListener('submit', async e => {
  e.preventDefault(); const name = clean($('newRoomName').value), description = clean($('newRoomDescription').value); if (!name) return;
  const button = $('createRoomForm').querySelector('[type="submit"]'); button.disabled = true;
  try {
    const roomRef = push(ref(db, 'rooms'));
    await set(roomRef, {name,description,createdBy:currentUser.uid,createdAt:Date.now(),isPublic:true});
    $('roomDialog').close(); $('createRoomForm').reset(); toast('تم إنشاء الغرفة.');
  } catch (err) { toast(friendlyError(err)); }
  finally { button.disabled = false; }
});

async function openRoom(id, room) {
  if (voiceRoomId) await leaveVoiceRoom(); cleanupRoomListeners(); activeRoomId = id; voiceRoomMembers={}; pendingReply = null;
  $('appView').classList.add('in-room'); $('roomsView').classList.add('in-room'); $('roomChat').classList.remove('hidden');
  $('activeRoomName').textContent = room.name || 'غرفة عامة';
  $('activeRoomMeta').textContent = room.createdBy === currentUser?.uid ? '👑 مالك الغرفة' : 'غرفة عامة';
  let ownerBtn=$('roomManageBtn');if(!ownerBtn){ownerBtn=document.createElement('button');ownerBtn.id='roomManageBtn';ownerBtn.className='ghost';ownerBtn.type='button';ownerBtn.textContent='إدارة الغرفة';$('roomChat').querySelector('.room-chat-actions').append(ownerBtn);}ownerBtn.classList.toggle('hidden',room.createdBy!==currentUser.uid);ownerBtn.onclick=async()=>{const uid=prompt('اكتب UID العضو الذي تريد تعيينه أدمن للغرفة:');if(!uid)return;try{await set(ref(db,`roomAdmins/${id}/${uid.trim()}`),true);toast('تم تعيين أدمن الغرفة.');}catch(err){toast(friendlyError(err));}};
  $('voicePanel').classList.remove('hidden'); $('voiceParticipants').innerHTML = '<div class="voice-empty">لا يوجد أعضاء على المايك حاليًا.</div>';
  $('voiceRoomBtn').disabled = false; $('voiceRoomBtn').textContent = '🎙️ تشغيل المايك'; $('voiceMuteBtn').classList.add('hidden');
  const cacheKey = `room_${id}`, cached = localCacheGet(cacheKey, {}), localJoin = Number(localStorage.getItem(`wesam_join_${id}_${currentUser.uid}`) || 0);
  const visibleCache = Object.fromEntries(Object.entries(cached).filter(([,m]) => localJoin && Number(m.createdAt||0) >= localJoin));
  if (Object.keys(visibleCache).length) renderMessages($('roomMessages'),visibleCache,'room',id);
  else $('roomMessages').innerHTML = '<div class="empty-state">جاري فتح المحادثة...</div>';
  let joinAt = localJoin || Date.now();
  if (navigator.onLine) {
    try {
      const membershipRef = ref(db, `roomMemberships/${id}/${currentUser.uid}`);
      const membershipSnap = await get(membershipRef);
      if (membershipSnap.exists()) joinAt = Number(membershipSnap.val().joinedAt || joinAt);
      else { await set(membershipRef,{joinedAt:serverTimestamp(),name:currentProfile.name || 'عضو'}); const savedMembership=await get(membershipRef); joinAt=Number(savedMembership.val()?.joinedAt||joinAt); }
      localStorage.setItem(`wesam_join_${id}_${currentUser.uid}`,String(joinAt));
      activeRoomPresenceRef = ref(db, `roomPresence/${id}/${currentUser.uid}`);
      onDisconnect(activeRoomPresenceRef).remove().then(() => set(activeRoomPresenceRef,{name:currentProfile.name || 'عضو',joinedAt:Date.now()})).catch(err=>console.warn('Presence:',err));
    } catch (err) { toast('تعذر تسجيل دخول الغرفة: '+friendlyError(err)); }
  } else if (!localJoin) {
    $('roomMessages').innerHTML = '<div class="empty-state">افتح الغرفة مرة واحدة وأنت متصل حتى تتاح لك قراءة النسخة المحفوظة دون إنترنت.</div>'; return;
  }
  const membershipJoinAt = joinAt;
  const joinCache=Object.fromEntries(Object.entries(cached).filter(([,m])=>Number(m.createdAt||0)>=membershipJoinAt)); if(Object.keys(joinCache).length && !navigator.onLine)renderMessages($('roomMessages'),joinCache,'room',id);
  roomPresenceOff = onValue(ref(db, `roomPresence/${id}`), snap => {
    const count = Object.keys(snap.val() || {}).length;
    $('activeRoomMeta').textContent = `${count} متصل الآن${room.createdBy === currentUser.uid ? ' • 👑 مالك الغرفة' : ''}`;
  }, err => console.warn('Presence count:',err));
  if(roomAdminsOff)roomAdminsOff();roomAdminsOff=onValue(ref(db,`roomAdmins/${id}`), snap=>{currentRoomAdmins=snap.val()||{};const raw=$('roomMessages').dataset.rawMessages;if(raw)renderMessages($('roomMessages'),JSON.parse(raw),'room',id);},()=>{});
  if(voiceMembersOff)voiceMembersOff();voiceMembersOff=onValue(ref(db,`voiceRooms/${id}`),snap=>{voiceRoomMembers=snap.val()||{};renderVoiceParticipants();},err=>console.warn('Voice seats:',err));
  const q = query(ref(db, `roomMessages/${id}`), orderByChild('createdAt'), startAt(membershipJoinAt), limitToLast(100));
  roomMessagesOff = onValue(q, snap => { const data=snap.val()||{}; localCacheSet(cacheKey,data); renderMessages($('roomMessages'),data,'room',id); }, err => {console.warn('Room messages:',err); if(!Object.keys(cached).length)toast(friendlyError(err));});
  roomReactionsOff = onValue(ref(db, `roomReactions/${id}`), snap => { window.__roomReactions = snap.val() || {}; const raw = $('roomMessages').dataset.rawMessages; if (raw) renderMessages($('roomMessages'), JSON.parse(raw), 'room', id); }, err => console.warn('Room reactions:',err));
  renderMicSeats();
}
function cleanupRoomListeners() {
  [roomMessagesOff, roomReactionsOff, roomPresenceOff].forEach(fn => { if (typeof fn === 'function') fn(); });
  roomMessagesOff = roomReactionsOff = roomPresenceOff = null;
  if (activeRoomPresenceRef) remove(activeRoomPresenceRef).catch(() => {});
  if (voiceMembersOff) { voiceMembersOff(); voiceMembersOff=null; } if (roomAdminsOff) {roomAdminsOff();roomAdminsOff=null;}
  activeRoomPresenceRef = null;
}
function leaveRoomScreen(goToRooms = true) {
  if ($('appView')) $('appView').classList.remove('in-room');
  if ($('roomsView')) $('roomsView').classList.remove('in-room');
  if (goToRooms && $('roomChat')) $('roomChat').classList.add('hidden');
}
$('closeRoom').addEventListener('click', async () => {
  if (voiceRoomId) await leaveVoiceRoom();
  cleanupRoomListeners(); activeRoomId = null; leaveRoomScreen(true);
});

// نقاط خبرة تجريبية: نقطة لكل رسالة بعد نجاح حفظها. الحماية الكاملة من التلاعب تحتاج خادمًا موثوقًا.
async function awardMessageXP() {
  if (!currentUser) return;
  const userRef = ref(db, `users/${currentUser.uid}`);
  try {
    const result = await runTransaction(userRef, current => {
      if (!current) current = {uid:currentUser.uid,name:currentProfile.name || 'عضو',bio:'',nameColor:'#d6ad55',coins:0};
      const sent = Math.max(0,Number(current.messagesSent||0))+1;
      const coins = Math.max(0,Number(current.coins||0)) + (sent % COINS_EVERY_MESSAGES === 0 ? 1 : 0);
      return {...current,messagesSent:sent,xp:sent,coins,level:Math.max(1,Number(current.levelOverride||Math.floor(sent/MESSAGES_PER_LEVEL)+1)),levelRuleVersion:43};
    });
    if (result.committed) { currentProfile = {...currentProfile,...(result.snapshot.val()||{})}; localCacheSet(`profile_${currentUser.uid}`,currentProfile); updateHeaderAndProgress(); if(!$('storeView').classList.contains('hidden'))renderStore(); }
  } catch (err) { console.warn('XP update:',err); toast('تم إرسال رسالتك، لكن تعذر تحديث المستوى.'); }
}
async function sendMessage(kind, text, type = 'text', sticker = null) {
  const contextId = kind === 'room' ? activeRoomId : activePrivateChatId;
  if (!contextId || !currentUser || !text) return;
  const path = kind === 'room' ? `roomMessages/${contextId}` : `privateMessages/${contextId}`;
  const message = {uid:currentUser.uid,name:currentProfile.name || currentUser.displayName || currentUser.email || 'عضو',avatar:currentProfile.avatar||avatarUrl(AVATAR_SEEDS[0]),nameColor:currentProfile.nameColor || '#d6ad55',nameEffect:currentProfile.nameEffect || 'plain',title:currentProfile.title || '',text:String(text),createdAt:Date.now()};
  if (type === 'sticker' && sticker) { message.type='sticker'; message.stickerId=sticker.id; message.stickerCaption=sticker.caption; message.stickerEmoji=sticker.emoji; }
  if (pendingReply) { message.replyTo={uid:pendingReply.uid,name:pendingReply.name,text:pendingReply.text}; }
  const msgRef = push(ref(db,path)); message.clientId=msgRef.key;
  try {
    if (!navigator.onLine || currentUser.offlineOnly) throw new Error('OFFLINE');
    await set(msgRef,{...message,createdAt:serverTimestamp()}); awardMessageXP();
  } catch(err) {
    if (err.message === 'OFFLINE' || !navigator.onLine || currentUser.offlineOnly) {
      const queue=localCacheGet('outbox',[]); queue.push({path,id:msgRef.key,message,kind,contextId}); localCacheSet('outbox',queue);
      const cacheKey=kind==='room'?`room_${contextId}`:`private_${currentUser.uid}_${contextId}`; const cached=localCacheGet(cacheKey,{}); cached[msgRef.key]=message; localCacheSet(cacheKey,cached);
      renderMessages(kind==='room'?$('roomMessages'):$('privateMessages'),cached,kind,contextId); toast('اتحفظت الرسالة على الجهاز وهتتبعت أول ما الاتصال يرجع.');
    } else { toast(friendlyError(err)); throw err; }
  }
  pendingReply=null; updateReplyPreview(kind);
}
async function flushOfflineOutbox() {
  if (!navigator.onLine || !currentUser || currentUser.offlineOnly || outboxSyncing) return;
  const queue=localCacheGet('outbox',[]); if(!queue.length)return; const failed=[]; outboxSyncing=true;
  try { for(const item of queue){ if(item.message?.uid!==currentUser.uid){failed.push(item);continue;} try { await set(ref(db,`${item.path}/${item.id}`),{...item.message,createdAt:serverTimestamp()}); await awardMessageXP(); } catch(err){failed.push(item);console.warn('Outbox sync:',err);} }
    localCacheSet('outbox',failed); if(queue.length>failed.length)toast(`تم إرسال ${queue.length-failed.length} رسالة محفوظة دون إنترنت.`);
  } finally { outboxSyncing=false; }
}
window.addEventListener('online',()=>{if(currentUser?.offlineOnly){window.location.reload();return;}flushOfflineOutbox();});
function setReply(message) { pendingReply={uid:message.uid,name:message.name||'عضو',text:message.type==='sticker'?`${message.stickerEmoji||'😂'} ${message.stickerCaption||''}`:message.text}; updateReplyPreview(activeRoomId?'room':'private'); }
function updateReplyPreview(kind) { const el=$(kind==='room'?'roomReplyPreview':'privateReplyPreview'); if(!el)return; if(!pendingReply){el.classList.add('hidden');el.innerHTML='';return;} el.classList.remove('hidden'); el.innerHTML=`<span>رد على <b>${safeText(pendingReply.name)}</b>: ${safeText(pendingReply.text.slice(0,70))}</span><button type="button" aria-label="إلغاء الاقتباس">×</button>`; el.querySelector('button').addEventListener('click',()=>{pendingReply=null;updateReplyPreview(kind);}); }
$('roomMessageForm').addEventListener('submit', async e => {
  e.preventDefault(); const input = $('roomMessageInput'), text = clean(input.value); if (!text || !activeRoomId) return;
  const submit = $('roomMessageForm').querySelector('[type="submit"]'); submit.disabled = true;
  try { await sendMessage('room', text); input.value = ''; }
  catch (_) { /* الرسالة تظل في الحقل عند الفشل */ }
  finally { submit.disabled = false; input.focus(); }
});

function renderMessages(container, messages, kind = 'private', contextId = '') {
  if (!container) return; container.dataset.rawMessages=JSON.stringify(messages);
  const rows=Object.entries(messages).sort((a,b)=>(a[1].createdAt||0)-(b[1].createdAt||0)); const wasNearBottom=container.scrollHeight-container.scrollTop-container.clientHeight<90;
  container.innerHTML=''; if(!rows.length){container.innerHTML='<div class="empty-state">ابدأ أول رسالة في المحادثة.</div>';return;}
  const roomOwner=cachedRooms[contextId]?.createdBy;
  rows.forEach(([id,m])=>{
    const el=document.createElement('article'); el.className='message'+(m.uid===currentUser.uid?' mine':''); el.dataset.messageId=id;
    const color=/^#[0-9a-f]{6}$/i.test(m.nameColor||'')?m.nameColor:'#d6ad55';
    const root=kind==='room'?(window.__roomReactions||{}):(window.__privateReactions||{}); const reactions=root[id]||{},counts={'👍':0,'❤️':0,'😂':0,'🔥':0}; Object.values(reactions).forEach(v=>{if(counts[v]!==undefined)counts[v]++;}); const mine=reactions[currentUser.uid];
    const ownerBadge=kind==='room'&&m.uid===roomOwner?'<small class="owner-badge">👑 مالك الغرفة</small>':'';
    const adminBadge=kind==='room'&&currentRoomAdmins[m.uid]?'<small class="room-admin-badge">مشرف الغرفة</small>':'';
    const title=m.title?`<small class="member-title">${safeText(m.title)}</small>`:'';
    const nameClass=['plain','shine','gradient','crown','neon'].includes(m.nameEffect)?`name-effect-${m.nameEffect}`:'name-effect-plain';
    const reply=m.replyTo?`<div class="quoted-message"><b>${safeText(m.replyTo.name||'عضو')}</b><span>${safeText(m.replyTo.text||'')}</span></div>`:'';
    const body=m.type==='sticker'?`<div class="sticker-message sticker-motion-${Number(m.stickerId||0)%4}"><strong>${safeText(m.stickerEmoji||m.text)}</strong><small>${safeText(m.stickerCaption||'')}</small></div>`:`<div class="message-body">${safeText(m.text)}</div>`;
    el.innerHTML=`<div class="message-head ${nameClass}" style="color:${color}"><img class="message-avatar" src="${safeText(m.avatar||avatarUrl(AVATAR_SEEDS[0]))}" alt="">${m.nameEffect==='crown'?'♛ ':''}${safeText(m.name||'عضو')} ${allStatuses[m.uid]?.online?'<i class="tiny-online">متصل</i>':'<i class="last-seen-label">غير متصل</i>'}</div>${title}${ownerBadge}${adminBadge}${reply}${body}<div class="message-tools"><div class="reaction-list">${Object.entries(counts).map(([emoji,count])=>`<button type="button" class="reaction-btn ${mine===emoji?'selected':''}" data-emoji="${emoji}">${emoji} <small>${count||''}</small></button>`).join('')}</div><div class="message-actions"><button class="reply-message" type="button">↩ رد</button>${m.uid===currentUser.uid?'<button class="delete-message" type="button">حذف</button>':''}</div></div><div class="message-time">${timeText(m.createdAt)}</div>`;
    el.querySelectorAll('.reaction-btn').forEach(btn=>btn.addEventListener('click',()=>toggleReaction(kind,contextId,id,btn.dataset.emoji,mine)));
    el.querySelector('.reply-message').addEventListener('click',()=>setReply(m)); const del=el.querySelector('.delete-message');if(del)del.addEventListener('click',()=>deleteOwnMessage(kind,contextId,id));
    let touchX=0;el.addEventListener('touchstart',ev=>{touchX=ev.changedTouches[0].clientX;},{passive:true});el.addEventListener('touchend',ev=>{const delta=ev.changedTouches[0].clientX-touchX;if(Math.abs(delta)>65)setReply(m);},{passive:true});
    container.append(el);
  }); if(wasNearBottom)container.scrollTop=container.scrollHeight;
}
function addStickerPicker(buttonId,pickerId,onPick){
  const button=$(buttonId),picker=$(pickerId);if(!button||!picker)return;
  button.__stickerPickerId=pickerId;button.__stickerPick=onPick;
  if(!button.dataset.stickerReady){button.addEventListener('click',()=>picker.classList.toggle('hidden'));button.dataset.stickerReady='1';}
  fillStickerPicker(button,picker);
}
function fillStickerPicker(button,picker){const unlocked=!!currentProfile.stickerPackUnlocked;picker.innerHTML=STICKERS.map(st=>`<button type="button" class="sticker-choice sticker-motion-${st.motion}" data-sticker="${st.id}" aria-label="${safeText(st.caption)}"><strong>${st.emoji}</strong><small>${safeText(st.caption)}</small></button>`).join('')+(unlocked?'':'<button type="button" class="unlock-stickers" data-unlock-stickers>فتح باقة 200 ملصق • 150 نقطة</button>');picker.querySelectorAll('[data-sticker]').forEach(btn=>btn.addEventListener('click',async()=>{if(!currentProfile.stickerPackUnlocked)return toast('افتح باقة الملصقات من المتجر أولًا.');picker.classList.add('hidden');await button.__stickerPick?.(STICKERS[Number(btn.dataset.sticker)]);}));picker.querySelector('[data-unlock-stickers]')?.addEventListener('click',()=>buyStickerPack());}
function refreshStickerPickers(){['roomStickerBtn','privateStickerBtn'].forEach(id=>{const b=$(id),p=b&&$(b.__stickerPickerId);if(b&&p&&b.__stickerPick)fillStickerPicker(b,p);});}
addStickerPicker('roomStickerBtn','roomStickerPicker',sticker=>sendMessage('room',`${sticker.emoji} ${sticker.caption}`,'sticker',sticker).catch(()=>{}));

// البحث لا يعرض قائمة الأعضاء كاملة؛ يبدأ البحث بعد حرفين فقط.
function loadPeople(){ if($('peopleSearch').value.trim().length>=2)searchPublicProfiles($('peopleSearch').value); }
$('peopleSearch').addEventListener('input',e=>{clearTimeout(searchTimer);const term=clean(e.target.value);if(term.length<2){currentSearchResults={};$('peopleList').innerHTML='<div class="empty-state">اكتب حرفين على الأقل للبحث.</div>';return;}searchTimer=setTimeout(()=>searchPublicProfiles(term),250);});
async function searchPublicProfiles(term){
  if(!currentUser||term.trim().length<2)return;const list=$('peopleList');list.innerHTML='<div class="empty-state">جاري البحث...</div>';
  try{
    const key=normalizeNameKey(term);const q=query(ref(db,'publicProfiles'),orderByChild('nameKey'),startAt(key),endAt(key+'\uf8ff'),limitToFirst(20));const snap=await get(q);currentSearchResults=snap.val()||{};allUsers={...currentSearchResults};
    const ids=Object.keys(currentSearchResults).filter(uid=>uid!==currentUser.uid);if(!ids.length){list.innerHTML='<div class="empty-state">لا توجد نتائج؛ جرّب اسمًا آخر.</div>';return;}
    list.innerHTML='';for(const uid of ids){const u=currentSearchResults[uid];const [st,reqA,reqB]=await Promise.all([get(ref(db,`status/${uid}`)),get(ref(db,`friendRequests/${currentUser.uid}/${uid}`)),get(ref(db,`friendRequests/${uid}/${currentUser.uid}`))]);const status=st.val()||{};allStatuses[uid]=status;const accepted=reqA.val()?.status==='accepted'||reqB.val()?.status==='accepted';const pending=reqB.val()?.status==='pending';const incoming=reqA.val()?.status==='pending';
      const row=document.createElement('div');row.className='person-row';const avatar=u.avatar||avatarUrl(AVATAR_SEEDS[0]);row.innerHTML=`<div class="person-identity"><img src="${safeText(avatar)}" alt=""><div><strong>${safeText(u.name||'عضو')}</strong><small><i class="status-dot ${status.online?'is-online':''}"></i>${status.online?'متصل الآن':`آخر ظهور ${timeText(status.lastChanged||status.lastSeen)}`}</small></div></div><button class="ghost" type="button">${accepted?'مراسلة':pending?'بانتظار القبول':incoming?'قبول الطلب':'طلب صداقة'}</button>`;
      const btn=row.querySelector('button');btn.disabled=pending;if(accepted)btn.addEventListener('click',()=>startPrivate(uid,u,btn));else if(incoming)btn.addEventListener('click',async()=>{try{await update(ref(db,`friendRequests/${currentUser.uid}/${uid}`),{status:'accepted',acceptedAt:Date.now()});btn.textContent='مراسلة';btn.disabled=false;toast('تم قبول طلب الصداقة. افتح البحث واضغط مراسلة.');}catch(err){toast(friendlyError(err));}});else if(!pending)btn.addEventListener('click',()=>sendFriendRequest(uid,u,btn));list.append(row);
    }
  }catch(err){console.warn('Profile search:',err);list.innerHTML='<div class="empty-state">تعذر البحث؛ تأكد من نشر قواعد V4.3.</div>';}
}
async function sendFriendRequest(uid,person,button){try{button.disabled=true;await set(ref(db,`friendRequests/${uid}/${currentUser.uid}`),{from:currentUser.uid,to:uid,status:'pending',createdAt:Date.now(),fromName:currentProfile.name||'عضو'});button.textContent='تم الإرسال';toast('تم إرسال طلب الصداقة.');}catch(err){button.disabled=false;toast(friendlyError(err));}}
function loadFriendRequests(){
  const list=$('friendRequestsList');if(!currentUser||!list)return;if(friendRequestsOff)friendRequestsOff();friendRequestsOff=onValue(ref(db,`friendRequests/${currentUser.uid}`),snap=>{const reqs=snap.val()||{};list.innerHTML='';const rows=Object.entries(reqs);if(!rows.length){list.innerHTML='<div class="empty-state">لا توجد طلبات أو أصدقاء بعد.</div>';return;}
    rows.forEach(([uid,r])=>{if(r.status==='pending'){const row=document.createElement('div');row.className='person-row';row.innerHTML=`<strong>${safeText(r.fromName||'عضو')}</strong><div><button class="primary" type="button">قبول</button><button class="ghost" type="button">رفض</button></div>`;row.querySelector('.primary').addEventListener('click',async()=>{try{await update(ref(db,`friendRequests/${currentUser.uid}/${uid}`),{status:'accepted',acceptedAt:Date.now()});toast('تمت إضافة الصديق.');}catch(err){toast(friendlyError(err));}});row.querySelector('.ghost').addEventListener('click',()=>remove(ref(db,`friendRequests/${currentUser.uid}/${uid}`)).catch(err=>toast(friendlyError(err))));list.append(row);}else if(r.status==='accepted'){const row=document.createElement('div');row.className='person-row';row.innerHTML=`<strong>صديق • ${safeText(r.fromName||'عضو')}</strong><button class="ghost" type="button">فتح الخاص</button>`;row.querySelector('button').addEventListener('click',async()=>{const profile=(await get(ref(db,`publicProfiles/${uid}`))).val()||{};startPrivate(uid,profile,row.querySelector('button'));});list.append(row);}}
    );if(!list.children.length)list.innerHTML='<div class="empty-state">لا توجد طلبات جديدة.</div>';
  },err=>console.warn('Friend requests:',err));
}
async function areFriends(uid){const [a,b]=await Promise.all([get(ref(db,`friendRequests/${currentUser.uid}/${uid}`)),get(ref(db,`friendRequests/${uid}/${currentUser.uid}`))]);return a.val()?.status==='accepted'||b.val()?.status==='accepted';}
async function startPrivate(uid,person,button){
  if(!currentUser||uid===currentUser.uid)return;if(button){button.disabled=true;button.textContent='جاري الفتح...';}
  try{const pair=[currentUser.uid,uid].sort(),chatId=pair.join('_'),chatRef=ref(db,`privateChats/${chatId}`);if(!await areFriends(uid))throw new Error('لازم طلب الصداقة يتقبل الأول.');
    await set(chatRef,{memberA:pair[0],memberB:pair[1],members:{[pair[0]]:true,[pair[1]]:true},createdAt:Date.now()});
    await Promise.all(pair.map(memberUid=>set(ref(db,`userChats/${memberUid}/${chatId}`),true)));activePrivateUid=uid;showView('private');openPrivate(chatId,uid,person);toast('تم فتح المحادثة الخاصة.');
  }catch(err){console.warn('startPrivate:',err);toast('تعذر فتح الخاص: '+friendlyError(err));}finally{if(button)button.disabled=false;}
}
function renderPrivateRows(rows){const list=$('privateList');if(!list)return;list.innerHTML='';if(!rows?.length){list.innerHTML='<div class="empty-state">لسه مفيش محادثات خاصة محفوظة.</div>';return;}rows.forEach(({id,other,profile})=>{const row=document.createElement('button');row.className='person-row';row.innerHTML=`<span class="person-identity"><img src="${safeText(profile?.avatar||avatarUrl(AVATAR_SEEDS[0]))}" alt=""><span><strong>${safeText(profile?.name||'عضو')}</strong><small>محادثة خاصة</small></span></span><span>←</span>`;row.addEventListener('click',()=>openPrivate(id,other,profile||{}));list.append(row);});}
function loadPrivateList() {
  if (privateListOff) privateListOff();
  const cachedRows=localCacheGet(`private_rows_${currentUser.uid}`,[]);renderPrivateRows(cachedRows);
  privateListOff = onValue(ref(db, `userChats/${currentUser.uid}`), async snap => {
    const ids = Object.keys(snap.val() || {});
    if (!ids.length) { renderPrivateRows([]); return; }
    const records = await Promise.all(ids.map(async id => {try {const chatSnap=await get(ref(db,`privateChats/${id}`));return {id,chat:chatSnap.val()};}catch(err){console.warn('Private list item:',id,err);return {id,chat:null};}}));
    const displayRows=await Promise.all(records.filter(({chat})=>chat?.members?.[currentUser.uid]).map(async({id,chat})=>{const other=Object.keys(chat.members).find(x=>x!==currentUser.uid);try{const profile=(await get(ref(db,`publicProfiles/${other}`))).val()||{};return{id,other,profile};}catch(_){return{id,other,profile:{}};}}));
    localCacheSet(`private_rows_${currentUser.uid}`,displayRows);renderPrivateRows(displayRows);
  }, err => {console.warn('Private list sync:',err);if(!cachedRows.length)toast(friendlyError(err));});
}
function openPrivate(chatId, uid, person) {
  activePrivateUid = uid; activePrivateChatId = chatId;
  const panel = $('privateChat');
  panel.innerHTML = `<div class="chat-heading"><div><h3>${safeText(person.name || person.email || 'محادثة خاصة')}</h3><small id="privatePeerStatus">جاري قراءة حالة الاتصال...</small></div></div><div id="privateMessages" class="messages"></div><form id="privateMessageForm" class="composer"><div id="privateReplyPreview" class="reply-preview hidden"></div><button id="privateStickerBtn" class="sticker-toggle" type="button" aria-label="الملصقات">☺</button><textarea id="privateMessageInput" rows="1" maxlength="1500" placeholder="اكتب رسالة خاصة..." required autocomplete="off"></textarea><button class="primary" type="submit">إرسال</button><div id="privateStickerPicker" class="sticker-picker hidden"></div></form>`;
  get(ref(db,`status/${uid}`)).then(st=>{const v=st.val()||{};const label=v.online?'متصل الآن':`آخر ظهور ${timeText(v.lastChanged||v.lastSeen)}`;const el=$('privatePeerStatus');if(el)el.textContent=label;}).catch(()=>{const el=$('privatePeerStatus');if(el)el.textContent='حالة الاتصال غير متاحة دون إنترنت';});
  if (privateMessagesOff) privateMessagesOff();
  const privateCache=localCacheGet(`private_${currentUser.uid}_${chatId}`,{});if(Object.keys(privateCache).length)renderMessages($('privateMessages'),privateCache,'private',chatId);
  const q = query(ref(db, `privateMessages/${chatId}`), orderByChild('createdAt'), limitToLast(100));
  privateMessagesOff = onValue(q, snap => {const data=snap.val()||{};localCacheSet(`private_${currentUser.uid}_${chatId}`,data);renderMessages($('privateMessages'),data,'private',chatId);}, err => toast('تعذر تحميل الخاص: ' + friendlyError(err)));
  if (privateReactionsOff) privateReactionsOff();
  privateReactionsOff = onValue(ref(db, `privateReactions/${chatId}`), snap => {
    window.__privateReactions = snap.val() || {};
    const raw = $('privateMessages')?.dataset.rawMessages; if (raw) renderMessages($('privateMessages'), JSON.parse(raw), 'private', chatId);
  }, err => console.warn('Private reactions:', err));
  $('privateMessageForm').addEventListener('submit', async e => {
    e.preventDefault(); const input = $('privateMessageInput'), text = clean(input.value); if (!text) return;
    const button = $('privateMessageForm').querySelector('[type="submit"]'); button.disabled = true;
    try { await sendMessage('private', text); input.value = ''; }
    catch (_) { /* إبقاء النص عند فشل الحفظ */ }
    finally { button.disabled = false; input.focus(); }
  });
  addStickerPicker('privateStickerBtn','privateStickerPicker',sticker=>sendMessage('private',`${sticker.emoji} ${sticker.caption}`,'sticker',sticker).catch(()=>{}));
}

// واجهة الصوت الجماعي: مقاعد المتحدثين وإظهار المتكلم النشط مثل تطبيقات المحادثة الصوتية.
$('voiceRoomBtn').addEventListener('click', async () => { if (voiceRoomId) await leaveVoiceRoom(); else {const eligible=MIC_SEATS.filter(x=>currentProfile.level>=x.level&&!Object.values(voiceRoomMembers||{}).some(m=>Number(m.seat)===x.id));if(!eligible.length)return toast('كل المقاعد المتاحة مشغولة أو تحتاج مستوى أعلى.');await joinVoiceRoom(activeRoomId,eligible[0].id);} });
$('micSeatGrid').addEventListener('click',async e=>{const btn=e.target.closest('[data-seat]');if(!btn||btn.disabled)return;const seat=Number(btn.dataset.seat);if(voiceRoomId){if(voiceRoomMembers[currentUser.uid]?.seat===seat){await leaveVoiceRoom();return;}await leaveVoiceRoom();}await joinVoiceRoom(activeRoomId,seat);});
$('voiceMuteBtn').addEventListener('click', toggleMicMute);
function renderMicSeats(){const wrap=$('micSeatGrid');if(!wrap)return;wrap.innerHTML=MIC_SEATS.map(seat=>{const occupied=Object.values(voiceRoomMembers||{}).some(m=>Number(m.seat)===seat.id);const mine=voiceRoomMembers[currentUser?.uid]?.seat===seat.id;const locked=Number(currentProfile.level||1)<seat.level;return `<button class="mic-seat ${occupied?'occupied':''} ${mine?'selected':''}" type="button" data-seat="${seat.id}" ${locked||(!mine&&occupied)?'disabled':''}><b>🎙️ ${seat.id}</b><strong>${seat.label}</strong><small>${locked?`يفتح مستوى ${seat.level}`:seat.feature}</small></button>`;}).join('');}
function renderVoiceParticipants() {
  const wrap = $('voiceParticipants'); if (!wrap) return;
  renderMicSeats();
  const entries = Object.entries(voiceRoomMembers || {}).sort((a,b)=>Number(a[1].seat||99)-Number(b[1].seat||99)).slice(0, 6);
  if (!entries.length) { wrap.innerHTML = '<div class="voice-empty">لا يوجد أعضاء على المايك حاليًا.</div>'; return; }
  wrap.innerHTML = entries.map(([uid, member]) => {
    const isMe = uid === currentUser?.uid, speaking = !!member.speaking && !member.muted;
    const label = isMe ? `${member.name || 'أنت'} (أنت)` : (member.name || 'عضو'); const seat=MIC_SEATS.find(x=>x.id===Number(member.seat)); const seatTitle=seat?.label||'متحدث';
    return `<div class="voice-tile ${speaking ? 'speaking' : ''} ${isMe ? 'is-me' : ''} ${Number(member.seat)>=5?'vip-speaker':''} ${Number(member.seat)===6?'legend-speaker':''}"><span class="voice-avatar"><img src="${safeText(member.avatar||avatarUrl(AVATAR_SEEDS[0]))}" alt=""></span><strong>${safeText(label)}</strong><small>${safeText(seatTitle)} • ${member.muted ? 'الميكروفون مغلق' : (speaking ? 'يتحدث الآن' : 'على المايك')}</small></div>`;
  }).join('');
}
async function joinVoiceRoom(roomId, seatNumber=1) {
  const button = $('voiceRoomBtn');
  if (!currentUser || !roomId) return toast('ادخل غرفة أولاً.');
  const seatRule=MIC_SEATS.find(x=>x.id===Number(seatNumber));if(!seatRule||Number(currentProfile.level||1)<seatRule.level)return toast(`المايك ده يفتح عند المستوى ${seatRule?.level||1}.`);
  if(Object.keys(voiceRoomMembers||{}).filter(uid=>uid!==currentUser.uid).length>=6)return toast('اكتملت مقاعد الصوت الستة.');if(Object.entries(voiceRoomMembers||{}).some(([uid,m])=>uid!==currentUser.uid&&Number(m.seat)===Number(seatNumber)))return toast('المقعد ده مشغول، اختار مايك تاني.');
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) return toast('الميكروفون يحتاج فتح الموقع عبر HTTPS والسماح بالوصول إليه.');
  if (!window.RTCPeerConnection) return toast('المتصفح لا يدعم الاتصال الصوتي المباشر.');
  if (button) { button.disabled = true; button.textContent = '⏳ اطلب إذن الميكروفون...'; }
  try {
    // لا ننتظر جلب الملف الشخصي من Firebase؛ الاسم مخزن محليًا بعد تسجيل الدخول.
    const audioConstraints={echoCancellation:Number(seatNumber)>=2,noiseSuppression:Number(seatNumber)>=2,autoGainControl:Number(seatNumber)>=3};
    voiceStream = await navigator.mediaDevices.getUserMedia({audio:audioConstraints,video:false});
    voiceMuted = false;
    const me = currentUser.uid, myRef = ref(db, `voiceRooms/${roomId}/${me}`);
    // تأكيد وجود حضور الغرفة قبل التسجيل في الصوت، لأن قواعد الصوت تشترطه.
    if (activeRoomPresenceRef) { await onDisconnect(activeRoomPresenceRef).remove(); await set(activeRoomPresenceRef, {name:currentProfile.name || currentUser.displayName || 'عضو',joinedAt:Date.now()}); }
    await onDisconnect(myRef).remove();
    await set(myRef, {name:currentProfile.name || currentUser.displayName || 'عضو',avatar:currentProfile.avatar||avatarUrl(AVATAR_SEEDS[0]),joinedAt:Date.now(),muted:false,speaking:false,seat:Number(seatNumber),level:Number(currentProfile.level||1),title:currentProfile.title||''});
    voiceRoomId = roomId;
    if (button) button.textContent = '🔴 مغادرة الصوت';
    $('voiceMuteBtn').classList.remove('hidden'); $('voiceMuteBtn').textContent = 'إيقاف المايك';
    const peersRef = ref(db, `voiceRooms/${roomId}`);
    voiceListeners.push(onValue(peersRef, snap => {
      voiceRoomMembers = snap.val() || {}; renderVoiceParticipants();
      const activePeerIds = new Set(Object.keys(voiceRoomMembers).filter(uid => uid !== me));
      Object.entries(voicePeers).forEach(([uid, pc]) => {
        if (!activePeerIds.has(uid)) {
          try { pc.close(); } catch (_) {}
          delete voicePeers[uid];
          const audio = document.getElementById(`voice-${uid}`); if (audio) { audio.srcObject = null; audio.remove(); }
        }
      });
      activePeerIds.forEach(uid => connectVoicePeer(roomId, uid));
    }, err => toast('تعذر متابعة أعضاء الصوت: ' + friendlyError(err))));
    startSpeakingDetector(myRef);
    toast('دخلت غرفة الصوت. اتكلم وسيظهر إطار مضيء حول اسمك.');
  } catch (err) {
    console.error('Microphone start:', err); await leaveVoiceRoom();
    const messages = {
      NotAllowedError:'إذن الميكروفون مرفوض. اسمح للموقع باستخدام الميكروفون من إعدادات المتصفح.',
      PermissionDeniedError:'إذن الميكروفون مرفوض من إعدادات الموقع.', NotFoundError:'لم يتم العثور على ميكروفون متاح.',
      NotReadableError:'الميكروفون مستخدم من تطبيق آخر أو تعذر تشغيله.', OverconstrainedError:'إعدادات الميكروفون غير مدعومة على هذا الجهاز.',
      SecurityError:'المتصفح منع الوصول للميكروفون. افتح الموقع عبر HTTPS.'
    };
    toast(messages[err.name] || ('تعذر تشغيل الميكروفون: ' + (err.message || err.name || 'خطأ غير معروف')));
  } finally { if (button) { button.disabled = false; if (!voiceRoomId) button.textContent = '🎙️ تشغيل المايك'; } }
}
function startSpeakingDetector(myRef) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx || !voiceStream) return;
    voiceAudioContext = new AudioCtx(); voiceAudioContext.resume().catch(() => {});
    const source = voiceAudioContext.createMediaStreamSource(voiceStream);
    voiceAnalyser = voiceAudioContext.createAnalyser(); voiceAnalyser.fftSize = 512; source.connect(voiceAnalyser);
    const data = new Uint8Array(voiceAnalyser.fftSize);
    const check = () => {
      if (!voiceStream || !voiceAnalyser) return;
      voiceAnalyser.getByteTimeDomainData(data);
      let sum = 0; for (let i=0;i<data.length;i++) { const v=(data[i]-128)/128; sum += v*v; }
      const rms = Math.sqrt(sum / data.length);
      const speaking = !voiceMuted && rms > 0.035;
      if (speaking !== lastLocalSpeaking) {
        lastLocalSpeaking = speaking;
        update(myRef, {speaking}).catch(err => console.warn('Speaking state:', err));
      }
      voiceMeterFrame = requestAnimationFrame(check);
    };
    voiceMeterFrame = requestAnimationFrame(check);
  } catch (err) { console.warn('Speaking detector unavailable:', err); }
}
async function toggleMicMute() {
  if (!voiceStream || !voiceRoomId) return;
  voiceMuted = !voiceMuted;
  voiceStream.getAudioTracks().forEach(track => { track.enabled = !voiceMuted; });
  $('voiceMuteBtn').textContent = voiceMuted ? 'تشغيل المايك' : 'إيقاف المايك';
  update(ref(db, `voiceRooms/${voiceRoomId}/${currentUser.uid}`), {muted:voiceMuted,speaking:false}).catch(err => toast(friendlyError(err)));
  if (voiceMuted) { lastLocalSpeaking = false; }
}
async function connectVoicePeer(roomId, peerUid) {
  if (!voiceRoomId || voicePeers[peerUid]) return;
  const pc = new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
  voicePeers[peerUid] = pc;
  voiceStream?.getTracks().forEach(track => pc.addTrack(track, voiceStream));
  const base = `voiceSignals/${roomId}/${currentUser.uid}/${peerUid}`;
  const incomingRef = ref(db, `voiceSignals/${roomId}/${peerUid}/${currentUser.uid}`);
  const pendingCandidates = [], seenCandidates = new Set(); let makingAnswer = false;
  const flushCandidates = async () => { while (pendingCandidates.length && pc.remoteDescription) { const candidate = pendingCandidates.shift(); try { await pc.addIceCandidate(candidate); } catch (err) { console.warn('ICE candidate:', err); } } };
  pc.onicecandidate = event => {
    if (event.candidate) push(ref(db, `${base}/candidates`), event.candidate.toJSON()).catch(err => console.warn('ICE send:', err));
  };
  pc.ontrack = event => {
    let audio = document.getElementById(`voice-${peerUid}`);
    if (!audio) { audio = document.createElement('audio'); audio.id = `voice-${peerUid}`; audio.autoplay = true; audio.playsInline = true; audio.setAttribute('aria-label','صوت عضو'); document.body.append(audio); }
    audio.srcObject = event.streams[0]; audio.play().catch(() => toast('اضغط مرة داخل الصفحة لتفعيل تشغيل صوت المتحدثين.'));
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') console.warn('Voice peer state:', peerUid, pc.connectionState);
  };
  const off = onValue(incomingRef, async snap => {
    const data = snap.val(); if (!data) return;
    try {
      if (data.offer && !pc.remoteDescription && !makingAnswer) {
        makingAnswer = true; await pc.setRemoteDescription(data.offer); await flushCandidates();
        const answer = await pc.createAnswer(); await pc.setLocalDescription(answer);
        await set(ref(db, `${base}/answer`), {type:answer.type,sdp:answer.sdp});
      }
      if (data.answer && pc.signalingState === 'have-local-offer' && !pc.remoteDescription) {
        await pc.setRemoteDescription(data.answer); await flushCandidates();
      }
      if (data.candidates) {
        for (const candidate of Object.values(data.candidates)) {
          const key = candidate.candidate || JSON.stringify(candidate); if (seenCandidates.has(key)) continue; seenCandidates.add(key);
          if (pc.remoteDescription) { try { await pc.addIceCandidate(candidate); } catch (err) { console.warn('ICE receive:', err); } }
          else pendingCandidates.push(candidate);
        }
      }
    } catch (err) { console.warn('Voice signaling:', err); }
  }, err => toast('إشارة الصوت: ' + friendlyError(err)));
  voiceListeners.push(off);
  if (currentUser.uid < peerUid) {
    const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
    await set(ref(db, `${base}/offer`), {type:offer.type,sdp:offer.sdp});
  }
}
async function leaveVoiceRoom() {
  voiceListeners.forEach(off => { try { off(); } catch (_) {} }); voiceListeners = [];
  cancelAnimationFrame(voiceMeterFrame); voiceMeterFrame = 0;
  const oldPeerIds = Object.keys(voicePeers);
  Object.values(voicePeers).forEach(pc => { try { pc.close(); } catch (_) {} }); voicePeers = {};
  document.querySelectorAll('audio[id^="voice-"]').forEach(audio => { audio.srcObject = null; audio.remove(); });
  if (voiceStream) { voiceStream.getTracks().forEach(track => track.stop()); voiceStream = null; }
  if (voiceAudioContext) { try { await voiceAudioContext.close(); } catch (_) {} voiceAudioContext = null; }
  const oldRoom = voiceRoomId; voiceRoomId = null; voiceMuted = false; lastLocalSpeaking = false;
  if (oldRoom && currentUser) {
    const cleanup = [
      remove(ref(db, `voiceRooms/${oldRoom}/${currentUser.uid}`)),
      remove(ref(db, `voiceSignals/${oldRoom}/${currentUser.uid}`)),
      ...oldPeerIds.map(peerUid => remove(ref(db, `voiceSignals/${oldRoom}/${peerUid}/${currentUser.uid}`)))
    ];
    await Promise.all(cleanup.map(p => p.catch(() => {})));
  }
  if ($('voiceRoomBtn')) { $('voiceRoomBtn').disabled = false; $('voiceRoomBtn').textContent = '🎙️ تشغيل المايك'; }
  if ($('voiceMuteBtn')) $('voiceMuteBtn').classList.add('hidden');
  if ($('voiceParticipants')) $('voiceParticipants').innerHTML = '<div class="voice-empty">لا يوجد أعضاء على المايك حاليًا.</div>';
}

async function toggleReaction(kind, contextId, messageId, emoji, currentEmoji) {
  const base = kind === 'room' ? `roomReactions/${contextId}/${messageId}/${currentUser.uid}` : `privateReactions/${contextId}/${messageId}/${currentUser.uid}`;
  try { const reactionRef = ref(db, base); if (currentEmoji === emoji) await remove(reactionRef); else await set(reactionRef, emoji); }
  catch (err) { toast(friendlyError(err)); }
}
async function deleteOwnMessage(kind, contextId, messageId) {
  if (!confirm('متأكد إنك عايز تحذف الرسالة دي للجميع؟')) return;
  const path = kind === 'room' ? `roomMessages/${contextId}/${messageId}` : `privateMessages/${contextId}/${messageId}`;
  try { const snap = await get(ref(db, path)); if (!snap.exists() || snap.val().uid !== currentUser.uid) return toast('تقدر تحذف رسائلك أنت بس.'); await remove(ref(db, path)); toast('تم حذف الرسالة للجميع.'); }
  catch (err) { toast(friendlyError(err)); }
}
async function loadProfile(){
  try{const snap=await get(ref(db,`users/${currentUser.uid}`));const u=snap.val()||currentProfile;currentProfile={...currentProfile,...u};
    $('profileName').value=u.name||currentUser.displayName||'';$('profileBio').value=u.bio||'';$('profileColor').value=u.nameColor||'#d6ad55';$('profileTitle').value=u.title||'';$('profileNameEffect').value=u.nameEffect||'plain';
    $('profileLevelInfo').textContent=`المستوى ${u.level||1} • ${u.messagesSent||0} رسالة • ${u.coins||0} نقطة`;$('profileUserId').textContent=`UID: ${currentUser.uid}`;
    $('profileLastSeen').textContent='متصل الآن';$('profileAvatarPreview').src=u.avatar||avatarUrl(AVATAR_SEEDS[0]);renderAvatarChoices();updateHeaderAndProgress();const bg=localStorage.getItem(`wesam_chat_bg_${currentUser.uid}`);if(bg)applyChatBackground(bg);
  }catch(err){toast(friendlyError(err));}
}
function renderAvatarChoices(){const wrap=$('avatarChoices');if(!wrap)return;wrap.innerHTML=AVATAR_SEEDS.map((seed,i)=>`<button type="button" class="avatar-choice ${currentProfile.avatar===avatarUrl(seed)?'selected':''}" data-avatar="${i}" title="شخصية أنمي ${i+1}"><img src="${avatarUrl(seed)}" alt="شخصية ${i+1}"></button>`).join('')+`<button type="button" class="avatar-choice horror-avatar" data-horror-avatar title="الصورة المرعبة الأسطورية"><img src="${HORROR_AVATAR}" alt="الصورة المرعبة"></button>`;
  wrap.querySelectorAll('[data-avatar]').forEach(btn=>btn.addEventListener('click',()=>{const index=Number(btn.dataset.avatar),url=avatarUrl(AVATAR_SEEDS[index]);if(index!==0&&!(currentProfile.ownedAvatars||[]).includes(url))return toast('الصورة دي بتتفتح من المتجر.');currentProfile.avatar=url;$('profileAvatarPreview').src=url;saveAvatarChoice(url);}));
  wrap.querySelector('[data-horror-avatar]')?.addEventListener('click',()=>{if(!currentProfile.horrorAvatarOwned)return toast('الصورة المرعبة سعرها 1000 نقطة في المتجر.');currentProfile.avatar=HORROR_AVATAR;$('profileAvatarPreview').src=HORROR_AVATAR;saveAvatarChoice(HORROR_AVATAR);});
}
async function saveAvatarChoice(url){try{await update(ref(db,`users/${currentUser.uid}`),{avatar:url});currentProfile.avatar=url;await update(ref(db,`publicProfiles/${currentUser.uid}`),{avatar:url});toast('تم تغيير الصورة الشخصية.');}catch(err){toast(friendlyError(err));}}
$('chatBackgroundFile').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;if(!file.type.startsWith('image/'))return toast('اختار صورة فقط.');if(file.size>1500000)return toast('حجم الخلفية لازم يكون أقل من 1.5 ميجابايت.');const reader=new FileReader();reader.onload=()=>{localStorage.setItem(`wesam_chat_bg_${currentUser.uid}`,reader.result);applyChatBackground(reader.result);toast('تم حفظ خلفية الدردشة على هذا الجهاز.');};reader.readAsDataURL(file);});
$('clearChatBackground').addEventListener('click',()=>{localStorage.removeItem(`wesam_chat_bg_${currentUser.uid}`);applyChatBackground('');toast('تمت إزالة الخلفية.');});
function applyChatBackground(value){document.documentElement.style.setProperty('--chat-wallpaper',value?`url("${value}")`:'none');}
$('profileForm').addEventListener('submit',async e=>{e.preventDefault();const name=clean($('profileName').value),bio=clean($('profileBio').value),nameColor=$('profileColor').value,title=$('profileTitle').value,nameEffect=$('profileNameEffect').value;if(!name)return toast('اكتب اسم العرض.');
 try{const nameKey=normalizeNameKey(name);const blocked=await get(ref(db,`blockedNames/${nameKey}`));if(blocked.exists())return toast('الاسم ده محظور؛ اختار اسمًا آخر.');const chosenEffect=$('profileNameEffect').value;if(chosenEffect!=='plain'&&chosenEffect!==currentProfile.nameEffect&&!(currentProfile.ownedNameEffects||[]).includes(chosenEffect))return toast('اشترِ تأثير الاسم من المتجر قبل تفعيله.');await update(ref(db,`users/${currentUser.uid}`),{name,nameKey,bio,nameColor,title,nameEffect});await updateProfile(currentUser,{displayName:name});currentProfile={...currentProfile,name,nameKey,bio,nameColor,title,nameEffect};localCacheSet(`profile_${currentUser.uid}`,currentProfile);await set(ref(db,`publicProfiles/${currentUser.uid}`),makePublicProfile(currentProfile));updateHeaderAndProgress();toast('تم حفظ بيانات حسابك.');
 }catch(err){toast(friendlyError(err));}
});

// المتجر: 10 ثيمات، مؤثرات اسم، صور كرتونية، صورة رعب نادرة وباقة 200 ملصق.
function renderStore(){const wrap=$('storeContent');if(!wrap)return;$('storeBalance').textContent=`${Number(currentProfile.coins||0)} نقطة`;
 const themes=THEMES.map(t=>`<button class="store-item theme-item" data-theme-buy="${t.id}"><span class="theme-swatch" style="--sw1:${t.colors[0]};--sw2:${t.colors[1]};--sw3:${t.colors[2]}"></span><b>${t.name}</b><small>${currentProfile.theme===t.id?'مفعّل':'تفعيل مجانًا'}</small></button>`).join('');
 const effects=[['shine','اسم بريق لامع',50,'لمعة ذهبية متحركة'],['gradient','اسم متدرج',100,'ألوان متحركة داخل الشات'],['neon','اسم نيون',150,'توهج قوي حول الاسم'],['crown','اسم متوج',250,'تاج وبريق أسطوري']].map(([id,name,cost,desc])=>{const owned=(currentProfile.ownedNameEffects||[]).includes(id);return `<button class="store-item" data-effect="${id}"><b class="name-effect-${id}">${name}</b><small>${desc}</small><strong>${owned?'مملوك':`${cost} نقطة`}</strong></button>`;}).join('');
 const avatars=AVATAR_SEEDS.map((seed,i)=>{const url=avatarUrl(seed),owned=i===0||(currentProfile.ownedAvatars||[]).includes(url);return `<button class="store-item avatar-store-item" data-buy-avatar="${i}"><img src="${url}" alt="أنمي ${i+1}"><b>شخصية أنمي ${i+1}</b><strong>${owned?'مملوكة':'30 نقطة'}</strong></button>`;}).join('');
 wrap.innerHTML=`<section class="store-section"><div class="store-section-head"><div><h3>🎨 الثيمات المتحركة</h3><small>اختار شكل الشات من 10 ثيمات.</small></div><b>10 ثيمات</b></div><div class="store-grid theme-grid">${themes}</div></section><section class="store-section"><div class="store-section-head"><div><h3>✨ مؤثرات الأسماء والألقاب</h3><small>اسمك يلمع ويتحرك ويظهر تحت اسمك لقبك.</small></div></div><div class="store-grid">${effects}</div></section><section class="store-section"><div class="store-section-head"><div><h3>🖼️ صور شخصيات أنمي</h3><small>20 صورة كرتونية قابلة للشراء.</small></div><b>20 صورة</b></div><div class="store-grid avatar-store-grid">${avatars}<button class="store-item avatar-store-item nightmare-item" data-buy-horror><img src="${HORROR_AVATAR}" alt="صورة مرعبة"><b>صورة أعلى مستوى • مرعبة</b><strong>${currentProfile.horrorAvatarOwned?'مملوكة':'1000 نقطة'}</strong></button></div></section><section class="store-section sticker-pack-card"><div><h3>🤣 باقة 200 ملصق متحرك مضحك</h3><p>وجوه وتعليقات مضحكة بحركات متنوعة داخل الشات.</p><b>${currentProfile.stickerPackUnlocked?'الباقة مفتوحة عندك':'150 نقطة لفتح الباقة'}</b></div><button class="primary" id="buyStickerPackBtn" ${currentProfile.stickerPackUnlocked?'disabled':''}>${currentProfile.stickerPackUnlocked?'تم الفتح':'فتح الباقة'}</button></section>`;
 wrap.querySelectorAll('[data-theme-buy]').forEach(btn=>btn.addEventListener('click',async()=>{const id=btn.dataset.themeBuy;currentProfile.theme=id;applyTheme(id);await persistProfilePatch({theme:id});renderStore();}));
 wrap.querySelectorAll('[data-effect]').forEach(btn=>btn.addEventListener('click',()=>purchaseEffect(btn.dataset.effect)));
 wrap.querySelectorAll('[data-buy-avatar]').forEach(btn=>btn.addEventListener('click',()=>purchaseAvatar(Number(btn.dataset.buyAvatar))));
 wrap.querySelector('[data-buy-horror]')?.addEventListener('click',purchaseHorrorAvatar);wrap.querySelector('#buyStickerPackBtn')?.addEventListener('click',buyStickerPack);
}
async function persistProfilePatch(patch){try{await update(ref(db,`users/${currentUser.uid}`),patch);currentProfile={...currentProfile,...patch};localCacheSet(`profile_${currentUser.uid}`,currentProfile);updateHeaderAndProgress();if(('nameEffect'in patch)||('title'in patch)||('nameColor'in patch)||('avatar'in patch)){await update(ref(db,`publicProfiles/${currentUser.uid}`),{name:currentProfile.name,nameKey:currentProfile.nameKey||normalizeNameKey(currentProfile.name),avatar:currentProfile.avatar||'',nameColor:currentProfile.nameColor||'#d6ad55',nameEffect:currentProfile.nameEffect||'plain',title:currentProfile.title||''}).catch(()=>{});}return true;}catch(err){toast(friendlyError(err));return false;}}
async function spendCoins(cost){const coins=Number(currentProfile.coins||0);if(coins<cost){toast(`رصيدك غير كافٍ. تحتاج ${cost-coins} نقطة إضافية.`);return false;}const next=coins-cost;const saved=await persistProfilePatch({coins:next});if(saved){currentProfile.coins=next;renderStore();return true;}return false;}
async function purchaseEffect(id){const costs={shine:50,gradient:100,neon:150,crown:250},owned=[...(currentProfile.ownedNameEffects||[])],coins=Number(currentProfile.coins||0),cost=costs[id];if(owned.includes(id)){const ok=await persistProfilePatch({nameEffect:id});if(ok){$('profileNameEffect').value=id;renderStore();}return;}if(coins<cost)return toast(`تحتاج ${cost-coins} نقطة إضافية.`);owned.push(id);const ok=await persistProfilePatch({coins:coins-cost,ownedNameEffects:owned,nameEffect:id});if(ok){$('profileNameEffect').value=id;toast('تم شراء تأثير الاسم وتفعيله.');renderStore();}}
async function purchaseAvatar(index){const url=avatarUrl(AVATAR_SEEDS[index]);if(index===0||(currentProfile.ownedAvatars||[]).includes(url)){currentProfile.avatar=url;await saveAvatarChoice(url);return;}const coins=Number(currentProfile.coins||0);if(coins<30)return toast('تحتاج 30 نقطة لشراء الصورة.');const owned=[...(currentProfile.ownedAvatars||[]),url];const ok=await persistProfilePatch({coins:coins-30,ownedAvatars:owned,avatar:url});if(ok){await update(ref(db,`publicProfiles/${currentUser.uid}`),{avatar:url});renderStore();toast('تم شراء الصورة وتفعيلها.');}}
async function purchaseHorrorAvatar(){if(Number(currentProfile.level||1)<20)return toast('الصورة المرعبة الخاصة تُفتح من المستوى 20.');if(currentProfile.horrorAvatarOwned){currentProfile.avatar=HORROR_AVATAR;await saveAvatarChoice(HORROR_AVATAR);return;}const coins=Number(currentProfile.coins||0);if(coins<1000)return toast('تحتاج 1000 نقطة لشراء الصورة المرعبة.');const ok=await persistProfilePatch({coins:coins-1000,horrorAvatarOwned:true,avatar:HORROR_AVATAR});if(ok){await update(ref(db,`publicProfiles/${currentUser.uid}`),{avatar:HORROR_AVATAR});renderStore();toast('مبروك! حصلت على الصورة الأسطورية المرعبة.');}}
async function buyStickerPack(){if(currentProfile.stickerPackUnlocked)return;const coins=Number(currentProfile.coins||0);if(coins<150)return toast('تحتاج 150 نقطة لفتح الباقة.');const ok=await persistProfilePatch({coins:coins-150,stickerPackUnlocked:true});if(ok){refreshStickerPickers();renderStore();toast('اتفتحت لك باقة الـ200 ملصق.');}}

// لوحة المطور: رمز الواجهة BLACK_17 ثم تحقق منفصل من صلاحية admins/{uid} في Firebase.
$('devAccessBtn').addEventListener('click',async()=>{const code=prompt('أدخل رمز لوحة المطور:');if(code!=='BLACK_17')return toast('رمز المطور غير صحيح.');try{const snap=await get(ref(db,`admins/${currentUser.uid}`));isAdmin=snap.val()===true;if(!isAdmin){$('developerNav').classList.remove('hidden');$('adminUidValue').textContent=currentUser.uid;$('developerSetup').classList.remove('hidden');$('developerControls').classList.add('hidden');showView('developer');toast('يلزم تفعيل UID الخاص بك كمسؤول من Firebase أولًا.');return;}isAdmin=true;$('developerNav').classList.remove('hidden');showView('developer');}catch(err){toast(friendlyError(err));}});
async function loadDeveloperPanel(){if(!isAdmin){$('developerSetup').classList.remove('hidden');$('developerControls').classList.add('hidden');$('adminUidValue').textContent=currentUser?.uid||'';return;}$('developerSetup').classList.add('hidden');$('developerControls').classList.remove('hidden');$('adminIndicator').textContent='صلاحيات المطور مفعّلة';$('adminGlobalTheme').innerHTML=THEMES.map(t=>`<option value="${t.id}">${t.name}</option>`).join('');$('adminMicLevels').value=MIC_SEATS.map(x=>x.level).join(',');}
$('adminBanUser').addEventListener('click',async()=>{if(!isAdmin)return;const uid=clean($('adminTargetUid').value);if(!uid)return toast('اكتب UID المستخدم.');try{await set(ref(db,`userBans/${uid}`),{active:true,by:currentUser.uid,at:Date.now()});toast('تم حظر الحساب.');}catch(err){toast(friendlyError(err));}});
$('adminUnbanUser').addEventListener('click',async()=>{if(!isAdmin)return;const uid=clean($('adminTargetUid').value);if(!uid)return;try{await remove(ref(db,`userBans/${uid}`));toast('تم فك الحظر.');}catch(err){toast(friendlyError(err));}});
$('adminBlockName').addEventListener('click',async()=>{if(!isAdmin)return;const name=clean($('blockedNameInput').value),key=normalizeNameKey(name);if(!key)return;try{await set(ref(db,`blockedNames/${key}`),{name,by:currentUser.uid,at:Date.now()});toast('تم حظر الاسم.');}catch(err){toast(friendlyError(err));}});
$('adminSaveSettings').addEventListener('click',async()=>{if(!isAdmin)return;try{const levels=$('adminMicLevels').value.split(',').map(v=>Math.max(1,Math.min(100,Number(v.trim())||1)));if(levels.length!==6)return toast('اكتب 6 مستويات مفصولة بفواصل.');await set(ref(db,'adminSettings'),{theme:$('adminGlobalTheme').value,micLevels:levels,updatedAt:Date.now(),updatedBy:currentUser.uid});levels.forEach((v,i)=>MIC_SEATS[i].level=v);applyTheme($('adminGlobalTheme').value);toast('تم حفظ الإعدادات العامة.');}catch(err){toast(friendlyError(err));}});
$('adminAssignRoomAdmin').addEventListener('click',async()=>{if(!isAdmin)return;const room=clean($('adminRoomId').value),uid=clean($('adminRoomUserUid').value);if(!room||!uid)return;try{await set(ref(db,`roomAdmins/${room}/${uid}`),true);toast('تم تعيين أدمن الغرفة.');}catch(err){toast(friendlyError(err));}});

// ضبط الكتابة والكيبورد: التمرير لآخر رسالة وإبقاء صندوق الكتابة ظاهرًا.
document.querySelectorAll('.composer textarea').forEach(input=>input.addEventListener('input',()=>{input.style.height='auto';input.style.height=Math.min(input.scrollHeight,110)+'px';const area=input.closest('.chat-panel')?.querySelector('.messages');if(area)area.scrollTop=area.scrollHeight;}));
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(err=>console.warn('Service worker:',err)));
applyTheme(localStorage.getItem('wesam_theme')||'midnight');
document.addEventListener('input',e=>{const input=e.target;if(!input.matches('.composer textarea'))return;input.style.height='auto';input.style.height=Math.min(input.scrollHeight,110)+'px';const area=input.closest('.chat-panel')?.querySelector('.messages');if(area)area.scrollTop=area.scrollHeight;});

$('adminUpdateAccount').addEventListener('click',async()=>{if(!isAdmin)return;const uid=clean($('adminTargetUid').value);if(!uid)return toast('اكتب UID المستخدم في خانة الحظر بالأعلى.');const patch={};if($('adminCoinsInput').value!=='')patch.coins=Math.max(0,Number($('adminCoinsInput').value));if($('adminLevelInput').value!=='')patch.levelOverride=Math.max(1,Number($('adminLevelInput').value));if(!Object.keys(patch).length)return toast('اكتب النقاط أو المستوى أولًا.');try{await update(ref(db,`users/${uid}`),patch);toast('تم تحديث بيانات الحساب.');}catch(err){toast(friendlyError(err));}});
