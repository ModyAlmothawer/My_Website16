import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, onAuthStateChanged, signOut, updateProfile, deleteUser, setPersistence, browserLocalPersistence } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getDatabase, ref, set, get, push, onValue, query, orderByChild, limitToLast, limitToFirst, startAt, startAfter, endAt, endBefore, update, remove, onDisconnect, serverTimestamp, runTransaction } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js';
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL, deleteObject } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js';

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
const storage = getStorage(firebaseApp);
const $ = id => document.getElementById(id);

let currentUser = null;
let currentProfile = {};
let registrationInProgress = false;
let privateOriginView = 'private';
let activeRoomId = null, activePrivateUid = null, activePrivateChatId = null;
let cachedRooms = {}, allUsers = {}, allStatuses = {};
let roomsOff = null, usersOff = null, statusOff = null, privateListOff = null, incomingFriendRequestsOff = null, roomUnreadOffs = [];
let roomMessagesOff = null, roomReactionsOff = null, roomPresenceOff = null, roomSettingsOff = null, activeRoomPresenceRef = null;
let privateMessagesOff = null, privateReactionsOff = null, privateMessagesReady = false, voiceMembersOff = null, roomAdminsOff = null, privateUnreadOffs = [];
let currentSearchResults = {}, searchTimer = null, pendingReply = null, currentRoomAdmins = {}, isAdmin = false, friendRequestsOff = null, outboxSyncing = false;
let adminRoomCursor = null, adminRoomHasMore = false, adminRoomRows = {};
let userBanOff = null;
const MIC_SEATS = [{id:1,label:'مايك البداية',level:1,feature:'دخول صوتي'},{id:2,label:'مايك التفاعل',level:3,feature:'فلترة ضوضاء'},{id:3,label:'مايك المحاور',level:5,feature:'مؤشر كلام متقدم'},{id:4,label:'مايك النجم',level:10,feature:'إطار متحدث مضيء'},{id:5,label:'مايك VIP',level:15,feature:'شارة VIP وأولوية عرض'},{id:6,label:'مايك الأسطورة',level:20,feature:'مقعد الأسطورة المتوج'}];
let presenceOff = null, globalSettingsOff = null;
let voiceStream = null, voicePeers = {}, voiceListeners = [], voicePeerOffs = {}, voiceRoomId = null;
let voiceRoomMembers = {}, roomPresenceMembers = {}, voiceMuted = false, voiceAudioContext = null, voiceAnalyser = null, voiceMeterFrame = 0;
let lastLocalSpeaking = false;
let roomReady = false, remoteAudioMuted = false, installPromptEvent = null, buttonSoundsEnabled = true;
let directoryCache = {}, hiddenMessageMap = {}, directoryCursor = null, directoryMore = true, directoryTerm = '';
let adminAccountCursor = null, adminAccountHasMore = false, adminAccountSearchTimer = null;
let roomMusicObjectUrl = null, roomMusicOff = null, selectedRoomMusicFile = null;
let welcomeDialogShown = false, challengeState = null, challengeTimer = null;
const XP_PER_MESSAGE = 1;
const REACTION_EMOJIS = ['👍','❤️','😂','🔥','😍','👏','🎉','😮','😢','🤔','💯','🙏'];
const MESSAGES_PER_LEVEL = 50;
const COINS_EVERY_MESSAGES = 10;
const STICKER_CAPTIONS = ['أنا مالي بس؟','تم القبض على الضحكة','الحقوني يا جماعة','أنا كنت ساكت والله','محتاج إجازة من الحياة','مين جابني هنا؟','ضحك للصبح','كفاية فضايح','أنا المدير هنا','خلاص اتقفشت'];
const STICKER_FACES = ['😂','🤣','😎','🤡','🐸','🐼','🐵','🐱','🦆','🐔','👻','💀','🥴','😱','🤯','🫠','🤦','🙈','🦖','👑'];
const STICKERS = STICKER_FACES.flatMap((emoji, faceIndex) => STICKER_CAPTIONS.map((caption, captionIndex) => ({id:faceIndex*10+captionIndex,emoji,caption,motion:(faceIndex+captionIndex)%4})));
const THEMES = [{id:'midnight',name:'منتصف الليل',colors:['#0d1018','#151a26','#d6ad55']},{id:'royal',name:'ملكي بنفسجي',colors:['#100c20','#21163c','#b68aff']},{id:'ocean',name:'المحيط',colors:['#071a27','#0d2b3d','#4bd9e8']},{id:'emerald',name:'زمردي',colors:['#071b17','#102d25','#4de0a7']},{id:'rose',name:'وردي ملكي',colors:['#25101c','#3a1c30','#ff8fbe']},{id:'sunset',name:'غروب',colors:['#24120e','#432317','#ffad69']},{id:'ice',name:'جليدي',colors:['#101a26','#1d2c40','#a6d9ff']},{id:'crimson',name:'قرمزي',colors:['#1e0a12','#351321','#ff6f87']},{id:'gold',name:'ذهبي',colors:['#191407','#30250b','#f2ca65']},{id:'cyber',name:'سايبر',colors:['#080d19','#111a32','#67f6f0']},{id:'light',name:'أبيض ملكي',colors:['#f5f7fb','#ffffff','#6952c8']},{id:'aurora',name:'الشفق القطبي',colors:['#081b25','#123a42','#72f0cb']},{id:'ruby',name:'ياقوت ملكي',colors:['#240813','#481525','#ff5979']},{id:'lavender',name:'لافندر فاخر',colors:['#171126','#30204a','#c7a6ff']},{id:'graphite',name:'جرافيت داكن',colors:['#101317','#202831','#aab8c7']},{id:'desert',name:'رمال الصحراء',colors:['#21170e','#46301b','#e7b66c']}];
const AVATAR_SEEDS = ['Akira','Yuki','ShadowNinja','Mika','Kaito','Sakura','Rin','Hiro','Aiko','Ren','Kira','Haruto','Rei','Hana','Zero','Kenji','Nami','Toshi','Ryu','Mei','Astra','Kuro','Hikari','Raiden','Ayame','Sora','Kaori','Akuma','Yoru','Mizuki','Leon','Nova','Raven','Shiro','Ember','Luna','Takeshi','Amaya','Zen','Kohana','Orion','Neko','Frost','Akari','Ryuu','Violet','Hayate','Mira','Onyx','Tsuki'];
const HORROR_AVATAR = './assets/premium-avatar-1000.webp';
const ROYAL_AVATAR = './assets/premium-avatar-1500.webp';


function normalizeNameKey(value) { return String(value || '').trim().toLowerCase().replace(/\s+/g,'').slice(0,40); }
async function reserveUniqueName(nameKey, uid) {
  if (!nameKey) throw new Error('اكتب اسم مستخدم صالحًا.');
  const tx = await runTransaction(ref(db, `nameIndex/${nameKey}`), current => {
    if (current == null || current === uid) return uid;
    return undefined;
  });
  if (!tx.committed || tx.snapshot.val() !== uid) throw new Error('اسم المستخدم مستخدم بالفعل. اختار اسمًا مختلفًا.');
  return true;
}
async function releaseReservedName(nameKey, uid) {
  if (!nameKey) return;
  await runTransaction(ref(db, `nameIndex/${nameKey}`), current => current === uid ? null : current);
}
async function assertUniqueDisplayName(nameKey, uid=null, displayName='') {
  if(!nameKey)throw new Error('اكتب اسم مستخدم صالحًا.');
  const checks=[get(query(ref(db,'publicProfiles'),orderByChild('nameKey'),startAt(nameKey),endAt(nameKey),limitToFirst(100)))];
  if(displayName)checks.push(get(query(ref(db,'publicProfiles'),orderByChild('name'),startAt(clean(displayName)),endAt(clean(displayName)),limitToFirst(100))));
  const snapshots=await Promise.all(checks);const profiles=Object.assign({},...snapshots.map(snap=>snap.val()||{}));
  const collision=Object.entries(profiles).find(([existingUid,profile])=>existingUid!==uid&&normalizeNameKey(profile.name||'')===nameKey);
  if(collision)throw new Error('الاسم ده مسجل بالفعل لحساب آخر. اختار اسمًا مختلفًا.');
}
function makePublicProfile(profile) { return {uid:profile.uid || currentUser?.uid,name:profile.name || 'عضو',nameKey:profile.nameKey || normalizeNameKey(profile.name),avatar:profile.avatar || '',nameColor:profile.nameColor || '#d6ad55',nameEffect:profile.nameEffect || 'plain',nameDecoration:profile.nameDecoration||'none',title:profile.title || '',level:Number(profile.level||1),coins:Number(profile.coins||0),age:Number(profile.age||0),gender:profile.gender||'غير محدد',personality:profile.personality||'غير محددة',userCode:profile.userCode||`W-${String(profile.uid||currentUser?.uid||'').slice(-6).toUpperCase()}`,bio:profile.bio||'',createdAt:profile.createdAt || Date.now()}; }
function localCacheGet(key, fallback = null) { try { const raw = localStorage.getItem(`wesam_cache_${key}`); return raw ? JSON.parse(raw) : fallback; } catch (_) { return fallback; } }
function localCacheSet(key, value) { try { localStorage.setItem(`wesam_cache_${key}`, JSON.stringify(value)); } catch (_) { toast('مساحة التخزين المحلية ممتلئة؛ امسح بعض بيانات المتصفح.'); } }
function applyTheme(themeId) { const t = THEMES.find(x => x.id === themeId) || THEMES[0]; document.documentElement.dataset.theme = t.id; localStorage.setItem('wesam_theme', t.id); }
function avatarUrl(seed) { const i=Math.max(1,AVATAR_SEEDS.indexOf(seed)+1),file=String(i).padStart(2,'0'); return `./assets/avatars/avatar-${file}.webp`; }
const AVATAR_PRICES = [0,0,0,0,30,45,60,75,90,110,130,150,175,200,225,250,280,310,350,400,420,440,460,480,500,520,540,560,580,600,620,640,660,680,700,720,740,760,780,800,820,840,860,880,900,920,940,960,980,1000];
const NAME_DECORATIONS = [{id:'stars',label:'✦',name:'نجوم ذهبية',cost:40},{id:'royal',label:'♛',name:'زخرفة ملكية',cost:80},{id:'lightning',label:'⚡',name:'برق',cost:120},{id:'wings',label:'❖',name:'أجنحة',cost:180},{id:'diamond',label:'◆',name:'ماسة ملكية',cost:220},{id:'flame',label:'♨',name:'لهيب',cost:240},{id:'moon',label:'☾',name:'هلال فضي',cost:260},{id:'phoenix',label:'♜',name:'العنقاء',cost:280},{id:'crown',label:'♕',name:'تاج إمبراطوري',cost:300},{id:'orbit',label:'◎',name:'مدار كوني',cost:320},{id:'ice',label:'❄',name:'جليد',cost:340},{id:'rune',label:'✧',name:'رون سحري',cost:360},{id:'shield',label:'⛨',name:'درع',cost:380},{id:'rose',label:'❀',name:'وردة ملكية',cost:400}];
function hasFreeStoreAccess(){return !!currentProfile.freeStoreAccess;}
function dayKey(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function presenceLabel(uid,status={},inRoom=false){if(uid===currentUser?.uid||(inRoom&&!!roomPresenceMembers[uid])||status.online===true)return 'متصل الآن';const stamp=Number(status.lastChanged||status.lastSeen||0),age=stamp?Math.max(0,Date.now()-stamp):Infinity;if(!stamp||age>30*24*60*60*1000)return 'غير متصل';const mins=Math.max(1,Math.floor(age/60000));return mins<60?`كان متصل منذ ${mins} د`:`كان متصل منذ ${Math.floor(mins/60)} س`; }

const toast = message => {
  const el = $('toast'); if (!el) return;
  el.textContent = message; el.classList.add('show');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('show'), 3200);
};
const clean = value => String(value ?? '').trim();
const safeText = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const timeText = value => value ? new Date(value).toLocaleTimeString('ar', {hour:'2-digit', minute:'2-digit'}) : 'الآن';
const friendlyError = error => ({
  'auth/email-already-in-use':'البريد الإلكتروني مستخدم بالفعل.', 'auth/invalid-email':'البريد الإلكتروني غير صحيح.', 'auth/missing-password':'اكتب كلمة المرور.', 'auth/email-already-in-use':'البريد الإلكتروني مستخدم بالفعل.',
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
  let createdCredential = null, reservedKey = '';
  try {
    const nameKey = normalizeNameKey(name);
    if (!name || name.length > 24) throw new Error('اسم العرض لازم يكون من 1 إلى 24 حرفًا.');
    registrationInProgress = true;
    createdCredential = await createUserWithEmailAndPassword(auth, clean($('registerEmail').value).toLowerCase(), $('registerPassword').value);
    // blockedNames requires an authenticated user in the deployed RTDB rules.
    // The old order queried it before account creation, which always caused PERMISSION_DENIED.
    const blocked = await get(ref(db, `blockedNames/${nameKey}`));
    if (blocked.exists()) throw new Error('الاسم ده محظور، اختار اسمًا آخر.');
    await assertUniqueDisplayName(nameKey,null,name);
    await reserveUniqueName(nameKey, createdCredential.user.uid); reservedKey = nameKey;
    await updateProfile(createdCredential.user, {displayName:name});
    const profile = {uid:createdCredential.user.uid, name, nameKey, userCode:`W-${createdCredential.user.uid.slice(-6).toUpperCase()}`, age:0, gender:'غير محدد', personality:'غير محددة', bio:'', nameColor:'#d6ad55', createdAt:Date.now(), lastSeen:Date.now(), xp:0, level:1, messagesSent:0,coins:0};
    await set(ref(db, `users/${createdCredential.user.uid}`), profile); await set(ref(db, `publicProfiles/${createdCredential.user.uid}`), makePublicProfile(profile)); currentProfile=profile;localCacheSet(`profile_${createdCredential.user.uid}`,profile);updateHeaderAndProgress();maybeShowWelcome();flushOfflineOutbox();
    toast('أهلاً بيك في WESAM CHAT');
  } catch (err) {
    if (createdCredential?.user) {
      const fallbackKey=normalizeNameKey((createdCredential.user.email||'عضو').split('@')[0]);
      if (fallbackKey && fallbackKey!==reservedKey) await releaseReservedName(fallbackKey,createdCredential.user.uid).catch(()=>{});
      if (reservedKey) await releaseReservedName(reservedKey, createdCredential.user.uid).catch(()=>{});
      await remove(ref(db, `users/${createdCredential.user.uid}`)).catch(()=>{});
      await remove(ref(db, `publicProfiles/${createdCredential.user.uid}`)).catch(()=>{});
      await deleteUser(createdCredential.user).catch(()=>{});
    }
    toast(friendlyError(err));
  }
  finally { registrationInProgress=false; submit.disabled = false; }
});
$('forgotPassword').addEventListener('click', async () => {
  const emailInput = $('loginEmail');
  const email = clean(emailInput?.value).toLowerCase();
  if (!email) { emailInput?.focus(); return toast('اكتب البريد الإلكتروني المسجل في الحساب الأول.'); }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { emailInput?.focus(); return toast('صيغة البريد الإلكتروني غير صحيحة.'); }
  const button = $('forgotPassword');
  button.disabled = true; button.textContent = 'جاري إرسال الرابط...';
  try {
    auth.languageCode = 'ar';
    await sendPasswordResetEmail(auth, email);
    toast('تم طلب إرسال رابط الاستعادة. راجع الوارد والرسائل غير المرغوب فيها بعد دقائق.');
  } catch (err) {
    console.error('WESAM password reset failed:', err?.code, err);
    const code = err?.code || '';
    if (code === 'auth/unauthorized-continue-uri' || code === 'auth/invalid-continue-uri') {
      toast('رابط الاستعادة مرفوض: أضف نطاق موقع الشات إلى Firebase Authentication > Settings > Authorized domains.');
    } else if (code === 'auth/operation-not-allowed') {
      toast('فعّل Email/Password من Firebase Authentication > Sign-in method.');
    } else if (code === 'auth/user-not-found' || code === 'auth/invalid-credential') {
      toast('لو البريد مرتبط بحساب هيوصلك الرابط؛ تأكد من كتابة نفس بريد التسجيل.');
    } else {
      toast('تعذر إرسال رابط الاستعادة: ' + friendlyError(err));
    }
  } finally {
    button.disabled = false; button.textContent = 'نسيت كلمة المرور؟';
  }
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
const installBtn=$('installAppBtn');
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPromptEvent=event;if(installBtn)installBtn.classList.remove('hidden');});
if(installBtn)installBtn.addEventListener('click',async()=>{if(installPromptEvent){installPromptEvent.prompt();await installPromptEvent.userChoice;installPromptEvent=null;installBtn.classList.add('hidden');}else toast('من قائمة المتصفح اختر إضافة إلى الشاشة الرئيسية أو تثبيت التطبيق.');});
window.addEventListener('appinstalled',()=>{if(installBtn)installBtn.classList.add('hidden');toast('تم تثبيت WESAM CHAT على جهازك.');});
function playUiSound(){if(!buttonSoundsEnabled)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;const ctx=new AC(),osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.value=660;gain.gain.setValueAtTime(.035,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.055);osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.06);osc.onended=()=>ctx.close();}catch(_){}}
document.addEventListener('click',event=>{if(event.target.closest('button'))playUiSound();},{capture:true});
const soundToggle=$('buttonSoundBtn');if(soundToggle)soundToggle.addEventListener('click',()=>{buttonSoundsEnabled=!buttonSoundsEnabled;soundToggle.textContent=buttonSoundsEnabled?'🔊 أصوات الأزرار':'🔇 كتم الأزرار';toast(buttonSoundsEnabled?'تم تشغيل أصوات الأزرار.':'تم كتم أصوات الأزرار.');});

