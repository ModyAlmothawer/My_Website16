import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, onAuthStateChanged, signOut, updateProfile, setPersistence, browserLocalPersistence } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getDatabase, ref, set, get, push, onValue, query, orderByChild, limitToLast, update, remove, onDisconnect, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js';

// إعدادات مشروع WESAM CHAT التي وفرها صاحب المشروع.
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
let voiceStream=null, voicePeers={}, voiceListeners=[], voiceRoomId=null;
let currentUser = null, activeRoomId = null, roomMessagesOff = null, roomsOff = null, usersOff = null, privateListOff = null, activePrivateUid = null, privateMessagesOff = null, roomReactionsOff = null, privateReactionsOff = null, presenceOff = null, roomPresenceOff = null, statusOff = null, allUsers = {}, allStatuses = {}, roomPresence = {}, cachedRooms = {}, activePrivateChatId = null, activeRoomPresenceRef = null;
const toast = message => { const el=$('toast'); el.textContent=message; el.classList.add('show'); clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.classList.remove('show'),3200); };
const clean = value => String(value ?? '').trim();
const safeText = value => String(value ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const timeText = value => value ? new Date(value).toLocaleTimeString('ar',{hour:'2-digit',minute:'2-digit'}) : 'الآن';
const friendlyError = error => ({'auth/email-already-in-use':'البريد الإلكتروني مستخدم بالفعل.','auth/invalid-email':'البريد الإلكتروني غير صحيح.','auth/missing-email':'اكتب البريد الإلكتروني أولًا.','auth/weak-password':'كلمة المرور ضعيفة. استخدم 6 أحرف على الأقل.','auth/invalid-credential':'البريد الإلكتروني أو كلمة المرور غير صحيحة.','auth/user-not-found':'الحساب غير موجود.','auth/too-many-requests':'محاولات كثيرة. حاول لاحقًا.','auth/network-request-failed':'الاتصال بالإنترنت غير مستقر. حاول مرة أخرى.','auth/operation-not-allowed':'إرسال رسائل استعادة كلمة المرور غير مفعّل في إعدادات Firebase Authentication.','auth/unauthorized-continue-uri':'عنوان الموقع غير مسموح به في Firebase Authentication. راجع Authorized domains.','auth/invalid-continue-uri':'عنوان إعادة التوجيه غير صحيح.','PERMISSION_DENIED':'قواعد قاعدة البيانات لا تسمح بالعملية المطلوبة.'}[error.code] || error.message || 'حصل خطأ غير متوقع.');

// تبديل واجهة الدخول والتسجيل.
document.querySelectorAll('[data-auth-tab]').forEach(btn=>btn.addEventListener('click',()=>{
  document.querySelectorAll('[data-auth-tab]').forEach(x=>x.classList.toggle('active',x===btn));
  $('loginForm').classList.toggle('hidden',btn.dataset.authTab!=='login'); $('registerForm').classList.toggle('hidden',btn.dataset.authTab!=='register');
}));
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();try{await signInWithEmailAndPassword(auth,clean($('loginEmail').value),$('loginPassword').value);}catch(err){toast(friendlyError(err));}});
$('registerForm').addEventListener('submit',async e=>{e.preventDefault();const name=clean($('registerName').value);try{const cred=await createUserWithEmailAndPassword(auth,clean($('registerEmail').value),$('registerPassword').value);await updateProfile(cred.user,{displayName:name});await set(ref(db,`users/${cred.user.uid}`),{uid:cred.user.uid,name,bio:'',nameColor:'#d6ad55',createdAt:Date.now(),lastSeen:Date.now()});toast('أهلاً بيك في WESAM CHAT');}catch(err){toast(friendlyError(err));}});
$('forgotPassword').addEventListener('click',async()=>{const email=clean($('loginEmail').value);if(!email){$('loginEmail').focus();return toast('اكتب البريد الإلكتروني المسجل في الحساب الأول.');}const button=$('forgotPassword');button.disabled=true;button.textContent='جاري إرسال الرابط...';try{auth.languageCode='ar';await sendPasswordResetEmail(auth,email);toast('لو البريد مرتبط بحساب، هيوصلك رابط إعادة تعيين كلمة المرور. راجع الوارد والرسائل غير المرغوب فيها.');}catch(err){console.error('Password reset error:',err.code,err.message);toast(friendlyError(err));}finally{button.disabled=false;button.textContent='نسيت كلمة المرور؟';}});
$('logoutBtn').addEventListener('click',async()=>{try{if(currentUser)await set(ref(db,`status/${currentUser.uid}`),{online:false,lastChanged:serverTimestamp()});await signOut(auth);}catch(err){toast(friendlyError(err));}});

