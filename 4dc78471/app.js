import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, onAuthStateChanged, signOut, updateProfile } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getDatabase, ref, set, get, push, onValue, query, orderByChild, limitToLast, update, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js';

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
let currentUser = null, activeRoomId = null, roomMessagesOff = null, roomsOff = null, usersOff = null, privateListOff = null, activePrivateUid = null, privateMessagesOff = null, allUsers = {};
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
$('logoutBtn').addEventListener('click',()=>signOut(auth));

// وضع الكمبيوتر: يفرض تخطيط سطح المكتب حتى على شاشة الهاتف.
const desktopModeBtn=$('desktopModeBtn');
function setDesktopMode(enabled){$('appView').classList.toggle('desktop-mode',enabled);document.body.classList.toggle('desktop-mode-active',enabled);desktopModeBtn.setAttribute('aria-pressed',String(enabled));desktopModeBtn.textContent=enabled?'وضع الهاتف':'وضع الكمبيوتر';}
desktopModeBtn.addEventListener('click',()=>setDesktopMode(!$('appView').classList.contains('desktop-mode')));

function showView(name){document.querySelectorAll('.page-view').forEach(v=>v.classList.add('hidden'));$(name+'View').classList.remove('hidden');document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active',b.dataset.view===name));if(name==='people')loadPeople();if(name==='private')loadPrivateList();if(name==='profile')loadProfile();}
document.querySelectorAll('.nav-btn').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));

onAuthStateChanged(auth,async user=>{
  currentUser=user;
  if(!user){$('authView').classList.remove('hidden');$('appView').classList.add('hidden');stopListeners();return;}
  $('authView').classList.add('hidden');$('appView').classList.remove('hidden');
  const userRef=ref(db,`users/${user.uid}`);let snap=await get(userRef);
  if(!snap.exists()) await set(userRef,{uid:user.uid,name:user.displayName||user.email.split('@')[0],bio:'',nameColor:'#d6ad55',createdAt:Date.now(),lastSeen:Date.now()});
  else await update(userRef,{lastSeen:Date.now()});
  const profile=(await get(userRef)).val();const displayName=profile.name||user.displayName||user.email;
  $('headerName').textContent=displayName;$('sideName').textContent=displayName;showView('rooms');loadRooms();
});
function stopListeners(){[roomsOff,usersOff,privateListOff,roomMessagesOff,privateMessagesOff].forEach(fn=>{if(typeof fn==='function')fn();});roomsOff=usersOff=privateListOff=roomMessagesOff=privateMessagesOff=null;activeRoomId=activePrivateUid=null;}

function loadRooms(){if(roomsOff)roomsOff();roomsOff=onValue(ref(db,'rooms'),snap=>{
  const list=$('roomList');list.innerHTML='';const rooms=snap.val()||{};const entries=Object.entries(rooms).sort((a,b)=>(b[1].createdAt||0)-(a[1].createdAt||0));
  if(!entries.length){list.innerHTML='<div class="empty-state">مفيش غرف لسه. أنشئ أول غرفة عامة وابدأوا الكلام.</div>';return;}
  entries.forEach(([id,room])=>{const card=document.createElement('article');card.className='room-card';card.innerHTML=`<div><h3>${safeText(room.name||'غرفة عامة')}</h3><p>${safeText(room.description||'غرفة دردشة عامة')}</p></div><button class="primary" type="button">دخول الغرفة ←</button>`;card.querySelector('button').addEventListener('click',()=>openRoom(id,room));list.append(card);});
},err=>toast(friendlyError(err)));}
$('createRoomBtn').addEventListener('click',()=>$('roomDialog').showModal());$('cancelRoom').addEventListener('click',()=>$('roomDialog').close());
$('createRoomForm').addEventListener('submit',async e=>{e.preventDefault();const name=clean($('newRoomName').value),description=clean($('newRoomDescription').value);if(!name)return;try{const roomRef=push(ref(db,'rooms'));await set(roomRef,{name,description,createdBy:currentUser.uid,createdAt:Date.now(),isPublic:true});$('roomDialog').close();$('createRoomForm').reset();toast('تم إنشاء الغرفة.');}catch(err){toast(friendlyError(err));}});
function openRoom(id,room){activeRoomId=id;$('roomChat').classList.remove('hidden');$('activeRoomName').textContent=room.name;$('activeRoomMeta').textContent=room.description||'غرفة عامة';$('roomChat').scrollIntoView({behavior:'smooth',block:'start'});if(roomMessagesOff)roomMessagesOff();const q=query(ref(db,`roomMessages/${id}`),orderByChild('createdAt'),limitToLast(100));roomMessagesOff=onValue(q,snap=>renderMessages($('roomMessages'),snap.val()||{}),err=>toast(friendlyError(err)));}
$('closeRoom').addEventListener('click',()=>{$('roomChat').classList.add('hidden');activeRoomId=null;if(roomMessagesOff)roomMessagesOff();roomMessagesOff=null;});
$('roomMessageForm').addEventListener('submit',async e=>{e.preventDefault();const text=clean($('roomMessageInput').value);if(!text||!activeRoomId)return;const input=$('roomMessageInput');input.value='';try{const profile=(await get(ref(db,`users/${currentUser.uid}`))).val()||{};await set(push(ref(db,`roomMessages/${activeRoomId}`)),{uid:currentUser.uid,name:profile.name||currentUser.email,nameColor:profile.nameColor||'#d6ad55',text,createdAt:Date.now()});}catch(err){input.value=text;toast(friendlyError(err));}});
function renderMessages(container,messages){const rows=Object.entries(messages).sort((a,b)=>(a[1].createdAt||0)-(b[1].createdAt||0));container.innerHTML='';if(!rows.length){container.innerHTML='<div class="empty-state">ابدأ أول رسالة في المحادثة.</div>';return;}rows.forEach(([id,m])=>{const el=document.createElement('article');el.className='message'+(m.uid===currentUser.uid?' mine':'');el.innerHTML=`<div class="message-head" style="color:${/^#[0-9a-f]{6}$/i.test(m.nameColor||'')?m.nameColor:'#d6ad55'}">${safeText(m.name||'عضو')}</div><div class="message-body">${safeText(m.text)}</div><div class="message-time">${timeText(m.createdAt)}</div>`;container.append(el);});container.scrollTop=container.scrollHeight;}