function visiblePageName(){const page=[...document.querySelectorAll('.page-view')].find(v=>!v.classList.contains('hidden'));return page?.id?.replace(/View$/,'')||'rooms';}
function showView(name) {
  pendingReply=null;
  if (name !== 'private') closePrivateChat();
  if (name !== 'people' && friendRequestsOff) {friendRequestsOff();friendRequestsOff=null;}
  if (activeRoomId) { if (voiceRoomId) leaveVoiceRoom(); cleanupRoomListeners(); activeRoomId = null; }
  leaveRoomScreen(true);
  document.querySelectorAll('.page-view').forEach(v => v.classList.add('hidden'));
  const target = $(name + 'View'); if (!target) return;
  target.classList.remove('hidden');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === name));
  if (name === 'people') { loadFriendRequests(); searchPublicProfiles($('peopleSearch').value || ''); }
  if (name === 'private') { $('appView').classList.remove('in-private'); $('privateView').classList.remove('private-chat-open'); loadPrivateList(); }
  if (name === 'profile') loadProfile();
  if (name === 'store') renderStore();
  if (name === 'tasks') renderTasks();
  if (name === 'developer') loadDeveloperPanel();
}
document.querySelectorAll('.nav-btn').forEach(b => b.addEventListener('click', () => showView(b.dataset.view)));
$('notificationBellBtn')?.addEventListener('click',enableAppNotifications);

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
  currentUser = user; isAdmin=false; $('developerNav')?.classList.add('hidden');
  if (!user) {
    const savedHint=(()=>{try{return JSON.parse(localStorage.getItem('wesam_session_hint')||'null')}catch(_){return null}})();
    if (savedHint?.uid && !navigator.onLine) { currentUser={uid:savedHint.uid,displayName:savedHint.name||'عضو',offlineOnly:true};currentProfile=localCacheGet(`profile_${savedHint.uid}`,{uid:savedHint.uid,name:savedHint.name||'عضو',level:1,messagesSent:0,coins:0});$('bootScreen').classList.add('hidden'); $('authView').classList.add('hidden'); $('appView').classList.remove('hidden');cachedRooms=localCacheGet('rooms',{});renderRoomList();applyTheme(currentProfile.theme||localStorage.getItem('wesam_theme')||'midnight');toast('وضع عدم الاتصال: ستظهر البيانات المحفوظة على هذا الجهاز.'); return; }
    localStorage.removeItem('wesam_session_hint'); stopListeners(); $('bootScreen').classList.add('hidden'); $('appView').classList.add('hidden'); $('authView').classList.remove('hidden');
    return;
  }
  localStorage.setItem('wesam_session_hint', JSON.stringify({uid:user.uid,name:user.displayName || (user.email || 'عضو').split('@')[0]}));
  if(userBanOff){userBanOff();userBanOff=null;} userBanOff=onValue(ref(db,`userBans/${user.uid}`),snap=>{const ban=snap.val();if(ban&&ban.active!==false){toast('تم إيقاف هذا الحساب من إدارة الموقع.');localStorage.removeItem('wesam_session_hint');signOut(auth).catch(()=>{});}},err=>console.warn('User ban listener:',err));
  $('authView').classList.add('hidden'); $('appView').classList.remove('hidden'); $('bootScreen').classList.add('hidden');
  currentProfile = {...{uid:user.uid, name:user.displayName || (user.email || 'عضو').split('@')[0], userCode:`W-${user.uid.slice(-6).toUpperCase()}`, bio:'', nameColor:'#d6ad55', xp:0, level:1, messagesSent:0, coins:0}, ...(localCacheGet(`profile_${user.uid}`,{})||{})};
  applyTheme(currentProfile.theme || localStorage.getItem('wesam_theme') || 'midnight');
  updateHeaderAndProgress(); showView('rooms'); loadRooms(); startPresence(); watchIncomingFriendRequests(); if(globalSettingsOff)globalSettingsOff(); globalSettingsOff=onValue(ref(db,'adminSettings/global'),snap=>{const cfg=snap.val()||{};if(Array.isArray(cfg.micLevels))cfg.micLevels.forEach((v,i)=>{if(MIC_SEATS[i])MIC_SEATS[i].level=Math.max(1,Math.min(100,Number(v)||1));});if(cfg.micEnabled===false&&voiceRoomId)leaveVoiceRoom();if(cfg.musicEnabled===false){const player=$('roomMusicAudio');if(player)player.pause();}const mic=$('voiceRoomBtn'),music=$('roomMusicPickBtn');if(mic)mic.disabled=cfg.micEnabled===false;if(music)music.disabled=cfg.musicEnabled===false;},err=>console.warn('Global service settings:',err));
  try {
    const [snap, banSnap] = await Promise.all([get(ref(db, `users/${user.uid}`)), get(ref(db, `userBans/${user.uid}`))]);
    if (banSnap.exists() && banSnap.val()?.active !== false) { toast('تم إيقاف هذا الحساب من إدارة الموقع.'); localStorage.removeItem('wesam_session_hint'); await signOut(auth); return; }
    const [adminSnap,adminAccessSnap]=await Promise.all([get(ref(db,`admins/${user.uid}`)),get(ref(db,`adminAccess/${user.uid}`))]); isAdmin=adminSnap.val()===true||adminAccessSnap.val()===true; if(isAdmin)$('developerNav').classList.remove('hidden');
    if (!snap.exists()) {
      if(registrationInProgress)return;
      const initialKey=normalizeNameKey(currentProfile.name); await reserveUniqueName(initialKey,user.uid);
      currentProfile.nameKey=initialKey;
      await set(ref(db, `users/${user.uid}`), {...currentProfile, createdAt:Date.now(), lastSeen:Date.now(), nameKey:initialKey});
      await set(ref(db, `publicProfiles/${user.uid}`), makePublicProfile(currentProfile));
    } else {
      currentProfile = {...currentProfile, ...(snap.val() || {}), promo123556678Used: snap.val()?.promo123556678Used === true};
      const currentNameKey=currentProfile.nameKey||normalizeNameKey(currentProfile.name);
      try { await reserveUniqueName(currentNameKey,user.uid); } catch(nameErr) { console.warn('Legacy duplicate username:',nameErr); }
      await update(ref(db, `users/${user.uid}`), {lastSeen:Date.now()}).catch(err => console.warn('lastSeen:', err));
      await set(ref(db, `publicProfiles/${user.uid}`), makePublicProfile(currentProfile)).catch(err => console.warn('Public profile:',err));
    }
    localCacheSet(`profile_${user.uid}`,currentProfile); maybeShowWelcome(); if(!currentProfile.userCode)currentProfile.userCode=`W-${user.uid.slice(-6).toUpperCase()}`; localCacheSet(`profile_${user.uid}`,currentProfile); update(ref(db,`users/${user.uid}`),{userCode:currentProfile.userCode}).catch(()=>{}); updateHeaderAndProgress(); flushOfflineOutbox(); applyTheme(currentProfile.theme || localStorage.getItem('wesam_theme') || 'midnight');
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
  [roomsOff, usersOff, statusOff, privateListOff, incomingFriendRequestsOff, roomMessagesOff, roomReactionsOff, roomPresenceOff,
   privateMessagesOff, privateReactionsOff, presenceOff, friendRequestsOff, voiceMembersOff, roomAdminsOff, roomSettingsOff, userBanOff].forEach(fn => { if (typeof fn === 'function') { try { fn(); } catch (_) {} } });
  privateUnreadOffs.forEach(off=>{try{off();}catch(_){}});privateUnreadOffs=[];roomUnreadOffs.forEach(off=>{try{off();}catch(_){}});roomUnreadOffs=[];
  if(globalSettingsOff){globalSettingsOff();globalSettingsOff=null;}
  roomsOff = usersOff = statusOff = privateListOff = incomingFriendRequestsOff = roomMessagesOff = roomReactionsOff = roomPresenceOff = privateMessagesOff = privateReactionsOff = presenceOff = friendRequestsOff = voiceMembersOff = roomAdminsOff = roomSettingsOff = userBanOff = null;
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
  roomUnreadOffs.forEach(off=>{try{off();}catch(_){}});roomUnreadOffs=[];
  list.innerHTML = '';
  const hidden = localCacheGet(`hidden_rooms_${currentUser?.uid}`,{});
  const entries = Object.entries(cachedRooms).filter(([id,room])=>!hidden[id] && (isAdmin || room.disabled !== true)).sort((a,b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));
  if (!entries.length) { list.innerHTML = '<div class="empty-state">مفيش غرف ظاهرة عندك حاليًا. أنشئ غرفة أو أظهر غرفة أخفيتها من قائمتك.</div>'; return; }
  entries.forEach(([id, room]) => {
    const card = document.createElement('article'); card.className = 'room-card';
    const owner=room.createdBy===currentUser?.uid;
    card.innerHTML = `<div><h3>${safeText(room.name || 'غرفة عامة')} <b class="room-unread-badge hidden">0</b></h3><p>${safeText(room.description || 'غرفة دردشة عامة')}</p><small class="room-online">${owner ? '👑 مالك الغرفة' : 'غرفة عامة'} • مستقلة برسائلها وأعضائها</small></div><div class="room-card-actions"><button class="primary" type="button" data-enter>دخول الغرفة ←</button><button class="ghost" type="button" data-hide>إخفاء من قائمتي</button>${owner?'<button class="danger-btn" type="button" data-delete>حذف الغرفة نهائيًا</button>':''}</div>`;
    card.querySelector('[data-enter]').addEventListener('click', () => openRoom(id, room));
    card.querySelector('[data-hide]').addEventListener('click',()=>{const next=localCacheGet(`hidden_rooms_${currentUser.uid}`,{});next[id]=true;localCacheSet(`hidden_rooms_${currentUser.uid}`,next);renderRoomList();toast('اتشالت الغرفة من قائمتك فقط.');});
    card.querySelector('[data-delete]')?.addEventListener('click',()=>deleteOwnedRoom(id,room));
    list.append(card);
    const uid=currentUser?.uid;const joined=uid?Number(localStorage.getItem(`wesam_join_${id}_${uid}`)||0):0;if(uid&&joined&&navigator.onLine&&!currentUser.offlineOnly){let first=true;const q=query(ref(db,`roomMessages/${id}`),orderByChild('createdAt'),limitToLast(100));const off=onValue(q,snap=>{const data=snap.val()||{};const readAt=Number(localStorage.getItem(`wesam_room_read_${uid}_${id}`)||joined);const incoming=Object.values(data).filter(m=>m.uid!==currentUser.uid&&Number(m.createdAt||0)>readAt);const badge=card.querySelector('.room-unread-badge');if(badge){badge.textContent=String(incoming.length);badge.classList.toggle('hidden',incoming.length===0);}const newest=Object.values(data).sort((a,b)=>Number(b.createdAt||0)-Number(a.createdAt||0))[0];const mark=`wesam_room_notice_${uid}_${id}`;if(!first&&newest&&newest.uid!==currentUser.uid&&String(newest.clientId||newest.createdAt)!==localStorage.getItem(mark)){localStorage.setItem(mark,String(newest.clientId||newest.createdAt));notifyUser('رسالة جديدة في الغرفة',`${room.name||'غرفة'} • ${newest.name||'عضو'}`,'room-'+id);}first=false;},err=>console.warn('Room unread:',err));roomUnreadOffs.push(off);}
  });
}
async function deleteOwnedRoom(roomId,room){
  if(room?.createdBy!==currentUser?.uid)return toast('حذف الغرفة نهائيًا متاح لمالكها فقط.');
  if(!confirm('حذف الغرفة نهائيًا؟ سيتم حذف رسائلها والمايكات وبياناتها المشتركة بعد نشر قواعد V4.8.'))return;
  try{
    const roots=['roomMessages','roomReactions','roomPresence','roomMemberships','roomAdmins','voiceRooms','voiceSignals'];
    const results=await Promise.allSettled(roots.map(root=>remove(ref(db,`${root}/${roomId}`))));
    const failed=results.filter(x=>x.status==='rejected');
    if(failed.length)throw failed[0].reason;
    await remove(ref(db,`rooms/${roomId}`));
    delete cachedRooms[roomId];delete adminRoomRows[roomId];localCacheSet('rooms',cachedRooms);renderRoomList();toast('تم حذف الغرفة وبياناتها من قاعدة البيانات.');
  }catch(err){toast('فشل حذف الغرفة بالكامل: '+friendlyError(err)+' — راجع قواعد Firebase V4.8.');}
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
  if (room?.disabled === true && !isAdmin) return toast('الغرفة موقوفة من إدارة الموقع.');
  roomReady=false; currentRoomAdmins={}; window.__roomReactions={}; const musicInput=$('roomMusicFile');if(musicInput)musicInput.value=''; const roomSend=$('roomMessageForm')?.querySelector('[type=submit]'); if(roomSend)roomSend.disabled=true;
  if (voiceRoomId) await leaveVoiceRoom(); cleanupRoomListeners(); activeRoomId = id; $('roomMessages').dataset.rawMessages='{}'; $('roomMessages').scrollTop=0; voiceRoomMembers={}; roomPresenceMembers={}; pendingReply = null;
  $('appView').classList.add('in-room'); $('roomsView').classList.add('in-room'); $('roomChat').classList.remove('hidden');
  $('activeRoomName').textContent = room.name || 'غرفة عامة';
  $('activeRoomMeta').textContent = room.createdBy === currentUser?.uid ? '👑 مالك الغرفة' : 'غرفة عامة';
  let ownerBtn=$('roomManageBtn');if(!ownerBtn){ownerBtn=document.createElement('button');ownerBtn.id='roomManageBtn';ownerBtn.className='ghost';ownerBtn.type='button';ownerBtn.textContent='إدارة الغرفة';$('roomChat').querySelector('.room-chat-actions').append(ownerBtn);}ownerBtn.classList.toggle('hidden',room.createdBy!==currentUser.uid);ownerBtn.onclick=async()=>{const uid=prompt('اكتب UID العضو الذي تريد تعيينه أدمن للغرفة:');if(!uid)return;try{await set(ref(db,`roomAdmins/${id}/${uid.trim()}`),true);toast('تم تعيين أدمن الغرفة.');}catch(err){toast(friendlyError(err));}};
  $('voicePanel').classList.remove('hidden'); const savedLocalPlayer=$('roomMusicAudio'); if(savedLocalPlayer&&roomMusicObjectUrl){savedLocalPlayer.src=roomMusicObjectUrl;savedLocalPlayer.classList.remove('hidden');savedLocalPlayer.play().catch(()=>toast('الأغنية محفوظة؛ اضغط تشغيل من المشغل لاستكمالها.'));} $('voiceParticipants').innerHTML = '<div class="voice-empty">لا يوجد أعضاء على المايك حاليًا.</div>';
  $('voiceRoomBtn').disabled = false; $('voiceRoomBtn').textContent = '🎙️ تشغيل المايك'; $('voiceMuteBtn').classList.add('hidden');
  const cacheKey = `room_${id}`, cached = localCacheGet(cacheKey, {}), localJoin = Number(localStorage.getItem(`wesam_join_${id}_${currentUser.uid}`) || 0);localStorage.setItem(`wesam_room_read_${currentUser.uid}_${id}`,String(Date.now()));
  const hiddenKey=`hidden_${currentUser.uid}_room_${id}`; if(localJoin&&navigator.onLine&&!currentUser.offlineOnly)subscribeRoomMessages(id); if(navigator.onLine&&!currentUser.offlineOnly)get(ref(db,`messageHides/${currentUser.uid}/room/${id}`)).then(h=>{localCacheSet(hiddenKey,h.val()||{});const raw=$('roomMessages').dataset.rawMessages;if(raw)renderMessages($('roomMessages'),JSON.parse(raw),'room',id);}).catch(()=>{});
  const visibleCache = Object.fromEntries(Object.entries(cached).filter(([,m]) => localJoin && Number(m.createdAt||0) >= localJoin));
  if (Object.keys(visibleCache).length) renderMessages($('roomMessages'),visibleCache,'room',id);
  else $('roomMessages').innerHTML = '<div class="empty-state">لا توجد رسائل محفوظة محليًا بعد. تتم مزامنة رسائل هذه الغرفة الآن.</div>'; 
  let joinAt = localJoin || Date.now();
  if (!navigator.onLine || currentUser.offlineOnly) {
    if (!localJoin) {
      $('roomMessages').innerHTML = '<div class="empty-state">اتصل بالإنترنت وافتح الغرفة مرة واحدة حتى تُحفظ رسائلها على هذا الجهاز.</div>';
      return;
    }
    roomReady=true; if(roomSend)roomSend.disabled=false;
    if (Object.keys(visibleCache).length) renderMessages($('roomMessages'),visibleCache,'room',id);
    toast('وضع دون اتصال: الرسائل الجديدة ستنتظر عودة الإنترنت.');
    return;
  }
  let roomJoinStep = 'قراءة عضوية الغرفة';
  try {
    const membershipRef = ref(db, `roomMemberships/${id}/${currentUser.uid}`);
    const membershipSnap = await get(membershipRef);
    if (membershipSnap.exists()) joinAt = Number(membershipSnap.val().joinedAt || joinAt);
    else { roomJoinStep='تسجيل العضوية'; await set(membershipRef,{joinedAt:serverTimestamp(),name:currentProfile.name || 'عضو'}); const savedMembership=await get(membershipRef); joinAt=Number(savedMembership.val()?.joinedAt||joinAt); }
    if (!Number.isFinite(joinAt) || joinAt <= 0) throw new Error('تعذر تحديد وقت الانضمام للغرفة.');
    localStorage.setItem(`wesam_join_${id}_${currentUser.uid}`,String(joinAt)); trackTaskAction('rooms',id).catch(()=>{});
    // ابدأ الرسائل فور اكتمال العضوية؛ لا تجعل تجهيز الحضور يؤخر فتح الشات.
    if (!localJoin || !membershipSnap.exists()) subscribeRoomMessages(id);
    roomReady=true; if(roomSend)roomSend.disabled=false;
    if(roomSettingsOff){roomSettingsOff();roomSettingsOff=null;}
    roomSettingsOff=onValue(ref(db,`roomSettings/${id}`),snap=>{const cfg=snap.val()||{};const micOff=cfg.micEnabled===false;const micBtn=$('voiceRoomBtn');if(micBtn){micBtn.disabled=micOff;micBtn.title=micOff?'المايك موقوف من الإدارة':'';if(micOff&&voiceRoomId===id)leaveVoiceRoom();}},err=>console.warn('Room settings:',err));
    activeRoomPresenceRef = ref(db, `roomPresence/${id}/${currentUser.uid}`);
    const presenceRef = activeRoomPresenceRef;
    onDisconnect(presenceRef).remove()
      .then(() => set(presenceRef,{name:currentProfile.name || 'عضو',joinedAt:Date.now()}))
      .catch(err => { console.warn('Room presence setup:', err); if(activeRoomId===id) toast('الغرفة جاهزة، لكن تعذر تحديث علامة الاتصال الآن.'); });
  } catch (err) {
    // If Firebase is temporarily unreachable, preserve the room's local history and allow queued sends.
    const networkFailure = !navigator.onLine || ['NETWORK_ERROR','database/network-error','NETWORK_ERROR'].includes(err?.code) || /network|offline|unavailable/i.test(String(err?.message||''));
    if (networkFailure && localJoin) {
      roomReady=true; if(roomSend)roomSend.disabled=false;
      if (Object.keys(visibleCache).length) renderMessages($('roomMessages'),visibleCache,'room',id);
      toast('تعذر الوصول للخادم مؤقتًا؛ ستُحفظ رسائلك محليًا لحين عودة الاتصال.');
      return;
    }
    if(roomSend)roomSend.disabled=true;
    $('roomMessages').innerHTML=`<div class="empty-state error-state">تعذر تجهيز الغرفة أثناء: ${safeText(roomJoinStep)}<br>${safeText(friendlyError(err))}<br>راجع قواعد roomMemberships وroomPresence.</div>`;
    toast(`تعذر دخول الغرفة (${roomJoinStep}): ${friendlyError(err)}`); return;
  }
  const membershipJoinAt = joinAt;
  const joinCache=Object.fromEntries(Object.entries(cached).filter(([,m])=>Number(m.createdAt||0)>=membershipJoinAt)); if(Object.keys(joinCache).length && !navigator.onLine)renderMessages($('roomMessages'),joinCache,'room',id);
  roomPresenceOff = onValue(ref(db, `roomPresence/${id}`), snap => {
    if(activeRoomId!==id)return; roomPresenceMembers=snap.val()||{};
    const count = Object.keys(roomPresenceMembers).length;
    $('activeRoomMeta').textContent = `${count} متصل الآن${room.createdBy === currentUser.uid ? ' • 👑 مالك الغرفة' : ''}`;
    const rawMessages=$('roomMessages').dataset.rawMessages;if(rawMessages)renderMessages($('roomMessages'),JSON.parse(rawMessages),'room',id);
    syncVoicePeers(id);
  }, err => console.warn('Presence count:',err));
  if(roomAdminsOff)roomAdminsOff();roomAdminsOff=onValue(ref(db,`roomAdmins/${id}`), snap=>{
    if(activeRoomId!==id)return;
    currentRoomAdmins=snap.val()||{};
    const mayShare=room.createdBy===currentUser.uid||isAdmin||currentRoomAdmins[currentUser.uid]===true;

    const raw=$('roomMessages').dataset.rawMessages;if(raw)renderMessages($('roomMessages'),JSON.parse(raw),'room',id);
  },err=>console.warn('Room admin list:',err));

  if(voiceMembersOff)voiceMembersOff();voiceMembersOff=onValue(ref(db,`voiceRooms/${id}`),snap=>{
    if(activeRoomId!==id)return; voiceRoomMembers=snap.val()||{}; renderVoiceParticipants();
    syncVoicePeers(id);
  },err=>{console.warn('Voice seats:',err);toast('تعذر تحميل مقاعد الصوت: '+friendlyError(err));});
  roomReactionsOff = onValue(ref(db, `roomReactions/${id}`), snap => { if(activeRoomId!==id)return; window.__roomReactions = snap.val() || {}; const raw = $('roomMessages').dataset.rawMessages; if (raw) renderMessages($('roomMessages'), JSON.parse(raw), 'room', id); }, err => console.warn('Room reactions:',err));
  renderMicSeats();
}
function subscribeRoomMessages(id){
  if(roomMessagesOff){roomMessagesOff();roomMessagesOff=null;}
  const cacheKey=`room_${id}`,q=query(ref(db,`roomMessages/${id}`),orderByChild('createdAt'),limitToLast(100));
  let loaded=false;
  let firstRoomSnapshot=true;roomMessagesOff=onValue(q,snap=>{loaded=true;if(activeRoomId!==id)return;const data=snap.val()||{};localStorage.setItem(`wesam_room_read_${currentUser.uid}_${id}`,String(Date.now()));if(!firstRoomSnapshot){const newest=Object.values(data).sort((a,b)=>Number(b.createdAt||0)-Number(a.createdAt||0))[0];if(newest&&newest.uid!==currentUser.uid)notifyUser('رسالة جديدة في الغرفة',`${newest.name||'عضو'} • ${newest.text||'رسالة'}`,'room-'+id);}firstRoomSnapshot=false;localCacheSet(cacheKey,data);renderMessages($('roomMessages'),data,'room',id);},err=>{if(activeRoomId!==id)return;console.warn('Room messages:',err);$('roomMessages').innerHTML=`<div class="empty-state error-state">تعذر تحميل الرسائل: ${safeText(friendlyError(err))}<br>راجع صلاحية أعضاء الغرفة في قواعد roomMessages.</div>`;toast('فشل تحميل رسائل الغرفة: '+friendlyError(err));});
  get(q).then(snap=>{if(!loaded&&activeRoomId===id){const data=snap.val()||{};localCacheSet(cacheKey,data);renderMessages($('roomMessages'),data,'room',id);}}).catch(err=>{if(!loaded&&activeRoomId===id)toast('تعذر جلب رسائل الغرفة: '+friendlyError(err));});
}
function cleanupRoomListeners() {
  [roomMessagesOff, roomReactionsOff, roomPresenceOff, roomMusicOff, roomSettingsOff].forEach(fn => { if (typeof fn === 'function') fn(); });
  roomMessagesOff = roomReactionsOff = roomPresenceOff = roomMusicOff = roomSettingsOff = null;
  if (activeRoomPresenceRef) remove(activeRoomPresenceRef).catch(() => {});
  if (voiceMembersOff) { voiceMembersOff(); voiceMembersOff=null; } if (roomAdminsOff) {roomAdminsOff();roomAdminsOff=null;}
  stopVoicePeerConnections();
  const roomPlayer=$('roomMusicAudio');if(roomPlayer){roomPlayer.pause();roomPlayer.classList.add('hidden');}
  activeRoomPresenceRef = null; roomReady=false; currentRoomAdmins={};
}
function stopVoicePeerConnections() {
  const roomId=activeRoomId, peerIds=Object.keys(voicePeers);
  Object.values(voicePeerOffs).forEach(off=>{try{off();}catch(_){}});voicePeerOffs={};
  voiceListeners.forEach(off=>{try{off();}catch(_){}}); voiceListeners=[];
  Object.values(voicePeers).forEach(pc=>{try{pc.close();}catch(_){}}); voicePeers={};
  document.querySelectorAll('audio[id^="voice-"]').forEach(audio=>{audio.srcObject=null;audio.remove();});
  if(roomId&&currentUser) Promise.all([remove(ref(db,`voiceSignals/${roomId}/${currentUser.uid}`)).catch(()=>{}),...peerIds.map(uid=>remove(ref(db,`voiceSignals/${roomId}/${uid}/${currentUser.uid}`)).catch(()=>{}))]);
}
function syncVoicePeers(roomId) {
  if(activeRoomId!==roomId)return;
  const myMicActive=!!voiceRoomMembers?.[currentUser?.uid];
  const activeIds=new Set(Object.keys(roomPresenceMembers||{}).filter(uid=>uid!==currentUser?.uid&&(myMicActive||!!voiceRoomMembers?.[uid])));
  Object.entries(voicePeers).forEach(([uid,pc])=>{if(!activeIds.has(uid)){try{pc.close();}catch(_){}delete voicePeers[uid];if(voicePeerOffs[uid]){try{voicePeerOffs[uid]();}catch(_){}delete voicePeerOffs[uid];}remove(ref(db,`voiceSignals/${roomId}/${uid}/${currentUser.uid}`)).catch(()=>{});remove(ref(db,`voiceSignals/${roomId}/${currentUser.uid}/${uid}`)).catch(()=>{});const audio=document.getElementById(`voice-${uid}`);if(audio){audio.srcObject=null;audio.remove();}}});
  activeIds.forEach(uid=>connectVoicePeer(roomId,uid).catch(err=>console.warn('Voice peer setup:',uid,err)));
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
async function awardMessageXP(messageId='') {
  if (!currentUser || currentUser.offlineOnly) return;
  const awarded=localCacheGet(`awarded_${currentUser.uid}`,[]);
  if(messageId && awarded.includes(messageId)) return;
  const userRef = ref(db, `users/${currentUser.uid}`);
  try {
    const result = await runTransaction(userRef, current => {
      if (!current) current = {uid:currentUser.uid,name:currentProfile.name || 'عضو',bio:'',nameColor:'#d6ad55',coins:0};
      const sent = Math.max(0,Number(current.messagesSent||0))+1;
      const taskStats={...(current.taskStats||{})},today=dayKey(),todayStats={...(taskStats[today]||{messages:0,reactions:0,rooms:[]})};todayStats.messages=Number(todayStats.messages||0)+1;taskStats[today]=todayStats;
      const coins = Math.max(0,Number(current.coins||0)) + (sent % COINS_EVERY_MESSAGES === 0 ? 1 : 0);
      return {...current,taskStats,messagesSent:sent,xp:sent,coins,level:Math.max(1,Number(current.levelOverride||Math.floor(sent/MESSAGES_PER_LEVEL)+1)),levelRuleVersion:44};
    });
    if (result.committed) { currentProfile = {...currentProfile,...(result.snapshot.val()||{})}; localCacheSet(`profile_${currentUser.uid}`,currentProfile); if(messageId){awarded.push(messageId);localCacheSet(`awarded_${currentUser.uid}`,awarded.slice(-500));} update(ref(db,`publicProfiles/${currentUser.uid}`),{level:currentProfile.level||1,coins:currentProfile.coins||0}).catch(()=>{}); updateHeaderAndProgress(); if(!$('storeView').classList.contains('hidden'))renderStore(); }
  } catch (err) { console.warn('XP update:', err); }
}
async function sendMessage(kind, text, type = 'text', sticker = null) {
  const contextId = kind === 'room' ? activeRoomId : activePrivateChatId;
  if (!contextId || !currentUser || !text) return false;
  if(kind==='private'&&!privateMessagesReady){toast('المحادثة لسه بتجهز؛ استنى تحميل الرسائل المحفوظة.');return false;}
  const path = kind === 'room' ? `roomMessages/${contextId}` : `privateMessages/${contextId}`;
  const cacheKey=kind==='room'?`room_${contextId}`:`private_${currentUser.uid}_${contextId}`;
  const msgRef = push(ref(db,path));
  const message = {uid:currentUser.uid,name:currentProfile.name || currentUser.displayName || currentUser.email || 'عضو',avatar:currentProfile.avatar||avatarUrl(AVATAR_SEEDS[0]),nameColor:currentProfile.nameColor || '#d6ad55',nameEffect:currentProfile.nameEffect || 'plain',nameDecoration:currentProfile.nameDecoration||'none',title:currentProfile.title || '',text:String(text),createdAt:Date.now(),clientId:msgRef.key};
  if (type === 'sticker' && sticker) { message.type='sticker'; message.stickerId=sticker.id; message.stickerCaption=sticker.caption; message.stickerEmoji=sticker.emoji; }
  if (pendingReply) message.replyTo={uid:pendingReply.uid,name:pendingReply.name,text:pendingReply.text};
  const cached=localCacheGet(cacheKey,{});cached[msgRef.key]=message;localCacheSet(cacheKey,cached);
  renderMessages(kind==='room'?$('roomMessages'):$('privateMessages'),cached,kind,contextId);
  try {
    if (!navigator.onLine || currentUser.offlineOnly) throw new Error('OFFLINE');
    await set(msgRef,{...message,createdAt:serverTimestamp()});
    const sentCache=localCacheGet(cacheKey,{});if(sentCache[msgRef.key]){sentCache[msgRef.key]={...sentCache[msgRef.key],delivery:'sent'};localCacheSet(cacheKey,sentCache);}
    awardMessageXP(msgRef.key).catch(err=>console.warn('Message XP:',err));
    const fresh=localCacheGet(cacheKey,{});if(fresh[msgRef.key]){fresh[msgRef.key]={...fresh[msgRef.key],delivery:'sent'};localCacheSet(cacheKey,fresh);}
  } catch(err) {
    if (err.message === 'OFFLINE' || !navigator.onLine || currentUser.offlineOnly || err?.code==='NETWORK_ERROR' || err?.code==='database/network-error') {
      const queue=localCacheGet('outbox',[]);if(!queue.some(x=>x.id===msgRef.key))queue.push({path,id:msgRef.key,message,kind,contextId});localCacheSet('outbox',queue);
      const fresh=localCacheGet(cacheKey,{});fresh[msgRef.key]={...message,delivery:'pending'};localCacheSet(cacheKey,fresh);renderMessages(kind==='room'?$('roomMessages'):$('privateMessages'),fresh,kind,contextId);toast('لا يوجد إنترنت؛ الرسالة محفوظة على جهازك وستُرسل عند عودة الاتصال.');
    } else {
      const fresh=localCacheGet(cacheKey,{});delete fresh[msgRef.key];localCacheSet(cacheKey,fresh);renderMessages(kind==='room'?$('roomMessages'):$('privateMessages'),fresh,kind,contextId);toast('تعذر إرسال الرسالة: '+friendlyError(err));throw err;
    }
  }
  pendingReply=null; updateReplyPreview(kind); return true;
}
async function flushOfflineOutbox() {
  if (!navigator.onLine || !currentUser || currentUser.offlineOnly || outboxSyncing) return;
  const queue=localCacheGet('outbox',[]); if(!queue.length)return; const failed=[]; outboxSyncing=true;
  try { for(const item of queue){ if(item.message?.uid!==currentUser.uid){failed.push(item);continue;} try { await set(ref(db,`${item.path}/${item.id}`),{...item.message,createdAt:serverTimestamp()}); awardMessageXP(item.id).catch(()=>{}); } catch(err){failed.push(item);console.warn('Outbox sync:',err);} }
    localCacheSet('outbox',failed); if(queue.length>failed.length)toast(`تم إرسال ${queue.length-failed.length} رسالة محفوظة دون إنترنت.`);
  } finally { outboxSyncing=false; }
}
window.addEventListener('online',()=>{if(currentUser?.offlineOnly){window.location.reload();return;}flushOfflineOutbox();});
function setReply(message) { pendingReply={uid:message.uid,name:message.name||'عضو',text:message.type==='sticker'?`${message.stickerEmoji||'😂'} ${message.stickerCaption||''}`:message.text}; updateReplyPreview(activeRoomId?'room':'private'); }
function updateReplyPreview(kind) { const el=$(kind==='room'?'roomReplyPreview':'privateReplyPreview'); if(!el)return; if(!pendingReply){el.classList.add('hidden');el.innerHTML='';return;} el.classList.remove('hidden'); el.innerHTML=`<span>رد على <b>${safeText(pendingReply.name)}</b>: ${safeText(pendingReply.text.slice(0,70))}</span><button type="button" aria-label="إلغاء الاقتباس">×</button>`; el.querySelector('button').addEventListener('click',()=>{pendingReply=null;updateReplyPreview(kind);}); }
$('roomMessageForm').addEventListener('submit', async e => {
  e.preventDefault(); const input = $('roomMessageInput'), text = clean(input.value); if (!text || !activeRoomId) return; if(!roomReady&&!currentUser?.offlineOnly){toast('الغرفة لسه بتجهز؛ استنى لحظة وجرب تاني.');return;}
  const submit = $('roomMessageForm').querySelector('[type="submit"]'); submit.disabled = true;
  input.value=''; try { await sendMessage('room', text); }
  catch (_) { if(!input.value)input.value=text; }
  finally { submit.disabled = false; input.focus(); }
});

function renderMessages(container, messages, kind = 'private', contextId = '') {
  if (!container) return; container.dataset.rawMessages=JSON.stringify(messages||{});
  const hidden=localCacheGet(`hidden_${currentUser?.uid}_${kind}_${contextId}`,{});
  const rows=Object.entries(messages||{}).filter(([id])=>!hidden[id]).sort((a,b)=>(a[1].createdAt||0)-(b[1].createdAt||0)); const wasNearBottom=container.scrollHeight-container.scrollTop-container.clientHeight<110;
  container.innerHTML=''; if(!rows.length){container.innerHTML='<div class="empty-state">لا توجد رسائل ظاهرة بعد. ابدأ أول رسالة.</div>';return;}
  const roomOwner=cachedRooms[contextId]?.createdBy;
  rows.forEach(([id,m])=>{
    const el=document.createElement('article'); el.className='message'+(m.uid===currentUser.uid?' mine':'')+(m.delivery==='pending'?' message-pending':''); el.dataset.messageId=id;
    const color=/^#[0-9a-f]{6}$/i.test(m.nameColor||'')?m.nameColor:'#d6ad55';
    const root=kind==='room'?(window.__roomReactions||{}):(window.__privateReactions||{}); const reactions=root[id]||{}; const counts={}; REACTION_EMOJIS.forEach(e=>counts[e]=0); Object.values(reactions).forEach(v=>{if(counts[v]!==undefined)counts[v]++;}); const mine=reactions[currentUser.uid];
    const ownerBadge=kind==='room'&&m.uid===roomOwner?'<small class="owner-badge">👑 مالك الغرفة</small>':'';
    const adminBadge=kind==='room'&&currentRoomAdmins[m.uid]?'<small class="room-admin-badge">مشرف الغرفة</small>':'';
    const title=m.title?`<small class="member-title">${safeText(m.title)}</small>`:'';
    const nameClass=['plain','shine','gradient','crown','neon'].includes(m.nameEffect)?`name-effect-${m.nameEffect}`:'name-effect-plain';
    const decoItem=NAME_DECORATIONS.find(x=>x.id===m.nameDecoration);const decoration=decoItem?`<span class="name-decoration name-decoration-${decoItem.id}">${safeText(decoItem.label)}</span> `:'';
    const onlineLabel=presenceLabel(m.uid,allStatuses[m.uid]||{},kind==='room');
    const reply=m.replyTo?`<div class="quoted-message"><b>${safeText(m.replyTo.name||'عضو')}</b><span>${safeText(m.replyTo.text||'')}</span></div>`:'';
    const body=m.type==='sticker'?`<div class="sticker-message sticker-motion-${Number(m.stickerId||0)%4}"><strong>${safeText(m.stickerEmoji||m.text)}</strong><small>${safeText(m.stickerCaption||'')}</small></div>`:`<div class="message-body">${safeText(m.text)}</div>`;
    el.innerHTML=`<div class="message-head ${nameClass}" style="color:${color}"><img class="message-avatar" src="${safeText(m.avatar||avatarUrl(AVATAR_SEEDS[0]))}" alt="">${m.nameEffect==='crown'?'♛ ':''}${decoration}${safeText(m.name||'عضو')} ${onlineLabel==='متصل الآن'?'<i class="tiny-online">متصل</i>':`<i class="last-seen-label">${safeText(onlineLabel)}</i>`}</div>${title}${ownerBadge}${adminBadge}${reply}${body}<div class="message-tools"><div class="reaction-list">${Object.entries(counts).filter(([emoji,count])=>count||emoji==='👍'||emoji==='❤️'||emoji==='😂').slice(0,4).map(([emoji,count])=>`<button type="button" class="reaction-btn ${mine===emoji?'selected':''}" data-emoji="${emoji}">${emoji} <small>${count||''}</small></button>`).join('')}</div><div class="message-actions"><button class="reply-message" type="button">↩ رد</button><button class="more-message-actions" type="button" aria-label="خيارات الرسالة">•••</button></div></div><div class="message-time">${timeText(m.createdAt)} ${m.delivery==='pending'?'• محفوظ محليًا':''}</div>`;
    el.querySelectorAll('.reaction-btn').forEach(btn=>btn.addEventListener('click',()=>toggleReaction(kind,contextId,id,btn.dataset.emoji,mine)));
    el.querySelector('.reply-message').addEventListener('click',()=>setReply(m)); el.querySelector('.more-message-actions').addEventListener('click',ev=>showMessageMenu(ev,kind,contextId,id,m));
    let touchX=0,holdTimer=null,longPressed=false;el.addEventListener('touchstart',ev=>{touchX=ev.changedTouches[0].clientX;longPressed=false;holdTimer=setTimeout(()=>{longPressed=true;el.classList.add('reactions-open');showMessageMenu({clientX:ev.changedTouches[0].clientX,clientY:ev.changedTouches[0].clientY},kind,contextId,id,m);},520);},{passive:true});el.addEventListener('touchend',ev=>{clearTimeout(holdTimer);if(longPressed)return;const delta=ev.changedTouches[0].clientX-touchX;if(Math.abs(delta)>65)setReply(m);},{passive:true});el.addEventListener('touchmove',()=>clearTimeout(holdTimer),{passive:true});el.addEventListener('contextmenu',ev=>{ev.preventDefault();el.classList.add('reactions-open');showMessageMenu(ev,kind,contextId,id,m);});
    container.append(el);
  }); if(wasNearBottom)container.scrollTop=container.scrollHeight;
}
function showMessageMenu(event,kind,contextId,id,message){
  document.querySelector('.message-context-menu')?.remove();const menu=document.createElement('div');menu.className='message-context-menu message-context-menu-top';
  const reactionButtons=REACTION_EMOJIS.map(emoji=>`<button type="button" data-react="${emoji}">${emoji}</button>`).join('');
  const canDelete=message.uid===currentUser.uid||(kind==='room'&&(isAdmin||cachedRooms[contextId]?.createdBy===currentUser.uid));
  menu.innerHTML=`<div class="context-reactions">${reactionButtons}</div><button type="button" data-action="reply">↩ اقتباس ورد</button><button type="button" data-action="hide">إخفاء لدي فقط</button>${canDelete?'<button type="button" data-action="delete" class="danger-context">حذف لدى الجميع</button>':''}${isAdmin&&message.uid!==currentUser.uid?'<button type="button" data-action="ban" class="danger-context">حظر الحساب</button>':''}`;
  document.body.append(menu);const x=Math.min(Math.max(8,event.clientX||innerWidth/2),innerWidth-260),y=Math.min(Math.max(8,event.clientY||innerHeight/2),innerHeight-210);menu.style.left=`${x}px`;menu.style.top=`${y}px`;
  menu.querySelectorAll('[data-react]').forEach(btn=>btn.addEventListener('click',()=>{toggleReaction(kind,contextId,id,btn.dataset.react, (kind==='room'?window.__roomReactions:window.__privateReactions)?.[id]?.[currentUser.uid]);menu.remove();}));
  menu.querySelector('[data-action="reply"]').addEventListener('click',()=>{setReply(message);menu.remove();});
  menu.querySelector('[data-action="hide"]').addEventListener('click',()=>hideMessageForMe(kind,contextId,id));
  menu.querySelector('[data-action="delete"]')?.addEventListener('click',()=>deleteMessageForEveryone(kind,contextId,id,message));
  menu.querySelector('[data-action="ban"]')?.addEventListener('click',()=>banFromMessage(message));
  setTimeout(()=>document.addEventListener('click',function close(e){if(!menu.contains(e.target)){menu.remove();document.removeEventListener('click',close);}}),0);
}
async function toggleReaction(kind,contextId,messageId,emoji,currentEmoji){
  const allowed=REACTION_EMOJIS.includes(emoji);if(!allowed||!currentUser)return;
  const path=kind==='room'?`roomReactions/${contextId}/${messageId}/${currentUser.uid}`:`privateReactions/${contextId}/${messageId}/${currentUser.uid}`;
  const bucket=kind==='room'?'__roomReactions':'__privateReactions';window[bucket]=window[bucket]||{};window[bucket][messageId]=window[bucket][messageId]||{};
  const previous=window[bucket][messageId][currentUser.uid]||null;
  if(previous===emoji)delete window[bucket][messageId][currentUser.uid];else window[bucket][messageId][currentUser.uid]=emoji;
  const box=kind==='room'?'roomMessages':'privateMessages',raw=$(box)?.dataset.rawMessages;if(raw)renderMessages($(box),JSON.parse(raw),kind,contextId);
  try{if(previous===emoji)await remove(ref(db,path));else await set(ref(db,path),emoji);if(previous!==emoji)trackTaskAction('reactions').catch(()=>{});}
  catch(err){if(previous)window[bucket][messageId][currentUser.uid]=previous;else delete window[bucket][messageId][currentUser.uid];const rawAgain=$(box)?.dataset.rawMessages;if(rawAgain)renderMessages($(box),JSON.parse(rawAgain),kind,contextId);toast('تعذر حفظ التفاعل: '+friendlyError(err));}
}
async function hideMessageForMe(kind,contextId,id){const key=`hidden_${currentUser.uid}_${kind}_${contextId}`,hidden=localCacheGet(key,{});hidden[id]=true;localCacheSet(key,hidden);if(navigator.onLine&&!currentUser.offlineOnly)await set(ref(db,`messageHides/${currentUser.uid}/${kind}/${contextId}/${id}`),true).catch(err=>console.warn('Cloud hide:',err));const box=kind==='room'?'roomMessages':'privateMessages';const raw=$(box)?.dataset.rawMessages;if(raw)renderMessages($(box),JSON.parse(raw),kind,contextId);document.querySelector('.message-context-menu')?.remove();}
async function deleteMessageForEveryone(kind,contextId,id,message){if(message.uid!==currentUser.uid&&!(kind==='room'&&(isAdmin||cachedRooms[contextId]?.createdBy===currentUser.uid)))return toast('لا تملك صلاحية حذف الرسالة.');if(!confirm('حذف الرسالة لدى الجميع؟'))return;const path=kind==='room'?`roomMessages/${contextId}/${id}`:`privateMessages/${contextId}/${id}`;try{await remove(ref(db,path));document.querySelector('.message-context-menu')?.remove();toast('تم حذف الرسالة لدى الجميع.');}catch(err){toast(friendlyError(err));}}
async function banFromMessage(message){if(!isAdmin)return;try{await set(ref(db,`userBans/${message.uid}`),{active:true,by:currentUser.uid,at:Date.now()});document.querySelector('.message-context-menu')?.remove();toast('تم حظر الحساب.');}catch(err){toast(friendlyError(err));}}

function addStickerPicker(buttonId,pickerId,onPick){
  const button=$(buttonId),picker=$(pickerId);if(!button||!picker)return;
  button.__stickerPickerId=pickerId;button.__stickerPick=onPick;
  if(!button.dataset.stickerReady){button.addEventListener('click',()=>picker.classList.toggle('hidden'));button.dataset.stickerReady='1';}
  fillStickerPicker(button,picker);
}
function fillStickerPicker(button,picker){const unlocked=!!currentProfile.stickerPackUnlocked||hasFreeStoreAccess();const available=unlocked?STICKERS:STICKERS.slice(0,20);picker.innerHTML=available.map(st=>`<button type="button" class="sticker-choice sticker-motion-${st.motion}" data-sticker="${st.id}" aria-label="${safeText(st.caption)}"><strong>${st.emoji}</strong><small>${safeText(st.caption)}</small></button>`).join('')+(unlocked?'':'<div class="sticker-free-note">20 ملصق مجاني • افتح الباقة للحصول على 200</div><button type="button" class="unlock-stickers" data-unlock-stickers>فتح باقة 200 ملصق • 150 نقطة</button>');picker.querySelectorAll('[data-sticker]').forEach(btn=>btn.addEventListener('click',async()=>{if(!currentProfile.stickerPackUnlocked&&!hasFreeStoreAccess()&&Number(btn.dataset.sticker)>=20)return toast('افتح باقة الملصقات من المتجر أولًا.');picker.classList.add('hidden');await button.__stickerPick?.(STICKERS[Number(btn.dataset.sticker)]);}));picker.querySelector('[data-unlock-stickers]')?.addEventListener('click',()=>buyStickerPack());}
function refreshStickerPickers(){['roomStickerBtn','privateStickerBtn'].forEach(id=>{const b=$(id),p=b&&$(b.__stickerPickerId);if(b&&p&&b.__stickerPick)fillStickerPicker(b,p);});}
addStickerPicker('roomStickerBtn','roomStickerPicker',sticker=>sendMessage('room',`${sticker.emoji} ${sticker.caption}`,'sticker',sticker).catch(()=>{}));

// دليل الأعضاء يعرض الصفحات تدريجيًا، ويدعم البحث بالاسم وكود العضو.
function loadPeople(){ if($('peopleSearch').value.trim().length>=2)searchPublicProfiles($('peopleSearch').value); }
$('peopleSearch').addEventListener('input',e=>{clearTimeout(searchTimer);const term=clean(e.target.value);searchTimer=setTimeout(()=>searchPublicProfiles(term),250);});
async function searchPublicProfiles(term='',append=false){
  if(!currentUser)return;directoryTerm=term;const list=$('peopleList');if(append)list.querySelector('.directory-more')?.remove();if(!append){directoryCache={};directoryCursor=null;directoryMore=true;list.innerHTML='<div class="empty-state">جاري تحميل الأعضاء...</div>';}
  try{
    let profiles={};
    if(navigator.onLine&&!currentUser.offlineOnly){
      if(term.trim().length){const key=normalizeNameKey(term),code=String(term).trim().toUpperCase();const [nameSnap,codeSnap]=await Promise.all([get(query(ref(db,'publicProfiles'),orderByChild('nameKey'),startAt(key),endAt(key+'\uf8ff'),limitToFirst(100))),get(query(ref(db,'publicProfiles'),orderByChild('userCode'),startAt(code),endAt(code+'\uf8ff'),limitToFirst(100)))]);profiles={...(nameSnap.val()||{}),...(codeSnap.val()||{})};}
      else {let q;if(append&&directoryCursor){q=query(ref(db,'publicProfiles'),orderByChild('nameKey'),startAfter(directoryCursor.nameKey,directoryCursor.uid),limitToFirst(100));}
      else q=query(ref(db,'publicProfiles'),orderByChild('nameKey'),limitToFirst(100));const snap=await get(q);profiles=snap.val()||{};}
      if(!term.trim()&&!append){directoryCache=profiles;}else if(!term.trim()){directoryCache={...directoryCache,...profiles};}
      if(!term.trim()){const entries=Object.entries(profiles);directoryMore=entries.length===100;if(entries.length){const [uid,last]=entries[entries.length-1];directoryCursor={uid,nameKey:last.nameKey||normalizeNameKey(last.name)};}localCacheSet('public_directory',directoryCache);}
    }else{
      directoryCache=localCacheGet('public_directory',directoryCache||{});profiles=directoryCache;directoryMore=false;
    }
    const source=term.trim()?profiles:directoryCache;
    const needle=normalizeNameKey(term);const rows=Object.entries(source).filter(([uid,u])=>uid!==currentUser.uid&&(!needle||normalizeNameKey(u.name).includes(needle)||String(u.userCode||'').toLowerCase().includes(String(term).trim().toLowerCase())));
    if(!append)list.innerHTML='';
    if(!rows.length&&!append){list.innerHTML='<div class="empty-state">لا توجد نتائج مطابقة.</div>';}
    const decorated=await Promise.all(rows.slice(0,100).map(async([uid,u])=>{const [st,reqA,reqB]=await Promise.all([get(ref(db,`status/${uid}`)).catch(()=>({val:()=>({})})),get(ref(db,`friendRequests/${currentUser.uid}/${uid}`)).catch(()=>({val:()=>null})),get(ref(db,`friendRequests/${uid}/${currentUser.uid}`)).catch(()=>({val:()=>null}))]);return{uid,u,status:st.val()||{},a:reqA.val(),b:reqB.val()};}));
    decorated.forEach(({uid,u,status,a,b})=>{allStatuses[uid]=status;const accepted=a?.status==='accepted'||b?.status==='accepted';const pendingOut=b?.status==='pending';const pendingIn=a?.status==='pending';const row=document.createElement('article');row.className='person-row member-directory-card';const avatar=u.avatar||avatarUrl(AVATAR_SEEDS[0]);row.innerHTML=`<div class="person-identity"><img src="${safeText(avatar)}" alt=""><div><strong>${safeText(u.name||'عضو')}</strong><small><i class="status-dot ${presenceLabel(uid,status,false)==='متصل الآن'?'is-online':''}"></i>${safeText(presenceLabel(uid,status,false))}</small><small>المستوى ${Number(u.level||1)} • ${Number(u.coins||0)} نقطة • ${safeText(u.gender||'غير محدد')} • ${u.age?Number(u.age)+' سنة':'العمر غير محدد'}</small><small>الشخصية: ${safeText(u.personality||'غير محددة')} • الكود: ${safeText(u.userCode||uid.slice(-6))}</small></div></div><div class="member-card-actions"><button class="ghost profile-view-btn" type="button">عرض الملف</button><button class="${accepted?'primary':'ghost'}" type="button">${accepted?'مراسلة':pendingOut?'بانتظار القبول':pendingIn?'قبول الطلب':'طلب صداقة'}</button></div>`;
      row.querySelector('.profile-view-btn').addEventListener('click',()=>showPublicProfile({...u,uid},status));const btn=row.querySelector('.member-card-actions button:last-child');btn.disabled=pendingOut;if(accepted)btn.addEventListener('click',()=>startPrivate(uid,u,btn));else if(pendingIn)btn.addEventListener('click',async()=>{try{await update(ref(db,`friendRequests/${currentUser.uid}/${uid}`),{status:'accepted',acceptedAt:Date.now()});toast('تم قبول طلب الصداقة.');btn.textContent='مراسلة';btn.className='primary';btn.disabled=false;searchPublicProfiles(term);}catch(err){toast(friendlyError(err));}});else if(!pendingOut)btn.addEventListener('click',()=>sendFriendRequest(uid,u,btn));list.append(row);});
    if(!term.trim()&&directoryMore){const more=document.createElement('button');more.type='button';more.className='primary directory-more';more.textContent='تحميل المزيد من الأعضاء';more.addEventListener('click',()=>searchPublicProfiles('',true));list.append(more);}
    if(!list.children.length)list.innerHTML='<div class="empty-state">لا توجد نتائج مطابقة.</div>';
  }catch(err){console.warn('Member directory:',err);list.innerHTML=`<div class="empty-state error-state">تعذر تحميل الأعضاء: ${safeText(friendlyError(err))}. راجع صلاحية قراءة publicProfiles.</div>`;}
}

function showPublicProfile(user,status={}){const dialog=$('memberProfileDialog');if(!dialog)return;$('memberProfileContent').innerHTML=`<div class="profile-hero"><img src="${safeText(user.avatar||avatarUrl(AVATAR_SEEDS[0]))}" alt=""><div><b>${safeText(user.name||'عضو')}</b><small>المستوى ${Number(user.level||1)} • ${Number(user.coins||0)} نقطة</small><small>${safeText(presenceLabel(user.uid,status,false))}</small></div></div><p>${safeText(user.bio||'لا توجد نبذة.')}</p><p>العمر: ${user.age?Number(user.age)+' سنة':'غير محدد'} • النوع: ${safeText(user.gender||'غير محدد')}</p><p>نوع الشخصية: ${safeText(user.personality||'غير محددة')}</p><p>كود العضو: ${safeText(user.userCode||'—')}</p>`;dialog.showModal();}
$('closeMemberProfile')?.addEventListener('click',()=>$('memberProfileDialog').close());


function notifyUser(title, body, tag='wesam-notice'){
  toast(`${title}: ${body}`);
  if(document.hidden && 'Notification' in window && Notification.permission==='granted'){
    try{new Notification(title,{body,tag,icon:'./assets/pwa-192.png'});}catch(_){ }
  }
}
async function enableAppNotifications(){if(!('Notification' in window))return toast('المتصفح لا يدعم إشعارات النظام.');if(Notification.permission==='granted')return toast('الإشعارات مفعّلة بالفعل.');const result=await Notification.requestPermission();toast(result==='granted'?'تم تفعيل إشعارات التطبيق.':'لم تسمح بالإشعارات؛ يمكنك تفعيلها من إعدادات المتصفح.');}

function watchIncomingFriendRequests(){
  if(!currentUser||currentUser.offlineOnly||!navigator.onLine)return;
  if(incomingFriendRequestsOff)incomingFriendRequestsOff();
  let first=true;const key=`seen_friend_requests_${currentUser.uid}`;
  incomingFriendRequestsOff=onValue(ref(db,`friendRequests/${currentUser.uid}`),snap=>{
    const reqs=snap.val()||{};const seen=localCacheGet(key,{});let changed=false;
    Object.entries(reqs).forEach(([uid,r])=>{if(r.status!=='pending')return;const id=`${uid}_${r.createdAt||0}`;if(!seen[id]){seen[id]=true;changed=true;if(!first&&(!r.createdAt||Date.now()-Number(r.createdAt)<=5*60*1000))notifyUser('طلب صداقة جديد',`من ${r.fromName||'عضو'}`,'friend-'+uid);else if(first&&r.createdAt&&Date.now()-Number(r.createdAt)<=5*60*1000)notifyUser('طلب صداقة جديد',`من ${r.fromName||'عضو'}`,'friend-'+uid);}});
    if(changed)localCacheSet(key,seen);first=false;
  },err=>console.warn('Incoming friend requests:',err));
}
async function sendFriendRequest(uid,person,button){try{button.disabled=true;await set(ref(db,`friendRequests/${uid}/${currentUser.uid}`),{from:currentUser.uid,to:uid,status:'pending',createdAt:Date.now(),fromName:currentProfile.name||'عضو'});button.textContent='تم الإرسال';trackTaskAction('friends').catch(()=>{});toast('تم إرسال طلب الصداقة.');}catch(err){button.disabled=false;toast(friendlyError(err));}}
function loadFriendRequests(){
  const list=$('friendRequestsList');if(!currentUser||!list)return;if(friendRequestsOff)friendRequestsOff();if(!navigator.onLine||currentUser.offlineOnly){list.innerHTML='<div class="empty-state">طلبات الصداقة تحتاج اتصالًا بالإنترنت.</div>';return;}friendRequestsOff=onValue(ref(db,`friendRequests/${currentUser.uid}`),snap=>{const reqs=snap.val()||{};list.innerHTML='';const rows=Object.entries(reqs);if(!rows.length){list.innerHTML='<div class="empty-state">لا توجد طلبات أو أصدقاء بعد.</div>';return;}
    rows.forEach(([uid,r])=>{if(r.status==='pending'){const row=document.createElement('div');row.className='person-row';row.innerHTML=`<strong>${safeText(r.fromName||'عضو')}</strong><div><button class="primary" type="button">قبول</button><button class="ghost" type="button">رفض</button></div>`;row.querySelector('.primary').addEventListener('click',async()=>{try{await update(ref(db,`friendRequests/${currentUser.uid}/${uid}`),{status:'accepted',acceptedAt:Date.now()});toast('تمت إضافة الصديق.');}catch(err){toast(friendlyError(err));}});row.querySelector('.ghost').addEventListener('click',()=>remove(ref(db,`friendRequests/${currentUser.uid}/${uid}`)).catch(err=>toast(friendlyError(err))));list.append(row);}else if(r.status==='accepted'){const row=document.createElement('div');row.className='person-row';row.innerHTML=`<strong>صديق • ${safeText(r.fromName||'عضو')}</strong><button class="ghost" type="button">فتح الخاص</button>`;row.querySelector('button').addEventListener('click',async()=>{const profile=(await get(ref(db,`publicProfiles/${uid}`))).val()||{};startPrivate(uid,profile,row.querySelector('button'));});list.append(row);}}
    );if(!list.children.length)list.innerHTML='<div class="empty-state">لا توجد طلبات جديدة.</div>';
  },err=>console.warn('Friend requests:',err));
}
async function areFriends(uid){const [a,b]=await Promise.all([get(ref(db,`friendRequests/${currentUser.uid}/${uid}`)),get(ref(db,`friendRequests/${uid}/${currentUser.uid}`))]);return a.val()?.status==='accepted'||b.val()?.status==='accepted';}
async function startPrivate(uid,person,button){
  if(!currentUser||uid===currentUser.uid)return;if(button){button.disabled=true;button.textContent='جاري الفتح...';}
  try{const pair=[currentUser.uid,uid].sort(),chatId=pair.join('_'),chatRef=ref(db,`privateChats/${chatId}`);if(!await areFriends(uid))throw new Error('لازم طلب الصداقة يتقبل الأول.');
    await set(chatRef,{memberA:pair[0],memberB:pair[1],members:{[pair[0]]:true,[pair[1]]:true},createdAt:Date.now()});
    await Promise.all(pair.map(memberUid=>set(ref(db,`userChats/${memberUid}/${chatId}`),true)));activePrivateUid=uid;privateOriginView=visiblePageName();if(privateOriginView==='private')privateOriginView='private';showView('private');openPrivate(chatId,uid,person);toast('تم فتح المحادثة الخاصة.');
  }catch(err){console.warn('startPrivate:',err);toast('تعذر فتح الخاص: '+friendlyError(err));}finally{if(button)button.disabled=false;}
}
function renderPrivateRows(rows){const list=$('privateList');if(!list)return;privateUnreadOffs.forEach(off=>{try{off();}catch(_){}});privateUnreadOffs=[];list.innerHTML='';if(!rows?.length){list.innerHTML='<div class="empty-state">لسه مفيش محادثات خاصة محفوظة.</div>';return;}rows.forEach(({id,other,profile})=>{const row=document.createElement('button');row.className='person-row';row.innerHTML=`<span class="person-identity"><img src="${safeText(profile?.avatar||avatarUrl(AVATAR_SEEDS[0]))}" alt=""><span><strong>${safeText(profile?.name||'عضو')}</strong><small class="private-last-time"></small></span></span><span class="private-row-meta"><b class="private-unread-badge hidden">0</b><span>فتح المحادثة ←</span></span>`;row.dataset.chatId=id;row.addEventListener('click',()=>{privateOriginView='private';openPrivate(id,other,profile||{});});list.append(row);if(navigator.onLine&&!currentUser?.offlineOnly){const q=query(ref(db,`privateMessages/${id}`),orderByChild('createdAt'),limitToLast(100));const off=onValue(q,snap=>{const data=snap.val()||{},readAt=Number(localStorage.getItem(`wesam_private_read_${currentUser.uid}_${id}`)||0);const incoming=Object.values(data).filter(m=>m.uid!==currentUser.uid&&Number(m.createdAt||0)>readAt);const badge=row.querySelector('.private-unread-badge');if(badge){badge.textContent=String(incoming.length);badge.classList.toggle('hidden',incoming.length===0);}const newest=Object.values(data).sort((a,b)=>Number(b.createdAt||0)-Number(a.createdAt||0))[0];const time=row.querySelector('.private-last-time');if(time&&newest)time.textContent=timeText(newest.createdAt);const marker=`wesam_private_notice_${currentUser.uid}_${id}`;const last=localStorage.getItem(marker);if(newest&&newest.uid!==currentUser.uid&&String(newest.clientId||newest.createdAt)!==last&&Date.now()-Number(newest.createdAt||0)<120000&&activePrivateChatId!==id){localStorage.setItem(marker,String(newest.clientId||newest.createdAt));notifyUser('رسالة خاصة جديدة',`من ${profile?.name||'صديق'}`,'private-'+id);}},err=>console.warn('Unread chat badge:',err));privateUnreadOffs.push(off);}});}
function loadPrivateList() {
  if (privateListOff) privateListOff();
  const cachedRows=localCacheGet(`private_rows_${currentUser.uid}`,[]);renderPrivateRows(cachedRows);
  if(!navigator.onLine||currentUser.offlineOnly){if(!cachedRows.length)renderPrivateRows([]);return;}
  privateListOff = onValue(ref(db, `userChats/${currentUser.uid}`), async snap => {
    const ids = Object.keys(snap.val() || {});
    if (!ids.length) { renderPrivateRows([]); return; }
    const records = await Promise.all(ids.map(async id => {try {const chatSnap=await get(ref(db,`privateChats/${id}`));return {id,chat:chatSnap.val()};}catch(err){console.warn('Private list item:',id,err);return {id,chat:null};}}));
    const displayRows=await Promise.all(records.filter(({chat})=>chat?.members?.[currentUser.uid]).map(async({id,chat})=>{const other=Object.keys(chat.members).find(x=>x!==currentUser.uid);try{const profile=(await get(ref(db,`publicProfiles/${other}`))).val()||{};return{id,other,profile};}catch(_){return{id,other,profile:{}};}}));
    localCacheSet(`private_rows_${currentUser.uid}`,displayRows);renderPrivateRows(displayRows);
  }, err => {console.warn('Private list sync:',err);if(!cachedRows.length)toast(friendlyError(err));});
}
function closePrivateChat() {
  if (privateMessagesOff) { privateMessagesOff(); privateMessagesOff = null; }
  if (privateReactionsOff) { privateReactionsOff(); privateReactionsOff = null; }
  activePrivateUid = null; activePrivateChatId = null; privateMessagesReady = false;
  $('privateView')?.classList.remove('private-chat-open'); $('appView')?.classList.remove('in-private');
  const panel = $('privateChat');
  if (panel) panel.innerHTML = '<div class="empty-state">اختار محادثة من القائمة.</div>';
}
function openPrivate(chatId, uid, person) {
  $('privateView')?.classList.add('private-chat-open'); $('appView')?.classList.add('in-private');
  window.__privateReactions={}; privateMessagesReady=false; activePrivateUid = uid; activePrivateChatId = chatId; localStorage.setItem(`wesam_private_read_${currentUser.uid}_${chatId}`,String(Date.now()));
  const panel = $('privateChat');
  panel.innerHTML = `<div class="chat-heading"><button class="ghost private-back-btn" type="button" data-private-back>← رجوع</button><div><h3>${safeText(person.name || person.email || 'محادثة خاصة')}</h3><small id="privatePeerStatus">جاري قراءة حالة الاتصال...</small></div></div><div id="privateMessages" class="messages"></div><form id="privateMessageForm" class="composer"><div id="privateReplyPreview" class="reply-preview hidden"></div><button id="privateStickerBtn" class="sticker-toggle" type="button" aria-label="الملصقات">☺</button><textarea id="privateMessageInput" rows="1" maxlength="1500" placeholder="اكتب رسالة خاصة..." required autocomplete="off"></textarea><button class="primary" type="submit">إرسال</button><div id="privateStickerPicker" class="sticker-picker hidden"></div></form>`;
  panel.querySelector('[data-private-back]')?.addEventListener('click',()=>{const origin=privateOriginView;closePrivateChat();if(origin&&origin!=='private')showView(origin);});
  get(ref(db,`status/${uid}`)).then(st=>{if(activePrivateUid!==uid)return;const v=st.val()||{};allStatuses[uid]=v;const label=presenceLabel(uid,v,false);const el=$('privatePeerStatus');if(el)el.textContent=label;}).catch(()=>{const el=$('privatePeerStatus');if(el)el.textContent='حالة الاتصال غير متاحة دون إنترنت';});
  if (privateMessagesOff) privateMessagesOff();
  const privateCache=localCacheGet(`private_${currentUser.uid}_${chatId}`,{});if(navigator.onLine&&!currentUser.offlineOnly)get(ref(db,`messageHides/${currentUser.uid}/private/${chatId}`)).then(h=>{localCacheSet(`hidden_${currentUser.uid}_private_${chatId}`,h.val()||{});const raw=$('privateMessages')?.dataset.rawMessages;if(raw)renderMessages($('privateMessages'),JSON.parse(raw),'private',chatId);}).catch(()=>{});if(Object.keys(privateCache).length){privateMessagesReady=true;renderMessages($('privateMessages'),privateCache,'private',chatId);}else{$('privateMessages').innerHTML='<div class="empty-state">لا توجد رسائل محفوظة محليًا لهذه المحادثة حتى الآن.</div>';privateMessagesReady=!navigator.onLine||!!currentUser.offlineOnly;}
  const initialSend=$('privateMessageForm')?.querySelector('[type="submit"]');if(initialSend)initialSend.disabled=!privateMessagesReady;  
  if(navigator.onLine&&!currentUser.offlineOnly){
    const q = query(ref(db, `privateMessages/${chatId}`), orderByChild('createdAt'), limitToLast(100));
    let privateSnapshotLoaded=false;
    let firstPrivateSnapshot=true; privateMessagesOff = onValue(q, snap => {if(activePrivateChatId!==chatId)return;localStorage.setItem(`wesam_private_read_${currentUser.uid}_${chatId}`,String(Date.now()));privateSnapshotLoaded=true;privateMessagesReady=true;const send=$('privateMessageForm')?.querySelector('[type="submit"]');if(send)send.disabled=false;const data=snap.val()||{};if(!firstPrivateSnapshot){const newest=Object.values(data).sort((a,b)=>Number(b.createdAt||0)-Number(a.createdAt||0))[0];if(newest&&newest.uid!==currentUser.uid)notifyUser('رسالة خاصة جديدة',`من ${newest.name||'صديق'}`,'private-'+chatId);}firstPrivateSnapshot=false;localCacheSet(`private_${currentUser.uid}_${chatId}`,data);renderMessages($('privateMessages'),data,'private',chatId);}, err => {if(activePrivateChatId!==chatId)return;console.warn('Private messages:',err);if(!privateSnapshotLoaded){$('privateMessages').innerHTML=`<div class="empty-state error-state">تعذر تحميل المحادثة: ${safeText(friendlyError(err))}<br>افحص قواعد privateMessages وعضوية الطرفين.</div>`;toast('تعذر تحميل الخاص: '+friendlyError(err));}});
    if (privateReactionsOff) privateReactionsOff();
    privateReactionsOff = onValue(ref(db, `privateReactions/${chatId}`), snap => {
      if(activePrivateChatId!==chatId)return; window.__privateReactions = snap.val() || {};
      const raw = $('privateMessages')?.dataset.rawMessages; if (raw) renderMessages($('privateMessages'), JSON.parse(raw), 'private', chatId);
    }, err => console.warn('Private reactions:', err));
    // One-shot fallback ensures a visible result and clear feedback if the realtime listener stalls.
    get(q).then(snap=>{if(!privateSnapshotLoaded){privateMessagesReady=true;const send=$('privateMessageForm')?.querySelector('[type="submit"]');if(send)send.disabled=false;const data=snap.val()||{};localCacheSet(`private_${currentUser.uid}_${chatId}`,data);renderMessages($('privateMessages'),data,'private',chatId);}}).catch(err=>{if(!privateSnapshotLoaded)toast('تعذر جلب الرسائل الخاصة: '+friendlyError(err));});
  } else if (!Object.keys(privateCache).length) {
    $('privateMessages').innerHTML='<div class="empty-state">لا توجد رسائل محفوظة محليًا لهذه المحادثة بعد. افتحها بالإنترنت مرة واحدة لتنزيل الرسائل.</div>';
  }
  $('privateMessageForm').addEventListener('submit', async e => {
    e.preventDefault(); const input = $('privateMessageInput'), text = clean(input.value); if (!text) return; if(!privateMessagesReady){toast('استنى لحظة لحد ما رسائل المحادثة تجهز.');return;}
    const button = $('privateMessageForm').querySelector('[type="submit"]'); button.disabled = true;
    input.value=''; try { await sendMessage('private', text); }
    catch (_) { if(!input.value)input.value=text; }
    finally { button.disabled = false; input.focus(); }
  });
  addStickerPicker('privateStickerBtn','privateStickerPicker',sticker=>sendMessage('private',`${sticker.emoji} ${sticker.caption}`,'sticker',sticker).catch(()=>{}));
}

// واجهة الصوت الجماعي: مقاعد المتحدثين وإظهار المتكلم النشط مثل تطبيقات المحادثة الصوتية.
$('voiceRoomBtn').addEventListener('click', async () => { if (voiceRoomId) await leaveVoiceRoom(); else {const eligible=MIC_SEATS.filter(x=>currentProfile.level>=x.level&&!Object.values(voiceRoomMembers||{}).some(m=>Number(m.seat)===x.id));if(!eligible.length)return toast('كل المقاعد المتاحة مشغولة أو تحتاج مستوى أعلى.');await joinVoiceRoom(activeRoomId,eligible[0].id);} });
$('micSeatGrid').addEventListener('click',async e=>{const btn=e.target.closest('[data-seat]');if(!btn||btn.disabled)return;const seat=Number(btn.dataset.seat);if(voiceRoomId){if(voiceRoomMembers[currentUser.uid]?.seat===seat){await leaveVoiceRoom();return;}await leaveVoiceRoom();}await joinVoiceRoom(activeRoomId,seat);});
$('voiceMuteBtn').addEventListener('click', toggleMicMute);
$('voiceListenMuteBtn')?.addEventListener('click',()=>{
  const audios=[...document.querySelectorAll('audio[id^="voice-"]')];
  // بعض متصفحات الهاتف تمنع autoplay؛ نفس الزر يعيد تشغيل مستقبل الصوت بعد لمسة المستخدم.
  if(audios.length&&audios.some(audio=>audio.paused)){
    remoteAudioMuted=false;
    audios.forEach(audio=>{audio.muted=false;audio.play().catch(()=>{});});
    $('voiceListenMuteBtn').textContent='🔇 كتم صوت الغرفة';
    toast('تم تفعيل استقبال صوت المتحدثين.');
    return;
  }
  remoteAudioMuted=!remoteAudioMuted;
  audios.forEach(audio=>{audio.muted=remoteAudioMuted;if(!remoteAudioMuted)audio.play().catch(()=>{});});
  $('voiceListenMuteBtn').textContent=remoteAudioMuted?'🔊 تشغيل صوت الغرفة':'🔇 كتم صوت الغرفة';
  toast(remoteAudioMuted?'تم كتم صوت بقية المتحدثين عندك.':'تم تشغيل صوت الغرفة.');
});
$('roomMusicPickBtn')?.addEventListener('click',async()=>{try{const control=(await get(ref(db,'adminSettings/global'))).val()||{};if(control.musicEnabled===false)return toast('الإدارة أوقفت تشغيل الأغاني مؤقتًا.');}catch(_){}const picker=$('roomMusicFile');if(picker)picker.click();});
$('roomMusicFile')?.addEventListener('change',e=>{const file=e.target.files?.[0];if(!file)return;if(!file.type.startsWith('audio/'))return toast('اختار ملفًا صوتيًا.');if(file.size>20*1024*1024){e.target.value='';return toast('الحد الأقصى للموسيقى 20 ميجابايت.');}selectedRoomMusicFile=file;if(roomMusicObjectUrl)URL.revokeObjectURL(roomMusicObjectUrl);roomMusicObjectUrl=URL.createObjectURL(file);const player=$('roomMusicAudio');player.dataset.sharedUrl='';player.src=roomMusicObjectUrl;player.classList.remove('hidden');player.play().catch(()=>toast('الملف جاهز؛ اضغط تشغيل من المشغل.'));});
$('shareRoomMusicBtn')?.addEventListener('click',()=>toast('الموسيقى شخصية على جهازك فقط؛ لا يوجد رفع أو مشاركة للأغاني.'));
$('stopRoomMusicBtn')?.addEventListener('click',()=>{const player=$('roomMusicAudio');player?.pause();if(player){player.removeAttribute('src');player.load();player.classList.add('hidden');}if(roomMusicObjectUrl){URL.revokeObjectURL(roomMusicObjectUrl);roomMusicObjectUrl=null;}selectedRoomMusicFile=null;toast('تم إيقاف الموسيقى على جهازك.');});
function renderMicSeats(){const wrap=$('micSeatGrid');if(!wrap)return;wrap.innerHTML=MIC_SEATS.map(seat=>{const occupied=Object.values(voiceRoomMembers||{}).some(m=>Number(m.seat)===seat.id);const mine=voiceRoomMembers[currentUser?.uid]?.seat===seat.id;const locked=Number(currentProfile.level||1)<seat.level;return `<button class="mic-seat ${occupied?'occupied':''} ${mine?'selected':''}" type="button" data-seat="${seat.id}" ${locked||(!mine&&occupied)?'disabled':''}><b>🎙️ ${seat.id}</b><strong>${seat.label}</strong><small>${locked?`يفتح مستوى ${seat.level}`:seat.feature}</small></button>`;}).join('');}
function renderVoiceParticipants() {
  const wrap = $('voiceParticipants'); if (!wrap) return;
  renderMicSeats();
  const entries = Object.entries(voiceRoomMembers || {}).sort((a,b)=>Number(a[1].seat||99)-Number(b[1].seat||99)).slice(0, 6);
  if (!entries.length) { wrap.innerHTML = '<div class="voice-empty">لا يوجد أعضاء على المايك حاليًا.</div>'; return; }
  wrap.innerHTML = entries.map(([uid, member]) => {
    const isMe = uid === currentUser?.uid, speaking = !!member.speaking && !member.muted;
    const label = isMe ? `${member.name || 'أنت'} (أنت)` : (member.name || 'عضو'); const seat=MIC_SEATS.find(x=>x.id===Number(member.seat)); const seatTitle=seat?.label||'متحدث';
    const volume=Number(localStorage.getItem(`wesam_voice_volume_${activeRoomId}_${uid}`)??100);
    return `<div class="voice-tile ${speaking ? 'speaking' : ''} ${isMe ? 'is-me' : ''} ${Number(member.seat)>=5?'vip-speaker':''} ${Number(member.seat)===6?'legend-speaker':''}"><span class="voice-avatar"><img src="${safeText(member.avatar||avatarUrl(AVATAR_SEEDS[0]))}" alt=""></span><strong>${safeText(label)}</strong><small>${safeText(seatTitle)} • ${member.muted ? 'الميكروفون مغلق' : (speaking ? 'يتحدث الآن' : 'على المايك')}</small>${!isMe?`<label class="voice-volume" title="مستوى صوت هذا المتحدث">🔉 <input type="range" min="0" max="100" value="${volume}" data-voice-volume="${safeText(uid)}" aria-label="مستوى صوت ${safeText(label)}"></label><button class="voice-mute-one" type="button" data-voice-mute="${safeText(uid)}">${volume===0?'تشغيل':'كتم'}</button>`:''}</div>`;
  }).join('');
  wrap.querySelectorAll('[data-voice-volume]').forEach(slider=>slider.addEventListener('input',()=>{const uid=slider.dataset.voiceVolume,value=Math.max(0,Math.min(100,Number(slider.value)));localStorage.setItem(`wesam_voice_volume_${activeRoomId}_${uid}`,String(value));const audio=document.getElementById(`voice-${uid}`);if(audio)audio.volume=value/100;const mute=wrap.querySelector(`[data-voice-mute="${uid}"]`);if(mute)mute.textContent=value===0?'تشغيل':'كتم';}));
  wrap.querySelectorAll('[data-voice-mute]').forEach(button=>button.addEventListener('click',()=>{const uid=button.dataset.voiceMute,slider=wrap.querySelector(`[data-voice-volume="${uid}"]`);if(!slider)return;slider.value=Number(slider.value)>0?0:100;slider.dispatchEvent(new Event('input',{bubbles:true}));}));
}
async function joinVoiceRoom(roomId, seatNumber=1) {
  const button = $('voiceRoomBtn');
  if (!currentUser || !roomId) return toast('ادخل غرفة أولاً.');
  try{const [controlSnap,roomControlSnap]=await Promise.all([get(ref(db,'adminSettings/global')),get(ref(db,`roomSettings/${roomId}`))]);const control=controlSnap.val()||{},roomControl=roomControlSnap.val()||{};if(control.micEnabled===false||roomControl.micEnabled===false)return toast('الإدارة أوقفت المايك في هذه الغرفة أو على مستوى الموقع.');}catch(err){return toast('تعذر التحقق من صلاحية المايك: '+friendlyError(err));}
  const seatRule=MIC_SEATS.find(x=>x.id===Number(seatNumber));if(!seatRule||Number(currentProfile.level||1)<seatRule.level)return toast(`المايك ده يفتح عند المستوى ${seatRule?.level||1}.`);
  if(Object.keys(voiceRoomMembers||{}).filter(uid=>uid!==currentUser.uid).length>=6)return toast('اكتملت مقاعد الصوت الستة.');if(Object.entries(voiceRoomMembers||{}).some(([uid,m])=>uid!==currentUser.uid&&Number(m.seat)===Number(seatNumber)))return toast('المقعد ده مشغول، اختار مايك تاني.');
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) return toast('الميكروفون يحتاج فتح الموقع عبر HTTPS والسماح بالوصول إليه.');
  if (!window.RTCPeerConnection) return toast('المتصفح لا يدعم الاتصال الصوتي المباشر.');
  if (button) { button.disabled = true; button.textContent = '⏳ اطلب إذن الميكروفون...'; }
  try {
    // لا ننتظر جلب الملف الشخصي من Firebase؛ الاسم مخزن محليًا بعد تسجيل الدخول.
    const audioConstraints={echoCancellation:true,noiseSuppression:true,autoGainControl:true};
    voiceStream = await navigator.mediaDevices.getUserMedia({audio:audioConstraints,video:false});
    voiceMuted = false;
    const me = currentUser.uid, myRef = ref(db, `voiceRooms/${roomId}/${me}`);
    // حضور الغرفة تم تسجيله عند فتحها؛ لا نكرر الكتابة حتى لا نبطئ تشغيل المايك.
    if (!activeRoomPresenceRef) throw new Error('يجب إعادة فتح الغرفة قبل تشغيل المايك.');
    // Existing peer links already negotiate send/receive audio; attach the microphone without reconnecting.
    await Promise.all(Object.values(voicePeers).map(async pc=>{const sender=pc.getTransceivers().find(t=>t.receiver?.track?.kind==='audio')?.sender;if(sender)await sender.replaceTrack(voiceStream.getAudioTracks()[0]);}));
    await onDisconnect(myRef).remove();
    await set(myRef, {name:currentProfile.name || currentUser.displayName || 'عضو',avatar:currentProfile.avatar||avatarUrl(AVATAR_SEEDS[0]),joinedAt:Date.now(),muted:false,speaking:false,seat:Number(seatNumber),level:Number(currentProfile.level||1),title:currentProfile.title||''});
    voiceRoomId = roomId;
    if (button) button.textContent = '🔴 مغادرة الصوت';
    $('voiceMuteBtn').classList.remove('hidden'); $('voiceMuteBtn').textContent = 'إيقاف المايك';
    startSpeakingDetector(myRef);
    trackTaskAction('voice').catch(()=>{});toast('دخلت غرفة الصوت. اتكلم وسيظهر إطار مضيء حول اسمك.');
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
    voiceAnalyser = voiceAudioContext.createAnalyser(); voiceAnalyser.fftSize = 512; voiceAnalyser.smoothingTimeConstant = 0.35; source.connect(voiceAnalyser);
    const data = new Uint8Array(voiceAnalyser.fftSize);
    const check = () => {
      if (!voiceStream || !voiceAnalyser) return;
      voiceAnalyser.getByteTimeDomainData(data);
      let sum = 0; for (let i=0;i<data.length;i++) { const v=(data[i]-128)/128; sum += v*v; }
      const rms = Math.sqrt(sum / data.length);
      const threshold = lastLocalSpeaking ? 0.009 : 0.014; const speaking = !voiceMuted && rms > threshold;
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
  if (activeRoomId !== roomId || peerUid === currentUser?.uid || voicePeers[peerUid]) return;
  const pc = new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'},{urls:'stun:stun.cloudflare.com:3478'}],iceCandidatePoolSize:4,bundlePolicy:'max-bundle'});
  voicePeers[peerUid] = pc;
  const audioTransceiver=pc.addTransceiver('audio',{direction:'sendrecv'});
  const localTrack=voiceStream?.getAudioTracks()?.[0]||null;
  if(localTrack) await audioTransceiver.sender.replaceTrack(localTrack);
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
    audio.srcObject = event.streams?.[0] || new MediaStream([event.track]); audio.muted=remoteAudioMuted; audio.volume=Math.max(0,Math.min(1,Number(localStorage.getItem(`wesam_voice_volume_${roomId}_${peerUid}`)??100)/100)); audio.play().catch(() => {const button=$('voiceListenMuteBtn');if(button)button.textContent='🔊 تشغيل صوت الغرفة';toast('المتصفح منع التشغيل التلقائي؛ اضغط زر تشغيل صوت الغرفة.');});
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed') { console.warn('Voice peer state:', peerUid, pc.connectionState); if(activeRoomId===roomId)toast('اتصال الصوت مع أحد الأعضاء فشل؛ بعض شبكات الهاتف تحتاج خادم TURN وسيط.'); }
    else if (pc.connectionState === 'connected') console.info('Voice connected:', peerUid);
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
  voiceListeners.push(off); voicePeerOffs[peerUid]=off;
  if (currentUser.uid < peerUid) {
    const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
    await set(ref(db, `${base}/offer`), {type:offer.type,sdp:offer.sdp});
  }
}
async function leaveVoiceRoom() {
  cancelAnimationFrame(voiceMeterFrame); voiceMeterFrame = 0;
  // Stop transmitting, but preserve receive-only links while the user remains inside the room.
  await Promise.all(Object.values(voicePeers).map(async pc=>{
    const audioSender=pc.getSenders().find(sender=>sender.track?.kind==='audio') || pc.getTransceivers().find(t=>t.receiver?.track?.kind==='audio')?.sender;
    if(audioSender)try{await audioSender.replaceTrack(null);}catch(_){}
  }));
  if (voiceStream) { voiceStream.getTracks().forEach(track => track.stop()); voiceStream = null; }
  if (voiceAudioContext) { try { await voiceAudioContext.close(); } catch (_) {} voiceAudioContext = null; }
  const oldRoom = voiceRoomId; voiceRoomId = null; voiceMuted = false; lastLocalSpeaking = false;
  if (oldRoom && currentUser) await remove(ref(db, `voiceRooms/${oldRoom}/${currentUser.uid}`)).catch(()=>{});
  if ($('voiceRoomBtn')) { $('voiceRoomBtn').disabled = false; $('voiceRoomBtn').textContent = '🎙️ تشغيل المايك'; }
  if ($('voiceMuteBtn')) $('voiceMuteBtn').classList.add('hidden');
  if (activeRoomId) setTimeout(()=>syncVoicePeers(activeRoomId),160);
}

function loadProfile(){
  if(!currentUser||currentUser.offlineOnly){currentProfile=localCacheGet(`profile_${currentUser?.uid}`,currentProfile||{});}
  const fields={profileName:currentProfile.name||currentUser?.displayName||'',profileBio:currentProfile.bio||'',profileColor:currentProfile.nameColor||'#d6ad55',profileTitle:currentProfile.title||'',profileNameEffect:currentProfile.nameEffect||'plain',profileAge:currentProfile.age||'',profileGender:currentProfile.gender||'غير محدد',profilePersonality:currentProfile.personality||'غير محددة'};
  Object.entries(fields).forEach(([id,value])=>{const el=$(id);if(el)el.value=value;});
  const avatar=currentProfile.avatar||avatarUrl(AVATAR_SEEDS[0]);const preview=$('profileAvatarPreview');if(preview){preview.classList.add('royal-owner-avatar');preview.classList.toggle('legend-avatar-active',avatar===HORROR_AVATAR);preview.src=avatar;preview.onerror=()=>{preview.src=avatarUrl(AVATAR_SEEDS[0]);};}
  if($('profileLevelInfo'))$('profileLevelInfo').textContent=`المستوى ${Number(currentProfile.level||1)} • ${Number(currentProfile.coins||0)} نقطة`;
  if($('profileLastSeen'))$('profileLastSeen').textContent=presenceLabel(currentUser.uid,{online:true});
  if($('profileUserId'))$('profileUserId').textContent=`كود العضو: ${currentProfile.userCode||'—'}`;
  renderAvatarChoices();const bg=localStorage.getItem(`wesam_chat_bg_${currentUser.uid}`)||'';applyChatBackground(bg);
}
function renderAvatarChoices(){const wrap=$('avatarChoices');if(!wrap)return;wrap.innerHTML=AVATAR_SEEDS.map((seed,i)=>`<button type="button" class="avatar-choice ${currentProfile.avatar===avatarUrl(seed)?'selected':''}" data-avatar="${i}" title="شخصية أنمي ${i+1}"><img src="${avatarUrl(seed)}" alt="شخصية ${i+1}"></button>`).join('')+`<button type="button" class="avatar-choice horror-avatar" data-horror-avatar title="الصورة الملكية"><img src="${HORROR_AVATAR}" alt="الصورة الملكية"></button><button type="button" class="avatar-choice horror-avatar" data-royal-avatar title="الصورة الإمبراطورية"><img src="${ROYAL_AVATAR}" alt="الصورة الإمبراطورية"></button>`;
  wrap.querySelectorAll('[data-avatar]').forEach(btn=>btn.addEventListener('click',()=>{const index=Number(btn.dataset.avatar),url=avatarUrl(AVATAR_SEEDS[index]);if(index>=4&&!hasFreeStoreAccess()&&!(currentProfile.ownedAvatars||[]).includes(url))return toast('الصورة دي بتتفتح من المتجر.');currentProfile.avatar=url;$('profileAvatarPreview').src=url;$('profileAvatarPreview').classList.toggle('legend-avatar-active',url===HORROR_AVATAR);saveAvatarChoice(url);}));
  wrap.querySelector('[data-royal-avatar]')?.addEventListener('click',()=>{if(!currentProfile.royalAvatarOwned&&!hasFreeStoreAccess())return toast('الصورة الإمبراطورية سعرها 1500 نقطة في المتجر.');currentProfile.avatar=ROYAL_AVATAR;$('profileAvatarPreview').src=ROYAL_AVATAR;saveAvatarChoice(ROYAL_AVATAR);});wrap.querySelector('[data-horror-avatar]')?.addEventListener('click',()=>{if(!currentProfile.horrorAvatarOwned&&!hasFreeStoreAccess())return toast('الصورة الملكية سعرها 1000 نقطة في المتجر.');currentProfile.avatar=HORROR_AVATAR;$('profileAvatarPreview').src=HORROR_AVATAR;$('profileAvatarPreview').classList.add('legend-avatar-active');saveAvatarChoice(HORROR_AVATAR);});
}
async function saveAvatarChoice(url){try{await update(ref(db,`users/${currentUser.uid}`),{avatar:url});currentProfile.avatar=url;localCacheSet(`profile_${currentUser.uid}`,currentProfile);await update(ref(db,`publicProfiles/${currentUser.uid}`),makePublicProfile(currentProfile));toast('تم تغيير الصورة الشخصية.');renderAvatarChoices();}catch(err){toast(friendlyError(err));}}
$('chatBackgroundFile').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;if(!file.type.startsWith('image/'))return toast('اختار صورة فقط.');if(file.size>1500000)return toast('حجم الخلفية لازم يكون أقل من 1.5 ميجابايت.');const reader=new FileReader();reader.onload=()=>{localStorage.setItem(`wesam_chat_bg_${currentUser.uid}`,reader.result);applyChatBackground(reader.result);toast('تم حفظ خلفية الدردشة على هذا الجهاز.');};reader.readAsDataURL(file);});
$('clearChatBackground').addEventListener('click',()=>{localStorage.removeItem(`wesam_chat_bg_${currentUser.uid}`);applyChatBackground('');toast('تمت إزالة الخلفية.');});
function applyChatBackground(value){document.documentElement.style.setProperty('--chat-wallpaper',value?`url("${value}")`:'none');}
$('profileForm').addEventListener('submit',async e=>{e.preventDefault();const name=clean($('profileName').value),bio=clean($('profileBio').value),nameColor=$('profileColor').value,title=$('profileTitle').value,nameEffect=$('profileNameEffect').value,age=Math.max(0,Math.min(100,Number($('profileAge').value)||0)),gender=$('profileGender').value,personality=$('profilePersonality').value;if(!name)return toast('اكتب اسم العرض.');
 const oldKey=currentProfile.nameKey||normalizeNameKey(currentProfile.name),nameKey=normalizeNameKey(name);let newlyReserved=false;
 try{if(name.length>24)throw new Error('اسم العرض لا يزيد عن 24 حرفًا.');const blocked=await get(ref(db,`blockedNames/${nameKey}`));if(blocked.exists())throw new Error('الاسم ده محظور؛ اختار اسمًا آخر.');await assertUniqueDisplayName(nameKey,currentUser.uid,name);const chosenEffect=$('profileNameEffect').value;if(chosenEffect!=='plain'&&chosenEffect!==currentProfile.nameEffect&&!(currentProfile.ownedNameEffects||[]).includes(chosenEffect))throw new Error('اشترِ تأثير الاسم من المتجر قبل تفعيله.');if(nameKey!==oldKey){await reserveUniqueName(nameKey,currentUser.uid);newlyReserved=true;}else await reserveUniqueName(nameKey,currentUser.uid);await update(ref(db,`users/${currentUser.uid}`),{name,nameKey,bio,nameColor,title,nameEffect,age,gender,personality});await updateProfile(currentUser,{displayName:name});currentProfile={...currentProfile,name,nameKey,bio,nameColor,title,nameEffect,age,gender,personality};trackTaskAction('profile').catch(()=>{});localCacheSet(`profile_${currentUser.uid}`,currentProfile);await set(ref(db,`publicProfiles/${currentUser.uid}`),makePublicProfile(currentProfile));if(oldKey&&oldKey!==nameKey)await releaseReservedName(oldKey,currentUser.uid);updateHeaderAndProgress();toast('تم حفظ بيانات حسابك. كود العضوية ثابت لا يتغير.');
 }catch(err){if(newlyReserved)await releaseReservedName(nameKey,currentUser.uid).catch(()=>{});toast(friendlyError(err));}
});