// وضع الكمبيوتر: يفرض تخطيط سطح المكتب حتى على شاشة الهاتف.
const desktopModeBtn=$('desktopModeBtn');
function setDesktopMode(enabled){$('appView').classList.toggle('desktop-mode',enabled);document.body.classList.toggle('desktop-mode-active',enabled);desktopModeBtn.setAttribute('aria-pressed',String(enabled));desktopModeBtn.textContent=enabled?'وضع الهاتف':'وضع الكمبيوتر';}
desktopModeBtn.addEventListener('click',()=>setDesktopMode(!$('appView').classList.contains('desktop-mode')));

function showView(name){document.querySelectorAll('.page-view').forEach(v=>v.classList.add('hidden'));$(name+'View').classList.remove('hidden');document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active',b.dataset.view===name));if(name==='people')loadPeople();if(name==='private')loadPrivateList();if(name==='profile')loadProfile();}
document.querySelectorAll('.nav-btn').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));

// استعادة الجلسة المحلية أولاً؛ لا نظهر شاشة الدخول أثناء فحص Firebase.
$('authView').classList.add('hidden');$('appView').classList.add('hidden');$('bootScreen').classList.remove('hidden');
setPersistence(auth,browserLocalPersistence).then(()=>onAuthStateChanged(auth,async user=>{
  currentUser=user;
  if(!user){$('bootScreen').classList.add('hidden');$('authView').classList.remove('hidden');$('appView').classList.add('hidden');stopListeners();return;}
  $('authView').classList.add('hidden');$('appView').classList.remove('hidden');
  const userRef=ref(db,`users/${user.uid}`);let profile={};
  try {
    const snap=await get(userRef);
    if(!snap.exists()) {
      profile={uid:user.uid,name:user.displayName||(user.email||'عضو').split('@')[0],bio:'',nameColor:'#d6ad55',createdAt:Date.now(),lastSeen:Date.now()};
      await set(userRef,profile);
    } else {
      profile=snap.val()||{};
      await update(userRef,{lastSeen:Date.now()});
    }
  } catch(err) {
    console.error('Profile bootstrap:',err);
    profile={name:user.displayName||(user.email||'عضو').split('@')[0]};
    toast('تم تسجيل الدخول، لكن تعذر تحديث الملف الشخصي: '+friendlyError(err));
  }
  const displayName=profile.name||user.displayName||user.email||'عضو';
  $('headerName').textContent=displayName;$('sideName').textContent=displayName;
  $('bootScreen').classList.add('hidden');startPresence();showView('rooms');loadRooms();
})).catch(err=>{
  console.error('Auth persistence:',err);$('bootScreen').classList.add('hidden');$('authView').classList.remove('hidden');toast('تعذر استعادة جلسة الدخول: '+friendlyError(err));
});
function stopListeners(){[roomsOff,usersOff,privateListOff,roomMessagesOff,privateMessagesOff,roomReactionsOff,privateReactionsOff,presenceOff,roomPresenceOff,statusOff].forEach(fn=>{if(typeof fn==='function')fn();});roomsOff=usersOff=privateListOff=roomMessagesOff=privateMessagesOff=roomReactionsOff=privateReactionsOff=presenceOff=roomPresenceOff=statusOff=null;if(activeRoomPresenceRef)remove(activeRoomPresenceRef).catch(()=>{});activeRoomPresenceRef=null;activeRoomId=activePrivateUid=activePrivateChatId=null;}

