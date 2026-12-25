import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, onAuthStateChanged, signOut, updateProfile, setPersistence, browserLocalPersistence } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getDatabase, ref, set, get, push, onValue, query, orderByChild, limitToLast, update, remove, onDisconnect, serverTimestamp, runTransaction } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js';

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
let privateMessagesOff = null, privateReactionsOff = null;
let presenceOff = null;
let voiceStream = null, voicePeers = {}, voiceListeners = [], voiceRoomId = null;
let voiceRoomMembers = {}, voiceMuted = false, voiceAudioContext = null, voiceAnalyser = null, voiceMeterFrame = 0;
let lastLocalSpeaking = false;
const XP_PER_MESSAGE = 1;
const XP_PER_LEVEL = 20;
const STICKERS = ['🎉','💖','🥳','😂','🔥','🌹','👑','💎','✨','🚀','🦋','🐼'];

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
    await updateProfile(cred.user, {displayName:name});
    const profile = {uid:cred.user.uid, name, bio:'', nameColor:'#d6ad55', createdAt:Date.now(), lastSeen:Date.now(), xp:0, level:1, messagesSent:0};
    await set(ref(db, `users/${cred.user.uid}`), profile);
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
  try { if (currentUser) await set(ref(db, `status/${currentUser.uid}`), {online:false,lastChanged:serverTimestamp()}); await signOut(auth); }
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
  if (activeRoomId) { if (voiceRoomId) leaveVoiceRoom(); cleanupRoomListeners(); activeRoomId = null; }
  leaveRoomScreen(true);
  document.querySelectorAll('.page-view').forEach(v => v.classList.add('hidden'));
  $(name + 'View').classList.remove('hidden');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === name));
  if (name === 'people') loadPeople();
  if (name === 'private') loadPrivateList();
  if (name === 'profile') loadProfile();
}
document.querySelectorAll('.nav-btn').forEach(b => b.addEventListener('click', () => showView(b.dataset.view)));

// استعادة الجلسة: لا نعرض شاشة الدخول قبل أن يجيب Firebase عن حالة الحساب.
$('bootScreen').classList.remove('hidden'); $('authView').classList.add('hidden'); $('appView').classList.add('hidden');
setPersistence(auth, browserLocalPersistence).catch(err => {
  console.warn('Local persistence setup:', err);
  // لا نوقف مراقبة الجلسة عند تعذر ضبط persistence صراحةً؛ Firebase يظل يرسل حالة المستخدم الحالية.
}).finally(() => {
  onAuthStateChanged(auth, async user => {
    currentUser = user;
    if (!user) {
      stopListeners(); $('bootScreen').classList.add('hidden'); $('appView').classList.add('hidden'); $('authView').classList.remove('hidden');
      return;
    }
    $('authView').classList.add('hidden'); $('appView').classList.remove('hidden'); $('bootScreen').classList.add('hidden');
    // نعرض التطبيق فور استعادة الحساب، ولا ننتظر قراءة الملف الشخصي قبل فتح الواجهة.
    currentProfile = {uid:user.uid, name:user.displayName || (user.email || 'عضو').split('@')[0], bio:'', nameColor:'#d6ad55', xp:0, level:1, messagesSent:0};
    updateHeaderAndProgress(); showView('rooms'); loadRooms(); startPresence();
    try {
      const snap = await get(ref(db, `users/${user.uid}`));
      if (!snap.exists()) {
        await set(ref(db, `users/${user.uid}`), {...currentProfile, createdAt:Date.now(), lastSeen:Date.now()});
      } else {
        currentProfile = {...currentProfile, ...(snap.val() || {})};
        await update(ref(db, `users/${user.uid}`), {lastSeen:Date.now()}).catch(err => console.warn('lastSeen:', err));
      }
      updateHeaderAndProgress();
    } catch (err) {
      console.warn('Profile bootstrap:', err);
      toast('تم استعادة الحساب، لكن تعذر تحديث بعض بيانات الملف الشخصي.');
    }
  }, err => {
    console.error('Auth state:', err); $('bootScreen').classList.add('hidden'); $('authView').classList.remove('hidden'); toast('تعذر التحقق من جلسة الدخول: ' + friendlyError(err));
  });
});