function loadPeople(){if(usersOff)usersOff();usersOff=onValue(ref(db,'users'),snap=>{allUsers=snap.val()||{};renderPeople($('peopleSearch').value);},err=>toast(friendlyError(err)));}
function renderPeople(search=''){const list=$('peopleList');list.innerHTML='';const term=clean(search).toLowerCase();const people=Object.entries(allUsers).filter(([uid,u])=>uid!==currentUser.uid&&(`${u.name||''} ${u.email||''}`).toLowerCase().includes(term));if(!people.length){list.innerHTML='<div class="empty-state">مش لاقيين أعضاء مطابقين للبحث.</div>';return;}people.forEach(([uid,u])=>{const row=document.createElement('div');row.className='person-row';row.innerHTML=`<div><strong>${safeText(u.name||'عضو')}</strong><small>عضو في WESAM CHAT</small></div><button class="ghost" type="button">مراسلة</button>`;row.querySelector('button').addEventListener('click',()=>startPrivate(uid,u));list.append(row);});}
$('peopleSearch').addEventListener('input',e=>renderPeople(e.target.value));
async function startPrivate(uid,person){const pair=[currentUser.uid,uid].sort();const chatId=pair.join('_');const chatRef=ref(db,`privateChats/${chatId}`);const snap=await get(chatRef);if(!snap.exists()){await set(chatRef,{members:{[pair[0]]:true,[pair[1]]:true},createdAt:Date.now()});await Promise.all(pair.map(memberUid=>set(ref(db,`userChats/${memberUid}/${chatId}`),true)));}activePrivateUid=uid;showView('private');openPrivate(chatId,uid,person);}
function loadPrivateList(){if(privateListOff)privateListOff();privateListOff=onValue(ref(db,`userChats/${currentUser.uid}`),async snap=>{const list=$('privateList');list.innerHTML='';const ids=Object.keys(snap.val()||{});if(!ids.length){list.innerHTML='<div class="empty-state">لسه مفيش محادثات خاصة. افتح قسم الأعضاء وابدأ محادثة.</div>';return;}for(const id of ids){const chatSnap=await get(ref(db,`privateChats/${id}`));const chat=chatSnap.val();if(!chat||!chat.members||!chat.members[currentUser.uid])continue;const other=Object.keys(chat.members).find(x=>x!==currentUser.uid);const u=allUsers[other]||{};const row=document.createElement('button');row.className='person-row';row.innerHTML=`<span><strong>${safeText(u.name||'عضو')}</strong><small>محادثة خاصة</small></span><span>←</span>`;row.addEventListener('click',()=>openPrivate(id,other,u));list.append(row);}},err=>toast(friendlyError(err)));}
function openPrivate(chatId,uid,person){activePrivateUid=uid;const panel=$('privateChat');panel.innerHTML=`<div class="chat-heading"><div><h3>${safeText(person.name||person.email||'محادثة خاصة')}</h3><small>محادثة بينك وبين العضو فقط</small></div></div><div id="privateMessages" class="messages"></div><form id="privateMessageForm" class="composer"><input id="privateMessageInput" maxlength="1500" placeholder="اكتب رسالة خاصة..." required autocomplete="off"><button class="primary" type="submit">إرسال</button></form>`;if(privateMessagesOff)privateMessagesOff();const q=query(ref(db,`privateMessages/${chatId}`),orderByChild('createdAt'),limitToLast(100));privateMessagesOff=onValue(q,snap=>renderMessages($('privateMessages'),snap.val()||{}),err=>toast(friendlyError(err)));$('privateMessageForm').addEventListener('submit',async e=>{e.preventDefault();const input=$('privateMessageInput'),text=clean(input.value);if(!text)return;input.value='';try{const profile=(await get(ref(db,`users/${currentUser.uid}`))).val()||{};await set(push(ref(db,`privateMessages/${chatId}`)),{uid:currentUser.uid,name:profile.name||currentUser.email,nameColor:profile.nameColor||'#d6ad55',text,createdAt:Date.now()});}catch(err){input.value=text;toast(friendlyError(err));}});}

async function loadProfile(){const snap=await get(ref(db,`users/${currentUser.uid}`));const u=snap.val()||{};$('profileName').value=u.name||currentUser.displayName||'';$('profileBio').value=u.bio||'';$('profileColor').value=u.nameColor||'#d6ad55';}
$('profileForm').addEventListener('submit',async e=>{e.preventDefault();const name=clean($('profileName').value),bio=clean($('profileBio').value),nameColor=$('profileColor').value;if(!name)return toast('اكتب اسم العرض.');try{await update(ref(db,`users/${currentUser.uid}`),{name,bio,nameColor});await updateProfile(currentUser,{displayName:name});$('headerName').textContent=name;$('sideName').textContent=name;toast('تم حفظ بيانات حسابك.');}catch(err){toast(friendlyError(err));}});