function startPresence(){const connectedRef=ref(db,'.info/connected');const statusRef=ref(db,`status/${currentUser.uid}`);if(presenceOff)presenceOff();presenceOff=onValue(connectedRef,async snap=>{if(snap.val()===true){await onDisconnect(statusRef).set({online:false,lastChanged:serverTimestamp()});await set(statusRef,{online:true,lastChanged:serverTimestamp()});}});if(roomPresenceOff)roomPresenceOff();roomPresenceOff=onValue(ref(db,'roomPresence'),snap=>{roomPresence=snap.val()||{};if(activeRoomId){const count=Object.keys(roomPresence[activeRoomId]||{}).length;$('activeRoomMeta').textContent=`${count} متصل داخل الغرفة`; }renderRoomList();});if(statusOff)statusOff();statusOff=onValue(ref(db,'status'),snap=>{allStatuses=snap.val()||{};if($('peopleView')&&!$('peopleView').classList.contains('hidden'))renderPeople($('peopleSearch').value);});}
function loadRooms(){if(roomsOff)roomsOff();const roomsQuery=query(ref(db,'rooms'),orderByChild('createdAt'),limitToLast(60));roomsOff=onValue(roomsQuery,snap=>{cachedRooms=snap.val()||{};renderRoomList();},err=>toast(friendlyError(err)));}
function renderRoomList(){const list=$('roomList');if(!list)return;list.innerHTML='';const entries=Object.entries(cachedRooms).sort((a,b)=>(b[1].createdAt||0)-(a[1].createdAt||0));if(!entries.length){list.innerHTML='<div class="empty-state">مفيش غرف لسه. أنشئ أول غرفة عامة وابدأوا الكلام.</div>';return;}entries.forEach(([id,room])=>{const card=document.createElement('article');card.className='room-card';card.innerHTML=`<div><h3>${safeText(room.name||'غرفة عامة')}</h3><p>${safeText(room.description||'غرفة دردشة عامة')}</p><small class="room-online"><i class="status-dot is-online"></i>${Object.keys(roomPresence[id]||{}).length} متصل الآن</small></div><button class="primary" type="button">دخول الغرفة ←</button>`;card.querySelector('button').addEventListener('click',()=>openRoom(id,room));list.append(card);});}
$('createRoomBtn').addEventListener('click',()=>$('roomDialog').showModal());$('cancelRoom').addEventListener('click',()=>$('roomDialog').close());
$('createRoomForm').addEventListener('submit',async e=>{e.preventDefault();const name=clean($('newRoomName').value),description=clean($('newRoomDescription').value);if(!name)return;try{const roomRef=push(ref(db,'rooms'));await set(roomRef,{name,description,createdBy:currentUser.uid,createdAt:Date.now(),isPublic:true});$('roomDialog').close();$('createRoomForm').reset();toast('تم إنشاء الغرفة.');}catch(err){toast(friendlyError(err));}});
async function openRoom(id,room){if(voiceRoomId)await leaveVoiceRoom();if(activeRoomPresenceRef)remove(activeRoomPresenceRef).catch(()=>{});activeRoomId=id;$('roomChat').classList.remove('hidden');$('activeRoomName').textContent=room.name;$('activeRoomMeta').textContent=(room.createdBy===currentUser.uid?'مالك الغرفة • ':'')+(room.description||'غرفة عامة');ensureVoiceButton();activeRoomPresenceRef=ref(db,`roomPresence/${id}/${currentUser.uid}`);const myProfile=(await get(ref(db,`users/${currentUser.uid}`))).val()||{};await onDisconnect(activeRoomPresenceRef).remove();await set(activeRoomPresenceRef,{name:myProfile.name||currentUser.displayName||'عضو',joinedAt:serverTimestamp()});$('roomChat').scrollIntoView({behavior:'smooth',block:'start'});if(roomMessagesOff)roomMessagesOff();const q=query(ref(db,`roomMessages/${id}`),orderByChild('createdAt'),limitToLast(100));roomMessagesOff=onValue(q,snap=>renderMessages($('roomMessages'),snap.val()||{},'room',id),err=>toast(friendlyError(err)));if(roomReactionsOff)roomReactionsOff();roomReactionsOff=onValue(ref(db,`roomReactions/${id}`),snap=>{window.__roomReactions=snap.val()||{};const msgSnap=$('roomMessages').dataset.rawMessages; if(msgSnap)renderMessages($('roomMessages'),JSON.parse(msgSnap),'room',id);});}
$('closeRoom').addEventListener('click',async()=>{if(voiceRoomId)await leaveVoiceRoom();$('roomChat').classList.add('hidden');if(activeRoomPresenceRef)remove(activeRoomPresenceRef).catch(()=>{});activeRoomPresenceRef=null;activeRoomId=null;if(roomMessagesOff)roomMessagesOff();if(roomReactionsOff)roomReactionsOff();roomMessagesOff=roomReactionsOff=null;});
$('roomMessageForm').addEventListener('submit',async e=>{e.preventDefault();const text=clean($('roomMessageInput').value);if(!text||!activeRoomId)return;const input=$('roomMessageInput');input.value='';try{const profile=(await get(ref(db,`users/${currentUser.uid}`))).val()||{};await set(push(ref(db,`roomMessages/${activeRoomId}`)),{uid:currentUser.uid,name:profile.name||currentUser.email,nameColor:profile.nameColor||'#d6ad55',text,createdAt:Date.now()});}catch(err){input.value=text;toast(friendlyError(err));}});
function renderMessages(container,messages,kind='private',contextId=''){container.dataset.rawMessages=JSON.stringify(messages);const rows=Object.entries(messages).sort((a,b)=>(a[1].createdAt||0)-(b[1].createdAt||0));container.innerHTML='';if(!rows.length){container.innerHTML='<div class="empty-state">ابدأ أول رسالة في المحادثة.</div>';return;}rows.forEach(([id,m])=>{const el=document.createElement('article');el.className='message'+(m.uid===currentUser.uid?' mine':'');const reactionRoot=kind==='room'?(window.__roomReactions||{}):(window.__privateReactions||{});const reactions=reactionRoot[id]||{};const counts={ '👍':0,'❤️':0,'😂':0,'🔥':0 };Object.values(reactions).forEach(v=>{if(counts[v]!==undefined)counts[v]++;});const mine=reactions[currentUser.uid];el.innerHTML=`<div class="message-head" style="color:${/^#[0-9a-f]{6}$/i.test(m.nameColor||'')?m.nameColor:'#d6ad55'}">${safeText(m.name||'عضو')} ${allStatuses[m.uid]?.online?'<i class="tiny-online">متصل</i>':''}</div><div class="message-body">${safeText(m.text)}</div><div class="message-tools"><div class="reaction-list">${Object.entries(counts).map(([emoji,count])=>`<button type="button" class="reaction-btn ${mine===emoji?'selected':''}" data-emoji="${emoji}">${emoji} <small>${count||''}</small></button>`).join('')}</div>${m.uid===currentUser.uid?'<button class="delete-message" type="button">حذف رسالتي</button>':''}</div><div class="message-time">${timeText(m.createdAt)}</div>`;el.querySelectorAll('.reaction-btn').forEach(btn=>btn.addEventListener('click',()=>toggleReaction(kind,contextId,id,btn.dataset.emoji,mine)));const del=el.querySelector('.delete-message');if(del)del.addEventListener('click',()=>deleteOwnMessage(kind,contextId,id));container.append(el);});container.scrollTop=container.scrollHeight;}