function updateHeaderAndProgress() {
  const name = currentProfile.name || currentUser?.displayName || currentUser?.email || 'عضو';
  $('headerName').textContent = name; $('sideName').textContent = name;
  const xp = Math.max(0, Number(currentProfile.xp || 0));
  const level = Math.max(1, Number(currentProfile.level || (Math.floor(xp / XP_PER_LEVEL) + 1)));
  const progress = xp % XP_PER_LEVEL;
  if ($('levelLabel')) $('levelLabel').textContent = `المستوى ${level}`;
  if ($('xpLabel')) $('xpLabel').textContent = `${progress}/${XP_PER_LEVEL} XP`;
  if ($('xpFill')) $('xpFill').style.width = `${Math.min(100, (progress / XP_PER_LEVEL) * 100)}%`;
  if ($('messagesSentLabel')) $('messagesSentLabel').textContent = `${Number(currentProfile.messagesSent || 0)} رسالة`;
}

function stopListeners() {
  [roomsOff, usersOff, statusOff, privateListOff, roomMessagesOff, roomReactionsOff, roomPresenceOff,
   privateMessagesOff, privateReactionsOff, presenceOff].forEach(fn => { if (typeof fn === 'function') { try { fn(); } catch (_) {} } });
  roomsOff = usersOff = statusOff = privateListOff = roomMessagesOff = roomReactionsOff = roomPresenceOff = privateMessagesOff = privateReactionsOff = presenceOff = null;
  if (voiceRoomId) leaveVoiceRoom();
  if (activeRoomPresenceRef) remove(activeRoomPresenceRef).catch(() => {});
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
  const roomsQuery = query(ref(db, 'rooms'), orderByChild('createdAt'), limitToLast(60));
  roomsOff = onValue(roomsQuery, snap => { cachedRooms = snap.val() || {}; renderRoomList(); }, err => toast(friendlyError(err)));
}
function renderRoomList() {
  const list = $('roomList'); if (!list) return;
  list.innerHTML = '';
  const entries = Object.entries(cachedRooms).sort((a,b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));
  if (!entries.length) { list.innerHTML = '<div class="empty-state">مفيش غرف لسه. أنشئ أول غرفة عامة وابدأوا الكلام.</div>'; return; }
  entries.forEach(([id, room]) => {
    const card = document.createElement('article'); card.className = 'room-card';
    card.innerHTML = `<div><h3>${safeText(room.name || 'غرفة عامة')}</h3><p>${safeText(room.description || 'غرفة دردشة عامة')}</p><small class="room-online">غرفة عامة • اضغط للدخول</small></div><button class="primary" type="button">دخول الغرفة ←</button>`;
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
  if (voiceRoomId) await leaveVoiceRoom();
  cleanupRoomListeners();
  activeRoomId = id;
  $('appView').classList.add('in-room'); $('roomsView').classList.add('in-room');
  $('roomChat').classList.remove('hidden');
  $('activeRoomName').textContent = room.name || 'غرفة عامة';
  $('activeRoomMeta').textContent = room.createdBy === currentUser.uid ? 'مالك الغرفة' : 'غرفة عامة';
  $('voicePanel').classList.remove('hidden');
  $('voiceParticipants').innerHTML = '<div class="voice-empty">لا يوجد أعضاء على المايك حاليًا.</div>';
  $('voiceRoomBtn').disabled = false; $('voiceRoomBtn').textContent = '🎙️ تشغيل المايك';
  $('voiceMuteBtn').classList.add('hidden');
  $('roomMessages').innerHTML = '<div class="empty-state">جاري تحميل الرسائل...</div>';
  // الواجهة والرسائل تظهر فورًا؛ تحديث الحضور يتم في الخلفية ولا يعطل دخول الغرفة.
  activeRoomPresenceRef = ref(db, `roomPresence/${id}/${currentUser.uid}`);
  onDisconnect(activeRoomPresenceRef).remove().then(() => set(activeRoomPresenceRef, {
    name:currentProfile.name || currentUser.displayName || 'عضو', joinedAt:Date.now()
  })).catch(err => console.warn('Room presence:', err));
  roomPresenceOff = onValue(ref(db, `roomPresence/${id}`), snap => {
    const count = Object.keys(snap.val() || {}).length;
    $('activeRoomMeta').textContent = `${count} متصل الآن${room.createdBy === currentUser.uid ? ' • مالك الغرفة' : ''}`;
  }, err => console.warn('Room presence count:', err));
  const q = query(ref(db, `roomMessages/${id}`), orderByChild('createdAt'), limitToLast(100));
  roomMessagesOff = onValue(q, snap => renderMessages($('roomMessages'), snap.val() || {}, 'room', id), err => toast(friendlyError(err)));
  roomReactionsOff = onValue(ref(db, `roomReactions/${id}`), snap => {
    window.__roomReactions = snap.val() || {};
    const raw = $('roomMessages').dataset.rawMessages; if (raw) renderMessages($('roomMessages'), JSON.parse(raw), 'room', id);
  }, err => console.warn('Room reactions:', err));
}
function cleanupRoomListeners() {
  [roomMessagesOff, roomReactionsOff, roomPresenceOff].forEach(fn => { if (typeof fn === 'function') fn(); });
  roomMessagesOff = roomReactionsOff = roomPresenceOff = null;
  if (activeRoomPresenceRef) remove(activeRoomPresenceRef).catch(() => {});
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
      if (!current) current = {uid:currentUser.uid,name:currentProfile.name || currentUser.displayName || 'عضو',bio:'',nameColor:'#d6ad55'};
      const xp = Math.max(0, Number(current.xp || 0)) + XP_PER_MESSAGE;
      return {...current, xp, messagesSent:Math.max(0, Number(current.messagesSent || 0)) + 1, level:Math.floor(xp / XP_PER_LEVEL) + 1};
    });
    if (result.committed) { currentProfile = {...currentProfile, ...(result.snapshot.val() || {})}; updateHeaderAndProgress(); }
  } catch (err) { console.warn('XP update:', err); toast('تم إرسال رسالتك، لكن تعذر تحديث نقاط الخبرة.'); }
}