// المتجر: 16 قالبًا لونيًا، 50 صورة شخصية، زخارف أسماء، والصورة الأسطورية النادرة.
function renderStore(){const wrap=$('storeContent');if(!wrap)return;$('storeBalance').textContent=`${Number(currentProfile.coins||0)} نقطة`;
 const themes=THEMES.map(t=>`<button class="store-item theme-item" data-theme-buy="${t.id}"><span class="theme-swatch" style="--sw1:${t.colors[0]};--sw2:${t.colors[1]};--sw3:${t.colors[2]}"></span><b>${t.name}</b><small>${currentProfile.theme===t.id?'مفعّل':'تفعيل مجانًا'}</small></button>`).join('');
 const effects=[['shine','اسم بريق لامع',50,'لمعة ذهبية متحركة'],['gradient','اسم متدرج',100,'ألوان متحركة داخل الشات'],['neon','اسم نيون',150,'توهج قوي حول الاسم'],['crown','اسم متوج',250,'تاج وبريق أسطوري']].map(([id,name,cost,desc])=>{const owned=(currentProfile.ownedNameEffects||[]).includes(id);return `<button class="store-item" data-effect="${id}"><b class="name-effect-${id}">${name}</b><small>${desc}</small><strong>${owned?'مملوك':`${cost} نقطة`}</strong></button>`;}).join('');
 const avatars=AVATAR_SEEDS.map((seed,i)=>{const url=avatarUrl(seed),price=AVATAR_PRICES[i],owned=i<4||(currentProfile.ownedAvatars||[]).includes(url)||hasFreeStoreAccess();return `<button class="store-item avatar-store-item" data-buy-avatar="${i}"><img src="${url}" alt="أنمي ${i+1}"><b>شخصية أنمي ${i+1}</b><strong>${owned?'مملوكة':`${price} نقطة`}</strong></button>`;}).join('');
 const decorations=NAME_DECORATIONS.map(item=>{const owned=hasFreeStoreAccess()||(currentProfile.ownedDecorations||[]).includes(item.id);const active=currentProfile.nameDecoration===item.id;return `<button class="store-item decoration-item" data-decoration="${item.id}"><b>${item.label} ${item.name}</b><strong>${active?'مفعّلة':owned?'مملوكة':`${item.cost} نقطة`}</strong></button>`;}).join('');
 wrap.innerHTML=`<section class="store-section promo-section"><div><h3>🎁 كود الهدية</h3><p>اكتب كود الهدية مرة واحدة لفتح المتجر بالكامل والحصول على 500 نقطة.</p></div><div class="promo-entry"><input id="promoCodeInput" inputmode="numeric" maxlength="16" placeholder="كود الهدية"><button class="primary" id="redeemPromoBtn" type="button">تفعيل الكود</button></div><small>${currentProfile.promo123556678Used?'تم استخدام كود الهدية على هذا الحساب.':''}</small></section><section class="store-section"><div class="store-section-head"><div><h3>🎨 الثيمات المتحركة</h3><small>اختار شكل الشات من 16 قالبًا لونيًا متنوعًا.</small></div><b>${THEMES.length} قالبًا</b></div><div class="store-grid theme-grid">${themes}</div></section><section class="store-section"><div class="store-section-head"><div><h3>✨ مؤثرات الأسماء والألقاب</h3><small>اسمك يلمع ويتحرك ويظهر تحت اسمك لقبك.</small></div></div><div class="store-grid">${effects}</div></section><section class="store-section"><div class="store-section-head"><div><h3>✨ زخرفة الأسماء</h3><small>زخارف تُشترى بالنقاط وتظهر حول اسمك في الرسائل.</small></div></div><div class="store-grid">${decorations}</div></section><section class="store-section"><div class="store-section-head"><div><h3>🖼️ صور شخصيات أنمي</h3><small>50 صورة كرتونية متنوعة قابلة للاختيار والشراء.</small></div><b>50 صورة</b></div><div class="store-grid avatar-store-grid">${avatars}<button class="store-item avatar-store-item nightmare-item" data-buy-horror><img src="${HORROR_AVATAR}" alt="الصورة الملكية"><b>الصورة الملكية • 1000 نقطة</b><strong>${currentProfile.horrorAvatarOwned?'مملوكة':hasFreeStoreAccess()?'مجانية بالكود':'1000 نقطة'}</strong></button><button class="store-item avatar-store-item" data-buy-royal><img src="${ROYAL_AVATAR}" alt="الصورة الإمبراطورية"><b>الصورة الإمبراطورية • 1500 نقطة</b><strong>${currentProfile.royalAvatarOwned?'مملوكة':hasFreeStoreAccess()?'مجانية بالكود':'1500 نقطة'}</strong></button></div></section><section class="store-section sticker-pack-card"><div><h3>🤣 باقة 200 ملصق متحرك مضحك</h3><p>وجوه وتعليقات مضحكة بحركات متنوعة داخل الشات.</p><b>${currentProfile.stickerPackUnlocked||hasFreeStoreAccess()?'الباقة مفتوحة عندك':'150 نقطة لفتح الباقة'}</b></div><button class="primary" id="buyStickerPackBtn" ${currentProfile.stickerPackUnlocked||hasFreeStoreAccess()?'disabled':''}>${currentProfile.stickerPackUnlocked||hasFreeStoreAccess()?'تم الفتح':'فتح الباقة'}</button></section>`;
 wrap.querySelectorAll('[data-theme-buy]').forEach(btn=>btn.addEventListener('click',async()=>{const id=btn.dataset.themeBuy;currentProfile.theme=id;applyTheme(id);await persistProfilePatch({theme:id});renderStore();}));
 wrap.querySelectorAll('[data-effect]').forEach(btn=>btn.addEventListener('click',()=>purchaseEffect(btn.dataset.effect)));
 wrap.querySelectorAll('[data-buy-avatar]').forEach(btn=>btn.addEventListener('click',()=>purchaseAvatar(Number(btn.dataset.buyAvatar))));
 wrap.querySelector('[data-buy-horror]')?.addEventListener('click',purchaseHorrorAvatar);wrap.querySelector('[data-buy-royal]')?.addEventListener('click',purchaseRoyalAvatar);wrap.querySelector('#buyStickerPackBtn')?.addEventListener('click',buyStickerPack);wrap.querySelectorAll('[data-decoration]').forEach(btn=>btn.addEventListener('click',()=>purchaseDecoration(btn.dataset.decoration)));wrap.querySelector('#redeemPromoBtn')?.addEventListener('click',redeemPromoCode);
}
async function persistProfilePatch(patch){try{await update(ref(db,`users/${currentUser.uid}`),patch);currentProfile={...currentProfile,...patch};localCacheSet(`profile_${currentUser.uid}`,currentProfile);updateHeaderAndProgress();if(('nameEffect'in patch)||('title'in patch)||('nameColor'in patch)||('avatar'in patch)||('nameDecoration'in patch)){await update(ref(db,`publicProfiles/${currentUser.uid}`),makePublicProfile(currentProfile)).catch(()=>{});}return true;}catch(err){toast(friendlyError(err));return false;}}
async function spendCoins(cost){const coins=Number(currentProfile.coins||0);if(coins<cost){toast(`رصيدك غير كافٍ. تحتاج ${cost-coins} نقطة إضافية.`);return false;}const next=coins-cost;const saved=await persistProfilePatch({coins:next});if(saved){currentProfile.coins=next;renderStore();return true;}return false;}
async function purchaseEffect(id){const costs={shine:50,gradient:100,neon:150,crown:250},owned=[...(currentProfile.ownedNameEffects||[])],coins=Number(currentProfile.coins||0),cost=costs[id];if(hasFreeStoreAccess()){if(!owned.includes(id))owned.push(id);const ok=await persistProfilePatch({ownedNameEffects:owned,nameEffect:id});if(ok){$('profileNameEffect').value=id;renderStore();}return;}if(owned.includes(id)){const ok=await persistProfilePatch({nameEffect:id});if(ok){$('profileNameEffect').value=id;renderStore();}return;}if(coins<cost)return toast(`تحتاج ${cost-coins} نقطة إضافية.`);owned.push(id);const ok=await persistProfilePatch({coins:coins-cost,ownedNameEffects:owned,nameEffect:id});if(ok){$('profileNameEffect').value=id;toast('تم شراء تأثير الاسم وتفعيله.');renderStore();}}
async function purchaseAvatar(index){const url=avatarUrl(AVATAR_SEEDS[index]),cost=AVATAR_PRICES[index]||0;if(index<4||hasFreeStoreAccess()||(currentProfile.ownedAvatars||[]).includes(url)){currentProfile.avatar=url;await saveAvatarChoice(url);return;}const coins=Number(currentProfile.coins||0);if(coins<cost)return toast(`تحتاج ${cost} نقطة لشراء الصورة.`);const owned=[...(currentProfile.ownedAvatars||[]),url];const ok=await persistProfilePatch({coins:coins-cost,ownedAvatars:owned,avatar:url});if(ok){await update(ref(db,`publicProfiles/${currentUser.uid}`),{avatar:url});renderStore();toast('تم شراء الصورة وتفعيلها.');}}
async function purchaseHorrorAvatar(){if(!hasFreeStoreAccess()&&Number(currentProfile.level||1)<20)return toast('الصورة المرعبة الخاصة تُفتح من المستوى 20.');if(currentProfile.horrorAvatarOwned){await saveAvatarChoice(HORROR_AVATAR);return;}const free=hasFreeStoreAccess(),coins=Number(currentProfile.coins||0);if(!free&&coins<1000)return toast('تحتاج 1000 نقطة لشراء الصورة المرعبة.');const patch={horrorAvatarOwned:true,avatar:HORROR_AVATAR};if(!free)patch.coins=coins-1000;const ok=await persistProfilePatch(patch);if(ok){await update(ref(db,`publicProfiles/${currentUser.uid}`),makePublicProfile(currentProfile));renderStore();renderAvatarChoices();toast(free?'تم فتح الصورة المرعبة مجانًا بكود الهدية.':'مبروك! حصلت على الصورة الأسطورية المرعبة.');}}
async function buyStickerPack(){if(currentProfile.stickerPackUnlocked||hasFreeStoreAccess())return;const coins=Number(currentProfile.coins||0);if(coins<150)return toast('تحتاج 150 نقطة لفتح الباقة.');const ok=await persistProfilePatch({coins:coins-150,stickerPackUnlocked:true});if(ok){refreshStickerPickers();renderStore();toast('اتفتحت لك باقة الـ200 ملصق.');}}