function loadPeople(){if(usersOff)usersOff();usersOff=onValue(ref(db,'users'),snap=>{allUsers=snap.val()||{};renderPeople($('peopleSearch').value);},err=>toast(friendlyError(err)));}
function renderPeople(search=''){const list=$('peopleList');list.innerHTML='';const term=clean(search).toLowerCase();const people=Object.entries(allUsers).filter(([uid,u])=>uid!==currentUser.uid&&(`${u.name||''} ${u.email||''}`).toLowerCase().includes(term));if(!people.length){list.innerHTML='<div class="empty-state">مش لاقيين أعضاء مطابقين للبحث.</div>';return;}people.forEach(([uid,u])=>{const row=document.createElement('div');row.className='person-row';const online=!!allStatuses[uid]?.online;row.innerHTML=`<div><strong>${safeText(u.name||'عضو')}</strong><small><i class="status-dot ${online?'is-online':''}"></i>${online?'متصل الآن':'غير متصل'}</small></div><button class="ghost" type="button">مراسلة</button>`;row.querySelector('button').addEventListener('click',()=>startPrivate(uid,u));list.append(row);});}
$('peopleSearch').addEventListener('input',e=>renderPeople(e.target.value));
async function startPrivate(uid,person){
  if(!currentUser||uid===currentUser.uid)return;
  const button=[...document.querySelectorAll('#peopleList .person-row')].find(row=>row.querySelector('button')?.textContent==='جاري الفتح...')?.querySelector('button');
  try {
    const pair=[currentUser.uid,uid].sort();const chatId=pair.join('_');
    // لا نقرأ privateChats قبل الإنشاء: قواعد الخصوصية تمنع قراءة سجل غير موجود.
    // كتابة السجل مباشرة مسموحة فقط لأحد العضوين وفق قواعد المسار.
    const chatRef=ref(db,`privateChats/${chatId}`);
    await set(chatRef,{memberA:pair[0],memberB:pair[1],members:{[pair[0]]:true,[pair[1]]:true},createdAt:Date.now()});
    await Promise.all(pair.map(memberUid=>set(ref(db,`userChats/${memberUid}/${chatId}`),true)));
    activePrivateUid=uid;showView('private');openPrivate(chatId,uid,person);toast('تم فتح المحادثة الخاصة.');
  } catch(err) {console.error('startPrivate:',err);toast('تعذر فتح الخاص: '+friendlyError(err));}
}
function loadPrivateList(){if(privateListOff)privateListOff();privateListOff=onValue(ref(db,`userChats/${currentUser.uid}`),async snap=>{const list=$('privateList');list.innerHTML='';const ids=Object.keys(snap.val()||{});if(!ids.length){list.innerHTML='<div class="empty-state">لسه مفيش محادثات خاصة. افتح قسم الأعضاء وابدأ محادثة.</div>';return;}for(const id of ids){const chatSnap=await get(ref(db,`privateChats/${id}`));const chat=chatSnap.val();if(!chat||!chat.members||!chat.members[currentUser.uid])continue;const other=Object.keys(chat.members).find(x=>x!==currentUser.uid);const u=allUsers[other]||{};const row=document.createElement('button');row.className='person-row';row.innerHTML=`<span><strong>${safeText(u.name||'عضو')}</strong><small>محادثة خاصة</small></span><span>←</span>`;row.addEventListener('click',()=>openPrivate(id,other,u));list.append(row);}},err=>toast(friendlyError(err)));}
function openPrivate(chatId,uid,person){activePrivateUid=uid;activePrivateChatId=chatId;const panel=$('privateChat');panel.innerHTML=`<div class="chat-heading"><div><h3>${safeText(person.name||person.email||'محادثة خاصة')}</h3><small>محادثة بينك وبين العضو فقط</small></div></div><div id="privateMessages" class="messages"></div><form id="privateMessageForm" class="composer"><input id="privateMessageInput" maxlength="1500" placeholder="اكتب رسالة خاصة..." required autocomplete="off"><button class="primary" type="submit">إرسال</button></form>`;if(privateMessagesOff)privateMessagesOff();const q=query(ref(db,`privateMessages/${chatId}`),orderByChild('createdAt'),limitToLast(100));privateMessagesOff=onValue(q,snap=>renderMessages($('privateMessages'),snap.val()||{},'private',chatId),err=>toast(friendlyError(err)));if(privateReactionsOff)privateReactionsOff();privateReactionsOff=onValue(ref(db,`privateReactions/${chatId}`),snap=>{window.__privateReactions=snap.val()||{};const msgSnap=$('privateMessages')?.dataset.rawMessages;if(msgSnap)renderMessages($('privateMessages'),JSON.parse(msgSnap),'private',chatId);});$('privateMessageForm').addEventListener('submit',async e=>{e.preventDefault();const input=$('privateMessageInput'),text=clean(input.value);if(!text)return;input.value='';try{const profile=(await get(ref(db,`users/${currentUser.uid}`))).val()||{};await set(push(ref(db,`privateMessages/${chatId}`)),{uid:currentUser.uid,name:profile.name||currentUser.email,nameColor:profile.nameColor||'#d6ad55',text,createdAt:Date.now()});}catch(err){input.value=text;toast(friendlyError(err));}});}