async function sendMessage(kind, text, type = 'text') {
  const contextId = kind === 'room' ? activeRoomId : activePrivateChatId;
  if (!contextId || !currentUser || !text) return;
  const path = kind === 'room' ? `roomMessages/${contextId}` : `privateMessages/${contextId}`;
  const message = {
    uid:currentUser.uid, name:currentProfile.name || currentUser.displayName || currentUser.email || 'عضو',
    nameColor:currentProfile.nameColor || '#d6ad55', text, createdAt:Date.now()
  };
  if (type === 'sticker') { message.type = 'sticker'; message.stickerName = 'Wesam animated sticker'; }
  try {
    await set(push(ref(db, path)), message);
    // لا نؤخر ظهور الرسالة أو تفريغ خانة الكتابة بانتظار تحديث XP.
    awardMessageXP();
  } catch (err) { toast(friendlyError(err)); throw err; }
}
$('roomMessageForm').addEventListener('submit', async e => {
  e.preventDefault(); const input = $('roomMessageInput'), text = clean(input.value); if (!text || !activeRoomId) return;
  const submit = $('roomMessageForm').querySelector('[type="submit"]'); submit.disabled = true;
  try { await sendMessage('room', text); input.value = ''; }
  catch (_) { /* الرسالة تظل في الحقل عند الفشل */ }
  finally { submit.disabled = false; input.focus(); }
});