async function purchaseDecoration(id){const item=NAME_DECORATIONS.find(x=>x.id===id);if(!item)return;const owned=[...(currentProfile.ownedDecorations||[])];if(!owned.includes(id)&&!hasFreeStoreAccess()){if(Number(currentProfile.coins||0)<item.cost)return toast(`تحتاج ${item.cost} نقطة لشراء الزخرفة.`);owned.push(id);const saved=await persistProfilePatch({coins:Number(currentProfile.coins||0)-item.cost,ownedDecorations:owned,nameDecoration:id});if(!saved)return;}else{if(!owned.includes(id))owned.push(id);await persistProfilePatch({ownedDecorations:owned,nameDecoration:id});}currentProfile.nameDecoration=id;renderStore();toast('تم تفعيل زخرفة الاسم.');}
async function purchaseRoyalAvatar(){const cost=1500;if(currentProfile.royalAvatarOwned||hasFreeStoreAccess()){currentProfile.avatar=ROYAL_AVATAR;await saveAvatarChoice(ROYAL_AVATAR);return;}if(Number(currentProfile.coins||0)<cost)return toast('تحتاج 1500 نقطة لشراء الصورة الإمبراطورية.');const owned=[...(currentProfile.ownedAvatars||[]),ROYAL_AVATAR];const ok=await persistProfilePatch({coins:Number(currentProfile.coins||0)-cost,ownedAvatars:owned,royalAvatarOwned:true,avatar:ROYAL_AVATAR});if(ok){await update(ref(db,`publicProfiles/${currentUser.uid}`),{avatar:ROYAL_AVATAR});renderStore();toast('تم شراء الصورة الإمبراطورية.');}}
async function redeemPromoCode(){const input=$('promoCodeInput'),button=$('redeemPromoBtn');if(!input||!button)return;if(clean(input.value)!=='123556678')return toast('كود الهدية غير صحيح.');if(!currentUser||currentUser.offlineOnly)return toast('اتصل بالإنترنت لتفعيل كود الهدية.');button.disabled=true;try{const userRef=ref(db,`users/${currentUser.uid}`);const fresh=await get(userRef);const freshProfile=fresh.val()||{};const hasPriorGift=freshProfile.freeStoreAccess===true||freshProfile.stickerPackUnlocked===true||!!freshProfile.promo123556678ClaimedAt;if(freshProfile.promo123556678Used===true&&!hasPriorGift){await update(userRef,{promo123556678Used:false});freshProfile.promo123556678Used=false;}if(freshProfile.promo123556678Used===true&&hasPriorGift){currentProfile={...currentProfile,...freshProfile,promo123556678Used:true};localCacheSet(`profile_${currentUser.uid}`,currentProfile);return toast('الحساب يحتوي بالفعل على علامة ومزايا الهدية؛ لم أكرر منح المكافأة.');}const result=await runTransaction(userRef,current=>{const base=current||freshProfile||currentProfile||{};const priorReward=base.freeStoreAccess===true||base.stickerPackUnlocked===true||!!base.promo123556678ClaimedAt;if(base.promo123556678Used===true&&priorReward)return;const ownedAvatars=AVATAR_SEEDS.map(avatarUrl);return {...base,uid:currentUser.uid,coins:Number(base.coins??currentProfile.coins??0)+500,promo123556678Used:true,promo123556678ClaimedAt:Date.now(),freeStoreAccess:true,stickerPackUnlocked:true,ownedAvatars,ownedNameEffects:['shine','gradient','neon','crown'],ownedDecorations:NAME_DECORATIONS.map(x=>x.id)};});if(!result.committed)return toast('الكود مسجل كمستخدم في بيانات الحساب على Firebase؛ لم أضف المكافأة مرة ثانية.');currentProfile={...currentProfile,...result.snapshot.val(),promo123556678Used:true};localCacheSet(`profile_${currentUser.uid}`,currentProfile);await update(ref(db,`publicProfiles/${currentUser.uid}`),makePublicProfile(currentProfile)).catch(()=>{});updateHeaderAndProgress();renderStore();refreshStickerPickers();renderAvatarChoices();toast('🎉 مبروك! اتفعل المتجر بالكامل واتضاف 500 نقطة مرة واحدة.');}catch(err){toast('تعذر تفعيل الكود: '+friendlyError(err));}finally{button.disabled=false;}}