function ensureVoiceButton(){let b=$('voiceRoomBtn');if(!b){b=document.createElement('button');b.id='voiceRoomBtn';b.type='button';b.className='ghost';b.textContent='🎙️ دخول المايك';$('roomChat').querySelector('.chat-heading').append(b);b.addEventListener('click',async()=>{if(voiceRoomId)await leaveVoiceRoom();else await joinVoiceRoom(activeRoomId);});}}
async function joinVoiceRoom(roomId){
  const button=$('voiceRoomBtn');
  if(!currentUser||!roomId)return toast('ادخل غرفة عامة أولاً.');
  if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)return toast('الميكروفون يحتاج فتح الموقع عبر HTTPS ومن متصفح يدعم الصوت.');
  if(!window.RTCPeerConnection)return toast('المتصفح لا يدعم الاتصال الصوتي المباشر.');
  if(button){button.disabled=true;button.textContent='⏳ جاري فتح الميكروفون...';}
  try {
    voiceStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
    const me=currentUser.uid;const myRef=ref(db,`voiceRooms/${roomId}/${me}`);
    await onDisconnect(myRef).remove();
    await set(myRef,{name:allUsers[me]?.name||currentUser.displayName||'عضو',joinedAt:Date.now()});
    voiceRoomId=roomId;
    const peersRef=ref(db,`voiceRooms/${roomId}`);
    voiceListeners.push(onValue(peersRef,snap=>{const peers=snap.val()||{};Object.keys(peers).filter(uid=>uid!==me).forEach(uid=>connectVoicePeer(roomId,uid));},err=>toast('تعذر متابعة أعضاء الصوت: '+friendlyError(err))));
    if(button)button.textContent='🔴 مغادرة المايك';
    toast('الميكروفون شغال. جاري توصيلك بأعضاء الغرفة.');
  } catch(err) {
    console.error('Microphone start:',err);await leaveVoiceRoom();
    const messages={NotAllowedError:'إذن الميكروفون مرفوض. اسمح للموقع باستخدام الميكروفون من إعدادات المتصفح.',PermissionDeniedError:'إذن الميكروفون مرفوض من إعدادات الموقع.',NotFoundError:'لم يتم العثور على ميكروفون متاح.',NotReadableError:'الميكروفون مستخدم من تطبيق آخر أو تعذر تشغيله.',OverconstrainedError:'إعدادات الميكروفون غير مدعومة على هذا الجهاز.',SecurityError:'المتصفح منع الوصول للميكروفون. افتح الموقع عبر HTTPS.'};
    toast(messages[err.name]||('تعذر تشغيل الميكروفون: '+(err.message||err.name||'خطأ غير معروف')));
  } finally {if(button){button.disabled=false;if(!voiceRoomId)button.textContent='🎙️ دخول المايك';}}
}
async function connectVoicePeer(roomId,peerUid){if(!voiceRoomId||voicePeers[peerUid])return;const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});voicePeers[peerUid]=pc;voiceStream?.getTracks().forEach(t=>pc.addTrack(t,voiceStream));const base=`voiceSignals/${roomId}/${currentUser.uid}/${peerUid}`;pc.onicecandidate=e=>{if(e.candidate)set(push(ref(db,base+'/candidates')),e.candidate.toJSON()).catch(()=>{});};pc.ontrack=e=>{let audio=document.getElementById('voice-'+peerUid);if(!audio){audio=document.createElement('audio');audio.id='voice-'+peerUid;audio.autoplay=true;audio.playsInline=true;document.body.append(audio);}audio.srcObject=e.streams[0];audio.play().catch(()=>{});};const incoming=ref(db,`voiceSignals/${roomId}/${peerUid}/${currentUser.uid}`);const off=onValue(incoming,async snap=>{const data=snap.val();if(!data)return;try{if(data.offer&&!pc.currentRemoteDescription){await pc.setRemoteDescription(data.offer);const answer=await pc.createAnswer();await pc.setLocalDescription(answer);await set(ref(db,base+'/answer'),{type:answer.type,sdp:answer.sdp});}if(data.answer&&pc.signalingState==='have-local-offer')await pc.setRemoteDescription(data.answer);if(data.candidates){for(const c of Object.values(data.candidates)){try{await pc.addIceCandidate(c);}catch(_){}}}}catch(err){console.warn('voice signaling',err);}});voiceListeners.push(off);if(currentUser.uid<peerUid){const offer=await pc.createOffer();await pc.setLocalDescription(offer);await set(ref(db,base+'/offer'),{type:offer.type,sdp:offer.sdp});}}
async function leaveVoiceRoom(){voiceListeners.forEach(off=>{try{off();}catch(_){}});voiceListeners=[];Object.values(voicePeers).forEach(pc=>pc.close());voicePeers={};document.querySelectorAll('audio[id^="voice-"]').forEach(a=>{a.srcObject=null;a.remove();});if(voiceStream){voiceStream.getTracks().forEach(t=>t.stop());voiceStream=null;}if(voiceRoomId&&currentUser){await remove(ref(db,`voiceRooms/${voiceRoomId}/${currentUser.uid}`)).catch(()=>{});await remove(ref(db,`voiceSignals/${voiceRoomId}/${currentUser.uid}`)).catch(()=>{});}voiceRoomId=null;if($('voiceRoomBtn'))$('voiceRoomBtn').textContent='🎙️ دخول المايك';}