function renderMessages(container, messages, kind = 'private', contextId = '') {
  if (!container) return;
  container.dataset.rawMessages = JSON.stringify(messages);
  const rows = Object.entries(messages).sort((a,b) => (a[1].createdAt || 0) - (b[1].createdAt || 0));
  container.innerHTML = '';
  if (!rows.length) { container.innerHTML = '<div class="empty-state">ابدأ أول رسالة في المحادثة.</div>'; return; }
  rows.forEach(([id, m]) => {
    const el = document.createElement('article'); el.className = 'message' + (m.uid === currentUser.uid ? ' mine' : '');
    const color = /^#[0-9a-f]{6}$/i.test(m.nameColor || '') ? m.nameColor : '#d6ad55';
    const reactionRoot = kind === 'room' ? (window.__roomReactions || {}) : (window.__privateReactions || {});
    const reactions = reactionRoot[id] || {}, counts = {'👍':0,'❤️':0,'😂':0,'🔥':0};
    Object.values(reactions).forEach(v => { if (counts[v] !== undefined) counts[v]++; });
    const mine = reactions[currentUser.uid];
    const body = m.type === 'sticker'
      ? `<div class="sticker-message" aria-label="ملصق متحرك">${safeText(m.text)}</div>`
      : `<div class="message-body">${safeText(m.text)}</div>`;
    el.innerHTML = `<div class="message-head" style="color:${color}">${safeText(m.name || 'عضو')} ${allStatuses[m.uid]?.online ? '<i class="tiny-online">متصل</i>' : ''}</div>${body}<div class="message-tools"><div class="reaction-list">${Object.entries(counts).map(([emoji,count]) => `<button type="button" class="reaction-btn ${mine === emoji ? 'selected' : ''}" data-emoji="${emoji}">${emoji} <small>${count || ''}</small></button>`).join('')}</div>${m.uid === currentUser.uid ? '<button class="delete-message" type="button">حذف رسالتي</button>' : ''}</div><div class="message-time">${timeText(m.createdAt)}</div>`;
    el.querySelectorAll('.reaction-btn').forEach(btn => btn.addEventListener('click', () => toggleReaction(kind, contextId, id, btn.dataset.emoji, mine)));
    const del = el.querySelector('.delete-message'); if (del) del.addEventListener('click', () => deleteOwnMessage(kind, contextId, id));
    container.append(el);
  });
  container.scrollTop = container.scrollHeight;
}

function addStickerPicker(buttonId, pickerId, onPick) {
  const button = $(buttonId), picker = $(pickerId); if (!button || !picker) return;
  button.addEventListener('click', () => picker.classList.toggle('hidden'));
  picker.innerHTML = STICKERS.map((sticker, index) => `<button type="button" class="sticker-choice sticker-motion-${index % 4}" data-sticker="${sticker}" aria-label="ملصق ${sticker}">${sticker}</button>`).join('');
  picker.querySelectorAll('[data-sticker]').forEach(btn => btn.addEventListener('click', async () => {
    picker.classList.add('hidden'); await onPick(btn.dataset.sticker);
  }));
}
addStickerPicker('roomStickerBtn', 'roomStickerPicker', async sticker => sendMessage('room', sticker, 'sticker').catch(() => {}));