function showWelcomeOnce(){if(welcomeDialogShown)return;const dialog=$('welcomeDialog');if(!dialog)return;welcomeDialogShown=true;dialog.showModal();}
async function maybeShowWelcome(){if(!currentUser||currentUser.offlineOnly||welcomeDialogShown)return;if(currentProfile.welcomeSeenAt)return;showWelcomeOnce();try{const stamp=Date.now();await update(ref(db,`users/${currentUser.uid}`),{welcomeSeenAt:stamp});currentProfile.welcomeSeenAt=stamp;localCacheSet(`profile_${currentUser.uid}`,currentProfile);}catch(err){console.warn('Welcome flag:',err);}}
$('closeWelcomeDialog')?.addEventListener('click',()=>{$('welcomeDialog').close();});

// المهام اليومية ونقاطها؛ احتساب الرسائل يتم بعد نجاح حفظها فقط.
async function trackTaskAction(key,detail=''){
 if(!currentUser||currentUser.offlineOnly)return;const userRef=ref(db,`users/${currentUser.uid}`),today=dayKey();
 const result=await runTransaction(userRef,current=>{if(!current)return current;const all={...(current.taskStats||{})},stats={...(all[today]||{messages:0,reactions:0,rooms:[]})};if(key==='rooms'){const rooms=[...(stats.rooms||[])];if(detail&&!rooms.includes(detail))rooms.push(detail);stats.rooms=rooms;}else stats[key]=Number(stats[key]||0)+1;all[today]=stats;return {...current,taskStats:all};});
 if(result.committed){currentProfile={...currentProfile,...result.snapshot.val()};localCacheSet(`profile_${currentUser.uid}`,currentProfile);if(!$('tasksView')?.classList.contains('hidden'))renderTasks();}
}
const DAILY_TASKS=[{id:'messages',title:'صاحب الكلام',desc:'أرسل 5 رسائل محفوظة بنجاح.',target:5,reward:10},{id:'reactions',title:'صانع التفاعل',desc:'تفاعل مع 3 رسائل.',target:3,reward:10},{id:'rooms',title:'مستكشف الغرف',desc:'زر غرفتين مختلفتين.',target:2,reward:15},{id:'friends',title:'صانع الصحاب',desc:'أرسل طلب صداقة جديدًا.',target:1,reward:10},{id:'voice',title:'صوت المجتمع',desc:'استخدم المايك مرة واحدة.',target:1,reward:15},{id:'profile',title:'لمستك الخاصة',desc:'حدّث ملفك الشخصي اليوم.',target:1,reward:10}];
function currentTaskStats(){return currentProfile.taskStats?.[dayKey()]||{messages:0,reactions:0,rooms:[]};}
function renderTasks(){const wrap=$('tasksContent');if(!wrap)return;const stats=currentTaskStats(),claims=currentProfile.dailyTaskClaims?.[dayKey()]||{};const cards=DAILY_TASKS.map(task=>{const value=task.id==='rooms'?(stats.rooms||[]).length:Number(stats[task.id]||0),claimed=!!claims[task.id];return `<article class="task-card"><div><b>${task.title}</b><p>${task.desc}</p><small>${Math.min(value,task.target)} / ${task.target} • مكافأة ${task.reward} نقطة</small><div class="task-progress"><span style="width:${Math.min(100,value/task.target*100)}%"></span></div></div><button class="primary" type="button" data-claim-task="${task.id}" ${claimed||value<task.target?'disabled':''}>${claimed?'تم الاستلام':'استلام المكافأة'}</button></article>`;}).join('');const gameClaimed=!!currentProfile.gameClaims?.[dayKey()];wrap.innerHTML=`<section class="store-section"><div class="store-section-head"><div><h3>🎯 مهام اليوم</h3><small>تتجدد المهام يوميًا، والنقاط من التفاعل فقط دون شراء.</small></div></div><div class="task-list">${cards}</div></section><section class="store-section challenge-card"><div class="store-section-head"><div><h3>🧠 تحدي العقل السريع</h3><small>8 أسئلة حسابية سهلة، 90 ثانية، ومسموح بثلاثة أخطاء. مكافأة ${gameClaimed?'تم استلامها اليوم':'25 نقطة مرة واحدة يوميًا'}.</small></div></div><div id="challengeArea"><p id="challengeIntro">اختبر تركيزك وسرعتك في الحساب الذهني.</p><div class="challenge-status"><b id="challengeTimer">90 ثانية</b><span id="challengeProgress">8 أسئلة</span><span id="challengeMistakes">الأخطاء: 0/3</span></div><h3 id="challengeQuestion">جاهز للتحدي؟</h3><form id="challengeForm" class="challenge-form"><input id="challengeAnswer" type="number" inputmode="numeric" placeholder="اكتب الناتج" disabled required><button class="primary" id="challengeSubmit" type="submit" disabled>إجابة</button></form><button class="primary" id="startChallengeBtn" type="button">ابدأ التحدي</button></div></section>`;
 wrap.querySelectorAll('[data-claim-task]').forEach(btn=>btn.addEventListener('click',()=>claimDailyTask(btn.dataset.claimTask)));$('challengeForm').addEventListener('submit',submitChallenge);$('startChallengeBtn').addEventListener('click',startChallenge);}