async function toggleReaction(kind,contextId,messageId,emoji,currentEmoji){const base=kind==='room'?`roomReactions/${contextId}/${messageId}/${currentUser.uid}`:`privateReactions/${contextId}/${messageId}/${currentUser.uid}`;try{const reactionRef=ref(db,base);if(currentEmoji===emoji)await remove(reactionRef);else await set(reactionRef,emoji);}catch(err){toast(friendlyError(err));}}
async function deleteOwnMessage(kind,contextId,messageId){if(!confirm('متأكد إنك عايز تحذف الرسالة دي للجميع؟'))return;const path=kind==='room'?`roomMessages/${contextId}/${messageId}`:`privateMessages/${contextId}/${messageId}`;try{const snap=await get(ref(db,path));if(!snap.exists()||snap.val().uid!==currentUser.uid)return toast('تقدر تحذف رسائلك أنت بس.');await remove(ref(db,path));toast('تم حذف الرسالة للجميع.');}catch(err){toast(friendlyError(err));}}
async function loadProfile(){const snap=await get(ref(db,`users/${currentUser.uid}`));const u=snap.val()||{};$('profileName').value=u.name||currentUser.displayName||'';$('profileBio').value=u.bio||'';$('profileColor').value=u.nameColor||'#d6ad55';}
$('profileForm').addEventListener('submit',async e=>{e.preventDefault();const name=clean($('profileName').value),bio=clean($('profileBio').value),nameColor=$('profileColor').value;if(!name)return toast('اكتب اسم العرض.');try{await update(ref(db,`users/${currentUser.uid}`),{name,bio,nameColor});await updateProfile(currentUser,{displayName:name});$('headerName').textContent=name;$('sideName').textContent=name;toast('تم حفظ بيانات حسابك.');}catch(err){toast(friendlyError(err));}});