// الأعضاء والخاص.
function loadPeople() {
  if (usersOff) usersOff(); if (statusOff) statusOff();
  usersOff = onValue(ref(db, 'users'), snap => { allUsers = snap.val() || {}; renderPeople($('peopleSearch').value); }, err => toast(friendlyError(err)));
  statusOff = onValue(ref(db, 'status'), snap => { allStatuses = snap.val() || {}; renderPeople($('peopleSearch').value); }, err => console.warn('Statuses:', err));
}
function renderPeople(search = '') {
  const list = $('peopleList'); if (!list || !currentUser) return;
  list.innerHTML = ''; const term = clean(search).toLowerCase();
  const people = Object.entries(allUsers).filter(([uid,u]) => uid !== currentUser.uid && (`${u.name || ''} ${u.email || ''}`).toLowerCase().includes(term));
  if (!people.length) { list.innerHTML = '<div class="empty-state">مش لاقيين أعضاء مطابقين للبحث.</div>'; return; }
  people.forEach(([uid,u]) => {
    const row = document.createElement('div'); row.className = 'person-row'; const online = !!allStatuses[uid]?.online;
    row.innerHTML = `<div><strong>${safeText(u.name || 'عضو')}</strong><small><i class="status-dot ${online ? 'is-online' : ''}"></i>${online ? 'متصل الآن' : 'غير متصل'}</small></div><button class="ghost" type="button">مراسلة</button>`;
    const button = row.querySelector('button'); button.addEventListener('click', () => startPrivate(uid, u, button)); list.append(row);
  });
}
$('peopleSearch').addEventListener('input', e => renderPeople(e.target.value));
async function startPrivate(uid, person, button) {
  if (!currentUser || uid === currentUser.uid) return;
  if (button) { button.disabled = true; button.textContent = 'جاري الفتح...'; }
  try {
    const pair = [currentUser.uid, uid].sort(), chatId = pair.join('_');
    const chatRef = ref(db, `privateChats/${chatId}`);
    // المفتاح ثابت للطرفين. سجل المحادثة يحوي عضوين فقط، والرسائل لها مسار مستقل.
    await set(chatRef, {memberA:pair[0],memberB:pair[1],members:{[pair[0]]:true,[pair[1]]:true},createdAt:Date.now()});
    await Promise.all(pair.map(memberUid => set(ref(db, `userChats/${memberUid}/${chatId}`), true)));
    activePrivateUid = uid; showView('private'); openPrivate(chatId, uid, person); toast('تم فتح المحادثة الخاصة.');
  } catch (err) { console.error('startPrivate:', err); toast('تعذر فتح الخاص: ' + friendlyError(err)); }
  finally { if (button) { button.disabled = false; button.textContent = 'مراسلة'; } }
}
function loadPrivateList() {
  if (privateListOff) privateListOff();
  privateListOff = onValue(ref(db, `userChats/${currentUser.uid}`), async snap => {
    const list = $('privateList'); if (!list) return;
    const ids = Object.keys(snap.val() || {}); list.innerHTML = '';
    if (!ids.length) { list.innerHTML = '<div class="empty-state">لسه مفيش محادثات خاصة. افتح قسم الأعضاء وابدأ محادثة.</div>'; return; }
    // قراءة سجلات المحادثات بالتوازي بدل طلب كل واحدة بالتتابع.
    const records = await Promise.all(ids.map(async id => {
      try { const chatSnap = await get(ref(db, `privateChats/${id}`)); return {id, chat:chatSnap.val()}; }
      catch (err) { console.warn('Private list item:', id, err); return {id, chat:null}; }
    }));
    if (!document.body.contains(list)) return;
    records.forEach(({id,chat}) => {
      if (!chat?.members?.[currentUser.uid]) return;
      const other = Object.keys(chat.members).find(x => x !== currentUser.uid), u = allUsers[other] || {};
      const row = document.createElement('button'); row.className = 'person-row';
      row.innerHTML = `<span><strong>${safeText(u.name || 'عضو')}</strong><small>محادثة خاصة</small></span><span>←</span>`;
      row.addEventListener('click', () => openPrivate(id, other, u)); list.append(row);
    });
    if (!list.children.length) list.innerHTML = '<div class="empty-state">مش قادرين نعرض المحادثات. راجع صلاحيات privateChats في قواعد Firebase.</div>';
  }, err => toast(friendlyError(err)));
}
function openPrivate(chatId, uid, person) {
  activePrivateUid = uid; activePrivateChatId = chatId;
  const panel = $('privateChat');
  panel.innerHTML = `<div class="chat-heading"><div><h3>${safeText(person.name || person.email || 'محادثة خاصة')}</h3><small>محادثة بينك وبين العضو فقط</small></div></div><div id="privateMessages" class="messages"></div><form id="privateMessageForm" class="composer"><button id="privateStickerBtn" class="sticker-toggle" type="button" aria-label="الملصقات">☺</button><input id="privateMessageInput" maxlength="1500" placeholder="اكتب رسالة خاصة..." required autocomplete="off"><button class="primary" type="submit">إرسال</button><div id="privateStickerPicker" class="sticker-picker hidden"></div></form>`;
  if (privateMessagesOff) privateMessagesOff();
  const q = query(ref(db, `privateMessages/${chatId}`), orderByChild('createdAt'), limitToLast(100));
  privateMessagesOff = onValue(q, snap => renderMessages($('privateMessages'), snap.val() || {}, 'private', chatId), err => toast('تعذر تحميل الخاص: ' + friendlyError(err)));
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
  addStickerPicker('privateStickerBtn', 'privateStickerPicker', async sticker => sendMessage('private', sticker, 'sticker').catch(() => {}));
}