async function claimDailyTask(id){const task=DAILY_TASKS.find(x=>x.id===id);if(!task)return;const stats=currentTaskStats(),value=id==='rooms'?(stats.rooms||[]).length:Number(stats[id]||0);if(value<task.target)return toast('لسه المهمة ما اكتملتش.');const userRef=ref(db,`users/${currentUser.uid}`),today=dayKey();try{const result=await runTransaction(userRef,current=>{if(!current)return current;const claims={...(current.dailyTaskClaims||{})},day={...(claims[today]||{})};if(day[id])return;day[id]=true;claims[today]=day;return {...current,coins:Number(current.coins||0)+task.reward,dailyTaskClaims:claims};});if(!result.committed)return toast('استلمت مكافأة المهمة دي قبل كده.');currentProfile={...currentProfile,...result.snapshot.val()};localCacheSet(`profile_${currentUser.uid}`,currentProfile);updateHeaderAndProgress();renderTasks();toast(`كسبت ${task.reward} نقطة!`);}catch(err){toast(friendlyError(err));}}
function makeChallengeQuestion(){
 const a=2+Math.floor(Math.random()*18),b=2+Math.floor(Math.random()*12),kind=Math.floor(Math.random()*3);
 if(kind===0)return{q:`${a} + ${b}`,a:a+b};
 if(kind===1){const x=Math.max(a,b),y=Math.min(a,b);return{q:`${x} − ${y}`,a:x-y};}
 const factor=1+Math.floor(Math.random()*5);return{q:`${a} × ${factor}`,a:a*factor};
}