// واجهة الصوت الجماعي: مقاعد المتحدثين وإظهار المتكلم النشط مثل تطبيقات المحادثة الصوتية.
$('voiceRoomBtn').addEventListener('click', async () => {
  if (voiceRoomId) await leaveVoiceRoom(); else await joinVoiceRoom(activeRoomId);
});
$('voiceMuteBtn').addEventListener('click', toggleMicMute);
function renderVoiceParticipants() {
  const wrap = $('voiceParticipants'); if (!wrap) return;
  const entries = Object.entries(voiceRoomMembers || {}).slice(0, 6);
  if (!entries.length) { wrap.innerHTML = '<div class="voice-empty">لا يوجد أعضاء على المايك حاليًا.</div>'; return; }
  wrap.innerHTML = entries.map(([uid, member]) => {
    const isMe = uid === currentUser?.uid, speaking = !!member.speaking && !member.muted;
    const label = isMe ? `${member.name || 'أنت'} (أنت)` : (member.name || 'عضو');
    return `<div class="voice-tile ${speaking ? 'speaking' : ''} ${isMe ? 'is-me' : ''}"><span class="voice-avatar">${safeText((member.name || 'ع').trim().slice(0,1))}</span><strong>${safeText(label)}</strong><small>${member.muted ? 'الميكروفون مغلق' : (speaking ? 'يتحدث الآن' : 'على المايك')}</small></div>`;
  }).join('');
}
async function joinVoiceRoom(roomId) {
  const button = $('voiceRoomBtn');
  if (!currentUser || !roomId) return toast('ادخل غرفة أولاً.');
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) return toast('الميكروفون يحتاج فتح الموقع عبر HTTPS والسماح بالوصول إليه.');
  if (!window.RTCPeerConnection) return toast('المتصفح لا يدعم الاتصال الصوتي المباشر.');
  if (button) { button.disabled = true; button.textContent = '⏳ اطلب إذن الميكروفون...'; }
  try {
    // لا ننتظر جلب الملف الشخصي من Firebase؛ الاسم مخزن محليًا بعد تسجيل الدخول.
    voiceStream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
    voiceMuted = false;
    const me = currentUser.uid, myRef = ref(db, `voiceRooms/${roomId}/${me}`);
    // تأكيد وجود حضور الغرفة قبل التسجيل في الصوت، لأن قواعد الصوت تشترطه.
    if (activeRoomPresenceRef) { await onDisconnect(activeRoomPresenceRef).remove(); await set(activeRoomPresenceRef, {name:currentProfile.name || currentUser.displayName || 'عضو',joinedAt:Date.now()}); }
    await onDisconnect(myRef).remove();
    await set(myRef, {name:currentProfile.name || currentUser.displayName || 'عضو',joinedAt:Date.now(),muted:false,speaking:false});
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
  const oldRoom = voiceRoomId; voiceRoomId = null; voiceRoomMembers = {}; voiceMuted = false; lastLocalSpeaking = false;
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
async function loadProfile() {
  const snap = await get(ref(db, `users/${currentUser.uid}`)); const u = snap.val() || currentProfile;
  currentProfile = {...currentProfile,...u};
  $('profileName').value = u.name || currentUser.displayName || ''; $('profileBio').value = u.bio || ''; $('profileColor').value = u.nameColor || '#d6ad55'; updateHeaderAndProgress();
}
$('profileForm').addEventListener('submit', async e => {
  e.preventDefault(); const name = clean($('profileName').value), bio = clean($('profileBio').value), nameColor = $('profileColor').value;
  if (!name) return toast('اكتب اسم العرض.');
  try {
    await update(ref(db, `users/${currentUser.uid}`), {name,bio,nameColor}); await updateProfile(currentUser, {displayName:name});
    currentProfile = {...currentProfile,name,bio,nameColor}; updateHeaderAndProgress(); toast('تم حفظ بيانات حسابك.');
  } catch (err) { toast(friendlyError(err)); }
});