function startChallenge(){if(challengeTimer)clearInterval(challengeTimer);challengeState={index:0,errors:0,remaining:90,questions:Array.from({length:8},makeChallengeQuestion)};$('challengeAnswer').disabled=false;$('challengeSubmit').disabled=false;$('startChallengeBtn').disabled=true;$('challengeIntro').textContent='أسئلة بسيطة؛ عندك 90 ثانية وثلاث محاولات إجمالًا.';renderChallengeQuestion();challengeTimer=setInterval(()=>{challengeState.remaining--;const t=$('challengeTimer');if(t)t.textContent=`${challengeState.remaining} ثانية`;if(challengeState.remaining<=0)endChallenge(false);},1000);}
function renderChallengeQuestion(){if(!challengeState)return;$('challengeQuestion').textContent=challengeState.questions[challengeState.index]?.q||'—';$('challengeProgress').textContent=`السؤال ${challengeState.index+1}/8`;$('challengeMistakes').textContent=`الأخطاء: ${challengeState.errors}/2`;$('challengeTimer').textContent=`${challengeState.remaining} ثانية`;$('challengeAnswer').value='';$('challengeAnswer').focus();}
async function submitChallenge(e){e.preventDefault();if(!challengeState)return;const answer=Number($('challengeAnswer').value),correct=challengeState.questions[challengeState.index].a;if(answer!==correct){challengeState.errors++;$('challengeMistakes').textContent=`الأخطاء: ${challengeState.errors}/2`;if(challengeState.errors>=3)return endChallenge(false);toast('إجابة غير صحيحة؛ حاول تركز في السؤال التالي.');return;}challengeState.index++;if(challengeState.index>=8)return endChallenge(true);renderChallengeQuestion();}
async function endChallenge(won){if(challengeTimer)clearInterval(challengeTimer);challengeTimer=null;$('challengeAnswer').disabled=true;$('challengeSubmit').disabled=true;$('startChallengeBtn').disabled=false;if(!won){challengeState=null;$('challengeQuestion').textContent='انتهى التحدي! حاول مرة أخرى.';return;}const userRef=ref(db,`users/${currentUser.uid}`),today=dayKey();try{const result=await runTransaction(userRef,current=>{if(!current)return current;const claims={...(current.gameClaims||{})};if(claims[today])return;claims[today]=true;return {...current,coins:Number(current.coins||0)+25,gameClaims:claims};});if(result.committed){currentProfile={...currentProfile,...result.snapshot.val()};localCacheSet(`profile_${currentUser.uid}`,currentProfile);updateHeaderAndProgress();$('challengeQuestion').textContent='🏆 ممتاز! خلصت العشر مسائل وكسبت 25 نقطة.';}else $('challengeQuestion').textContent='خلصت التحدي، لكنك استلمت مكافأته بالفعل اليوم.';renderTasks();}catch(err){$('challengeQuestion').textContent='اكتمل التحدي لكن تعذر حفظ المكافأة: '+friendlyError(err);}challengeState=null;}

// لوحة إدارة فعلية: الصلاحية تُقرأ من Firebase ولا تُمنح من كود في المتصفح.
$('devAccessBtn').addEventListener('click',async()=>{
 if(!currentUser||currentUser.offlineOnly)return toast('سجّل الدخول بالإنترنت لفتح لوحة الإدارة.');
 try{const [a,b]=await Promise.all([get(ref(db,`admins/${currentUser.uid}`)),get(ref(db,`adminAccess/${currentUser.uid}`))]);isAdmin=a.val()===true||b.val()===true;if(!isAdmin)return toast('الحساب غير مسجل كمدير في Firebase.');$('developerNav').classList.remove('hidden');showView('developer');}
 catch(err){toast('تعذر التحقق من صلاحية الإدارة: '+friendlyError(err));}
});
async function loadDeveloperPanel(){if(!currentUser||!isAdmin){$('developerSetup').classList.remove('hidden');$('developerControls').classList.add('hidden');return;}$('developerSetup').classList.add('hidden');$('developerControls').classList.remove('hidden');$('adminIndicator').textContent='مدير موثّق من Firebase';showAdminSubpanel('home');$('adminGlobalTheme').innerHTML=THEMES.map(t=>`<option value="${t.id}">${t.name}</option>`).join('');try{const flags=(await get(ref(db,'adminSettings/global'))).val()||{};$('adminMicEnabled').checked=flags.micEnabled!==false;$('adminMusicEnabled').checked=flags.musicEnabled!==false;if(flags.theme)$('adminGlobalTheme').value=flags.theme;if(Array.isArray(flags.micLevels))$('adminMicLevels').value=flags.micLevels.join(',');}catch(err){console.warn('Admin settings read:',err);}}
function showAdminSubpanel(panel){
  const home=$('adminHubHome'),rooms=$('adminRoomsPanel'),users=$('adminUsersPanel');
  home?.classList.toggle('hidden',panel!=='home');rooms?.classList.toggle('hidden',panel!=='rooms');users?.classList.toggle('hidden',panel!=='users');
}
async function loadAdminRooms(append=false){
  await requireAdmin();const list=$('adminRoomsList');if(!list)return;
  if(!append){adminRoomCursor=null;adminRoomHasMore=false;adminRoomRows={};list.innerHTML='<div class="empty-state">جاري تحميل الغرف...</div>';}
  try{
    let roomsQuery;
    if(append&&adminRoomCursor) roomsQuery=query(ref(db,'rooms'),orderByChild('createdAt'),endBefore(adminRoomCursor.createdAt,adminRoomCursor.id),limitToLast(60));
    else roomsQuery=query(ref(db,'rooms'),orderByChild('createdAt'),limitToLast(60));
    const [roomSnap,banSnap,settingsSnap]=await Promise.all([
      get(roomsQuery),get(ref(db,'roomBans')),get(ref(db,'roomSettings'))
    ]);
    const batch=roomSnap.val()||{};const batchEntries=[];roomSnap.forEach(child=>batchEntries.push([child.key,child.val()]));
    if(batchEntries.length){const [oldestId,oldestRoom]=batchEntries[0];adminRoomCursor={id:oldestId,createdAt:Number(oldestRoom?.createdAt||0)};adminRoomHasMore=batchEntries.length===60;}
    else if(append)adminRoomHasMore=false;
    adminRoomRows={...adminRoomRows,...batch};cachedRooms={...cachedRooms,...batch};localCacheSet('rooms',cachedRooms);
    const bans=banSnap.val()||{},settings=settingsSnap.val()||{};
    const entries=Object.entries(adminRoomRows).sort((a,b)=>Number(b[1]?.createdAt||0)-Number(a[1]?.createdAt||0)||a[0].localeCompare(b[0]));
    if(!entries.length){list.innerHTML='<div class="empty-state">لا توجد غرف مسجلة حاليًا.</div>';}
    else list.innerHTML=entries.map(([id,room])=>{
      const banned=bans[id]?.active===true||room.disabled===true,micOn=settings[id]?.micEnabled!==false;
      return `<article class="admin-room-card"><div class="admin-item-main"><div class="admin-item-symbol">◉</div><div><h3>${safeText(room.name||'غرفة بدون اسم')}</h3><small>معرّف: ${safeText(id)}</small><p>${safeText(room.description||'بدون وصف')} • المالك: ${safeText(room.createdBy||'—')}</p><span class="admin-state ${banned?'is-off':'is-on'}">${banned?'الغرفة محظورة':'الغرفة متاحة'}</span> <span class="admin-state ${micOn?'is-on':'is-off'}">${micOn?'المايك مسموح':'المايك موقوف'}</span></div></div><div class="admin-item-actions"><button class="${banned?'primary':'danger-btn'}" type="button" data-room-action="ban" data-room-id="${safeText(id)}">${banned?'إلغاء حظر الغرفة':'حظر الغرفة'}</button><button class="${micOn?'danger-btn':'primary'}" type="button" data-room-action="mic" data-room-id="${safeText(id)}">${micOn?'إيقاف المايك':'تشغيل المايك'}</button><button class="ghost" type="button" data-room-action="clear" data-room-id="${safeText(id)}">مسح الشات</button><button class="danger-btn" type="button" data-room-action="delete" data-room-id="${safeText(id)}">حذف نهائي</button></div></article>`;
    }).join('');
    $('adminRoomsLoadMore')?.classList.toggle('hidden',!adminRoomHasMore);
  }catch(err){list.innerHTML=`<div class="empty-state error-state">تعذر تحميل الغرف: ${safeText(friendlyError(err))}<br>راجع صلاحية استعلام rooms وقراءة roomBans وroomSettings في القواعد.</div>`;$('adminRoomsLoadMore')?.classList.add('hidden');}
}
async function setRoomBan(roomId,shouldBan){
  await requireAdmin();const room=cachedRooms[roomId];if(!room)throw new Error('الغرفة غير موجودة أو لم يتم تحميلها.');
  if(shouldBan){
    const patch={};patch[`roomBans/${roomId}`]={active:true,by:currentUser.uid,at:Date.now()};patch[`rooms/${roomId}/disabled`]=true;
    ['roomMemberships','roomPresence','voiceRooms','voiceSignals'].forEach(root=>patch[`${root}/${roomId}`]=null);
    await update(ref(db),patch);
    if(cachedRooms[roomId])cachedRooms[roomId].disabled=true;if(adminRoomRows[roomId])adminRoomRows[roomId].disabled=true;
    if(activeRoomId===roomId){if(voiceRoomId)await leaveVoiceRoom();cleanupRoomListeners();activeRoomId=null;leaveRoomScreen(true);}
    toast('تم حظر الغرفة ومنع دخول الأعضاء الجدد.');
  }else{
    const patch={};patch[`roomBans/${roomId}`]=null;patch[`rooms/${roomId}/disabled`]=false;await update(ref(db),patch);if(cachedRooms[roomId])cachedRooms[roomId].disabled=false;if(adminRoomRows[roomId])adminRoomRows[roomId].disabled=false;toast('تم إلغاء حظر الغرفة.');
  }
  await loadAdminRooms();renderRoomList();
}
async function setRoomMic(roomId,enabled){
  await requireAdmin();const old=(await get(ref(db,`roomSettings/${roomId}`))).val()||{};
  await set(ref(db,`roomSettings/${roomId}`),{...old,micEnabled:enabled,updatedAt:Date.now(),by:currentUser.uid});
  if(!enabled)await Promise.all([remove(ref(db,`voiceRooms/${roomId}`)),remove(ref(db,`voiceSignals/${roomId}`))]);
  toast(enabled?'تم تشغيل مايك الغرفة.':'تم إيقاف مايك الغرفة وإخراج المتحدثين الحاليين.');await loadAdminRooms();
}
async function clearAdminRoom(roomId){await requireAdmin();if(!confirm('مسح رسائل الغرفة وتفاعلاتها بالكامل مع الاحتفاظ بالغرفة؟'))return;await update(ref(db),{[`roomMessages/${roomId}`]:null,[`roomReactions/${roomId}`]:null});toast('تم مسح رسائل الغرفة.');}
async function deleteAdminRoom(roomId){await requireAdmin();const room=cachedRooms[roomId];if(!room)return;if(!confirm(`حذف غرفة «${room.name||roomId}» نهائيًا مع كل بياناتها؟ لا يمكن التراجع.`))return;const patch={};['rooms','roomMessages','roomReactions','roomPresence','roomMemberships','roomAdmins','voiceRooms','voiceSignals','roomMusic','roomSettings','roomBans'].forEach(root=>patch[`${root}/${roomId}`]=null);await update(ref(db),patch);if(activeRoomId===roomId){if(voiceRoomId)await leaveVoiceRoom();cleanupRoomListeners();activeRoomId=null;leaveRoomScreen(true);}delete cachedRooms[roomId];delete adminRoomRows[roomId];localCacheSet('rooms',cachedRooms);renderRoomList();toast('تم حذف الغرفة نهائيًا.');await loadAdminRooms();}
$('adminOpenRooms')?.addEventListener('click',()=>{showAdminSubpanel('rooms');loadAdminRooms();});
$('adminOpenUsers')?.addEventListener('click',()=>{showAdminSubpanel('users');loadAdminUsers(false);});
$('adminRoomsBack')?.addEventListener('click',()=>showAdminSubpanel('home'));
$('adminUsersBack')?.addEventListener('click',()=>showAdminSubpanel('home'));
$('adminRoomsRefresh')?.addEventListener('click',()=>loadAdminRooms(false));
$('adminRoomsLoadMore')?.addEventListener('click',()=>loadAdminRooms(true));
$('adminUsersRefresh')?.addEventListener('click',()=>loadAdminUsers(false));
$('adminUsersLoadMore')?.addEventListener('click',()=>loadAdminUsers(true));
$('adminRoomsList')?.addEventListener('click',async e=>{const button=e.target.closest('[data-room-action]');if(!button)return;const id=button.dataset.roomId,action=button.dataset.roomAction;button.disabled=true;try{if(action==='ban'){const banned=button.textContent.includes('إلغاء');await setRoomBan(id,!banned);}else if(action==='mic'){const enabled=button.textContent.includes('إيقاف');await setRoomMic(id,!enabled);}else if(action==='clear')await clearAdminRoom(id);else if(action==='delete')await deleteAdminRoom(id);}catch(err){toast('فشل تنفيذ إدارة الغرفة: '+friendlyError(err));}finally{button.disabled=false;}});
function adminUserCardHtml(uid,p,banned){return `<article class="admin-user-card" data-admin-user="${safeText(uid)}"><div class="admin-item-main"><img class="admin-user-avatar" src="${safeText(p.avatar||avatarUrl(AVATAR_SEEDS[0]))}" alt=""><div><h3>${safeText(p.name||'عضو')}</h3><small>الكود الثابت: ${safeText(p.userCode||'—')}</small><p>المستوى ${Number(p.level||1)} • ${Number(p.coins||0)} نقطة • UID: ${safeText(uid)}</p><span class="admin-state ${banned?'is-off':'is-on'}">${banned?'الحساب محظور':'الحساب نشط'}</span></div></div><div class="admin-account-tools"><label>المستوى الجديد<input type="number" min="1" max="999" value="${Math.max(1,Number(p.level||1))}" data-level-value></label><button class="primary" type="button" data-user-action="level">حفظ المستوى</button><button class="${banned?'primary':'danger-btn'}" type="button" data-user-action="ban">${banned?'فك الحظر':'حظر الحساب'}</button><button class="ghost" type="button" data-user-action="private">أطراف الخاص</button></div><div class="admin-private-peers hidden" data-private-peers></div></article>`;}
async function loadAdminUsers(append=false){
  await requireAdmin();const list=$('adminUsersList');if(!list)return;const term=clean($('adminUsersSearch')?.value||'');if(!append){adminAccountCursor=null;adminAccountHasMore=false;list.innerHTML='<div class="empty-state">جاري تحميل الحسابات...</div>';}
  try{
    const isCode=/^w-/i.test(term);let q;
    if(term){const key=isCode?term.toUpperCase():normalizeNameKey(term);const queries=isCode?[query(ref(db,'publicProfiles'),orderByChild('userCode'),startAt(key),endAt(key+'\uf8ff'),limitToFirst(100))]:[query(ref(db,'publicProfiles'),orderByChild('nameKey'),startAt(key),endAt(key+'\uf8ff'),limitToFirst(100)),query(ref(db,'publicProfiles'),orderByChild('name'),startAt(clean(term)),endAt(clean(term)+'\uf8ff'),limitToFirst(100))];const snapshots=await Promise.all(queries.map(get));const profiles=Object.assign({},...snapshots.map(snap=>snap.val()||{}));const bans=(await get(ref(db,'userBans'))).val()||{};const entries=Object.entries(profiles).filter(([,p])=>isCode?String(p.userCode||'').toUpperCase().startsWith(key):(normalizeNameKey(p.name).includes(key)||String(p.name||'').toLocaleLowerCase().startsWith(clean(term).toLocaleLowerCase())));const cards=entries.map(([uid,p])=>adminUserCardHtml(uid,p,!!bans[uid]&&bans[uid].active!==false)).join('');list.innerHTML=cards||'<div class="empty-state">لا توجد حسابات مطابقة للبحث.</div>';$('adminUsersLoadMore')?.classList.add('hidden');return;}
    else if(append&&adminAccountCursor)q=query(ref(db,'publicProfiles'),orderByChild('nameKey'),startAfter(adminAccountCursor.nameKey,adminAccountCursor.uid),limitToFirst(100));
    else q=query(ref(db,'publicProfiles'),orderByChild('nameKey'),limitToFirst(100));
    const [profilesSnap,bansSnap]=await Promise.all([get(q),get(ref(db,'userBans'))]);const profiles=profilesSnap.val()||{},bans=bansSnap.val()||{};const entries=[];profilesSnap.forEach(child=>entries.push([child.key,child.val()]));
    if(entries.length){const [uid,last]=entries[entries.length-1];if(!term)adminAccountCursor={uid,nameKey:last.nameKey??null};adminAccountHasMore=entries.length===100;}
    else if(!append)adminAccountHasMore=false;
    const html=entries.map(([uid,p])=>{const banned=bans[uid]?.active!==false&&!!bans[uid];return adminUserCardHtml(uid,p,banned);}).join('');
    if(!append)list.innerHTML=html||'<div class="empty-state">لا توجد حسابات مطابقة للبحث.</div>';else if(html)list.insertAdjacentHTML('beforeend',html);
    $('adminUsersLoadMore')?.classList.toggle('hidden',!adminAccountHasMore);
  }catch(err){if(!append)list.innerHTML=`<div class="empty-state error-state">تعذر تحميل الحسابات: ${safeText(friendlyError(err))}<br>تأكد من صلاحية الاستعلام في publicProfiles وuserBans.</div>`;toast('فشل تحميل حسابات الإدارة: '+friendlyError(err));}
}
$('adminUsersSearch')?.addEventListener('input',()=>{clearTimeout(adminAccountSearchTimer);adminAccountSearchTimer=setTimeout(()=>loadAdminUsers(false),280);});
async function loadAdminPrivatePeers(uid,card){
  await requireAdmin();const area=card.querySelector('[data-private-peers]');if(!area)return;area.classList.remove('hidden');area.innerHTML='<small>جاري تحميل أسماء أطراف المحادثات...</small>';
  try{const links=(await get(ref(db,`userChats/${uid}`))).val()||{};const ids=Object.keys(links).filter(id=>links[id]===true);if(!ids.length){area.innerHTML='<small>لا توجد محادثات خاصة مسجلة لهذا الحساب.</small>';return;}
    const rows=await Promise.all(ids.map(async chatId=>{const chat=(await get(ref(db,`privateChats/${chatId}`))).val();if(!chat)return null;const members=Object.keys(chat.members||{}).filter(memberUid=>memberUid!==uid&&chat.members[memberUid]===true);const peerUid=members[0];if(!peerUid)return null;const p=(await get(ref(db,`publicProfiles/${peerUid}`))).val()||{};return `<div class="admin-peer-row"><b>${safeText(p.name||'عضو')}</b><small>الكود: ${safeText(p.userCode||'—')} • ${safeText(peerUid)}</small><span>محادثة خاصة • ${timeText(chat.createdAt)}</span></div>`;}));
    const valid=rows.filter(Boolean);area.innerHTML=valid.length?`<b>أطراف المحادثات الخاصة (${valid.length})</b>${valid.join('')}`:'<small>لا توجد محادثات خاصة نشطة لهذا الحساب.</small>';
  }catch(err){area.innerHTML=`<small class="error-text">تعذر قراءة أطراف المحادثات: ${safeText(friendlyError(err))}</small>`;}
}
async function adminSetUserLevel(uid,level){
  await requireAdmin();
  const [userSnap,publicSnap]=await Promise.all([get(ref(db,`users/${uid}`)),get(ref(db,`publicProfiles/${uid}`))]);
  if(!userSnap.exists())throw new Error('بيانات الحساب الأساسية غير موجودة في users.');
  const user=userSnap.val()||{},oldPublic=publicSnap.val()||{};
  const name=String(user.name||oldPublic.name||'').trim();
  const nameKey=String(user.nameKey||oldPublic.nameKey||normalizeNameKey(name));
  if(!name||!nameKey)throw new Error('الحساب يحتاج استكمال الاسم قبل تعديل المستوى.');
  // Ensure legacy profiles have a reserved unique key before validating the public profile.
  if(!publicSnap.exists()||String(oldPublic.nameKey||'')!==nameKey){const indexSnap=await get(ref(db,`nameIndex/${nameKey}`));if(indexSnap.exists()&&indexSnap.val()!==uid)throw new Error('اسم الحساب متعارض مع حساب قديم؛ لا يمكن تعديل المستوى قبل حل تعارض الاسم.');if(!indexSnap.exists())await reserveUniqueName(nameKey,uid);}
  const stableCode=String(user.userCode||oldPublic.userCode||`W-${uid.slice(-6).toUpperCase()}`);
  const publicProfile=publicSnap.exists()?{...oldPublic,uid,name,nameKey,level,userCode:oldPublic.userCode||stableCode}:{...makePublicProfile({...user,uid,name,nameKey,userCode:stableCode,level}),level};
  const patch={};patch[`users/${uid}/levelOverride`]=level;patch[`publicProfiles/${uid}`]=publicProfile;
  if(!user.userCode)patch[`users/${uid}/userCode`]=stableCode;
  await update(ref(db),patch);
  if(uid===currentUser.uid){currentProfile={...currentProfile,levelOverride:level,level};localCacheSet(`profile_${uid}`,currentProfile);updateHeaderAndProgress();}
}
$('adminUsersList')?.addEventListener('click',async e=>{const button=e.target.closest('[data-user-action]');if(!button)return;const card=button.closest('[data-admin-user]'),uid=card?.dataset.adminUser;if(!uid)return;const action=button.dataset.userAction;button.disabled=true;try{
  await requireAdmin();
  if(action==='ban'){const unban=button.textContent.includes('فك');if(unban){await remove(ref(db,`userBans/${uid}`));toast('تم فك حظر الحساب.');}else{if(uid===currentUser.uid)return toast('لا يمكنك حظر حساب المالك الحالي.');if(!confirm('حظر هذا الحساب ومنعه من دخول الموقع؟'))return;await set(ref(db,`userBans/${uid}`),{active:true,by:currentUser.uid,at:Date.now()});toast('تم حظر الحساب بالاسم المحدد.');}await loadAdminUsers(false);}
  else if(action==='level'){const input=card.querySelector('[data-level-value]'),raw=Number(input?.value);if(!Number.isFinite(raw)||raw<1||raw>999||!Number.isInteger(raw))throw new Error('المستوى لازم يكون رقمًا صحيحًا من 1 إلى 999.');const level=raw;await adminSetUserLevel(uid,level);toast(`تم تحديث مستوى ${card.querySelector('h3')?.textContent||'الحساب'} إلى ${level}.`);await loadAdminUsers(false);}
  else if(action==='private')await loadAdminPrivatePeers(uid,card);
 }catch(err){toast('تعذر تنفيذ تعديل الحساب. افحص صلاحيات users وpublicProfiles وuserBans وuserChats: '+friendlyError(err));}finally{button.disabled=false;}});
async function requireAdmin(){if(!currentUser||!isAdmin)throw new Error('لا توجد صلاحية إدارة.');}
$('adminBanUser').addEventListener('click',async()=>{try{await requireAdmin();const uid=clean($('adminTargetUid').value);if(!uid)return toast('اكتب UID المستخدم.');if(uid===currentUser.uid)return toast('لا يمكنك حظر حساب المالك الحالي.');if(!confirm('حظر الحساب المحدد؟'))return;await set(ref(db,`userBans/${uid}`),{active:true,by:currentUser.uid,at:Date.now()});toast('تم حظر الحساب.');}catch(err){toast(friendlyError(err));}});
$('adminUnbanUser').addEventListener('click',async()=>{try{await requireAdmin();const uid=clean($('adminTargetUid').value);if(!uid)return toast('اكتب UID المستخدم.');await remove(ref(db,`userBans/${uid}`));toast('تم فك الحظر.');}catch(err){toast(friendlyError(err));}});
$('adminBlockName').addEventListener('click',async()=>{try{await requireAdmin();const name=clean($('blockedNameInput').value),key=normalizeNameKey(name);if(!name)return toast('اكتب الاسم.');await set(ref(db,`blockedNames/${key}`),{name,at:Date.now(),by:currentUser.uid});toast('تمت إضافة الاسم لقائمة الحظر.');}catch(err){toast(friendlyError(err));}});
$('adminSaveSettings').addEventListener('click',async()=>{try{await requireAdmin();const levels=$('adminMicLevels').value.split(',').map(v=>Math.max(1,Math.min(100,Number(v.trim())||1)));if(levels.length!==6)return toast('اكتب 6 مستويات مفصولة بفواصل.');await update(ref(db,'adminSettings/global'),{theme:$('adminGlobalTheme').value,micLevels:levels,updatedAt:Date.now(),by:currentUser.uid});levels.forEach((v,i)=>MIC_SEATS[i].level=v);applyTheme($('adminGlobalTheme').value);toast('تم حفظ إعدادات الإدارة على Firebase.');}catch(err){toast(friendlyError(err));}});
$('adminAssignRoomAdmin').addEventListener('click',async()=>{try{await requireAdmin();const room=clean($('adminRoomId').value),uid=clean($('adminRoomUserUid').value);if(!room||!uid)return toast('اكتب معرف الغرفة وUID المشرف.');await set(ref(db,`roomAdmins/${room}/${uid}`),true);toast('تم تعيين مشرف الغرفة.');}catch(err){toast(friendlyError(err));}});
$('adminClearRoomMessages')?.addEventListener('click',async()=>{try{await requireAdmin();const id=clean($('adminClearRoomId').value);if(!id)return toast('اكتب معرّف الغرفة.');if(!confirm('مسح جميع رسائل الغرفة والتفاعلات مع الإبقاء على الغرفة؟'))return;await update(ref(db),{[`roomMessages/${id}`]:null,[`roomReactions/${id}`]:null});toast('تم مسح رسائل الغرفة.');}catch(err){toast('تعذر مسح الرسائل: '+friendlyError(err));}});
$('adminDeleteRoom')?.addEventListener('click',async()=>{try{await requireAdmin();const id=clean($('adminDeleteRoomId').value);if(!id)return toast('اكتب معرّف الغرفة.');if(!confirm('حذف الغرفة نهائيًا مع الرسائل والمايك والحضور؟'))return;const patch={};['rooms','roomMessages','roomReactions','roomPresence','roomMemberships','roomAdmins','voiceRooms','voiceSignals','roomMusic','roomSettings','roomBans'].forEach(root=>patch[`${root}/${id}`]=null);await update(ref(db),patch);if(activeRoomId===id){if(voiceRoomId)await leaveVoiceRoom();cleanupRoomListeners();activeRoomId=null;leaveRoomScreen(true);}delete cachedRooms[id];localCacheSet('rooms',cachedRooms);renderRoomList();toast('تم حذف الغرفة وكل بياناتها.');}catch(err){toast('تعذر حذف الغرفة: '+friendlyError(err));}});
$('adminDeleteChat')?.addEventListener('click',async()=>{try{await requireAdmin();const id=clean($('adminDeleteChatId').value);if(!id)return toast('اكتب معرّف المحادثة.');if(!confirm('حذف المحادثة ورسائلها نهائيًا للطرفين؟'))return;const chat=(await get(ref(db,`privateChats/${id}`))).val()||{},patch={};['privateChats','privateMessages','privateReactions'].forEach(root=>patch[`${root}/${id}`]=null);Object.keys(chat.members||{}).forEach(uid=>patch[`userChats/${uid}/${id}`]=null);await update(ref(db),patch);if(activePrivateChatId===id)closePrivateChat();toast('تم حذف المحادثة ورسائلها للطرفين.');}catch(err){toast('تعذر حذف المحادثة: '+friendlyError(err));}});
$('adminSaveServiceFlags')?.addEventListener('click',async()=>{try{await requireAdmin();const current=(await get(ref(db,'adminSettings/global'))).val()||{};await set(ref(db,'adminSettings/global'),{...current,micEnabled:$('adminMicEnabled').checked,musicEnabled:$('adminMusicEnabled').checked,updatedAt:Date.now(),by:currentUser.uid});toast('تم حفظ إيقاف/تشغيل المايك والأغاني.');}catch(err){toast(friendlyError(err));}});

// ضبط الكتابة والكيبورد: مستمع واحد فقط لتقليل قفزات التمرير على الهاتف.
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(err=>console.warn('Service worker:',err)));
applyTheme(localStorage.getItem('wesam_theme')||'midnight');
document.addEventListener('input',e=>{const input=e.target;if(!input.matches('.composer textarea'))return;input.style.height='auto';input.style.height=Math.min(input.scrollHeight,110)+'px';const area=input.closest('.chat-panel')?.querySelector('.messages');if(area)area.scrollTop=area.scrollHeight;});

$('adminUpdateAccount').addEventListener('click',async()=>{try{await requireAdmin();const uid=clean($('adminTargetUid').value);if(!uid)return toast('اكتب UID المستخدم.');let changed=false;if($('adminCoinsInput').value!==''){const coins=Number($('adminCoinsInput').value);if(!Number.isFinite(coins)||coins<0)throw new Error('النقاط لازم تكون صفر أو أكثر.');await update(ref(db,`users/${uid}`),{coins:Math.floor(coins)});changed=true;}if($('adminLevelInput').value!==''){const raw=Number($('adminLevelInput').value);if(!Number.isInteger(raw)||raw<1||raw>999)throw new Error('المستوى لازم يكون رقمًا صحيحًا من 1 إلى 999.');await adminSetUserLevel(uid,raw);changed=true;}if(!changed)return toast('اكتب النقاط أو المستوى أولًا.');toast('تم تحديث بيانات الحساب على Firebase.');}catch(err){toast('تعذر تحديث الحساب: '+friendlyError(err));}});


// Android keyboard / visual viewport: keep the composer above the keyboard and scroll to the latest message.
function syncVisualViewport(){const vv=window.visualViewport;const h=vv?.height||window.innerHeight;const top=vv?.offsetTop||0;document.documentElement.style.setProperty('--wesam-vh',`${h}px`);document.documentElement.style.setProperty('--wesam-vtop',`${top}px`);const active=document.activeElement;if(active?.matches('.composer textarea')){const panel=active.closest('.chat-panel');const messages=panel?.querySelector('.messages');if(messages)messages.scrollTop=messages.scrollHeight;}}
window.addEventListener('resize',syncVisualViewport);window.visualViewport?.addEventListener('resize',syncVisualViewport);window.visualViewport?.addEventListener('scroll',syncVisualViewport);document.addEventListener('focusin',e=>{if(e.target?.matches('.composer textarea'))setTimeout(syncVisualViewport,60);});syncVisualViewport();
