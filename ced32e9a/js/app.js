import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, onAuthStateChanged, signOut, updateProfile, setPersistence, browserLocalPersistence } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getDatabase, ref, set, get, update, push, onValue, remove, serverTimestamp, query, orderByChild, equalTo, startAt, endAt, limitToFirst, limitToLast, onDisconnect, onChildAdded, onChildChanged, onChildRemoved } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyDNyDkZ2gb7-l_c6Ep-mEOdUSJGyMQQ5jQ",
  authDomain: "black-chat-4372f.firebaseapp.com",
  databaseURL: "https://black-chat-4372f-default-rtdb.firebaseio.com",
  projectId: "black-chat-4372f",
  storageBucket: "black-chat-4372f.firebasestorage.app",
  messagingSenderId: "593965173956",
  appId: "1:593965173956:web:9343afcce0f2c6fc664d91"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
// Keep the signed-in session across page reloads on supported browsers.
// Configure persistence without blocking registration of the UI handlers below.
const authPersistenceReady = setPersistence(auth, browserLocalPersistence).catch(error => {
  console.warn("Local auth persistence unavailable; Firebase default persistence remains active:", error);
});

const database = getDatabase(
  app,
  "https://black-chat-4372f-default-rtdb.firebaseio.com"
);

// Bind authentication controls immediately after Firebase initializes, before the rest of the app boots.
/* =====================================
   BLACK CHAT EMAIL AUTHENTICATION
===================================== */

const $auth = id => document.getElementById(id);
let authMode = "login";
let authBusy = false;

function showMessage(message) {
  const element = $auth("authMessage");
  if (element) element.textContent = message;
}

function setAuthMode(mode) {
  authMode = mode;
  const isSignup = mode === "signup";
  const nameInput = $auth("displayNameInput");
  const passwordInput = $auth("passwordInput");
  const submitButton = $auth("authSubmitBtn");
  const toggleButton = $auth("toggleAuthModeBtn");
  const resetButton = $auth("resetPasswordBtn");

  if (nameInput) {
    nameInput.hidden = !isSignup;
    nameInput.required = isSignup;
  }
  if (passwordInput) {
    passwordInput.autocomplete = isSignup ? "new-password" : "current-password";
  }
  if (submitButton) submitButton.textContent = isSignup ? "إنشاء الحساب" : "تسجيل الدخول";
  if (toggleButton) toggleButton.textContent = isSignup ? "لديك حساب؟ تسجيل الدخول" : "إنشاء حساب جديد";
  if (resetButton) resetButton.hidden = isSignup;
  showMessage("");
}

const authSubmitButton = $auth("authSubmitBtn");
const authForm = $auth("emailAuthForm");
if (authForm && authSubmitButton) {
  authForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (authBusy) return;

    const requestedMode = authMode;
    const email = ($auth("emailInput")?.value || "").trim().toLowerCase();
    const password = $auth("passwordInput")?.value || "";
    const displayName = ($auth("displayNameInput")?.value || "").trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showMessage("اكتب بريدًا إلكترونيًا صحيحًا");
      $auth("emailInput")?.focus();
      return;
    }
    if (password.length < 6) {
      showMessage("كلمة المرور لازم تكون 6 أحرف على الأقل");
      $auth("passwordInput")?.focus();
      return;
    }
    if (requestedMode === "signup" && !displayName) {
      showMessage("اكتب اسمك لإنشاء الحساب");
      $auth("displayNameInput")?.focus();
      return;
    }

    authBusy = true;
    authSubmitButton.disabled = true;
    authForm.setAttribute("aria-busy", "true");
    authSubmitButton.textContent = requestedMode === "signup" ? "جاري إنشاء الحساب..." : "جاري تسجيل الدخول...";
    showMessage("جارٍ الاتصال بخدمة تسجيل الدخول...");

    try {
      await authPersistenceReady;
      if (requestedMode === "signup") {
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        try {
          await updateProfile(credential.user, { displayName });
        } catch (profileError) {
          // Account creation succeeded. A profile-name update failure must not be reported as failed registration.
          console.warn("Firebase account created but display name update failed:", profileError);
        }
        showMessage("تم إنشاء الحساب بنجاح");
        if (typeof showScreen === "function") showScreen("mainScreen");
      } else {
        const credential = await signInWithEmailAndPassword(auth, email, password);
        if (!credential?.user) throw new Error("Firebase لم يرجع بيانات المستخدم بعد تسجيل الدخول");
        showMessage("تم تسجيل الدخول بنجاح");
        // The auth-state observer performs the normal app initialization; this immediate switch avoids a stuck login view.
        if (typeof showScreen === "function") showScreen("mainScreen");
      }
    } catch (error) {
      console.error("Email authentication error:", error);
      const code = String(error?.code || "").toLowerCase();
      const messages = {
        "auth/email-already-in-use": "البريد الإلكتروني مستخدم بالفعل. سجّل الدخول بدل إنشاء حساب جديد.",
        "auth/invalid-email": "البريد الإلكتروني غير صحيح.",
        "auth/weak-password": "كلمة المرور ضعيفة؛ استخدم 6 أحرف على الأقل.",
        "auth/user-not-found": "لا يوجد حساب بهذا البريد الإلكتروني.",
        "auth/wrong-password": "كلمة المرور غير صحيحة.",
        "auth/invalid-credential": "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
        "auth/user-disabled": "هذا الحساب متوقف. تواصل مع مسؤول التطبيق.",
        "auth/too-many-requests": "محاولات كثيرة؛ انتظر قليلًا ثم حاول مرة أخرى.",
        "auth/unauthorized-domain": "نطاق الموقع غير مسموح به في Firebase. أضف نطاق الموقع إلى Authentication ثم Authorized domains.",
        "auth/api-key-not-valid": "Firebase رفض مفتاح API الحالي. يلزم وضع Web API Key الصحيح من إعدادات مشروع black-chat-4372f في firebaseConfig؛ لا يمكن توليد مفتاح صحيح من داخل ملف HTML.",
        "auth/invalid-api-key": "مفتاح Firebase API غير صحيح أو مقيّد. راجع Web API Key وتأكد من السماح باستخدام Identity Toolkit API.",
        "auth/operation-not-allowed": "تسجيل الدخول بالبريد وكلمة المرور غير مفعّل. فعّل Email/Password من Firebase Authentication > Sign-in method.",
        "auth/app-not-authorized": "هذا النطاق غير مصرح له باستخدام مشروع Firebase.",
        "auth/network-request-failed": "تعذر الاتصال بـ Firebase. تأكد من الإنترنت وأن الموقع يعمل عبر HTTPS.",
        "auth/internal-error": "حدث خطأ داخلي في Firebase. راجع إعدادات المشروع وحاول مرة أخرى.",
        "auth/invalid-persistence-type": "المتصفح لا يدعم حفظ جلسة الدخول؛ أعد فتح التطبيق في متصفح محدث.",
        "auth/weak-password": "كلمة المرور يجب أن تكون 6 أحرف على الأقل."
      };
      const message = messages[code] || (error?.message ? "تعذر تسجيل الدخول: " + error.message : "تعذر إتمام تسجيل الدخول. حاول مرة أخرى.");
      showMessage(message);
    } finally {
      authBusy = false;
      authSubmitButton.disabled = false;
      authForm.removeAttribute("aria-busy");
      authSubmitButton.textContent = authMode === "signup" ? "إنشاء الحساب" : "تسجيل الدخول";
    }
  });
}

$auth("toggleAuthModeBtn")?.addEventListener("click", () => {
  setAuthMode(authMode === "login" ? "signup" : "login");
});

$auth("resetPasswordBtn")?.addEventListener("click", async () => {
  const email = ($auth("emailInput")?.value || "").trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showMessage("اكتب بريدك الإلكتروني أولاً لإرسال رابط إعادة التعيين");
    return;
  }
  const button = $auth("resetPasswordBtn");
  if (button) button.disabled = true;
  try {
    await sendPasswordResetEmail(auth, email);
    showMessage("لو البريد مسجل، هيوصلك رابط إعادة تعيين كلمة المرور");
  } catch (error) {
    console.error("Password reset error:", error);
    const messages = {
      "auth/invalid-email": "البريد الإلكتروني غير صحيح",
      "auth/user-not-found": "لا يوجد حساب بهذا البريد الإلكتروني",
      "auth/too-many-requests": "محاولات كثيرة؛ حاول لاحقًا"
    };
    showMessage(messages[error.code] || "تعذر إرسال رابط الاستعادة: " + error.message);
  } finally {
    if (button) button.disabled = false;
  }
});

$auth("passwordInput")?.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    authForm?.requestSubmit();
  }
});
$auth("emailInput")?.addEventListener("keydown", event => {
  if (event.key === "Enter") { event.preventDefault(); $auth("passwordInput")?.focus(); }
});

setAuthMode("login");


// Cloudinary unsigned uploads (no API Secret in the browser).
const CLOUDINARY_CLOUD_NAME = "jbw66riv";
const CLOUDINARY_UPLOAD_PRESET = "black_chat_uploads";

/* =====================================
   BLACK CHAT DATABASE SYSTEM
===================================== */

function normalizeName(name) {
  return String(name || "مستخدم").trim().toLowerCase();
}

function requireUser() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("يجب تسجيل الدخول أولاً");
  }

  return user;
}

/* حفظ بيانات المستخدم */

async function saveUser(uid, data = {}) {
  const user = requireUser();

  if (user.uid !== uid) {
    throw new Error("غير مسموح بحفظ بيانات مستخدم آخر");
  }

  const displayName =
    data.displayName || user.displayName || "مستخدم";

  await set(ref(database, `users/${uid}`), {
    ...data,
    uid,
    updatedAt: serverTimestamp()
  });

  await set(ref(database, `publicProfiles/${uid}`), {
    uid,
    displayName,
    searchName: normalizeName(displayName),
    phoneNumber: normalizePhone(data.phoneNumber || user.phoneNumber || ""),
    userCode: data.userCode || makeUserCode(uid),
    avatarUrl: data.avatarUrl || "",
    status: data.status || "",
    updatedAt: serverTimestamp()
  });
}

/* قراءة بيانات المستخدم */

async function getUser(uid) {
  requireUser();

  const snapshot = await get(ref(database, `users/${uid}`));

  return snapshot.exists() ? snapshot.val() : null;
}

/* تحديث بيانات المستخدم */

async function updateUser(uid, data = {}) {
  const user = requireUser();

  if (user.uid !== uid) {
    throw new Error("غير مسموح بتعديل بيانات مستخدم آخر");
  }

  await update(ref(database, `users/${uid}`), {
    ...data,
    updatedAt: serverTimestamp()
  });

  const publicData = {
    updatedAt: serverTimestamp()
  };

  if (data.displayName !== undefined) {
    publicData.displayName = data.displayName;
    publicData.searchName = normalizeName(data.displayName);
  }

  if (data.phoneNumber !== undefined) {
    publicData.phoneNumber = normalizePhone(data.phoneNumber || "");
  }
  if (data.avatarUrl !== undefined) {
    publicData.avatarUrl = data.avatarUrl || "";
  }
  if (data.status !== undefined) { publicData.status = String(data.status || "").slice(0,80); }

  await update(ref(database, `publicProfiles/${uid}`), publicData);
}

/* البحث برقم الهاتف */

async function findUserByPhone(phone) {
  requireUser();

  const cleanPhone = normalizePhone(phone);

  if (!cleanPhone) return null;

  const searchQuery = query(
    ref(database, "publicProfiles"),
    orderByChild("phoneNumber"),
    equalTo(cleanPhone),
    limitToFirst(1)
  );

  const snapshot = await get(searchQuery);

  if (!snapshot.exists()) return null;

  const users = snapshot.val();
  const uid = Object.keys(users)[0];

  return users[uid];
}

/* البحث بالاسم */

async function searchUsersByName(name) {
  requireUser();

  const searchName = normalizeName(name);

  if (!searchName || searchName === "مستخدم") {
    return [];
  }

  const searchQuery = query(
    ref(database, "publicProfiles"),
    orderByChild("searchName"),
    startAt(searchName),
    endAt(searchName + "\uf8ff"),
    limitToFirst(20)
  );

  const snapshot = await get(searchQuery);

  if (!snapshot.exists()) return [];

  return Object.values(snapshot.val());
}

/* إنشاء محادثة خاصة */

async function createChat(otherUid) {
  const user = requireUser();

  if (!otherUid || otherUid === user.uid) {
    throw new Error("المستخدم غير صحيح");
  }

  const ids = [user.uid, otherUid].sort();
  const chatId = ids.join("__");

  const chatRef = ref(database, `chats/${chatId}`);
  const existing = await get(chatRef);

  if (!existing.exists()) {
    await set(chatRef, {
      participants: { [user.uid]: true, [otherUid]: true },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  } else {
    const participants = existing.val()?.participants || {};
    if (!participants[user.uid] || !participants[otherUid]) {
      throw new Error("بيانات المحادثة غير متطابقة");
    }
    // لا نعيد كتابة عقدة المحادثة كاملة؛ هذا يتجنب رفض الصلاحيات عند الرد على حالة داخل محادثة موجودة.
  }

  await Promise.all([
    set(ref(database, `userChats/${user.uid}/${chatId}`), true),
    set(ref(database, `userChats/${otherUid}/${chatId}`), true)
  ]);

  return chatId;
}

/* إرسال رسالة خاصة */

async function sendMessage(chatId, message, replyData = null) {
  const user = requireUser();

  if (!chatId || typeof chatId !== "string") {
    throw new Error("المحادثة غير صحيحة");
  }

  const text = String(message || "").trim();

  if (!text) {
    throw new Error("اكتب رسالة أولاً");
  }

  if (text.length > 5000) {
    throw new Error("الرسالة طويلة جداً");
  }

  const chatSnapshot = await get(
    ref(database, `chats/${chatId}/participants/${user.uid}`)
  );

  if (!chatSnapshot.exists() || chatSnapshot.val() !== true) {
    throw new Error("أنت لست عضواً في هذه المحادثة");
  }

  const messageRef = push(ref(database, `messages/${chatId}`));

  await set(messageRef, {
    senderId: user.uid,
    senderName: user.displayName || "مستخدم",
    text,
    type: "text",
    createdAt: serverTimestamp(),
    deliveredTo: { [user.uid]: true },
    readBy: { [user.uid]: true },
    ...(replyData ? { replyTo: replyData } : {})
  });

  await update(ref(database, `chats/${chatId}`), {
    lastMessage: text,
    updatedAt: serverTimestamp()
  });

  return messageRef.key;
}

/* متابعة الرسائل مباشرة */

function listenMessageCollection(path, callback, recentOnly = true) {
  requireUser();
  const messages = Object.create(null);
  const initialLimit = 25;
  const olderPageSize = 25;
  let scheduled = false;
  let frameId = 0;
  let stopped = false;
  let loadingOlder = false;
  let hasMore = true;
  let olderHistoryLoaded = false;
  const olderLoadedKeys = new Set();

  const orderedKeys = () => Object.keys(messages).sort();
  const publish = () => {
    scheduled = false;
    if (!stopped) callback({ ...messages });
  };
  const schedulePublish = () => {
    if (scheduled || stopped) return;
    scheduled = true;
    if (typeof requestAnimationFrame === "function") frameId = requestAnimationFrame(publish);
    else frameId = setTimeout(publish, 24);
  };

  // The first screen fetches only the latest 25 messages. Child events are
  // coalesced into one render frame instead of rebuilding the screen per event.
  const messageRef = recentOnly
    ? query(ref(database, path), limitToLast(initialLimit))
    : ref(database, path);

  const stopAdded = onChildAdded(messageRef, snap => {
    messages[snap.key] = snap.val();
    schedulePublish();
  }, error => console.error("Message stream:", error));

  const stopChanged = onChildChanged(messageRef, snap => {
    messages[snap.key] = snap.val();
    schedulePublish();
  }, error => console.error("Message update stream:", error));

  const stopRemoved = onChildRemoved(messageRef, snap => {
    // Once an older page is loaded, retain that history when the live 25-item
    // window advances. Before that, discard the item that left the live window.
    if (!olderLoadedKeys.has(snap.key)) delete messages[snap.key];
    schedulePublish();
  }, error => console.error("Message removal stream:", error));

  const stop = () => {
    stopped = true;
    if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(frameId);
    else clearTimeout(frameId);
    stopAdded();
    stopChanged();
    stopRemoved();
  };

  stop.loadOlder = async () => {
    if (stopped || loadingOlder || !hasMore) return { loaded: 0, hasMore };
    const keys = orderedKeys();
    const oldestKey = keys[0];
    if (!oldestKey) {
      hasMore = false;
      return { loaded: 0, hasMore };
    }
    loadingOlder = true;
    try {
      // endAt includes the current oldest item as a cursor; 26 records provide
      // up to 25 genuinely older messages without downloading the full history.
      const olderQuery = query(ref(database, path), endAt(oldestKey), limitToLast(olderPageSize + 1));
      const snapshot = await get(olderQuery);
      if (stopped) return { loaded: 0, hasMore: false };
      const page = snapshot.exists() ? snapshot.val() : {};
      const pageEntries = Object.entries(page).sort((a, b) => a[0].localeCompare(b[0]));
      let loaded = 0;
      for (const [key, value] of pageEntries) {
        if (key === oldestKey) { olderLoadedKeys.add(key); continue; }
        if (Object.prototype.hasOwnProperty.call(messages, key)) continue;
        messages[key] = value;
        olderLoadedKeys.add(key);
        loaded++;
      }
      olderHistoryLoaded = olderHistoryLoaded || loaded > 0;
      hasMore = loaded >= olderPageSize;
      if (loaded > 0) schedulePublish();
      return { loaded, hasMore };
    } finally {
      loadingOlder = false;
    }
  };

  Object.defineProperties(stop, {
    hasMore: { get: () => hasMore },
    loadingOlder: { get: () => loadingOlder }
  });
  return stop;
}

function listenMessages(chatId, callback) {
  return listenMessageCollection(`messages/${chatId}`, callback);
}

/* متابعة محادثات المستخدم */

function listenMyChats(callback) {
  const user = requireUser();

  return onValue(
    ref(database, `userChats/${user.uid}`),

    async snapshot => {
      const links = snapshot.exists() ? snapshot.val() : {};

      const chatIds = Object.keys(links).filter(
        id => links[id] === true
      );

      try {
        const results = await Promise.all(
          chatIds.map(async id => {
            const chatSnapshot = await get(
              ref(database, `chats/${id}`)
            );

            return chatSnapshot.exists()
              ? [id, chatSnapshot.val()]
              : null;
          })
        );

        const chats = Object.fromEntries(
          results.filter(Boolean)
        );

        callback(chats);

      } catch (error) {
        console.error("خطأ تحميل المحادثات:", error);
      }
    },

    error => {
      console.error("خطأ متابعة المحادثات:", error);
    }
  );
}

/* إنشاء جروب أساسي */

async function createGroup(groupData = {}) {
  const user = requireUser();

  const groupRef = push(ref(database, "groups"));

  await set(groupRef, {
    ...groupData,

    ownerId: user.uid,

    members: {
      [user.uid]: {
        role: "owner",
        joinedAt: Date.now()
      }
    },

    memberCount: 1,
    createdAt: serverTimestamp()
  });

  return groupRef.key;
}

/* قراءة الجروبات */

async function getGroups() {
  requireUser();
  const snapshot = await get(ref(database, "groups"));
  return snapshot.exists() ? snapshot.val() : {};
}

/* متابعة البيانات مباشرة */

function listenData(path, callback) {
  requireUser();

  return onValue(
    ref(database, path),

    snapshot => {
      callback(snapshot.exists() ? snapshot.val() : null);
    },

    error => {
      console.error("خطأ متابعة البيانات:", error);
    }
  );
}

/* =====================================
   END DATABASE SECTION
===================================== */
/* =====================================
   BLACK CHAT GROUPS SYSTEM
===================================== */

// جلب بيانات الجروب
async function getGroup(groupId) {
  if (!groupId) {
    throw new Error("معرف الجروب غير صحيح");
  }

  const snapshot = await get(
    ref(database, `groups/${groupId}`)
  );

  return snapshot.exists() ? snapshot.val() : null;
}

// التحقق من صلاحية المدير
async function checkAdmin(groupId, uid) {
  const group = await getGroup(groupId);

  if (!group || !group.members?.[uid]) {
    return false;
  }

  const role = group.members[uid].role;

  return role === "owner" || role === "admin";
}

// إنشاء جروب
async function createNewGroup(name, description = "", imageUrl = "") {
  const user = requireUser();

  name = String(name || "").trim();
  description = String(description || "").trim();

  if (!name) {
    throw new Error("اكتب اسم الجروب");
  }

  if (name.length > 50) {
    throw new Error("اسم الجروب طويل جداً");
  }

  if (description.length > 300) {
    throw new Error("وصف الجروب طويل جداً");
  }

  const groupRef = push(ref(database, "groups"));

  await set(groupRef, {
    name,
    description,
    imageUrl: imageUrl || "",

    ownerId: user.uid,

    members: {
      [user.uid]: {
        role: "owner",
        joinedAt: Date.now()
      }
    },

    memberCount: 1,
    createdAt: serverTimestamp()
  });

  return groupRef.key;
}

// إضافة عضو
async function addGroupMember(groupId, memberUid) {
  const user = requireUser();

  if (!memberUid || memberUid === user.uid) {
    throw new Error("معرف العضو غير صحيح");
  }

  if (!(await checkAdmin(groupId, user.uid))) {
    throw new Error("ليس لديك صلاحية إضافة أعضاء");
  }

  const group = await getGroup(groupId);

  if (!group) {
    throw new Error("الجروب غير موجود");
  }

  if (group.members?.[memberUid]) {
    throw new Error("العضو موجود بالفعل");
  }

  const profileSnapshot = await get(
    ref(database, `publicProfiles/${memberUid}`)
  );

  if (!profileSnapshot.exists()) {
    throw new Error("هذا المستخدم غير موجود");
  }

  const count = Object.keys(group.members || {}).length;

  await update(ref(database), {
    [`groups/${groupId}/members/${memberUid}`]: {
      role: "member",
      joinedAt: Date.now()
    },

    [`groups/${groupId}/memberCount`]: count + 1
  });

  return true;
}

// حذف عضو
async function removeGroupMember(groupId, memberUid) {
  const user = requireUser();

  const group = await getGroup(groupId);

  if (!group) {
    throw new Error("الجروب غير موجود");
  }

  if (!(await checkAdmin(groupId, user.uid))) {
    throw new Error("ليس لديك صلاحية الحذف");
  }

  if (memberUid === group.ownerId) {
    throw new Error("لا يمكن حذف مالك الجروب");
  }

  const target = group.members?.[memberUid];

  if (!target) {
    throw new Error("العضو غير موجود");
  }

  const actorRole = group.members[user.uid].role;

  if (target.role === "admin" && actorRole !== "owner") {
    throw new Error("المالك فقط يستطيع حذف المشرف");
  }

  const count = Object.keys(group.members).length;

  await update(ref(database), {
    [`groups/${groupId}/members/${memberUid}`]: null,

    [`groups/${groupId}/memberCount`]: Math.max(
      0,
      count - 1
    )
  });

  return true;
}

// تغيير رتبة عضو
async function changeMemberRole(groupId, memberUid, newRole) {
  const user = requireUser();

  if (!["admin", "member"].includes(newRole)) {
    throw new Error("الرتبة غير صحيحة");
  }

  const group = await getGroup(groupId);

  if (!group) {
    throw new Error("الجروب غير موجود");
  }

  if (group.ownerId !== user.uid) {
    throw new Error("هذه الصلاحية للمالك فقط");
  }

  if (memberUid === group.ownerId) {
    throw new Error("لا يمكن تغيير رتبة مالك الجروب");
  }

  if (!group.members?.[memberUid]) {
    throw new Error("العضو غير موجود");
  }

  await update(
    ref(database, `groups/${groupId}/members/${memberUid}`),
    { role: newRole }
  );

  return true;
}

// مغادرة الجروب
async function leaveGroup(groupId) {
  const user = requireUser();

  const group = await getGroup(groupId);

  if (!group || !group.members?.[user.uid]) {
    throw new Error("أنت لست عضواً في الجروب");
  }

  if (group.ownerId === user.uid) {
    throw new Error(
      "انقل ملكية الجروب لشخص آخر قبل المغادرة"
    );
  }

  const count = Object.keys(group.members).length;

  await update(ref(database), {
    [`groups/${groupId}/members/${user.uid}`]: null,

    [`groups/${groupId}/memberCount`]: Math.max(
      0,
      count - 1
    )
  });

  return true;
}


async function transferGroupOwnershipAndLeave(groupId, nextOwnerUid) {
  const user = requireUser();
  const group = await getGroup(groupId);
  if (!group || group.ownerId !== user.uid) throw new Error("نقل الملكية متاح لمالك الجروب فقط");
  if (!nextOwnerUid || nextOwnerUid === user.uid) throw new Error("اختار أدمن آخر لنقل الملكية إليه");
  if (group.members?.[nextOwnerUid]?.role !== "admin") throw new Error("لازم تختار عضو رتبته أدمن أولاً");
  const count = Object.keys(group.members || {}).length;
  // Transfer ownership first; then the former owner can leave as a regular member.
  await update(ref(database, `groups/${groupId}`), {
    ownerId: nextOwnerUid,
    [`members/${nextOwnerUid}/role`]: "owner"
  });
  await update(ref(database, `groups/${groupId}`), {
    [`members/${user.uid}`]: null,
    memberCount: Math.max(0, count - 1)
  });
  return true;
}

// إرسال رسالة جروب
async function sendGroupMessage(groupId, message, replyData = null) {
  const user = requireUser();

  const text = String(message || "").trim();

  if (!text) {
    throw new Error("اكتب رسالة أولاً");
  }

  if (text.length > 5000) {
    throw new Error("الرسالة طويلة جداً");
  }

  const group = await getGroup(groupId);

  if (!group?.members?.[user.uid]) {
    throw new Error("أنت لست عضواً في هذا الجروب");
  }

  const messageRef = push(
    ref(database, `groupMessages/${groupId}`)
  );

  await set(messageRef, {
    senderId: user.uid,
    senderName: user.displayName || "مستخدم",
    text,
    type: "text",
    createdAt: serverTimestamp(),
    deliveredTo: { [user.uid]: true },
    readBy: { [user.uid]: true },
    ...(replyData ? { replyTo: replyData } : {})
  });

  await update(ref(database, `groups/${groupId}`), {
    lastMessage: text,
    lastMessageAt: serverTimestamp()
  });

  return messageRef.key;
}

// متابعة رسائل الجروب
function listenGroupMessages(groupId, callback) {
  return listenMessageCollection(`groupMessages/${groupId}`, callback);
}

// متابعة بيانات الجروب
function listenGroup(groupId, callback) {
  requireUser();

  return listenData(
    `groups/${groupId}`,
    callback
  );
}

/* =====================================
   END AUTH + GROUPS
===================================== */

/* =====================================
   PART 4 - BLACK CHAT APP CORE
===================================== */

const $ = id => document.getElementById(id);

let currentConversation = null;
let currentUser = null;

let stopMessages = null;
let stopChats = null;
let stopGroups = null;
let stopDeliveryListeners = [];
let stopNotificationListeners = [];
let stopGroupNotificationListeners = [];
let presenceVisibilityHandler = null;
// These observers are referenced by stopAllListeners() before their former declarations.
// Declare them with the other listener handles to avoid temporal-dead-zone failures
// during Firebase's initial auth-state callback.
let stopStories = null;
let stopIncomingCalls = null;
let stopPresenceInfo = null;
let stopPresenceWatch = null;

let authRunId = 0;
let chatRenderId = 0;
let toastTimer = null;

// =====================================
// NOTIFICATIONS
// =====================================

function toast(message) {
  const box = $("toast");

  if (!box) {
    console.log(message);
    return;
  }

  box.textContent = message;
  box.style.display = "block";

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    box.style.display = "none";
  }, 3500);
}

// =====================================
// SCREEN NAVIGATION
// =====================================

function showScreen(screenId) {
  document.querySelectorAll(".screen").forEach(screen => {
    screen.hidden = true;
  });

  const screen = $(screenId);

  if (screen) {
    screen.hidden = false;
  }
}

// =====================================
// LISTENERS CONTROL
// =====================================

function stopCurrentMessages() {
  if (typeof stopMessages === "function") {
    stopMessages();
  }

  stopMessages = null;
}

function stopAllListeners() {
  stopCurrentMessages();

  if (typeof stopChats === "function") {
    stopChats();
  }

  if (typeof stopGroups === "function") {
    stopGroups();
  }

  stopChats = null;
  stopGroups = null;
  stopDeliveryListeners.forEach(fn => { try { fn(); } catch {} });
  stopDeliveryListeners = [];
  stopNotificationListeners.forEach(fn => { try { fn(); } catch {} });
  stopNotificationListeners = [];
  stopGroupNotificationListeners.forEach(fn => { try { fn(); } catch {} });
  stopGroupNotificationListeners = [];
  if (presenceVisibilityHandler) { document.removeEventListener("visibilitychange", presenceVisibilityHandler); presenceVisibilityHandler = null; }
  if (typeof stopStories === "function") stopStories();
  stopStories = null;
  if (typeof stopPresenceInfo === "function") stopPresenceInfo();
  stopPresenceInfo = null;
  if (typeof stopPresenceWatch === "function") stopPresenceWatch();
  stopPresenceWatch = null;
  if (typeof stopIncomingCalls === "function") stopIncomingCalls();
  stopIncomingCalls = null;
}

// =====================================
// PHONE NORMALIZATION
// =====================================

function normalizePhone(value) {
  const arabicDigits = "٠١٢٣٤٥٦٧٨٩";
  const persianDigits = "۰۱۲۳۴۵۶۷۸۹";
  let raw = String(value || "").trim();
  raw = raw.replace(/[٠-٩]/g, d => String(arabicDigits.indexOf(d)))
           .replace(/[۰-۹]/g, d => String(persianDigits.indexOf(d)));
  let phone = raw.replace(/[^\d+]/g, "");
  if (!phone) return "";
  if (phone.startsWith("00")) phone = "+" + phone.slice(2);
  if (phone.startsWith("+")) {
    const digits = phone.slice(1).replace(/\D/g, "");
    if (digits.startsWith("20") && digits.length === 12) return "+" + digits;
    return "+" + digits;
  }
  phone = phone.replace(/\D/g, "");
  if (phone.startsWith("01") && phone.length === 11) return "+20" + phone.slice(1);
  if (phone.startsWith("1") && phone.length === 10) return "+20" + phone;
  if (phone.startsWith("20") && phone.length === 12) return "+" + phone;
  return "+" + phone;
}

// =====================================
// MESSAGES RENDERING
// =====================================

function createBlackVoicePlayer(audio, extraClass = "") {
  const wrap=document.createElement("div"); wrap.className=`black-audio-player ${extraClass}`.trim();
  const play=document.createElement("button"); play.type="button"; play.className="black-audio-play"; play.textContent="▶"; play.setAttribute("aria-label","تشغيل الرسالة الصوتية");
  const body=document.createElement("div"); body.className="black-audio-body";
  const wave=document.createElement("div"); wave.className="black-audio-wave";
  [7,12,18,10,22,14,25,12,19,8,23,15,10,20,13,25,9,17,11,21,8,16].forEach(height=>{const bar=document.createElement("i");bar.style.height=`${height}px`;wave.appendChild(bar);});
  const progress=document.createElement("input");progress.type="range";progress.min="0";progress.max="1000";progress.step="1";progress.value="0";progress.className="black-audio-progress";progress.setAttribute("aria-label","تقدم الرسالة الصوتية");
  const time=document.createElement("div");time.className="black-audio-time";
  const fmt=value=>{const n=Math.max(0,Math.floor(Number(value)||0));return `${Math.floor(n/60)}:${String(n%60).padStart(2,"0")}`;};
  const update=()=>{const duration=Number.isFinite(audio.duration)?audio.duration:0;const current=Number(audio.currentTime)||0;progress.value=String(duration?Math.round(current/duration*1000):0);time.textContent=`${fmt(current)} / ${duration?fmt(duration):"--:--"}`;play.textContent=audio.paused?"▶":"Ⅱ";play.setAttribute("aria-label",audio.paused?"تشغيل الرسالة الصوتية":"إيقاف الرسالة الصوتية مؤقتًا");};
  play.addEventListener("click",async()=>{if(audio.paused){document.querySelectorAll("audio.message-audio-source, audio.black-voice-source").forEach(other=>{if(other!==audio)other.pause();});try{if(!audio.getAttribute("src")&&audio.dataset.lazySrc){audio.src=audio.dataset.lazySrc;delete audio.dataset.lazySrc;audio.load();}if(!audio.getAttribute("src")){throw new Error("ملف الصوت غير متاح؛ أعد تحميل المحادثة أو اطلب من المرسل إعادة إرساله");}await audio.play();}catch(error){toast("تعذر تشغيل الصوت: "+(error?.message||"الصيغة غير مدعومة"));}}else audio.pause();update();});
  progress.addEventListener("input",()=>{if(Number.isFinite(audio.duration)&&audio.duration>0)audio.currentTime=(Number(progress.value)/1000)*audio.duration;update();});
  ["loadedmetadata","durationchange","timeupdate","play","pause","ended"].forEach(type=>audio.addEventListener(type,update));
  audio.classList.add("black-audio-source");
  audio.addEventListener("error",()=>{wrap.classList.add("audio-unavailable");play.disabled=true;play.textContent="!";time.textContent="تعذر تشغيل الصيغة على هذا الجهاز";},{once:true});
  body.append(wave,progress,time);wrap.append(play,body,audio);update();return wrap;
}


function addMessage(message, isMine, messageId) {
  const container = $("messages");

  if (!container) return;

  const item = document.createElement("div");

  item.className = isMine
    ? "message sent"
    : "message received";
  item.dataset.messageId = String(messageId || "");
  item.dataset.messageSignature = JSON.stringify(message || {});
  if (!message.__blackNotified) {
    const notifiedKey = `${currentConversation?.id || ""}:${messageId}`;
    if (!window.__blackNotifiedMessages) window.__blackNotifiedMessages = new Set();
    if (!window.__blackNotifiedMessages.has(notifiedKey)) {
      window.__blackNotifiedMessages.add(notifiedKey);
      if (message.senderId !== currentUser?.uid && Number(message.createdAt || 0) > Date.now() - 120000) {
        const notificationKind = currentConversation?.type === "group" ? "group" : "private";
        notifyIncomingMessage(message, currentConversation?.id, notificationKind);
      }
    }
  }

  const sender = document.createElement("small");

  sender.className = "message-sender";

  sender.textContent = isMine
    ? "أنت"
    : (message.senderName || "مستخدم");

  item.appendChild(sender);

  if (message.text) {
    const text = document.createElement("div");
    text.className = "message-text";
    text.textContent = message.text;
    item.appendChild(text);
  }

  if (message.mediaUrl && message.type === "image") {
    const media = document.createElement("img");
    media.className = "message-media";
    if (readChatToolPref("hideMedia", false)) media.dataset.lazySrc = message.mediaUrl;
    else media.src = message.mediaUrl;
    media.alt = message.fileName || "صورة";
    media.loading = "lazy";
    media.decoding = "async";
    if (typeof plusEnabled === "function" && plusEnabled("dataSaver")) media.fetchPriority = "low";
    item.appendChild(media);
  } else if (message.mediaUrl && message.type === "video") {
    const media = document.createElement("video");
    media.className = "message-media";
    if (readChatToolPref("hideMedia", false)) media.dataset.lazySrc = message.mediaUrl;
    else media.src = message.mediaUrl;
    media.controls = true;
    media.playsInline = true;
    media.preload = "none";
    item.appendChild(media);
  } else if (message.mediaUrl && message.type === "audio") {
    const audio = document.createElement("audio");
    audio.className = "message-audio message-audio-source";
    audio.controls = false;
    audio.preload = "metadata";
    if (readChatToolPref("hideMedia", false)) audio.dataset.lazySrc = message.mediaUrl;
    else audio.src = String(message.mediaUrl);
    const player = createBlackVoicePlayer(audio, "message-audio-card");
    const fallback = document.createElement("a");
    fallback.className = "message-file-link message-audio-fallback";
    fallback.href = String(message.mediaUrl);
    fallback.target = "_blank";
    fallback.rel = "noopener noreferrer";
    fallback.textContent = "فتح الملف الصوتي";
    fallback.hidden = true;
    audio.addEventListener("error", () => { fallback.hidden = false; }, { once: true });
    item.append(player, fallback);
  } else if (message.mediaUrl && message.type === "file") {
    const link = document.createElement("a");
    link.className = "message-file-link";
    link.href = message.mediaUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "📄 " + (message.fileName || "فتح الملف");
    item.appendChild(link);
  }
  const reactions = document.createElement("div");
  reactions.className = "message-reactions";
  ["❤️","😂","👍","🔥","😍","😢","👏","😮"].forEach(emoji => {
    const reaction = document.createElement("button");
    reaction.type = "button"; reaction.className = "reaction-btn"; reaction.textContent = emoji;
    reaction.title = "اضغط مرة ثانية لإلغاء تفاعلك";
    if (message.reactions?.[currentUser?.uid] === emoji) reaction.classList.add("mine");
    reaction.addEventListener("click", async () => {
      if (!currentUser || !currentConversation || !messageId) return;
      try {
        const base = currentConversation.type === "group" ? `groupMessages/${currentConversation.id}/${messageId}/reactions` : `messages/${currentConversation.id}/${messageId}/reactions`;
        const mineRef = ref(database, `${base}/${currentUser.uid}`);
        const mine = await get(mineRef);
        if (mine.exists() && mine.val() === emoji) {
          await remove(mineRef);
          reaction.classList.remove("mine");
          toast("تم إلغاء التفاعل");
        } else {
          await set(mineRef, emoji);
          reaction.classList.add("mine");
        }
      } catch (error) { toast("تعذر تحديث التفاعل: " + error.message); }
    });
    reactions.appendChild(reaction);
  });
  item.appendChild(reactions);
  if (isMine) {
    const status = document.createElement("span");
    status.className = "message-status";
    const recipients = currentConversation?.type === "private" ? [currentConversation.otherUid] : Object.keys(currentConversation?.members || {}).filter(uid => uid !== currentUser?.uid);
    const wasRead = recipients.some(uid => message.readBy?.[uid] === true);
    const wasDelivered = recipients.some(uid => message.deliveredTo?.[uid] === true);
    status.textContent = wasRead ? "✓✓" : wasDelivered ? "✓✓" : "✓";
    if (wasRead) status.classList.add("seen");
    status.title = wasRead ? "تمت المشاهدة" : wasDelivered ? "تم التسليم" : "تم الإرسال";
    item.appendChild(status);
  }
  const currentReactions = message.reactions || {};
  const reactionSummary = Object.values(currentReactions).join(" ");
  if (reactionSummary) { const summary = document.createElement("small"); summary.className="message-meta"; summary.textContent=reactionSummary; item.appendChild(summary); }
  const saveButton = document.createElement("button");
  saveButton.type = "button";
  saveButton.className = "message-save-btn";
  saveButton.textContent = isBlackMessageSaved(messageId) ? "★ محفوظة" : "☆ حفظ";
  if (isBlackMessageSaved(messageId)) saveButton.classList.add("is-saved");
  saveButton.title = "حفظ الرسالة في مركز الأدوات على هذا الجهاز";
  saveButton.addEventListener("click", () => toggleBlackSavedMessage(message, messageId, saveButton));
  item.appendChild(saveButton);
  const actionRow = document.createElement("div");
  actionRow.className = "message-extra-actions";
  const quoteButton = document.createElement("button");
  quoteButton.type = "button"; quoteButton.textContent = "↩ اقتباس";
  quoteButton.addEventListener("click", () => {
    const input = $("messageInput");
    const body = String(message.text || (message.fileName ? `[${message.fileName}]` : "[مرفق]")).slice(0,900);
    if (input) { input.value = `「${message.senderName || (isMine ? "أنت" : "مستخدم")}」\\n${body}\\n`; input.focus(); input.dispatchEvent(new Event("input", {bubbles:true})); }
  });
  const copyButton = document.createElement("button");
  copyButton.type = "button"; copyButton.textContent = "نسخ";
  copyButton.addEventListener("click", async () => {
    const body = String(message.text || message.mediaUrl || "");
    if (!body) { toast("مفيش نص لنسخه"); return; }
    try { await navigator.clipboard.writeText(body); toast("تم نسخ الرسالة"); }
    catch (_) { toast("تعذر النسخ من المتصفح"); }
  });
  actionRow.append(quoteButton, copyButton);
  item.appendChild(actionRow);
  container.appendChild(item);
}

let imageViewerScale = 1;
function closeImageViewer() {
  const modal = $("imageViewer");
  if (modal) modal.hidden = true;
  const img = $("imageViewerImg");
  if (img) { img.removeAttribute("src"); img.style.transform = "scale(1)"; }
  imageViewerScale = 1;
}
function setImageViewerScale(next) {
  imageViewerScale = Math.max(1, Math.min(4, next));
  const img = $("imageViewerImg");
  if (img) img.style.transform = `scale(${imageViewerScale})`;
}
function openImageViewer(src, label) {
  if (!src) return;
  const img = $("imageViewerImg");
  img.src = src;
  img.alt = label || "صورة مكبرة";
  $("imageViewerName").textContent = label || "عرض الصورة";
  $("imageOpenOriginal").href = src;
  setImageViewerScale(1);
  $("imageViewer").hidden = false;
}
$("messages")?.addEventListener("click", event => {
  const image = event.target.closest("img.message-media");
  if (image?.src) openImageViewer(image.src, image.alt || "صورة المحادثة");
});
$("closeImageViewer")?.addEventListener("click", closeImageViewer);
$("imageZoomIn")?.addEventListener("click", () => setImageViewerScale(imageViewerScale + .35));
$("imageZoomOut")?.addEventListener("click", () => setImageViewerScale(imageViewerScale - .35));
$("imageZoomReset")?.addEventListener("click", () => setImageViewerScale(1));
$("imageViewer")?.addEventListener("click", event => { if (event.target === $("imageViewer")) closeImageViewer(); });
document.addEventListener("keydown", event => { if (event.key === "Escape" && !$("imageViewer")?.hidden) closeImageViewer(); });

function renderMessages(data) {
  const container = $("messages");
  if (!container) return;
  const nearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 110;
  container.querySelectorAll('[data-loading="true"]').forEach(node => node.remove());

  const messages = Object.entries(data || {}).filter(([, message]) => message && typeof message === "object");
  messages.sort((a, b) => Number(a[1].createdAt || 0) - Number(b[1].createdAt || 0) || a[0].localeCompare(b[0]));
  const existing = new Map(Array.from(container.children).filter(node => node.dataset.messageId).map(node => [node.dataset.messageId, node]));

  // Reconcile by message ID and put every node at its actual chronological index.
  // This is important when an older page arrives: it must be inserted at the top,
  // not appended after the newest message.
  messages.forEach(([messageId, message], index) => {
    const id = String(messageId);
    const signature = JSON.stringify(message || {});
    let node = existing.get(id);
    if (node) {
      existing.delete(id);
      if (node.dataset.messageSignature !== signature) {
        node.remove();
        addMessage(message, message.senderId === currentUser?.uid, messageId);
        node = container.lastElementChild;
      }
    } else {
      addMessage(message, message.senderId === currentUser?.uid, messageId);
      node = container.lastElementChild;
    }
    const desiredPosition = container.children[index] || null;
    if (node && desiredPosition !== node) container.insertBefore(node, desiredPosition);
  });

  existing.forEach(node => node.remove());
  if (nearBottom && readChatToolPref("autoScroll", true)) container.scrollTop = container.scrollHeight;
  if ($("chatToolsSearch")?.value) filterLoadedMessages($("chatToolsSearch").value);
}

// تحديث علامات الوصول والمشاهدة من جهاز المستلم.
const pendingReceiptWrites = new Set();
const completedReceiptWrites = new Set();
async function markMessagesDeliveredAndRead(rootPath, conversationId, data, otherUid) {
  const me = currentUser;
  if (!me) return;
  const visible = document.visibilityState === "visible" && !$("chatScreen")?.hidden;
  const writes = [];
  const recentEntries = Object.entries(data || {})
    .sort((a, b) => Number(b[1]?.createdAt || 0) - Number(a[1]?.createdAt || 0))
    .slice(0, 25);

  for (const [messageId, message] of recentEntries) {
    if (!message || message.senderId === me.uid) continue;
    const base = `${rootPath}/${conversationId}/${messageId}`;
    const queueReceipt = kind => {
      const path = `${base}/${kind}/${me.uid}`;
      if (pendingReceiptWrites.has(path) || completedReceiptWrites.has(path)) return;
      pendingReceiptWrites.add(path);
      writes.push(set(ref(database, path), true)
        .then(() => {
          completedReceiptWrites.add(path);
          if (completedReceiptWrites.size > 5000) completedReceiptWrites.clear();
        })
        .catch(error => console.warn("Message receipt update:", error))
        .finally(() => pendingReceiptWrites.delete(path)));
    };
    if (message.deliveredTo?.[me.uid] !== true) queueReceipt("deliveredTo");
    if (visible && message.readBy?.[me.uid] !== true) queueReceipt("readBy");
  }
  if (writes.length) await Promise.all(writes);
}

// =====================================
// OPEN PRIVATE CHAT
// =====================================

async function openChat(chatId, otherUid) {
  if (typeof blackFixActiveReply !== "undefined") { blackFixActiveReply = null; if (typeof blackFixReplyPreview === "function") blackFixReplyPreview(); }
  if (typeof blackFixCloseVoicePreview === "function") blackFixCloseVoicePreview();
  if (!currentUser || !chatId || !otherUid) {
    toast("بيانات المحادثة غير صحيحة");
    return;
  }

  stopCurrentMessages();

  currentConversation = {
    type: "private",
    id: chatId,
    otherUid
  };

  const selectedConversation = currentConversation;

  const title = $("chatTitle");
  const status = $("chatStatus");

  if (title) title.textContent = "المحادثة";
  if (status) status.textContent = "جاري التحميل...";

  if ($("messages")) {
    $("messages").innerHTML = "";
    const loading = document.createElement("div"); loading.className = "message received"; loading.textContent = "جاري تحميل الرسائل..."; loading.dataset.loading = "true"; $("messages").appendChild(loading);
  }

  const olderButton = $("loadOlderMessagesBtn"); if (olderButton) { olderButton.hidden = false; olderButton.disabled = false; olderButton.textContent = "تحميل الرسائل الأقدم"; }
  showScreen("chatScreen");
  renderMessages({});
  restoreBlackChatDraft();
  applyChatBackground();

  // Start loading messages immediately; profile lookup runs after the chat is already live.
  stopMessages = listenMessages(chatId, data => {
    if (currentConversation === selectedConversation) {
      renderMessages(data);
      markMessagesDeliveredAndRead("messages", chatId, data, otherUid).catch(error => console.warn("Read receipts:", error));
    }
  });

  try {
    const profile = await getCachedPublicProfile(otherUid);

    if (currentConversation !== selectedConversation) {
      return;
    }

    if (title) {
      title.textContent = profile?.displayName || "مستخدم";
    }

    if (status && !$("chatPresenceDot")) {
      status.textContent = "محادثة خاصة";
    }


  } catch (error) {
    console.warn("Chat opened; profile details could not be loaded:", error);
    if (currentConversation === selectedConversation) { if (title) title.textContent = "محادثة خاصة"; if (status) status.textContent = "تعذر تحميل اسم المستخدم — المحادثة مفتوحة"; }
  }
}

// =====================================
// OPEN GROUP CHAT
// =====================================

function openGroup(groupId, groupName) {
  if (typeof blackFixActiveReply !== "undefined") { blackFixActiveReply = null; if (typeof blackFixReplyPreview === "function") blackFixReplyPreview(); }
  if (typeof blackFixCloseVoicePreview === "function") blackFixCloseVoicePreview();
  if (typeof stopPresenceWatch === "function") stopPresenceWatch();
  stopPresenceWatch = null;
  if (!currentUser || !groupId) {
    toast("بيانات الجروب غير صحيحة");
    return;
  }

  stopCurrentMessages();

  currentConversation = {
    type: "group",
    id: groupId
  };

  const selectedConversation = currentConversation;

  const title = $("chatTitle");
  const status = $("chatStatus");

  if (title) {
    title.textContent = groupName || "جروب";
  }

  if (status) {
    status.textContent = "مجموعة · جارٍ تحميل الأعضاء";
    getGroup(groupId).then(g => { if (currentConversation?.id===groupId && status) status.textContent = `مجموعة · ${g?.memberCount || Object.keys(g?.members||{}).length} عضو`; }).catch(()=>{});
  }

  if ($("messages")) {
    $("messages").innerHTML = "";
  }

  const olderButton = $("loadOlderMessagesBtn"); if (olderButton) { olderButton.hidden = false; olderButton.disabled = false; olderButton.textContent = "تحميل الرسائل الأقدم"; }
  showScreen("chatScreen");
  renderMessages({});
  restoreBlackChatDraft();
  applyChatBackground();

  try {
    stopMessages = listenGroupMessages(
      groupId,
      data => {
        if (currentConversation === selectedConversation) {
          renderMessages(data);
          markMessagesDeliveredAndRead("groupMessages", groupId, data, null).catch(error => console.warn("Group read receipts:", error));
        }
      }
    );
  } catch (error) {
    console.error("Group messages error:", error);
    toast("تعذر تحميل رسائل الجروب");
  }
}

// تحميل الرسائل الأقدم على دفعات صغيرة مع الإبقاء على مستمع الرسائل الجديدة شغالًا.
$("loadOlderMessagesBtn")?.addEventListener("click", async () => {
  const conversation = currentConversation;
  const listener = stopMessages;
  const button = $("loadOlderMessagesBtn");
  const container = $("messages");
  if (!conversation || !listener || typeof listener.loadOlder !== "function" || listener.loadingOlder) return;
  const oldHeight = container?.scrollHeight || 0;
  const oldTop = container?.scrollTop || 0;
  if (button) { button.disabled = true; button.textContent = "جاري تحميل 25 رسالة أقدم..."; }
  try {
    const result = await listener.loadOlder();
    if (currentConversation !== conversation) return;
    if (result.loaded > 0 && container) {
      requestAnimationFrame(() => {
        container.scrollTop = oldTop + (container.scrollHeight - oldHeight);
      });
    }
    if (button) {
      button.hidden = !result.hasMore;
      button.textContent = result.hasMore ? "تحميل الرسائل الأقدم" : "وصلت إلى أقدم رسالة";
    }
    if (!result.loaded) toast("مفيش رسائل أقدم من كده");
    else toast(`تم تحميل ${result.loaded} رسالة أقدم`);
  } catch (error) {
    console.error("Load older messages error:", error);
    toast("تعذر تحميل الرسائل الأقدم: " + error.message);
    if (button) button.hidden = false;
  } finally {
    if (button) button.disabled = false;
  }
});

// =====================================
// RENDER PRIVATE CHATS
// =====================================

const publicProfileCache = new Map();
async function getCachedPublicProfile(uid) {
  if (publicProfileCache.has(uid)) return publicProfileCache.get(uid);
  const pending = get(ref(database, `publicProfiles/${uid}`)).then(snapshot => snapshot.exists() ? snapshot.val() : {}).catch(error => {
    publicProfileCache.delete(uid); throw error;
  });
  publicProfileCache.set(uid, pending);
  const profile = await pending;
  publicProfileCache.set(uid, profile || {});
  return profile || {};
}

async function renderChats(chats) {
  const container = $("chatList");
  if (!container || !currentUser) return;
  const renderId = ++chatRenderId;
  const userId = currentUser.uid;
  const entries = Object.entries(chats || {});
  const pinnedIds = new Set(readChatToolList("pinnedChats"));
  entries.sort((a, b) => Number(pinnedIds.has(b[0])) - Number(pinnedIds.has(a[0])) || Number(b[1]?.updatedAt || 0) - Number(a[1]?.updatedAt || 0));
  if (!entries.length) { container.textContent = "لا توجد محادثات حتى الآن"; return; }
  // Keep the existing list visible while profile data is resolved; cache avoids repeated reads.
  try {
    const rendered = await Promise.all(entries.map(async ([chatId, chat]) => {
      const participants = Object.keys(chat.participants || {});
      const otherUid = participants.find(uid => uid !== userId);
      if (!otherUid) return null;
      const profile = await getCachedPublicProfile(otherUid);
      return { chatId, chat, otherUid, name: profile.displayName || "مستخدم", avatarUrl: profile.avatarUrl || "" };
    }));
    if (renderId !== chatRenderId || !currentUser || currentUser.uid !== userId) return;
    const fragment = document.createDocumentFragment();
    const validChats = rendered.filter(Boolean);
    if (!validChats.length) { container.textContent = "لا توجد محادثات حتى الآن"; return; }
    const currentPinnedIds = new Set(readChatToolList("pinnedChats"));
    validChats.sort((a,b) => Number(currentPinnedIds.has(b.chatId)) - Number(currentPinnedIds.has(a.chatId)) || Number(b.chat.updatedAt || b.chat.lastMessageAt || 0) - Number(a.chat.updatedAt || a.chat.lastMessageAt || 0));
    validChats.forEach(item => {
      const button = document.createElement("button"); button.className = "chat-item"; button.type = "button"; button.dataset.chatId = item.chatId; button.dataset.sortTime = String(item.chat.updatedAt || item.chat.lastMessageAt || 0);
      const avatar = document.createElement("span"); avatar.className = "chat-avatar";
      if (item.avatarUrl) { const img = document.createElement("img"); img.src = item.avatarUrl; img.alt = ""; img.loading = "lazy"; img.decoding = "async"; avatar.appendChild(img); }
      else avatar.textContent = (item.name || "م").trim().charAt(0).toUpperCase();
      const copy = document.createElement("span"); copy.className = "chat-item-copy";
      const heading = document.createElement("strong"); heading.textContent = item.name;
      const preview = document.createElement("p"); preview.textContent = item.chat.lastMessage || "ابدأ المحادثة";
      copy.append(heading, preview); button.append(avatar, copy);
      button.addEventListener("click", () => openChat(item.chatId, item.otherUid));
      fragment.appendChild(button);
    });
    container.replaceChildren(fragment);
  } catch (error) { console.error("Render chats error:", error); toast("تعذر عرض المحادثات"); }
}

// =====================================
// RENDER GROUPS
// =====================================

function renderGroups(groups) {
  const container = $("groupList");

  if (!container || !currentUser) return;

  container.innerHTML = "";

  const entries = Object.entries(groups || {}).filter(
    ([id, group]) => group.members?.[currentUser.uid]
  );
  const pinnedGroupIds = new Set(readChatToolList("pinnedGroups"));
  entries.sort((a, b) => Number(pinnedGroupIds.has(b[0])) - Number(pinnedGroupIds.has(a[0])) || Number(b[1]?.lastMessageAt || 0) - Number(a[1]?.lastMessageAt || 0));

  if (!entries.length) {
    container.textContent = "لم تنضم لأي جروب حتى الآن";
    return;
  }

  entries.forEach(([groupId, group]) => {
    const button = document.createElement("button");

    button.className = "group-item";
    button.type = "button";
    button.dataset.groupId = groupId; button.dataset.sortTime = String(group.lastMessageAt || 0);

    const heading = document.createElement("strong");
    heading.textContent = group.name || "جروب";
    if (group.imageUrl) {
      const image = document.createElement("img");
      image.src = group.imageUrl;
      image.alt = "";
      image.loading = "lazy";
      image.style.cssText = "width:42px;height:42px;object-fit:cover;border-radius:10px;margin-left:8px;vertical-align:middle";
      button.appendChild(image);
    }

    const preview = document.createElement("p");

    preview.textContent =
      group.lastMessage || "ابدأ الحديث في الجروب";

    button.appendChild(heading);
    button.appendChild(preview);

    button.addEventListener("click", () => {
      openGroup(groupId, group.name);
    });

    container.appendChild(button);
  });
}

// =====================================
// SEARCH USERS
// =====================================

async function searchForUsers() {
  const input = $("searchInput");
  const searchText = input?.value.trim();

  if (!currentUser) {
    toast("سجل الدخول أولاً");
    return;
  }

  if (!searchText) {
    toast("اكتب الاسم أو رقم الهاتف");
    return;
  }

  const container = $("chatList");

  if (!container) return;

  container.innerHTML = "جاري البحث...";

  try {
    let results = [];

    const looksLikePhone = /^[+٠-٩۰-۹0-9\s()\-]+$/.test(searchText);
    const looksLikeCode = /^BC[-_ ]?[A-Z0-9]{5,}$/i.test(searchText.trim());

    if (looksLikeCode) {
      const cleanCode = searchText.replace(/[\s_-]/g, "").toUpperCase();
      const codeQuery = query(ref(database, "publicProfiles"), orderByChild("userCode"), equalTo(cleanCode), limitToFirst(1));
      const codeSnapshot = await get(codeQuery);
      if (codeSnapshot.exists()) results = Object.values(codeSnapshot.val());
    } else if (looksLikePhone) {
      const phone = normalizePhone(searchText);

      const user = await findUserByPhone(phone);

      if (user) {
        results = [user];
      }
    }

    if (!results.length && !looksLikePhone && !looksLikeCode) {
      results = await searchUsersByName(searchText);
    }

    results = (results || []).filter(
      user => user.uid !== currentUser.uid
    );

    container.innerHTML = "";

    if (!results.length) {
      container.textContent = "لم يتم العثور على مستخدم";
      return;
    }

    results.forEach(user => {
      const button = document.createElement("button");

      button.className = "chat-item";
      button.type = "button";

      const name = document.createElement("strong");
      name.textContent = user.displayName || "مستخدم";
      if (user.avatarUrl) {
        const avatar = document.createElement("img");
        avatar.src = user.avatarUrl;
        avatar.alt = "";
        avatar.loading = "lazy";
        avatar.style.cssText = "width:38px;height:38px;object-fit:cover;border-radius:50%;margin-left:8px;vertical-align:middle";
        button.appendChild(avatar);
      }

      const phone = document.createElement("p");
      phone.textContent = user.userCode ? "كود المستخدم: " + user.userCode : "مستخدم BLACK CHAT";

      button.appendChild(name);
      button.appendChild(phone);

      button.addEventListener("click", async () => {
        if (button.disabled) return;

        try {
          button.disabled = true;

          const chatId = await createChat(user.uid);

          await openChat(chatId, user.uid);

        } catch (error) {
          console.error("Create chat error:", error);
          toast("تعذر فتح المحادثة: " + error.message);

        } finally {
          button.disabled = false;
        }
      });

      container.appendChild(button);
    });

  } catch (error) {
    console.error("Search error:", error);

    container.textContent = "تعذر البحث عن المستخدمين";

    toast("تأكد من قواعد Firebase واتصال الإنترنت");
  }
}

// يستقبل التطبيق إشعارات التسليم للمحادثات حتى لو لم تكن مفتوحة.
function syncDeliveryListeners(chats) {
  stopDeliveryListeners.forEach(fn => { try { fn(); } catch {} });
  stopDeliveryListeners = [];
  stopNotificationListeners.forEach(fn => { try { fn(); } catch {} });
  stopNotificationListeners = [];
  const me = currentUser;
  if (!me) return;
  for (const chatId of Object.keys(chats || {})) {
    const stop = onValue(ref(database, `messages/${chatId}`), snap => {
      const messages = snap.val() || {};
      for (const [messageId, message] of Object.entries(messages)) {
        if (message?.senderId === me.uid || message?.deliveredTo?.[me.uid] === true) continue;
        set(ref(database, `messages/${chatId}/${messageId}/deliveredTo/${me.uid}`), true).catch(error => console.warn("Delivery receipt:", error));
      }
    }, error => console.warn("Delivery listener:", error));
    stopDeliveryListeners.push(stop);
  }
}

// متابعة آخر رسالة فقط لكل محادثة/جروب؛ خفيفة ولا تسحب سجل الرسائل كله للإشعارات.
function syncChatNotificationListeners(chats) {
  stopNotificationListeners.forEach(fn => { try { fn(); } catch {} });
  stopNotificationListeners = [];
  if (!currentUser) return;
  const attachTime = Date.now();
  for (const chatId of Object.keys(chats || {})) {
    const stop = onChildAdded(query(ref(database, `messages/${chatId}`), limitToLast(1)), snap => {
      const message = snap.val();
      if (message && message.senderId !== currentUser?.uid && Number(message.createdAt || 0) >= attachTime) notifyIncomingMessage(message, chatId, "private");
    }, error => console.warn("Message notification listener:", error));
    stopNotificationListeners.push(stop);
  }
}
function syncGroupNotificationListeners(groups) {
  stopGroupNotificationListeners.forEach(fn => { try { fn(); } catch {} });
  stopGroupNotificationListeners = [];
  if (!currentUser) return;
  const attachTime = Date.now();
  const myGroups = Object.entries(groups || {}).filter(([, group]) => group?.members?.[currentUser.uid]);
  for (const [groupId] of myGroups) {
    const stop = onChildAdded(query(ref(database, `groupMessages/${groupId}`), limitToLast(1)), snap => {
      const message = snap.val();
      if (message && message.senderId !== currentUser?.uid && Number(message.createdAt || 0) >= attachTime) notifyIncomingMessage(message, groupId, "group");
    }, error => console.warn("Group notification listener:", error));
    stopGroupNotificationListeners.push(stop);
  }
}

// =====================================
// MAIN AUTH STATE
// =====================================

onAuthStateChanged(auth, async user => {
  const runId = ++authRunId;

  currentUser = user;

  stopAllListeners();

  currentConversation = null;
  chatRenderId++;

  if (!user) {
    showScreen("authScreen");
    showMessage("" );

    if ($("chatList")) {
      $("chatList").innerHTML = "";
    }

    if ($("groupList")) {
      $("groupList").innerHTML = "";
    }

    return;
  }

  showScreen("mainScreen");

  if ($("welcomeName")) {
    $("welcomeName").textContent =
      user.displayName || "أهلاً بك في BLACK CHAT";
  }

  try {
    const oldUser = await getUser(user.uid);

    if (runId !== authRunId) return;

    await saveUser(user.uid, {
      ...(oldUser || {}),
      uid: user.uid,
      email: user.email || "",
      phoneNumber: user.phoneNumber || "",
      displayName:
        user.displayName ||
        oldUser?.displayName ||
        "مستخدم",
      bio: oldUser?.bio || ""
    });

    if (runId !== authRunId) return;

  } catch (error) {
    console.error("Save user error:", error);

    toast("تعذر حفظ بيانات المستخدم: " + error.message);
  }

  if (runId !== authRunId) return;

  try {
    stopChats = listenMyChats(chats => { renderChats(chats); syncChatNotificationListeners(chats); });

    stopGroups = listenData(
      "groups",
      groups => { renderGroups(groups || {}); syncGroupNotificationListeners(groups || {}); }
    );

    startStoriesListener();

  } catch (error) {
    console.error("Listeners error:", error);
    toast("تعذر تحميل المحادثات والجروبات");
  }
});

// =====================================
// TABS
// =====================================

document.querySelectorAll(".tab").forEach(tab => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(item => {
      item.classList.remove("active");
    });

    tab.classList.add("active");

    document.querySelectorAll(".tab-content").forEach(content => {
      content.hidden = true;
    });

    const target = $(tab.dataset.tab + "Tab");

    if (target) {
      target.hidden = false;
    }
  });
});

// =====================================
// PROFILE OPEN
// =====================================

$("profileBtn")?.addEventListener("click", async () => {
  const user = auth.currentUser;

  if (!user) {
    toast("سجل الدخول أولاً");
    return;
  }

  showScreen("profileScreen");

  const nameInput = $("displayName");
  const bioInput = $("userBio");
  const phoneInput = $("profilePhone");
  const codeBox = $("profileUserCode");

  if (nameInput) {
    nameInput.value = user.displayName || "";
  }

  if (bioInput) {
    bioInput.value = "";
  }

  try {
    const data = await getUser(user.uid);

    if (auth.currentUser?.uid !== user.uid) return;

    if (bioInput) bioInput.value = data?.bio || "";
    if ($("profileStatus")) $("profileStatus").value = data?.status || "";
    if (phoneInput) phoneInput.value = data?.phoneNumber || "";
    if (typeof plusEnabled === "function" && plusEnabled("profileSaveDraft")) {
      try {
        const draftKey = `black_plus_profile_draft_${user.uid}`;
        const draft = JSON.parse(localStorage.getItem(draftKey) || "null");
        if (draft && Date.now() - Number(draft.savedAt || 0) < 7 * 86400000 && Number(draft.savedAt || 0) > Number(data?.clientUpdatedAt || 0)) {
          if (nameInput) nameInput.value = draft.name || "";
          if (bioInput) bioInput.value = draft.bio || "";
          if ($("profileStatus")) $("profileStatus").value = draft.status || "";
          toast("تم استرجاع مسودة الملف الشخصي غير المحفوظة");
        } else if (draft && Date.now() - Number(draft.savedAt || 0) >= 7 * 86400000) localStorage.removeItem(draftKey);
      } catch (e) { console.warn("Profile draft restore:", e); }
    }
    if (typeof plusEnabled === "function" && plusEnabled("profileStatusExpiry") && String(data?.status || "").trim()) {
      const updated = Number(data?.statusUpdatedAt || 0);
      if (updated > 0 && Date.now() - updated >= 24 * 60 * 60 * 1000) {
        const noticeKey = `black_plus_status_notice_${user.uid}_${updated}`;
        if (!localStorage.getItem(noticeKey)) { toast("حالتك الشخصية مرّ عليها 24 ساعة؛ راجعها وحدّثها عند الحاجة."); localStorage.setItem(noticeKey, "1"); }
      }
    }
    const statusCount = $("profileStatusCount");
    if (statusCount) statusCount.textContent = `${($("profileStatus")?.value || "").length} / 80`;
    if (codeBox) codeBox.textContent = "كودك: " + (data?.userCode || makeUserCode(user.uid));
    const avatarPreview = $("avatarPreview");
    if (avatarPreview) {
      avatarPreview.hidden = !data?.avatarUrl;
      if (data?.avatarUrl) avatarPreview.src = data.avatarUrl;
    }

  } catch (error) {
    console.error("Profile load error:", error);
    toast("تعذر تحميل بيانات الملف الشخصي");
  }
});

// =====================================
// CLOSE PROFILE
// =====================================

$("closeProfileBtn")?.addEventListener("click", () => {
  showScreen("mainScreen");
});

// =====================================
// SAVE PROFILE
// =====================================

$("profileStatus")?.addEventListener("input", event => { const el=$("profileStatusCount"); if(el) el.textContent=`${event.target.value.length} / 80`; });
$("saveProfileBtn")?.addEventListener("click", async () => {
  const user = auth.currentUser;

  const name = $("displayName")?.value.trim() || "";
  const bio = $("userBio")?.value.trim() || "";
  const statusText = $("profileStatus")?.value.trim().slice(0,80) || "";
  const phone = normalizePhone($("profilePhone")?.value || "");
  const avatarFile = $("avatarInput")?.files?.[0];
  if (phone && !/^\+20\d{10}$/.test(phone)) { toast("رقم الهاتف المصري غير صحيح. اكتب 01xxxxxxxxx"); return; }

  if (!user) {
    toast("سجل الدخول أولاً");
    return;
  }

  if (!name) {
    toast("اكتب اسمك");
    return;
  }

  const button = $("saveProfileBtn");

  if (button) button.disabled = true;

  try {
    await updateProfile(user, {
      displayName: name
    });

    let avatarUrl;
    if (avatarFile) {
      if (!avatarFile.type.startsWith("image/")) throw new Error("الصورة الشخصية لازم تكون صورة");
      const uploadedAvatar = await uploadMediaFile(avatarFile, "avatars");
      avatarUrl = uploadedAvatar.url;
    }

    const profileSavedAt = Date.now();
    await updateUser(user.uid, {
      displayName: name,
      bio,
      phoneNumber: phone,
      status: statusText,
      statusUpdatedAt: profileSavedAt,
      clientUpdatedAt: profileSavedAt,
      ...(avatarUrl ? { avatarUrl } : {})
    });
    try { localStorage.removeItem(`black_plus_profile_draft_${user.uid}`); } catch {}
    if (avatarUrl) publicProfileCache.clear();
    if (avatarUrl && $("avatarPreview")) {
      $("avatarPreview").src = avatarUrl;
      $("avatarPreview").hidden = false;
    }
    if ($("avatarInput")) $("avatarInput").value = "";

    if ($("welcomeName")) {
      $("welcomeName").textContent = name;
    }

    toast("تم حفظ الملف الشخصي بنجاح");
    showScreen("mainScreen");

  } catch (error) {
    console.error("Profile save error:", error);
    toast("تعذر حفظ الملف الشخصي: " + error.message);

  } finally {
    if (button) button.disabled = false;
  }
});

// =====================================
// GROUP CREATION
// =====================================

$("createGroupBtn")?.addEventListener("click", () => {
  showScreen("createGroupScreen");
});

$("cancelGroupBtn")?.addEventListener("click", () => {
  showScreen("mainScreen");
});

$("confirmCreateGroup")?.addEventListener("click", async () => {
  const name = $("groupName")?.value.trim() || "";

  const description =
    $("groupDescription")?.value.trim() || "";

  if (!name) {
    toast("اكتب اسم الجروب");
    return;
  }

  const button = $("confirmCreateGroup");

  if (button) button.disabled = true;

  try {
    let groupImageUrl = "";
    const imageFile = $("groupImage")?.files?.[0];
    if (imageFile) {
      if (!imageFile.type.startsWith("image/")) throw new Error("صورة الجروب لازم تكون صورة فعلًا");
      const uploaded = await uploadMediaFile(imageFile, "groupAvatars");
      groupImageUrl = uploaded.url;
    }
    await createNewGroup(name, description, groupImageUrl);

    if ($("groupImage")) $("groupImage").value = "";
    if ($("groupName")) {
      $("groupName").value = "";
    }

    if ($("groupDescription")) {
      $("groupDescription").value = "";
    }

    toast("تم إنشاء الجروب بنجاح");
    showScreen("mainScreen");

  } catch (error) {
    console.error("Create group error:", error);
    toast("فشل إنشاء الجروب: " + error.message);

  } finally {
    if (button) button.disabled = false;
  }
});

// =====================================
// SEARCH EVENTS
// =====================================

$("searchBtn")?.addEventListener("click", searchForUsers);

$("searchInput")?.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    searchForUsers();
  }
});

$("newChatBtn")?.addEventListener("click", () => {
  $("searchInput")?.focus();
  toast("اكتب اسم المستخدم أو رقم هاتفه للبحث");
});

// رفع وإرسال الصور والفيديوهات داخل المحادثات.
async function uploadMediaFile(file, folder) {
  if (!file) throw new Error("لم يتم اختيار ملف");
  const mime = String(file.type || "").toLowerCase();
  const fileNameLower = String(file.name || "").toLowerCase();
  // Trust the MIME type first so recorded audio/webm is not misclassified as video.
  const isImage = mime.startsWith("image/") || (!mime && /\.(png|jpe?g|gif|webp|bmp|heic|heif)$/.test(fileNameLower));
  const isVideo = mime.startsWith("video/") || (!mime && /\.(mp4|mov|webm|m4v|avi|mkv)$/.test(fileNameLower));
  const isAudio = mime.startsWith("audio/") || (!mime && /\.(mp3|m4a|aac|ogg|wav|webm|3gp)$/.test(fileNameLower));
  const isFile = !isImage && !isVideo && !isAudio;
  const maxBytes = isImage ? 10 * 1024 * 1024 : isVideo ? 50 * 1024 * 1024 : 20 * 1024 * 1024;
  if (file.size > maxBytes) throw new Error(isImage ? "أقصى حجم للصورة 10 ميجابايت" : isVideo ? "أقصى حجم للفيديو 50 ميجابايت" : "أقصى حجم للملف 20 ميجابايت");
  const user = requireUser();
  const originalFile = file;
  let uploadFile = file;
  if (isImage && !/\.gif$/i.test(file.name || "") && file.size > 1200 * 1024 && typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      const maxSide = 1920;
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d", { alpha: true });
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close?.();
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", 0.84));
      if (blob && blob.size < file.size) uploadFile = new File([blob], (file.name || "image").replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp", lastModified: Date.now() });
    } catch (compressionError) { console.info("Image optimization skipped; uploading original:", compressionError); }
  }
  const safeName = String(uploadFile.name || "media").replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
  const formData = new FormData();
  formData.append("file", uploadFile);
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  formData.append("folder", `black-chat/${folder}/${user.uid}`);
  formData.append("public_id", `${Date.now()}_${Math.random().toString(36).slice(2,10)}_${safeName.replace(/\.[^.]+$/, "")}`);
  const resourceType = isVideo ? "video" : isImage ? "image" : isAudio ? "audio" : "file";
  const endpoint = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/auto/upload`;
  const response = await fetch(endpoint, { method: "POST", body: formData });
  let result = {};
  try { result = await response.json(); } catch (_) {}
  if (!response.ok) {
    const reason = result?.error?.message || `Cloudinary upload failed (${response.status})`;
    throw new Error(reason);
  }
  if (!result.secure_url) throw new Error("Cloudinary لم يرجع رابط الملف");
  return { url: result.secure_url, type: resourceType, fileName: originalFile.name || safeName, publicId: result.public_id || "" };
}

async function sendMediaToCurrentConversation(file) {
  const user = requireUser();
  const conversation = currentConversation;
  if (!conversation) throw new Error("افتح محادثة أولاً");
  const folder = conversation.type === "group" ? `groupMedia/${conversation.id}` : `chatMedia/${conversation.id}`;
  const media = await uploadMediaFile(file, folder);
  const messageRef = conversation.type === "group"
    ? push(ref(database, `groupMessages/${conversation.id}`))
    : push(ref(database, `messages/${conversation.id}`));
  const payload = {
    senderId: user.uid,
    senderName: user.displayName || "مستخدم",
    text: "",
    type: media.type,
    mediaUrl: media.url,
    fileName: media.fileName,
    createdAt: serverTimestamp(),
    deliveredTo: { [user.uid]: true },
    readBy: { [user.uid]: true },
    ...(typeof blackFixActiveReply !== "undefined" && blackFixActiveReply ? { replyTo: { ...blackFixActiveReply } } : {})
  };
  if (conversation.type === "private") {
    const member = await get(ref(database, `chats/${conversation.id}/participants/${user.uid}`));
    if (!member.exists() || member.val() !== true) throw new Error("أنت لست عضواً في هذه المحادثة");
    const otherUid = conversation.otherUid;
    if (otherUid) {
      const [mine, theirs] = await Promise.all([
        get(ref(database, `blocks/${user.uid}/${otherUid}`)),
        get(ref(database, `blocks/${otherUid}/${user.uid}`))
      ]);
      if (mine.exists() || theirs.exists()) throw new Error("لا يمكن إرسال الملف بسبب الحظر");
    }
    await set(messageRef, payload);
    update(ref(database, `chats/${conversation.id}`), { lastMessage: media.type === "image" ? "📷 صورة" : media.type === "video" ? "🎥 فيديو" : media.type === "audio" ? "🎙️ رسالة صوتية" : "📎 ملف", updatedAt: serverTimestamp() }).catch(error => console.warn("Media chat preview update:", error));
  } else {
    const group = await getGroup(conversation.id);
    if (!group?.members?.[user.uid]) throw new Error("أنت لست عضواً في هذا الجروب");
    await set(messageRef, payload);
    update(ref(database, `groups/${conversation.id}`), { lastMessage: media.type === "image" ? "📷 صورة" : media.type === "video" ? "🎥 فيديو" : media.type === "audio" ? "🎙️ رسالة صوتية" : "📎 ملف", lastMessageAt: serverTimestamp() }).catch(error => console.warn("Media group preview update:", error));
  }
  return messageRef.key;
}

// =====================================
// SEND MESSAGE
// =====================================

async function sendCurrentMessage() {
  const input = $("messageInput");

  const message = input?.value.trim() || "";

  if (!message) return;

  if (!currentConversation) {
    toast("افتح محادثة أولاً");
    return;
  }

  if (!currentUser) {
    toast("سجل الدخول أولاً");
    return;
  }

  const conversation = { ...currentConversation };
  if (conversation.type === "group" && typeof plusEnabled === "function" && plusEnabled("groupConfirmSend") && message.length > 800 && !confirm("الرسالة طويلة. هل تريد إرسالها للجروب؟")) return;

  const button = $("sendMessageBtn");

  if (button) button.disabled = true;

  try {
    if (conversation.type === "private") {
      await sendMessage(conversation.id, message);

    } else if (conversation.type === "group") {
      await sendGroupMessage(conversation.id, message);
    }

    if (
      currentConversation?.id === conversation.id &&
      input
    ) {
      input.value = "";
      clearBlackChatDraft(conversation);
    }

  } catch (error) {
    console.error("Send message error:", error);
    toast("فشل إرسال الرسالة: " + error.message);

  } finally {
    if (button) button.disabled = false;
  }
}

$("sendMessageBtn")?.addEventListener(
  "click",
  sendCurrentMessage
);

$("messageInput")?.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey && !event.ctrlKey && !event.metaKey && readChatToolPref("enterToSend", true)) {
    event.preventDefault();
    sendCurrentMessage();
  }
});


// ملصقات سريعة؛ تُرسل كرسائل نصية عادية لتظل متوافقة مع قواعد البيانات الحالية.
$("stickerToggleBtn")?.addEventListener("click", () => { $("stickerPanel").hidden = !$("stickerPanel").hidden; });
$("stickerPanel")?.querySelectorAll("[data-sticker]").forEach(button => button.addEventListener("click", async () => {
  const emoji = button.dataset.sticker; const conversation = currentConversation;
  if (!conversation) { toast("افتح محادثة أولاً"); return; }
  try {
    if (conversation.type === "group") await sendGroupMessage(conversation.id, emoji);
    else await sendMessage(conversation.id, emoji);
    $("stickerPanel").hidden = true;
  } catch (error) { toast("تعذر إرسال الملصق: " + error.message); }
}));

// =====================================
// BACK TO MAIN
// =====================================

$("backBtn")?.addEventListener("click", () => {
  if (typeof plusEnabled === "function" && plusEnabled("chatConfirmExit") && !confirm("تأكيد الرجوع من المحادثة؟")) return;
  stopCurrentMessages();
  if (typeof stopPresenceWatch === "function") stopPresenceWatch();
  stopPresenceWatch = null;
  currentConversation = null;

  showScreen("mainScreen");
});

// =====================================
// STORIES — صور وفيديوهات لمدة 24 ساعة
// =====================================
function startStoriesListener() {
  if (typeof stopStories === "function") stopStories();
  stopStories = onValue(ref(database, "stories"), snapshot => {
    renderStories(snapshot.exists() ? snapshot.val() : {});
  }, error => {
    console.error("Stories listener error:", error);
    toast("تعذر تحميل الحالات: " + error.message);
  });
}

function renderStories(allStories) {
  const list = $("storyList");
  if (!list) return;
  list.innerHTML = "";
  const now = Date.now();
  const groups = Object.entries(allStories || {}).map(([uid, items]) => ({
    uid,
    items: Object.entries(items || {}).map(([id, story]) => ({ ...story, id, uid }))
      .filter(story => Number(story.expiresAt || 0) > now)
      .sort((a,b) => Number(a.createdAt || 0) - Number(b.createdAt || 0))
  })).filter(group => group.items.length);
  groups.sort((a,b) => (a.uid === currentUser?.uid ? -1 : b.uid === currentUser?.uid ? 1 : 0));
  if (!groups.length) {
    const empty = document.createElement("p");
    empty.textContent = "لسه مفيش حالات. انشر أول حالة ليك!";
    empty.style.color = "#999";
    list.appendChild(empty);
    return;
  }
  groups.forEach(group => {
    const latest = group.items[group.items.length - 1];
    const card = document.createElement("button");
    card.type = "button";
    card.className = "story-card";
    const avatar = document.createElement("span");
    avatar.className = "story-avatar";
    if (latest.type === "image") {
      const img = document.createElement("img"); img.src = latest.mediaUrl; img.alt = ""; avatar.appendChild(img);
    } else { avatar.textContent = "▶"; }
    const name = document.createElement("small");
    name.textContent = group.uid === currentUser?.uid ? "حالتك" : (latest.displayName || "مستخدم");
    card.append(avatar, name);
    card.addEventListener("click", () => showStoryGroup(group.items, 0));
    list.appendChild(card);
  });
}

let activeStory = null;
function showStoryGroup(items, index) {
  const story = items[index];
  if (!story) { closeStoryViewer(); return; }
  document.querySelectorAll(".story-music-player audio").forEach(audio => { audio.pause(); audio.removeAttribute("src"); audio.load(); });
  document.querySelectorAll(".story-music-player").forEach(node => node.remove());
  activeStory = story;
  $("storyViewerName").textContent = story.displayName || "حالة";
  if (currentUser && story.uid !== currentUser.uid) {
    set(ref(database, `stories/${story.uid}/${story.id}/views/${currentUser.uid}`), { uid: currentUser.uid, viewedAt: Date.now() }).catch(error => console.warn("Story view:", error));
  }
  $("storyViewerCaption").textContent = story.caption || "";
  const mediaBox = $("storyViewerMedia"); mediaBox.innerHTML = "";
  const media = document.createElement(story.type === "video" ? "video" : "img");
  media.src = story.mediaUrl;
  if (story.type === "video") { media.controls = true; media.autoplay = true; media.playsInline = true; }
  mediaBox.appendChild(media);
  if (story.musicUrl) {
    const player = document.createElement("div"); player.className = "story-music-player";
    const audio = document.createElement("audio"); audio.controls = true; audio.autoplay = true; audio.preload = "metadata"; audio.src = story.musicUrl;
    player.appendChild(audio); mediaBox.parentNode.insertBefore(player, $("storyViewerCaption"));
    audio.play?.().catch(() => {});
  }
  $("storyViewer").hidden = false;
  mediaBox.onclick = () => showStoryGroup(items, index + 1);
}

$("sendStoryReplyBtn")?.addEventListener("click", async () => {
  const story = activeStory;
  const input = $("storyReplyInput");
  const reply = input?.value.trim() || "";
  if (!story || !currentUser) { toast("افتح حالة الأول"); return; }
  if (story.uid === currentUser.uid) { toast("مينفعش ترد على حالتك بنفسك"); return; }
  if (!reply) { toast("اكتب ردك الأول"); return; }
  const button = $("sendStoryReplyBtn"); if (button) button.disabled = true;
  try {
    const chatId = await createChat(story.uid);
    const storyText = story.caption ? `\nالحالة: ${story.caption}` : "";
    await sendMessage(chatId, `↩ رد على حالتك${storyText}\n\n${reply}`);
    input.value = "";
    toast("تم إرسال ردك لصاحب الحالة في المحادثة الخاصة");
  } catch (error) {
    console.error("Story reply error:", error);
    toast("تعذر إرسال الرد: " + error.message);
  } finally { if (button) button.disabled = false; }
});

document.querySelectorAll("[data-story-reaction]").forEach(button => {
  button.addEventListener("click", async () => {
    if (!activeStory || !currentUser || activeStory.uid === currentUser.uid) { toast("التفاعل متاح على حالات الآخرين"); return; }
    const emoji = button.dataset.storyReaction;
    try {
      await set(ref(database, `stories/${activeStory.uid}/${activeStory.id}/reactions/${currentUser.uid}`), { emoji, displayName: currentUser.displayName || "مستخدم", createdAt: Date.now() });
      toast("تم إرسال تفاعلك على الحالة");
    } catch (error) { toast("تعذر إرسال التفاعل: " + error.message); }
  });
});

function closeStoryViewer() {
  const video = $("storyViewerMedia")?.querySelector("video");
  if (video) { video.pause(); video.removeAttribute("src"); video.load(); }
  document.querySelectorAll(".story-music-player audio").forEach(audio => { audio.pause(); audio.removeAttribute("src"); audio.load(); });
  document.querySelectorAll(".story-music-player").forEach(node => node.remove());
  $("storyViewer").hidden = true;
  activeStory = null;
}
$("closeStoryViewer")?.addEventListener("click", closeStoryViewer);
document.addEventListener("keydown", event => { if (event.key === "Escape" && !$("storyViewer")?.hidden) closeStoryViewer(); });

$("addStoryBtn")?.addEventListener("click", async () => {
  const picker = document.createElement("input"); picker.type = "file"; picker.accept = "image/*,video/*";
  picker.onchange = async () => {
    const file = picker.files?.[0]; if (!file) return;
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) { toast("الحالة تقبل الصور والفيديوهات فقط"); return; }
    const caption = prompt("اكتب وصفًا للحالة (اختياري):") || "";
    const musicPicker = document.createElement("input"); musicPicker.type = "file"; musicPicker.accept = "audio/*";
    const chooseMusic = confirm("تحب تضيف موسيقى من موبايلك للحالة؟ اضغط موافق لاختيار ملف صوتي، أو إلغاء للنشر بدون موسيقى.");
    let musicFile = null;
    if (chooseMusic) {
      await new Promise(resolve => { musicPicker.onchange = () => { musicFile = musicPicker.files?.[0] || null; resolve(); }; musicPicker.oncancel = resolve; musicPicker.click(); setTimeout(resolve, 10000); });
    }
    const button = $("addStoryBtn"); if (button) button.disabled = true;
    try {
      const user = requireUser();
      const media = await uploadMediaFile(file, "stories");
      let musicUrl = "";
      if (musicFile) {
        if (!musicFile.type.startsWith("audio/")) throw new Error("اختار ملف صوتي صحيح");
        if (musicFile.size > 20 * 1024 * 1024) throw new Error("حجم الموسيقى لازم يكون أقل من 20 ميجابايت");
        const music = await uploadMediaFile(musicFile, "storyMusic"); musicUrl = music.url;
      }
      const storyRef = push(ref(database, `stories/${user.uid}`)); const now = Date.now();
      await set(storyRef, { uid:user.uid, displayName:user.displayName||"مستخدم", type:media.type, mediaUrl:media.url, fileName:media.fileName, musicUrl, musicName:musicFile?.name || "", caption:caption.slice(0,300), createdAt:now, expiresAt:now+24*60*60*1000 });
      toast("تم نشر الحالة لمدة 24 ساعة" + (musicUrl ? " مع الموسيقى 🎵" : ""));
    } catch (error) { console.error("Story upload error:", error); toast("تعذر نشر الحالة: " + error.message); }
    finally { if (button) button.disabled = false; }
  };
  picker.click();
});

// =====================================
// ATTACHMENTS — صور وفيديوهات المحادثات
// =====================================

$("attachBtn")?.addEventListener("click", () => {
  const picker = $("fileInput");
  if (picker) { picker.accept = "image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip"; picker.click(); }
});

let pendingMediaFile=null,pendingMediaObjectUrl="";
function closeMediaPreview(){const modal=$("mediaPreviewModal");if(modal)modal.hidden=true;if(pendingMediaObjectUrl){URL.revokeObjectURL(pendingMediaObjectUrl);pendingMediaObjectUrl="";}pendingMediaFile=null;const picker=$("fileInput");if(picker)picker.value="";}
function showMediaPreview(file){closeMediaPreview();pendingMediaFile=file;const body=$("mediaPreviewBody");body.replaceChildren();const type=String(file.type||"");const info=document.createElement("p");info.textContent=`${file.name||"ملف"} · ${(file.size/1024/1024).toFixed(2)} MB`;
 if(type.startsWith("image/")||type.startsWith("video/")||type.startsWith("audio/")){pendingMediaObjectUrl=URL.createObjectURL(file);let el;if(type.startsWith("image/")){el=document.createElement("img");el.alt="معاينة الصورة";}else if(type.startsWith("video/")){el=document.createElement("video");el.controls=true;el.playsInline=true;}else{el=document.createElement("audio");el.controls=true;}el.src=pendingMediaObjectUrl;body.append(el,info);}else body.append(info);
 $("mediaPreviewModal").hidden=false;}
async function confirmMediaPreview(){const file=pendingMediaFile;if(!file)return;const btn=$("mediaPreviewSend");btn.disabled=true;btn.textContent="جاري الرفع...";try{await sendMediaToCurrentConversation(file);toast("تم إرسال المرفق");closeMediaPreview();}catch(error){console.error("Media send error:",error);toast("تعذر رفع الملف: "+error.message);}finally{btn.disabled=false;btn.textContent="إرسال الآن";}}
$("fileInput")?.addEventListener("change",event=>{const file=event.target.files?.[0];if(file)showMediaPreview(file);});
$("mediaPreviewSend")?.addEventListener("click",confirmMediaPreview);
$("mediaPreviewClose")?.addEventListener("click",closeMediaPreview);$("mediaPreviewCancel")?.addEventListener("click",closeMediaPreview);
$("mediaPreviewModal")?.addEventListener("click",event=>{if(event.target===$("mediaPreviewModal"))closeMediaPreview();});


// =====================================
// UNUSED FEATURES
// =====================================

// Voice recorder state is shared by the single capture-phase WhatsApp-style handler near the reliability patch.
let voiceRecorder = null, voiceStream = null, voiceChunks = [];

// خلفية مستقلة لكل محادثة، محفوظة على جهاز المستخدم.
$("chatBackgroundBtn")?.addEventListener("click", () => {
  if (!currentConversation) { toast("افتح محادثة الأول"); return; }
  $("chatBgPickerModal").hidden = false;
});
$("closeChatBgPicker")?.addEventListener("click", () => { $("chatBgPickerModal").hidden = true; });
$("chatBgPickerModal")?.addEventListener("click", event => { if (event.target === $("chatBgPickerModal")) $("chatBgPickerModal").hidden = true; });
$("chatBgPickerModal")?.querySelectorAll("[data-chat-bg]").forEach(button => button.addEventListener("click", () => {
  if (!currentConversation) return;
  const color = button.dataset.chatBg;
  try { localStorage.setItem(`blackchat-bg-${currentConversation.id}`, color); } catch {}
  const screen = $("chatScreen");
  screen.style.background = color;
  $("messages").style.background = color;
  screen.querySelector(".chat-header").style.background = color;
  screen.querySelector(".message-tools").style.background = color;
  $("chatBgPickerModal").hidden = true;
  toast("تم تغيير خلفية المحادثة");
}));
function applyChatBackground() {
  if (!currentConversation) return;
  let color = "#101820";
  try { color = localStorage.getItem(`blackchat-bg-${currentConversation.id}`) || color; } catch {}
  const screen = $("chatScreen"); if (!screen) return;
  screen.style.background = color;
  [".messages",".chat-header",".message-tools"].forEach(sel => { const el=screen.querySelector(sel); if(el) el.style.background=color; });
}

// مكالمات WebRTC صوت/فيديو بإشارات Firebase. جودة الاتصال تعتمد على دعم الشبكة؛ TURN يحسن الاتصال عبر بعض الشبكات.
let activePeer = null, activeCallRef = null, activeCallUnsubs = [], localCallStream = null, incomingCallData = null, callStarting = false;
const rtcConfig = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }] };
function stopCallListeners() { activeCallUnsubs.forEach(fn => { try { fn(); } catch {} }); activeCallUnsubs=[]; }
function showCallOverlay(title, text) { $("callTitle").textContent=title; $("incomingCallText").textContent=text; $("callOverlay").hidden=false; }
function hideCallOverlay() { stopIncomingCallTone(); stopOutgoingCallTone(); $("callOverlay").hidden=true; ["remoteCallVideo","localCallVideo"].forEach(id=>{const el=$(id);if(el){el.srcObject=null;}}); $("remoteCallAudio").srcObject=null; }
function bindCallMedia(stream, video) { if(video){$("remoteCallVideo").srcObject=stream;$("remoteCallVideo").hidden=false;$("remoteCallVideo").play?.().catch(()=>{});}else{$("remoteCallAudio").srcObject=stream;$("remoteCallVideo").hidden=true;$("remoteCallAudio").play?.().catch(()=>{});} }
async function startCall(isVideo=false) {
  if (typeof plusEnabled === "function" && plusEnabled("callAudioOnly")) isVideo = false;
  if (!currentConversation || currentConversation.type !== "private") { toast("المكالمات متاحة داخل المحادثات الخاصة حالياً"); return; }
  if (activePeer || callStarting) { toast("فيه مكالمة شغالة أو جاري تجهيزها"); return; }
  const otherUid=currentConversation.otherUid; if(!otherUid) return;
  callStarting = true;
  const trigger = $(isVideo ? "videoCallBtn" : "callBtn");
  if (trigger) trigger.disabled = true;
  showCallOverlay(isVideo ? "مكالمة فيديو" : "مكالمة صوتية", "بنجهز المكالمة... اسمح باستخدام الميكروفون عند ظهور الطلب.");
  startOutgoingCallTone();
  $("acceptCallBtn").hidden=true; $("rejectCallBtn").hidden=true; $("endCallBtn").hidden=true;
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("المتصفح لا يدعم المكالمات أو يحتاج اتصال HTTPS");
    localCallStream=await navigator.mediaDevices.getUserMedia(typeof plusCallConstraints === "function" ? plusCallConstraints(isVideo) : {audio:true,video:isVideo});
    if (typeof applyPlusCallTrackDefaults === "function") applyPlusCallTrackDefaults(localCallStream,isVideo);
    const callRef=push(ref(database, `calls/${otherUid}`)); activeCallRef=callRef;
    const callPath=`calls/${otherUid}/${callRef.key}`;
    const pc=new RTCPeerConnection(rtcConfig); activePeer=pc;
    pc.onconnectionstatechange = () => { if (pc.connectionState === "failed") { toast("الاتصال فشل؛ جرّب الاتصال مرة تانية"); endCall(true); } };
    const queuedIce=[]; let callNodeReady=false;
    localCallStream.getTracks().forEach(track=>pc.addTrack(track,localCallStream));
    $("localCallVideo").srcObject=localCallStream; $("localCallVideo").hidden=!isVideo; $("remoteCallVideo").hidden=!isVideo;
    pc.ontrack=e=>{stopOutgoingCallTone();const stream=e.streams?.[0]||new MediaStream([e.track]);bindCallMedia(stream,isVideo);};
    pc.onicecandidate=e=>{if(!e.candidate)return; if(!callNodeReady){queuedIce.push(e.candidate.toJSON());return;} const c=push(ref(database,`${callPath}/callerCandidates`));set(c,e.candidate.toJSON()).catch(console.warn);};
    const offer=await pc.createOffer(); await pc.setLocalDescription(offer);
    await set(callRef,{callerUid:currentUser.uid,callerName:currentUser.displayName||"مستخدم",calleeUid:otherUid,type:isVideo?"video":"audio",status:"ringing",offer:{type:offer.type,sdp:offer.sdp},createdAt:Date.now()});
    callNodeReady=true; for(const candidate of queuedIce){const c=push(ref(database,`${callPath}/callerCandidates`));await set(c,candidate);}
    showCallOverlay(isVideo?"مكالمة فيديو":"مكالمة صوتية","جاري الاتصال بالطرف الآخر...");
    $("acceptCallBtn").hidden=true;$("rejectCallBtn").hidden=true;$("endCallBtn").hidden=false;$("muteCallBtn").hidden=false;$("cameraCallBtn").hidden=!isVideo;
    const pendingRemoteIce=[]; let remoteDescriptionReady=false;
    const flushRemoteIce=async()=>{while(pendingRemoteIce.length){const candidate=pendingRemoteIce.shift();try{await pc.addIceCandidate(new RTCIceCandidate(candidate));}catch(e){console.warn("Remote ICE candidate:",e);}}};
    const calleeStop=onChildAdded(ref(database,`${callPath}/calleeCandidates`),snap=>{if(!snap.exists())return;const candidate=snap.val();if(!remoteDescriptionReady){pendingRemoteIce.push(candidate);return;}pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(console.warn);});
    const answerStopSafe=onValue(ref(database,`${callPath}/answer`),async snap=>{if(snap.exists()&&pc.signalingState==="have-local-offer"&&!remoteDescriptionReady){try{await pc.setRemoteDescription(new RTCSessionDescription(snap.val()));remoteDescriptionReady=true;await flushRemoteIce();}catch(e){console.warn("Set remote answer:",e);}}});
    const statusStop=onValue(ref(database,`${callPath}/status`),snap=>{if(snap.val()==="ended")endCall(false);});
    activeCallUnsubs.push(answerStopSafe,calleeStop,statusStop);
  } catch(error) { console.error("Call start:",error); toast("تعذر بدء المكالمة: "+(error.message||error)); await endCall(true); }
  finally { callStarting = false; if (trigger) trigger.disabled = false; }
}
let acceptingIncomingCall = false;
let endingCall = false;
async function acceptIncomingCall() {
  stopIncomingCallTone();
  const incoming = incomingCallData;
  if (!incoming || activePeer || acceptingIncomingCall) return;
  acceptingIncomingCall = true;
  const acceptBtn = $("acceptCallBtn");
  if (acceptBtn) { acceptBtn.disabled = true; acceptBtn.textContent = "جاري الاتصال..."; }
  showCallOverlay(incoming.type === "video" ? "مكالمة فيديو" : "مكالمة صوتية", "بنجهز الميكروفون والاتصال...");
  const isVideo = incoming.type === "video" && !(typeof plusEnabled === "function" && plusEnabled("callAudioOnly"));
  const callPath = `calls/${currentUser.uid}/${incoming.key}`;
  activeCallRef = ref(database, callPath);
  try {
    localCallStream = await navigator.mediaDevices.getUserMedia(typeof plusCallConstraints === "function" ? plusCallConstraints(isVideo) : { audio: true, video: isVideo });
    if (typeof applyPlusCallTrackDefaults === "function") applyPlusCallTrackDefaults(localCallStream,isVideo);
    const pc = new RTCPeerConnection(rtcConfig); activePeer = pc;
    localCallStream.getTracks().forEach(track => pc.addTrack(track, localCallStream));
    $("localCallVideo").srcObject = localCallStream; $("localCallVideo").hidden = !isVideo;
    pc.ontrack = e => { const stream = e.streams?.[0] || new MediaStream([e.track]); bindCallMedia(stream, isVideo); };
    pc.onicecandidate = e => { if (e.candidate) { const c = push(ref(database, `${callPath}/calleeCandidates`)); set(c, e.candidate.toJSON()).catch(console.warn); } };
    pc.onconnectionstatechange = () => { if (pc.connectionState === "failed") { toast("الاتصال فشل؛ جرّب الاتصال مرة تانية"); endCall(true); } };
    await pc.setRemoteDescription(new RTCSessionDescription(incoming.offer));
    const answer = await pc.createAnswer(); await pc.setLocalDescription(answer);
    const callerStop = onChildAdded(ref(database, `${callPath}/callerCandidates`), snap => { if (snap.exists()) pc.addIceCandidate(new RTCIceCandidate(snap.val())).catch(console.warn); });
    const statusStop = onValue(ref(database, `${callPath}/status`), snap => { if (snap.val() === "ended") endCall(false); });
    activeCallUnsubs.push(callerStop, statusStop);
    await update(ref(database, callPath), { answer: { type: answer.type, sdp: answer.sdp }, status: "accepted", acceptedAt: Date.now() });
    incomingCallData = null;
    $("acceptCallBtn").hidden = true; $("rejectCallBtn").hidden = true; $("endCallBtn").hidden = false; $("muteCallBtn").hidden = false; $("cameraCallBtn").hidden = !isVideo;
    showCallOverlay(isVideo ? "مكالمة فيديو" : "مكالمة صوتية", "أنت الآن في المكالمة");
  } catch (error) {
    console.error("Accept call:", error);
    toast("تعذر قبول المكالمة: " + (error.message || error));
    await endCall(true);
  } finally {
    acceptingIncomingCall = false;
    if (acceptBtn) { acceptBtn.disabled = false; acceptBtn.textContent = "قبول"; }
  }
}
async function endCall(notify = true) {
  if (endingCall) return;
  endingCall = true;
  const callToUpdate = activeCallRef;
  const peer = activePeer;
  const stream = localCallStream;
  // Tear down the local media and UI immediately; Firebase notification runs in the background.
  stopCallListeners();
  activePeer = null; localCallStream = null; activeCallRef = null; incomingCallData = null;
  try { if (peer) { peer.ontrack = null; peer.onicecandidate = null; peer.onconnectionstatechange = null; peer.close(); } } catch (e) { console.warn("Peer cleanup:", e); }
  try { if (stream) stream.getTracks().forEach(track => { try { track.stop(); } catch {} }); } catch {}
  hideCallOverlay();
  ["acceptCallBtn", "rejectCallBtn", "endCallBtn", "muteCallBtn", "cameraCallBtn"].forEach(id => { const button = $(id); if (button) { button.hidden = true; button.disabled = false; } });
  endingCall = false;
  if (notify && callToUpdate) update(callToUpdate, { status: "ended", endedAt: Date.now() }).catch(error => console.warn("Call end signal:", error));
}
$("callBtn")?.addEventListener("click",()=>startCall(false));
$("videoCallBtn")?.addEventListener("click",()=>startCall(true));
$("acceptCallBtn")?.addEventListener("click",acceptIncomingCall);
$("rejectCallBtn")?.addEventListener("click",()=>{if(incomingCallData){const callRef=ref(database,`calls/${currentUser.uid}/${incomingCallData.key}`);update(callRef,{status:"ended",endedAt:Date.now()}).catch(console.warn);}endCall(false);});
$("endCallBtn")?.addEventListener("click",()=>{if(typeof plusEnabled==="function"&&plusEnabled("callConfirmEnd")&&!confirm("إنهاء المكالمة الحالية؟"))return;endCall(true);});
$("muteCallBtn")?.addEventListener("click",()=>{const track=localCallStream?.getAudioTracks()[0];if(track){track.enabled=!track.enabled;$("muteCallBtn").textContent=track.enabled?"كتم الصوت":"تشغيل الصوت";}});
$("cameraCallBtn")?.addEventListener("click",()=>{const track=localCallStream?.getVideoTracks()[0];if(track){track.enabled=!track.enabled;$("cameraCallBtn").textContent=track.enabled?"إيقاف الكاميرا":"تشغيل الكاميرا";}});
function listenIncomingCalls(user){if(typeof stopIncomingCalls==="function")stopIncomingCalls();stopIncomingCalls=onValue(ref(database,`calls/${user.uid}`),snap=>{if(activePeer||incomingCallData||acceptingIncomingCall)return;const calls=snap.val()||{};const entry=Object.entries(calls).filter(([key,c])=>c?.status==="ringing"&&c.callerUid!==user.uid&&c.calleeUid===user.uid&&Date.now()-Number(c.createdAt||0)<90000).sort((a,b)=>Number(b[1].createdAt||0)-Number(a[1].createdAt||0))[0];if(!entry)return;const [key,call]=entry;
if(typeof plusEnabled==="function"&&plusEnabled("privacyBlockCalls")){
  update(ref(database,`calls/${user.uid}/${key}`),{status:"ended",endedAt:Date.now(),rejectedByPrivacy:true}).catch(error=>console.warn("Auto-reject incoming call:",error));
  return;
}
incomingCallData={...call,key};showCallOverlay(call.type==="video"?"مكالمة فيديو واردة":"مكالمة صوتية واردة",`${call.callerName||"مستخدم"} يتصل بك`);startIncomingCallTone();$("acceptCallBtn").hidden=false;$("acceptCallBtn").disabled=false;$("acceptCallBtn").textContent="قبول";$("rejectCallBtn").hidden=false;$("endCallBtn").hidden=true;$("muteCallBtn").hidden=true;$("cameraCallBtn").hidden=true;});}


let groupManageBusy = false;
let selectedGroupTransferUid = "";
async function openGroupManageModal() {
  if (!currentConversation || currentConversation.type !== "group") return;
  const groupId = currentConversation.id;
  const modal = $("groupManageModal");
  const list = $("groupMembersList");
  if (!modal || !list) return;
  modal.hidden = false;
  list.innerHTML = "<p>جاري تحميل الأعضاء...</p>";
  $("groupAddCodeInput").value = "";
  try {
    const group = await getGroup(groupId);
    if (!group || currentConversation?.id !== groupId) return;
    const me = currentUser.uid;
    const myRole = group.members?.[me]?.role || "member";
    $("groupManageTitle").textContent = `إدارة ${group.name || "الجروب"}`;
    $("groupManageSubtitle").textContent = `${Object.keys(group.members || {}).length} عضو · صلاحيتك: ${myRole === "owner" ? "المالك" : myRole === "admin" ? "أدمن" : "عضو"}`;
    const members = Object.entries(group.members || {});
    const adminCandidates = members.filter(([uid, m]) => uid !== me && m.role === "admin");
    const transferBox = $("groupTransferBox");
    const transferChoices = $("groupTransferChoices");
    selectedGroupTransferUid = "";
    transferBox.hidden = !(myRole === "owner" && adminCandidates.length);
    $("groupAddMemberBtn").disabled = myRole === "member";
    $("groupAddCodeInput").disabled = myRole === "member";
    transferChoices.innerHTML = "";
    const profileSnaps = await Promise.all(members.map(([uid]) => get(ref(database, `publicProfiles/${uid}`))));
    const profileByUid = new Map(members.map(([uid], index) => [uid, profileSnaps[index].val() || {}]));
    for (const [uid] of adminCandidates) {
      const profile = profileByUid.get(uid) || {};
      const option = document.createElement("button");
      option.type = "button"; option.className = "group-transfer-choice"; option.textContent = profile.displayName || "أدمن";
      option.addEventListener("click", () => {
        selectedGroupTransferUid = uid;
        transferChoices.querySelectorAll("button").forEach(button => button.classList.toggle("selected", button === option));
      });
      transferChoices.appendChild(option);
    }
    list.innerHTML = "";
    for (const [uid, member] of members) {
      const profile = profileByUid.get(uid) || {};
      const row = document.createElement("div"); row.className = "group-member-row";
      const info = document.createElement("div"); info.className = "group-member-info";
      const name = document.createElement("strong"); name.textContent = (profile.displayName || "مستخدم") + (uid === me ? " (أنت)" : "");
      const role = document.createElement("small"); role.textContent = member.role === "owner" ? "مالك الجروب" : member.role === "admin" ? "أدمن" : "عضو";
      info.append(name, role); row.appendChild(info);
      const actions = document.createElement("div"); actions.className = "group-member-actions";
      if (uid !== me && uid !== group.ownerId && (myRole === "owner" || (myRole === "admin" && member.role === "member"))) {
        if (myRole === "owner") {
          const roleBtn = document.createElement("button");
          roleBtn.textContent = member.role === "admin" ? "إلغاء الأدمن" : "ترقية لأدمن";
          roleBtn.addEventListener("click", async () => {
            try { await changeMemberRole(groupId, uid, member.role === "admin" ? "member" : "admin"); toast(member.role === "admin" ? "تم إلغاء صلاحية الأدمن" : "تم تعيينه أدمن"); await openGroupManageModal(); }
            catch (e) { toast(e.message); }
          }); actions.appendChild(roleBtn);
        }
        const removeBtn = document.createElement("button"); removeBtn.className = "danger-mini"; removeBtn.textContent = "إزالة";
        removeBtn.addEventListener("click", async () => {
          if (!confirm(`إزالة ${profile.displayName || "العضو"} من الجروب؟`)) return;
          try { await removeGroupMember(groupId, uid); toast("تمت إزالة العضو"); await openGroupManageModal(); }
          catch (e) { toast(e.message); }
        }); actions.appendChild(removeBtn);
      }
      if (actions.children.length) row.appendChild(actions);
      list.appendChild(row);
    }
    $("groupLeaveBtn").textContent = myRole === "owner" && !adminCandidates.length ? "لازم تعيّن أدمن قبل المغادرة" : myRole === "owner" ? "تسليم الملكية والمغادرة" : "مغادرة الجروب";
    $("groupLeaveBtn").disabled = myRole === "owner" && !adminCandidates.length;
  } catch (error) { list.textContent = "تعذر تحميل الأعضاء: " + error.message; }
}

const blackPlusBaseOpenGroupManageModal=openGroupManageModal;
openGroupManageModal=async function(){
  await blackPlusBaseOpenGroupManageModal();
  if(!plusEnabled("groupAdminLabels"))return;
  for(const row of $("groupMembersList")?.querySelectorAll(".group-member-row")||[]){
    const role=row.querySelector(".group-member-info small");if(!role||role.querySelector(".plus-role-badge"))continue;
    const text=role.textContent||"";if(text.includes("أدمن")||text.includes("مالك")){const badge=document.createElement("span");badge.className="plus-role-badge";badge.textContent=text.includes("مالك")?"مالك":"مشرف";role.append(badge);}
  }
};

$("chatMoreBtn")?.addEventListener("click", async () => {
  if (!currentConversation) return;
  if (currentConversation.type === "group") { await openGroupManageModal(); return; }
  const otherUid = currentConversation.otherUid;
  if (!otherUid) return;
  try {
    const blockedSnap = await get(ref(database, `blocks/${currentUser.uid}/${otherUid}`));
    if (blockedSnap.exists() && blockedSnap.val() === true) {
      if (confirm("هذا المستخدم محظور. هل تريد فك الحظر؟")) { await remove(ref(database, `blocks/${currentUser.uid}/${otherUid}`)); toast("تم فك الحظر"); }
    } else if (confirm("هل تريد حظر هذا المستخدم؟ لن تتمكن من مراسلته بعد الحظر.")) {
      await set(ref(database, `blocks/${currentUser.uid}/${otherUid}`), true); toast("تم حظر المستخدم");
    }
  } catch (error) { toast("تعذر تنفيذ الحظر: " + error.message); }
});

$("closeGroupManage")?.addEventListener("click", () => { $("groupManageModal").hidden = true; });
$("groupManageDone")?.addEventListener("click", () => { $("groupManageModal").hidden = true; });
$("groupManageModal")?.addEventListener("click", event => { if (event.target === $("groupManageModal")) $("groupManageModal").hidden = true; });
$("groupAddMemberBtn")?.addEventListener("click", async () => {
  if (groupManageBusy || currentConversation?.type !== "group") return;
  const code = $("groupAddCodeInput").value.trim(); if (!code) { toast("اكتب كود المستخدم أولاً"); return; }
  groupManageBusy = true; $("groupAddMemberBtn").disabled = true;
  try { const member = await findUserByCode(code); if (!member) throw new Error("كود المستخدم غير موجود"); await addGroupMember(currentConversation.id, member.uid); toast("تمت إضافة العضو للجروب"); await openGroupManageModal(); }
  catch (error) { toast(error.message); }
  finally { groupManageBusy = false; $("groupAddMemberBtn").disabled = false; }
});
$("groupLeaveBtn")?.addEventListener("click", async () => {
  if (groupManageBusy || currentConversation?.type !== "group") return;
  const groupId = currentConversation.id;
  try {
    const group = await getGroup(groupId);
    if (group?.ownerId === currentUser.uid) {
      const nextOwner = selectedGroupTransferUid;
      if (!nextOwner) { toast("اختار أدمن الأول لنقل الملكية"); return; }
      if (!confirm("هتنقل ملكية الجروب للأدمن المختار وتغادر. متأكد؟")) return;
      groupManageBusy = true; await transferGroupOwnershipAndLeave(groupId, nextOwner);
    } else {
      if (!confirm("متأكد إنك عايز تغادر الجروب؟")) return;
      groupManageBusy = true; await leaveGroup(groupId);
    }
    $("groupManageModal").hidden = true; stopCurrentMessages(); currentConversation = null; showScreen("mainScreen"); toast("غادرت الجروب بنجاح");
  } catch (error) { toast(error.message); }
  finally { groupManageBusy = false; }
});

// =====================================
// LOGOUT
// =====================================

$("logoutBtn")?.addEventListener("click", async () => {
  try {
    stopAllListeners();

    currentConversation = null;
    if (auth.currentUser) { try { await update(ref(database, `presence/${auth.currentUser.uid}`), { connected: false, lastSeen: serverTimestamp() }); } catch (e) { console.warn("Presence signout:", e); } }
    await endCall(true);

    await signOut(auth);

    toast("تم تسجيل الخروج");

  } catch (error) {
    console.error("Logout error:", error);
    toast("تعذر تسجيل الخروج: " + error.message);
  }
});



/* =====================================================
   BLACK CHAT — USER CODES, PRESENCE, BLOCKING & DEVELOPER
   لا يغيّر هذا الجزء إعدادات Firebase أو نظام تسجيل الدخول.
===================================================== */
function makeUserCode(uid) {
  return "BC" + String(uid || "").replace(/[^a-z0-9]/gi, "").slice(-8).toUpperCase();
}

async function findUserByCode(value) {
  requireUser();
  const code = String(value || "").replace(/[\s_-]/g, "").toUpperCase();
  if (!/^BC[A-Z0-9]{5,}$/.test(code)) return null;
  const q = query(ref(database, "publicProfiles"), orderByChild("userCode"), equalTo(code), limitToFirst(1));
  const snap = await get(q);
  if (!snap.exists()) return null;
  return Object.values(snap.val())[0] || null;
}

// تجهيز كود ثابت لكل مستخدم، مع مزامنة الملف العام دون المساس بالمصادقة.
async function ensureUserCode(user) {
  if (!user) return;
  const code = makeUserCode(user.uid);
  const profileRef = ref(database, `publicProfiles/${user.uid}`);
  const snap = await get(profileRef);
  const current = snap.exists() ? snap.val() : {};
  if (current.userCode !== code) await update(profileRef, { userCode: code, updatedAt: serverTimestamp() });
  const codeNode = $("myUserCode");
  if (codeNode) codeNode.textContent = code;
  const profileCode = $("profileUserCode");
  if (profileCode) profileCode.textContent = "كودك: " + code;
}

$("copyUserCodeBtn")?.addEventListener("click", async () => {
  const code = $("myUserCode")?.textContent || "";
  if (!/^BC[A-Z0-9]+$/.test(code)) { toast("الكود لم يجهز بعد"); return; }
  try { await navigator.clipboard.writeText(code); toast("تم نسخ كودك"); }
  catch { toast("انسخ الكود يدويًا: " + code); }
});

function refreshGhostButton(){const b=$("ghostModeBtn");if(!b)return;const on=localStorage.getItem("black_chat_ghost_mode")==="yes";b.textContent=on?"👻 وضع الشبح: مفعّل — اضغط للإيقاف":"👻 وضع الشبح: متوقف — اضغط للتفعيل";b.setAttribute("aria-pressed",String(on));}
$("ghostModeBtn")?.addEventListener("click",async()=>{const next=localStorage.getItem("black_chat_ghost_mode")!=="yes";try{localStorage.setItem("black_chat_ghost_mode",next?"yes":"no");if(currentUser)await update(ref(database,`presence/${currentUser.uid}`),{ghost:next,connected:document.visibilityState==="visible",lastSeen:serverTimestamp()});refreshGhostButton();toast(next?"تم تفعيل وضع الشبح":"تم إيقاف وضع الشبح");}catch(error){toast("تعذر تحديث وضع الشبح: "+error.message);}});
refreshGhostButton();
$("closeDeveloperBtn")?.addEventListener("click", () => showScreen("mainScreen"));
$("openDeveloperFromProfile")?.addEventListener("click", () => showScreen("developerScreen"));

// حالة الاتصال: أخضر عند الاتصال وأحمر عند الانفصال، وآخر ظهور بالساعة فقط.
async function startPresence(user) {
  if (!user) return;
  const connectedRef = ref(database, ".info/connected");
  if (typeof stopPresenceInfo === "function") stopPresenceInfo();
  if (presenceVisibilityHandler) document.removeEventListener("visibilitychange", presenceVisibilityHandler);
  presenceVisibilityHandler = () => {
    if (auth.currentUser?.uid !== user.uid) return;
    const online = document.visibilityState === "visible";
    update(ref(database, `presence/${user.uid}`), { connected: online, ghost: (localStorage.getItem("black_chat_ghost_mode") === "yes" || (typeof plusEnabled==="function" && plusEnabled("privacyGhostDefault"))), ...((localStorage.getItem("black_chat_ghost_mode") === "yes" || (typeof plusEnabled==="function" && plusEnabled("privacyGhostDefault"))) ? {} : { lastSeen: serverTimestamp() }) }).catch(error => console.warn("Presence visibility:", error));
  };
  document.addEventListener("visibilitychange", presenceVisibilityHandler);
  stopPresenceInfo = onValue(connectedRef, async snap => {
    const connected = snap.val() === true;
    const networkDot = $("networkStatusDot");
    if (networkDot) {
      networkDot.style.background = connected ? "#20d878" : "#e34b4b";
      networkDot.style.boxShadow = connected ? "0 0 8px #20d87888" : "0 0 8px #e34b4b88";
      networkDot.title = connected ? "متصل بالإنترنت" : "غير متصل بالإنترنت";
    }
    if (connected && auth.currentUser?.uid === user.uid) {
      const presenceRef = ref(database, `presence/${user.uid}`);
      try {
        await onDisconnect(presenceRef).update({ connected: false, lastSeen: serverTimestamp() });
        await update(presenceRef, { connected: true, ghost: (localStorage.getItem("black_chat_ghost_mode") === "yes" || (typeof plusEnabled==="function" && plusEnabled("privacyGhostDefault"))), ...((localStorage.getItem("black_chat_ghost_mode") === "yes" || (typeof plusEnabled==="function" && plusEnabled("privacyGhostDefault"))) ? {} : { lastSeen: serverTimestamp() }) });
      } catch (error) { console.warn("Presence unavailable; check Realtime Database rules", error); }
    }
  });
}
function formatLastSeen(value) {
  const timestamp=Number(value);
  if (!Number.isFinite(timestamp) || timestamp <= 0) return "غير متاح";
  const date=new Date(timestamp);
  const time=date.toLocaleTimeString("ar-EG",{hour:"2-digit",minute:"2-digit"});
  const now=new Date();
  const sameDay=date.getFullYear()===now.getFullYear()&&date.getMonth()===now.getMonth()&&date.getDate()===now.getDate();
  if(sameDay)return `اليوم ${time}`;
  const yesterday=new Date(now);yesterday.setDate(now.getDate()-1);
  const isYesterday=date.getFullYear()===yesterday.getFullYear()&&date.getMonth()===yesterday.getMonth()&&date.getDate()===yesterday.getDate();
  return isYesterday?`أمس ${time}`:`${date.toLocaleDateString("ar-EG",{day:"numeric",month:"short"})} ${time}`;
}

// مراقبة حالة الطرف الآخر فور فتح المحادثة، بالتوازي مع تحميل الملف الشخصي.
const originalOpenChat = openChat;
let lastPrivatePresence = null;
function paintPrivatePresence(otherUid, data) {
  const statusEl = $("chatStatus");
  if (!statusEl || currentConversation?.type !== "private" || currentConversation.otherUid !== otherUid) return;
  const online = data?.connected === true && data?.ghost !== true;
  let dot = $("chatPresenceDot");
  let label = $("chatPresenceText");
  if (!dot || !label || dot.parentElement !== statusEl || label.parentElement !== statusEl) {
    statusEl.replaceChildren();
    dot = document.createElement("span"); dot.className = "presence-dot"; dot.id = "chatPresenceDot";
    label = document.createElement("span"); label.id = "chatPresenceText";
    statusEl.append(dot,label);
  }
  dot.classList.toggle("online", online);
  label.textContent = data?.ghost === true ? "غير متصل" : online ? "متصل الآن" : "آخر ظهور " + formatLastSeen(data?.lastSeen);
}
openChat = async function(chatId, otherUid) {
  if (typeof stopPresenceWatch === "function") stopPresenceWatch();
  stopPresenceWatch = null;
  lastPrivatePresence = null;
  // originalOpenChat sets currentConversation and opens the chat synchronously
  // before awaiting the profile request, so presence can be watched immediately.
  const opening = originalOpenChat(chatId, otherUid);
  if (otherUid && currentConversation?.type === "private" && currentConversation.otherUid === otherUid) {
    stopPresenceWatch = onValue(ref(database, `presence/${otherUid}`), snap => {
      if (currentConversation?.type !== "private" || currentConversation.otherUid !== otherUid) return;
      lastPrivatePresence = snap.val() || {};
      paintPrivatePresence(otherUid,lastPrivatePresence);
    }, error => console.warn("Presence watch:",error));
  }
  await opening;
  if (otherUid && currentConversation?.type === "private" && currentConversation.otherUid === otherUid && lastPrivatePresence) {
    paintPrivatePresence(otherUid,lastPrivatePresence);
  }
};

// منع بدء المحادثة إذا كان أحد الطرفين قد حظر الآخر.
const originalCreateChat = createChat;
createChat = async function(otherUid) {
  const me = requireUser();
  const [mine, theirs] = await Promise.all([
    get(ref(database, `blocks/${me.uid}/${otherUid}`)),
    get(ref(database, `blocks/${otherUid}/${me.uid}`))
  ]);
  if (mine.exists() || theirs.exists()) throw new Error("لا يمكن بدء المحادثة بسبب إعدادات الحظر");
  return originalCreateChat(otherUid);
};
const originalSendMessage = sendMessage;
sendMessage = async function(chatId, message) {
  const me = requireUser();
  const chatSnap = await get(ref(database, `chats/${chatId}/participants`));
  if (chatSnap.exists()) {
    const other = Object.keys(chatSnap.val()).find(uid => uid !== me.uid);
    if (other) {
      const [mine, theirs] = await Promise.all([
        get(ref(database, `blocks/${me.uid}/${other}`)),
        get(ref(database, `blocks/${other}/${me.uid}`))
      ]);
      if (mine.exists() || theirs.exists()) throw new Error("إرسال الرسائل غير متاح بسبب الحظر");
    }
  }
  return originalSendMessage(chatId, message);
};

// تجهيز معلومات الحساب بعد تسجيل الدخول. لا نغيّر طريقة الدخول أو مفاتيح Firebase.
const previousAuthObserverMarker = "black-chat-auth-extension";
let authExtensionStartedFor = "";
onAuthStateChanged(auth, async user => {
  if (!user) { authExtensionStartedFor = ""; if (typeof stopIncomingCalls === "function") stopIncomingCalls(); stopIncomingCalls=null; return; }
  if (authExtensionStartedFor === user.uid) return;
  authExtensionStartedFor = user.uid;
  try {
    await ensureUserCode(user);
    await startPresence(user);
    listenIncomingCalls(user);
  } catch (error) { console.warn("User code/presence setup:", error); }
});



/* =====================================
   BLACK AI — standalone chat, local history, Gemini Interactions API
===================================== */
const BLACK_AI_DEFAULT_MODEL = "gemini-3.5-flash-lite";
let blackAiLastResult = "";
let blackAiLastPrompt = "";
let blackAiLastTask = "draft";
let blackAiBusy = false;
let blackAiSessions = [];
let blackAiLoadedForUid = "";
let blackAiCurrentSessionId = "";
let blackAiSession = [];
let blackAiRecognition = null;
let blackAiReturnScreen = "mainScreen";
let blackAiLastError = "";

function blackAiStoredKey() {
  try { return localStorage.getItem("black_chat_gemini_api_key") || ""; }
  catch (_) { return ""; }
}
function blackAiSessionKey() { return `black_ai_sessions_v2_${currentUser?.uid || "guest"}`; }
function blackAiLegacySessionKey() { return `black_ai_session_${currentUser?.uid || "guest"}`; }
function makeBlackAiSessionId() { return `ai_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,8)}`; }
function getBlackAiCurrentSession() { return blackAiSessions.find(item => item.id === blackAiCurrentSessionId) || null; }
function createBlackAiSession() {
  const session = { id: makeBlackAiSessionId(), title: "محادثة جديدة", updatedAt: Date.now(), messages: [] };
  blackAiSessions.unshift(session);
  blackAiCurrentSessionId = session.id;
  blackAiSession = session.messages;
  saveBlackAiSession();
  renderBlackAiHistory();
  renderBlackAiMessages();
  return session;
}
function normalizeBlackAiSessions(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(item => item && typeof item === "object" && Array.isArray(item.messages))
    .map(item => ({
      id: String(item.id || makeBlackAiSessionId()),
      title: String(item.title || "محادثة جديدة").slice(0,80),
      updatedAt: Number(item.updatedAt || Date.now()),
      messages: item.messages.filter(m => m && ["user","assistant"].includes(m.role) && typeof m.text === "string")
        .slice(-80).map(m => ({ role:m.role, text:m.text.slice(0,16000), at:Number(m.at || Date.now()) }))
    })).sort((a,b) => b.updatedAt-a.updatedAt).slice(0,30);
}
function loadBlackAiSession() {
  blackAiLoadedForUid = currentUser?.uid || "guest";
  try {
    const saved = JSON.parse(localStorage.getItem(blackAiSessionKey()) || "null");
    if (Array.isArray(saved)) blackAiSessions = normalizeBlackAiSessions(saved);
    else {
      // Import the previous version's short transcript so the user's old AI history is not lost.
      const legacy = JSON.parse(localStorage.getItem(blackAiLegacySessionKey()) || "[]");
      blackAiSessions = Array.isArray(legacy) && legacy.length
        ? [{ id:makeBlackAiSessionId(), title:"المحادثة السابقة", updatedAt:Date.now(), messages:legacy.slice(-80) }]
        : [];
    }
  } catch (_) { blackAiSessions = []; }
  if (!blackAiSessions.length) {
    const session = { id:makeBlackAiSessionId(), title:"محادثة جديدة", updatedAt:Date.now(), messages:[] };
    blackAiSessions = [session];
  }
  blackAiCurrentSessionId = blackAiSessions[0].id;
  blackAiSession = blackAiSessions[0].messages;
  saveBlackAiSession();
  renderBlackAiHistory();
  renderBlackAiMessages();
}
function saveBlackAiSession() {
  const current = getBlackAiCurrentSession();
  if (current) {
    current.messages = blackAiSession.slice(-80).map(m => ({ role:m.role, text:String(m.text || "").slice(0,16000), at:Number(m.at || Date.now()) }));
    current.updatedAt = Date.now();
  }
  blackAiSessions = normalizeBlackAiSessions(blackAiSessions);
  try { localStorage.setItem(blackAiSessionKey(), JSON.stringify(blackAiSessions)); }
  catch (_) {
    // Retry with a smaller local history if device storage is nearly full.
    blackAiSessions = blackAiSessions.slice(0,10).map(item => ({ ...item, messages:item.messages.slice(-35) }));
    try { localStorage.setItem(blackAiSessionKey(), JSON.stringify(blackAiSessions)); } catch (error) { console.warn("BLACK AI local history storage:", error); }
  }
  const refreshed = getBlackAiCurrentSession();
  if (refreshed) blackAiSession = refreshed.messages;
  renderBlackAiHistory();
}
function blackAiTime(value) {
  try { return new Date(Number(value || Date.now())).toLocaleTimeString("ar-EG", {hour:"2-digit",minute:"2-digit"}); }
  catch (_) { return ""; }
}
function renderBlackAiHistory() {
  const list = $("blackAiHistoryList");
  if (!list) return;
  list.replaceChildren();
  const sessions = [...blackAiSessions].sort((a,b) => b.updatedAt-a.updatedAt);
  if (!sessions.length) {
    const empty = document.createElement("p"); empty.className = "black-ai-history-empty"; empty.textContent = "لسه مفيش محادثات محفوظة."; list.appendChild(empty); return;
  }
  sessions.forEach(session => {
    const row = document.createElement("div"); row.className = "black-ai-history-row";
    const open = document.createElement("button"); open.type = "button"; open.className = "black-ai-history-open" + (session.id === blackAiCurrentSessionId ? " active" : "");
    open.dataset.aiSessionOpen = session.id; open.textContent = session.title || "محادثة جديدة"; open.title = session.title || "محادثة جديدة";
    const del = document.createElement("button"); del.type = "button"; del.className = "black-ai-history-delete"; del.dataset.aiSessionDelete = session.id; del.textContent = "×"; del.title = "حذف المحادثة";
    row.append(open,del); list.appendChild(row);
  });
}
function createBlackAiMessage(role, text, at=Date.now()) {
  const article = document.createElement("article"); article.className = `black-ai-message ${role}`;
  const head = document.createElement("div"); head.className = "black-ai-message-head";
  const who = document.createElement("span"); who.textContent = role === "user" ? "أنت" : "✦ BLACK AI";
  const time = document.createElement("span"); time.className = "black-ai-message-time"; time.textContent = blackAiTime(at);
  head.append(who,time);
  const body = document.createElement("div"); body.className = "black-ai-message-content"; body.textContent = String(text || "");
  article.append(head,body);
  if (role === "assistant") {
    const actions = document.createElement("div"); actions.className = "black-ai-message-actions";
    const copy = document.createElement("button"); copy.type = "button"; copy.dataset.aiMessageAction = "copy"; copy.textContent = "نسخ الرد";
    const use = document.createElement("button"); use.type = "button"; use.dataset.aiMessageAction = "use"; use.textContent = "استخدام في المحادثة";
    const speak = document.createElement("button"); speak.type = "button"; speak.dataset.aiMessageAction = "speak"; speak.textContent = "قراءة صوتية";
    actions.append(copy,use,speak); article.appendChild(actions);
  }
  return article;
}
function renderBlackAiMessages() {
  const box = $("blackAiMessages");
  if (!box) return;
  box.replaceChildren();
  const messages = Array.isArray(blackAiSession) ? blackAiSession : [];
  if (!messages.length) {
    const welcome = document.createElement("div"); welcome.className = "black-ai-welcome";
    const icon = document.createElement("div"); icon.className = "black-ai-welcome-icon"; icon.textContent = "✦";
    const title = document.createElement("h2"); title.textContent = "أهلاً بيك في BLACK AI";
    const desc = document.createElement("p"); desc.textContent = "اسأل براحتك. سؤالك والرد هيتحفظوا في سجل المحادثات على جهازك.";
    const suggestions = document.createElement("div"); suggestions.className = "black-ai-suggestions";
    [["📚 اشرحلي موضوع","اشرح لي موضوعًا صعبًا خطوة بخطوة وبمثال عملي."],["🧠 حلّل فكرة","حلل فكرتي واقترح أفضل طريقة لتنفيذها مع الخطوات."],["💻 ساعدني في البرمجة","ساعدني في كتابة كود نظيف قابل للتشغيل والاختبار."],["💡 أفكار جديدة","اقترح أفكارًا إبداعية جديدة ورتبها حسب سهولة التنفيذ."]].forEach(([label,prompt]) => { const b=document.createElement("button"); b.type="button"; b.textContent=label; b.dataset.aiPrompt=prompt; suggestions.appendChild(b); });
    welcome.append(icon,title,desc,suggestions); box.appendChild(welcome);
  } else {
    messages.forEach(message => box.appendChild(createBlackAiMessage(message.role,message.text,message.at)));
  }
  const session = getBlackAiCurrentSession();
  const titleBox = $("blackAiCurrentTitle"); if (titleBox) titleBox.textContent = session?.title || "محادثة جديدة";
  const lastAssistant = [...messages].reverse().find(m => m.role === "assistant");
  const lastUser = [...messages].reverse().find(m => m.role === "user");
  blackAiLastPrompt = lastUser?.text || "";
  blackAiLastResult = lastAssistant?.text || "";
  const copyBtn = $("copyBlackAiResultBtn"); if (copyBtn) copyBtn.disabled = !blackAiLastResult;
  const exportBtn = $("blackAiExportSessionBtn"); if (exportBtn) exportBtn.disabled = !messages.length;
  box.scrollTop = box.scrollHeight;
}
function openBlackAi() {
  if (!currentUser) { toast("سجل الدخول الأول"); return; }
  const active = document.querySelector(".screen:not([hidden])");
  if (active && active.id !== "blackAiScreen") blackAiReturnScreen = active.id;
  if (blackAiLoadedForUid !== (currentUser?.uid || "guest")) loadBlackAiSession();
  $("blackAiApiKey").value = blackAiStoredKey();
  $("blackAiKeyStatus").textContent = blackAiStoredKey() ? "تم العثور على مفتاح محفوظ على هذا الجهاز." : "أضف مفتاح Gemini من الإعدادات مرة واحدة.";
  const savedModel = (() => { try { const saved=localStorage.getItem("black_chat_ai_model"); return (!saved || saved === "gemini-3.1-pro-preview" || saved === "gemini-3.7-flash") ? BLACK_AI_DEFAULT_MODEL : saved; } catch (_) { return BLACK_AI_DEFAULT_MODEL; } })();
  if ($("blackAiModel")) $("blackAiModel").value = savedModel;
  
  if ($("blackAiUseContext")) $("blackAiUseContext").checked = false;
  showScreen("blackAiScreen");
  renderBlackAiHistory(); renderBlackAiMessages();
  if (!blackAiStoredKey()) $("blackAiSettings").open = true; else $("blackAiSettings").open = false;
  setTimeout(() => $("blackAiDraft")?.focus(), 30);
}

async function getBlackAiContext() {
  if (!currentConversation || !currentUser) throw new Error("افتح محادثة في BLACK CHAT أولاً.");
  const path = currentConversation.type === "group" ? `groupMessages/${currentConversation.id}` : `messages/${currentConversation.id}`;
  const snapshot = await get(query(ref(database,path), limitToLast(20)));
  const rows = Object.entries(snapshot.exists() ? snapshot.val() : {}).filter(([,m]) => m && typeof m === "object").sort((a,b) => Number(a[1].createdAt||0)-Number(b[1].createdAt||0));
  if (!rows.length) throw new Error("المحادثة الحالية لا تحتوي على رسائل يمكن تحليلها.");
  return rows.map(([,m]) => {
    const sender = m.senderId === currentUser.uid ? "أنا" : String(m.senderName || "مشارك");
    const body = String(m.text || (m.type === "audio" ? "[رسالة صوتية]" : m.type === "image" ? "[صورة]" : m.type === "video" ? "[فيديو]" : m.type === "file" ? "[ملف]" : "[مرفق]")).slice(0,500);
    return `${sender}: ${body}`;
  }).join("\n").slice(-8000);
}

function blackAiModeInstruction(mode) {
  const modes = {
    smart:"اختر المنهج الأنسب تلقائيًا، وفكر بعناية قبل الإجابة، ثم قدم النتيجة بوضوح.",
    general:"كن مساعدًا عامًا متعدد المجالات: أجب عن السؤال مباشرة، واذكر ما يلزم فقط.",
    coding:"تصرف كمهندس برمجيات خبير. حلل السبب الجذري، راجع التوافق والإصدارات، قدم كودًا كاملًا قابلًا للتشغيل، حدد أسماء الملفات ومكان التعديل وأوامر الاختبار، ولا تدّع تنفيذ اختبار لم تنفذه.",
    study:"تصرف كمدرس ممتاز. ابدأ من مستوى السائل، عرف المصطلحات ببساطة، اشرح تدريجيًا، قدم مثالًا ثم تدريبًا قصيرًا عند الحاجة.",
    writing:"تصرف كمحرر محترف. حافظ على مقصد المستخدم ونبرته، واكتب نسخة نهائية طبيعية قابلة للاستخدام.",
    creative:"قدم أفكارًا أصلية متنوعة وقابلة للتنفيذ، تجنب التكرار، ورتبها حسب التأثير والجهد.",
    business:"حلل الهدف والموارد والتكاليف والمخاطر، وافصل بين الحقائق والافتراضات، ثم قدم خطة عملية ومؤشرات نجاح."
  };
  return modes[mode] || modes.smart;
}
const BLACK_AI_SYSTEM_INSTRUCTION = `أنت BLACK AI داخل تطبيق BLACK CHAT، مساعد عربي قوي متعدد المجالات. اسم المطور يُكتب دائمًا بالإنجليزية فقط: Ahmed Emad. لا تكتب اسمه بالعربية حتى لو كان الحوار بالعربية.
افهم نية المستخدم والسياق قبل الرد. أجب عن المطلوب نفسه من أول سطر، ولا تعاود صياغة السؤال بلا داعٍ. استخدم لغة المستخدم، والمصرية الواضحة عند التحدث بالعربية. كن دقيقًا وصريحًا: لا تخترع معلومات أو روابط أو مصادر أو تواريخ أو نتائج اختبار. ميّز بين الحقائق والاستنتاجات والتوصيات. عندما تكون المعلومة متغيرة أو حديثة ولا توجد أداة تصفح متاحة، صرّح أنك لا تستطيع التحقق الحي بدل التخمين.
في المهام المعقدة، خطط داخليًا ثم اعرض خلاصة مفهومة وخطوات تنفيذ واضحة. في البرمجة، افحص التوافق والاعتماديات، أعطِ ملفات أو مقاطع مكتملة، وضح مكانها وطريقة التشغيل والتحقق، وحافظ على الكود الموجود ما لم يطلب المستخدم تغييره. لا تدّع أنك شغّلت شيئًا لم تشغّله. اسأل سؤال توضيح واحدًا فقط عندما تكون معلومة ضرورية لا يمكن استنتاجها.
لا تزعم أنك إنسان أو نموذج مستقل؛ وضح عند السؤال أنك BLACK AI المدعوم بنموذج Gemini. Ahmed Emad هو مطور BLACK CHAT وصاحب تجربة دمج BLACK AI، ولا تنسب إليه إنشاء نموذج Gemini أو إنجازات غير مثبتة. لا تنفذ أفعالًا خارجية ولا ترسل رسائل نيابة عن المستخدم. اجعل الرد مفيدًا ومنظمًا ومباشرًا، ولا تحشو الإجابة بعبارات عامة.`;

async function callBlackAi(prompt, mode, depth) {
  const key = String($("blackAiApiKey")?.value || "").trim() || blackAiStoredKey();
  if (!key) throw new Error("أضف مفتاح Gemini API من إعدادات BLACK AI أولاً.");
  if (localStorage.getItem("black_chat_ai_google_consent") !== "yes") throw new Error("فعّل مربع الموافقة في إعدادات BLACK AI قبل إرسال السؤال إلى Google.");
  const chosen = String($("blackAiModel")?.value || BLACK_AI_DEFAULT_MODEL);
  // Try the selected model first, then the official Flash model, then the lightweight fallback.
  const candidates = [...new Set([chosen, "gemini-3.5-flash-lite", "gemini-3.8-flash"])];
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 90000);
  try {
    for (let index=0; index<candidates.length; index++) {
      const model = candidates[index];
      const depthInstruction = depth === "short" ? "اجعل الرد مختصرًا مع الحفاظ على الدقة." : depth === "deep" ? "قدم تحليلًا متعمقًا، مع خطوات وأمثلة وقيود ومخاطر عند الحاجة." : "قدم شرحًا متوازنًا بتفاصيل كافية دون حشو.";
      const system = `${BLACK_AI_SYSTEM_INSTRUCTION}\n\n${blackAiModeInstruction(mode)}\n${depthInstruction}`;
      let response;
      try {
        response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
          method:"POST",
          headers:{"Content-Type":"application/json","x-goog-api-key":key},
          body:JSON.stringify({
            model,
            input:prompt,
            system_instruction:system,
            generation_config:{
              max_output_tokens:depth === "deep" ? 8192 : depth === "short" ? 1536 : 3072,
              thinking_level:depth === "deep" ? "high" : "low"
            },
            store:false
          }),
          signal:controller.signal
        });
      } catch (error) {
        if (error?.name === "AbortError") throw new Error("الرد اتأخر عن دقيقة ونصف. جرّب سؤالًا أقصر أو نموذجًا أسرع.");
        throw new Error("تعذر الاتصال بخدمة Gemini. تأكد من الإنترنت وحاول مرة أخرى.");
      }
      let data={}; try { data=await response.json(); } catch (_) {}
      if (!response.ok) {
        const apiMessage = String(data?.error?.message || `HTTP ${response.status}`);
        const modelUnavailable = (response.status === 400 || response.status === 404) && /model|not found|unsupported|available/i.test(apiMessage);
        const capacityUnavailable = response.status === 502 || response.status === 503;
        if ((modelUnavailable || capacityUnavailable) && index < candidates.length-1) continue;
        if (response.status === 400 || response.status === 401 || response.status === 403) throw new Error("Gemini رفض الطلب أو المفتاح: " + apiMessage + (response.status === 403 ? " راجع صلاحية المفتاح وحدود Google AI Studio." : ""));
        if (response.status === 429) throw new Error("وصلت لحد الطلبات المتاح لمفتاح Gemini. انتظر قليلًا أو راجع حدود الاستخدام.");
        if (response.status === 503 || response.status === 502) throw new Error("خدمة Gemini عليها ضغط مؤقت. جرّب مرة أخرى بعد قليل.");
        throw new Error("تعذر الحصول على إجابة من Gemini: " + apiMessage);
      }
      const output = String(data?.output_text || (data?.steps || []).filter(step=>step?.type==="model_output").flatMap(step=>step?.content||[]).map(part=>part?.text||"").join("\n")).trim();
      if (!output) throw new Error("Gemini رجّع ردًا فارغًا. جرّب صياغة السؤال بطريقة مختلفة.");
      const modelStatus = $("blackAiModelStatus"); if (modelStatus) modelStatus.textContent = `${model} · جاهز`;
      try { localStorage.setItem("black_chat_ai_model",model); } catch (_) {}
      return output;
    }
    throw new Error("النموذج المختار غير متاح لهذا المفتاح.");
  } finally { clearTimeout(timeoutId); }
}

function setBlackAiBusy(value) {
  blackAiBusy = Boolean(value);
  const send = $("blackAiDraftBtn"); if (send) send.disabled = blackAiBusy;
  const loading = $("blackAiLoading"); if (loading) loading.hidden = !blackAiBusy;
  const status = $("blackAiComposerStatus"); if (status) status.textContent = blackAiBusy ? "BLACK AI بيجهز إجابة..." : "سجل خاص على هذا الجهاز";
}
function appendBlackAiTurn(role,text) {
  const entry={role,text:String(text||""),at:Date.now()};
  blackAiSession.push(entry);
  blackAiSession=blackAiSession.slice(-80);
  const current=getBlackAiCurrentSession();
  if (current) {
    current.messages=blackAiSession;
    if (role==="user" && (current.title==="محادثة جديدة" || !current.title)) current.title=String(text).replace(/\s+/g," ").slice(0,42) || "محادثة جديدة";
  }
  saveBlackAiSession();
  renderBlackAiMessages();
  return entry;
}
function scrollBlackAiToBottom() { const box=$("blackAiMessages"); if(box) requestAnimationFrame(()=>{box.scrollTop=box.scrollHeight;}); }
async function runBlackAiTask(task="draft", options={}) {
  if (blackAiBusy) return;
  if (!currentUser) { toast("سجل الدخول لاستخدام BLACK AI"); return; }
  const key=String($("blackAiApiKey")?.value||"").trim()||blackAiStoredKey();
  if(!key){ $("blackAiSettings").open=true; toast("أضف مفتاح Gemini من الإعدادات أولاً"); return; }
  if(localStorage.getItem("black_chat_ai_google_consent")!=="yes"){ const accepted=confirm("BLACK AI هيبعت السؤال وسياق المحادثة الذي تختاره إلى Google Gemini لمعالجة الرد. هل توافق؟"); if(!accepted){toast("لم يتم إرسال السؤال");return;} try{localStorage.setItem("black_chat_ai_google_consent","yes");}catch(_){} }
  setBlackAiBusy(true);
  let userRequest="";
  let contextText="";
  if (["summary","reply","translate"].includes(task)) {
    if(!currentConversation){setBlackAiBusy(false);toast("افتح محادثة في BLACK CHAT أولاً لاستخدام الأداة دي.");return;}
    try { contextText=await getBlackAiContext(); } catch(error){setBlackAiBusy(false);toast(error.message);return;}
    if(task==="summary") userRequest="لخّص محادثة BLACK CHAT الحالية، واستخرج أهم النقاط والطلبات والقرارات وما يحتاج متابعة.";
    if(task==="reply") userRequest="اقرأ سياق المحادثة الحالية واقترح ثلاثة ردود مناسبة: طبيعي وودي، مختصر وواثق، ورسمي. وضّح الفرق بينهم.";
    if(task==="translate") userRequest="ترجم النصوص الموجودة في المحادثة الحالية إلى العربية، مع الحفاظ على أسماء المتحدثين والمعنى والنبرة.";
  } else {
    userRequest=options.regenerate ? blackAiLastPrompt : String($("blackAiDraft")?.value||"").trim();
    if(!userRequest){setBlackAiBusy(false);$("blackAiDraft")?.focus();return;}
    if(userRequest.length>8000){setBlackAiBusy(false);toast("السؤال طويل جدًا؛ اختصره شوية.");return;}
    if($("blackAiUseContext")?.checked && currentConversation){
      try { contextText=await getBlackAiContext(); } catch(error){setBlackAiBusy(false);toast("تعذر قراءة سياق المحادثة: "+error.message);return;}
    }
  }
  const previous = options.regenerate ? blackAiSession.slice(0,-1) : blackAiSession.slice();
  if(!options.regenerate){
    if($("blackAiDraft")) $("blackAiDraft").value="";
    appendBlackAiTurn("user",userRequest);
  }
  blackAiLastPrompt=userRequest;
  blackAiLastTask=task;
  blackAiLastError="";
  const history=previous.slice(-4).map(m=>`${m.role==="user"?"المستخدم":"BLACK AI"}: ${String(m.text||"").slice(0,650)}`).join("\n\n");
  const prompt = `${history ? "سياق الحوار السابق:\n"+history+"\n\n" : ""}${contextText ? "سياق BLACK CHAT الذي اختار المستخدم مشاركته:\n"+contextText+"\n\n" : ""}رسالة المستخدم الحالية:\n${userRequest}\n\nأجب مباشرة عن الرسالة الحالية، واستفد من السياق السابق عند ارتباطه بالسؤال. لا تكرر الإجابات القديمة ولا تفترض تفاصيل غير مذكورة.`;
  try {
    const depth=$("blackAiDepth")?.value||"balanced";
    const mode=$("blackAiMode")?.value||"smart";
    const answer=await callBlackAi(prompt,mode,depth);
    blackAiLastResult=answer;
    appendBlackAiTurn("assistant",answer);
    renderBlackAiFollowups();
  } catch(error) {
    blackAiLastError=error?.message||"حصل خطأ غير متوقع";
    appendBlackAiTurn("assistant",`تعذر إكمال الطلب: ${blackAiLastError}`);
    toast(blackAiLastError);
  } finally {
    setBlackAiBusy(false);
    renderBlackAiMessages();
  }
}
function renderBlackAiFollowups() {
  const box=$("blackAiFollowups"); if(!box)return;
  box.replaceChildren();
  if(!blackAiSession.some(m=>m.role==="assistant"))return;
  ["اديني مثال عملي","اشرحها بطريقة أبسط","ما الخطوة التالية؟","قارن بين أفضل حلين"].forEach(label=>{
    const b=document.createElement("button");b.type="button";b.textContent=label;b.dataset.aiPrompt=label;box.appendChild(b);
  });
}
function exportBlackAiSession() {
  const current=getBlackAiCurrentSession();
  if(!current?.messages?.length){toast("المحادثة الحالية فارغة");return;}
  const text=current.messages.map(m=>`${m.role==="user"?"أنت":"BLACK AI"} (${blackAiTime(m.at)}):\n${m.text}`).join("\n\n");
  const blob=new Blob([text],{type:"text/plain;charset=utf-8"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="BLACK_AI_CONVERSATION.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function deleteBlackAiSession(sessionId) {
  blackAiSessions=blackAiSessions.filter(item=>item.id!==sessionId);
  if(blackAiCurrentSessionId===sessionId){blackAiCurrentSessionId="";blackAiSession=[];if(!blackAiSessions.length)createBlackAiSession();else{blackAiCurrentSessionId=blackAiSessions[0].id;blackAiSession=blackAiSessions[0].messages;}}
  saveBlackAiSession();renderBlackAiHistory();renderBlackAiMessages();
}

// Launchers and navigation.
$("openBlackAiBtn")?.addEventListener("click",openBlackAi);
$("homeBlackAiBtn")?.addEventListener("click",openBlackAi);
$("blackAiBackBtn")?.addEventListener("click",()=>showScreen(blackAiReturnScreen||"mainScreen"));
$("blackAiNewChatBtn")?.addEventListener("click",()=>{if($("blackAiDraft"))$("blackAiDraft").value="";createBlackAiSession();$("blackAiDraft")?.focus();if(window.innerWidth<=700)$("blackAiHistoryPanel")?.classList.remove("open");});
$("blackAiHistoryToggleBtn")?.addEventListener("click",()=>{
  const panel=$("blackAiHistoryPanel");if(!panel)return;
  if(window.innerWidth<=700)panel.classList.toggle("open");else panel.classList.toggle("closed");
});
$("blackAiHistoryList")?.addEventListener("click",event=>{
  const del=event.target.closest("[data-ai-session-delete]");
  if(del){deleteBlackAiSession(del.dataset.aiSessionDelete);return;}
  const open=event.target.closest("[data-ai-session-open]");
  if(open){const session=blackAiSessions.find(item=>item.id===open.dataset.aiSessionOpen);if(!session)return;blackAiCurrentSessionId=session.id;blackAiSession=session.messages;renderBlackAiHistory();renderBlackAiMessages();renderBlackAiFollowups();if(window.innerWidth<=700)$("blackAiHistoryPanel")?.classList.remove("open");}
});
$("blackAiClearHistoryBtn")?.addEventListener("click",()=>{
  if(!confirm("تمسح كل سجل محادثات BLACK AI المحفوظ على الجهاز؟"))return;
  blackAiSessions=[];blackAiCurrentSessionId="";blackAiSession=[];createBlackAiSession();toast("تم مسح سجل BLACK AI");
});
$("blackAiClearSessionBtn")?.addEventListener("click",()=>{
  const current=getBlackAiCurrentSession();if(!current)return;
  if(!confirm("تمسح رسائل المحادثة الحالية فقط؟"))return;
  current.messages=[];current.title="محادثة جديدة";blackAiSession=current.messages;blackAiLastPrompt="";blackAiLastResult="";saveBlackAiSession();renderBlackAiMessages();$("blackAiFollowups").replaceChildren();
});
$("blackAiExportSessionBtn")?.addEventListener("click",exportBlackAiSession);
$("blackAiDraftBtn")?.addEventListener("click",()=>runBlackAiTask("draft"));
$("blackAiDraft")?.addEventListener("keydown",event=>{
  if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();runBlackAiTask("draft");}
});
$("blackAiMessages")?.addEventListener("click",async event=>{
  const action=event.target.closest("[data-ai-message-action]");
  const prompt=event.target.closest("[data-ai-prompt]");
  if(prompt){const text=prompt.dataset.aiPrompt||"";if($("blackAiDraft"))$("blackAiDraft").value=text;runBlackAiTask("draft");return;}
  if(!action)return;
  const article=action.closest(".black-ai-message");const content=article?.querySelector(".black-ai-message-content")?.textContent||"";
  if(action.dataset.aiMessageAction==="copy"){
    try{await navigator.clipboard.writeText(content);toast("تم نسخ الرد");}catch(_){toast("تعذر النسخ التلقائي؛ اضغط مطولًا على الرد لنسخه.");}
  } else if(action.dataset.aiMessageAction==="use"){
    if(!currentConversation || !$("messageInput")){toast("افتح محادثة أولاً لاستخدام الرد فيها.");return;}
    showScreen("chatScreen");$("messageInput").value=content;$("messageInput").focus();toast("اتنقل الرد لخانة الرسالة. راجعه قبل الإرسال.");
  } else if(action.dataset.aiMessageAction==="speak"){
    if(!("speechSynthesis" in window)){toast("المتصفح لا يدعم القراءة الصوتية");return;}
    speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(content);utterance.lang=/[\u0600-\u06FF]/.test(content)?"ar":"en-US";speechSynthesis.speak(utterance);
  }
});
$("blackAiFollowups")?.addEventListener("click",event=>{const b=event.target.closest("[data-ai-prompt]");if(!b)return;$("blackAiDraft").value=b.dataset.aiPrompt||"";runBlackAiTask("draft");});
$("blackAiSettingsToggleBtn")?.addEventListener("click",()=>{const d=$("blackAiSettings");if(d)d.open=!d.open;});
$("blackAiSettings")?.addEventListener("change",event=>{
  if(event.target.id==="blackAiModel"){
    try{localStorage.setItem("black_chat_ai_model",event.target.value);}catch(_){}
    const status=$("blackAiModelStatus");if(status)status.textContent=`${event.target.value} · النموذج المختار`;
  }
});
$("saveBlackAiKeyBtn")?.addEventListener("click",()=>{
  const key=String($("blackAiApiKey")?.value||"").trim();if(!key){toast("الصق مفتاح Gemini الأول");return;}
  try{localStorage.setItem("black_chat_gemini_api_key",key);$("blackAiKeyStatus").textContent="تم حفظ المفتاح على هذا الجهاز فقط، وليس في Firebase.";toast("تم حفظ مفتاح BLACK AI على الجهاز");}
  catch(_){toast("المتصفح منع حفظ المفتاح؛ استخدمه في الحقل دون حفظ.");}
});
$("clearBlackAiKeyBtn")?.addEventListener("click",()=>{try{localStorage.removeItem("black_chat_gemini_api_key");}catch(_){}$("blackAiApiKey").value="";$("blackAiKeyStatus").textContent="تم مسح المفتاح المحفوظ من هذا الجهاز.";toast("تم مسح المفتاح من الجهاز");});
$("copyBlackAiResultBtn")?.addEventListener("click",async()=>{if(!blackAiLastResult)return;try{await navigator.clipboard.writeText(blackAiLastResult);toast("تم نسخ آخر رد");}catch(_){toast("تعذر النسخ التلقائي");}});
$("blackAiRegenerateBtn")?.addEventListener("click",()=>{
  const lastUser=[...blackAiSession].reverse().find(m=>m.role==="user");if(!lastUser){toast("مفيش سؤال سابق لإعادة إجابته");return;}
  const lastAssistantIndex=blackAiSession.map(m=>m.role).lastIndexOf("assistant");if(lastAssistantIndex>=0)blackAiSession.splice(lastAssistantIndex,1);
  const current=getBlackAiCurrentSession();if(current)current.messages=blackAiSession;saveBlackAiSession();blackAiLastPrompt=lastUser.text;runBlackAiTask("draft",{regenerate:true});
});
$("blackAiSpeakBtn")?.addEventListener("click",()=>{
  if(!blackAiLastResult){toast("مفيش رد لقراءته");return;}if(!("speechSynthesis" in window)){toast("المتصفح لا يدعم القراءة الصوتية");return;}
  speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(blackAiLastResult);u.lang=/[\u0600-\u06FF]/.test(blackAiLastResult)?"ar":"en-US";speechSynthesis.speak(u);
});
$("blackAiStopSpeakBtn")?.addEventListener("click",()=>{if("speechSynthesis" in window)speechSynthesis.cancel();});
$("blackAiVoiceBtn")?.addEventListener("click",()=>{
  const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SpeechRecognition){toast("الإملاء الصوتي غير مدعوم في المتصفح ده");return;}
  if(blackAiRecognition){try{blackAiRecognition.stop();}catch(_){}blackAiRecognition=null;$("blackAiVoiceBtn").textContent="🎙️ إملاء صوتي";return;}
  const recognition=new SpeechRecognition();blackAiRecognition=recognition;recognition.lang="ar-EG";recognition.interimResults=false;recognition.maxAlternatives=1;$("blackAiVoiceBtn").textContent="⏹ جاري الاستماع...";
  recognition.onresult=event=>{const text=event.results?.[0]?.[0]?.transcript||"";$("blackAiDraft").value=`${$("blackAiDraft").value}${$("blackAiDraft").value?" ":""}${text}`;$("blackAiDraft").focus();};
  recognition.onerror=()=>toast("تعذر التقاط الصوت؛ راجع إذن الميكروفون");recognition.onend=()=>{blackAiRecognition=null;$("blackAiVoiceBtn").textContent="🎙️ إملاء صوتي";};
  try{recognition.start();}catch(_){blackAiRecognition=null;$("blackAiVoiceBtn").textContent="🎙️ إملاء صوتي";toast("تعذر بدء الإملاء الصوتي");}
});
document.querySelectorAll("[data-ai-task]").forEach(button=>button.addEventListener("click",()=>runBlackAiTask(button.dataset.aiTask)));
document.querySelectorAll("[data-ai-prompt]").forEach(button=>button.addEventListener("click",()=>{
  const prompt=button.dataset.aiPrompt||"";if(!prompt)return;$("blackAiDraft").value=prompt;$("blackAiDraft").focus();
}));

// BLACK CHAT: export/copy the currently rendered conversation without changing Firebase.
function getVisibleChatTranscript() {
  const nodes = Array.from($("messages")?.querySelectorAll(".message") || []);
  return nodes.map(node => {
    const who = node.querySelector(".message-sender")?.textContent || "مستخدم";
    const body = node.querySelector(".message-text")?.textContent || node.querySelector(".message-file-link")?.textContent || (node.querySelector("img") ? "[صورة]" : node.querySelector("video") ? "[فيديو]" : node.querySelector("audio") ? "[رسالة صوتية]" : "[مرفق]");
    return `${who}: ${body}`;
  }).join("\n");
}
function downloadBlackChatTranscript() {
  const transcript = getVisibleChatTranscript();
  if (!transcript) { toast("لا توجد رسائل ظاهرة لتصديرها"); return; }
  const blob = new Blob([transcript],{type:"text/plain;charset=utf-8"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="BLACK_CHAT_CONVERSATION.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function openChatExportMenu(){
  const existing=$("chatExportMenu");if(existing)existing.remove();
  const backdrop=document.createElement("div");backdrop.id="chatExportMenu";backdrop.className="plus2-choice-modal";backdrop.setAttribute("role","dialog");backdrop.setAttribute("aria-modal","true");backdrop.setAttribute("aria-label","خيارات المحادثة");
  const card=document.createElement("section"),title=document.createElement("h3");title.textContent="إجراءات المحادثة";
  const hint=document.createElement("p");hint.textContent="اختار الإجراء المطلوب:";card.append(title,hint);
  const actions=[
    ["تنزيل الرسائل الظاهرة كملف TXT",()=>downloadBlackChatTranscript()],
    ["نسخ الرسائل الظاهرة",async()=>{const text=getVisibleChatTranscript();if(!text)return toast("لا توجد رسائل ظاهرة");try{await navigator.clipboard.writeText(text);toast("تم نسخ المحادثة الظاهرة");}catch{toast("تعذر النسخ");}}],
    ["الانتقال إلى أحدث رسالة",()=>$("messages")?.scrollTo({top:$ ("messages").scrollHeight,behavior:"smooth"})]
  ];
  actions.forEach(([label,run])=>{const b=document.createElement("button");b.type="button";b.textContent=label;b.addEventListener("click",async()=>{backdrop.remove();await run();});card.append(b);});
  const close=document.createElement("button");close.type="button";close.className="plus2-choice-close";close.textContent="إغلاق";close.addEventListener("click",()=>backdrop.remove());card.append(close);
  backdrop.addEventListener("click",e=>{if(e.target===backdrop)backdrop.remove();});backdrop.append(card);document.body.append(backdrop);card.querySelector("button")?.focus();
}
$("chatExportBtn")?.addEventListener("click",openChatExportMenu);
$("messages")?.addEventListener("dblclick", event => {
  if (typeof plusEnabled === "function" && plusEnabled("msgDoubleClickCopy")) return;
  const message = event.target.closest(".message");
  const text = message?.querySelector(".message-text")?.textContent;
  if (text) { $("messageInput").value = `「${text.slice(0,500)}」\n`; $("messageInput").focus(); }
});
$("messageInput")?.addEventListener("keydown", event => {
  if (typeof plusEnabled !== "function" || !plusEnabled("msgCtrlEnterSend")) return;
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") { event.preventDefault(); sendCurrentMessage(); }
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !$("blackAiScreen")?.hidden) {
    showScreen(blackAiReturnScreen || "mainScreen");
    if ("speechSynthesis" in window) speechSynthesis.cancel();
  }
});

/* إشعارات ونغمات محلية — لا تحتاج أي تعديل لقواعد Firebase. */
let blackAudioContext = null;
let callToneTimer = null;
let outgoingCallToneTimer = null;
const soundPrefsKey = "black_chat_sound_prefs";
function readSoundPrefs() {
  try { return { notifications:true, notificationTone:"soft", callTone:"classic", volume:55, ...JSON.parse(localStorage.getItem(soundPrefsKey)||"{}") }; }
  catch (_) { return { notifications:true, notificationTone:"soft", callTone:"classic", volume:55 }; }
}
let soundPrefs = readSoundPrefs();
function persistSoundPrefs() { try { localStorage.setItem(soundPrefsKey, JSON.stringify(soundPrefs)); } catch (_) {} }
function playBlackTone(kind="soft", duration=220) {
  if (kind === "none" || Number(soundPrefs.volume) <= 0) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
    blackAudioContext ||= new Ctx(); if (blackAudioContext.state === "suspended") blackAudioContext.resume().catch(()=>{});
    const ctx = blackAudioContext; const now = ctx.currentTime;
    const patterns = { soft:[660], digital:[880,1175], bell:[784,1046], classic:[660,880,660], pulse:[440,660,880] };
    const notes = patterns[kind] || patterns.soft; const volume = Math.max(0,Math.min(1,Number(soundPrefs.volume)/100))*0.12;
    notes.forEach((freq,i)=>{ const osc=ctx.createOscillator(); const gain=ctx.createGain(); osc.type=kind==="bell"?"sine":"triangle"; osc.frequency.value=freq; gain.gain.setValueAtTime(0.0001,now+i*0.13); gain.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),now+i*0.13+.025); gain.gain.exponentialRampToValueAtTime(.0001,now+i*0.13+duration/1000); osc.connect(gain); gain.connect(ctx.destination); osc.start(now+i*.13); osc.stop(now+i*.13+duration/1000+.03); });
  } catch (error) { console.debug("Audio tone unavailable:",error); }
}
function startIncomingCallTone() { stopIncomingCallTone(); if (soundPrefs.callTone === "none") return; playBlackTone(soundPrefs.callTone,360); callToneTimer=setInterval(()=>{ if (!$ ("callOverlay")?.hidden && incomingCallData) playBlackTone(soundPrefs.callTone,360); else stopIncomingCallTone(); },1800); }
function stopIncomingCallTone() { if (callToneTimer) clearInterval(callToneTimer); callToneTimer=null; }
function startOutgoingCallTone(){stopOutgoingCallTone();if(soundPrefs.callTone==="none")return;playBlackTone(soundPrefs.callTone,320);outgoingCallToneTimer=setInterval(()=>{const state=activePeer?.connectionState;if(!callStarting&&(!activePeer||state==="connected"||state==="failed"||state==="closed")){stopOutgoingCallTone();return;}playBlackTone(soundPrefs.callTone,320);},1900);}
function stopOutgoingCallTone(){if(outgoingCallToneTimer)clearInterval(outgoingCallToneTimer);outgoingCallToneTimer=null;}
function notifyIncomingMessage(message, conversationId) {
  if (!message || message.senderId === currentUser?.uid) return;
  if (readChatToolList("mutedChats").includes(String(conversationId || ""))) return;
  const isOpen = currentConversation?.id === conversationId && !$("chatScreen")?.hidden && document.visibilityState === "visible";
  if (isOpen) return;
  if (soundPrefs.notifications) {
    playBlackTone(soundPrefs.notificationTone,180);
    if ("Notification" in window && Notification.permission === "granted") {
      try { new Notification(message.senderName || "رسالة جديدة", { body:String(message.text || (message.type==="image"?"📷 صورة":message.type==="video"?"🎥 فيديو":"📎 ملف")).slice(0,110), tag:`black-chat-${conversationId}` }); } catch (_) {}
    }
  }
}
function initSoundSettingsUI() {
  const notifications=$("desktopNotificationsToggle"), nTone=$("notificationToneSelect"), cTone=$("callToneSelect"), volume=$("soundVolume");
  if(notifications) notifications.checked=!!soundPrefs.notifications;
  if(nTone) nTone.value=soundPrefs.notificationTone;
  if(cTone) cTone.value=soundPrefs.callTone;
  if(volume) volume.value=soundPrefs.volume;
}
initSoundSettingsUI();
$("soundSettingsBtn")?.addEventListener("click",()=>{initSoundSettingsUI();$("soundSettingsModal").hidden=false;});
$("closeSoundSettings")?.addEventListener("click",()=>$("soundSettingsModal").hidden=true);
$("soundSettingsModal")?.addEventListener("click",e=>{if(e.target===$("soundSettingsModal"))$("soundSettingsModal").hidden=true;});
$("desktopNotificationsToggle")?.addEventListener("change",e=>{soundPrefs.notifications=e.target.checked;persistSoundPrefs();});
$("notificationToneSelect")?.addEventListener("change",e=>{soundPrefs.notificationTone=e.target.value;persistSoundPrefs();});
$("callToneSelect")?.addEventListener("change",e=>{soundPrefs.callTone=e.target.value;persistSoundPrefs();});
$("soundVolume")?.addEventListener("input",e=>{soundPrefs.volume=Number(e.target.value);persistSoundPrefs();});
$("requestNotificationPermission")?.addEventListener("click",async()=>{if(!("Notification" in window)){toast("المتصفح لا يدعم إشعارات الويب");return;}const permission=await Notification.requestPermission();toast(permission==="granted"?"تم تفعيل الإشعارات":"لم يتم منح إذن الإشعارات");});
$("testNotificationSound")?.addEventListener("click",()=>playBlackTone(soundPrefs.notificationTone,220));


/* BLACK CHAT visual themes — button-based, saved locally per device. */
const BLACK_CHAT_THEMES = ["gold", "emerald", "crimson", "ocean", "violet", "silver", "ruby", "sapphire", "neon", "rose", "copper", "arctic", "amethyst", "sunset", "mint", "royal"];
function applyBlackChatTheme(theme) {
  const safeTheme = BLACK_CHAT_THEMES.includes(theme) ? theme : "gold";
  document.documentElement.dataset.theme = safeTheme;
  try { localStorage.setItem("black_chat_theme", safeTheme); } catch (_) {}
  document.querySelectorAll("[data-app-theme]").forEach(button => {
    button.classList.toggle("selected", button.dataset.appTheme === safeTheme);
    button.setAttribute("aria-pressed", button.dataset.appTheme === safeTheme ? "true" : "false");
  });
}
try { applyBlackChatTheme(localStorage.getItem("black_chat_theme") || "gold"); } catch (_) { applyBlackChatTheme("gold"); }
$("themePickerBtn")?.addEventListener("click", () => { $("themePickerModal").hidden = false; });
$("closeThemePicker")?.addEventListener("click", () => { $("themePickerModal").hidden = true; });
$("themePickerModal")?.addEventListener("click", event => { if (event.target === $("themePickerModal")) $("themePickerModal").hidden = true; });
$("themePickerModal")?.querySelectorAll("[data-app-theme]").forEach(button => button.addEventListener("click", () => {
  applyBlackChatTheme(button.dataset.appTheme);
  $("themePickerModal").hidden = true;
  toast("تم تطبيق مظهر " + button.querySelector("span")?.textContent);
}));


console.log("BLACK CHAT V3 Started");

/* =====================================
   END BLACK CHAT APP
===================================== */


/* ============================================================
   BLACK CHAT — 22 WORKING LOCAL CONVERSATION TOOLS
   These tools use browser-local preferences only. They do not
   change Firebase authentication, database paths, or security rules.
============================================================ */
function blackSavedMessagesKey() { return `black_chat_saved_messages_${currentUser?.uid || "guest"}`; }
function readBlackSavedMessages() {
  try {
    const parsed = JSON.parse(localStorage.getItem(blackSavedMessagesKey()) || "[]");
    return Array.isArray(parsed) ? parsed.filter(item => item && typeof item.key === "string") : [];
  } catch (_) { return []; }
}
function writeBlackSavedMessages(items) {
  try {
    localStorage.setItem(blackSavedMessagesKey(), JSON.stringify(items.slice(0, 300)));
    return true;
  } catch (error) {
    console.warn("BLACK CHAT saved messages storage:", error);
    toast("مساحة التخزين ممتلئة؛ تعذر حفظ الرسالة");
    return false;
  }
}
function blackSavedMessageKey(messageId, conversation = currentConversation) {
  if (!conversation || !messageId) return "";
  return `${conversation.type}:${conversation.id}:${messageId}`;
}
function isBlackMessageSaved(messageId) {
  const key = blackSavedMessageKey(messageId);
  return Boolean(key && readBlackSavedMessages().some(item => item.key === key));
}
function renderBlackSavedMessages() {
  const box = $("blackSavedMessages");
  if (!box) return;
  box.replaceChildren();
  const saved = readBlackSavedMessages().sort((a,b) => Number(b.savedAt || 0) - Number(a.savedAt || 0));
  if (!saved.length) {
    const empty = document.createElement("p");
    empty.className = "black-tools-hint";
    empty.textContent = "لا توجد رسائل محفوظة حتى الآن. اضغط ☆ حفظ بجوار رسالة لإضافتها هنا.";
    box.appendChild(empty);
    return;
  }
  saved.forEach(item => {
    const card = document.createElement("article");
    card.className = "black-saved-item";
    const heading = document.createElement("strong");
    heading.textContent = `${item.senderName || "مستخدم"} · ${item.conversationName || "محادثة"}`;
    const body = document.createElement("p");
    body.textContent = item.text || (item.fileName ? `[${item.fileName}]` : "[رسالة أو مرفق]");
    const stamp = document.createElement("small");
    stamp.textContent = item.savedAt ? new Date(item.savedAt).toLocaleString("ar-EG") : "رسالة محفوظة";
    const actions = document.createElement("div");
    actions.className = "black-saved-actions";
    const copy = document.createElement("button");
    copy.type = "button"; copy.dataset.savedCopy = item.key; copy.textContent = "نسخ";
    const quote = document.createElement("button");
    quote.type = "button"; quote.dataset.savedQuote = item.key; quote.textContent = "استخدام كنص";
    const del = document.createElement("button");
    del.type = "button"; del.dataset.savedDelete = item.key; del.textContent = "حذف";
    actions.append(copy, quote, del);
    card.append(heading, body, stamp, actions);
    box.appendChild(card);
  });
}
function toggleBlackSavedMessage(message, messageId, saveButton) {
  if (!currentUser || !currentConversation || !messageId) return toast("سجل الدخول وافتح محادثة أولاً");
  const key = blackSavedMessageKey(messageId);
  const saved = readBlackSavedMessages();
  const index = saved.findIndex(item => item.key === key);
  if (index >= 0) {
    saved.splice(index, 1);
    if (saveButton) { saveButton.textContent = "☆ حفظ"; saveButton.classList.remove("is-saved"); }
    toast("تم حذف الرسالة من المحفوظات");
  } else {
    const record = {
      key,
      messageId: String(messageId),
      conversationType: currentConversation.type,
      conversationId: currentConversation.id,
      conversationName: String($("chatTitle")?.textContent || "محادثة").slice(0,100),
      otherUid: currentConversation.otherUid || "",
      senderName: String(message?.senderName || (message?.senderId === currentUser.uid ? "أنت" : "مستخدم")).slice(0,100),
      text: String(message?.text || "").slice(0,12000),
      fileName: String(message?.fileName || "").slice(0,300),
      type: String(message?.type || "text").slice(0,40),
      createdAt: Number(message?.createdAt || 0),
      savedAt: Date.now()
    };
    saved.unshift(record);
    if (saveButton) { saveButton.textContent = "★ محفوظة"; saveButton.classList.add("is-saved"); }
    toast("تم حفظ الرسالة على هذا الجهاز");
  }
  if (writeBlackSavedMessages(saved)) renderBlackSavedMessages();
}
function openBlackTools() {
  if (!currentUser) { toast("سجل الدخول أولاً"); return; }
  const modal = $("blackToolsModal");
  if (!modal) return;
  const notes = $("blackPrivateNotes");
  if (notes) {
    try { notes.value = localStorage.getItem(`black_chat_private_notes_${currentUser.uid}`) || ""; }
    catch (_) { notes.value = ""; }
  }
  const status = $("blackNotesStatus");
  if (status) status.textContent = "الملاحظات تُحفظ تلقائيًا على هذا الجهاز فقط.";
  renderBlackSavedMessages();
  modal.hidden = false;
  setBlackToolsTab("notes");
}
function closeBlackTools() {
  clearTimeout(blackNotesSaveTimer);
  const notes = $("blackPrivateNotes");
  if (notes && currentUser) {
    try {
      localStorage.setItem(`black_chat_private_notes_${currentUser.uid}`, notes.value || "");
      const status = $("blackNotesStatus");
      if (status) status.textContent = "تم الحفظ تلقائيًا على هذا الجهاز.";
    } catch (_) {}
  }
  const modal = $("blackToolsModal");
  if (modal) modal.hidden = true;
}
function setBlackToolsTab(name) {
  document.querySelectorAll("[data-tools-tab]").forEach(button => {
    const active = button.dataset.toolsTab === name;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll("[data-tools-pane]").forEach(pane => {
    pane.hidden = pane.dataset.toolsPane !== name;
  });
  if (name === "saved") renderBlackSavedMessages();
  if (name === "search") {
    const input = $("blackChatSearch");
    if (input) input.focus();
    runBlackToolsSearch(input?.value || "");
  }
}
function runBlackToolsSearch(term) {
  const queryText = String(term || "").trim().toLocaleLowerCase();
  const nodes = Array.from($("messages")?.querySelectorAll(".message") || []);
  let found = 0;
  for (const node of nodes) {
    const content = (node.querySelector(".message-text")?.textContent || node.textContent || "").toLocaleLowerCase();
    const visible = !queryText || content.includes(queryText);
    node.classList.toggle("search-hidden", !visible);
    if (visible) found++;
  }
  const count = $("blackChatSearchCount");
  if (count) count.textContent = queryText
    ? `تم العثور على ${found} رسالة من أصل ${nodes.length} رسالة محمّلة.`
    : (currentConversation ? `كل الرسائل المحمّلة ظاهرة (${nodes.length}).` : "افتح محادثة أولاً للبحث في رسائلها.");
}
let blackNotesSaveTimer = 0;
$("blackToolsBtn")?.addEventListener("click", openBlackTools);
$("closeBlackTools")?.addEventListener("click", closeBlackTools);
$("blackToolsDone")?.addEventListener("click", closeBlackTools);
$("blackToolsModal")?.addEventListener("click", event => { if (event.target === $("blackToolsModal")) closeBlackTools(); });
document.querySelectorAll("[data-tools-tab]").forEach(button => button.addEventListener("click", () => setBlackToolsTab(button.dataset.toolsTab)));
$("blackPrivateNotes")?.addEventListener("input", event => {
  const text = String(event.target.value || "");
  const status = $("blackNotesStatus");
  if (status) status.textContent = "جاري الحفظ...";
  clearTimeout(blackNotesSaveTimer);
  blackNotesSaveTimer = setTimeout(() => {
    try {
      if (!currentUser) throw new Error("no-user");
      localStorage.setItem(`black_chat_private_notes_${currentUser.uid}`, text);
      if (status) status.textContent = `تم الحفظ تلقائيًا · ${text.length} حرف`;
    } catch (_) { if (status) status.textContent = "تعذر الحفظ؛ مساحة التخزين غير متاحة."; }
  }, 180);
});
document.querySelectorAll("[data-quick-text]").forEach(button => button.addEventListener("click", () => {
  if (!currentConversation || !$("messageInput")) { toast("افتح محادثة أولاً لاستخدام الرد السريع"); return; }
  const input = $("messageInput");
  const addition = button.dataset.quickText || "";
  input.value = input.value ? `${input.value.replace(/\s+$/, "")}\n${addition}` : addition;
  input.focus(); input.dispatchEvent(new Event("input", { bubbles: true })); saveCurrentDraft(); closeBlackTools();
  showScreen("chatScreen");
}));
$("blackChatSearch")?.addEventListener("input", event => runBlackToolsSearch(event.target.value));
$("blackChatSearchClear")?.addEventListener("click", () => {
  if ($("blackChatSearch")) $("blackChatSearch").value = "";
  runBlackToolsSearch("");
});
$("blackSavedMessages")?.addEventListener("click", async event => {
  const action = event.target.closest("button");
  if (!action) return;
  const items = readBlackSavedMessages();
  const key = action.dataset.savedDelete || action.dataset.savedCopy || action.dataset.savedQuote;
  const item = items.find(saved => saved.key === key);
  if (!item) return;
  if (action.dataset.savedDelete) {
    writeBlackSavedMessages(items.filter(saved => saved.key !== key));
    renderBlackSavedMessages();
    const currentButton = Array.from($("messages")?.querySelectorAll(".message-save-btn") || []).find(button => {
      const article = button.closest(".message");
      return article?.dataset.messageId === item.messageId;
    });
    if (currentButton) { currentButton.textContent = "☆ حفظ"; currentButton.classList.remove("is-saved"); }
    toast("تم حذف الرسالة المحفوظة");
    return;
  }
  const text = item.text || (item.fileName ? `[${item.fileName}]` : "[مرفق]");
  if (action.dataset.savedCopy) {
    try { await navigator.clipboard.writeText(text); toast("تم نسخ الرسالة المحفوظة"); }
    catch (_) { toast("تعذر النسخ التلقائي؛ اضغط مطولاً على النص لنسخه"); }
    return;
  }
  if (!currentConversation || currentConversation.id !== item.conversationId || currentConversation.type !== item.conversationType) {
    toast("افتح المحادثة الأصلية أولاً لاستخدام النص داخلها");
    return;
  }
  fillComposer(`「${item.senderName || "مستخدم"}」\n${text}\n`);
  closeBlackTools();
});
document.addEventListener("keydown", event => { if (event.key === "Escape" && $("blackToolsModal") && !$("blackToolsModal").hidden) closeBlackTools(); });

function chatToolScope() {
  return currentUser && currentConversation
    ? `${currentUser.uid}_${currentConversation.type}_${currentConversation.id}`
    : "guest";
}
function chatToolStorageKey(name) { return `black_chat_tool_${chatToolScope()}_${name}`; }
function readChatToolPref(name, fallback = false) {
  try {
    const raw = localStorage.getItem(chatToolStorageKey(name));
    return raw === null ? fallback : JSON.parse(raw);
  } catch (_) { return fallback; }
}
function writeChatToolPref(name, value) {
  try { localStorage.setItem(chatToolStorageKey(name), JSON.stringify(value)); }
  catch (_) { toast("مساحة التخزين المحلية ممتلئة أو غير متاحة"); }
}
function readChatToolList(name) {
  try {
    const raw = localStorage.getItem(`black_chat_${name}_${currentUser?.uid || "guest"}`);
    const value = raw ? JSON.parse(raw) : [];
    return Array.isArray(value) ? value : [];
  } catch (_) { return []; }
}
function writeChatToolList(name, value) {
  try { localStorage.setItem(`black_chat_${name}_${currentUser?.uid || "guest"}`, JSON.stringify([...new Set(value)])); }
  catch (_) { toast("تعذر حفظ الإعداد المحلي"); }
}
function currentChatTranscript() {
  const nodes = Array.from($("messages")?.querySelectorAll(".message") || []);
  return nodes.map(node => {
    const sender = node.querySelector(".message-sender")?.textContent || "مستخدم";
    const text = node.querySelector(".message-text")?.textContent || node.querySelector(".message-file-link")?.textContent || (node.querySelector(".message-media") ? "[وسائط]" : "[رسالة]");
    const time = node.querySelector(".message-meta")?.textContent || "";
    return `${sender}: ${text}${time ? ` ${time}` : ""}`;
  }).join("\n");
}
function blackChatDraftStorageKey(conversation = currentConversation) {
  if (!currentUser || !conversation) return "";
  return `black_chat_draft_${currentUser.uid}_${conversation.type}_${conversation.id}`;
}
function saveCurrentDraft() {
  const key = blackChatDraftStorageKey();
  if (!key) return false;
  const value = $("messageInput")?.value || "";
  try { localStorage.setItem(key, value); return true; }
  catch (_) { return false; }
}
function restoreBlackChatDraft() {
  const key = blackChatDraftStorageKey();
  const input = $("messageInput");
  if (!key || !input) return;
  try { input.value = localStorage.getItem(key) || ""; }
  catch (_) { input.value = ""; }
}
function clearBlackChatDraft(conversation = currentConversation) {
  const key = blackChatDraftStorageKey(conversation);
  if (!key) return;
  try { localStorage.removeItem(key); } catch (_) {}
  if (conversation?.id === currentConversation?.id && $("messageInput")) $("messageInput").value = "";
}
function restoreCurrentDraft() { restoreBlackChatDraft(); }
const blackPlusBaseSaveDraft = saveCurrentDraft;
saveCurrentDraft = function(){
  if(typeof plusEnabled==="function"&&currentConversation){
    const enabled=currentConversation.type==="group"?plusEnabled("groupAutoDraft"):plusEnabled("msgAutoDraft");
    if(!enabled)return false;
  }
  return blackPlusBaseSaveDraft();
};
function applyChatToolPreferences() {
  const messages = $("messages");
  const chat = $("chatScreen");
  if (!messages || !chat) return;
  messages.classList.toggle("black-chat-compact", readChatToolPref("compact", false));
  const hideMedia = readChatToolPref("hideMedia", false);
  messages.classList.toggle("black-chat-hide-media", hideMedia);
  messages.classList.toggle("black-chat-hide-meta", readChatToolPref("hideMeta", false));
  chat.classList.toggle("black-chat-focus", readChatToolPref("focus", false));
  messages.querySelectorAll("img.message-media,video.message-media,audio.message-audio").forEach(media => {
    if (hideMedia) {
      if (media.src && !media.dataset.lazySrc) media.dataset.lazySrc = media.src;
      if (media.tagName === "VIDEO" || media.tagName === "AUDIO") { try { media.pause(); } catch (_) {} }
      media.removeAttribute("src");
      if (media.tagName === "VIDEO" || media.tagName === "AUDIO") { try { media.load(); } catch (_) {} }
    } else if (media.dataset.lazySrc && !media.getAttribute("src")) {
      media.src = media.dataset.lazySrc;
      delete media.dataset.lazySrc;
    }
  });
  const size = Math.max(12, Math.min(22, Number(readChatToolPref("fontSize", 14)) || 14));
  messages.style.setProperty("--black-message-font-size", `${size}px`);
}
function filterLoadedMessages(term) {
  const queryText = String(term || "").trim().toLocaleLowerCase();
  const nodes = Array.from($("messages")?.querySelectorAll(".message") || []);
  let matches = 0;
  for (const node of nodes) {
    const haystack = (node.textContent || "").toLocaleLowerCase();
    const show = !queryText || haystack.includes(queryText);
    node.classList.toggle("search-hidden", !show);
    if (show) matches++;
  }
  const status = $("chatToolsSearchStatus");
  if (status) status.textContent = queryText ? `نتائج البحث: ${matches} من ${nodes.length} رسالة محمّلة` : `كل الرسائل المحمّلة ظاهرة (${nodes.length})`;
}
function fillComposer(text) {
  const input = $("messageInput");
  if (!input) return;
  input.value = text;
  input.focus();
  input.dispatchEvent(new Event("input", { bubbles: true }));
  saveCurrentDraft();
  $("chatToolsModal").hidden = true;
}
function toggleChatToolList(name) {
  if (!currentConversation) return false;
  const id = currentConversation.id;
  const values = readChatToolList(name);
  const exists = values.includes(id);
  writeChatToolList(name, exists ? values.filter(value => value !== id) : [...values, id]);
  return !exists;
}
function downloadChatToolTranscript() {
  const transcript = currentChatTranscript();
  if (!transcript) { toast("لا توجد رسائل محمّلة لتصديرها"); return; }
  const blob = new Blob([transcript], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `BLACK_CHAT_${currentConversation?.type || "CHAT"}_${Date.now()}.txt`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}
function quoteLastLoadedMessage() {
  const last = Array.from($("messages")?.querySelectorAll(".message") || []).at(-1);
  const text = last?.querySelector(".message-text")?.textContent;
  if (!last) { toast("لا توجد رسالة لاقتباسها"); return; }
  const sender = last.querySelector(".message-sender")?.textContent || "مستخدم";
  fillComposer(`「${sender}」\n${String(text || "[مرفق]").slice(0, 700)}\n`);
}
function runChatTool(action) {
  if (!currentConversation) { toast("افتح محادثة أولاً"); return; }
  const container = $("messages");
  const input = $("messageInput");
  switch (action) {
    case "newest": container?.scrollTo({ top: container.scrollHeight, behavior: "smooth" }); break;
    case "oldest": container?.scrollTo({ top: 0, behavior: "smooth" }); break;
    case "copy": {
      const transcript = currentChatTranscript();
      if (!transcript) return toast("لا توجد رسائل محمّلة للنسخ");
      navigator.clipboard?.writeText(transcript).then(() => toast("تم نسخ الرسائل المحمّلة")).catch(() => toast("المتصفح منع النسخ؛ استخدم التصدير"));
      break;
    }
    case "export": downloadChatToolTranscript(); break;
    case "pin": {
      const groupMode = currentConversation.type === "group";
      const listName = groupMode ? "pinnedGroups" : "pinnedChats";
      const pinned = toggleChatToolList(listName);
      toast(pinned ? "تم تثبيت المحادثة في أعلى القائمة" : "تم إلغاء تثبيت المحادثة");
      const list = $(groupMode ? "groupList" : "chatList");
      if (list) {
        const pinnedIds = new Set(readChatToolList(listName));
        const selector = groupMode ? "[data-group-id]" : "[data-chat-id]";
        const dataKey = groupMode ? "groupId" : "chatId";
        const nodes = Array.from(list.querySelectorAll(selector));
        nodes.sort((a, b) => Number(pinnedIds.has(b.dataset[dataKey])) - Number(pinnedIds.has(a.dataset[dataKey])) || Number(b.dataset.sortTime || 0) - Number(a.dataset.sortTime || 0));
        nodes.forEach(node => list.appendChild(node));
      }
      break;
    }
    case "mute": {
      const muted = toggleChatToolList("mutedChats");
      toast(muted ? "تم كتم إشعارات هذه المحادثة على جهازك" : "تم تشغيل إشعارات هذه المحادثة");
      break;
    }
    case "compact": writeChatToolPref("compact", !readChatToolPref("compact", false)); applyChatToolPreferences(); toast("تم تحديث كثافة عرض الرسائل"); break;
    case "fontUp": writeChatToolPref("fontSize", Math.min(22, Number(readChatToolPref("fontSize", 14)) + 1)); applyChatToolPreferences(); break;
    case "fontDown": writeChatToolPref("fontSize", Math.max(12, Number(readChatToolPref("fontSize", 14)) - 1)); applyChatToolPreferences(); break;
    case "media": writeChatToolPref("hideMedia", !readChatToolPref("hideMedia", false)); applyChatToolPreferences(); toast(readChatToolPref("hideMedia") ? "تم إخفاء الوسائط لتقليل استهلاك البيانات" : "تم إظهار الوسائط"); break;
    case "saveDraft": toast(saveCurrentDraft() ? "تم حفظ المسودة على هذا الجهاز" : "تعذر حفظ المسودة"); break;
    case "clearDraft":
      if (input) input.value = "";
      try { localStorage.removeItem(`black_chat_draft_${chatToolScope()}`); } catch (_) {}
      toast("تم مسح المسودة المحفوظة");
      break;
    case "hello": fillComposer("أهلاً بيك 👋"); break;
    case "thanks": fillComposer("شكراً ليك ❤️"); break;
    case "sorry": fillComposer("أنا آسف لو ضايقتك، مكنش قصدي."); break;
    case "quoteLast": quoteLastLoadedMessage(); break;
    case "enter": writeChatToolPref("enterToSend", !readChatToolPref("enterToSend", true)); toast(readChatToolPref("enterToSend", true) ? "Enter للإرسال وShift+Enter لسطر جديد" : "Enter لسطر جديد وCtrl+Enter للإرسال"); break;
    case "meta": writeChatToolPref("hideMeta", !readChatToolPref("hideMeta", false)); applyChatToolPreferences(); toast("تم تحديث تفاصيل الرسائل"); break;
    case "focus": writeChatToolPref("focus", !readChatToolPref("focus", false)); applyChatToolPreferences(); toast("تم تحديث وضع التركيز"); break;
    case "autoscroll": writeChatToolPref("autoScroll", !readChatToolPref("autoScroll", true)); toast(readChatToolPref("autoScroll", true) ? "تم تشغيل التمرير التلقائي" : "تم إيقاف التمرير التلقائي"); break;
    case "remind": {
      const minutes = Number(prompt("عايز تذكير بالمحادثة بعد كام دقيقة؟ (من 1 إلى 1440)", "10"));
      if (!Number.isFinite(minutes) || minutes < 1 || minutes > 1440) { toast("اكتب مدة من دقيقة إلى 24 ساعة"); break; }
      const label = $("chatTitle")?.textContent || "المحادثة";
      setTimeout(() => {
        toast(`⏰ تذكير: ارجع لمحادثة ${label}`);
        if ("Notification" in window && Notification.permission === "granted") { try { new Notification("BLACK CHAT — تذكير", { body: `ارجع لمحادثة ${label}` }); } catch (_) {} }
      }, minutes * 60000);
      toast(`تم ضبط تذكير محلي بعد ${minutes} دقيقة — لازم الصفحة تفضل مفتوحة`);
      break;
    }
    case "clearSearch":
      if ($("chatToolsSearch")) $("chatToolsSearch").value = "";
      filterLoadedMessages("");
      break;
    default: toast("الأداة غير معروفة");
  }
}

$("chatToolsBtn")?.addEventListener("click", () => {
  if (!currentConversation) return toast("افتح محادثة أولاً");
  applyChatToolPreferences();
  const modal = $("chatToolsModal");
  if (modal) modal.hidden = false;
  filterLoadedMessages($("chatToolsSearch")?.value || "");
});
function closeChatTools() {
  if ($("chatToolsModal")) $("chatToolsModal").hidden = true;
  if ($("chatToolsSearch")) { $("chatToolsSearch").value = ""; filterLoadedMessages(""); }
}
$("closeChatTools")?.addEventListener("click", closeChatTools);
$("closeChatToolsBottom")?.addEventListener("click", closeChatTools);
$("chatToolsModal")?.addEventListener("click", event => { if (event.target === $("chatToolsModal")) closeChatTools(); });
$("chatToolsSearch")?.addEventListener("input", event => filterLoadedMessages(event.target.value));
document.querySelectorAll("[data-chat-tool]").forEach(button => button.addEventListener("click", () => runChatTool(button.dataset.chatTool)));
document.addEventListener("keydown", event => { if (event.key === "Escape" && !$("chatToolsModal")?.hidden) closeChatTools(); });

// Draft persistence is scoped to the signed-in user and the current conversation.
$("messageInput")?.addEventListener("input", () => { saveCurrentDraft(); });
const originalOpenChatForTools = openChat;
openChat = async function(chatId, otherUid) {
  saveCurrentDraft();
  if ($("messageInput")) $("messageInput").value = "";
  await originalOpenChatForTools(chatId, otherUid);
  if (currentConversation?.id === chatId) { restoreCurrentDraft(); applyChatToolPreferences(); }
};
const originalOpenGroupForTools = openGroup;
openGroup = function(groupId, groupName) {
  saveCurrentDraft();
  if ($("messageInput")) $("messageInput").value = "";
  originalOpenGroupForTools(groupId, groupName);
  if (currentConversation?.id === groupId) { restoreCurrentDraft(); applyChatToolPreferences(); }
};
$("messages")?.addEventListener("scroll", () => {
  if (readChatToolPref("autoScroll", true)) return;
  // Preference is intentionally local; no background database activity is created.
}, { passive: true });


/* BLACK HUB — 500 individual tools, local-first and no numeric command menu. */
(() => {
  const root = document.getElementById("blackHubScreen");
  if (!root) return;
  const $h = id => document.getElementById(id);
  const grid = $h("hubToolGrid"), workspace = $h("hubWorkspace"), body = $h("hubToolBody"), output = $h("hubToolOutput");
  if (!grid || !workspace || !body || !output) return;
  let activeCategory = "all", activeTool = "", outputValue = "", mediaRecorder = null, mediaChunks = [], timerHandle = null;
  let timerMode = "", stopwatchRunning = false, stopwatchStart = 0, stopwatchElapsed = 0, pomodoro = {running:false,left:0,deadline:0}, countdown = {running:false,left:0,deadline:0}, recognition = null;

  const definitions = [
    ["wordcount","عداد الكلمات والحروف","عدد الكلمات والجمل والحروف والمسافات","text","🔢"],
    ["case","تحويل حالة الأحرف","كبيرة وصغيرة وعنوانية وعكس الحالة","text","Aa"],
    ["dedupe","حذف السطور المكررة","نظّف القوائم مع الحفاظ على ترتيبها","text","🧹"],
    ["sortlines","ترتيب السطور","رتّب السطور تصاعديًا أو تنازليًا","text","↕"],
    ["reverse","عكس النص","اعكس الحروف أو ترتيب السطور","text","↔"],
    ["replace","بحث واستبدال","استبدل كلمة أو عبارة داخل النص","text","🔎"],
    ["diff","مقارنة نصين","اعرض الأسطر المختلفة بين نسختين","text","⚖"],
    ["markdown","معاينة Markdown","حوّل العناوين والقوائم والتنسيق لمعاينة آمنة","text","📝"],
    ["json","تنسيق وفحص JSON","تحقق من صحة JSON واعرضه بشكل مرتب","dev","{ }"],
    ["minify","تصغير JSON","احذف المسافات غير الضرورية من JSON","dev","⇣"],
    ["base64","Base64","تشفير وفك تشفير النصوص بترميز UTF-8","dev","B64"],
    ["url","ترميز URL","Encode و Decode للنصوص والروابط","dev","🔗"],
    ["html","HTML Entities","اهرب رموز HTML أو فك ترميزها","dev","</>"],
    ["regex","مختبر Regex","اختبر التعبيرات المنتظمة واعرض المطابقات","dev",".*"],
    ["csvjson","CSV إلى JSON","حوّل جدول CSV إلى JSON","dev","📊"],
    ["jsoncsv","JSON إلى CSV","حوّل مصفوفة JSON إلى CSV","dev","▤"],
    ["hash","بصمة SHA-256","احسب بصمة نص داخل المتصفح","dev","#"],
    ["uuid","مولّد UUID","أنشئ معرفات عشوائية فريدة","dev","🆔"],
    ["timestamp","محول Unix Timestamp","حوّل الوقت بين Unix والتاريخ المحلي","dev","🕒"],
    ["password","مولّد كلمات مرور","أنشئ كلمات قوية بخيارات واضحة","utility","🔐"],
    ["calculator","آلة حاسبة علمية","احسب العمليات والدوال الحسابية بأمان","utility","🧮"],
    ["units","محول الوحدات","حوّل الطول والوزن والحرارة","utility","📏"],
    ["color","محول الألوان","حوّل HEX و RGB و HSL","design","🎨"],
    ["gradient","مصمم تدرج CSS","كوّن تدرجًا وانسخ كود CSS","design","🌈"],
    ["slug","مولّد Slug","حوّل العناوين إلى روابط مناسبة","text","🔤"],
    ["lorem","نص تجريبي","ولّد نصوصًا تجريبية بعدد فقرات تختاره","text","¶"],
    ["qr","مولّد QR","أنشئ QR للرابط أو النص عبر خدمة خارجية","utility","▦"],
    ["image","ضغط وتغيير حجم الصور","حوّل الصور إلى JPEG أو WebP وحدد الجودة","media","🖼"],
    ["voice","مسجل صوت","سجّل صوتك واستمع إليه قبل التنزيل","media","🎙"],
    ["speech","تحويل النص لصوت","اقرأ النص بصوت المتصفح","media","🔊"],
    ["listen","إملاء صوتي","حوّل الكلام إلى نص إذا دعم المتصفح ذلك","media","🎧"],
    ["screen","مسجل الشاشة","سجّل الشاشة أو نافذة المتصفح","media","⏺"],
    ["draw","لوحة رسم","ارسم واحفظ اللوحة كصورة PNG","media","✏"],
    ["fileinfo","فاحص الملفات","اعرض الاسم والنوع والحجم والتاريخ","utility","📁"],
    ["filehash","بصمة ملف SHA-256","احسب بصمة ملف محلي","dev","🧬"],
    ["notes","دفتر ملاحظات","احفظ ملاحظاتك محليًا على هذا الجهاز","work","📒"],
    ["todo","قائمة مهام","أضف مهامًا وأنجزها واحذفها محليًا","work","☑"],
    ["stopwatch","ساعة إيقاف","ابدأ وأوقف وسجّل اللفات وأعد الضبط","work","⏱"],
    ["pomodoro","مؤقت تركيز","جلسة تركيز مع إيقاف واستكمال وإعادة ضبط","work","🍅"],

    /* 50 إضافات كاملة: 15 نصوص + 15 تطوير + 12 إدارة شخصية + 8 وسائط/بيانات */
    ["trim","تنظيف المسافات","احذف المسافات الزائدة من بداية ونهاية السطور","text","🧽"],
    ["blanklines","حذف السطور الفارغة","نظّف النص من الأسطر البيضاء المتكررة","text","▤"],
    ["numberlines","ترقيم السطور","أضف أرقامًا متسلسلة إلى السطور","text","№"],
    ["wordfreq","إحصاء تكرار الكلمات","اعرف أكثر الكلمات تكرارًا في النص","text","📈"],
    ["charfreq","إحصاء الحروف","اعرض تكرار الحروف والرموز","text","🔠"],
    ["splittext","تقسيم النص","قسّم النص حسب فاصل تختاره","text","✂"],
    ["sentencecase","تنسيق الجمل","حوّل النص الإنجليزي إلى صيغة جمل","text","Aa"],
    ["arabicnormalize","توحيد الحروف العربية","وحّد أشكال الألف والهمزات واحذف التطويل","text","ع"],
    ["stripdiacritics","إزالة التشكيل","احذف التشكيل مع الإبقاء على النص","text","◌"],
    ["extractemails","استخراج البريد الإلكتروني","استخرج عناوين البريد من نص طويل","text","✉"],
    ["extracturls","استخراج الروابط","اجمع الروابط الموجودة في النص","text","🌐"],
    ["extractphones","استخراج أرقام الهاتف","استخرج أنماط أرقام الهاتف من النص","text","☎"],
    ["duplicatewords","كشف الكلمات المكررة","اعثر على الكلمات المكررة المتتالية","text","🔁"],
    ["wraptext","تقسيم الأسطر حسب العرض","قسّم الفقرات إلى أسطر بطول تختاره","text","↩"],
    ["readingtime","تقدير وقت القراءة","قدّر وقت قراءة النص وعدد الكلمات","text","📖"],

    ["jsonpath","مستكشف JSON Path","اقرأ قيمة من JSON بمسار مثل users[0].name","dev","🧭"],
    ["xmlformat","منسق XML","تحقق من XML واعرضه بمسافات مرتبة","dev","🧾"],
    ["sqlformat","منسق SQL","نسّق الاستعلامات الشائعة لتسهيل قراءتها","dev","🗃"],
    ["cssminify","تصغير CSS","احذف التعليقات والمسافات الزائدة من CSS","dev","⇣"],
    ["cssformat","تنسيق CSS","رتّب قواعد CSS إلى أسطر واضحة","dev","🎛"],
    ["jwtdecode","قارئ JWT","اعرض الرأس والبيانات دون التحقق من التوقيع","dev","🔎"],
    ["urlinspect","فاحص الروابط","اعرض النطاق والمسار والبروتوكول والمنافذ","dev","🔗"],
    ["queryparse","محلل Query String","حوّل معاملات الرابط إلى JSON واضح","dev","❔"],
    ["contrast","فاحص تباين الألوان","احسب نسبة التباين ومدى وضوح النص","design","◐"],
    ["shadow","مصمم Box Shadow","كوّن ظل CSS مباشرًا بقيم قابلة للتغيير","design","▧"],
    ["flexcss","مولّد Flexbox","أنشئ خصائص Flexbox حسب اختيارك","dev","▥"],
    ["gridcss","مولّد CSS Grid","أنشئ شبكة CSS بأعمدة ومسافات محددة","dev","▦"],
    ["metatags","مولّد Meta Tags","جهّز عنوان ووصف ووسوم مشاركة لصفحتك","dev","🏷"],
    ["robots","مولّد robots.txt","أنشئ قواعد فهرسة أساسية لموقعك","dev","🤖"],
    ["gitignore","مولّد .gitignore","جهّز ملف تجاهل مناسب لنوع مشروعك","dev","📄"],

    ["percentage","حاسبة النسبة المئوية","احسب نسبة من قيمة أو نسبة التغير","finance","％"],
    ["discount","حاسبة الخصم","احسب السعر بعد الخصم وقيمة التوفير","finance","🏷"],
    ["splitbill","تقسيم الفاتورة","وزّع الفاتورة والبقشيش بالتساوي","finance","🧾"],
    ["datecalc","حاسبة الأيام بين تاريخين","احسب الفرق الدقيق بالأيام والأسابيع","personal","📅"],
    ["agecalc","حاسبة العمر","احسب العمر بالسنوات والشهور والأيام","personal","🎂"],
    ["calendar","تقويم شهري","اعرض تقويم أي شهر وسنة","personal","🗓"],
    ["budget","ملخص الميزانية","احسب المتبقي من الدخل بعد المصروفات","finance","💰"],
    ["expenses","دفتر المصروفات","سجّل مصروفاتك وصنّفها واحسب الإجمالي محليًا","finance","💳"],
    ["habits","متتبع العادات","أنشئ عادات وسجّل إنجاز اليوم","personal","🌱"],
    ["countdown","عدّاد تنازلي","اضبط وقتًا واعرض الوقت المتبقي","personal","⏳"],
    ["journal","مذكرات يومية","احفظ يومياتك حسب التاريخ على جهازك","personal","📔"],
    ["planner","مخطط اليوم","سجّل مواعيد ومهام اليوم محليًا","personal","🗂"],

    ["videoThumb","صورة مصغّرة للفيديو","استخرج إطارًا من فيديو محلي واحفظه كصورة","media","🎞"],
    ["audioInfo","معلومات الملف الصوتي","اعرض مدة الملف الصوتي ونوعه وحجمه","media","🎵"],
    ["imagePalette","استخراج ألوان الصورة","استخرج أكثر الألوان ظهورًا من صورة","design","🌈"],
    ["imageCrop","قص الصور","حدد مساحة قص لصورة واحفظ الناتج","media","✂"],
    ["quoteCard","تصميم بطاقة اقتباس","حوّل اقتباسًا إلى صورة قابلة للمشاركة","design","💬"],
    ["filetype","كشف نوع الملف الحقيقي","افحص ترويسة الملف بدل الاعتماد على اسمه","data","🕵"],
    ["csvstats","تحليل بيانات CSV","احسب عدد الصفوف ومتوسط وأعلى وأقل القيم","data","📊"],
    ["dataurl","تحويل الملف إلى Data URL","حوّل ملفًا محليًا إلى Data URL قابل للنسخ","dev","🔡"]
  ];


  /* BLACK CHAT — 411 new executable stand-alone utilities.
     Existing 89 BLACK HUB tools + these 411 = 500 independent tools. */
  const BLACK_STANDALONE_TOOL_META = [{"id":"solo_arabic_01","title":"توحيد أشكال الألف","desc":"توحيد أشكال الألف: ورشة العربية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"ع","group":"arabic","variant":0,"inputLabel":"نص عربي","placeholder":"اكتب أو الصق النص العربي هنا"},{"id":"solo_arabic_02","title":"توحيد الياء والألف المقصورة","desc":"توحيد الياء والألف المقصورة: ورشة العربية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"ع","group":"arabic","variant":1,"inputLabel":"نص عربي","placeholder":"اكتب أو الصق النص العربي هنا"},{"id":"solo_arabic_03","title":"تحويل الأرقام العربية إلى غربية","desc":"تحويل الأرقام العربية إلى غربية: ورشة العربية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"ع","group":"arabic","variant":2,"inputLabel":"نص عربي","placeholder":"اكتب أو الصق النص العربي هنا"},{"id":"solo_arabic_04","title":"تحويل الأرقام الغربية إلى عربية","desc":"تحويل الأرقام الغربية إلى عربية: ورشة العربية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"ع","group":"arabic","variant":3,"inputLabel":"نص عربي","placeholder":"اكتب أو الصق النص العربي هنا"},{"id":"solo_arabic_05","title":"إزالة التطويل","desc":"إزالة التطويل: ورشة العربية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"ع","group":"arabic","variant":4,"inputLabel":"نص عربي","placeholder":"اكتب أو الصق النص العربي هنا"},{"id":"solo_arabic_06","title":"تنسيق علامات الترقيم العربية","desc":"تنسيق علامات الترقيم العربية: ورشة العربية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"ع","group":"arabic","variant":5,"inputLabel":"نص عربي","placeholder":"اكتب أو الصق النص العربي هنا"},{"id":"solo_arabic_07","title":"إزالة علامات الترقيم","desc":"إزالة علامات الترقيم: ورشة العربية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"ع","group":"arabic","variant":6,"inputLabel":"نص عربي","placeholder":"اكتب أو الصق النص العربي هنا"},{"id":"solo_arabic_08","title":"تنظيف التشكيل","desc":"تنظيف التشكيل: ورشة العربية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"ع","group":"arabic","variant":7,"inputLabel":"نص عربي","placeholder":"اكتب أو الصق النص العربي هنا"},{"id":"solo_arabic_09","title":"ضبط المسافات حول الترقيم","desc":"ضبط المسافات حول الترقيم: ورشة العربية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"ع","group":"arabic","variant":8,"inputLabel":"نص عربي","placeholder":"اكتب أو الصق النص العربي هنا"},{"id":"solo_arabic_10","title":"إحصاء الحروف العربية","desc":"إحصاء الحروف العربية: ورشة العربية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"ع","group":"arabic","variant":9,"inputLabel":"نص عربي","placeholder":"اكتب أو الصق النص العربي هنا"},{"id":"solo_textlab_01","title":"تحويل النص إلى أحرف كبيرة","desc":"تحويل النص إلى أحرف كبيرة: معمل تحرير النصوص مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"✎","group":"textlab","variant":0,"inputLabel":"النص المراد معالجته","placeholder":"الصق النص أو الفقرات هنا"},{"id":"solo_textlab_02","title":"تحويل النص إلى أحرف صغيرة","desc":"تحويل النص إلى أحرف صغيرة: معمل تحرير النصوص مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"✎","group":"textlab","variant":1,"inputLabel":"النص المراد معالجته","placeholder":"الصق النص أو الفقرات هنا"},{"id":"solo_textlab_03","title":"تنسيق الكلمات Title Case","desc":"تنسيق الكلمات Title Case: معمل تحرير النصوص مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"✎","group":"textlab","variant":2,"inputLabel":"النص المراد معالجته","placeholder":"الصق النص أو الفقرات هنا"},{"id":"solo_textlab_04","title":"تنسيق أول كل جملة","desc":"تنسيق أول كل جملة: معمل تحرير النصوص مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"✎","group":"textlab","variant":3,"inputLabel":"النص المراد معالجته","placeholder":"الصق النص أو الفقرات هنا"},{"id":"solo_textlab_05","title":"حذف السطور الفارغة","desc":"حذف السطور الفارغة: معمل تحرير النصوص مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"✎","group":"textlab","variant":4,"inputLabel":"النص المراد معالجته","placeholder":"الصق النص أو الفقرات هنا"},{"id":"solo_textlab_06","title":"تنظيف أطراف كل سطر","desc":"تنظيف أطراف كل سطر: معمل تحرير النصوص مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"✎","group":"textlab","variant":5,"inputLabel":"النص المراد معالجته","placeholder":"الصق النص أو الفقرات هنا"},{"id":"solo_textlab_07","title":"ترقيم جميع السطور","desc":"ترقيم جميع السطور: معمل تحرير النصوص مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"✎","group":"textlab","variant":6,"inputLabel":"النص المراد معالجته","placeholder":"الصق النص أو الفقرات هنا"},{"id":"solo_textlab_08","title":"إضافة بادئة لكل سطر","desc":"إضافة بادئة لكل سطر: معمل تحرير النصوص مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"✎","group":"textlab","variant":7,"inputLabel":"النص المراد معالجته","placeholder":"الصق النص أو الفقرات هنا"},{"id":"solo_textlab_09","title":"إضافة لاحقة لكل سطر","desc":"إضافة لاحقة لكل سطر: معمل تحرير النصوص مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"✎","group":"textlab","variant":8,"inputLabel":"النص المراد معالجته","placeholder":"الصق النص أو الفقرات هنا"},{"id":"solo_textlab_10","title":"عكس ترتيب السطور","desc":"عكس ترتيب السطور: معمل تحرير النصوص مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"✎","group":"textlab","variant":9,"inputLabel":"النص المراد معالجته","placeholder":"الصق النص أو الفقرات هنا"},{"id":"solo_lists_01","title":"إزالة العناصر المكررة","desc":"إزالة العناصر المكررة: أدوات القوائم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"☷","group":"lists","variant":0,"inputLabel":"قائمة عناصر","placeholder":"ضع كل عنصر في سطر مستقل"},{"id":"solo_lists_02","title":"ترتيب العناصر أبجديًا","desc":"ترتيب العناصر أبجديًا: أدوات القوائم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"☷","group":"lists","variant":1,"inputLabel":"قائمة عناصر","placeholder":"ضع كل عنصر في سطر مستقل"},{"id":"solo_lists_03","title":"ترتيب العناصر رقميًا","desc":"ترتيب العناصر رقميًا: أدوات القوائم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"☷","group":"lists","variant":2,"inputLabel":"قائمة عناصر","placeholder":"ضع كل عنصر في سطر مستقل"},{"id":"solo_lists_04","title":"عكس ترتيب القائمة","desc":"عكس ترتيب القائمة: أدوات القوائم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"☷","group":"lists","variant":3,"inputLabel":"قائمة عناصر","placeholder":"ضع كل عنصر في سطر مستقل"},{"id":"solo_lists_05","title":"تحويل الفواصل إلى سطور","desc":"تحويل الفواصل إلى سطور: أدوات القوائم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"☷","group":"lists","variant":4,"inputLabel":"قائمة عناصر","placeholder":"ضع كل عنصر في سطر مستقل"},{"id":"solo_lists_06","title":"دمج السطور بفواصل","desc":"دمج السطور بفواصل: أدوات القوائم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"☷","group":"lists","variant":5,"inputLabel":"قائمة عناصر","placeholder":"ضع كل عنصر في سطر مستقل"},{"id":"solo_lists_07","title":"إنشاء قائمة نقطية","desc":"إنشاء قائمة نقطية: أدوات القوائم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"☷","group":"lists","variant":6,"inputLabel":"قائمة عناصر","placeholder":"ضع كل عنصر في سطر مستقل"},{"id":"solo_lists_08","title":"إنشاء قائمة مرقمة","desc":"إنشاء قائمة مرقمة: أدوات القوائم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"☷","group":"lists","variant":7,"inputLabel":"قائمة عناصر","placeholder":"ضع كل عنصر في سطر مستقل"},{"id":"solo_lists_09","title":"اكتشاف العناصر المتكررة","desc":"اكتشاف العناصر المتكررة: أدوات القوائم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"☷","group":"lists","variant":8,"inputLabel":"قائمة عناصر","placeholder":"ضع كل عنصر في سطر مستقل"},{"id":"solo_lists_10","title":"تقسيم القائمة إلى عمودين","desc":"تقسيم القائمة إلى عمودين: أدوات القوائم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"☷","group":"lists","variant":9,"inputLabel":"قائمة عناصر","placeholder":"ضع كل عنصر في سطر مستقل"},{"id":"solo_writing_01","title":"قالب رسالة رسمية","desc":"قالب رسالة رسمية: مساعد الكتابة والقوالب مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"✍","group":"writing","variant":0,"inputLabel":"الموضوع أو النقاط","placeholder":"اكتب موضوعك أو النقاط الأساسية"},{"id":"solo_writing_02","title":"قالب بريد متابعة","desc":"قالب بريد متابعة: مساعد الكتابة والقوالب مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"✍","group":"writing","variant":1,"inputLabel":"الموضوع أو النقاط","placeholder":"اكتب موضوعك أو النقاط الأساسية"},{"id":"solo_writing_03","title":"قالب محضر اجتماع","desc":"قالب محضر اجتماع: مساعد الكتابة والقوالب مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"✍","group":"writing","variant":2,"inputLabel":"الموضوع أو النقاط","placeholder":"اكتب موضوعك أو النقاط الأساسية"},{"id":"solo_writing_04","title":"تلخيص فقرة إلى نقاط","desc":"تلخيص فقرة إلى نقاط: مساعد الكتابة والقوالب مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"✍","group":"writing","variant":3,"inputLabel":"الموضوع أو النقاط","placeholder":"اكتب موضوعك أو النقاط الأساسية"},{"id":"solo_writing_05","title":"تحويل النقاط إلى مخطط","desc":"تحويل النقاط إلى مخطط: مساعد الكتابة والقوالب مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"✍","group":"writing","variant":4,"inputLabel":"الموضوع أو النقاط","placeholder":"اكتب موضوعك أو النقاط الأساسية"},{"id":"solo_writing_06","title":"إنشاء عنوان من أول سطر","desc":"إنشاء عنوان من أول سطر: مساعد الكتابة والقوالب مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"✍","group":"writing","variant":5,"inputLabel":"الموضوع أو النقاط","placeholder":"اكتب موضوعك أو النقاط الأساسية"},{"id":"solo_writing_07","title":"قالب توقيع مهني","desc":"قالب توقيع مهني: مساعد الكتابة والقوالب مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"✍","group":"writing","variant":6,"inputLabel":"الموضوع أو النقاط","placeholder":"اكتب موضوعك أو النقاط الأساسية"},{"id":"solo_writing_08","title":"تحويل السطور إلى قائمة تحقق","desc":"تحويل السطور إلى قائمة تحقق: مساعد الكتابة والقوالب مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"✍","group":"writing","variant":7,"inputLabel":"الموضوع أو النقاط","placeholder":"اكتب موضوعك أو النقاط الأساسية"},{"id":"solo_writing_09","title":"قالب أسئلة شائعة","desc":"قالب أسئلة شائعة: مساعد الكتابة والقوالب مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"✍","group":"writing","variant":8,"inputLabel":"الموضوع أو النقاط","placeholder":"اكتب موضوعك أو النقاط الأساسية"},{"id":"solo_writing_10","title":"خطة عمل من مجموعة نقاط","desc":"خطة عمل من مجموعة نقاط: مساعد الكتابة والقوالب مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"✍","group":"writing","variant":9,"inputLabel":"الموضوع أو النقاط","placeholder":"اكتب موضوعك أو النقاط الأساسية"},{"id":"solo_jsonlab_01","title":"تنسيق JSON والتحقق منه","desc":"تنسيق JSON والتحقق منه: مختبر JSON مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"{ }","group":"jsonlab","variant":0,"inputLabel":"بيانات JSON","placeholder":"الصق JSON صالحًا هنا"},{"id":"solo_jsonlab_02","title":"تصغير JSON","desc":"تصغير JSON: مختبر JSON مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"{ }","group":"jsonlab","variant":1,"inputLabel":"بيانات JSON","placeholder":"الصق JSON صالحًا هنا"},{"id":"solo_jsonlab_03","title":"استخراج جميع مفاتيح JSON","desc":"استخراج جميع مفاتيح JSON: مختبر JSON مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"{ }","group":"jsonlab","variant":2,"inputLabel":"بيانات JSON","placeholder":"الصق JSON صالحًا هنا"},{"id":"solo_jsonlab_04","title":"تسطيح كائن JSON","desc":"تسطيح كائن JSON: مختبر JSON مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"{ }","group":"jsonlab","variant":3,"inputLabel":"بيانات JSON","placeholder":"الصق JSON صالحًا هنا"},{"id":"solo_jsonlab_05","title":"ترتيب مفاتيح JSON","desc":"ترتيب مفاتيح JSON: مختبر JSON مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"{ }","group":"jsonlab","variant":4,"inputLabel":"بيانات JSON","placeholder":"الصق JSON صالحًا هنا"},{"id":"solo_jsonlab_06","title":"إزالة التكرار من مصفوفة JSON","desc":"إزالة التكرار من مصفوفة JSON: مختبر JSON مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"{ }","group":"jsonlab","variant":5,"inputLabel":"بيانات JSON","placeholder":"الصق JSON صالحًا هنا"},{"id":"solo_jsonlab_07","title":"تحويل قيم JSON إلى جدول","desc":"تحويل قيم JSON إلى جدول: مختبر JSON مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"{ }","group":"jsonlab","variant":6,"inputLabel":"بيانات JSON","placeholder":"الصق JSON صالحًا هنا"},{"id":"solo_jsonlab_08","title":"مقارنة نسختي JSON","desc":"مقارنة نسختي JSON: مختبر JSON مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"{ }","group":"jsonlab","variant":7,"inputLabel":"بيانات JSON","placeholder":"الصق JSON صالحًا هنا"},{"id":"solo_jsonlab_09","title":"استخراج مسارات JSON","desc":"استخراج مسارات JSON: مختبر JSON مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"{ }","group":"jsonlab","variant":8,"inputLabel":"بيانات JSON","placeholder":"الصق JSON صالحًا هنا"},{"id":"solo_jsonlab_10","title":"تصفية عناصر JSON","desc":"تصفية عناصر JSON: مختبر JSON مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"{ }","group":"jsonlab","variant":9,"inputLabel":"بيانات JSON","placeholder":"الصق JSON صالحًا هنا"},{"id":"solo_csvlab_01","title":"تحويل CSV إلى جدول Markdown","desc":"تحويل CSV إلى جدول Markdown: مختبر CSV مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"▦","group":"csvlab","variant":0,"inputLabel":"بيانات CSV","placeholder":"الصق CSV مع صف العناوين"},{"id":"solo_csvlab_02","title":"تحويل CSV إلى TSV","desc":"تحويل CSV إلى TSV: مختبر CSV مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"▦","group":"csvlab","variant":1,"inputLabel":"بيانات CSV","placeholder":"الصق CSV مع صف العناوين"},{"id":"solo_csvlab_03","title":"إحصاء صفوف وأعمدة CSV","desc":"إحصاء صفوف وأعمدة CSV: مختبر CSV مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"▦","group":"csvlab","variant":2,"inputLabel":"بيانات CSV","placeholder":"الصق CSV مع صف العناوين"},{"id":"solo_csvlab_04","title":"قلب صفوف وأعمدة CSV","desc":"قلب صفوف وأعمدة CSV: مختبر CSV مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"▦","group":"csvlab","variant":3,"inputLabel":"بيانات CSV","placeholder":"الصق CSV مع صف العناوين"},{"id":"solo_csvlab_05","title":"توحيد عدد خلايا الصفوف","desc":"توحيد عدد خلايا الصفوف: مختبر CSV مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"▦","group":"csvlab","variant":4,"inputLabel":"بيانات CSV","placeholder":"الصق CSV مع صف العناوين"},{"id":"solo_csvlab_06","title":"حذف الصفوف الفارغة","desc":"حذف الصفوف الفارغة: مختبر CSV مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"▦","group":"csvlab","variant":5,"inputLabel":"بيانات CSV","placeholder":"الصق CSV مع صف العناوين"},{"id":"solo_csvlab_07","title":"تحويل CSV إلى JSON","desc":"تحويل CSV إلى JSON: مختبر CSV مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"▦","group":"csvlab","variant":6,"inputLabel":"بيانات CSV","placeholder":"الصق CSV مع صف العناوين"},{"id":"solo_csvlab_08","title":"تحويل JSON إلى CSV","desc":"تحويل JSON إلى CSV: مختبر CSV مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"▦","group":"csvlab","variant":7,"inputLabel":"بيانات CSV","placeholder":"الصق CSV مع صف العناوين"},{"id":"solo_csvlab_09","title":"تحليل الأعمدة الرقمية","desc":"تحليل الأعمدة الرقمية: مختبر CSV مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"▦","group":"csvlab","variant":8,"inputLabel":"بيانات CSV","placeholder":"الصق CSV مع صف العناوين"},{"id":"solo_csvlab_10","title":"كشف الصفوف المكررة","desc":"كشف الصفوف المكررة: مختبر CSV مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"▦","group":"csvlab","variant":9,"inputLabel":"بيانات CSV","placeholder":"الصق CSV مع صف العناوين"},{"id":"solo_validation_01","title":"التحقق من البريد الإلكتروني","desc":"التحقق من البريد الإلكتروني: مدقق البيانات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"✓","group":"validation","variant":0,"inputLabel":"القيمة المراد فحصها","placeholder":"أدخل قيمة أو مجموعة قيم"},{"id":"solo_validation_02","title":"التحقق من رابط URL","desc":"التحقق من رابط URL: مدقق البيانات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"✓","group":"validation","variant":1,"inputLabel":"القيمة المراد فحصها","placeholder":"أدخل قيمة أو مجموعة قيم"},{"id":"solo_validation_03","title":"التحقق من رقم هاتف بصيغة عامة","desc":"التحقق من رقم هاتف بصيغة عامة: مدقق البيانات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"✓","group":"validation","variant":2,"inputLabel":"القيمة المراد فحصها","placeholder":"أدخل قيمة أو مجموعة قيم"},{"id":"solo_validation_04","title":"التحقق من التاريخ","desc":"التحقق من التاريخ: مدقق البيانات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"✓","group":"validation","variant":3,"inputLabel":"القيمة المراد فحصها","placeholder":"أدخل قيمة أو مجموعة قيم"},{"id":"solo_validation_05","title":"التحقق من عنوان IPv4","desc":"التحقق من عنوان IPv4: مدقق البيانات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"✓","group":"validation","variant":4,"inputLabel":"القيمة المراد فحصها","placeholder":"أدخل قيمة أو مجموعة قيم"},{"id":"solo_validation_06","title":"التحقق من اسم المستخدم","desc":"التحقق من اسم المستخدم: مدقق البيانات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"✓","group":"validation","variant":5,"inputLabel":"القيمة المراد فحصها","placeholder":"أدخل قيمة أو مجموعة قيم"},{"id":"solo_validation_07","title":"التحقق من Slug","desc":"التحقق من Slug: مدقق البيانات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"✓","group":"validation","variant":6,"inputLabel":"القيمة المراد فحصها","placeholder":"أدخل قيمة أو مجموعة قيم"},{"id":"solo_validation_08","title":"التحقق من لون HEX","desc":"التحقق من لون HEX: مدقق البيانات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"✓","group":"validation","variant":7,"inputLabel":"القيمة المراد فحصها","placeholder":"أدخل قيمة أو مجموعة قيم"},{"id":"solo_validation_09","title":"التحقق من JSON","desc":"التحقق من JSON: مدقق البيانات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"✓","group":"validation","variant":8,"inputLabel":"القيمة المراد فحصها","placeholder":"أدخل قيمة أو مجموعة قيم"},{"id":"solo_validation_10","title":"التحقق من أرقام متعددة","desc":"التحقق من أرقام متعددة: مدقق البيانات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"✓","group":"validation","variant":9,"inputLabel":"القيمة المراد فحصها","placeholder":"أدخل قيمة أو مجموعة قيم"},{"id":"solo_encoding_01","title":"ترميز Base64","desc":"ترميز Base64: مختبر الترميز مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"⇄","group":"encoding","variant":0,"inputLabel":"النص المراد تحويله","placeholder":"أدخل النص هنا"},{"id":"solo_encoding_02","title":"فك ترميز Base64","desc":"فك ترميز Base64: مختبر الترميز مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"⇄","group":"encoding","variant":1,"inputLabel":"النص المراد تحويله","placeholder":"أدخل النص هنا"},{"id":"solo_encoding_03","title":"ترميز URL","desc":"ترميز URL: مختبر الترميز مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"⇄","group":"encoding","variant":2,"inputLabel":"النص المراد تحويله","placeholder":"أدخل النص هنا"},{"id":"solo_encoding_04","title":"فك ترميز URL","desc":"فك ترميز URL: مختبر الترميز مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"⇄","group":"encoding","variant":3,"inputLabel":"النص المراد تحويله","placeholder":"أدخل النص هنا"},{"id":"solo_encoding_05","title":"ترميز HTML Entities","desc":"ترميز HTML Entities: مختبر الترميز مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"⇄","group":"encoding","variant":4,"inputLabel":"النص المراد تحويله","placeholder":"أدخل النص هنا"},{"id":"solo_encoding_06","title":"فك ترميز HTML Entities","desc":"فك ترميز HTML Entities: مختبر الترميز مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"⇄","group":"encoding","variant":5,"inputLabel":"النص المراد تحويله","placeholder":"أدخل النص هنا"},{"id":"solo_encoding_07","title":"تحويل النص إلى Unicode Escapes","desc":"تحويل النص إلى Unicode Escapes: مختبر الترميز مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"⇄","group":"encoding","variant":6,"inputLabel":"النص المراد تحويله","placeholder":"أدخل النص هنا"},{"id":"solo_encoding_08","title":"عرض بايتات UTF-8","desc":"عرض بايتات UTF-8: مختبر الترميز مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"⇄","group":"encoding","variant":7,"inputLabel":"النص المراد تحويله","placeholder":"أدخل النص هنا"},{"id":"solo_encoding_09","title":"تحويل النص إلى Hex","desc":"تحويل النص إلى Hex: مختبر الترميز مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"⇄","group":"encoding","variant":8,"inputLabel":"النص المراد تحويله","placeholder":"أدخل النص هنا"},{"id":"solo_encoding_10","title":"فك Hex إلى نص","desc":"فك Hex إلى نص: مختبر الترميز مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"⇄","group":"encoding","variant":9,"inputLabel":"النص المراد تحويله","placeholder":"أدخل النص هنا"},{"id":"solo_urls_01","title":"تحليل مكونات الرابط","desc":"تحليل مكونات الرابط: ورشة الروابط مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🔗","group":"urls","variant":0,"inputLabel":"الرابط أو النص","placeholder":"أدخل رابطًا أو نصًا يحتوي على روابط"},{"id":"solo_urls_02","title":"استخراج معاملات Query","desc":"استخراج معاملات Query: ورشة الروابط مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🔗","group":"urls","variant":1,"inputLabel":"الرابط أو النص","placeholder":"أدخل رابطًا أو نصًا يحتوي على روابط"},{"id":"solo_urls_03","title":"تنظيف معاملات التتبع","desc":"تنظيف معاملات التتبع: ورشة الروابط مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🔗","group":"urls","variant":2,"inputLabel":"الرابط أو النص","placeholder":"أدخل رابطًا أو نصًا يحتوي على روابط"},{"id":"solo_urls_04","title":"إنشاء رابط UTM","desc":"إنشاء رابط UTM: ورشة الروابط مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🔗","group":"urls","variant":3,"inputLabel":"الرابط أو النص","placeholder":"أدخل رابطًا أو نصًا يحتوي على روابط"},{"id":"solo_urls_05","title":"استخراج الروابط من النص","desc":"استخراج الروابط من النص: ورشة الروابط مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🔗","group":"urls","variant":4,"inputLabel":"الرابط أو النص","placeholder":"أدخل رابطًا أو نصًا يحتوي على روابط"},{"id":"solo_urls_06","title":"توحيد شكل الروابط","desc":"توحيد شكل الروابط: ورشة الروابط مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🔗","group":"urls","variant":5,"inputLabel":"الرابط أو النص","placeholder":"أدخل رابطًا أو نصًا يحتوي على روابط"},{"id":"solo_urls_07","title":"فحص بروتوكول الرابط","desc":"فحص بروتوكول الرابط: ورشة الروابط مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🔗","group":"urls","variant":6,"inputLabel":"الرابط أو النص","placeholder":"أدخل رابطًا أو نصًا يحتوي على روابط"},{"id":"solo_urls_08","title":"إنشاء ملف robots.txt","desc":"إنشاء ملف robots.txt: ورشة الروابط مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🔗","group":"urls","variant":7,"inputLabel":"الرابط أو النص","placeholder":"أدخل رابطًا أو نصًا يحتوي على روابط"},{"id":"solo_urls_09","title":"إنشاء Sitemap XML","desc":"إنشاء Sitemap XML: ورشة الروابط مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🔗","group":"urls","variant":8,"inputLabel":"الرابط أو النص","placeholder":"أدخل رابطًا أو نصًا يحتوي على روابط"},{"id":"solo_urls_10","title":"تحويل الرابط إلى Slug","desc":"تحويل الرابط إلى Slug: ورشة الروابط مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🔗","group":"urls","variant":9,"inputLabel":"الرابط أو النص","placeholder":"أدخل رابطًا أو نصًا يحتوي على روابط"},{"id":"solo_htmltools_01","title":"تهريب رموز HTML","desc":"تهريب رموز HTML: ورشة HTML مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"</>","group":"htmltools","variant":0,"inputLabel":"كود HTML أو نص","placeholder":"الصق كود HTML أو النص هنا"},{"id":"solo_htmltools_02","title":"فك HTML Entities","desc":"فك HTML Entities: ورشة HTML مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"</>","group":"htmltools","variant":1,"inputLabel":"كود HTML أو نص","placeholder":"الصق كود HTML أو النص هنا"},{"id":"solo_htmltools_03","title":"حذف وسوم HTML مع إبقاء النص","desc":"حذف وسوم HTML مع إبقاء النص: ورشة HTML مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"</>","group":"htmltools","variant":2,"inputLabel":"كود HTML أو نص","placeholder":"الصق كود HTML أو النص هنا"},{"id":"solo_htmltools_04","title":"إحصاء وسوم HTML","desc":"إحصاء وسوم HTML: ورشة HTML مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"</>","group":"htmltools","variant":3,"inputLabel":"كود HTML أو نص","placeholder":"الصق كود HTML أو النص هنا"},{"id":"solo_htmltools_05","title":"استخراج عناوين الصفحة","desc":"استخراج عناوين الصفحة: ورشة HTML مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"</>","group":"htmltools","variant":4,"inputLabel":"كود HTML أو نص","placeholder":"الصق كود HTML أو النص هنا"},{"id":"solo_htmltools_06","title":"استخراج روابط HTML","desc":"استخراج روابط HTML: ورشة HTML مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"</>","group":"htmltools","variant":5,"inputLabel":"كود HTML أو نص","placeholder":"الصق كود HTML أو النص هنا"},{"id":"solo_htmltools_07","title":"استخراج الصور من HTML","desc":"استخراج الصور من HTML: ورشة HTML مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"</>","group":"htmltools","variant":6,"inputLabel":"كود HTML أو نص","placeholder":"الصق كود HTML أو النص هنا"},{"id":"solo_htmltools_08","title":"إنشاء قائمة روابط HTML","desc":"إنشاء قائمة روابط HTML: ورشة HTML مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"</>","group":"htmltools","variant":7,"inputLabel":"كود HTML أو نص","placeholder":"الصق كود HTML أو النص هنا"},{"id":"solo_htmltools_09","title":"تحويل السطور إلى فقرات HTML","desc":"تحويل السطور إلى فقرات HTML: ورشة HTML مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"</>","group":"htmltools","variant":8,"inputLabel":"كود HTML أو نص","placeholder":"الصق كود HTML أو النص هنا"},{"id":"solo_htmltools_10","title":"توليد هيكل صفحة HTML","desc":"توليد هيكل صفحة HTML: ورشة HTML مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"</>","group":"htmltools","variant":9,"inputLabel":"كود HTML أو نص","placeholder":"الصق كود HTML أو النص هنا"},{"id":"solo_csslab_01","title":"مولد CSS Flexbox","desc":"مولد CSS Flexbox: مختبر CSS مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"🎛","group":"csslab","variant":0,"inputLabel":"كود CSS أو اسم المكوّن","placeholder":"أدخل قيمًا أو كود CSS"},{"id":"solo_csslab_02","title":"مولد CSS Grid","desc":"مولد CSS Grid: مختبر CSS مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"🎛","group":"csslab","variant":1,"inputLabel":"كود CSS أو اسم المكوّن","placeholder":"أدخل قيمًا أو كود CSS"},{"id":"solo_csslab_03","title":"مولد Media Query","desc":"مولد Media Query: مختبر CSS مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"🎛","group":"csslab","variant":2,"inputLabel":"كود CSS أو اسم المكوّن","placeholder":"أدخل قيمًا أو كود CSS"},{"id":"solo_csslab_04","title":"مولد متغيرات CSS","desc":"مولد متغيرات CSS: مختبر CSS مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"🎛","group":"csslab","variant":3,"inputLabel":"كود CSS أو اسم المكوّن","placeholder":"أدخل قيمًا أو كود CSS"},{"id":"solo_csslab_05","title":"مولد تدرج لوني CSS","desc":"مولد تدرج لوني CSS: مختبر CSS مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"🎛","group":"csslab","variant":4,"inputLabel":"كود CSS أو اسم المكوّن","placeholder":"أدخل قيمًا أو كود CSS"},{"id":"solo_csslab_06","title":"مولد Box Shadow","desc":"مولد Box Shadow: مختبر CSS مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"🎛","group":"csslab","variant":5,"inputLabel":"كود CSS أو اسم المكوّن","placeholder":"أدخل قيمًا أو كود CSS"},{"id":"solo_csslab_07","title":"مولد Clamp للخطوط","desc":"مولد Clamp للخطوط: مختبر CSS مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"🎛","group":"csslab","variant":6,"inputLabel":"كود CSS أو اسم المكوّن","placeholder":"أدخل قيمًا أو كود CSS"},{"id":"solo_csslab_08","title":"مولد تصميم زر","desc":"مولد تصميم زر: مختبر CSS مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"🎛","group":"csslab","variant":7,"inputLabel":"كود CSS أو اسم المكوّن","placeholder":"أدخل قيمًا أو كود CSS"},{"id":"solo_csslab_09","title":"مولد Reset CSS","desc":"مولد Reset CSS: مختبر CSS مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"🎛","group":"csslab","variant":8,"inputLabel":"كود CSS أو اسم المكوّن","placeholder":"أدخل قيمًا أو كود CSS"},{"id":"solo_csslab_10","title":"مولد بطاقة CSS","desc":"مولد بطاقة CSS: مختبر CSS مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"🎛","group":"csslab","variant":9,"inputLabel":"كود CSS أو اسم المكوّن","placeholder":"أدخل قيمًا أو كود CSS"},{"id":"solo_jslab_01","title":"قالب دالة JavaScript","desc":"قالب دالة JavaScript: ورشة JavaScript مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"JS","group":"jslab","variant":0,"inputLabel":"كود JavaScript أو بيانات","placeholder":"الصق بيانات أو اسم متغير"},{"id":"solo_jslab_02","title":"قالب Async Function","desc":"قالب Async Function: ورشة JavaScript مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"JS","group":"jslab","variant":1,"inputLabel":"كود JavaScript أو بيانات","placeholder":"الصق بيانات أو اسم متغير"},{"id":"solo_jslab_03","title":"قالب Event Listener","desc":"قالب Event Listener: ورشة JavaScript مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"JS","group":"jslab","variant":2,"inputLabel":"كود JavaScript أو بيانات","placeholder":"الصق بيانات أو اسم متغير"},{"id":"solo_jslab_04","title":"قالب Fetch آمن","desc":"قالب Fetch آمن: ورشة JavaScript مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"JS","group":"jslab","variant":3,"inputLabel":"كود JavaScript أو بيانات","placeholder":"الصق بيانات أو اسم متغير"},{"id":"solo_jslab_05","title":"قالب معالجة أخطاء","desc":"قالب معالجة أخطاء: ورشة JavaScript مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"JS","group":"jslab","variant":4,"inputLabel":"كود JavaScript أو بيانات","placeholder":"الصق بيانات أو اسم متغير"},{"id":"solo_jslab_06","title":"قالب Debounce","desc":"قالب Debounce: ورشة JavaScript مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"JS","group":"jslab","variant":5,"inputLabel":"كود JavaScript أو بيانات","placeholder":"الصق بيانات أو اسم متغير"},{"id":"solo_jslab_07","title":"قالب Throttle","desc":"قالب Throttle: ورشة JavaScript مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"JS","group":"jslab","variant":6,"inputLabel":"كود JavaScript أو بيانات","placeholder":"الصق بيانات أو اسم متغير"},{"id":"solo_jslab_08","title":"قالب LocalStorage","desc":"قالب LocalStorage: ورشة JavaScript مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"JS","group":"jslab","variant":7,"inputLabel":"كود JavaScript أو بيانات","placeholder":"الصق بيانات أو اسم متغير"},{"id":"solo_jslab_09","title":"قالب تصدير JSON","desc":"قالب تصدير JSON: ورشة JavaScript مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"JS","group":"jslab","variant":8,"inputLabel":"كود JavaScript أو بيانات","placeholder":"الصق بيانات أو اسم متغير"},{"id":"solo_jslab_10","title":"قالب تحقق من المدخلات","desc":"قالب تحقق من المدخلات: ورشة JavaScript مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"JS","group":"jslab","variant":9,"inputLabel":"كود JavaScript أو بيانات","placeholder":"الصق بيانات أو اسم متغير"},{"id":"solo_regexlab_01","title":"استخراج البريد بالتعبير المنتظم","desc":"استخراج البريد بالتعبير المنتظم: مختبر التعبيرات المنتظمة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":".*","group":"regexlab","variant":0,"inputLabel":"النص المراد اختباره","placeholder":"اكتب النص هنا"},{"id":"solo_regexlab_02","title":"استخراج الروابط بالتعبير المنتظم","desc":"استخراج الروابط بالتعبير المنتظم: مختبر التعبيرات المنتظمة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":".*","group":"regexlab","variant":1,"inputLabel":"النص المراد اختباره","placeholder":"اكتب النص هنا"},{"id":"solo_regexlab_03","title":"استخراج الأرقام بالتعبير المنتظم","desc":"استخراج الأرقام بالتعبير المنتظم: مختبر التعبيرات المنتظمة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":".*","group":"regexlab","variant":2,"inputLabel":"النص المراد اختباره","placeholder":"اكتب النص هنا"},{"id":"solo_regexlab_04","title":"استخراج التواريخ بالتعبير المنتظم","desc":"استخراج التواريخ بالتعبير المنتظم: مختبر التعبيرات المنتظمة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":".*","group":"regexlab","variant":3,"inputLabel":"النص المراد اختباره","placeholder":"اكتب النص هنا"},{"id":"solo_regexlab_05","title":"استخراج الهاشتاجات","desc":"استخراج الهاشتاجات: مختبر التعبيرات المنتظمة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":".*","group":"regexlab","variant":4,"inputLabel":"النص المراد اختباره","placeholder":"اكتب النص هنا"},{"id":"solo_regexlab_06","title":"استخراج الإشارات @","desc":"استخراج الإشارات @: مختبر التعبيرات المنتظمة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":".*","group":"regexlab","variant":5,"inputLabel":"النص المراد اختباره","placeholder":"اكتب النص هنا"},{"id":"solo_regexlab_07","title":"استخراج الكلمات العربية","desc":"استخراج الكلمات العربية: مختبر التعبيرات المنتظمة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":".*","group":"regexlab","variant":6,"inputLabel":"النص المراد اختباره","placeholder":"اكتب النص هنا"},{"id":"solo_regexlab_08","title":"كشف المسافات المتكررة","desc":"كشف المسافات المتكررة: مختبر التعبيرات المنتظمة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":".*","group":"regexlab","variant":7,"inputLabel":"النص المراد اختباره","placeholder":"اكتب النص هنا"},{"id":"solo_regexlab_09","title":"مطابقة كلمات محددة","desc":"مطابقة كلمات محددة: مختبر التعبيرات المنتظمة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":".*","group":"regexlab","variant":8,"inputLabel":"النص المراد اختباره","placeholder":"اكتب النص هنا"},{"id":"solo_regexlab_10","title":"تقسيم النص بالتعبير المنتظم","desc":"تقسيم النص بالتعبير المنتظم: مختبر التعبيرات المنتظمة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":".*","group":"regexlab","variant":9,"inputLabel":"النص المراد اختباره","placeholder":"اكتب النص هنا"},{"id":"solo_security_01","title":"مولد رمز عشوائي آمن","desc":"مولد رمز عشوائي آمن: أدوات الأمان المحلية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🔐","group":"security","variant":0,"inputLabel":"النص أو الإعداد","placeholder":"أدخل النص أو اتركه فارغًا للمولد"},{"id":"solo_security_02","title":"مولد سلسلة Hex آمنة","desc":"مولد سلسلة Hex آمنة: أدوات الأمان المحلية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🔐","group":"security","variant":1,"inputLabel":"النص أو الإعداد","placeholder":"أدخل النص أو اتركه فارغًا للمولد"},{"id":"solo_security_03","title":"مولد Token آمن","desc":"مولد Token آمن: أدوات الأمان المحلية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🔐","group":"security","variant":2,"inputLabel":"النص أو الإعداد","placeholder":"أدخل النص أو اتركه فارغًا للمولد"},{"id":"solo_security_04","title":"تقدير قوة كلمة المرور","desc":"تقدير قوة كلمة المرور: أدوات الأمان المحلية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🔐","group":"security","variant":3,"inputLabel":"النص أو الإعداد","placeholder":"أدخل النص أو اتركه فارغًا للمولد"},{"id":"solo_security_05","title":"إخفاء البريد في النص","desc":"إخفاء البريد في النص: أدوات الأمان المحلية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🔐","group":"security","variant":4,"inputLabel":"النص أو الإعداد","placeholder":"أدخل النص أو اتركه فارغًا للمولد"},{"id":"solo_security_06","title":"إخفاء أرقام الهاتف في النص","desc":"إخفاء أرقام الهاتف في النص: أدوات الأمان المحلية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🔐","group":"security","variant":5,"inputLabel":"النص أو الإعداد","placeholder":"أدخل النص أو اتركه فارغًا للمولد"},{"id":"solo_security_07","title":"تنظيف اسم ملف","desc":"تنظيف اسم ملف: أدوات الأمان المحلية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🔐","group":"security","variant":6,"inputLabel":"النص أو الإعداد","placeholder":"أدخل النص أو اتركه فارغًا للمولد"},{"id":"solo_security_08","title":"توليد UUID متعدد","desc":"توليد UUID متعدد: أدوات الأمان المحلية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🔐","group":"security","variant":7,"inputLabel":"النص أو الإعداد","placeholder":"أدخل النص أو اتركه فارغًا للمولد"},{"id":"solo_security_09","title":"توليد CSP مبدئي","desc":"توليد CSP مبدئي: أدوات الأمان المحلية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🔐","group":"security","variant":8,"inputLabel":"النص أو الإعداد","placeholder":"أدخل النص أو اتركه فارغًا للمولد"},{"id":"solo_security_10","title":"توليد سياسة Referrer","desc":"توليد سياسة Referrer: أدوات الأمان المحلية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🔐","group":"security","variant":9,"inputLabel":"النص أو الإعداد","placeholder":"أدخل النص أو اتركه فارغًا للمولد"},{"id":"solo_numbers_01","title":"مجموع الأرقام","desc":"مجموع الأرقام: معمل الأرقام مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"∑","group":"numbers","variant":0,"inputLabel":"أرقام مفصولة بفواصل","placeholder":"مثال: 12, 18, 24, 30"},{"id":"solo_numbers_02","title":"متوسط الأرقام","desc":"متوسط الأرقام: معمل الأرقام مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"∑","group":"numbers","variant":1,"inputLabel":"أرقام مفصولة بفواصل","placeholder":"مثال: 12, 18, 24, 30"},{"id":"solo_numbers_03","title":"وسيط الأرقام","desc":"وسيط الأرقام: معمل الأرقام مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"∑","group":"numbers","variant":2,"inputLabel":"أرقام مفصولة بفواصل","placeholder":"مثال: 12, 18, 24, 30"},{"id":"solo_numbers_04","title":"أصغر وأكبر قيمة","desc":"أصغر وأكبر قيمة: معمل الأرقام مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"∑","group":"numbers","variant":3,"inputLabel":"أرقام مفصولة بفواصل","placeholder":"مثال: 12, 18, 24, 30"},{"id":"solo_numbers_05","title":"الأعداد الزوجية والفردية","desc":"الأعداد الزوجية والفردية: معمل الأرقام مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"∑","group":"numbers","variant":4,"inputLabel":"أرقام مفصولة بفواصل","placeholder":"مثال: 12, 18, 24, 30"},{"id":"solo_numbers_06","title":"الأعداد الأولية ضمن المدخلات","desc":"الأعداد الأولية ضمن المدخلات: معمل الأرقام مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"∑","group":"numbers","variant":5,"inputLabel":"أرقام مفصولة بفواصل","placeholder":"مثال: 12, 18, 24, 30"},{"id":"solo_numbers_07","title":"العوامل المشتركة","desc":"العوامل المشتركة: معمل الأرقام مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"∑","group":"numbers","variant":6,"inputLabel":"أرقام مفصولة بفواصل","placeholder":"مثال: 12, 18, 24, 30"},{"id":"solo_numbers_08","title":"القاسم المشترك الأكبر","desc":"القاسم المشترك الأكبر: معمل الأرقام مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"∑","group":"numbers","variant":7,"inputLabel":"أرقام مفصولة بفواصل","placeholder":"مثال: 12, 18, 24, 30"},{"id":"solo_numbers_09","title":"المضاعف المشترك الأصغر","desc":"المضاعف المشترك الأصغر: معمل الأرقام مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"∑","group":"numbers","variant":8,"inputLabel":"أرقام مفصولة بفواصل","placeholder":"مثال: 12, 18, 24, 30"},{"id":"solo_numbers_10","title":"ترتيب الأرقام تصاعديًا","desc":"ترتيب الأرقام تصاعديًا: معمل الأرقام مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"∑","group":"numbers","variant":9,"inputLabel":"أرقام مفصولة بفواصل","placeholder":"مثال: 12, 18, 24, 30"},{"id":"solo_percent_01","title":"حساب نسبة رقم من إجمالي","desc":"حساب نسبة رقم من إجمالي: حاسبة النسب مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"%","group":"percent","variant":0,"inputLabel":"قيم رقمية مفصولة بفواصل","placeholder":"أدخل رقمين أو أكثر حسب العملية"},{"id":"solo_percent_02","title":"حساب قيمة النسبة المئوية","desc":"حساب قيمة النسبة المئوية: حاسبة النسب مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"%","group":"percent","variant":1,"inputLabel":"قيم رقمية مفصولة بفواصل","placeholder":"أدخل رقمين أو أكثر حسب العملية"},{"id":"solo_percent_03","title":"حساب نسبة التغير","desc":"حساب نسبة التغير: حاسبة النسب مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"%","group":"percent","variant":2,"inputLabel":"قيم رقمية مفصولة بفواصل","placeholder":"أدخل رقمين أو أكثر حسب العملية"},{"id":"solo_percent_04","title":"حساب الخصم والسعر النهائي","desc":"حساب الخصم والسعر النهائي: حاسبة النسب مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"%","group":"percent","variant":3,"inputLabel":"قيم رقمية مفصولة بفواصل","placeholder":"أدخل رقمين أو أكثر حسب العملية"},{"id":"solo_percent_05","title":"حساب الزيادة بعد النسبة","desc":"حساب الزيادة بعد النسبة: حاسبة النسب مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"%","group":"percent","variant":4,"inputLabel":"قيم رقمية مفصولة بفواصل","placeholder":"أدخل رقمين أو أكثر حسب العملية"},{"id":"solo_percent_06","title":"حساب ضريبة مضافة","desc":"حساب ضريبة مضافة: حاسبة النسب مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"%","group":"percent","variant":5,"inputLabel":"قيم رقمية مفصولة بفواصل","placeholder":"أدخل رقمين أو أكثر حسب العملية"},{"id":"solo_percent_07","title":"تقسيم مبلغ بالتساوي","desc":"تقسيم مبلغ بالتساوي: حاسبة النسب مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"%","group":"percent","variant":6,"inputLabel":"قيم رقمية مفصولة بفواصل","placeholder":"أدخل رقمين أو أكثر حسب العملية"},{"id":"solo_percent_08","title":"حساب التناسب الطردي","desc":"حساب التناسب الطردي: حاسبة النسب مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"%","group":"percent","variant":7,"inputLabel":"قيم رقمية مفصولة بفواصل","placeholder":"أدخل رقمين أو أكثر حسب العملية"},{"id":"solo_percent_09","title":"مقارنة نسبتين","desc":"مقارنة نسبتين: حاسبة النسب مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"%","group":"percent","variant":8,"inputLabel":"قيم رقمية مفصولة بفواصل","placeholder":"أدخل رقمين أو أكثر حسب العملية"},{"id":"solo_percent_10","title":"حساب الهامش والربح","desc":"حساب الهامش والربح: حاسبة النسب مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"%","group":"percent","variant":9,"inputLabel":"قيم رقمية مفصولة بفواصل","placeholder":"أدخل رقمين أو أكثر حسب العملية"},{"id":"solo_statistics_01","title":"ملخص إحصائي شامل","desc":"ملخص إحصائي شامل: مختبر الإحصاء مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"📊","group":"statistics","variant":0,"inputLabel":"مجموعة أرقام","placeholder":"أدخل الأرقام مفصولة بفواصل أو سطور"},{"id":"solo_statistics_02","title":"الانحراف المعياري","desc":"الانحراف المعياري: مختبر الإحصاء مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"📊","group":"statistics","variant":1,"inputLabel":"مجموعة أرقام","placeholder":"أدخل الأرقام مفصولة بفواصل أو سطور"},{"id":"solo_statistics_03","title":"المدى والربيعات","desc":"المدى والربيعات: مختبر الإحصاء مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"📊","group":"statistics","variant":2,"inputLabel":"مجموعة أرقام","placeholder":"أدخل الأرقام مفصولة بفواصل أو سطور"},{"id":"solo_statistics_04","title":"التكرار والتوزيع","desc":"التكرار والتوزيع: مختبر الإحصاء مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"📊","group":"statistics","variant":3,"inputLabel":"مجموعة أرقام","placeholder":"أدخل الأرقام مفصولة بفواصل أو سطور"},{"id":"solo_statistics_05","title":"التكرار النسبي","desc":"التكرار النسبي: مختبر الإحصاء مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"📊","group":"statistics","variant":4,"inputLabel":"مجموعة أرقام","placeholder":"أدخل الأرقام مفصولة بفواصل أو سطور"},{"id":"solo_statistics_06","title":"التجميع التراكمي","desc":"التجميع التراكمي: مختبر الإحصاء مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"📊","group":"statistics","variant":5,"inputLabel":"مجموعة أرقام","placeholder":"أدخل الأرقام مفصولة بفواصل أو سطور"},{"id":"solo_statistics_07","title":"المتوسط المتحرك","desc":"المتوسط المتحرك: مختبر الإحصاء مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"📊","group":"statistics","variant":6,"inputLabel":"مجموعة أرقام","placeholder":"أدخل الأرقام مفصولة بفواصل أو سطور"},{"id":"solo_statistics_08","title":"ترتيب القيم والنسب المئوية","desc":"ترتيب القيم والنسب المئوية: مختبر الإحصاء مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"📊","group":"statistics","variant":7,"inputLabel":"مجموعة أرقام","placeholder":"أدخل الأرقام مفصولة بفواصل أو سطور"},{"id":"solo_statistics_09","title":"تطبيع القيم بين صفر وواحد","desc":"تطبيع القيم بين صفر وواحد: مختبر الإحصاء مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"📊","group":"statistics","variant":8,"inputLabel":"مجموعة أرقام","placeholder":"أدخل الأرقام مفصولة بفواصل أو سطور"},{"id":"solo_statistics_10","title":"مخطط أعمدة نصي","desc":"مخطط أعمدة نصي: مختبر الإحصاء مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"📊","group":"statistics","variant":9,"inputLabel":"مجموعة أرقام","placeholder":"أدخل الأرقام مفصولة بفواصل أو سطور"},{"id":"solo_geometry_01","title":"مساحة ومحيط المستطيل","desc":"مساحة ومحيط المستطيل: حاسبة الهندسة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📐","group":"geometry","variant":0,"inputLabel":"أبعاد رقمية","placeholder":"أدخل الأبعاد مفصولة بفواصل"},{"id":"solo_geometry_02","title":"مساحة ومحيط الدائرة","desc":"مساحة ومحيط الدائرة: حاسبة الهندسة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📐","group":"geometry","variant":1,"inputLabel":"أبعاد رقمية","placeholder":"أدخل الأبعاد مفصولة بفواصل"},{"id":"solo_geometry_03","title":"مساحة المثلث","desc":"مساحة المثلث: حاسبة الهندسة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📐","group":"geometry","variant":2,"inputLabel":"أبعاد رقمية","placeholder":"أدخل الأبعاد مفصولة بفواصل"},{"id":"solo_geometry_04","title":"نظرية فيثاغورس","desc":"نظرية فيثاغورس: حاسبة الهندسة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📐","group":"geometry","variant":3,"inputLabel":"أبعاد رقمية","placeholder":"أدخل الأبعاد مفصولة بفواصل"},{"id":"solo_geometry_05","title":"حجم ومساحة الأسطوانة","desc":"حجم ومساحة الأسطوانة: حاسبة الهندسة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📐","group":"geometry","variant":4,"inputLabel":"أبعاد رقمية","placeholder":"أدخل الأبعاد مفصولة بفواصل"},{"id":"solo_geometry_06","title":"حجم ومساحة الكرة","desc":"حجم ومساحة الكرة: حاسبة الهندسة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📐","group":"geometry","variant":5,"inputLabel":"أبعاد رقمية","placeholder":"أدخل الأبعاد مفصولة بفواصل"},{"id":"solo_geometry_07","title":"المسافة بين نقطتين","desc":"المسافة بين نقطتين: حاسبة الهندسة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📐","group":"geometry","variant":6,"inputLabel":"أبعاد رقمية","placeholder":"أدخل الأبعاد مفصولة بفواصل"},{"id":"solo_geometry_08","title":"تحويل درجات وراديان","desc":"تحويل درجات وراديان: حاسبة الهندسة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📐","group":"geometry","variant":7,"inputLabel":"أبعاد رقمية","placeholder":"أدخل الأبعاد مفصولة بفواصل"},{"id":"solo_geometry_09","title":"حساب الزوايا المثلثية","desc":"حساب الزوايا المثلثية: حاسبة الهندسة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📐","group":"geometry","variant":8,"inputLabel":"أبعاد رقمية","placeholder":"أدخل الأبعاد مفصولة بفواصل"},{"id":"solo_geometry_10","title":"مساحة شبه المنحرف","desc":"مساحة شبه المنحرف: حاسبة الهندسة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📐","group":"geometry","variant":9,"inputLabel":"أبعاد رقمية","placeholder":"أدخل الأبعاد مفصولة بفواصل"},{"id":"solo_dates_01","title":"إضافة أيام إلى تاريخ","desc":"إضافة أيام إلى تاريخ: مختبر التواريخ مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📅","group":"dates","variant":0,"inputLabel":"تاريخ بصيغة YYYY-MM-DD","placeholder":"أدخل تاريخًا صحيحًا"},{"id":"solo_dates_02","title":"طرح أيام من تاريخ","desc":"طرح أيام من تاريخ: مختبر التواريخ مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📅","group":"dates","variant":1,"inputLabel":"تاريخ بصيغة YYYY-MM-DD","placeholder":"أدخل تاريخًا صحيحًا"},{"id":"solo_dates_03","title":"الفرق بين تاريخين","desc":"الفرق بين تاريخين: مختبر التواريخ مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📅","group":"dates","variant":2,"inputLabel":"تاريخ بصيغة YYYY-MM-DD","placeholder":"أدخل تاريخًا صحيحًا"},{"id":"solo_dates_04","title":"اسم يوم الأسبوع","desc":"اسم يوم الأسبوع: مختبر التواريخ مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📅","group":"dates","variant":3,"inputLabel":"تاريخ بصيغة YYYY-MM-DD","placeholder":"أدخل تاريخًا صحيحًا"},{"id":"solo_dates_05","title":"عدد أيام الشهر","desc":"عدد أيام الشهر: مختبر التواريخ مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📅","group":"dates","variant":4,"inputLabel":"تاريخ بصيغة YYYY-MM-DD","placeholder":"أدخل تاريخًا صحيحًا"},{"id":"solo_dates_06","title":"فحص السنة الكبيسة","desc":"فحص السنة الكبيسة: مختبر التواريخ مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📅","group":"dates","variant":5,"inputLabel":"تاريخ بصيغة YYYY-MM-DD","placeholder":"أدخل تاريخًا صحيحًا"},{"id":"solo_dates_07","title":"إنشاء قائمة تواريخ","desc":"إنشاء قائمة تواريخ: مختبر التواريخ مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📅","group":"dates","variant":6,"inputLabel":"تاريخ بصيغة YYYY-MM-DD","placeholder":"أدخل تاريخًا صحيحًا"},{"id":"solo_dates_08","title":"تحويل التاريخ إلى ISO","desc":"تحويل التاريخ إلى ISO: مختبر التواريخ مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📅","group":"dates","variant":7,"inputLabel":"تاريخ بصيغة YYYY-MM-DD","placeholder":"أدخل تاريخًا صحيحًا"},{"id":"solo_dates_09","title":"رقم الأسبوع في السنة","desc":"رقم الأسبوع في السنة: مختبر التواريخ مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📅","group":"dates","variant":8,"inputLabel":"تاريخ بصيغة YYYY-MM-DD","placeholder":"أدخل تاريخًا صحيحًا"},{"id":"solo_dates_10","title":"حساب العمر التقريبي من تاريخ الميلاد","desc":"حساب العمر التقريبي من تاريخ الميلاد: مختبر التواريخ مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📅","group":"dates","variant":9,"inputLabel":"تاريخ بصيغة YYYY-MM-DD","placeholder":"أدخل تاريخًا صحيحًا"},{"id":"solo_time_01","title":"تحويل الثواني إلى مدة","desc":"تحويل الثواني إلى مدة: مختبر الوقت مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"⏱","group":"time","variant":0,"inputLabel":"وقت أو مدة","placeholder":"مثال مدة: 01:35:20 أو عدد دقائق"},{"id":"solo_time_02","title":"تحويل الدقائق إلى ساعات","desc":"تحويل الدقائق إلى ساعات: مختبر الوقت مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"⏱","group":"time","variant":1,"inputLabel":"وقت أو مدة","placeholder":"مثال مدة: 01:35:20 أو عدد دقائق"},{"id":"solo_time_03","title":"جمع مدد زمنية","desc":"جمع مدد زمنية: مختبر الوقت مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"⏱","group":"time","variant":2,"inputLabel":"وقت أو مدة","placeholder":"مثال مدة: 01:35:20 أو عدد دقائق"},{"id":"solo_time_04","title":"طرح مدد زمنية","desc":"طرح مدد زمنية: مختبر الوقت مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"⏱","group":"time","variant":3,"inputLabel":"وقت أو مدة","placeholder":"مثال مدة: 01:35:20 أو عدد دقائق"},{"id":"solo_time_05","title":"إضافة دقائق إلى ساعة","desc":"إضافة دقائق إلى ساعة: مختبر الوقت مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"⏱","group":"time","variant":4,"inputLabel":"وقت أو مدة","placeholder":"مثال مدة: 01:35:20 أو عدد دقائق"},{"id":"solo_time_06","title":"تحويل 12 ساعة إلى 24 ساعة","desc":"تحويل 12 ساعة إلى 24 ساعة: مختبر الوقت مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"⏱","group":"time","variant":5,"inputLabel":"وقت أو مدة","placeholder":"مثال مدة: 01:35:20 أو عدد دقائق"},{"id":"solo_time_07","title":"تحويل 24 ساعة إلى 12 ساعة","desc":"تحويل 24 ساعة إلى 12 ساعة: مختبر الوقت مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"⏱","group":"time","variant":6,"inputLabel":"وقت أو مدة","placeholder":"مثال مدة: 01:35:20 أو عدد دقائق"},{"id":"solo_time_08","title":"حساب وقت النهاية","desc":"حساب وقت النهاية: مختبر الوقت مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"⏱","group":"time","variant":7,"inputLabel":"وقت أو مدة","placeholder":"مثال مدة: 01:35:20 أو عدد دقائق"},{"id":"solo_time_09","title":"تحويل مللي ثانية إلى ثانية","desc":"تحويل مللي ثانية إلى ثانية: مختبر الوقت مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"⏱","group":"time","variant":8,"inputLabel":"وقت أو مدة","placeholder":"مثال مدة: 01:35:20 أو عدد دقائق"},{"id":"solo_time_10","title":"إنشاء جدول فترات زمنية","desc":"إنشاء جدول فترات زمنية: مختبر الوقت مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"⏱","group":"time","variant":9,"inputLabel":"وقت أو مدة","placeholder":"مثال مدة: 01:35:20 أو عدد دقائق"},{"id":"solo_units_01","title":"تحويل أطوال مترية","desc":"تحويل أطوال مترية: محول الوحدات المتقدم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📏","group":"units","variant":0,"inputLabel":"قيمة رقمية","placeholder":"أدخل قيمة رقمية في الوحدة الأساسية"},{"id":"solo_units_02","title":"تحويل أوزان","desc":"تحويل أوزان: محول الوحدات المتقدم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📏","group":"units","variant":1,"inputLabel":"قيمة رقمية","placeholder":"أدخل قيمة رقمية في الوحدة الأساسية"},{"id":"solo_units_03","title":"تحويل أحجام وسوائل","desc":"تحويل أحجام وسوائل: محول الوحدات المتقدم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📏","group":"units","variant":2,"inputLabel":"قيمة رقمية","placeholder":"أدخل قيمة رقمية في الوحدة الأساسية"},{"id":"solo_units_04","title":"تحويل مساحات","desc":"تحويل مساحات: محول الوحدات المتقدم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📏","group":"units","variant":3,"inputLabel":"قيمة رقمية","placeholder":"أدخل قيمة رقمية في الوحدة الأساسية"},{"id":"solo_units_05","title":"تحويل سرعات","desc":"تحويل سرعات: محول الوحدات المتقدم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📏","group":"units","variant":4,"inputLabel":"قيمة رقمية","placeholder":"أدخل قيمة رقمية في الوحدة الأساسية"},{"id":"solo_units_06","title":"تحويل درجات حرارة","desc":"تحويل درجات حرارة: محول الوحدات المتقدم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📏","group":"units","variant":5,"inputLabel":"قيمة رقمية","placeholder":"أدخل قيمة رقمية في الوحدة الأساسية"},{"id":"solo_units_07","title":"تحويل ضغوط","desc":"تحويل ضغوط: محول الوحدات المتقدم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📏","group":"units","variant":6,"inputLabel":"قيمة رقمية","placeholder":"أدخل قيمة رقمية في الوحدة الأساسية"},{"id":"solo_units_08","title":"تحويل أحجام بيانات","desc":"تحويل أحجام بيانات: محول الوحدات المتقدم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📏","group":"units","variant":7,"inputLabel":"قيمة رقمية","placeholder":"أدخل قيمة رقمية في الوحدة الأساسية"},{"id":"solo_units_09","title":"تحويل طاقة","desc":"تحويل طاقة: محول الوحدات المتقدم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📏","group":"units","variant":8,"inputLabel":"قيمة رقمية","placeholder":"أدخل قيمة رقمية في الوحدة الأساسية"},{"id":"solo_units_10","title":"تحويل قدرة","desc":"تحويل قدرة: محول الوحدات المتقدم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"📏","group":"units","variant":9,"inputLabel":"قيمة رقمية","placeholder":"أدخل قيمة رقمية في الوحدة الأساسية"},{"id":"solo_physics_01","title":"حساب السرعة والمسافة والزمن","desc":"حساب السرعة والمسافة والزمن: حاسبة الفيزياء مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"⚛","group":"physics","variant":0,"inputLabel":"قيم رقمية","placeholder":"أدخل القيم المطلوبة مفصولة بفواصل"},{"id":"solo_physics_02","title":"حساب الكثافة","desc":"حساب الكثافة: حاسبة الفيزياء مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"⚛","group":"physics","variant":1,"inputLabel":"قيم رقمية","placeholder":"أدخل القيم المطلوبة مفصولة بفواصل"},{"id":"solo_physics_03","title":"حساب القوة","desc":"حساب القوة: حاسبة الفيزياء مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"⚛","group":"physics","variant":2,"inputLabel":"قيم رقمية","placeholder":"أدخل القيم المطلوبة مفصولة بفواصل"},{"id":"solo_physics_04","title":"حساب الشغل والطاقة","desc":"حساب الشغل والطاقة: حاسبة الفيزياء مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"⚛","group":"physics","variant":3,"inputLabel":"قيم رقمية","placeholder":"أدخل القيم المطلوبة مفصولة بفواصل"},{"id":"solo_physics_05","title":"حساب القدرة","desc":"حساب القدرة: حاسبة الفيزياء مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"⚛","group":"physics","variant":4,"inputLabel":"قيم رقمية","placeholder":"أدخل القيم المطلوبة مفصولة بفواصل"},{"id":"solo_physics_06","title":"حساب الضغط","desc":"حساب الضغط: حاسبة الفيزياء مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"⚛","group":"physics","variant":5,"inputLabel":"قيم رقمية","placeholder":"أدخل القيم المطلوبة مفصولة بفواصل"},{"id":"solo_physics_07","title":"حساب الطاقة الحركية","desc":"حساب الطاقة الحركية: حاسبة الفيزياء مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"⚛","group":"physics","variant":6,"inputLabel":"قيم رقمية","placeholder":"أدخل القيم المطلوبة مفصولة بفواصل"},{"id":"solo_physics_08","title":"حساب طاقة الوضع","desc":"حساب طاقة الوضع: حاسبة الفيزياء مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"⚛","group":"physics","variant":7,"inputLabel":"قيم رقمية","placeholder":"أدخل القيم المطلوبة مفصولة بفواصل"},{"id":"solo_physics_09","title":"قانون أوم","desc":"قانون أوم: حاسبة الفيزياء مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"⚛","group":"physics","variant":8,"inputLabel":"قيم رقمية","placeholder":"أدخل القيم المطلوبة مفصولة بفواصل"},{"id":"solo_physics_10","title":"حساب التردد والزمن الدوري","desc":"حساب التردد والزمن الدوري: حاسبة الفيزياء مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"⚛","group":"physics","variant":9,"inputLabel":"قيم رقمية","placeholder":"أدخل القيم المطلوبة مفصولة بفواصل"},{"id":"solo_budget_01","title":"حساب صافي الميزانية","desc":"حساب صافي الميزانية: أدوات الميزانية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"💰","group":"budget","variant":0,"inputLabel":"بنود مالية أو أرقام","placeholder":"أدخل المبالغ مفصولة بفواصل أو اسم:مبلغ"},{"id":"solo_budget_02","title":"نسبة الادخار","desc":"نسبة الادخار: أدوات الميزانية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"💰","group":"budget","variant":1,"inputLabel":"بنود مالية أو أرقام","placeholder":"أدخل المبالغ مفصولة بفواصل أو اسم:مبلغ"},{"id":"solo_budget_03","title":"توزيع المصروفات","desc":"توزيع المصروفات: أدوات الميزانية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"💰","group":"budget","variant":2,"inputLabel":"بنود مالية أو أرقام","placeholder":"أدخل المبالغ مفصولة بفواصل أو اسم:مبلغ"},{"id":"solo_budget_04","title":"تصنيف المصروفات","desc":"تصنيف المصروفات: أدوات الميزانية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"💰","group":"budget","variant":3,"inputLabel":"بنود مالية أو أرقام","placeholder":"أدخل المبالغ مفصولة بفواصل أو اسم:مبلغ"},{"id":"solo_budget_05","title":"مقارنة الدخل والمصروف","desc":"مقارنة الدخل والمصروف: أدوات الميزانية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"💰","group":"budget","variant":4,"inputLabel":"بنود مالية أو أرقام","placeholder":"أدخل المبالغ مفصولة بفواصل أو اسم:مبلغ"},{"id":"solo_budget_06","title":"ميزانية أسبوعية","desc":"ميزانية أسبوعية: أدوات الميزانية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"💰","group":"budget","variant":5,"inputLabel":"بنود مالية أو أرقام","placeholder":"أدخل المبالغ مفصولة بفواصل أو اسم:مبلغ"},{"id":"solo_budget_07","title":"خطة ادخار لهدف","desc":"خطة ادخار لهدف: أدوات الميزانية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"💰","group":"budget","variant":6,"inputLabel":"بنود مالية أو أرقام","placeholder":"أدخل المبالغ مفصولة بفواصل أو اسم:مبلغ"},{"id":"solo_budget_08","title":"توقع رصيد نهاية الشهر","desc":"توقع رصيد نهاية الشهر: أدوات الميزانية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"💰","group":"budget","variant":7,"inputLabel":"بنود مالية أو أرقام","placeholder":"أدخل المبالغ مفصولة بفواصل أو اسم:مبلغ"},{"id":"solo_budget_09","title":"كشف البنود الأعلى تكلفة","desc":"كشف البنود الأعلى تكلفة: أدوات الميزانية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"💰","group":"budget","variant":8,"inputLabel":"بنود مالية أو أرقام","placeholder":"أدخل المبالغ مفصولة بفواصل أو اسم:مبلغ"},{"id":"solo_budget_10","title":"تقرير ميزانية Markdown","desc":"تقرير ميزانية Markdown: أدوات الميزانية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"💰","group":"budget","variant":9,"inputLabel":"بنود مالية أو أرقام","placeholder":"أدخل المبالغ مفصولة بفواصل أو اسم:مبلغ"},{"id":"solo_money_01","title":"حساب الفائدة البسيطة","desc":"حساب الفائدة البسيطة: الحسابات المالية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"🪙","group":"money","variant":0,"inputLabel":"قيم مالية","placeholder":"أدخل القيم مفصولة بفواصل"},{"id":"solo_money_02","title":"حساب الفائدة المركبة","desc":"حساب الفائدة المركبة: الحسابات المالية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"🪙","group":"money","variant":1,"inputLabel":"قيم مالية","placeholder":"أدخل القيم مفصولة بفواصل"},{"id":"solo_money_03","title":"حساب القسط الشهري التقديري","desc":"حساب القسط الشهري التقديري: الحسابات المالية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"🪙","group":"money","variant":2,"inputLabel":"قيم مالية","placeholder":"أدخل القيم مفصولة بفواصل"},{"id":"solo_money_04","title":"تقسيم فاتورة بين أشخاص","desc":"تقسيم فاتورة بين أشخاص: الحسابات المالية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"🪙","group":"money","variant":3,"inputLabel":"قيم مالية","placeholder":"أدخل القيم مفصولة بفواصل"},{"id":"solo_money_05","title":"حساب ضريبة من مبلغ","desc":"حساب ضريبة من مبلغ: الحسابات المالية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"🪙","group":"money","variant":4,"inputLabel":"قيم مالية","placeholder":"أدخل القيم مفصولة بفواصل"},{"id":"solo_money_06","title":"استخراج الضريبة من الإجمالي","desc":"استخراج الضريبة من الإجمالي: الحسابات المالية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"🪙","group":"money","variant":5,"inputLabel":"قيم مالية","placeholder":"أدخل القيم مفصولة بفواصل"},{"id":"solo_money_07","title":"حساب إجمالي فاتورة","desc":"حساب إجمالي فاتورة: الحسابات المالية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"🪙","group":"money","variant":6,"inputLabel":"قيم مالية","placeholder":"أدخل القيم مفصولة بفواصل"},{"id":"solo_money_08","title":"حساب الربح والخسارة","desc":"حساب الربح والخسارة: الحسابات المالية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"🪙","group":"money","variant":7,"inputLabel":"قيم مالية","placeholder":"أدخل القيم مفصولة بفواصل"},{"id":"solo_money_09","title":"حساب سعر بعد هامش ربح","desc":"حساب سعر بعد هامش ربح: الحسابات المالية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"🪙","group":"money","variant":8,"inputLabel":"قيم مالية","placeholder":"أدخل القيم مفصولة بفواصل"},{"id":"solo_money_10","title":"تحويل عملة بسعر تدخله يدويًا","desc":"تحويل عملة بسعر تدخله يدويًا: الحسابات المالية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"🪙","group":"money","variant":9,"inputLabel":"قيم مالية","placeholder":"أدخل القيم مفصولة بفواصل"},{"id":"solo_business_01","title":"إنشاء قالب فاتورة","desc":"إنشاء قالب فاتورة: إدارة الأعمال مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"▣","group":"business","variant":0,"inputLabel":"بيانات العمل","placeholder":"أدخل الاسم أو البنود أو الملاحظات"},{"id":"solo_business_02","title":"إنشاء عرض سعر","desc":"إنشاء عرض سعر: إدارة الأعمال مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"▣","group":"business","variant":1,"inputLabel":"بيانات العمل","placeholder":"أدخل الاسم أو البنود أو الملاحظات"},{"id":"solo_business_03","title":"إنشاء أمر شراء","desc":"إنشاء أمر شراء: إدارة الأعمال مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"▣","group":"business","variant":2,"inputLabel":"بيانات العمل","placeholder":"أدخل الاسم أو البنود أو الملاحظات"},{"id":"solo_business_04","title":"إنشاء إيصال استلام","desc":"إنشاء إيصال استلام: إدارة الأعمال مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"▣","group":"business","variant":3,"inputLabel":"بيانات العمل","placeholder":"أدخل الاسم أو البنود أو الملاحظات"},{"id":"solo_business_05","title":"إنشاء قائمة مخزون","desc":"إنشاء قائمة مخزون: إدارة الأعمال مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"▣","group":"business","variant":4,"inputLabel":"بيانات العمل","placeholder":"أدخل الاسم أو البنود أو الملاحظات"},{"id":"solo_business_06","title":"حساب قيمة المخزون","desc":"حساب قيمة المخزون: إدارة الأعمال مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"▣","group":"business","variant":5,"inputLabel":"بيانات العمل","placeholder":"أدخل الاسم أو البنود أو الملاحظات"},{"id":"solo_business_07","title":"نموذج متابعة عميل","desc":"نموذج متابعة عميل: إدارة الأعمال مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"▣","group":"business","variant":6,"inputLabel":"بيانات العمل","placeholder":"أدخل الاسم أو البنود أو الملاحظات"},{"id":"solo_business_08","title":"قالب تقرير مبيعات","desc":"قالب تقرير مبيعات: إدارة الأعمال مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"▣","group":"business","variant":7,"inputLabel":"بيانات العمل","placeholder":"أدخل الاسم أو البنود أو الملاحظات"},{"id":"solo_business_09","title":"قالب طلب خدمة","desc":"قالب طلب خدمة: إدارة الأعمال مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"▣","group":"business","variant":8,"inputLabel":"بيانات العمل","placeholder":"أدخل الاسم أو البنود أو الملاحظات"},{"id":"solo_business_10","title":"قالب سياسة استرجاع","desc":"قالب سياسة استرجاع: إدارة الأعمال مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"▣","group":"business","variant":9,"inputLabel":"بيانات العمل","placeholder":"أدخل الاسم أو البنود أو الملاحظات"},{"id":"solo_study_01","title":"تحويل الملاحظات إلى مخطط","desc":"تحويل الملاحظات إلى مخطط: مساعد الدراسة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"📚","group":"study","variant":0,"inputLabel":"موضوع أو ملاحظات","placeholder":"الصق الدرس أو رؤوس الموضوعات"},{"id":"solo_study_02","title":"قالب طريقة Cornell للملاحظات","desc":"قالب طريقة Cornell للملاحظات: مساعد الدراسة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"📚","group":"study","variant":1,"inputLabel":"موضوع أو ملاحظات","placeholder":"الصق الدرس أو رؤوس الموضوعات"},{"id":"solo_study_03","title":"إنشاء خطة مذاكرة","desc":"إنشاء خطة مذاكرة: مساعد الدراسة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"📚","group":"study","variant":2,"inputLabel":"موضوع أو ملاحظات","placeholder":"الصق الدرس أو رؤوس الموضوعات"},{"id":"solo_study_04","title":"إنشاء جدول مراجعة","desc":"إنشاء جدول مراجعة: مساعد الدراسة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"📚","group":"study","variant":3,"inputLabel":"موضوع أو ملاحظات","placeholder":"الصق الدرس أو رؤوس الموضوعات"},{"id":"solo_study_05","title":"تلخيص منظم بعناوين","desc":"تلخيص منظم بعناوين: مساعد الدراسة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"📚","group":"study","variant":4,"inputLabel":"موضوع أو ملاحظات","placeholder":"الصق الدرس أو رؤوس الموضوعات"},{"id":"solo_study_06","title":"تقسيم الدرس إلى وحدات","desc":"تقسيم الدرس إلى وحدات: مساعد الدراسة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"📚","group":"study","variant":5,"inputLabel":"موضوع أو ملاحظات","placeholder":"الصق الدرس أو رؤوس الموضوعات"},{"id":"solo_study_07","title":"قائمة مصطلحات من النص","desc":"قائمة مصطلحات من النص: مساعد الدراسة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"📚","group":"study","variant":6,"inputLabel":"موضوع أو ملاحظات","placeholder":"الصق الدرس أو رؤوس الموضوعات"},{"id":"solo_study_08","title":"قالب خريطة ذهنية","desc":"قالب خريطة ذهنية: مساعد الدراسة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"📚","group":"study","variant":7,"inputLabel":"موضوع أو ملاحظات","placeholder":"الصق الدرس أو رؤوس الموضوعات"},{"id":"solo_study_09","title":"بطاقات تعريف من السطور","desc":"بطاقات تعريف من السطور: مساعد الدراسة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"📚","group":"study","variant":8,"inputLabel":"موضوع أو ملاحظات","placeholder":"الصق الدرس أو رؤوس الموضوعات"},{"id":"solo_study_10","title":"إنشاء أهداف تعلم قابلة للقياس","desc":"إنشاء أهداف تعلم قابلة للقياس: مساعد الدراسة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"📚","group":"study","variant":9,"inputLabel":"موضوع أو ملاحظات","placeholder":"الصق الدرس أو رؤوس الموضوعات"},{"id":"solo_quiz_01","title":"تحويل الأسئلة إلى بطاقات","desc":"تحويل الأسئلة إلى بطاقات: أدوات الاختبارات والبطاقات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"❓","group":"quiz","variant":0,"inputLabel":"أسئلة وإجابات","placeholder":"ضع كل سؤال وإجابته بهذا الشكل: سؤال | إجابة"},{"id":"solo_quiz_02","title":"إنشاء نموذج اختبار","desc":"إنشاء نموذج اختبار: أدوات الاختبارات والبطاقات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"❓","group":"quiz","variant":1,"inputLabel":"أسئلة وإجابات","placeholder":"ضع كل سؤال وإجابته بهذا الشكل: سؤال | إجابة"},{"id":"solo_quiz_03","title":"خلط ترتيب الأسئلة","desc":"خلط ترتيب الأسئلة: أدوات الاختبارات والبطاقات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"❓","group":"quiz","variant":2,"inputLabel":"أسئلة وإجابات","placeholder":"ضع كل سؤال وإجابته بهذا الشكل: سؤال | إجابة"},{"id":"solo_quiz_04","title":"إنشاء مفتاح إجابة","desc":"إنشاء مفتاح إجابة: أدوات الاختبارات والبطاقات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"❓","group":"quiz","variant":3,"inputLabel":"أسئلة وإجابات","placeholder":"ضع كل سؤال وإجابته بهذا الشكل: سؤال | إجابة"},{"id":"solo_quiz_05","title":"كشف الأسئلة الناقصة","desc":"كشف الأسئلة الناقصة: أدوات الاختبارات والبطاقات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"❓","group":"quiz","variant":4,"inputLabel":"أسئلة وإجابات","placeholder":"ضع كل سؤال وإجابته بهذا الشكل: سؤال | إجابة"},{"id":"solo_quiz_06","title":"تحويل الأسئلة إلى CSV","desc":"تحويل الأسئلة إلى CSV: أدوات الاختبارات والبطاقات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"❓","group":"quiz","variant":5,"inputLabel":"أسئلة وإجابات","placeholder":"ضع كل سؤال وإجابته بهذا الشكل: سؤال | إجابة"},{"id":"solo_quiz_07","title":"قالب اختبار صح وخطأ","desc":"قالب اختبار صح وخطأ: أدوات الاختبارات والبطاقات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"❓","group":"quiz","variant":6,"inputLabel":"أسئلة وإجابات","placeholder":"ضع كل سؤال وإجابته بهذا الشكل: سؤال | إجابة"},{"id":"solo_quiz_08","title":"قالب اختيار من متعدد","desc":"قالب اختيار من متعدد: أدوات الاختبارات والبطاقات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"❓","group":"quiz","variant":7,"inputLabel":"أسئلة وإجابات","placeholder":"ضع كل سؤال وإجابته بهذا الشكل: سؤال | إجابة"},{"id":"solo_quiz_09","title":"إنشاء سجل درجات","desc":"إنشاء سجل درجات: أدوات الاختبارات والبطاقات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"❓","group":"quiz","variant":8,"inputLabel":"أسئلة وإجابات","placeholder":"ضع كل سؤال وإجابته بهذا الشكل: سؤال | إجابة"},{"id":"solo_quiz_10","title":"إنشاء خطة مراجعة للأسئلة","desc":"إنشاء خطة مراجعة للأسئلة: أدوات الاختبارات والبطاقات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"❓","group":"quiz","variant":9,"inputLabel":"أسئلة وإجابات","placeholder":"ضع كل سؤال وإجابته بهذا الشكل: سؤال | إجابة"},{"id":"solo_tasks_01","title":"خطة مهام يومية","desc":"خطة مهام يومية: منظم المهام والمشروعات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"☑","group":"tasks","variant":0,"inputLabel":"قائمة المهام","placeholder":"ضع كل مهمة في سطر مستقل"},{"id":"solo_tasks_02","title":"لوحة Kanban نصية","desc":"لوحة Kanban نصية: منظم المهام والمشروعات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"☑","group":"tasks","variant":1,"inputLabel":"قائمة المهام","placeholder":"ضع كل مهمة في سطر مستقل"},{"id":"solo_tasks_03","title":"تقسيم المهام إلى مراحل","desc":"تقسيم المهام إلى مراحل: منظم المهام والمشروعات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"☑","group":"tasks","variant":2,"inputLabel":"قائمة المهام","placeholder":"ضع كل مهمة في سطر مستقل"},{"id":"solo_tasks_04","title":"ترتيب المهام حسب الأولوية","desc":"ترتيب المهام حسب الأولوية: منظم المهام والمشروعات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"☑","group":"tasks","variant":3,"inputLabel":"قائمة المهام","placeholder":"ضع كل مهمة في سطر مستقل"},{"id":"solo_tasks_05","title":"قائمة تحقق للمشروع","desc":"قائمة تحقق للمشروع: منظم المهام والمشروعات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"☑","group":"tasks","variant":4,"inputLabel":"قائمة المهام","placeholder":"ضع كل مهمة في سطر مستقل"},{"id":"solo_tasks_06","title":"تقرير إنجاز المهام","desc":"تقرير إنجاز المهام: منظم المهام والمشروعات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"☑","group":"tasks","variant":5,"inputLabel":"قائمة المهام","placeholder":"ضع كل مهمة في سطر مستقل"},{"id":"solo_tasks_07","title":"قالب تفويض المهام","desc":"قالب تفويض المهام: منظم المهام والمشروعات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"☑","group":"tasks","variant":6,"inputLabel":"قائمة المهام","placeholder":"ضع كل مهمة في سطر مستقل"},{"id":"solo_tasks_08","title":"جدول متابعة أسبوعي","desc":"جدول متابعة أسبوعي: منظم المهام والمشروعات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"☑","group":"tasks","variant":7,"inputLabel":"قائمة المهام","placeholder":"ضع كل مهمة في سطر مستقل"},{"id":"solo_tasks_09","title":"تحويل المهام إلى CSV","desc":"تحويل المهام إلى CSV: منظم المهام والمشروعات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"☑","group":"tasks","variant":8,"inputLabel":"قائمة المهام","placeholder":"ضع كل مهمة في سطر مستقل"},{"id":"solo_tasks_10","title":"قالب مراجعة ما بعد المشروع","desc":"قالب مراجعة ما بعد المشروع: منظم المهام والمشروعات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"☑","group":"tasks","variant":9,"inputLabel":"قائمة المهام","placeholder":"ضع كل مهمة في سطر مستقل"},{"id":"solo_habits_01","title":"متتبع عادة لمدة أسبوع","desc":"متتبع عادة لمدة أسبوع: أدوات العادات والإنتاجية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"🌱","group":"habits","variant":0,"inputLabel":"اسم العادة أو الأهداف","placeholder":"اكتب العادة أو قائمة أهدافك"},{"id":"solo_habits_02","title":"متتبع عادة لمدة شهر","desc":"متتبع عادة لمدة شهر: أدوات العادات والإنتاجية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"🌱","group":"habits","variant":1,"inputLabel":"اسم العادة أو الأهداف","placeholder":"اكتب العادة أو قائمة أهدافك"},{"id":"solo_habits_03","title":"قائمة روتين صباحي","desc":"قائمة روتين صباحي: أدوات العادات والإنتاجية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"🌱","group":"habits","variant":2,"inputLabel":"اسم العادة أو الأهداف","placeholder":"اكتب العادة أو قائمة أهدافك"},{"id":"solo_habits_04","title":"قائمة روتين مسائي","desc":"قائمة روتين مسائي: أدوات العادات والإنتاجية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"🌱","group":"habits","variant":3,"inputLabel":"اسم العادة أو الأهداف","placeholder":"اكتب العادة أو قائمة أهدافك"},{"id":"solo_habits_05","title":"جدول فواصل التركيز","desc":"جدول فواصل التركيز: أدوات العادات والإنتاجية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"🌱","group":"habits","variant":4,"inputLabel":"اسم العادة أو الأهداف","placeholder":"اكتب العادة أو قائمة أهدافك"},{"id":"solo_habits_06","title":"مخطط Pomodoro يومي","desc":"مخطط Pomodoro يومي: أدوات العادات والإنتاجية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"🌱","group":"habits","variant":5,"inputLabel":"اسم العادة أو الأهداف","placeholder":"اكتب العادة أو قائمة أهدافك"},{"id":"solo_habits_07","title":"تحدي 7 أيام","desc":"تحدي 7 أيام: أدوات العادات والإنتاجية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"🌱","group":"habits","variant":6,"inputLabel":"اسم العادة أو الأهداف","placeholder":"اكتب العادة أو قائمة أهدافك"},{"id":"solo_habits_08","title":"تحدي 30 يومًا","desc":"تحدي 30 يومًا: أدوات العادات والإنتاجية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"🌱","group":"habits","variant":7,"inputLabel":"اسم العادة أو الأهداف","placeholder":"اكتب العادة أو قائمة أهدافك"},{"id":"solo_habits_09","title":"سجل إنجاز يومي","desc":"سجل إنجاز يومي: أدوات العادات والإنتاجية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"🌱","group":"habits","variant":8,"inputLabel":"اسم العادة أو الأهداف","placeholder":"اكتب العادة أو قائمة أهدافك"},{"id":"solo_habits_10","title":"مراجعة أسبوعية شخصية","desc":"مراجعة أسبوعية شخصية: أدوات العادات والإنتاجية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"🌱","group":"habits","variant":9,"inputLabel":"اسم العادة أو الأهداف","placeholder":"اكتب العادة أو قائمة أهدافك"},{"id":"solo_tables_01","title":"تحويل السطور إلى جدول Markdown","desc":"تحويل السطور إلى جدول Markdown: منسق الجداول والتقارير مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"▤","group":"tables","variant":0,"inputLabel":"بيانات مفصولة بفواصل أو سطور","placeholder":"أدخل صفوف البيانات هنا"},{"id":"solo_tables_02","title":"محاذاة أعمدة جدول Markdown","desc":"محاذاة أعمدة جدول Markdown: منسق الجداول والتقارير مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"▤","group":"tables","variant":1,"inputLabel":"بيانات مفصولة بفواصل أو سطور","placeholder":"أدخل صفوف البيانات هنا"},{"id":"solo_tables_03","title":"تحويل جدول Markdown إلى CSV","desc":"تحويل جدول Markdown إلى CSV: منسق الجداول والتقارير مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"▤","group":"tables","variant":2,"inputLabel":"بيانات مفصولة بفواصل أو سطور","placeholder":"أدخل صفوف البيانات هنا"},{"id":"solo_tables_04","title":"إنشاء جدول HTML","desc":"إنشاء جدول HTML: منسق الجداول والتقارير مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"▤","group":"tables","variant":3,"inputLabel":"بيانات مفصولة بفواصل أو سطور","placeholder":"أدخل صفوف البيانات هنا"},{"id":"solo_tables_05","title":"ترتيب صفوف جدول","desc":"ترتيب صفوف جدول: منسق الجداول والتقارير مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"▤","group":"tables","variant":4,"inputLabel":"بيانات مفصولة بفواصل أو سطور","placeholder":"أدخل صفوف البيانات هنا"},{"id":"solo_tables_06","title":"حذف صفوف مكررة","desc":"حذف صفوف مكررة: منسق الجداول والتقارير مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"▤","group":"tables","variant":5,"inputLabel":"بيانات مفصولة بفواصل أو سطور","placeholder":"أدخل صفوف البيانات هنا"},{"id":"solo_tables_07","title":"إضافة ترقيم للصفوف","desc":"إضافة ترقيم للصفوف: منسق الجداول والتقارير مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"▤","group":"tables","variant":6,"inputLabel":"بيانات مفصولة بفواصل أو سطور","placeholder":"أدخل صفوف البيانات هنا"},{"id":"solo_tables_08","title":"حساب إجماليات الأعمدة","desc":"حساب إجماليات الأعمدة: منسق الجداول والتقارير مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"▤","group":"tables","variant":7,"inputLabel":"بيانات مفصولة بفواصل أو سطور","placeholder":"أدخل صفوف البيانات هنا"},{"id":"solo_tables_09","title":"تحويل جدول إلى TSV","desc":"تحويل جدول إلى TSV: منسق الجداول والتقارير مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"▤","group":"tables","variant":8,"inputLabel":"بيانات مفصولة بفواصل أو سطور","placeholder":"أدخل صفوف البيانات هنا"},{"id":"solo_tables_10","title":"قالب تقرير جدولي","desc":"قالب تقرير جدولي: منسق الجداول والتقارير مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"▤","group":"tables","variant":9,"inputLabel":"بيانات مفصولة بفواصل أو سطور","placeholder":"أدخل صفوف البيانات هنا"},{"id":"solo_colorlab_01","title":"تحويل HEX إلى RGB","desc":"تحويل HEX إلى RGB: مختبر الألوان مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"🎨","group":"colorlab","variant":0,"inputLabel":"لون HEX مثل #D6AD55","placeholder":"أدخل لون HEX صحيحًا"},{"id":"solo_colorlab_02","title":"تحويل HEX إلى HSL","desc":"تحويل HEX إلى HSL: مختبر الألوان مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"🎨","group":"colorlab","variant":1,"inputLabel":"لون HEX مثل #D6AD55","placeholder":"أدخل لون HEX صحيحًا"},{"id":"solo_colorlab_03","title":"إنشاء اللون المكمل","desc":"إنشاء اللون المكمل: مختبر الألوان مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"🎨","group":"colorlab","variant":2,"inputLabel":"لون HEX مثل #D6AD55","placeholder":"أدخل لون HEX صحيحًا"},{"id":"solo_colorlab_04","title":"إنشاء درجات فاتحة وغامقة","desc":"إنشاء درجات فاتحة وغامقة: مختبر الألوان مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"🎨","group":"colorlab","variant":3,"inputLabel":"لون HEX مثل #D6AD55","placeholder":"أدخل لون HEX صحيحًا"},{"id":"solo_colorlab_05","title":"إنشاء لوحة ألوان متناسقة","desc":"إنشاء لوحة ألوان متناسقة: مختبر الألوان مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"🎨","group":"colorlab","variant":4,"inputLabel":"لون HEX مثل #D6AD55","placeholder":"أدخل لون HEX صحيحًا"},{"id":"solo_colorlab_06","title":"حساب تباين لونين","desc":"حساب تباين لونين: مختبر الألوان مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"🎨","group":"colorlab","variant":5,"inputLabel":"لون HEX مثل #D6AD55","placeholder":"أدخل لون HEX صحيحًا"},{"id":"solo_colorlab_07","title":"عرض قيم اللون","desc":"عرض قيم اللون: مختبر الألوان مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"🎨","group":"colorlab","variant":6,"inputLabel":"لون HEX مثل #D6AD55","placeholder":"أدخل لون HEX صحيحًا"},{"id":"solo_colorlab_08","title":"إنشاء متغير CSS للون","desc":"إنشاء متغير CSS للون: مختبر الألوان مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"🎨","group":"colorlab","variant":7,"inputLabel":"لون HEX مثل #D6AD55","placeholder":"أدخل لون HEX صحيحًا"},{"id":"solo_colorlab_09","title":"إنشاء ألوان متجاورة","desc":"إنشاء ألوان متجاورة: مختبر الألوان مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"🎨","group":"colorlab","variant":8,"inputLabel":"لون HEX مثل #D6AD55","placeholder":"أدخل لون HEX صحيحًا"},{"id":"solo_colorlab_10","title":"إنشاء لوحة أحادية اللون","desc":"إنشاء لوحة أحادية اللون: مختبر الألوان مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"🎨","group":"colorlab","variant":9,"inputLabel":"لون HEX مثل #D6AD55","placeholder":"أدخل لون HEX صحيحًا"},{"id":"solo_designlab_01","title":"مولد مقياس المسافات","desc":"مولد مقياس المسافات: استوديو التصميم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"✦","group":"designlab","variant":0,"inputLabel":"اسم العنصر أو القيم","placeholder":"أدخل القيم أو النص الذي سيظهر"},{"id":"solo_designlab_02","title":"مولد مقياس أحجام الخطوط","desc":"مولد مقياس أحجام الخطوط: استوديو التصميم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"✦","group":"designlab","variant":1,"inputLabel":"اسم العنصر أو القيم","placeholder":"أدخل القيم أو النص الذي سيظهر"},{"id":"solo_designlab_03","title":"مولد ظلال متعددة","desc":"مولد ظلال متعددة: استوديو التصميم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"✦","group":"designlab","variant":2,"inputLabel":"اسم العنصر أو القيم","placeholder":"أدخل القيم أو النص الذي سيظهر"},{"id":"solo_designlab_04","title":"مولد زوايا الحواف","desc":"مولد زوايا الحواف: استوديو التصميم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"✦","group":"designlab","variant":3,"inputLabel":"اسم العنصر أو القيم","placeholder":"أدخل القيم أو النص الذي سيظهر"},{"id":"solo_designlab_05","title":"مولد شبكة تصميم","desc":"مولد شبكة تصميم: استوديو التصميم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"✦","group":"designlab","variant":4,"inputLabel":"اسم العنصر أو القيم","placeholder":"أدخل القيم أو النص الذي سيظهر"},{"id":"solo_designlab_06","title":"مولد بطاقة واجهة","desc":"مولد بطاقة واجهة: استوديو التصميم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"✦","group":"designlab","variant":5,"inputLabel":"اسم العنصر أو القيم","placeholder":"أدخل القيم أو النص الذي سيظهر"},{"id":"solo_designlab_07","title":"مولد شريط تنقل","desc":"مولد شريط تنقل: استوديو التصميم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"✦","group":"designlab","variant":6,"inputLabel":"اسم العنصر أو القيم","placeholder":"أدخل القيم أو النص الذي سيظهر"},{"id":"solo_designlab_08","title":"مولد شارة حالة","desc":"مولد شارة حالة: استوديو التصميم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"✦","group":"designlab","variant":7,"inputLabel":"اسم العنصر أو القيم","placeholder":"أدخل القيم أو النص الذي سيظهر"},{"id":"solo_designlab_09","title":"مولد هيكل Skeleton UI","desc":"مولد هيكل Skeleton UI: استوديو التصميم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"✦","group":"designlab","variant":8,"inputLabel":"اسم العنصر أو القيم","placeholder":"أدخل القيم أو النص الذي سيظهر"},{"id":"solo_designlab_10","title":"مولد متغيرات تصميم","desc":"مولد متغيرات تصميم: استوديو التصميم مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"design","icon":"✦","group":"designlab","variant":9,"inputLabel":"اسم العنصر أو القيم","placeholder":"أدخل القيم أو النص الذي سيظهر"},{"id":"solo_generators_01","title":"مولد عناوين متعددة","desc":"مولد عناوين متعددة: مولدات المحتوى مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"⚙","group":"generators","variant":0,"inputLabel":"كلمات أو بيانات أساسية","placeholder":"أدخل كلمات أو عنوانًا أو اتركه فارغًا"},{"id":"solo_generators_02","title":"مولد Slug من عنوان","desc":"مولد Slug من عنوان: مولدات المحتوى مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"⚙","group":"generators","variant":1,"inputLabel":"كلمات أو بيانات أساسية","placeholder":"أدخل كلمات أو عنوانًا أو اتركه فارغًا"},{"id":"solo_generators_03","title":"مولد فقرات Lorem","desc":"مولد فقرات Lorem: مولدات المحتوى مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"⚙","group":"generators","variant":2,"inputLabel":"كلمات أو بيانات أساسية","placeholder":"أدخل كلمات أو عنوانًا أو اتركه فارغًا"},{"id":"solo_generators_04","title":"مولد اقتراحات أسماء من كلمات","desc":"مولد اقتراحات أسماء من كلمات: مولدات المحتوى مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"⚙","group":"generators","variant":3,"inputLabel":"كلمات أو بيانات أساسية","placeholder":"أدخل كلمات أو عنوانًا أو اتركه فارغًا"},{"id":"solo_generators_05","title":"مولد قائمة كلمات مفتاحية","desc":"مولد قائمة كلمات مفتاحية: مولدات المحتوى مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"⚙","group":"generators","variant":4,"inputLabel":"كلمات أو بيانات أساسية","placeholder":"أدخل كلمات أو عنوانًا أو اتركه فارغًا"},{"id":"solo_generators_06","title":"مولد وصف قصير من نقاط","desc":"مولد وصف قصير من نقاط: مولدات المحتوى مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"⚙","group":"generators","variant":5,"inputLabel":"كلمات أو بيانات أساسية","placeholder":"أدخل كلمات أو عنوانًا أو اتركه فارغًا"},{"id":"solo_generators_07","title":"مولد جدول محتويات","desc":"مولد جدول محتويات: مولدات المحتوى مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"⚙","group":"generators","variant":6,"inputLabel":"كلمات أو بيانات أساسية","placeholder":"أدخل كلمات أو عنوانًا أو اتركه فارغًا"},{"id":"solo_generators_08","title":"مولد مقدمة تقرير","desc":"مولد مقدمة تقرير: مولدات المحتوى مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"⚙","group":"generators","variant":7,"inputLabel":"كلمات أو بيانات أساسية","placeholder":"أدخل كلمات أو عنوانًا أو اتركه فارغًا"},{"id":"solo_generators_09","title":"مولد خاتمة تقرير","desc":"مولد خاتمة تقرير: مولدات المحتوى مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"⚙","group":"generators","variant":8,"inputLabel":"كلمات أو بيانات أساسية","placeholder":"أدخل كلمات أو عنوانًا أو اتركه فارغًا"},{"id":"solo_generators_10","title":"مولد قائمة أفكار من موضوع","desc":"مولد قائمة أفكار من موضوع: مولدات المحتوى مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"⚙","group":"generators","variant":9,"inputLabel":"كلمات أو بيانات أساسية","placeholder":"أدخل كلمات أو عنوانًا أو اتركه فارغًا"},{"id":"solo_random_01","title":"اختيار عنصر عشوائي","desc":"اختيار عنصر عشوائي: المولدات العشوائية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🎲","group":"random","variant":0,"inputLabel":"قائمة أو نطاق","placeholder":"أدخل قائمة أو رقمين كنطاق"},{"id":"solo_random_02","title":"خلط ترتيب العناصر","desc":"خلط ترتيب العناصر: المولدات العشوائية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🎲","group":"random","variant":1,"inputLabel":"قائمة أو نطاق","placeholder":"أدخل قائمة أو رقمين كنطاق"},{"id":"solo_random_03","title":"توليد أرقام عشوائية","desc":"توليد أرقام عشوائية: المولدات العشوائية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🎲","group":"random","variant":2,"inputLabel":"قائمة أو نطاق","placeholder":"أدخل قائمة أو رقمين كنطاق"},{"id":"solo_random_04","title":"رمي نرد افتراضي","desc":"رمي نرد افتراضي: المولدات العشوائية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🎲","group":"random","variant":3,"inputLabel":"قائمة أو نطاق","placeholder":"أدخل قائمة أو رقمين كنطاق"},{"id":"solo_random_05","title":"رمي عملة افتراضية","desc":"رمي عملة افتراضية: المولدات العشوائية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🎲","group":"random","variant":4,"inputLabel":"قائمة أو نطاق","placeholder":"أدخل قائمة أو رقمين كنطاق"},{"id":"solo_random_06","title":"توزيع أسماء على مجموعات","desc":"توزيع أسماء على مجموعات: المولدات العشوائية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🎲","group":"random","variant":5,"inputLabel":"قائمة أو نطاق","placeholder":"أدخل قائمة أو رقمين كنطاق"},{"id":"solo_random_07","title":"اختيار فائز من قائمة","desc":"اختيار فائز من قائمة: المولدات العشوائية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🎲","group":"random","variant":6,"inputLabel":"قائمة أو نطاق","placeholder":"أدخل قائمة أو رقمين كنطاق"},{"id":"solo_random_08","title":"إنشاء مصفوفة عشوائية","desc":"إنشاء مصفوفة عشوائية: المولدات العشوائية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🎲","group":"random","variant":7,"inputLabel":"قائمة أو نطاق","placeholder":"أدخل قائمة أو رقمين كنطاق"},{"id":"solo_random_09","title":"توليد سلسلة معرفات","desc":"توليد سلسلة معرفات: المولدات العشوائية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🎲","group":"random","variant":8,"inputLabel":"قائمة أو نطاق","placeholder":"أدخل قائمة أو رقمين كنطاق"},{"id":"solo_random_10","title":"إنشاء قرعة موثقة محليًا","desc":"إنشاء قرعة موثقة محليًا: المولدات العشوائية مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🎲","group":"random","variant":9,"inputLabel":"قائمة أو نطاق","placeholder":"أدخل قائمة أو رقمين كنطاق"},{"id":"solo_filetext_01","title":"تنظيف أسماء الملفات","desc":"تنظيف أسماء الملفات: أدوات النصوص والملفات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"📄","group":"filetext","variant":0,"inputLabel":"نص أو اسم ملف","placeholder":"أدخل نصًا أو اسم ملف"},{"id":"solo_filetext_02","title":"استخراج امتداد الملف","desc":"استخراج امتداد الملف: أدوات النصوص والملفات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"📄","group":"filetext","variant":1,"inputLabel":"نص أو اسم ملف","placeholder":"أدخل نصًا أو اسم ملف"},{"id":"solo_filetext_03","title":"إنشاء قائمة ملفات من النص","desc":"إنشاء قائمة ملفات من النص: أدوات النصوص والملفات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"📄","group":"filetext","variant":2,"inputLabel":"نص أو اسم ملف","placeholder":"أدخل نصًا أو اسم ملف"},{"id":"solo_filetext_04","title":"تحويل نص إلى Data URI","desc":"تحويل نص إلى Data URI: أدوات النصوص والملفات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"📄","group":"filetext","variant":3,"inputLabel":"نص أو اسم ملف","placeholder":"أدخل نصًا أو اسم ملف"},{"id":"solo_filetext_05","title":"عرض حجم النص بالبايت","desc":"عرض حجم النص بالبايت: أدوات النصوص والملفات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"📄","group":"filetext","variant":4,"inputLabel":"نص أو اسم ملف","placeholder":"أدخل نصًا أو اسم ملف"},{"id":"solo_filetext_06","title":"تجزئة نص إلى أجزاء","desc":"تجزئة نص إلى أجزاء: أدوات النصوص والملفات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"📄","group":"filetext","variant":5,"inputLabel":"نص أو اسم ملف","placeholder":"أدخل نصًا أو اسم ملف"},{"id":"solo_filetext_07","title":"دمج أجزاء نصية مرقمة","desc":"دمج أجزاء نصية مرقمة: أدوات النصوص والملفات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"📄","group":"filetext","variant":6,"inputLabel":"نص أو اسم ملف","placeholder":"أدخل نصًا أو اسم ملف"},{"id":"solo_filetext_08","title":"إنشاء بصمة نصية بسيطة","desc":"إنشاء بصمة نصية بسيطة: أدوات النصوص والملفات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"📄","group":"filetext","variant":7,"inputLabel":"نص أو اسم ملف","placeholder":"أدخل نصًا أو اسم ملف"},{"id":"solo_filetext_09","title":"تقرير خصائص النص","desc":"تقرير خصائص النص: أدوات النصوص والملفات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"📄","group":"filetext","variant":8,"inputLabel":"نص أو اسم ملف","placeholder":"أدخل نصًا أو اسم ملف"},{"id":"solo_filetext_10","title":"تحويل السطور إلى أسماء ملفات آمنة","desc":"تحويل السطور إلى أسماء ملفات آمنة: أدوات النصوص والملفات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"data","icon":"📄","group":"filetext","variant":9,"inputLabel":"نص أو اسم ملف","placeholder":"أدخل نصًا أو اسم ملف"},{"id":"solo_seo_01","title":"مولد Meta Title","desc":"مولد Meta Title: أدوات SEO للمواقع مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🔎","group":"seo","variant":0,"inputLabel":"عنوان ووصف ورابط","placeholder":"اكتب عنوانًا أو رابطًا أو وصفًا"},{"id":"solo_seo_02","title":"مولد Meta Description","desc":"مولد Meta Description: أدوات SEO للمواقع مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🔎","group":"seo","variant":1,"inputLabel":"عنوان ووصف ورابط","placeholder":"اكتب عنوانًا أو رابطًا أو وصفًا"},{"id":"solo_seo_03","title":"مولد Open Graph Tags","desc":"مولد Open Graph Tags: أدوات SEO للمواقع مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🔎","group":"seo","variant":2,"inputLabel":"عنوان ووصف ورابط","placeholder":"اكتب عنوانًا أو رابطًا أو وصفًا"},{"id":"solo_seo_04","title":"مولد Twitter Card Tags","desc":"مولد Twitter Card Tags: أدوات SEO للمواقع مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🔎","group":"seo","variant":3,"inputLabel":"عنوان ووصف ورابط","placeholder":"اكتب عنوانًا أو رابطًا أو وصفًا"},{"id":"solo_seo_05","title":"مولد Canonical Link","desc":"مولد Canonical Link: أدوات SEO للمواقع مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🔎","group":"seo","variant":4,"inputLabel":"عنوان ووصف ورابط","placeholder":"اكتب عنوانًا أو رابطًا أو وصفًا"},{"id":"solo_seo_06","title":"مولد Schema Article JSON-LD","desc":"مولد Schema Article JSON-LD: أدوات SEO للمواقع مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🔎","group":"seo","variant":5,"inputLabel":"عنوان ووصف ورابط","placeholder":"اكتب عنوانًا أو رابطًا أو وصفًا"},{"id":"solo_seo_07","title":"مولد robots.txt مخصص","desc":"مولد robots.txt مخصص: أدوات SEO للمواقع مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🔎","group":"seo","variant":6,"inputLabel":"عنوان ووصف ورابط","placeholder":"اكتب عنوانًا أو رابطًا أو وصفًا"},{"id":"solo_seo_08","title":"مولد Sitemap لروابط متعددة","desc":"مولد Sitemap لروابط متعددة: أدوات SEO للمواقع مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🔎","group":"seo","variant":7,"inputLabel":"عنوان ووصف ورابط","placeholder":"اكتب عنوانًا أو رابطًا أو وصفًا"},{"id":"solo_seo_09","title":"تحليل كثافة الكلمات المفتاحية","desc":"تحليل كثافة الكلمات المفتاحية: أدوات SEO للمواقع مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🔎","group":"seo","variant":8,"inputLabel":"عنوان ووصف ورابط","placeholder":"اكتب عنوانًا أو رابطًا أو وصفًا"},{"id":"solo_seo_10","title":"إنشاء معاينة نتيجة بحث","desc":"إنشاء معاينة نتيجة بحث: أدوات SEO للمواقع مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🔎","group":"seo","variant":9,"inputLabel":"عنوان ووصف ورابط","placeholder":"اكتب عنوانًا أو رابطًا أو وصفًا"},{"id":"solo_network_01","title":"تحليل عنوان IPv4","desc":"تحليل عنوان IPv4: أدوات الشبكات والمعرفات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🌐","group":"network","variant":0,"inputLabel":"عنوان IP أو قيم شبكية","placeholder":"أدخل عنوان IPv4 أو قيمًا رقمية"},{"id":"solo_network_02","title":"تحويل IPv4 إلى رقم","desc":"تحويل IPv4 إلى رقم: أدوات الشبكات والمعرفات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🌐","group":"network","variant":1,"inputLabel":"عنوان IP أو قيم شبكية","placeholder":"أدخل عنوان IPv4 أو قيمًا رقمية"},{"id":"solo_network_03","title":"حساب قناع الشبكة CIDR","desc":"حساب قناع الشبكة CIDR: أدوات الشبكات والمعرفات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🌐","group":"network","variant":2,"inputLabel":"عنوان IP أو قيم شبكية","placeholder":"أدخل عنوان IPv4 أو قيمًا رقمية"},{"id":"solo_network_04","title":"حساب عدد عناوين الشبكة","desc":"حساب عدد عناوين الشبكة: أدوات الشبكات والمعرفات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🌐","group":"network","variant":3,"inputLabel":"عنوان IP أو قيم شبكية","placeholder":"أدخل عنوان IPv4 أو قيمًا رقمية"},{"id":"solo_network_05","title":"التحقق من رقم منفذ","desc":"التحقق من رقم منفذ: أدوات الشبكات والمعرفات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🌐","group":"network","variant":4,"inputLabel":"عنوان IP أو قيم شبكية","placeholder":"أدخل عنوان IPv4 أو قيمًا رقمية"},{"id":"solo_network_06","title":"تنسيق قائمة منافذ","desc":"تنسيق قائمة منافذ: أدوات الشبكات والمعرفات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🌐","group":"network","variant":5,"inputLabel":"عنوان IP أو قيم شبكية","placeholder":"أدخل عنوان IPv4 أو قيمًا رقمية"},{"id":"solo_network_07","title":"إنشاء MAC عشوائي محلي","desc":"إنشاء MAC عشوائي محلي: أدوات الشبكات والمعرفات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🌐","group":"network","variant":6,"inputLabel":"عنوان IP أو قيم شبكية","placeholder":"أدخل عنوان IPv4 أو قيمًا رقمية"},{"id":"solo_network_08","title":"تحليل رابط بخياراته","desc":"تحليل رابط بخياراته: أدوات الشبكات والمعرفات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🌐","group":"network","variant":7,"inputLabel":"عنوان IP أو قيم شبكية","placeholder":"أدخل عنوان IPv4 أو قيمًا رقمية"},{"id":"solo_network_09","title":"مولد رمز تتبع محلي","desc":"مولد رمز تتبع محلي: أدوات الشبكات والمعرفات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🌐","group":"network","variant":8,"inputLabel":"عنوان IP أو قيم شبكية","placeholder":"أدخل عنوان IPv4 أو قيمًا رقمية"},{"id":"solo_network_10","title":"قالب إعداد شبكة منزلية","desc":"قالب إعداد شبكة منزلية: أدوات الشبكات والمعرفات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"dev","icon":"🌐","group":"network","variant":9,"inputLabel":"عنوان IP أو قيم شبكية","placeholder":"أدخل عنوان IPv4 أو قيمًا رقمية"},{"id":"solo_social_01","title":"تنسيق Caption لمنشور","desc":"تنسيق Caption لمنشور: أدوات المحتوى الاجتماعي مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"#","group":"social","variant":0,"inputLabel":"موضوع المنشور أو النص","placeholder":"اكتب موضوع المنشور أو نبذة الحساب"},{"id":"solo_social_02","title":"تجهيز هاشتاجات من كلمات","desc":"تجهيز هاشتاجات من كلمات: أدوات المحتوى الاجتماعي مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"#","group":"social","variant":1,"inputLabel":"موضوع المنشور أو النص","placeholder":"اكتب موضوع المنشور أو نبذة الحساب"},{"id":"solo_social_03","title":"حساب طول النبذة","desc":"حساب طول النبذة: أدوات المحتوى الاجتماعي مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"#","group":"social","variant":2,"inputLabel":"موضوع المنشور أو النص","placeholder":"اكتب موضوع المنشور أو نبذة الحساب"},{"id":"solo_social_04","title":"قالب إعلان قصير","desc":"قالب إعلان قصير: أدوات المحتوى الاجتماعي مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"#","group":"social","variant":3,"inputLabel":"موضوع المنشور أو النص","placeholder":"اكتب موضوع المنشور أو نبذة الحساب"},{"id":"solo_social_05","title":"قالب استطلاع رأي","desc":"قالب استطلاع رأي: أدوات المحتوى الاجتماعي مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"#","group":"social","variant":4,"inputLabel":"موضوع المنشور أو النص","placeholder":"اكتب موضوع المنشور أو نبذة الحساب"},{"id":"solo_social_06","title":"تقويم محتوى أسبوعي","desc":"تقويم محتوى أسبوعي: أدوات المحتوى الاجتماعي مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"#","group":"social","variant":5,"inputLabel":"موضوع المنشور أو النص","placeholder":"اكتب موضوع المنشور أو نبذة الحساب"},{"id":"solo_social_07","title":"قالب رد خدمة عملاء","desc":"قالب رد خدمة عملاء: أدوات المحتوى الاجتماعي مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"#","group":"social","variant":6,"inputLabel":"موضوع المنشور أو النص","placeholder":"اكتب موضوع المنشور أو نبذة الحساب"},{"id":"solo_social_08","title":"قالب إعلان إطلاق منتج","desc":"قالب إعلان إطلاق منتج: أدوات المحتوى الاجتماعي مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"#","group":"social","variant":7,"inputLabel":"موضوع المنشور أو النص","placeholder":"اكتب موضوع المنشور أو نبذة الحساب"},{"id":"solo_social_09","title":"قالب وصف قناة","desc":"قالب وصف قناة: أدوات المحتوى الاجتماعي مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"#","group":"social","variant":8,"inputLabel":"موضوع المنشور أو النص","placeholder":"اكتب موضوع المنشور أو نبذة الحساب"},{"id":"solo_social_10","title":"تنظيف النص للنشر","desc":"تنظيف النص للنشر: أدوات المحتوى الاجتماعي مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"text","icon":"#","group":"social","variant":9,"inputLabel":"موضوع المنشور أو النص","placeholder":"اكتب موضوع المنشور أو نبذة الحساب"},{"id":"solo_travel_01","title":"حساب المسافة بين إحداثيين","desc":"حساب المسافة بين إحداثيين: حاسبة السفر والمسافات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🧭","group":"travel","variant":0,"inputLabel":"إحداثيات أو قيم الرحلة","placeholder":"للمسافة: lat1,lon1,lat2,lon2"},{"id":"solo_travel_02","title":"حساب زمن رحلة من مسافة وسرعة","desc":"حساب زمن رحلة من مسافة وسرعة: حاسبة السفر والمسافات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🧭","group":"travel","variant":1,"inputLabel":"إحداثيات أو قيم الرحلة","placeholder":"للمسافة: lat1,lon1,lat2,lon2"},{"id":"solo_travel_03","title":"حساب استهلاك الوقود","desc":"حساب استهلاك الوقود: حاسبة السفر والمسافات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🧭","group":"travel","variant":2,"inputLabel":"إحداثيات أو قيم الرحلة","placeholder":"للمسافة: lat1,lon1,lat2,lon2"},{"id":"solo_travel_04","title":"حساب تكلفة الوقود","desc":"حساب تكلفة الوقود: حاسبة السفر والمسافات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🧭","group":"travel","variant":3,"inputLabel":"إحداثيات أو قيم الرحلة","placeholder":"للمسافة: lat1,lon1,lat2,lon2"},{"id":"solo_travel_05","title":"إنشاء قائمة تجهيز سفر","desc":"إنشاء قائمة تجهيز سفر: حاسبة السفر والمسافات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🧭","group":"travel","variant":4,"inputLabel":"إحداثيات أو قيم الرحلة","placeholder":"للمسافة: lat1,lon1,lat2,lon2"},{"id":"solo_travel_06","title":"إنشاء جدول رحلة يومي","desc":"إنشاء جدول رحلة يومي: حاسبة السفر والمسافات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🧭","group":"travel","variant":5,"inputLabel":"إحداثيات أو قيم الرحلة","placeholder":"للمسافة: lat1,lon1,lat2,lon2"},{"id":"solo_travel_07","title":"حساب فرق التوقيت يدويًا","desc":"حساب فرق التوقيت يدويًا: حاسبة السفر والمسافات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🧭","group":"travel","variant":6,"inputLabel":"إحداثيات أو قيم الرحلة","placeholder":"للمسافة: lat1,lon1,lat2,lon2"},{"id":"solo_travel_08","title":"حساب متوسط سرعة الرحلة","desc":"حساب متوسط سرعة الرحلة: حاسبة السفر والمسافات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🧭","group":"travel","variant":7,"inputLabel":"إحداثيات أو قيم الرحلة","placeholder":"للمسافة: lat1,lon1,lat2,lon2"},{"id":"solo_travel_09","title":"قالب ميزانية سفر","desc":"قالب ميزانية سفر: حاسبة السفر والمسافات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🧭","group":"travel","variant":8,"inputLabel":"إحداثيات أو قيم الرحلة","placeholder":"للمسافة: lat1,lon1,lat2,lon2"},{"id":"solo_travel_10","title":"خطة توقفات لمسافة طويلة","desc":"خطة توقفات لمسافة طويلة: حاسبة السفر والمسافات مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🧭","group":"travel","variant":9,"inputLabel":"إحداثيات أو قيم الرحلة","placeholder":"للمسافة: lat1,lon1,lat2,lon2"},{"id":"solo_science_01","title":"التحويل إلى الصيغة العلمية","desc":"التحويل إلى الصيغة العلمية: أدوات العلوم والقياس مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🔬","group":"science","variant":0,"inputLabel":"قيمة أو قيم رقمية","placeholder":"أدخل القيم مفصولة بفواصل"},{"id":"solo_science_02","title":"تقريب الأرقام المعنوية","desc":"تقريب الأرقام المعنوية: أدوات العلوم والقياس مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🔬","group":"science","variant":1,"inputLabel":"قيمة أو قيم رقمية","placeholder":"أدخل القيم مفصولة بفواصل"},{"id":"solo_science_03","title":"حساب نسبة الخطأ","desc":"حساب نسبة الخطأ: أدوات العلوم والقياس مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🔬","group":"science","variant":2,"inputLabel":"قيمة أو قيم رقمية","placeholder":"أدخل القيم مفصولة بفواصل"},{"id":"solo_science_04","title":"حساب المتوسط القياسي","desc":"حساب المتوسط القياسي: أدوات العلوم والقياس مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🔬","group":"science","variant":3,"inputLabel":"قيمة أو قيم رقمية","placeholder":"أدخل القيم مفصولة بفواصل"},{"id":"solo_science_05","title":"تحويل وحدات التركيز العامة","desc":"تحويل وحدات التركيز العامة: أدوات العلوم والقياس مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🔬","group":"science","variant":4,"inputLabel":"قيمة أو قيم رقمية","placeholder":"أدخل القيم مفصولة بفواصل"},{"id":"solo_science_06","title":"حساب معدل التغير","desc":"حساب معدل التغير: أدوات العلوم والقياس مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🔬","group":"science","variant":5,"inputLabel":"قيمة أو قيم رقمية","placeholder":"أدخل القيم مفصولة بفواصل"},{"id":"solo_science_07","title":"حساب النسبة بين قياسين","desc":"حساب النسبة بين قياسين: أدوات العلوم والقياس مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🔬","group":"science","variant":6,"inputLabel":"قيمة أو قيم رقمية","placeholder":"أدخل القيم مفصولة بفواصل"},{"id":"solo_science_08","title":"تحويل الدرجات إلى راديان","desc":"تحويل الدرجات إلى راديان: أدوات العلوم والقياس مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🔬","group":"science","variant":7,"inputLabel":"قيمة أو قيم رقمية","placeholder":"أدخل القيم مفصولة بفواصل"},{"id":"solo_science_09","title":"حساب الجذر والقوى","desc":"حساب الجذر والقوى: أدوات العلوم والقياس مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🔬","group":"science","variant":8,"inputLabel":"قيمة أو قيم رقمية","placeholder":"أدخل القيم مفصولة بفواصل"},{"id":"solo_science_10","title":"جدول تحويل مقاييس شائعة","desc":"جدول تحويل مقاييس شائعة: أدوات العلوم والقياس مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"utility","icon":"🔬","group":"science","variant":9,"inputLabel":"قيمة أو قيم رقمية","placeholder":"أدخل القيم مفصولة بفواصل"},{"id":"solo_templates_01","title":"قالب مقترح مشروع","desc":"قالب مقترح مشروع: مكتبة القوالب الجاهزة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"▧","group":"templates","variant":0,"inputLabel":"عنوان وبيانات القالب","placeholder":"اكتب الموضوع أو النقاط الأساسية"},{"id":"solo_templates_02","title":"قالب وصف وظيفة","desc":"قالب وصف وظيفة: مكتبة القوالب الجاهزة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"▧","group":"templates","variant":1,"inputLabel":"عنوان وبيانات القالب","placeholder":"اكتب الموضوع أو النقاط الأساسية"},{"id":"solo_templates_03","title":"قالب تقرير أسبوعي","desc":"قالب تقرير أسبوعي: مكتبة القوالب الجاهزة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"▧","group":"templates","variant":2,"inputLabel":"عنوان وبيانات القالب","placeholder":"اكتب الموضوع أو النقاط الأساسية"},{"id":"solo_templates_04","title":"قالب تقرير حادث تقني","desc":"قالب تقرير حادث تقني: مكتبة القوالب الجاهزة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"▧","group":"templates","variant":3,"inputLabel":"عنوان وبيانات القالب","placeholder":"اكتب الموضوع أو النقاط الأساسية"},{"id":"solo_templates_05","title":"قالب طلب دعم فني","desc":"قالب طلب دعم فني: مكتبة القوالب الجاهزة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"▧","group":"templates","variant":4,"inputLabel":"عنوان وبيانات القالب","placeholder":"اكتب الموضوع أو النقاط الأساسية"},{"id":"solo_templates_06","title":"قالب ملاحظات إصدار","desc":"قالب ملاحظات إصدار: مكتبة القوالب الجاهزة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"▧","group":"templates","variant":5,"inputLabel":"عنوان وبيانات القالب","placeholder":"اكتب الموضوع أو النقاط الأساسية"},{"id":"solo_templates_07","title":"قالب سجل تغييرات","desc":"قالب سجل تغييرات: مكتبة القوالب الجاهزة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"▧","group":"templates","variant":6,"inputLabel":"عنوان وبيانات القالب","placeholder":"اكتب الموضوع أو النقاط الأساسية"},{"id":"solo_templates_08","title":"قالب خطة إطلاق","desc":"قالب خطة إطلاق: مكتبة القوالب الجاهزة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"▧","group":"templates","variant":7,"inputLabel":"عنوان وبيانات القالب","placeholder":"اكتب الموضوع أو النقاط الأساسية"},{"id":"solo_templates_09","title":"قالب تقييم أداء مشروع","desc":"قالب تقييم أداء مشروع: مكتبة القوالب الجاهزة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"▧","group":"templates","variant":8,"inputLabel":"عنوان وبيانات القالب","placeholder":"اكتب الموضوع أو النقاط الأساسية"},{"id":"solo_templates_10","title":"قالب موجز تنفيذي","desc":"قالب موجز تنفيذي: مكتبة القوالب الجاهزة مستقلة تنفذ المهمة محليًا داخل BLACK CHAT، ويمكن نسخ النتيجة أو تنزيلها.","cat":"work","icon":"▧","group":"templates","variant":9,"inputLabel":"عنوان وبيانات القالب","placeholder":"اكتب الموضوع أو النقاط الأساسية"},{"id":"solo_templates_11","title":"قالب خطة تشغيل يومية","desc":"قالب خطة تشغيل يومية مستقل لإنشاء مهام اليوم ومسؤولياتها ومؤشرات الإنجاز.","cat":"work","icon":"▧","group":"templates","variant":10,"inputLabel":"بيانات خطة التشغيل","placeholder":"اكتب الهدف والمهام والمسؤوليات"}];
  const BLACK_STANDALONE_TOOL_MAP = new Map(BLACK_STANDALONE_TOOL_META.map(item => [item.id, item]));
  definitions.push(...BLACK_STANDALONE_TOOL_META.map(item => [item.id,item.title,item.desc,item.cat,item.icon,item]));

  const byId = id => definitions.find(x => x[0] === id);
  const todayLocal = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const field = (label,id,placeholder="",type="text",value="") => `<label>${esc(label)}<input id="${id}" type="${type}" placeholder="${esc(placeholder)}" value="${esc(value)}"></label>`;
  const area = (label,id,placeholder="الصق النص هنا...") => `<label>${esc(label)}<textarea id="${id}" placeholder="${esc(placeholder)}"></textarea></label>`;
  const select = (label,id,options) => `<label>${esc(label)}<select id="${id}">${options.map(x=>`<option value="${esc(x[0])}">${esc(x[1])}</option>`).join("")}</select></label>`;
  const val = id => $h(id)?.value ?? "";
  const num = (id, fallback=0) => { const raw=val(id).trim(); if(raw==="")return fallback; const n=Number(raw); return Number.isFinite(n)?n:fallback; };
  const setOut = value => { outputValue = String(value ?? ""); output.textContent = outputValue || "لا توجد نتيجة."; };
  const notify = message => { if (typeof window.toast === "function") window.toast(message); else if (typeof toast === "function") toast(message); else setOut(message); };
  const safeLocalRead = (key,fallback) => { try { const raw=localStorage.getItem(key); return raw===null?fallback:JSON.parse(raw); } catch { return fallback; } };
  const safeLocalWrite = (key,value) => { try { localStorage.setItem(key,JSON.stringify(value)); return true; } catch { notify("مساحة التخزين ممتلئة أو غير متاحة."); return false; } };
  const download = (name,content,type="text/plain;charset=utf-8") => { const blob=content instanceof Blob?content:new Blob([content],{type});const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2500); };
  const copyText = async text => { try { if(navigator.clipboard?.writeText && window.isSecureContext){await navigator.clipboard.writeText(String(text));return true;} } catch {} const ta=document.createElement("textarea");ta.value=String(text);ta.style.position="fixed";ta.style.opacity="0";document.body.append(ta);ta.select();let ok=false;try{ok=document.execCommand("copy");}catch{}ta.remove();return ok; };
  const renderGrid = () => {
    const q=($h("hubSearch")?.value||"").trim().toLocaleLowerCase();
    const items=definitions.filter(x=>(activeCategory==="all"||x[3]===activeCategory)&&(!q||(x[1]+" "+x[2]).toLocaleLowerCase().includes(q)));
    grid.replaceChildren();
    items.forEach(item=>{const b=document.createElement("button");b.type="button";b.className="hub-tool-card";b.dataset.hubTool=item[0];b.setAttribute("aria-label",item[1]);b.innerHTML=`<span class="hub-icon">${item[4]}</span><span><strong>${esc(item[1])}</strong><small>${esc(item[2])}</small></span>`;grid.append(b);});
    const count=$h("hubToolCount");if(count)count.textContent=`${items.length} أداة ظاهرة · ${definitions.length} تطبيقًا مصغرًا`;
    const intro=root.querySelector(".hub-header small");if(intro)intro.textContent=`${definitions.length} أداة مستقلة قابلة للتشغيل داخل BLACK CHAT`;
  };

  const toolForm = id => {
    const text=area("النص","hubInput");
    switch(id){
      case "wordcount":case "case":case "dedupe":case "markdown":case "slug":case "trim":case "blanklines":case "numberlines":case "wordfreq":case "charfreq":case "sentencecase":case "arabicnormalize":case "stripdiacritics":case "extractemails":case "extracturls":case "extractphones":case "duplicatewords":case "readingtime": return text;
      case "sortlines":return select("اتجاه الترتيب","hubSortDir",[["asc","تصاعدي"],["desc","تنازلي"]])+text;
      case "reverse":return select("طريقة العكس","hubReverseMode",[["chars","عكس الحروف"],["lines","عكس ترتيب السطور"]])+text;
      case "replace":return area("النص الأصلي","hubInput")+field("ابحث عن","hubFind")+field("استبدل بـ","hubReplace");
      case "diff":return area("النص الأول","hubInput","النص الأول")+area("النص الثاني","hubSecond","النص الثاني");
      case "splittext":return field("الفاصل (اتركه فارغًا للمسافة)","hubDelimiter",",")+text;
      case "wraptext":return field("عدد الحروف في السطر","hubWidth","60","number")+text;
      case "json":case "minify":case "csvjson":case "jsoncsv":case "hash":case "xmlformat":case "sqlformat":case "cssminify":case "cssformat":case "csvstats":return text;
      case "base64":case "url":case "html":return select("العملية","hubMode",[["encode","ترميز"],["decode","فك الترميز"]])+text;
      case "regex":return field("التعبير المنتظم","hubPattern","مثال: \\bBLACK\\b")+text;
      case "uuid":return field("عدد المعرفات","hubCount","5","number");
      case "timestamp":{const now=String(Math.floor(Date.now()/1000));return field("قيمة Unix أو تاريخ ISO","hubInput",now,"text",now);}
      case "password":return field("عدد الأحرف","hubCount","20","number")+`<label><input id="hubUpper" type="checkbox" checked> أحرف كبيرة</label><label><input id="hubLower" type="checkbox" checked> أحرف صغيرة</label><label><input id="hubNumbers" type="checkbox" checked> أرقام</label><label><input id="hubSymbols" type="checkbox" checked> رموز</label>`;
      case "calculator":return field("التعبير الحسابي","hubInput","(25 * 4) / 2 + sqrt(81)")+`<small>الدوال المسموحة: sqrt, abs, sin, cos, tan, log, ln, round, floor, ceil مع pi و e.</small>`;
      case "units":return field("القيمة","hubInput","1","number")+select("نوع التحويل","hubUnit",[["km-mi","كيلومتر إلى ميل"],["mi-km","ميل إلى كيلومتر"],["kg-lb","كيلوجرام إلى رطل"],["lb-kg","رطل إلى كيلوجرام"],["c-f","مئوي إلى فهرنهايت"],["f-c","فهرنهايت إلى مئوي"],["m-ft","متر إلى قدم"],["ft-m","قدم إلى متر"]]);
      case "color":return field("HEX","hubInput","#e0b65c");
      case "gradient":return `<label>اللون الأول<input id="hubColor1" type="color" value="#e0b65c"></label><label>اللون الثاني<input id="hubColor2" type="color" value="#171a22"></label>`+select("الاتجاه","hubDirection",[["to right","أفقي"],["to bottom","رأسي"],["135deg","قطري"]]);
      case "lorem":return field("عدد الفقرات","hubCount","3","number");
      case "qr":return field("النص أو الرابط","hubInput","https://example.com");
      case "image":return `<label>اختار صورة<input id="hubFile" type="file" accept="image/*"></label>`+field("العرض بالبكسل (اختياري)","hubWidth","1200","number")+field("الجودة من 0.1 إلى 1","hubQuality","0.82","number")+select("الصيغة","hubFormat",[["image/jpeg","JPEG"],["image/webp","WebP"],["image/png","PNG"]]);
      case "voice":case "screen":return `<p>ابدأ التسجيل من الزر الرئيسي. اسمح للمتصفح باستخدام الميكروفون أو مشاركة الشاشة. التسجيل يتوقف عند الضغط على الزر مرة ثانية.</p>`;
      case "speech":return area("النص المراد قراءته","hubInput");
      case "listen":return `<p>ابدأ الإملاء من الزر الرئيسي. دعم الإملاء الصوتي يعتمد على المتصفح واللغة.</p><p id="hubSpeechStatus" class="hub-tool-hint">جاهز للاستماع.</p>`;
      case "draw":return `<canvas id="hubCanvas" class="hub-canvas" width="1000" height="600"></canvas><div class="hub-inline-fields"><label>لون القلم<input id="hubPenColor" type="color" value="#111111"></label><label>حجم القلم<input id="hubPenSize" type="range" min="1" max="40" value="5"></label></div><button type="button" id="hubClearCanvas">مسح اللوحة</button>`;
      case "fileinfo":case "filehash":return `<label>اختار ملفًا<input id="hubFile" type="file"></label>`;
      case "notes":return area("ملاحظاتك","hubInput","ملاحظاتك محفوظة محليًا...");
      case "todo":return field("مهمة جديدة","hubTask","اكتب المهمة")+`<div id="hubTodoList" class="hub-record-list"></div>`;
      case "stopwatch":return `<div id="hubTimerDisplay" class="hub-timer-display">00:00.0</div><div class="hub-inline-fields"><button type="button" id="hubLapBtn">تسجيل لفة</button><button type="button" id="hubTimerReset">إعادة ضبط</button></div><div id="hubLapList" class="hub-record-list"></div>`;
      case "pomodoro":return select("مدة التركيز","hubMinutes",[["25","25 دقيقة"],["45","45 دقيقة"],["50","50 دقيقة"]])+`<div id="hubTimerDisplay" class="hub-timer-display">25:00</div><button type="button" id="hubTimerReset">إعادة ضبط المؤقت</button>`;
      case "jsonpath":return area("JSON","hubInput","{\"users\":[{\"name\":\"Ahmed\"}]}")+field("المسار","hubPath","users[0].name");
      case "jwtdecode":return field("JWT Token","hubInput","header.payload.signature");
      case "urlinspect":case "queryparse":return field("الرابط","hubInput","https://example.com/page?name=Ahmed&view=chat");
      case "contrast":return `<label>لون النص<input id="hubColor1" type="color" value="#ffffff"></label><label>لون الخلفية<input id="hubColor2" type="color" value="#111111"></label>`;
      case "shadow":return field("الإزاحة الأفقية","hubShadowX","0","number","0")+field("الإزاحة الرأسية","hubShadowY","8","number","8")+field("التمويه","hubShadowBlur","24","number","24")+field("الانتشار","hubShadowSpread","0","number","0")+`<label>لون الظل<input id="hubShadowColor" type="color" value="#000000"></label>`;
      case "flexcss":return select("الاتجاه","hubFlexDirection",[["row","صف"],["column","عمود"],["row-reverse","صف معكوس"],["column-reverse","عمود معكوس"]])+select("المحاذاة الأفقية","hubJustify",[["flex-start","البداية"],["center","الوسط"],["flex-end","النهاية"],["space-between","توزيع بين العناصر"],["space-around","توزيع حول العناصر"]])+select("المحاذاة الرأسية","hubAlign",[["stretch","تمديد"],["center","الوسط"],["flex-start","البداية"],["flex-end","النهاية"]])+field("المسافة بالبكسل","hubGap","12","number");
      case "gridcss":return field("عدد الأعمدة","hubCols","3","number")+field("عدد الصفوف (اختياري)","hubRows","","number")+field("المسافة بالبكسل","hubGap","12","number");
      case "metatags":return field("عنوان الصفحة","hubTitle","عنوان موقعي")+field("وصف الصفحة","hubDescription","وصف مختصر للموقع")+field("الرابط الأساسي","hubCanonical","https://example.com","url")+field("لون المتصفح","hubThemeColor","","color","#111111");
      case "robots":return select("سياسة الفهرسة","hubRobotsMode",[["all","السماح بالفهرسة"],["none","منع الفهرسة"],["images","منع الصور فقط"]])+field("رابط Sitemap (اختياري)","hubSitemap","https://example.com/sitemap.xml","url");
      case "gitignore":return select("نوع المشروع","hubIgnoreType",[["node","Node.js"],["python","Python"],["android","Android / Gradle"],["java","Java"],["web","مشروع ويب عام"],["unity","Unity"]]);
      case "percentage":return field("القيمة الأساسية","hubAmount","250","number")+field("النسبة المئوية","hubPercent","15","number");
      case "discount":return field("السعر الأصلي","hubAmount","1000","number")+field("نسبة الخصم %","hubPercent","20","number");
      case "splitbill":return field("قيمة الفاتورة","hubAmount","500","number")+field("عدد الأشخاص","hubPeople","4","number")+field("البقشيش %","hubPercent","0","number");
      case "datecalc":return field("التاريخ الأول","hubDate1","","date",todayLocal())+field("التاريخ الثاني","hubDate2","","date",todayLocal());
      case "agecalc":return field("تاريخ الميلاد","hubBirth","","date","2000-01-01");
      case "calendar":return field("السنة","hubYear",String(new Date().getFullYear()),"number")+select("الشهر","hubMonth",Array.from({length:12},(_,i)=>[String(i+1),new Date(2024,i,1).toLocaleString("ar-EG",{month:"long"})]));
      case "budget":return field("الدخل الشهري","hubIncome","10000","number")+field("إجمالي المصروفات","hubSpent","6500","number");
      case "expenses":return field("قيمة المصروف","hubAmount","100","number")+field("التصنيف","hubCategory","طعام / مواصلات / فواتير")+field("ملاحظة","hubNote","تفاصيل اختيارية")+`<div id="hubExpenseList" class="hub-record-list"></div>`;
      case "habits":return field("اسم العادة الجديدة","hubHabit","قراءة 20 دقيقة")+`<div id="hubHabitList" class="hub-record-list"></div>`;
      case "countdown":return field("المدة بالثواني","hubSeconds","60","number")+`<div id="hubTimerDisplay" class="hub-timer-display">01:00</div><button type="button" id="hubTimerReset">إعادة ضبط</button>`;
      case "journal":return field("التاريخ","hubJournalDate","","date",todayLocal())+area("مذكرتك","hubInput","اكتب ما تريد تذكره اليوم...");
      case "planner":return field("التاريخ","hubPlanDate","","date",todayLocal())+field("الوقت","hubPlanTime","09:00","time")+field("المهمة","hubTask","عنوان المهمة")+field("تفاصيل","hubPlanDetails","تفاصيل اختيارية")+`<div id="hubPlanList" class="hub-record-list"></div>`;
      case "videoThumb":return `<label>اختار فيديو محلي<input id="hubFile" type="file" accept="video/*"></label><small>سيتم استخراج لقطة من بداية الفيديو بعد تحميله محليًا.</small>`;
      case "audioInfo":return `<label>اختار ملفًا صوتيًا<input id="hubFile" type="file" accept="audio/*"></label>`;
      case "imagePalette":return `<label>اختار صورة<input id="hubFile" type="file" accept="image/*"></label>`;
      case "imageCrop":return `<label>اختار صورة<input id="hubFile" type="file" accept="image/*"></label>`+field("X","hubCropX","0","number")+field("Y","hubCropY","0","number")+field("العرض","hubCropW","400","number")+field("الارتفاع","hubCropH","400","number");
      case "quoteCard":return area("الاقتباس","hubQuote","اكتب اقتباسك هنا")+field("اسم الكاتب","hubAuthor","الكاتب")+`<label>لون الخلفية<input id="hubQuoteBg" type="color" value="#111827"></label><label>لون النص<input id="hubQuoteFg" type="color" value="#f5d58b"></label>`;
      case "filetype":case "dataurl":return `<label>اختار ملفًا<input id="hubFile" type="file"></label>`;
      default:{
        const standalone=BLACK_STANDALONE_TOOL_MAP.get(id);
        if(standalone){
          return `<div class="hub-standalone-intro"><strong>أداة مستقلة · ${esc(standalone.title)}</strong><small>${esc(standalone.desc)}</small></div>`+area(standalone.inputLabel,"hubInput",standalone.placeholder)+field("قيمة مساعدة عند الحاجة (اختياري)","hubAux","مثال: رقم إضافي أو خيار");
        }
        return text;
      }
    }
  };

  const parseCsv = source => {const rows=[];let row=[],cell="",quoted=false;for(let i=0;i<source.length;i++){const c=source[i];if(c==='"'&&quoted&&source[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=!quoted;else if(c===","&&!quoted){row.push(cell);cell="";}else if((c==="\n"||c==="\r")&&!quoted){if(c==="\r"&&source[i+1]==="\n")i++;row.push(cell);rows.push(row);row=[];cell="";}else cell+=c;}row.push(cell);if(row.some(v=>v!==""))rows.push(row);if(quoted)throw Error("CSV يحتوي على علامة اقتباس غير مغلقة");return rows;};
  const toBytesHex = bytes => [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,"0")).join("");
  const sha256 = async buffer => {if(!crypto?.subtle)throw Error("SHA-256 يحتاج HTTPS أو متصفحًا يدعم Web Crypto");return toBytesHex(await crypto.subtle.digest("SHA-256",buffer));};
  const safeCalculate = source => {
    const s=String(source).replace(/\s+/g,"");let i=0;
    const fail=()=>{throw Error("تعبير حسابي غير صالح أو يحتوي على أمر غير مسموح")};
    const eat=c=>{if(s[i]===c){i++;return true;}return false;};
    const expression=()=>{let v=term();while(true){if(eat("+"))v+=term();else if(eat("-"))v-=term();else return v;}};
    const term=()=>{let v=power();while(true){if(eat("*"))v*=power();else if(eat("/")){const d=power();if(d===0)throw Error("لا يمكن القسمة على صفر");v/=d;}else if(eat("%")){const d=power();if(d===0)throw Error("لا يمكن حساب باقي القسمة على صفر");v%=d;}else return v;}};
    const power=()=>{let v=unary();if(eat("^"))v=Math.pow(v,power());return v;};
    const unary=()=>eat("+")?unary():eat("-")?-unary():primary();
    const primary=()=>{
      if(eat("(")){const v=expression();if(!eat(")"))fail();return v;}
      const rest=s.slice(i),nm=rest.match(/^[A-Za-z]+/);
      if(nm){i+=nm[0].length;const name=nm[0].toLowerCase();if(name==="pi")return Math.PI;if(name==="e")return Math.E;if(!eat("("))fail();const arg=expression();if(!eat(")"))fail();const f={sqrt:Math.sqrt,abs:Math.abs,sin:Math.sin,cos:Math.cos,tan:Math.tan,log:Math.log10,ln:Math.log,round:Math.round,floor:Math.floor,ceil:Math.ceil}[name];if(!f)fail();return f(arg);}
      const n=rest.match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i);if(!n)fail();i+=n[0].length;return Number(n[0]);
    };
    if(!s)throw Error("اكتب التعبير الحسابي");const result=expression();if(i!==s.length||!Number.isFinite(result))fail();return result;
  };
  const fmtDuration = seconds => {const n=Math.max(0,Math.floor(seconds));return `${String(Math.floor(n/60)).padStart(2,"0")}:${String(n%60).padStart(2,"0")}`;};
  const clearTimer = () => {if(timerHandle)clearInterval(timerHandle);timerHandle=null;};
  const pauseRunningTimers = () => {
    if(stopwatchRunning){stopwatchElapsed+=Date.now()-stopwatchStart;stopwatchRunning=false;}
    if(pomodoro.running){pomodoro.left=Math.max(0,Math.ceil((pomodoro.deadline-Date.now())/1000));pomodoro.running=false;}
    if(countdown.running){countdown.left=Math.max(0,Math.ceil((countdown.deadline-Date.now())/1000));countdown.running=false;}
    clearTimer();timerMode="";
  };
  const updateTimerText = text => {const el=$h("hubTimerDisplay");if(el)el.textContent=text;};
  const updateStopwatch = () => {const ms=stopwatchElapsed+(stopwatchRunning?Date.now()-stopwatchStart:0);const m=Math.floor(ms/60000),s=Math.floor(ms/1000)%60,d=Math.floor(ms%1000/100);updateTimerText(`${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}.${d}`);};
  const setTimerActionLabel = label => {const b=$h("hubRunTool");if(b)b.textContent=label;};
  const beginStopwatch = () => {if(stopwatchRunning){stopwatchElapsed+=Date.now()-stopwatchStart;stopwatchRunning=false;clearTimer();timerMode="";setOut("ساعة الإيقاف متوقفة. اضغط تشغيل للاستكمال.");setTimerActionLabel("استكمال الساعة");}else{stopwatchStart=Date.now();stopwatchRunning=true;timerMode="stopwatch";clearTimer();timerHandle=setInterval(updateStopwatch,100);setOut("ساعة الإيقاف تعمل.");setTimerActionLabel("إيقاف مؤقت");}};
  const resetStopwatch = () => {stopwatchRunning=false;stopwatchElapsed=0;stopwatchStart=0;clearTimer();timerMode="";updateTimerText("00:00.0");const laps=$h("hubLapList");if(laps)laps.replaceChildren();setTimerActionLabel("تشغيل الأداة");setOut("تمت إعادة ضبط ساعة الإيقاف.");};
  const addLap = () => {if(!stopwatchRunning){setOut("ابدأ ساعة الإيقاف أولاً لتسجيل لفة.");return;}const list=$h("hubLapList");if(!list)return;const row=document.createElement("div");row.className="hub-record-item";row.textContent=`لفة ${list.children.length+1}: ${$h("hubTimerDisplay")?.textContent||""}`;list.prepend(row);};
  const startCountdown = seconds => {if(countdown.running){countdown.left=Math.max(0,Math.ceil((countdown.deadline-Date.now())/1000));countdown.running=false;clearTimer();timerMode="";setOut("تم إيقاف العدّاد مؤقتًا. اضغط تشغيل للاستكمال.");setTimerActionLabel("استكمال العدّاد");return;}if(countdown.left<=0)countdown.left=Math.max(1,Math.min(86400,Math.floor(seconds)||60));countdown.deadline=Date.now()+countdown.left*1000;countdown.running=true;timerMode="countdown";clearTimer();const paint=()=>{countdown.left=Math.max(0,Math.ceil((countdown.deadline-Date.now())/1000));updateTimerText(fmtDuration(countdown.left));if(countdown.left<=0){clearTimer();countdown.running=false;timerMode="";setOut("انتهى الوقت المحدد.");setTimerActionLabel("بدء العدّاد من جديد");try{if("Notification" in window&&Notification.permission==="granted")new Notification("BLACK HUB",{body:"انتهى العدّاد التنازلي."});}catch{}}};paint();timerHandle=setInterval(paint,250);setOut("العدّاد يعمل الآن.");setTimerActionLabel("إيقاف مؤقت");};
  const startPomodoro = minutes => {if(pomodoro.running){pomodoro.left=Math.max(0,Math.ceil((pomodoro.deadline-Date.now())/1000));pomodoro.running=false;clearTimer();timerMode="";setOut("تم إيقاف جلسة التركيز مؤقتًا.");setTimerActionLabel("استكمال التركيز");return;}if(pomodoro.left<=0)pomodoro.left=Math.max(1,Math.min(180,minutes||25))*60;pomodoro.deadline=Date.now()+pomodoro.left*1000;pomodoro.running=true;timerMode="pomodoro";clearTimer();const paint=()=>{pomodoro.left=Math.max(0,Math.ceil((pomodoro.deadline-Date.now())/1000));updateTimerText(fmtDuration(pomodoro.left));if(pomodoro.left<=0){clearTimer();pomodoro.running=false;timerMode="";setOut("انتهت جلسة التركيز. خذ استراحة قصيرة.");setTimerActionLabel("بدء جلسة جديدة");try{if("Notification" in window&&Notification.permission==="granted")new Notification("BLACK HUB",{body:"انتهت جلسة التركيز."});}catch{}}};paint();timerHandle=setInterval(paint,250);setOut("بدأت جلسة التركيز.");setTimerActionLabel("إيقاف مؤقت");};
  const resetFocusTimer = () => {clearTimer();pomodoro={running:false,left:0,deadline:0};countdown={running:false,left:0,deadline:0};timerMode="";const initial=activeTool==="pomodoro"?`${val("hubMinutes")||25}:00`:"00:00";updateTimerText(initial);setTimerActionLabel("تشغيل الأداة");setOut("تمت إعادة ضبط المؤقت.");};
  const fileSelected = () => {const f=$h("hubFile")?.files?.[0];if(!f)throw Error("اختار الملف أولاً");return f;};
  const loadImage = async file => {if("createImageBitmap" in window){try{return await createImageBitmap(file);}catch{}}const url=URL.createObjectURL(file);try{const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error("تعذر فتح الصورة"));img.src=url;});return img;}finally{URL.revokeObjectURL(url);}};
  const renderTodos = () => {const box=$h("hubTodoList");if(!box)return;const list=safeLocalRead("black_hub_todos",[]);box.replaceChildren();list.forEach((item,index)=>{const row=document.createElement("div");row.className="hub-record-item";const cb=document.createElement("input");cb.type="checkbox";cb.checked=!!item.done;cb.style.width="auto";cb.addEventListener("change",()=>{const arr=safeLocalRead("black_hub_todos",[]);if(arr[index])arr[index].done=cb.checked;safeLocalWrite("black_hub_todos",arr);renderTodos();});const label=document.createElement("span");label.textContent=item.text;label.style.flex="1";label.style.textDecoration=item.done?"line-through":"none";const del=document.createElement("button");del.type="button";del.textContent="حذف";del.addEventListener("click",()=>{const arr=safeLocalRead("black_hub_todos",[]);arr.splice(index,1);safeLocalWrite("black_hub_todos",arr);renderTodos();});row.append(cb,label,del);box.append(row);});if(!list.length)box.textContent="لا توجد مهام بعد.";};
  const renderExpenses = () => {const box=$h("hubExpenseList");if(!box)return;const arr=safeLocalRead("black_hub_expenses",[]);box.replaceChildren();let total=0;arr.forEach((x,i)=>{total+=Number(x.amount)||0;const row=document.createElement("div");row.className="hub-record-item";const span=document.createElement("span");span.textContent=`${x.category} · ${x.note||"بدون ملاحظة"} · ${Number(x.amount).toFixed(2)}`;span.style.flex="1";const del=document.createElement("button");del.type="button";del.textContent="حذف";del.addEventListener("click",()=>{const a=safeLocalRead("black_hub_expenses",[]);a.splice(i,1);safeLocalWrite("black_hub_expenses",a);renderExpenses();});row.append(span,del);box.append(row);});const totalEl=document.createElement("strong");totalEl.textContent=`إجمالي المصروفات: ${total.toFixed(2)}`;box.prepend(totalEl);};
  const renderHabits = () => {const box=$h("hubHabitList");if(!box)return;const arr=safeLocalRead("black_hub_habits",[]),day=todayLocal();box.replaceChildren();arr.forEach((h,i)=>{const row=document.createElement("label");row.className="hub-record-item";const cb=document.createElement("input");cb.type="checkbox";cb.style.width="auto";cb.checked=(h.done||[]).includes(day);cb.addEventListener("change",()=>{const a=safeLocalRead("black_hub_habits",[]);a[i].done=a[i].done||[];a[i].done=cb.checked?[...new Set([...a[i].done,day])]:a[i].done.filter(d=>d!==day);safeLocalWrite("black_hub_habits",a);renderHabits();});const sp=document.createElement("span");sp.textContent=h.name;sp.style.flex="1";const del=document.createElement("button");del.type="button";del.textContent="حذف";del.addEventListener("click",()=>{const a=safeLocalRead("black_hub_habits",[]);a.splice(i,1);safeLocalWrite("black_hub_habits",a);renderHabits();});row.append(cb,sp,del);box.append(row);});if(!arr.length)box.textContent="أضف عادة لتبدأ المتابعة.";};
  const renderPlanner = () => {const box=$h("hubPlanList");if(!box)return;const arr=safeLocalRead("black_hub_planner",[]).map((p,index)=>({p,index})).sort((a,b)=>(a.p.date+a.p.time).localeCompare(b.p.date+b.p.time));box.replaceChildren();arr.forEach(({p,index:i})=>{const row=document.createElement("div");row.className="hub-record-item";const sp=document.createElement("span");sp.textContent=`${p.date} ${p.time} · ${p.task}${p.details?" — "+p.details:""}`;sp.style.flex="1";const del=document.createElement("button");del.type="button";del.textContent="حذف";del.addEventListener("click",()=>{const a=safeLocalRead("black_hub_planner",[]);a.splice(i,1);safeLocalWrite("black_hub_planner",a);renderPlanner();});row.append(sp,del);box.append(row);});if(!arr.length)box.textContent="لم تضف مواعيد بعد.";};

  const openTool = id => {
    const item=byId(id);if(!item)return;
    pauseRunningTimers();if(recognition){try{recognition.stop();}catch{}recognition=null;}
    if(mediaRecorder?.state==="recording"){try{mediaRecorder.stop();}catch{}}
    activeTool=id;$h("hubToolTitle").textContent=item[1];$h("hubToolDescription").textContent=item[2];body.innerHTML=toolForm(id);workspace.hidden=false;output.replaceChildren();outputValue="";setOut("جاهز. اكتب المدخلات واضغط تشغيل الأداة.");setTimerActionLabel(id==="draw"?"تنزيل الرسم":id==="voice"||id==="screen"?"بدء التسجيل":"تشغيل الأداة");
    if(id==="notes"){const input=$h("hubInput");input.value=localStorage.getItem("black_hub_notes")||"";input.addEventListener("input",()=>{try{localStorage.setItem("black_hub_notes",input.value);}catch{}});}
    if(id==="todo")renderTodos();if(id==="draw")initCanvas();if(id==="expenses")renderExpenses();if(id==="habits")renderHabits();if(id==="planner")renderPlanner();
    if(id==="stopwatch")updateStopwatch();if(id==="calendar")$h("hubMonth").value=String(new Date().getMonth()+1);if(id==="pomodoro")updateTimerText(`${val("hubMinutes")||25}:00`);
    workspace.scrollIntoView({behavior:"smooth",block:"start"});
  };
  const initCanvas = () => {const c=$h("hubCanvas");if(!c)return;const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);let drawing=false;const pos=e=>{const r=c.getBoundingClientRect();return{x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height};};c.addEventListener("pointerdown",e=>{drawing=true;c.setPointerCapture(e.pointerId);const p=pos(e);ctx.beginPath();ctx.moveTo(p.x,p.y);});c.addEventListener("pointermove",e=>{if(!drawing)return;const p=pos(e);ctx.strokeStyle=$h("hubPenColor").value;ctx.lineWidth=Number($h("hubPenSize").value);ctx.lineCap="round";ctx.lineTo(p.x,p.y);ctx.stroke();});c.addEventListener("pointerup",()=>drawing=false);c.addEventListener("pointercancel",()=>drawing=false);$h("hubClearCanvas").addEventListener("click",()=>{ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);});};

  const soloNums = value => String(value??"").split(/[\s,;،]+/).map(x=>Number(x.trim())).filter(Number.isFinite);
  const soloLines = value => String(value??"").split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const soloEscape = value => String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const soloPad = (n,w=2)=>String(n).padStart(w,"0");
  const soloHexBytes = bytes=>[...bytes].map(x=>x.toString(16).padStart(2,"0")).join("");
  const soloRandomBytes = n=>{const a=new Uint8Array(Math.min(4096,Math.max(1,n)));if(!crypto?.getRandomValues)throw Error("مولد عشوائي آمن غير مدعوم في هذا المتصفح");crypto.getRandomValues(a);return a;};
  const soloCsvRows = source => parseCsv(source);
  const soloStats = arr => {if(!arr.length)throw Error("أدخل رقمًا واحدًا على الأقل");const a=[...arr].sort((x,y)=>x-y),sum=arr.reduce((p,c)=>p+c,0),mean=sum/arr.length,med=a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2;return {count:a.length,sum,mean,median:med,min:a[0],max:a.at(-1),range:a.at(-1)-a[0],variance:arr.reduce((p,c)=>p+(c-mean)**2,0)/arr.length};};
  const soloJsonPath=(obj,path)=>String(path||"").replace(/\[(\d+)\]/g,".$1").split(".").filter(Boolean).reduce((v,k)=>v==null?undefined:v[k],obj);
  const soloDeepSort=obj=>Array.isArray(obj)?obj.map(soloDeepSort):obj&&typeof obj==="object"?Object.fromEntries(Object.keys(obj).sort().map(k=>[k,soloDeepSort(obj[k])])):obj;
  const soloFlatten=(obj,prefix="",out={})=>{if(obj&&typeof obj==="object"&&!Array.isArray(obj)){for(const [k,v] of Object.entries(obj))soloFlatten(v,prefix?prefix+"."+k:k,out);}else out[prefix]=obj;return out;};
  const soloRun = async (tool,input,aux="") => {
    const v=tool.variant, lines=soloLines(input), nums=soloNums(input), s=String(input??"");
    const pick=(a,b)=>a[v%a.length]??b;
    switch(tool.group){
      case "arabic":{
        const f=[x=>x.replace(/[أإآٱ]/g,"ا"),x=>x.replace(/[ى]/g,"ي"),x=>x.replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)),x=>x.replace(/[0-9]/g,d=>"٠١٢٣٤٥٦٧٨٩"[Number(d)]),x=>x.replace(/ـ/g,""),x=>x.replace(/[!?]/g,m=>m==="?"?"؟":"!" ).replace(/,/g,"،").replace(/;/g,"؛"),x=>x.replace(/[.,،؛:!?؟()\[\]{}"'«»]/g,""),x=>x.replace(/[\u064B-\u065F\u0670]/g,""),x=>x.replace(/\s*([،؛؟.!])\s*/g,"$1 ").replace(/ {2,}/g," ").trim(),x=>`الحروف العربية: ${(x.match(/[\u0600-\u06FF]/g)||[]).length}\nالكلمات: ${(x.match(/[\p{L}\p{N}]+/gu)||[]).length}\nالحروف غير المسافة: ${[...x.replace(/\s/g,"")].length}`];return f[v](s);}
      case "textlab":{
        const f=[x=>x.toLocaleUpperCase(),x=>x.toLocaleLowerCase(),x=>x.toLocaleLowerCase().replace(/\b\p{L}/gu,c=>c.toLocaleUpperCase()),x=>x.toLocaleLowerCase().replace(/(^|[.!؟?]\s+)(\p{L})/gu,(m,a,b)=>a+b.toLocaleUpperCase()),x=>x.split(/\r?\n/).filter(t=>t.trim()).join("\n"),x=>x.split(/\r?\n/).map(t=>t.trim()).join("\n"),x=>x.split(/\r?\n/).map((t,i)=>`${i+1}. ${t}`).join("\n"),x=>x.split(/\r?\n/).map(t=>"> "+t).join("\n"),x=>x.split(/\r?\n/).map(t=>t+" ✓").join("\n"),x=>x.split(/\r?\n/).reverse().join("\n")];return f[v](s);}
      case "lists":{
        const a=lines;const f=[()=>[...new Set(a)].join("\n"),()=>[...a].sort((x,y)=>x.localeCompare(y,"ar",{numeric:true})).join("\n"),()=>[...a].sort((x,y)=>(Number(x)-Number(y))).join("\n"),()=>[...a].reverse().join("\n"),()=>s.split(/[,،;؛]+/).map(x=>x.trim()).filter(Boolean).join("\n"),()=>a.join("، "),()=>a.map(x=>"• "+x).join("\n"),()=>a.map((x,i)=>`${i+1}. ${x}`).join("\n"),()=>{const c=new Map();a.forEach(x=>c.set(x,(c.get(x)||0)+1));return [...c].filter(x=>x[1]>1).map(x=>`${x[0]} × ${x[1]}`).join("\n")||"لا توجد عناصر مكررة.";},()=>a.map((x,i)=>`${i+1}. ${x}\t${a[i+1]||""}`).filter((x,i)=>i%2===0).join("\n")];return f[v]();}
      case "writing":{
        const subject=lines[0]||"الموضوع";const bullets=lines.map(x=>"- "+x).join("\n")||"- [أضف النقاط هنا]";const f=[()=>`الموضوع: ${subject}\n\nالسادة/ ${aux||"الفريق المختص"}\nتحية طيبة وبعد،\n\n${s}\n\nوتفضلوا بقبول فائق الاحترام.`,()=>`الموضوع: متابعة ${subject}\n\nمرحبًا،\nأتابع معكم بخصوص ${subject}.\n${s}\n\nشكرًا لوقتكم.`,()=>`# محضر اجتماع: ${subject}\n\nالتاريخ: ${new Date().toLocaleDateString("ar-EG")}\nالحضور: [الأسماء]\n\n## النقاط\n${bullets}\n\n## القرارات\n- [القرار]\n\n## الإجراءات التالية\n- [المسؤول] — [الموعد]`,()=>lines.map(x=>"• "+x).slice(0,8).join("\n")||s.slice(0,500),()=>lines.map((x,i)=>`${i+1}. ${x}\n   - التفاصيل: \n   - المسؤول: \n   - الموعد:`).join("\n\n"),()=>subject.replace(/[.!؟?]+$/g,"").slice(0,90),()=>`الاسم: ${aux||"[اسمك]"}\nالمسمى: [المسمى الوظيفي]\nالبريد: [البريد المهني]\nالهاتف: [اختياري]\nالموقع: [اختياري]`,()=>lines.map(x=>`[ ] ${x}`).join("\n"),()=>lines.map(x=>`س: ${x}\nج: [اكتب الإجابة هنا]`).join("\n\n"),()=>lines.map((x,i)=>`${i+1}. ${x}\n   المسؤول: [اسم]\n   الأولوية: [عالية/متوسطة/منخفضة]\n   الحالة: [لم يبدأ]`).join("\n\n")];return f[v]();}
      case "jsonlab":{
        const obj=v===7?null:JSON.parse(s);const f=[()=>JSON.stringify(obj,null,2),()=>JSON.stringify(obj),()=>Object.keys(soloFlatten(obj)).join("\n"),()=>JSON.stringify(soloFlatten(obj),null,2),()=>JSON.stringify(soloDeepSort(obj),null,2),()=>{if(!Array.isArray(obj))throw Error("أدخل مصفوفة JSON");return JSON.stringify([...new Map(obj.map(x=>[JSON.stringify(x),x])).values()],null,2);},()=>{const arr=Array.isArray(obj)?obj:Object.entries(obj).map(([key,value])=>({key,value}));return arr.map(x=>typeof x==="object"?Object.entries(x).map(([k,val])=>`${k}: ${val}`).join(" | "):String(x)).join("\n");},()=>{const p=s.split(/\n---\n/);if(p.length<2)throw Error("ضع JSON الأول ثم سطر --- ثم JSON الثاني");const a=JSON.parse(p[0]),b=JSON.parse(p.slice(1).join("\n---\n"));return JSON.stringify({firstOnly:Object.keys(soloFlatten(a)).filter(k=>!(k in soloFlatten(b))),secondOnly:Object.keys(soloFlatten(b)).filter(k=>!(k in soloFlatten(a))),equal:JSON.stringify(soloDeepSort(a))===JSON.stringify(soloDeepSort(b))},null,2);},()=>Object.keys(soloFlatten(obj)).map(k=>k+" = "+JSON.stringify(soloJsonPath(obj,k))).join("\n"),()=>{if(!Array.isArray(obj))throw Error("أدخل مصفوفة JSON");const key=String(aux||"");return JSON.stringify(key?obj.filter(x=>JSON.stringify(x).includes(key)):obj.filter(x=>x!==null),null,2);}];return f[v]();}
      case "csvlab":{
        const rows=soloCsvRows(s);if(!rows.length)throw Error("أدخل بيانات CSV");const f=[()=>["| "+rows[0].join(" | ")+" |","| "+rows[0].map(()=>"---").join(" | ")+" |",...rows.slice(1).map(r=>"| "+r.join(" | ")+" |")].join("\n"),()=>rows.map(r=>r.join("\t")).join("\n"),()=>`الصفوف: ${Math.max(0,rows.length-1)}\nالأعمدة: ${Math.max(...rows.map(r=>r.length))}`,()=>JSON.stringify(rows[0].map((_,i)=>rows.map(r=>r[i]??"")),null,2),()=>{const max=Math.max(...rows.map(r=>r.length));return rows.map(r=>Array.from({length:max},(_,i)=>r[i]??"").join(",")).join("\n");},()=>rows.filter(r=>r.some(x=>String(x).trim())).map(r=>r.join(",")).join("\n"),()=>JSON.stringify(rows.slice(1).map(r=>Object.fromEntries(rows[0].map((h,i)=>[h,r[i]??""]))),null,2),()=>{const a=JSON.parse(s);if(!Array.isArray(a))throw Error("أدخل مصفوفة كائنات JSON");const h=[...new Set(a.flatMap(x=>Object.keys(x||{})))];return [h.join(","),...a.map(x=>h.map(k=>JSON.stringify(x?.[k]??"")).join(","))].join("\n");},()=>{const h=rows[0],out=[];h.forEach((name,i)=>{const a=rows.slice(1).map(r=>Number(String(r[i]??"").replace(/,/g,""))).filter(Number.isFinite);if(a.length)out.push(`${name}: مجموع ${a.reduce((p,c)=>p+c,0)} · متوسط ${(a.reduce((p,c)=>p+c,0)/a.length).toFixed(2)}`);});return out.join("\n")||"لا توجد أعمدة رقمية";},()=>{const seen=new Set();return rows.filter(r=>{const k=JSON.stringify(r);if(seen.has(k))return false;seen.add(k);return true;}).map(r=>r.join(",")).join("\n");}];return f[v]();}
      case "validation":{
        const patterns=[/^[^\s@]+@[^\s@]+\.[^\s@]+$/,/^https?:\/\/.+/i,/^\+?[\d\s().-]{7,20}$/,/^\d{4}-\d{2}-\d{2}$/,/^(?:\d{1,3}\.){3}\d{1,3}$/,/^[\p{L}\p{N}_-]{3,24}$/u,/^[a-z0-9]+(?:-[a-z0-9]+)*$/i,/^#?(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i];if(v<8){const ok=patterns[v].test(s.trim());return `${ok?"✓ صالح مبدئيًا":"✗ غير مطابق"}\nالقيمة: ${s}\nملاحظة: هذا فحص تنسيق محلي وليس تحققًا من وجود الخدمة أو ملكية الحساب.`;}if(v===8){try{JSON.parse(s);return "✓ JSON صالح نحويًا.";}catch(e){return "✗ JSON غير صالح: "+e.message;}}return nums.map(n=>`${n}: ${Number.isFinite(n)?"رقم صالح":"غير صالح"}`).join("\n")||"أدخل أرقامًا.";}
      case "encoding":{
        const b64=x=>btoa(unescape(encodeURIComponent(x)));const unb64=x=>decodeURIComponent(escape(atob(x.trim())));const enc=x=>encodeURIComponent(x);const dec=x=>decodeURIComponent(x);const html=x=>x.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));const unhtml=x=>{const el=document.createElement("textarea");el.innerHTML=x;return el.value;};const f=[()=>b64(s),()=>unb64(s),()=>enc(s),()=>dec(s),()=>html(s),()=>unhtml(s),()=>[...s].map(c=>"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0")).join(""),()=>[...new TextEncoder().encode(s)].map(b=>b.toString(2).padStart(8,"0")).join(" "),()=>[...new TextEncoder().encode(s)].map(b=>b.toString(16).padStart(2,"0")).join(" "),()=>{const h=s.replace(/\s+/g,"");if(!/^(?:[0-9a-f]{2})*$/i.test(h))throw Error("Hex غير صالح؛ استخدم أزواجًا من الأرقام السداسية");return new TextDecoder().decode(new Uint8Array(h.match(/../g)?.map(x=>parseInt(x,16))||[]));}];return f[v]();}
      case "urls":{
        const urls=[...s.matchAll(/https?:\/\/[^\s<>'"،]+/gi)].map(m=>m[0]);const u=()=>new URL(s.trim());const f=[()=>{const x=u();return `البروتوكول: ${x.protocol}\nالنطاق: ${x.hostname}\nالمنفذ: ${x.port||"افتراضي"}\nالمسار: ${x.pathname}\nالمعاملات: ${x.search}\nالهاش: ${x.hash}`;},()=>{const x=u();return [...x.searchParams].map(([k,val])=>`${k} = ${val}`).join("\n")||"لا توجد معاملات";},()=>{const x=u();[...x.searchParams.keys()].filter(k=>/^utm_|^fbclid$|^gclid$/i.test(k)).forEach(k=>x.searchParams.delete(k));return x.toString();},()=>{const x=u();x.searchParams.set("utm_source",aux||"blackchat");x.searchParams.set("utm_medium","social");x.searchParams.set("utm_campaign","campaign");return x.toString();},()=>urls.join("\n")||"لم يتم العثور على روابط",()=>{const x=u();x.hostname=x.hostname.toLowerCase();x.hash="";return x.toString();},()=>{const x=u();return `البروتوكول ${x.protocol}\n${x.protocol==="https:"?"✓ اتصال مشفر بالنقل":"⚠ الرابط لا يستخدم HTTPS"}`;},()=>"User-agent: *\nDisallow: /private/\nAllow: /\nSitemap: https://example.com/sitemap.xml",()=>{const links=s.split(/\r?\n/).map(x=>x.trim()).filter(x=>/^https?:\/\//i.test(x));if(!links.length)throw Error("أدخل رابطًا كاملًا في كل سطر");return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${links.map(x=>`  <url><loc>${soloEscape(x)}</loc></url>`).join("\n")}\n</urlset>`;},()=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")];return f[v]();}
      case "htmltools":{
        const f=[()=>soloEscape(s),()=>{const el=document.createElement("textarea");el.innerHTML=s;return el.value;},()=>s.replace(/<script[\s\S]*?<\/script>/gi,"").replace(/<style[\s\S]*?<\/style>/gi,"").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim(),()=>{const c={};for(const m of s.matchAll(/<([a-z][\w-]*)\b/gi))c[m[1].toLowerCase()]=(c[m[1].toLowerCase()]||0)+1;return Object.entries(c).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`${k}: ${n}`).join("\n");},()=>[...s.matchAll(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi)].map(m=>m[1].replace(/<[^>]+>/g,"").trim()).join("\n"),()=>[...s.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)].map(m=>`${m[2].replace(/<[^>]+>/g,"").trim()} → ${m[1]}`).join("\n"),()=>[...s.matchAll(/<img\b[^>]*src=["']([^"']+)["'][^>]*>/gi)].map(m=>m[1]).join("\n"),()=>[...s.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi)].map(m=>`<li><a href="${soloEscape(m[1])}">${soloEscape(m[1])}</a></li>`).join("\n"),()=>s.split(/\r?\n/).filter(Boolean).map(x=>`<p>${soloEscape(x)}</p>`).join("\n"),()=>`<!doctype html>\n<html lang="ar" dir="rtl">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${soloEscape(aux||"صفحة جديدة")}</title></head>\n<body>\n<main>\n${s.split(/\r?\n/).filter(Boolean).map(x=>`<p>${soloEscape(x)}</p>`).join("\n")}\n</main>\n</body>\n</html>`];return f[v]();}
      case "csslab":{
        const x=aux||"12";const f=[()=>`.container {\n  display: flex;\n  flex-direction: row;\n  justify-content: center;\n  align-items: center;\n  gap: ${Math.max(0,Number(x)||12)}px;\n  flex-wrap: wrap;\n}`,()=>`.grid {\n  display: grid;\n  grid-template-columns: repeat(${Math.max(1,Number(x)||3)}, minmax(0, 1fr));\n  gap: 12px;\n}`,()=>`@media (max-width: ${Math.max(320,Number(x)||768)}px) {\n  .container { flex-direction: column; }\n}`,()=>`:root {\n  --color-primary: #d6ad55;\n  --color-bg: #08090c;\n  --color-panel: #171a20;\n  --space-unit: 4px;\n}`,()=>`background: linear-gradient(135deg, ${s||"#111827"}, ${x||"#d6ad55"});`,()=>`box-shadow: 0 ${Number(x)||8}px ${Math.max(0,(Number(x)||8)*3)}px rgba(0,0,0,.22);`,()=>`font-size: clamp(14px, 2vw, ${Math.max(16,Number(x)||32)}px);`,()=>`.button { padding: 10px 16px; border: 1px solid #d6ad55; border-radius: 10px; background: #171a20; color: #fff; cursor: pointer; }\n.button:hover { transform: translateY(-1px); }`,()=>`*, *::before, *::after { box-sizing: border-box; }\nhtml { text-size-adjust: 100%; }\nbody { margin: 0; min-height: 100vh; }\nimg, video { max-width: 100%; height: auto; }`,()=>`.card { padding: 16px; border: 1px solid #30343d; border-radius: 14px; background: #171a20; color: #f4f1e9; }\n.card__title { margin: 0 0 8px; font-size: 1.1rem; }`];return f[v]();}
      case "jslab":{
        const name=(s.trim().match(/[A-Za-z_$][\w$]*/)||["handleAction"])[0];const f=[()=>`function ${name}(...args) {\n  // TODO: implement ${name}\n  return args;\n}`,()=>`async function ${name}(...args) {\n  try {\n    // TODO: implement asynchronous work\n    return args;\n  } catch (error) {\n    console.error("${name} failed:", error);\n    throw error;\n  }\n}`,()=>`document.addEventListener("click", (event) => {\n  const button = event.target.closest("[data-action='${name}']");\n  if (!button) return;\n  // Handle the action here\n});`,()=>`async function fetchData(url, options = {}) {\n  const response = await fetch(url, { ...options, headers: { Accept: "application/json", ...(options.headers || {}) } });\n  if (!response.ok) throw new Error("HTTP " + response.status);\n  return response.json();\n}`,()=>`try {\n  // Add the operation here\n} catch (error) {\n  console.error(error);\n  // Present a safe message to the user\n}`,()=>`function debounce(fn, delay = 250) {\n  let timer;\n  return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), delay); };\n}`,()=>`function throttle(fn, delay = 250) {\n  let last = 0;\n  return (...args) => { const now = Date.now(); if (now - last < delay) return; last = now; return fn(...args); };\n}`,()=>`function save${name[0].toUpperCase()+name.slice(1)}(value) { localStorage.setItem("${name}", JSON.stringify(value)); }\nfunction load${name[0].toUpperCase()+name.slice(1)}(fallback = null) { try { return JSON.parse(localStorage.getItem("${name}") || "null") ?? fallback; } catch { return fallback; } }`,()=>`function downloadJSON(data, filename = "data.json") {\n  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });\n  const url = URL.createObjectURL(blob);\n  const a = document.createElement("a"); a.href = url; a.download = filename; a.click();\n  URL.revokeObjectURL(url);\n}`,()=>`function validate${name[0].toUpperCase()+name.slice(1)}(value) {\n  if (typeof value !== "string" || !value.trim()) return { valid: false, reason: "Required" };\n  return { valid: true, value: value.trim() };\n}`];return f[v]();}
      case "regexlab":{
        const patterns=[/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,/https?:\/\/[^\s<>'"]+/gi,/(?<!\w)\+?\d[\d ()-]{6,}\d(?!\w)/g,/(?<!\d)\d{4}-\d{2}-\d{2}(?!\d)/g,/(?:^|\s)#[\p{L}\p{N}_]+/gu,/@[\p{L}\p{N}_]+/gu,/\p{Script=Arabic}+/gu,/ {2,}/g, new RegExp((aux||"[\\p{L}]{3,}").replace(/[\n\r]/g,""),"gu"),/[^\s,;]+/g];const matches=s.match(patterns[v])||[];return matches.length?matches.join("\n"):`لا توجد مطابقات (${matches.length}).`;}
      case "security":{
        const f=[()=>soloHexBytes(soloRandomBytes(Math.min(128,Math.max(8,Number(aux)||24)))),()=>soloHexBytes(soloRandomBytes(Math.min(128,Math.max(8,Number(aux)||24)))),()=>{const a=soloRandomBytes(Math.min(128,Math.max(16,Number(aux)||32)));return btoa(String.fromCharCode(...a)).replace(/[+/=]/g,c=>({"+":"-","/":"_","=":""}[c]));},()=>{const x=s||aux;let pool=0;if(/[a-z]/.test(x))pool+=26;if(/[A-Z]/.test(x))pool+=26;if(/\d/.test(x))pool+=10;if(/[^A-Za-z0-9]/.test(x))pool+=32;const bits=x.length*Math.log2(Math.max(pool,1));return `الطول: ${x.length}\nمجموعات الرموز: ${pool}\nتقدير إنتروبيا تقريبي: ${bits.toFixed(1)} بت\nالتقييم: ${bits>=80?"قوية مبدئيًا":bits>=50?"متوسطة":"ضعيفة"}\nلا يمكن لهذا التقدير إثبات أن كلمة المرور لم تُسرّب.`;},()=>s.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,m=>m.slice(0,2)+"***@"+m.split("@")[1]),()=>s.replace(/\+?\d[\d ()-]{6,}\d/g,m=>m.slice(0,3)+"••••"+m.slice(-2)),()=>s.normalize("NFKC").replace(/[\\/:*?"<>|\x00-\x1F]/g,"_").replace(/\s+/g,"-").replace(/\.{2,}/g,".").replace(/^\.+|\.+$/g,"").slice(0,120),()=>Array.from({length:Math.min(100,Math.max(1,Number(aux)||5))},()=>crypto.randomUUID()).join("\n"),()=>`Content-Security-Policy: default-src 'self'; img-src 'self' data: https:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'`,()=>`Referrer-Policy: strict-origin-when-cross-origin\nX-Content-Type-Options: nosniff\nX-Frame-Options: DENY\nPermissions-Policy: camera=(), microphone=(), geolocation=()`];return f[v]();}
      case "numbers":{
        const a=nums;const gcd=(x,y)=>y?gcd(y,x%y):Math.abs(x);const f=[()=>String(a.reduce((p,c)=>p+c,0)),()=>String(a.reduce((p,c)=>p+c,0)/a.length),()=>{const b=[...a].sort((x,y)=>x-y);return String(b.length%2?b[(b.length-1)/2]:(b[b.length/2-1]+b[b.length/2])/2);},()=>`الأصغر: ${Math.min(...a)}\nالأكبر: ${Math.max(...a)}`,()=>`زوجية: ${a.filter(x=>Number.isInteger(x)&&x%2===0).join(", ")}\nفردية: ${a.filter(x=>Number.isInteger(x)&&Math.abs(x%2)===1).join(", ")}`,()=>a.filter(x=>Number.isInteger(x)&&x>1&&Array.from({length:Math.floor(Math.sqrt(x))-1},(_,i)=>i+2).every(d=>x%d!==0)).join(", "),()=>{if(a.length<2)throw Error("أدخل رقمين صحيحين على الأقل");return `GCD: ${a.map(Math.trunc).reduce(gcd)}\nLCM: ${a.map(Math.trunc).reduce((x,y)=>Math.abs(x*y)/gcd(x,y),1)}`;},()=>String(a.map(Math.trunc).reduce(gcd)),()=>String(a.map(Math.trunc).reduce((x,y)=>Math.abs(x*y)/gcd(x,y),1)),()=>[...a].sort((x,y)=>x-y).join("\n")];if(!a.length)throw Error("أدخل أرقامًا مفصولة بفواصل");return f[v]();}
      case "percent":{
        const [a=0,b=0,c=0]=nums;const f=[()=>b?`${(a/b*100).toFixed(2)}%`:(()=>{throw Error("أدخل الجزء ثم الإجمالي");})(),()=>`${a} من ${b} = ${(a*b/100).toFixed(2)}`,()=>b?`${(((b-a)/a)*100).toFixed(2)}% تغير`:(()=>{throw Error("أدخل القيمة القديمة ثم الجديدة");})(),()=>`السعر بعد الخصم: ${(a*(1-b/100)).toFixed(2)}\nقيمة الخصم: ${(a*b/100).toFixed(2)}`,()=>`القيمة بعد الزيادة: ${(a*(1+b/100)).toFixed(2)}`,()=>`القيمة مع الضريبة: ${(a*(1+b/100)).toFixed(2)}\nالضريبة: ${(a*b/100).toFixed(2)}`,()=>`نصيب الفرد: ${(a/Math.max(1,b)).toFixed(2)} لكل ${b}`,()=>`القيمة المتناسبة: ${(a*b/Math.max(c,1)).toFixed(2)}`,()=>`النسبة الأولى: ${a}\nالنسبة الثانية: ${b}\nالفرق: ${Math.abs(a-b)}\nالأكبر: ${Math.max(a,b)}`,()=>`الربح: ${(b-a).toFixed(2)}\nالهامش من سعر البيع: ${b?((b-a)/b*100).toFixed(2):"غير معرف"}%`];return f[v]();}
      case "statistics":{
        const a=nums,st=soloStats(a),sorted=[...a].sort((x,y)=>x-y);const f=[()=>Object.entries(st).map(([k,val])=>`${k}: ${val}`).join("\n"),()=>`الانحراف المعياري: ${Math.sqrt(st.variance).toFixed(4)}`,()=>`المدى: ${st.range}\nالربع الأول: ${sorted[Math.floor((sorted.length-1)*.25)]}\nالربع الثالث: ${sorted[Math.floor((sorted.length-1)*.75)]}`,()=>{const m=new Map();a.forEach(x=>m.set(x,(m.get(x)||0)+1));return [...m].sort((x,y)=>y[1]-x[1]).map(([k,n])=>`${k}: ${n}`).join("\n");},()=>{const m=new Map();a.forEach(x=>m.set(x,(m.get(x)||0)+1));return [...m].map(([k,n])=>`${k}: ${(n/a.length*100).toFixed(1)}%`).join("\n");},()=>{let sum=0;return a.map(x=>sum+=x).join("\n");},()=>{const w=Math.max(1,Math.floor(Number(aux)||3));return a.map((_,i)=>i+w<=a.length?(a.slice(i,i+w).reduce((p,c)=>p+c,0)/w).toFixed(2):null).filter(x=>x!==null).join("\n");},()=>sorted.map((x,i)=>`${i+1}. ${x} (${((i+1)/a.length*100).toFixed(1)}%)`).join("\n"),()=>{const min=Math.min(...a),max=Math.max(...a);return a.map(x=>max===min?0:((x-min)/(max-min)).toFixed(4)).join("\n");},()=>{const min=Math.min(...a),max=Math.max(...a),bins=Array.from({length:10},()=>0);a.forEach(x=>bins[Math.min(9,Math.floor((x-min)/(max-min||1)*10))]++);return bins.map((n,i)=>`${i}: ${"█".repeat(n)} (${n})`).join("\n");}];return f[v]();}
      case "geometry":{
        const [a=0,b=0,c=0,d=0]=nums;const pi=Math.PI;const f=[()=>`المساحة: ${a*b}\nالمحيط: ${2*(a+b)}`,()=>`المساحة: ${(pi*a*a).toFixed(3)}\nالمحيط: ${(2*pi*a).toFixed(3)}`,()=>`المساحة: ${(a*b/2).toFixed(3)} (قاعدة × ارتفاع ÷ 2)`,()=>`الوتر: ${Math.sqrt(a*a+b*b).toFixed(4)}`,()=>`الحجم: ${(pi*a*a*b).toFixed(3)}\nالمساحة الكلية: ${(2*pi*a*(a+b)).toFixed(3)}`,()=>`الحجم: ${(4/3*pi*a**3).toFixed(3)}\nالمساحة: ${(4*pi*a*a).toFixed(3)}`,()=>`المسافة: ${Math.hypot(c-a,d-b).toFixed(4)} (للنقطتين x1,y1,x2,y2 أدخلها بهذا الترتيب)`,()=>`راديان: ${(a*pi/180).toFixed(6)}\nدرجات: ${(a*180/pi).toFixed(4)}`,()=>`sin: ${Math.sin(a*pi/180).toFixed(5)}\ncos: ${Math.cos(a*pi/180).toFixed(5)}\ntan: ${Math.tan(a*pi/180).toFixed(5)}`,()=>`المساحة: ${((a+b)*c/2).toFixed(3)}\nالمتوسط: ${(a+b)/2}`];return f[v]();}
      case "dates":{
        const d=new Date(s.trim()+"T12:00:00");if(Number.isNaN(d.getTime()))throw Error("أدخل تاريخًا بصيغة YYYY-MM-DD");const f=[()=>{d.setDate(d.getDate()+(Number(aux)||0));return d.toISOString().slice(0,10);},()=>{d.setDate(d.getDate()-(Number(aux)||0));return d.toISOString().slice(0,10);},()=>{const p=String(aux).split(/[ ,;]+/),e=new Date((p[0]||"")+"T12:00:00");if(Number.isNaN(e.getTime()))throw Error("اكتب تاريخًا ثانيًا في خانة القيمة المساعدة");return `${Math.abs(Math.round((e-d)/86400000))} يوم`;},()=>d.toLocaleDateString("ar-EG",{weekday:"long"}),()=>String(new Date(d.getFullYear(),d.getMonth()+1,0).getDate()),()=>String(new Date(d.getFullYear(),1,29).getDate()===29),()=>Array.from({length:Math.min(366,Math.max(1,Number(aux)||7))},(_,i)=>{const x=new Date(d);x.setDate(x.getDate()+i);return x.toISOString().slice(0,10);}).join("\n"),()=>d.toISOString(),()=>String(Math.ceil((((d-new Date(d.getFullYear(),0,1))/86400000)+new Date(d.getFullYear(),0,1).getDay()+1)/7)),()=>{const now=new Date(),birth=d;let age=now.getFullYear()-birth.getFullYear();if(now<new Date(now.getFullYear(),birth.getMonth(),birth.getDate()))age--;return `العمر التقريبي: ${age} سنة`; }];return f[v]();}
      case "time":{
        const parse=t=>{const p=String(t).trim().split(":").map(Number);if(p.some(x=>!Number.isFinite(x)))throw Error("صيغة الوقت غير صحيحة");return p.reduce((n,x)=>n*60+x,0);};const fmt=n=>{n=Math.max(0,Math.floor(n));return [Math.floor(n/3600),Math.floor(n%3600/60),n%60].map(x=>soloPad(x)).join(":");};const f=[()=>fmt(Number(s)||0),()=>`${(Number(s)/60).toFixed(2)} دقيقة = ${(Number(s)/3600).toFixed(3)} ساعة`,()=>fmt(s.split(/\s*\+\s*/).reduce((n,x)=>n+parse(x),0)),()=>fmt(Math.max(0,parse(s.split(/\s*-\s*/)[0])-parse(s.split(/\s*-\s*/)[1]||"00:00"))),()=>{const [h,m]=s.split(":").map(Number);const d=new Date();d.setHours(h||0,(m||0)+(Number(aux)||0),0,0);return d.toLocaleTimeString("ar-EG");},()=>{const [h,m]=s.split(":").map(Number);return `${soloPad((h%12)||12)}:${soloPad(m||0)} ${h>=12?"PM":"AM"}`;},()=>{const [h,m]=s.split(":").map(Number);return `${soloPad(h%24)}:${soloPad(m||0)}`;},()=>{const d=new Date();const [h,m]=s.split(":").map(Number);d.setHours(h||0,(m||0)+(Number(aux)||0),0,0);return d.toLocaleTimeString("ar-EG");},()=>`${(Number(s)/1000).toFixed(3)} ثانية`,()=>{const start=parse(s),count=Math.min(48,Math.max(1,Number(aux)||5));return Array.from({length:count},(_,i)=>fmt(start+i*3600)).join("\n");}];return f[v]();}
      case "units":{
        const n=Number(s);if(!Number.isFinite(n))throw Error("أدخل قيمة رقمية");const f=[()=>`${n} متر = ${n*100} سم = ${n*1000} مم = ${(n/1000).toFixed(6)} كم`,()=>`${n} كجم = ${n*1000} جم = ${(n*2.20462262).toFixed(4)} رطل`,()=>`${n} لتر = ${n*1000} مل = ${(n*0.264172).toFixed(4)} جالون أمريكي`,()=>`${n} م² = ${n*10000} سم² = ${(n/10000).toFixed(6)} هكتار`,()=>`${n} م/ث = ${(n*3.6).toFixed(4)} كم/س = ${(n*2.23694).toFixed(4)} ميل/س`,()=>`${n}°C = ${(n*9/5+32).toFixed(2)}°F = ${(n+273.15).toFixed(2)}K`,()=>`${n} بار = ${(n*100).toFixed(3)} كيلوباسكال = ${(n*14.5038).toFixed(3)} PSI`,()=>`${n} MB = ${(n*1000).toFixed(0)} KB = ${(n/1000).toFixed(4)} GB (نظام عشري)`,()=>`${n} kWh = ${(n*3.6).toFixed(4)} MJ = ${(n*3412.142).toFixed(2)} BTU`,()=>`${n} kW = ${(n*1000).toFixed(2)} W = ${(n*1.34102).toFixed(4)} hp`];return f[v]();}
      case "physics":{
        const [a=0,b=0,c=0]=nums;const f=[()=>`السرعة: ${(a/Math.max(b,1e-12)).toFixed(4)} وحدة/ث\nالمسافة: ${a} وحدة\nالزمن: ${b} ثانية`,()=>`الكثافة: ${(a/Math.max(b,1e-12)).toFixed(5)} (الكتلة ÷ الحجم)`,()=>`القوة: ${(a*b).toFixed(4)} نيوتن (الكتلة × التسارع)`,()=>`الشغل: ${(a*b).toFixed(4)} جول\nالطاقة الحركية: ${(0.5*a*b*b).toFixed(4)} جول`,()=>`القدرة: ${(a/Math.max(b,1e-12)).toFixed(4)} واط`,()=>`الضغط: ${(a/Math.max(b,1e-12)).toFixed(4)} باسكال`,()=>`الطاقة الحركية: ${(0.5*a*b*b).toFixed(4)} جول`,()=>`طاقة الوضع: ${(a*b*c).toFixed(4)} جول`,()=>`الجهد: ${(a*b).toFixed(4)} فولت\nالتيار: ${(a/Math.max(b,1e-12)).toFixed(4)} أمبير`,()=>`التردد: ${(1/Math.max(a,1e-12)).toFixed(4)} Hz\nالزمن الدوري: ${a} ثانية`];return f[v]();}
      case "budget":{
        const items=lines.map(x=>{const p=x.split(/[:،,]/);return {name:p[0],value:Number(p[1])};}).filter(x=>Number.isFinite(x.value));const a=nums;const total=items.reduce((p,c)=>p+c.value,0);const f=[()=>`الدخل: ${a[0]||0}\nالمصروف: ${a[1]||0}\nالصافي: ${(a[0]||0)-(a[1]||0)}`,()=>`نسبة الادخار: ${a[0]?((a[0]-a[1])/a[0]*100).toFixed(2):0}%`,()=>items.map(x=>`${x.name}: ${x.value} (${total?(x.value/total*100).toFixed(1):0}%)`).join("\n"),()=>items.sort((x,y)=>y.value-x.value).map(x=>`${x.name}: ${x.value}`).join("\n"),()=>`الفرق بين الدخل والمصروف: ${(a[0]||0)-(a[1]||0)}`,()=>`اليومي: ${((a[0]||0)/7).toFixed(2)}\nالأسبوعي: ${a[0]||0}\nالشهر التقريبي: ${(a[0]||0)*4.345}`,()=>`الهدف: ${a[0]||0}\nالادخار الشهري: ${a[1]||0}\nالمدة بالأشهر: ${Math.ceil((a[0]||0)/Math.max(1,a[1]||0))}`,()=>`الرصيد المتوقع: ${(a[0]||0)-(a[1]||0)}`,()=>items.sort((x,y)=>y.value-x.value).slice(0,5).map((x,i)=>`${i+1}. ${x.name}: ${x.value}`).join("\n"),()=>"| البند | المبلغ | النسبة |\n|---|---:|---:|\n"+items.map(x=>`| ${x.name} | ${x.value} | ${total?(x.value/total*100).toFixed(1):0}% |`).join("\n")];return f[v]();}
      case "money":{
        const [a=0,b=0,c=0]=nums;const f=[()=>`الفائدة البسيطة: ${(a*b*c/100).toFixed(2)}\nالإجمالي: ${(a+a*b*c/100).toFixed(2)}`,()=>`الإجمالي بالفائدة المركبة: ${(a*Math.pow(1+b/100,c)).toFixed(2)}\nالفائدة: ${(a*Math.pow(1+b/100,c)-a).toFixed(2)}`,()=>{const r=b/1200,n=c;const p=r? a*r/(1-Math.pow(1+r,-n)):a/Math.max(1,n);return `القسط الشهري التقريبي: ${p.toFixed(2)}\nإجمالي المدفوعات: ${(p*n).toFixed(2)}`;},()=>`حصة كل شخص: ${(a/Math.max(1,b)).toFixed(2)}\nعدد الأشخاص: ${b}`,()=>`الضريبة: ${(a*b/100).toFixed(2)}\nالمبلغ مع الضريبة: ${(a*(1+b/100)).toFixed(2)}`,()=>`المبلغ قبل الضريبة: ${(a/(1+b/100)).toFixed(2)}\nالضريبة المضمنة: ${(a-a/(1+b/100)).toFixed(2)}`,()=>`الإجمالي: ${(nums.reduce((p,c)=>p+c,0)).toFixed(2)}`,()=>`الربح/الخسارة: ${(b-a).toFixed(2)}\nالنسبة: ${a?((b-a)/a*100).toFixed(2):"غير متاح"}%`,()=>`سعر البيع المطلوب: ${(a*(1+b/100)).toFixed(2)}`,()=>`المبلغ بعد التحويل اليدوي: ${(a*b).toFixed(2)}\nسعر التحويل المدخل: ${b}`];return f[v]();}
      case "business":{
        const items=lines;const f=[()=>`فاتورة رقم: ${aux||"INV-001"}\nالتاريخ: ${new Date().toLocaleDateString("ar-EG")}\nالعميل: [اسم العميل]\n\nالبنود:\n${items.map((x,i)=>`${i+1}. ${x}`).join("\n")}\n\nالإجمالي: [أدخل الإجمالي]\nحالة الدفع: [مدفوع/غير مدفوع]`,()=>`عرض سعر: ${aux||"عنوان العرض"}\nالتاريخ: ${new Date().toLocaleDateString("ar-EG")}\n${items.map(x=>"- "+x).join("\n")}\nالصلاحية: [عدد الأيام]\nالإجمالي: [القيمة]`,()=>`أمر شراء\nالجهة: [اسم الجهة]\n${items.map((x,i)=>`${i+1}. ${x} — الكمية: [ ] — السعر: [ ]`).join("\n")}\nالاعتماد: [الاسم والتوقيع]`,()=>`إيصال استلام\nاستلمنا من: [الاسم]\nمبلغ: [القيمة]\nعن: ${s||"[سبب الاستلام]"}\nالتاريخ: ${new Date().toLocaleDateString("ar-EG")}\nالتوقيع: [ ]`,()=>items.map(x=>`[ ] ${x} | الكمية: [ ] | الحد الأدنى: [ ]`).join("\n"),()=>{const n=nums;return `عدد الأصناف: ${n.length}\nإجمالي الوحدات: ${n.reduce((p,c)=>p+c,0)}\nمتوسط الكمية: ${n.length?(n.reduce((p,c)=>p+c,0)/n.length).toFixed(2):0}`;},()=>`متابعة العميل\nالاسم: [ ]\nوسيلة التواصل: [ ]\nالطلب: ${s}\nآخر تواصل: [ ]\nالخطوة التالية: [ ]`,()=>`تقرير المبيعات\nالفترة: ${aux||"[الفترة]"}\n${items.map(x=>"- "+x).join("\n")}\nالإجمالي: [ ]\nالملاحظات: [ ]`,()=>`طلب خدمة\nالخدمة المطلوبة: ${s}\nالأولوية: [ ]\nالموعد المطلوب: [ ]\nبيانات التواصل: [ ]`,()=>`سياسة الاسترجاع\n- مدة طلب الاسترجاع: [حدد المدة]\n- حالة المنتج: [حدد الشروط]\n- إثبات الشراء: مطلوب\n- طريقة إعادة المبلغ: [حدد الطريقة]\n- الاستثناءات: [وضحها]`];return f[v]();}
      case "study":{
        const f=[()=>`# ${lines[0]||"الموضوع"}\n\n${lines.slice(1).map((x,i)=>`## ${i+1}. ${x}\n- شرح: \n- مثال: \n- سؤال مراجعة: `).join("\n")}`,()=>`| الملاحظات | الأسئلة | الملخص |\n|---|---|---|\n| ${s.replace(/\r?\n/g," ")} | [ما السؤال؟] | [الخلاصة] |`,()=>lines.map((x,i)=>`${i+1}. ${x}\n   جلسة: 25 دقيقة · راحة: 5 دقائق`).join("\n"),()=>lines.map((x,i)=>`اليوم ${i+1}: ${x} — مراجعة قصيرة`).join("\n"),()=>lines.map(x=>`## ${x}\n${x} — [أضف الشرح هنا]`).join("\n\n"),()=>lines.map((x,i)=>`الوحدة ${i+1}: ${x}\nالمخرجات: [ ]`).join("\n\n"),()=>[...new Set((s.match(/[\p{L}]{4,}/gu)||[]))].join("\n"),()=>`mindmap\n  root((${lines[0]||"الموضوع"}))\n${lines.slice(1).map(x=>`    ${x}`).join("\n")}`,()=>lines.map(x=>`مصطلح: ${x}\nتعريف: [اكتب التعريف]`).join("\n\n"),()=>lines.map((x,i)=>`${i+1}. ${x}\n   القياس: [كيف أعرف أني أتقنته؟]\n   الموعد: [ ]`).join("\n\n")];return f[v]();}
      case "quiz":{
        const pairs=lines.map(x=>x.split(/\s*[|｜]\s*/)).filter(x=>x.length>=2);const f=[()=>pairs.map(([q,a])=>`**${q}**\n${a}`).join("\n\n"),()=>pairs.map(([q],i)=>`${i+1}) ${q}\nأ) [ ]  ب) [ ]  ج) [ ]  د) [ ]`).join("\n\n"),()=>[...lines].sort(()=>Math.random()-.5).join("\n"),()=>pairs.map(([q,a],i)=>`${i+1}. ${q} — ${a}`).join("\n"),()=>lines.filter(x=>!x.includes("|")).join("\n")||"كل الأسطر تحتوي على فاصل سؤال/إجابة.",()=>["السؤال,الإجابة",...pairs.map(([q,a])=>`"${q.replace(/"/g,'""')}","${a.replace(/"/g,'""')}"`)].join("\n"),()=>lines.map(x=>`${x}\n( ) صح   ( ) خطأ`).join("\n\n"),()=>lines.map(x=>`${x}\nأ) [ ]\nب) [ ]\nج) [ ]\nد) [ ]`).join("\n\n"),()=>pairs.map((x,i)=>`${i+1}. [الدرجة: ] من [ ]`).join("\n"),()=>pairs.map((x,i)=>`مراجعة ${i+1}: ${x[0]}\nالإجابة: ${x[1]}`).join("\n\n")];return f[v]();}
      case "tasks":{
        const f=[()=>`# مهام اليوم · ${new Date().toLocaleDateString("ar-EG")}\n${lines.map(x=>`- [ ] ${x}`).join("\n")}`,()=>`## قيد التنفيذ\n${lines.slice(0,Math.ceil(lines.length/3)).map(x=>"- "+x).join("\n")}\n\n## للمتابعة\n${lines.slice(Math.ceil(lines.length/3),2*Math.ceil(lines.length/3)).map(x=>"- "+x).join("\n")}\n\n## مكتمل\n${lines.slice(2*Math.ceil(lines.length/3)).map(x=>"- "+x).join("\n")}`,()=>lines.map((x,i)=>`المرحلة ${i+1}: ${x}\nالمخرج: [ ]\nالمسؤول: [ ]`).join("\n\n"),()=>lines.map((x,i)=>({x,i,p:/عاجل|مهم|ضرور/.test(x)?1:2})).sort((a,b)=>a.p-b.p).map((x,i)=>`${i+1}. ${x.x} — أولوية ${x.p===1?"عالية":"عادية"}`).join("\n"),()=>lines.map(x=>`- [ ] ${x}\n  - المسؤول: \n  - الموعد: `).join("\n"),()=>`عدد المهام: ${lines.length}\n\n${lines.map((x,i)=>`${i+1}. ${x} — [الحالة]`).join("\n")}`,()=>lines.map(x=>`${x}\nالمسؤول: [ ]\nالموعد: [ ]\nمعيار الإنجاز: [ ]`).join("\n\n"),()=>lines.map((x,i)=>`اليوم ${i+1}: ${x}`).join("\n"),()=>"المهمة,الحالة,الأولوية,المسؤول\n"+lines.map(x=>`"${x}","لم تبدأ","متوسطة",""`).join("\n"),()=>`# مراجعة المشروع\nما الذي سار جيدًا؟\n- \nما الذي يحتاج تحسينًا؟\n- \nما الخطوة التالية؟\n- \nالمهام الأصلية:\n${lines.map(x=>"- "+x).join("\n")}`];return f[v]();}
      case "habits":{
        const name=s.trim()||"العادة";const days=Array.from({length:v===1||v===7?30:7},(_,i)=>i+1);const f=[()=>`متتبع ${name} لمدة 7 أيام\n${days.slice(0,7).map(d=>`${d}. [ ]`).join("\n")}`,()=>`متتبع ${name} لمدة 30 يومًا\n${days.map(d=>`${soloPad(d)} [ ]`).join("\n")}`,()=>["استيقاظ في وقت ثابت","شرب ماء","ترتيب الأولويات","جلسة تركيز","حركة خفيفة","قراءة","مراجعة اليوم"].map(x=>`[ ] ${x}`).join("\n"),()=>["إغلاق المهام المفتوحة","تجهيز الغد","ترتيب المكان","إبعاد الهاتف","كتابة ملخص اليوم"].map(x=>`[ ] ${x}`).join("\n"),()=>Array.from({length:8},(_,i)=>`${i+1}. ${25} دقيقة تركيز + 5 دقائق راحة`).join("\n"),()=>Array.from({length:8},(_,i)=>`الجلسة ${i+1}: 25 دقيقة`).join("\n"),()=>`تحدي 7 أيام: ${name}\n${days.slice(0,7).map(d=>`اليوم ${d}: [ ]`).join("\n")}`,()=>`تحدي 30 يومًا: ${name}\n${days.map(d=>`اليوم ${d}: [ ]`).join("\n")}`,()=>`سجل اليوم: ${new Date().toLocaleDateString("ar-EG")}\nالعادة: ${name}\nتم الإنجاز؟ [ ]\nملاحظات: `,()=>`مراجعة أسبوعية\nالإنجازات: ${name}\nما نجح؟\nما الذي تعثر؟\nما التعديل للأسبوع القادم؟`];return f[v]();}
      case "tables":{
        const rows=lines.map(x=>x.split(/[،,\t]/).map(y=>y.trim()));const f=[()=>rows.map((r,i)=>"| "+r.join(" | ")+" |").join("\n"),()=>rows.map(r=>r.map(x=>x.padEnd(Math.max(3,...rows.map(y=>(y[r.indexOf(x)]||"").length)))).join(" | ")).join("\n"),()=>rows.map(r=>r.map(x=>'"'+x.replace(/"/g,'""')+'"').join(",")).join("\n"),()=>`<table>\n${rows.map((r,i)=>`  <tr>${r.map(c=>`<${i===0?"th":"td"}>${soloEscape(c)}</${i===0?"th":"td"}>`).join("")}</tr>`).join("\n")}\n</table>`,()=>rows.sort((a,b)=>(a[0]||"").localeCompare(b[0]||"","ar",{numeric:true})).map(r=>r.join(" | ")).join("\n"),()=>[...new Set(rows.map(r=>JSON.stringify(r)))].map(x=>JSON.parse(x).join(" | ")).join("\n"),()=>rows.map((r,i)=>`${i+1}. ${r.join(" | ")}`).join("\n"),()=>{const max=Math.max(...rows.map(r=>r.length));return Array.from({length:max},(_,i)=>`العمود ${i+1}: ${rows.map(r=>Number(r[i])).filter(Number.isFinite).reduce((p,c)=>p+c,0)}`).join("\n");},()=>rows.map(r=>r.join("\t")).join("\n"),()=>`# تقرير جدولي\nالتاريخ: ${new Date().toLocaleDateString("ar-EG")}\n\n${rows.map(r=>"- "+r.join(" | ")).join("\n")}`];return f[v]();}
      case "colorlab":{
        const hex=(s.trim().startsWith("#")?s.trim().slice(1):s.trim());if(!/^(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex))throw Error("أدخل HEX مثل #D6AD55");const h=hex.length===3?[...hex].map(x=>x+x).join(""):hex;const n=parseInt(h,16),r=n>>16&255,g=n>>8&255,b=n&255;const max=Math.max(r,g,b)/255,min=Math.min(r,g,b)/255,l=(max+min)/2,d=max-min;let H=0,S=0;if(d){S=d/(1-Math.abs(2*l-1));switch(max){case r/255:H=((g-b)/255/d)%6;break;case g/255:H=(b-r)/255/d+2;break;default:H=(r-g)/255/d+4;}H*=60;if(H<0)H+=360;}const tohex=(x)=>Math.round(Math.min(255,Math.max(0,x))).toString(16).padStart(2,"0");const f=[()=>`RGB(${r}, ${g}, ${b})`,()=>`HSL(${H.toFixed(1)}°, ${(S*100).toFixed(1)}%, ${(l*100).toFixed(1)}%)`,()=>`#${tohex(255-r)}${tohex(255-g)}${tohex(255-b)}`,()=>Array.from({length:7},(_,i)=>{const k=.25+i*.125;return `#${tohex(r*k+255*(1-k))}${tohex(g*k+255*(1-k))}${tohex(b*k+255*(1-k))}`}).join("\n"),()=>`#${tohex(r)}${tohex(g)}${tohex(b)}\n#${tohex(Math.min(255,r+35))}${tohex(Math.min(255,g+35))}${tohex(Math.min(255,b+35))}\n#${tohex(Math.max(0,r-35))}${tohex(Math.max(0,g-35))}${tohex(Math.max(0,b-35))}`,()=>{const bg=String(aux||"#ffffff").replace("#","");if(!/^[0-9a-f]{6}$/i.test(bg))throw Error("أدخل لونًا ثانيًا في خانة القيمة المساعدة");const [rr,gg,bb]=[0,2,4].map(i=>parseInt(bg.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);const lum=.2126*rr+.7152*gg+.0722*bb;const c=[r,g,b].map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;});const L=.2126*c[0]+.7152*c[1]+.0722*c[2];return `نسبة التباين: ${((Math.max(L,lum)+.05)/(Math.min(L,lum)+.05)).toFixed(2)}:1`;},()=>`--brand-color: #${h};`,()=>Array.from({length:5},(_,i)=>`#${tohex(r)}${tohex(g)}${tohex(b)} · درجة ${i+1}`).join("\n"),()=>Array.from({length:5},(_,i)=>{const hue=(H+i*30)%360;return `HSL(${hue.toFixed(0)}, ${(S*100).toFixed(0)}%, ${(l*100).toFixed(0)}%)`;}).join("\n"),()=>Array.from({length:5},(_,i)=>`hsl(${H.toFixed(0)} ${Math.max(5,S*100-i*10).toFixed(0)}% ${Math.max(10,l*100+i*10).toFixed(0)}%)`).join("\n")];return f[v]();}
      case "designlab":{
        const n=Math.min(64,Math.max(1,Number(aux)||8));const f=[()=>Array.from({length:n},(_,i)=>`--space-${i+1}: ${(i+1)*4}px;`).join("\n"),()=>Array.from({length:8},(_,i)=>`--font-${i+1}: ${12+i*2}px;`).join("\n"),()=>[4,8,12,16,24,32].map(x=>`--shadow-${x}: 0 ${x/2}px ${x*2}px rgba(0,0,0,.18);`).join("\n"),()=>[4,8,12,16,20,24].map(x=>`--radius-${x}: ${x}px;`).join("\n"),()=>`.layout { display:grid; grid-template-columns: repeat(${Math.min(12,n)}, minmax(0,1fr)); gap:16px; }`,()=>`.ui-card { padding:16px; border-radius:14px; border:1px solid #303640; background:#171a20; box-shadow:0 8px 24px #0003; }`,()=>`.navbar { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:12px 16px; }`,()=>`.status-badge { display:inline-flex; align-items:center; padding:4px 9px; border-radius:999px; background:#202a21; color:#9de0a8; }`,()=>`<div class="skeleton"><span></span><span></span><span></span></div>\n<style>.skeleton span{display:block;height:12px;margin:8px;border-radius:8px;background:linear-gradient(90deg,#222,#444,#222);}</style>`,()=>`:root { --brand:#d6ad55; --bg:#08090c; --surface:#171a20; --text:#f4f1e9; --muted:#a3a6ad; --radius:14px; --space:4px; }`];return f[v]();}
      case "generators":{
        const words=lines.length?lines:s.split(/[\s,،]+/).filter(Boolean);const base=words[0]||"BLACK CHAT";const f=[()=>Array.from({length:10},(_,i)=>`${base} ${["المميز","الاحترافي","الذكي","المتقدم","الرئيسي","الإبداعي","الرسمي","المختصر","الشامل","الجديد"][i]}`).join("\n"),()=>base.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""),()=>Array.from({length:Math.min(20,Math.max(1,Number(aux)||3))},()=>"Lorem ipsum dolor sit amet, consectetur adipiscing elit.").join("\n\n"),()=>[...new Set(words)].slice(0,20).map((x,i)=>`${base}-${x}`).join("\n"),()=>[...new Set(words)].map(x=>"#"+x.replace(/[^\p{L}\p{N}_]/gu,"")).join(" "),()=>words.map(x=>"• "+x).join("\n"),()=>words.map((x,i)=>`${i+1}. ${x}`).join("\n"),()=>`مقدمة: ${base}\n\nيهدف هذا التقرير إلى توضيح ${base} وعرض أهم الجوانب المرتبطة به.`,()=>`ختامًا، توضح النقاط السابقة أهمية ${base}، وتحدد الخطوات التالية بصورة عملية.`,()=>Array.from({length:10},(_,i)=>`${i+1}. فكرة مرتبطة بـ ${base}`).join("\n")];return f[v]();}
      case "random":{
        const a=lines.length?lines:[];const f=[()=>a.length?a[Math.floor(Math.random()*a.length)]:String(Math.floor(Math.random()*100)+1),()=>[...a].sort(()=>Math.random()-.5).join("\n"),()=>{const [lo=1,hi=100]=nums;return Array.from({length:Math.min(200,Math.max(1,Number(aux)||10))},()=>Math.floor(Math.random()*(Math.max(lo,hi)-Math.min(lo,hi)+1))+Math.min(lo,hi)).join(", ");},()=>String(1+Math.floor(Math.random()*6)),()=>Math.random()<.5?"صورة":"كتابة",()=>a.map(x=>`${x} → المجموعة ${1+Math.floor(Math.random()*Math.max(1,Number(aux)||2))}`).join("\n"),()=>a.length?a[Math.floor(Math.random()*a.length)]+" — تم اختياره عشوائيًا":"أدخل قائمة أسماء أولًا.",()=>JSON.stringify(Array.from({length:Math.min(100,Math.max(1,Number(aux)||10))},()=>Math.random()),null,2),()=>Array.from({length:Math.min(100,Math.max(1,Number(aux)||5))},()=>crypto.randomUUID()).join("\n"),()=>`اختيار محلي: ${a.length?a[Math.floor(Math.random()*a.length)]:"أدخل العناصر أولًا"}\nوقت الاختيار: ${new Date().toISOString()}\nملاحظة: السحب عشوائي داخل المتصفح وليس جهة تحكيم مستقلة.`];return f[v]();}
      case "filetext":{
        const f=[()=>s.normalize("NFKC").replace(/[\\/:*?"<>|\x00-\x1F]/g,"_").replace(/\s+/g,"_").replace(/^\.+/,"").slice(0,140),()=>{const name=s.trim().split(/[\\/]/).pop()||"";return name.includes(".")?name.split(".").pop().toLowerCase():"لا يوجد امتداد واضح";},()=>lines.map((x,i)=>`${i+1}. ${x}`).join("\n"),()=>`data:text/plain;charset=utf-8,${encodeURIComponent(s)}`,()=>`الأحرف: ${[...s].length}\nUTF-8 bytes: ${new TextEncoder().encode(s).length}\nالسطور: ${lines.length}`,()=>{const size=Math.max(1,Number(aux)||500);return Array.from({length:Math.ceil(s.length/size)},(_,i)=>`[${i+1}] ${s.slice(i*size,(i+1)*size)}`).join("\n\n");},()=>{const chunks=s.split(/\r?\n/);return chunks.map((x,i)=>`${i+1}: ${x}`).join("\n");},()=>{let h=0;for(let i=0;i<s.length;i++)h=((h<<5)-h+s.charCodeAt(i))|0;return (h>>>0).toString(16).padStart(8,"0")+" (بصمة تعليمية غير تشفيرية)";},()=>`الأحرف: ${[...s].length}\nالكلمات: ${(s.match(/[\p{L}\p{N}]+/gu)||[]).length}\nالسطور: ${lines.length}\nالبايتات UTF-8: ${new TextEncoder().encode(s).length}`,()=>lines.map(x=>x.normalize("NFKC").replace(/[\\/:*?"<>|]/g,"_").trim()).join("\n")];return f[v]();}
      case "seo":{
        const parts=lines;const title=parts[0]||s.slice(0,60);const description=parts[1]||s.slice(0,155);const url=parts[2]||"https://example.com/";const f=[()=>`<title>${soloEscape(title.slice(0,60))}</title>`,()=>`<meta name="description" content="${soloEscape(description.slice(0,160))}">`,()=>`<meta property="og:title" content="${soloEscape(title)}">\n<meta property="og:description" content="${soloEscape(description)}">\n<meta property="og:url" content="${soloEscape(url)}">\n<meta property="og:type" content="website">`,()=>`<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:title" content="${soloEscape(title)}">\n<meta name="twitter:description" content="${soloEscape(description)}">`,()=>`<link rel="canonical" href="${soloEscape(url)}">`,()=>JSON.stringify({"@context":"https://schema.org","@type":"Article",headline:title,description,url},null,2),()=>`User-agent: *\nAllow: /\nDisallow: /admin/\nSitemap: ${url.replace(/\/$/,"")}/sitemap.xml`,()=>{const arr=lines.filter(x=>/^https?:\/\//i.test(x));return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${arr.map(x=>`<url><loc>${soloEscape(x)}</loc></url>`).join("\n")}\n</urlset>`;},()=>{const words=s.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[],m=new Map();words.forEach(x=>m.set(x,(m.get(x)||0)+1));return [...m].sort((a,b)=>b[1]-a[1]).slice(0,20).map(([x,n])=>`${x}: ${n} (${(n/Math.max(1,words.length)*100).toFixed(1)}%)`).join("\n");},()=>`العنوان: ${title.slice(0,60)}\n${description.slice(0,155)}\nالرابط: ${url}`];return f[v]();}
      case "network":{
        const ipv4=x=>{const p=x.trim().split(".").map(Number);if(p.length!==4||p.some(n=>!Number.isInteger(n)||n<0||n>255))throw Error("عنوان IPv4 غير صالح");return p;};const f=[()=>{const p=ipv4(s);return `IPv4: ${p.join(".")}\nClass: ${p[0]<128?"A":p[0]<192?"B":p[0]<224?"C":"D/E"}`;},()=>ipv4(s).reduce((n,x)=>n*256+x,0).toString(),()=>{const [ip,cidr]=s.split("/");const p=ipv4(ip),bits=Math.min(32,Math.max(0,Number(cidr)||24)),mask=bits===0?0:(0xffffffff<<(32-bits))>>>0,ipn=p.reduce((n,x)=>n*256+x,0),net=(ipn&mask)>>>0;return `Network: ${[net>>>24,net>>>16&255,net>>>8&255,net&255].join(".")}/${bits}\nMask: ${[mask>>>24,mask>>>16&255,mask>>>8&255,mask&255].join(".")}`;},()=>{const bits=Math.min(32,Math.max(0,Number(s.split("/")[1])||24));return String(bits>=31?2:Math.pow(2,32-bits)-2)+" عنوان قابل للاستخدام تقريبًا";},()=>{const n=Number(s);return Number.isInteger(n)&&n>=0&&n<=65535?"منفذ ضمن النطاق 0–65535":"رقم منفذ خارج النطاق";},()=>[...new Set(nums.map(Math.trunc).filter(x=>x>=0&&x<=65535))].join(", "),()=>{const a=soloRandomBytes(6);a[0]=(a[0]|2)&254;return [...a].map(x=>x.toString(16).padStart(2,"0")).join(":");},()=>{const u=new URL(s);return `host=${u.host}\nprotocol=${u.protocol}\npathname=${u.pathname}\nsearch=${u.search}`;},()=>crypto.randomUUID(),()=>`اسم الشبكة: [SSID]\nنوع الأمان: WPA2/WPA3\nكلمة المرور: [قوية وفريدة]\nتحديث البرنامج الثابت: [تاريخ]\nشبكة الضيوف: [مفعلة عند الحاجة]\nمراجعة الأجهزة المتصلة: [دوريًا]`];return f[v]();}
      case "social":{
        const topic=lines[0]||s;const tags=[...new Set((s.match(/[\p{L}\p{N}]+/gu)||[]).filter(x=>x.length>2))].slice(0,12);const f=[()=>`${topic}\n\n${lines.slice(1).join("\n")}`,()=>tags.map(x=>"#"+x).join(" "),()=>`عدد الأحرف: ${[...s].length}\nعدد الكلمات: ${(s.match(/[\p{L}\p{N}]+/gu)||[]).length}`,()=>`📢 ${topic}\n\n${lines.slice(1).join("\n")}\n\nللمزيد من التفاصيل تواصل معنا.`,()=>`ما رأيكم في ${topic}؟\n1) الخيار الأول\n2) الخيار الثاني\n3) خيار آخر — اكتب رأيك`,()=>Array.from({length:7},(_,i)=>`اليوم ${i+1}: ${["تعريف","معلومة","سؤال","نصيحة","كواليس","قصة","دعوة للتفاعل"][i]} عن ${topic}`).join("\n"),()=>`مرحبًا، شكرًا لتواصلك معنا بخصوص ${topic}.\nيسعدنا مساعدتك. أرسل التفاصيل وسنرد عليك.`,()=>`🚀 إطلاق ${topic}\n\nالمزايا:\n${lines.slice(1).map(x=>"- "+x).join("\n")}\n\nجرّبه الآن.`,()=>`نبذة: ${topic}\nالمحتوى: [حدد نوع المحتوى]\nالتواصل: [وسيلة التواصل]`,()=>s.replace(/\s+/g," ").trim()];return f[v]();}
      case "travel":{
        const [a=0,b=0,c=0,d=0]=nums;const f=[()=>{const rad=x=>x*Math.PI/180;const h=Math.sin(rad(c-a)/2)**2+Math.cos(rad(a))*Math.cos(rad(c))*Math.sin(rad(d-b)/2)**2;return `المسافة التقريبية: ${(6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h))).toFixed(2)} كم`;},()=>`المدة بالساعات: ${(a/Math.max(b,1e-12)).toFixed(2)}\nالدقائق: ${(a/Math.max(b,1e-12)*60).toFixed(0)}`,()=>`استهلاك الوقود: ${(a*b/100).toFixed(2)} لتر (المسافة كم، الاستهلاك لتر/100كم)`,()=>`تكلفة الوقود: ${(a*b/100*c).toFixed(2)} (المسافة، الاستهلاك، سعر اللتر)`,()=>["الهوية/المستندات","الحجوزات","المال ووسائل الدفع","الشاحن والأجهزة","الأدوية الشخصية الضرورية","الملابس","مستلزمات النظافة","نسخ احتياطية من المستندات"].map(x=>`[ ] ${x}`).join("\n"),()=>`# برنامج رحلة: ${aux||"رحلة"}\n${lines.map((x,i)=>`## اليوم ${i+1}\n- ${x}\n- وقت حر / انتقال`).join("\n\n")}`,()=>`فرق التوقيت بالساعات: ${Number(s)||0}\nأضف القيمة إلى الوقت المحلي للحصول على الوقت المقابل.`,()=>`متوسط السرعة: ${(a/Math.max(b,1e-12)).toFixed(2)} كم/س`,()=>`الإقامة: [ ]\nالنقل: [ ]\nالطعام: [ ]\nالأنشطة: [ ]\nاحتياطي: [ ]\nالإجمالي المخطط: ${nums.reduce((p,c)=>p+c,0)}`,()=>`مسافة الرحلة: ${a||0} كم\nعدد التوقفات المقترح: ${Math.max(1,Math.ceil((a||0)/200))}\nأدخل المسافة الفعلية وظروف الطريق قبل الانطلاق.`];return f[v]();}
      case "science":{
        const [a=0,b=0]=nums;const f=[()=>{const x=Number(s);return x?x.toExponential(6):"أدخل رقمًا غير صفري";},()=>{const n=Number(s),sig=Math.max(1,Math.min(12,Number(aux)||3));return Number(n).toPrecision(sig);},()=>`نسبة الخطأ: ${b?Math.abs(a-b)/Math.abs(b)*100:0}% (القيمة المقاسة، المرجعية)`,()=>{const st=soloStats(nums);return `المتوسط: ${st.mean}\nالوسيط: ${st.median}\nالتباين: ${st.variance}`;},()=>`${a} وحدة ÷ ${b||1} = ${(a/Math.max(b,1e-12)).toFixed(6)}`,()=>`معدل التغير: ${((b-a)/Math.max(1,Number(aux)||1)).toFixed(6)} لكل وحدة زمن/مسافة`,()=>`النسبة: ${b?(a/b*100).toFixed(3):"غير متاح"}%`,()=>`راديان: ${(a*Math.PI/180).toFixed(6)}`,()=>`الجذر: ${Math.sqrt(a)}\nالمربع: ${a*a}\nالقوة مع الأس ${b}: ${Math.pow(a,b)}`,()=>`mm → cm: ${a/10}\ncm → m: ${a/100}\nkg → g: ${a*1000}\nL → mL: ${a*1000}`];return f[v]();}
      case "templates":{
        const title=lines[0]||aux||"المشروع";const details=lines.slice(1).map(x=>"- "+x).join("\n")||"- [أضف التفاصيل]";const f=[()=>`# مقترح مشروع: ${title}\n\n## الهدف\n[وضح الهدف]\n\n## النطاق\n${details}\n\n## الجدول الزمني\n[المراحل]\n\n## الموارد\n[المتطلبات]\n\n## المخاطر\n[المخاطر وخطط التعامل]`,()=>`# وصف وظيفة: ${title}\nالمهام:\n${details}\nالمؤهلات: [ ]\nالمهارات: [ ]\nنمط العمل: [ ]`,()=>`# التقرير الأسبوعي: ${title}\nالإنجازات:\n${details}\nالتحديات:\n- \nالأسبوع القادم:\n- `,()=>`# تقرير مشكلة تقنية\nالعنوان: ${title}\nالبيئة: [المتصفح/الجهاز]\nخطوات إعادة الإنتاج:\n${details}\nالمتوقع: [ ]\nالفعلي: [ ]\nالمرفقات: [ ]`,()=>`# طلب دعم فني: ${title}\nالوصف:\n${details}\nالأثر: [ ]\nالأولوية: [ ]\nوسيلة التواصل: [ ]`,()=>`# ملاحظات الإصدار: ${title}\nالجديد:\n${details}\nالتحسينات:\n- \nإصلاحات الأخطاء:\n- `,()=>`# سجل التغييرات\n## ${new Date().toISOString().slice(0,10)}\n${details}`,()=>`# خطة إطلاق: ${title}\nقبل الإطلاق:\n${details}\nيوم الإطلاق:\n- [ ]\nبعد الإطلاق:\n- [ ]`,()=>`# تقييم المشروع: ${title}\nالأهداف: [ ]\nالنتائج: [ ]\nما تم بشكل جيد:\n- \nما يحتاج تحسينًا:\n- \nالقرارات:\n- `,()=>`# خطة تشغيل يومية: ${title}\nالهدف الرئيسي: [ ]\n\nالمهام:\n${lines.slice(1).map((x,i)=>`${i+1}. [ ] ${x} — المسؤول: [ ] — الموعد: [ ]`).join("\n")||"1. [ ] [المهمة] — المسؤول: [ ] — الموعد: [ ]"}\n\nمؤشر الإنجاز: [ ]\nملاحظات نهاية اليوم: [ ]`,()=>`# خطة متابعة تنفيذية: ${title}\n\n## المهام الأساسية\n${details}\n\n## الموارد المطلوبة\n- [ ]\n\n## نقاط المتابعة\n- [ ]\n\n## ملخص نهاية اليوم\n- ما اكتمل: [ ]\n- ما تأجل: [ ]\n- الخطوة التالية: [ ]`];return f[v]();}
      default: throw Error("هذه الأداة غير معروفة؛ لم يتم تنفيذ أي إجراء.");
    }
  };

  const run = async () => {
    const t=activeTool,input=val("hubInput");
    try {
      switch(t){
        case "wordcount":setOut(`الكلمات: ${(input.match(/[\p{L}\p{N}]+/gu)||[]).length}\nالحروف مع المسافات: ${[...input].length}\nالحروف بدون مسافات: ${[...input.replace(/\s/g,"")].length}\nالسطور: ${input?input.split(/\r?\n/).length:0}\nالجمل التقريبية: ${(input.match(/[.!؟?]+/g)||[]).length}`);break;
        case "case":setOut(input.toLocaleUpperCase()+"\n\n--- lowercase ---\n"+input.toLocaleLowerCase()+"\n\n--- Title Case ---\n"+input.toLocaleLowerCase().replace(/\b\p{L}/gu,c=>c.toLocaleUpperCase())+"\n\n--- عكس الحالة ---\n"+[...input].map(c=>c===c.toUpperCase()?c.toLowerCase():c.toUpperCase()).join(""));break;
        case "dedupe":{const seen=new Set();setOut(input.split(/\r?\n/).filter(line=>{const k=line.trim();if(seen.has(k))return false;seen.add(k);return true;}).join("\n"));break;}
        case "sortlines":{const lines=input.split(/\r?\n/);lines.sort((a,b)=>a.localeCompare(b,"ar",{numeric:true}));if(val("hubSortDir")==="desc")lines.reverse();setOut(lines.join("\n"));break;}
        case "reverse":setOut(val("hubReverseMode")==="lines"?input.split(/\r?\n/).reverse().join("\n"):[...input].reverse().join(""));break;
        case "replace":{const find=val("hubFind");if(!find)throw Error("اكتب النص الذي تريد البحث عنه");setOut(input.split(find).join(val("hubReplace")));break;}
        case "diff":{const a=input.split(/\r?\n/),b=val("hubSecond").split(/\r?\n/),n=Math.max(a.length,b.length),out=[];for(let i=0;i<n;i++)if(a[i]!==b[i])out.push(`السطر ${i+1}\n- ${a[i]??"(غير موجود)"}\n+ ${b[i]??"(غير موجود)"}`);setOut(out.join("\n\n")||"النصان متطابقان.");break;}
        case "markdown":{const safe=esc(input).replace(/^### (.*)$/gm,"<h3>$1</h3>").replace(/^## (.*)$/gm,"<h2>$1</h2>").replace(/^# (.*)$/gm,"<h1>$1</h1>").replace(/\*\*(.*?)\*\*/g,"<strong>$1</strong>").replace(/\*(.*?)\*/g,"<em>$1</em>").replace(/`(.*?)`/g,"<code>$1</code>").replace(/^- (.*)$/gm,"• $1");const box=document.createElement("div");box.innerHTML=safe.replace(/\n/g,"<br>");box.style.cssText="color:#eee;line-height:1.8;padding:8px";output.replaceChildren(box);outputValue=box.innerText;break;}
        case "json":setOut(JSON.stringify(JSON.parse(input),null,2));break;
        case "minify":setOut(JSON.stringify(JSON.parse(input)));break;
        case "base64":{const encoded=val("hubMode")==="decode"?new TextDecoder().decode(Uint8Array.from(atob(input.trim()),c=>c.charCodeAt(0))):btoa(String.fromCharCode(...new TextEncoder().encode(input)));setOut(encoded);break;}
        case "url":setOut(val("hubMode")==="decode"?decodeURIComponent(input):encodeURIComponent(input));break;
        case "html":{const d=document.createElement("textarea");if(val("hubMode")==="decode"){d.innerHTML=input;setOut(d.value);}else setOut(input.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])));break;}
        case "regex":{const pattern=val("hubPattern");if(!pattern)throw Error("اكتب التعبير المنتظم");const re=new RegExp(pattern,"gu"),matches=[...input.matchAll(re)];setOut(`عدد التطابقات: ${matches.length}\n\n${matches.map(m=>`• ${m[0]} (الموضع ${m.index})`).join("\n")}`);break;}
        case "csvjson":{const rows=parseCsv(input);if(!rows.length)throw Error("لا توجد بيانات CSV");const headers=rows.shift();setOut(JSON.stringify(rows.map(r=>Object.fromEntries(headers.map((h,i)=>[h,r[i]??""]))),null,2));break;}
        case "jsoncsv":{const arr=JSON.parse(input);if(!Array.isArray(arr)||!arr.length||arr.some(x=>!x||typeof x!=="object"||Array.isArray(x)))throw Error("أدخل مصفوفة JSON من الكائنات");const keys=[...new Set(arr.flatMap(x=>Object.keys(x)))],quote=v=>'"'+String(v??"").replace(/"/g,'""')+'"';setOut([keys.map(quote).join(","),...arr.map(o=>keys.map(k=>quote(o[k])).join(","))].join("\n"));break;}
        case "hash":setOut(await sha256(new TextEncoder().encode(input)));break;
        case "uuid":{const n=Math.min(100,Math.max(1,Math.floor(num("hubCount",5))));const make=()=>crypto.randomUUID?crypto.randomUUID():"xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,c=>{const r=crypto.getRandomValues(new Uint8Array(1))[0]&15;return(c==="x"?r:(r&3|8)).toString(16);});setOut(Array.from({length:n},make).join("\n"));break;}
        case "timestamp":{const n=Number(input),d=input.trim()!==""&&Number.isFinite(n)?new Date(Math.abs(n)<1e12?n*1000:n):new Date(input);if(Number.isNaN(d.getTime()))throw Error("القيمة غير مفهومة");setOut(`التاريخ المحلي: ${d.toLocaleString()}\nISO: ${d.toISOString()}\nUnix بالثواني: ${Math.floor(d.getTime()/1000)}\nUnix بالمللي ثانية: ${d.getTime()}`);break;}
        case "password":{let chars="",groups=[];if($h("hubUpper").checked){chars+="ABCDEFGHJKLMNPQRSTUVWXYZ";groups.push("ABCDEFGHJKLMNPQRSTUVWXYZ");}if($h("hubLower").checked){chars+="abcdefghijkmnopqrstuvwxyz";groups.push("abcdefghijkmnopqrstuvwxyz");}if($h("hubNumbers").checked){chars+="23456789";groups.push("23456789");}if($h("hubSymbols").checked){chars+="!@#$%^&*()-_=+[]{}";groups.push("!@#$%^&*()-_=+[]{}");}if(!chars)throw Error("اختار نوعًا واحدًا على الأقل");const n=Math.min(128,Math.max(8,Math.floor(num("hubCount",20))));const randomIndex=max=>{const limit=Math.floor(256/max)*max;let x;do{x=crypto.getRandomValues(new Uint8Array(1))[0];}while(x>=limit);return x%max;};const out=groups.map(g=>g[randomIndex(g.length)]);while(out.length<n)out.push(chars[randomIndex(chars.length)]);for(let i=out.length-1;i>0;i--){const j=randomIndex(i+1);[out[i],out[j]]=[out[j],out[i]];}setOut(out.join(""));break;}
        case "calculator":setOut(String(safeCalculate(input)));break;
        case "units":{const x=Number(input),u=val("hubUnit"),f={"km-mi":.621371,"mi-km":1.609344,"kg-lb":2.20462262,"lb-kg":.45359237,"m-ft":3.28084,"ft-m":.3048};if(!Number.isFinite(x))throw Error("اكتب قيمة رقمية صحيحة");let y;if(u==="c-f")y=x*9/5+32;else if(u==="f-c")y=(x-32)*5/9;else y=x*f[u];setOut(`${x} → ${Number(y.toFixed(6))}`);break;}
        case "color":{const hex=input.trim().replace("#","");if(!/^[0-9a-f]{6}$/i.test(hex))throw Error("اكتب HEX بالشكل #RRGGBB");const n=parseInt(hex,16),r=n>>16,g=(n>>8)&255,b=n&255,R=r/255,G=g/255,B=b/255,max=Math.max(R,G,B),min=Math.min(R,G,B),d=max-min;let h=0,s=0,l=(max+min)/2;if(d){s=d/(1-Math.abs(2*l-1));switch(max){case R:h=60*(((G-B)/d)%6);break;case G:h=60*((B-R)/d+2);break;default:h=60*((R-G)/d+4);}}setOut(`HEX: #${hex.toUpperCase()}\nRGB: rgb(${r}, ${g}, ${b})\nHSL: hsl(${Math.round((h+360)%360)}, ${Math.round(s*100)}%, ${Math.round(l*100)}%)`);break;}
        case "gradient":setOut(`background: linear-gradient(${val("hubDirection")}, ${val("hubColor1")}, ${val("hubColor2")});`);break;
        case "slug":setOut(input.toLocaleLowerCase().trim().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^\p{L}\p{N}]+/gu,"-").replace(/^-|-$/g,""));break;
        case "lorem":{const words="BLACK CHAT يقدّم أدوات عملية تساعدك على إنجاز العمل بسرعة وتنظيم الأفكار وبناء مشاريع أفضل باستخدام واجهة بسيطة وواضحة".split(" "),n=Math.min(20,Math.max(1,Math.floor(num("hubCount",3))));setOut(Array.from({length:n},(_,i)=>Array.from({length:45},(_,j)=>words[(i*13+j)%words.length]).join(" ")).join("\n\n"));break;}
        case "qr":{if(!input.trim())throw Error("اكتب النص أو الرابط");const img=document.createElement("img");img.alt="QR";img.className="hub-preview-image";img.src="https://api.qrserver.com/v1/create-qr-code/?size=280x280&data="+encodeURIComponent(input);img.onerror=()=>setOut("تعذر تحميل خدمة QR. تحقق من اتصال الإنترنت.");output.replaceChildren(img);outputValue="تم إنشاء طلب QR؛ يلزم اتصال بخدمة خارجية لعرض الصورة.";break;}
        case "image":{const file=fileSelected(),bitmap=await loadImage(file),maxW=Math.max(1,Math.floor(num("hubWidth",bitmap.width)||bitmap.width)),scale=Math.min(1,maxW/bitmap.width),canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext("2d").drawImage(bitmap,0,0,canvas.width,canvas.height);if(bitmap.close)bitmap.close();const blob=await new Promise(resolve=>canvas.toBlob(resolve,val("hubFormat"),Math.min(1,Math.max(.1,num("hubQuality",.82)||.82))));if(!blob)throw Error("تعذر تحويل الصورة");const url=URL.createObjectURL(blob),img=document.createElement("img");img.src=url;img.className="hub-preview-image";img.alt="معاينة الصورة";output.replaceChildren(img);outputValue=`الحجم الأصلي: ${(file.size/1024).toFixed(1)} KB\nالحجم الجديد: ${(blob.size/1024).toFixed(1)} KB\nالأبعاد: ${canvas.width} × ${canvas.height}`;const a=document.createElement("a");a.href=url;a.download="black-hub-image."+({"image/jpeg":"jpg","image/webp":"webp","image/png":"png"}[val("hubFormat")]);a.textContent="تنزيل الصورة المحوّلة";a.className="hub-download-link";output.append(a);break;}
        case "voice":await startRecording("audio");break;
        case "screen":await startRecording("screen");break;
        case "speech":if(!("speechSynthesis" in window))throw Error("القراءة الصوتية غير مدعومة");if(!input.trim())throw Error("اكتب النص أولاً");speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(input));setOut("بدأ المتصفح قراءة النص.");break;
        case "listen":{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)throw Error("الإملاء الصوتي غير مدعوم في هذا المتصفح");if(recognition){try{recognition.stop();}catch{}recognition=null;setOut("تم إيقاف الإملاء.");break;}recognition=new SR();recognition.lang="ar-EG";recognition.interimResults=true;recognition.continuous=true;recognition.onresult=e=>{const s=[...e.results].map(x=>x[0].transcript).join("");setOut(s);};recognition.onerror=e=>setOut("خطأ في الإملاء: "+e.error);recognition.onend=()=>{recognition=null;const st=$h("hubSpeechStatus");if(st)st.textContent="توقف الاستماع.";setTimerActionLabel("بدء الإملاء");};recognition.start();if($h("hubSpeechStatus"))$h("hubSpeechStatus").textContent="يستمع الآن... اضغط الزر لإيقافه.";setTimerActionLabel("إيقاف الإملاء");setOut("الاستماع يعمل. اسمح باستخدام الميكروفون.");break;}
        case "draw":{const canvas=$h("hubCanvas");if(!canvas)throw Error("لوحة الرسم غير جاهزة");download("black-hub-drawing.png",await new Promise(resolve=>canvas.toBlob(resolve,"image/png")));setOut("تم تنزيل الرسم بصيغة PNG.");break;}
        case "fileinfo":{const f=fileSelected();setOut(`الاسم: ${f.name}\nالنوع: ${f.type||"غير معروف"}\nالحجم: ${f.size.toLocaleString()} بايت (${(f.size/1024).toFixed(2)} KB)\nآخر تعديل: ${new Date(f.lastModified).toLocaleString()}`);break;}
        case "filehash":{const f=fileSelected();setOut(await sha256(await f.arrayBuffer()));break;}
        case "notes":localStorage.setItem("black_hub_notes",input);setOut("تم حفظ الملاحظات على هذا الجهاز.");break;
        case "todo":{const task=val("hubTask").trim();if(!task)throw Error("اكتب المهمة");const arr=safeLocalRead("black_hub_todos",[]);arr.push({text:task,done:false});safeLocalWrite("black_hub_todos",arr);$h("hubTask").value="";renderTodos();setOut("تمت إضافة المهمة وحفظها محليًا.");break;}
        case "stopwatch":beginStopwatch();break;
        case "pomodoro":startPomodoro(num("hubMinutes",25));break;

        case "trim":setOut(input.split(/\r?\n/).map(x=>x.trim()).join("\n"));break;
        case "blanklines":setOut(input.split(/\r?\n/).filter(x=>x.trim()).join("\n"));break;
        case "numberlines":setOut(input.split(/\r?\n/).map((x,i)=>`${i+1}. ${x}`).join("\n"));break;
        case "wordfreq":{const words=input.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu)||[],map=new Map();words.forEach(w=>map.set(w,(map.get(w)||0)+1));setOut([...map].sort((a,b)=>b[1]-a[1]).slice(0,100).map(([w,n])=>`${w}: ${n}`).join("\n")||"لا توجد كلمات.");break;}
        case "charfreq":{const map=new Map();[...input].filter(c=>!/\s/u.test(c)).forEach(c=>map.set(c,(map.get(c)||0)+1));setOut([...map].sort((a,b)=>b[1]-a[1]).slice(0,150).map(([c,n])=>`${c}: ${n}`).join("\n")||"لا توجد حروف.");break;}
        case "splittext":{let delimiter=val("hubDelimiter").replace(/\\n/g,"\n");if(!delimiter)delimiter=" ";const parts=input.split(delimiter);setOut(`عدد الأجزاء: ${parts.length}\n\n${parts.map((x,i)=>`${i+1}) ${x}`).join("\n")}`);break;}
        case "sentencecase":{const lower=input.toLocaleLowerCase();setOut(lower.replace(/(^\s*[a-z]|[.!?؟]\s+[a-z])/g,m=>m.toLocaleUpperCase()));break;}
        case "arabicnormalize":setOut(input.replace(/[أإآٱ]/g,"ا").replace(/ؤ/g,"و").replace(/ئ/g,"ي").replace(/ى/g,"ي").replace(/ـ/g,""));break;
        case "stripdiacritics":setOut(input.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g,""));break;
        case "extractemails":{const a=input.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)||[];setOut([...new Set(a)].join("\n")||"لم يتم العثور على بريد إلكتروني.");break;}
        case "extracturls":{const a=input.match(/https?:\/\/[^\s<>"']+/gi)||[];setOut([...new Set(a.map(x=>x.replace(/[),.!؟]+$/g,"")))].join("\n")||"لم يتم العثور على روابط.");break;}
        case "extractphones":{const a=input.match(/(?:\+?20|0020|0)?1[0125][0-9]{8}|\+?[0-9][0-9\s().-]{7,}[0-9]/g)||[];setOut([...new Set(a.map(x=>x.trim()))].join("\n")||"لم يتم العثور على أرقام واضحة.");break;}
        case "duplicatewords":{const words=input.match(/[\p{L}\p{N}]+/gu)||[],dups=[];for(let i=1;i<words.length;i++)if(words[i].toLocaleLowerCase()===words[i-1].toLocaleLowerCase())dups.push(`${words[i]} (موضع ${i+1})`);setOut(dups.join("\n")||"لا توجد كلمات متتالية مكررة.");break;}
        case "wraptext":{const width=Math.max(10,Math.min(300,Math.floor(num("hubWidth",60))));const out=input.split(/\r?\n/).map(line=>{const words=line.split(/\s+/),rows=[];let row="";words.forEach(w=>{if(row&&[...row,w].join(" ").length>width){rows.push(row);row=w;}else row+=(row?" ":"")+w;});if(row)rows.push(row);return rows.join("\n");});setOut(out.join("\n"));break;}
        case "readingtime":{const n=(input.match(/[\p{L}\p{N}]+/gu)||[]).length;setOut(`عدد الكلمات: ${n}\nوقت القراءة التقريبي: ${(n/200).toFixed(1)} دقيقة (على أساس 200 كلمة في الدقيقة).`);break;}

        case "jsonpath":{const obj=JSON.parse(input),path=val("hubPath").replace(/\[(\d+)\]/g,".$1").split(".").filter(Boolean);let cur=obj;for(const k of path){if(cur===null||cur===undefined||!(k in Object(cur)))throw Error(`المسار غير موجود عند: ${k}`);cur=cur[k];}setOut(typeof cur==="string"?cur:JSON.stringify(cur,null,2));break;}
        case "xmlformat":{const doc=new DOMParser().parseFromString(input,"application/xml"),err=doc.querySelector("parsererror");if(err)throw Error("XML غير صالح: "+err.textContent.slice(0,180));const raw=new XMLSerializer().serializeToString(doc),pretty=raw.replace(/>\s*</g,">\n<").split("\n").map(line=>line.trim()).filter(Boolean);let level=0;const out=pretty.map(line=>{if(/^<\//.test(line))level=Math.max(0,level-1);const s="  ".repeat(level)+line;if(/^<[^!?/][^>]*[^/]?>$/.test(line)&&!line.includes("</"))level++;return s;});setOut(out.join("\n"));break;}
        case "sqlformat":{let s=input.trim().replace(/\s+/g," ");const keys=["SELECT","FROM","WHERE","GROUP BY","HAVING","ORDER BY","LIMIT","JOIN","LEFT JOIN","RIGHT JOIN","INNER JOIN","ON","AND","OR","VALUES","SET","UNION"];keys.sort((a,b)=>b.length-a.length).forEach(k=>{const re=new RegExp("\\b"+k.replace(/ /g,"\\s+")+"\\b","gi");s=s.replace(re,"\n"+k);});s=s.replace(/,\s*/g,",\n  ").replace(/^\n/,"");setOut(s);break;}
        case "cssminify":setOut(input.replace(/\/\*[\s\S]*?\*\//g,"").replace(/\s+/g," ").replace(/\s*([{}:;,])\s*/g,"$1").replace(/;}/g,"}").trim());break;
        case "cssformat":{const s=input.replace(/\/\*[\s\S]*?\*\//g,"").replace(/\s*\{\s*/g," {\n  ").replace(/;\s*/g,";\n  ").replace(/\s*\}\s*/g,"\n}\n\n").replace(/\s*:\s*/g,": ").replace(/,\s*/g,", ").trim();setOut(s);break;}
        case "jwtdecode":{const parts=input.trim().split(".");if(parts.length<2)throw Error("JWT غير مكتمل");const decode=p=>JSON.stringify(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(p.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-p.length%4)%4)),c=>c.charCodeAt(0)))),null,2);setOut(`Header:\n${decode(parts[0])}\n\nPayload:\n${decode(parts[1])}\n\nتنبيه: تمت قراءة المحتوى فقط، ولم يتم التحقق من التوقيع أو الصلاحية.`);break;}
        case "urlinspect":{const u=new URL(input);setOut(`البروتوكول: ${u.protocol}\nالنطاق: ${u.hostname}\nالمنفذ: ${u.port||"افتراضي"}\nالمسار: ${u.pathname}\nالمعاملات: ${u.search||"لا يوجد"}\nالجزء: ${u.hash||"لا يوجد"}\nاسم المستخدم: ${u.username||"لا يوجد"}`);break;}
        case "queryparse":{const raw=input.trim(),u=new URL(raw.includes(":")?raw:(raw.startsWith("?")?"https://local.invalid/"+raw:"https://local.invalid/?"+raw));const obj={};u.searchParams.forEach((v,k)=>{if(k in obj)obj[k]=[].concat(obj[k],v);else obj[k]=v;});setOut(JSON.stringify(obj,null,2));break;}
        case "contrast":{const lum=hex=>{const c=hex.replace("#","");if(!/^[0-9a-f]{6}$/i.test(c))throw Error("اختار لون HEX صحيح");const rgb=[0,2,4].map(i=>parseInt(c.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];};const a=lum(val("hubColor1")),b=lum(val("hubColor2")),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);setOut(`نسبة التباين: ${ratio.toFixed(2)}:1\nنص عادي AA: ${ratio>=4.5?"ناجح":"غير كافٍ"}\nنص كبير AA: ${ratio>=3?"ناجح":"غير كافٍ"}\nAAA للنص العادي: ${ratio>=7?"ناجح":"غير كافٍ"}`);break;}
        case "shadow":setOut(`box-shadow: ${num("hubShadowX")}px ${num("hubShadowY")}px ${Math.max(0,num("hubShadowBlur"))}px ${num("hubShadowSpread")}px ${val("hubShadowColor")};`);break;
        case "flexcss":setOut(`.container {\n  display: flex;\n  flex-direction: ${val("hubFlexDirection")};\n  justify-content: ${val("hubJustify")};\n  align-items: ${val("hubAlign")};\n  gap: ${Math.max(0,num("hubGap"))}px;\n}`);break;
        case "gridcss":{const c=Math.max(1,Math.min(24,Math.floor(num("hubCols",3)))),r=Math.floor(num("hubRows",0));setOut(`.grid {\n  display: grid;\n  grid-template-columns: repeat(${c}, minmax(0, 1fr));${r>0?`\n  grid-template-rows: repeat(${Math.min(24,r)}, minmax(0, 1fr));`:""}\n  gap: ${Math.max(0,num("hubGap"))}px;\n}`);break;}
        case "metatags":{const title=esc(val("hubTitle")),desc=esc(val("hubDescription")),url=esc(val("hubCanonical")),color=esc(val("hubThemeColor"));setOut(`<title>${title}</title>\n<meta name="description" content="${desc}">\n<link rel="canonical" href="${url}">\n<meta name="theme-color" content="${color}">\n<meta property="og:title" content="${title}">\n<meta property="og:description" content="${desc}">\n<meta property="og:url" content="${url}">`);break;}
        case "robots":{const mode=val("hubRobotsMode"),rule=mode==="none"?"User-agent: *\nDisallow: /":mode==="images"?"User-agent: *\nDisallow: /*.jpg$\nDisallow: /*.png$\nAllow: /":"User-agent: *\nAllow: /";setOut(rule+(val("hubSitemap").trim()?`\n\nSitemap: ${val("hubSitemap").trim()}`:""));break;}
        case "gitignore":{const templates={node:"node_modules/\ndist/\nbuild/\n.env\n.env.*\n!.env.example\nnpm-debug.log*\n.DS_Store",python:"__pycache__/\n*.py[cod]\n.venv/\nvenv/\n.env\n.pytest_cache/\n.mypy_cache/\n.DS_Store",android:".gradle/\nbuild/\nlocal.properties\n*.iml\n.idea/\n.cxx/\n.externalNativeBuild/",java:"target/\n*.class\n*.jar\n.idea/\n*.iml\n.gradle/",web:"node_modules/\ndist/\nbuild/\n.env\n.DS_Store\n.vscode/",unity:"Library/\nTemp/\nObj/\nBuild/\nBuilds/\nLogs/\nUserSettings/\n*.csproj\n*.sln"};setOut(templates[val("hubIgnoreType")]);break;}

        case "percentage":{const amount=num("hubAmount"),p=num("hubPercent");setOut(`${p}% من ${amount} = ${(amount*p/100).toFixed(2)}\nالنسبة من القيمة = ${(amount*p/100).toFixed(2)}`);break;}
        case "discount":{const price=num("hubAmount"),p=num("hubPercent");if(price<0||p<0||p>100)throw Error("تأكد أن السعر موجب والخصم بين 0 و100");setOut(`السعر الأصلي: ${price.toFixed(2)}\nقيمة الخصم: ${(price*p/100).toFixed(2)}\nالسعر بعد الخصم: ${(price*(1-p/100)).toFixed(2)}`);break;}
        case "splitbill":{const bill=num("hubAmount"),people=Math.floor(num("hubPeople")),tip=num("hubPercent");if(bill<0||people<1||tip<0||tip>100)throw Error("أدخل فاتورة صحيحة وعدد أشخاص موجب وبقشيش حتى 100%");const total=bill*(1+tip/100);setOut(`قيمة الفاتورة: ${bill.toFixed(2)}\nالبقشيش: ${(bill*tip/100).toFixed(2)}\nالإجمالي: ${total.toFixed(2)}\nنصيب كل شخص: ${(total/people).toFixed(2)}`);break;}
        case "datecalc":{const a=new Date(val("hubDate1")+"T00:00:00"),b=new Date(val("hubDate2")+"T00:00:00");if(Number.isNaN(+a)||Number.isNaN(+b))throw Error("اختار التاريخين");const days=Math.round(Math.abs(b-a)/86400000);setOut(`الفرق: ${days} يوم\nبالأسابيع: ${(days/7).toFixed(2)} أسبوع\nبالشهور التقريبية: ${(days/30.4375).toFixed(2)} شهر`);break;}
        case "agecalc":{const born=new Date(val("hubBirth")+"T00:00:00"),now=new Date();if(Number.isNaN(+born)||born>now)throw Error("تاريخ الميلاد غير صحيح");let y=now.getFullYear()-born.getFullYear(),m=now.getMonth()-born.getMonth(),d=now.getDate()-born.getDate();if(d<0){m--;d+=new Date(now.getFullYear(),now.getMonth(),0).getDate();}if(m<0){y--;m+=12;}setOut(`العمر: ${y} سنة و${m} شهر و${d} يوم`);break;}
        case "calendar":{const y=Math.floor(num("hubYear",new Date().getFullYear())),m=Number(val("hubMonth"))-1;if(y<1||y>9999||m<0||m>11)throw Error("السنة أو الشهر غير صحيح");const first=new Date(y,m,1).getDay(),days=new Date(y,m+1,0).getDate(),headers=["أحد","إثن","ثلا","أرب","خمي","جمع","سبت"];let rows=[headers.join("  ")],line="   ".repeat(first);for(let d=1;d<=days;d++){line+=String(d).padStart(2," ")+"  ";if((first+d)%7===0){rows.push(line.trimEnd());line="";}}if(line.trim())rows.push(line.trimEnd());setOut(`${new Date(y,m,1).toLocaleString("ar-EG",{month:"long",year:"numeric"})}\n\n${rows.join("\n")}`);break;}
        case "budget":{const income=num("hubIncome"),spent=num("hubSpent"),left=income-spent;if(income<0||spent<0)throw Error("استخدم أرقامًا موجبة");setOut(`الدخل: ${income.toFixed(2)}\nالمصروفات: ${spent.toFixed(2)}\nالمتبقي: ${left.toFixed(2)}\nنسبة المصروفات: ${income?((spent/income)*100).toFixed(1):"—"}%`);break;}
        case "expenses":{const amount=num("hubAmount"),category=val("hubCategory").trim()||"عام",note=val("hubNote").trim();if(amount<=0)throw Error("اكتب قيمة أكبر من صفر");const arr=safeLocalRead("black_hub_expenses",[]);arr.unshift({amount,category,note,date:new Date().toISOString()});safeLocalWrite("black_hub_expenses",arr.slice(0,500));renderExpenses();setOut("تم تسجيل المصروف محليًا.");break;}
        case "habits":{const name=val("hubHabit").trim();if(!name)throw Error("اكتب اسم العادة");const arr=safeLocalRead("black_hub_habits",[]);if(arr.some(x=>x.name.toLowerCase()===name.toLowerCase()))throw Error("العادة موجودة بالفعل");arr.push({name,done:[]});safeLocalWrite("black_hub_habits",arr);$h("hubHabit").value="";renderHabits();setOut("تمت إضافة العادة. علّم المربع عند إنجازها كل يوم.");break;}
        case "countdown":startCountdown(num("hubSeconds",60));break;
        case "journal":{const date=val("hubJournalDate")||new Date().toISOString().slice(0,10);if(!input.trim())throw Error("اكتب محتوى المذكرة");const all=safeLocalRead("black_hub_journal",{});all[date]=input;safeLocalWrite("black_hub_journal",all);setOut(`تم حفظ مذكرة ${date} على هذا الجهاز.`);break;}
        case "planner":{const task=val("hubTask").trim();if(!task)throw Error("اكتب اسم المهمة");const arr=safeLocalRead("black_hub_planner",[]);arr.push({date:val("hubPlanDate"),time:val("hubPlanTime"),task,details:val("hubPlanDetails")});safeLocalWrite("black_hub_planner",arr);renderPlanner();setOut("تم حفظ الموعد في مخططك المحلي.");break;}

        case "videoThumb":{const f=fileSelected();if(!f.type.startsWith("video/"))throw Error("اختار ملف فيديو صحيح");const url=URL.createObjectURL(f),video=document.createElement("video");video.preload="metadata";video.muted=true;video.src=url;await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=()=>reject(Error("تعذر فتح الفيديو"));});const target=Math.min(.5,Math.max(0,video.duration/3));video.currentTime=target;await new Promise((resolve,reject)=>{video.onseeked=resolve;video.onerror=()=>reject(Error("تعذر قراءة إطار الفيديو"));});const c=document.createElement("canvas");c.width=video.videoWidth;c.height=video.videoHeight;c.getContext("2d").drawImage(video,0,0);const blob=await new Promise(resolve=>c.toBlob(resolve,"image/jpeg",.9));URL.revokeObjectURL(url);if(!blob)throw Error("تعذر تكوين الصورة المصغرة");download("video-thumbnail.jpg",blob,"image/jpeg");setOut(`تم استخراج صورة مصغرة.\nالأبعاد: ${c.width} × ${c.height}\nمدة الفيديو: ${video.duration.toFixed(1)} ثانية.`);break;}
        case "audioInfo":{const f=fileSelected();if(!f.type.startsWith("audio/")&&!/\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(f.name))throw Error("اختار ملفًا صوتيًا");const url=URL.createObjectURL(f),audio=document.createElement("audio");audio.preload="metadata";try{const ready=new Promise((resolve,reject)=>{audio.onloadedmetadata=resolve;audio.onerror=()=>reject(Error("تعذر قراءة الملف الصوتي"));});audio.src=url;await ready;setOut(`الاسم: ${f.name}\nالنوع: ${f.type||"غير معروف"}\nالحجم: ${(f.size/1024).toFixed(2)} KB\nالمدة: ${Number.isFinite(audio.duration)?fmtDuration(audio.duration)+" ("+audio.duration.toFixed(2)+" ثانية)":"غير متاحة"}`);}finally{URL.revokeObjectURL(url);}break;}
        case "imagePalette":{const f=fileSelected();if(!f.type.startsWith("image/"))throw Error("اختار صورة صحيحة");const img=await loadImage(f),c=document.createElement("canvas"),scale=Math.min(80/img.width,80/img.height),w=Math.max(1,Math.round(img.width*scale)),h=Math.max(1,Math.round(img.height*scale));c.width=w;c.height=h;const ctx=c.getContext("2d");ctx.drawImage(img,0,0,w,h);if(img.close)img.close();const data=ctx.getImageData(0,0,w,h).data,map=new Map();for(let i=0;i<data.length;i+=4){if(data[i+3]<128)continue;const r=Math.round(data[i]/32)*32,g=Math.round(data[i+1]/32)*32,b=Math.round(data[i+2]/32)*32,k=[Math.min(255,r),Math.min(255,g),Math.min(255,b)].map(x=>x.toString(16).padStart(2,"0")).join("");map.set(k,(map.get(k)||0)+1);}const top=[...map].sort((a,b)=>b[1]-a[1]).slice(0,8),wrap=document.createElement("div");wrap.className="hub-palette";top.forEach(([hex,n])=>{const b=document.createElement("button");b.type="button";b.style.background="#"+hex;b.title="#"+hex+" · "+n+" pixels";b.textContent="#"+hex; b.addEventListener("click",async()=>{const ok=await copyText("#"+hex);notify(ok?"تم نسخ اللون":"تعذر النسخ");});wrap.append(b);});output.replaceChildren(wrap);outputValue=top.map(([hex,n])=>`#${hex} (${n})`).join("\n");break;}
        case "imageCrop":{const f=fileSelected(),img=await loadImage(f);const x=Math.max(0,Math.floor(num("hubCropX"))),y=Math.max(0,Math.floor(num("hubCropY"))),w=Math.min(img.width-x,Math.floor(num("hubCropW",400))),h=Math.min(img.height-y,Math.floor(num("hubCropH",400)));if(w<1||h<1)throw Error(`المساحة خارج الصورة. أبعادها ${img.width}×${img.height}`);const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d").drawImage(img,x,y,w,h,0,0,w,h);if(img.close)img.close();const blob=await new Promise(resolve=>c.toBlob(resolve,"image/png"));download("black-crop.png",blob,"image/png");setOut(`تم قص الصورة.\nالمساحة: ${x}, ${y}, ${w}×${h}`);break;}
        case "quoteCard":{const quote=val("hubQuote").trim();if(!quote)throw Error("اكتب الاقتباس أولاً");const c=document.createElement("canvas");c.width=1200;c.height=630;const ctx=c.getContext("2d");ctx.fillStyle=val("hubQuoteBg");ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle=val("hubQuoteFg");ctx.textAlign="center";ctx.textBaseline="middle";ctx.font="bold 48px Arial";const words=quote.split(/\s+/),lines=[];let line="";for(const word of words){const test=line?line+" "+word:word;if(ctx.measureText(test).width>980&&line){lines.push(line);line=word;}else line=test;}if(line)lines.push(line);const lineHeight=66,start=315-(lines.length-1)*lineHeight/2;lines.slice(0,6).forEach((ln,i)=>ctx.fillText(ln,600,start+i*lineHeight,980));if(val("hubAuthor").trim()){ctx.font="28px Arial";ctx.fillText("— "+val("hubAuthor").trim(),600,560,980);}const blob=await new Promise(resolve=>c.toBlob(resolve,"image/png"));download("black-quote-card.png",blob,"image/png");setOut("تم تصميم بطاقة الاقتباس وتنزيلها بمقاس 1200×630.");break;}
        case "filetype":{const f=fileSelected(),b=new Uint8Array(await f.slice(0,32).arrayBuffer()),starts=(...a)=>a.every((v,i)=>b[i]===v);let type="غير معروف من الترويسة";if(starts(0x89,0x50,0x4e,0x47))type="PNG image";else if(starts(0xff,0xd8,0xff))type="JPEG image";else if(starts(0x47,0x49,0x46,0x38))type="GIF image";else if(starts(0x25,0x50,0x44,0x46))type="PDF document";else if(starts(0x50,0x4b,0x03,0x04))type="ZIP archive / Office package";else if(String.fromCharCode(...b.slice(0,4))==="RIFF"&&String.fromCharCode(...b.slice(8,12))==="WEBP")type="WebP image";else if(String.fromCharCode(...b.slice(4,8))==="ftyp")type="MP4 / ISO Base Media";else if(starts(0x49,0x44,0x33)||starts(0xff,0xfb))type="MP3 audio";else if(starts(0x4f,0x67,0x67,0x53))type="OGG media";else if(starts(0x52,0x61,0x72,0x21))type="RAR archive";else if(starts(0x37,0x7a,0xbc,0xaf,0x27,0x1c))type="7-Zip archive";setOut(`الاسم: ${f.name}\nالامتداد: ${(f.name.split(".").pop()||"").toLowerCase()}\nMIME المعلن: ${f.type||"غير محدد"}\nالنوع من الترويسة: ${type}\nملاحظة: الفحص تعريفي وليس فحصًا أمنيًا للملف.`);break;}
        case "csvstats":{const rows=parseCsv(input);if(rows.length<2)throw Error("أدخل صف عناوين وصف بيانات واحدًا على الأقل");const headers=rows[0],result=[];headers.forEach((head,i)=>{const values=rows.slice(1).map(r=>String(r[i]??"").trim()).filter(v=>v!=="").map(v=>Number(v.replace(/,/g,""))).filter(Number.isFinite);if(values.length)result.push(`${head}: عدد ${values.length} · مجموع ${values.reduce((a,b)=>a+b,0).toFixed(2)} · متوسط ${(values.reduce((a,b)=>a+b,0)/values.length).toFixed(2)} · أصغر ${Math.min(...values)} · أكبر ${Math.max(...values)}`);});setOut(`عدد الصفوف: ${rows.length-1}\nعدد الأعمدة: ${headers.length}\n\n${result.join("\n")||"لم يتم العثور على أعمدة رقمية."}`);break;}
        case "dataurl":{const f=fileSelected();if(f.size>15*1024*1024)throw Error("الحد الأقصى لهذه الأداة 15 MB حتى لا يتجمّد المتصفح");const reader=new FileReader();const data=await new Promise((resolve,reject)=>{reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error("تعذر قراءة الملف"));reader.readAsDataURL(f);});setOut(String(data));break;}
        default:{const standalone=BLACK_STANDALONE_TOOL_MAP.get(t);if(!standalone)throw Error("الأداة غير معروفة أو لم يتم ربطها بعد.");setOut(await soloRun(standalone,input,val("hubAux")));break;}
      }
    } catch(error) { setOut("تعذر تنفيذ الأداة: "+(error?.message||String(error))); }
  };

  const startRecording = async kind => {
    if(typeof MediaRecorder==="undefined")throw Error("التسجيل غير مدعوم في هذا المتصفح");
    if(!navigator.mediaDevices)throw Error("التسجيل يحتاج HTTPS وصلاحية من المتصفح");
    const stream=kind==="audio"?await navigator.mediaDevices.getUserMedia({audio:true}):await navigator.mediaDevices.getDisplayMedia({video:true,audio:true});
    mediaChunks=[];mediaRecorder=new MediaRecorder(stream);mediaRecorder.ondataavailable=e=>{if(e.data?.size)mediaChunks.push(e.data);};
    mediaRecorder.onstop=()=>{const blob=new Blob(mediaChunks,{type:mediaRecorder.mimeType|| (kind==="audio"?"audio/webm":"video/webm")}),url=URL.createObjectURL(blob),media=document.createElement(kind==="audio"?"audio":"video"),a=document.createElement("a");media.controls=true;media.src=url;media.style.maxWidth="100%";a.href=url;a.download=kind==="audio"?"black-hub-audio.webm":"black-hub-screen.webm";a.textContent="تنزيل التسجيل";a.className="hub-download-link";stream.getTracks().forEach(track=>track.stop());setTimerActionLabel("بدء التسجيل");setOut(`اكتمل التسجيل. الحجم: ${(blob.size/1024).toFixed(1)} KB`);output.prepend(media);output.append(a);};
    stream.getTracks().forEach(track=>track.addEventListener("ended",()=>{if(mediaRecorder?.state==="recording")mediaRecorder.stop();}));mediaRecorder.start();setOut("التسجيل يعمل الآن. اضغط الزر مرة أخرى لإيقافه وحفظ الملف.");setTimerActionLabel("إيقاف التسجيل");
  };

  grid.addEventListener("click",e=>{const b=e.target.closest("[data-hub-tool]");if(b)openTool(b.dataset.hubTool);});
  $h("hubRunTool").addEventListener("click",()=>{if(mediaRecorder?.state==="recording"){mediaRecorder.stop();setTimerActionLabel("جاري تجهيز التسجيل...");return;}if(activeTool==="listen"&&recognition){try{recognition.stop();}catch{}recognition=null;setTimerActionLabel("بدء الإملاء");setOut("تم إيقاف الإملاء.");return;}run();});
  $h("hubCopyOutput").addEventListener("click",async()=>{const ok=await copyText(outputValue);notify(ok?"تم نسخ النتيجة":"تعذر النسخ؛ حدّد النتيجة وانسخها.");});
  $h("hubDownloadOutput").addEventListener("click",()=>download("black-hub-result.txt",outputValue));
  $h("hubCloseTool").addEventListener("click",()=>{workspace.hidden=true;pauseRunningTimers();if(recognition){try{recognition.stop();}catch{}recognition=null;}if(mediaRecorder?.state==="recording")mediaRecorder.stop();});
  $h("hubSearch").addEventListener("input",renderGrid);$h("hubClearSearch").addEventListener("click",()=>{$h("hubSearch").value="";renderGrid();});
  root.querySelector(".hub-categories").addEventListener("click",e=>{const b=e.target.closest("[data-hub-category]");if(!b)return;activeCategory=b.dataset.hubCategory;root.querySelectorAll("[data-hub-category]").forEach(x=>x.classList.toggle("active",x===b));renderGrid();});
  body.addEventListener("click",e=>{if(e.target.id==="hubLapBtn")addLap();if(e.target.id==="hubTimerReset"){if(activeTool==="stopwatch")resetStopwatch();else resetFocusTimer();}});
  $h("blackHubBackBtn").addEventListener("click",()=>{pauseRunningTimers();if(recognition){try{recognition.stop();}catch{}recognition=null;}if(mediaRecorder?.state==="recording")mediaRecorder.stop();if(typeof showScreen==="function")showScreen("mainScreen");else{root.hidden=true;document.getElementById("mainScreen")?.removeAttribute("hidden");}});
  $h("blackHubOpenBtn")?.addEventListener("click",()=>{renderGrid();if(typeof showScreen==="function")showScreen("blackHubScreen");});
  $h("blackHubDeveloperBtn")?.addEventListener("click",()=>{renderGrid();if(typeof showScreen==="function")showScreen("blackHubScreen");});
  body.addEventListener("change",e=>{if(e.target.id==="hubMode")run();if(e.target.id==="hubMinutes"&&activeTool==="pomodoro")updateTimerText(`${e.target.value}:00`);if(e.target.id==="hubJournalDate"){const data=safeLocalRead("black_hub_journal",{});$h("hubInput").value=data[e.target.value]||"";}});
  $h("hubToolBody").addEventListener("input",e=>{if(activeTool==="journal"&&e.target.id==="hubInput"){const date=val("hubJournalDate"),data=safeLocalRead("black_hub_journal",{});data[date]=e.target.value;safeLocalWrite("black_hub_journal",data);}});
  $h("hubToolBody").addEventListener("change",e=>{if(e.target.id==="hubJournalDate"){const data=safeLocalRead("black_hub_journal",{});$h("hubInput").value=data[e.target.value]||"";}});
  renderGrid();
})();



/* ======================================================================
   BLACK PLUS — 200 core BLACK CHAT features (separate from BLACK HUB)
   Settings are local to this browser/account unless the feature explicitly
   writes through the existing Firebase paths.
====================================================================== */
const BLACK_PLUS_FEATURES = [
  // Messages — 10
  {id:"msgTimestamp",title:"توقيت كل رسالة",desc:"إظهار وقت إرسال كل رسالة بجانب محتواها.",cat:"messages"},
  {id:"msgDaySeparators",title:"فواصل الأيام",desc:"تقسيم سجل المحادثة بعناوين اليوم والتاريخ.",cat:"messages"},
  {id:"msgSafeLinks",title:"روابط قابلة للفتح بأمان",desc:"تحويل روابط http وhttps داخل الرسائل إلى روابط واضحة وآمنة.",cat:"messages"},
  {id:"msgMentionHighlight",title:"تمييز الإشارات",desc:"إبراز أسماء المستخدمين التي تبدأ بعلامة @ داخل النص.",cat:"messages"},
  {id:"msgCompact",title:"فقاعات رسائل مضغوطة",desc:"تقليل المسافات لعرض رسائل أكثر على الشاشة.",cat:"messages"},
  {id:"msgLargeText",title:"خط رسائل أوضح",desc:"تكبير خط الرسائل لتحسين القراءة.",cat:"messages"},
  {id:"msgHideReactions",title:"إخفاء شريط التفاعلات",desc:"إخفاء رموز التفاعل أسفل الرسائل عند الحاجة.",cat:"messages"},
  {id:"msgHideReceipts",title:"إخفاء علامات الإرسال",desc:"إخفاء علامات التسليم والمشاهدة على جهازك فقط.",cat:"messages"},
  {id:"msgSmartScroll",title:"تمرير ذكي للرسائل",desc:"العودة لآخر رسالة تلقائيًا عندما تكون بالفعل أسفل المحادثة.",cat:"messages"},
  {id:"msgAutoDraft",title:"حفظ المسودة التلقائي",desc:"الاحتفاظ بما تكتبه عند الانتقال بين المحادثات.",cat:"messages"},
  // Chats — 10
  {id:"chatSortAlpha",title:"ترتيب المحادثات بالاسم",desc:"ترتيب الأسماء أبجديًا بدل آخر نشاط.",cat:"chats"},
  {id:"chatActivity",title:"وقت آخر نشاط",desc:"إظهار وقت آخر رسالة في قائمة المحادثات.",cat:"chats"},
  {id:"chatBlurPreview",title:"إخفاء معاينة الرسائل",desc:"تمويه نص آخر رسالة في القائمة حتى تفتح المحادثة.",cat:"chats"},
  {id:"chatCompactRows",title:"قائمة محادثات مضغوطة",desc:"تقليل ارتفاع صفوف المحادثات لتناسب شاشة الهاتف.",cat:"chats"},
  {id:"chatShowAvatars",title:"صور الحسابات في القائمة",desc:"إظهار صور الأشخاص بجانب المحادثات.",cat:"chats"},
  {id:"chatFavoritesFirst",title:"المفضلة أولًا",desc:"إبقاء المحادثات المفضلة أعلى القائمة.",cat:"chats"},
  {id:"chatHideArchived",title:"إخفاء المؤرشف",desc:"إبعاد المحادثات المؤرشفة من القائمة الأساسية.",cat:"chats"},
  {id:"chatUnreadFilter",title:"عرض غير المقروء فقط",desc:"إظهار المحادثات التي تحتوي رسائل لم تُقرأ ضمن آخر 50 رسالة محمّلة.",cat:"chats"},
  {id:"chatLiveSearch",title:"بحث محلي فوري",desc:"البحث داخل أسماء ومعاينات محادثاتك دون البحث عن مستخدمين جدد.",cat:"chats"},
  {id:"chatConfirmExit",title:"تأكيد مغادرة المحادثة",desc:"طلب تأكيد قبل الرجوع من شاشة المحادثة.",cat:"chats"},
  // Privacy — 10
  {id:"privacyHideOnline",title:"إخفاء حالة الاتصال",desc:"عدم عرض نقطة الاتصال أو عبارة متصل الآن في المحادثة.",cat:"privacy"},
  {id:"privacyHideLastSeen",title:"إخفاء آخر ظهور",desc:"استبدال وقت آخر ظهور بعبارة غير متاح على جهازك.",cat:"privacy"},
  {id:"privacyNoReadReceipts",title:"إيقاف إيصالات القراءة",desc:"إيقاف إرسال علامة المشاهدة؛ إيصال التسليم يظل مستقلًا.",cat:"privacy"},
  {id:"privacyGenericPreview",title:"معاينات إشعارات خاصة",desc:"عرض رسالة جديدة دون كشف نصها على شاشة الإشعارات.",cat:"privacy"},
  {id:"privacyGhostDefault",title:"وضع الشبح الافتراضي",desc:"نشر حالة وجود مخفية عند اتصال التطبيق بقاعدة البيانات.",cat:"privacy"},
  {id:"privacyHidePhone",title:"إخفاء رقم الهاتف من الشاشة",desc:"إخفاء حقل الهاتف في صفحة الملف الشخصي على جهازك.",cat:"privacy"},
  {id:"privacyHideAvatar",title:"إخفاء معاينة صورتك",desc:"إخفاء صورة الحساب وحقل تغييرها في صفحة ملفك على هذا الجهاز.",cat:"privacy"},
  {id:"privacyBlurOnHide",title:"تمويه عند مغادرة التطبيق",desc:"تمويه واجهة التطبيق عندما تنتقل إلى تطبيق أو تبويب آخر.",cat:"privacy"},
  {id:"privacyAppLock",title:"قفل التطبيق برمز محلي",desc:"قفل الشاشة برمز PIN محفوظ كاشتقاق تشفيري محلي، وليس كلمة مرور Firebase.",cat:"privacy"},
  {id:"privacyBlockCalls",title:"رفض المكالمات تلقائيًا",desc:"رفض دعوات المكالمات الواردة تلقائيًا أثناء تفعيل هذا الخيار.",cat:"privacy"},
  // Notifications — 10
  {id:"notifyPrivate",title:"تنبيهات المحادثات الخاصة",desc:"السماح بتنبيهات الرسائل الفردية.",cat:"notifications"},
  {id:"notifyGroups",title:"تنبيهات الجروبات",desc:"السماح بتنبيهات رسائل المجموعات.",cat:"notifications"},
  {id:"notifyCalls",title:"رنة المكالمات الواردة",desc:"تشغيل أو كتم نغمة الرنين للمكالمات الواردة داخل التطبيق.",cat:"notifications"},
  {id:"notifyStories",title:"تنبيهات الحالات",desc:"إظهار تنبيهات الحالات الجديدة التي يلتقطها التطبيق.",cat:"notifications"},
  {id:"notifySound",title:"صوت الرسائل",desc:"تشغيل نغمة الرسائل باستخدام إعداد النغمة الحالي.",cat:"notifications"},
  {id:"notifyVibrate",title:"اهتزاز التنبيهات",desc:"استخدام اهتزاز الجهاز عندما يسمح المتصفح بذلك.",cat:"notifications"},
  {id:"notifyQuietHours",title:"ساعات الهدوء",desc:"إيقاف أصوات ورسائل التنبيه المحلية بين الوقتين المحددين أعلاه.",cat:"notifications"},
  {id:"notifyDesktop",title:"إشعارات المتصفح",desc:"السماح بإشعار نظام التشغيل بعد منح الإذن.",cat:"notifications"},
  {id:"notifyPreview",title:"معاينة نص الإشعار",desc:"إظهار محتوى الرسالة في الإشعار بدل عبارة رسالة جديدة.",cat:"notifications"},
  {id:"notifyInApp",title:"تنبيهات داخل التطبيق",desc:"إظهار إشعار صغير داخل BLACK CHAT عند وصول رسالة جديدة.",cat:"notifications"},
  // Groups — 10
  {id:"groupSortAlpha",title:"ترتيب الجروبات بالاسم",desc:"عرض الجروبات أبجديًا.",cat:"groups"},
  {id:"groupCompactRows",title:"صفوف جروبات مضغوطة",desc:"تقليل ارتفاع كل جروب في القائمة.",cat:"groups"},
  {id:"groupShowCount",title:"عدد أعضاء الجروب",desc:"إظهار عدد الأعضاء بجوار اسم الجروب.",cat:"groups"},
  {id:"groupMuteDefault",title:"كتم الجروب الحالي بسرعة",desc:"يضيف زر كتم محلي بجوار كل جروب.",cat:"groups"},
  {id:"groupAutoDraft",title:"مسودات الجروبات",desc:"حفظ مسودة الكتابة لكل جروب على حدة.",cat:"groups"},
  {id:"groupMessageTime",title:"وقت رسائل الجروب",desc:"إظهار توقيت الرسائل في مجموعاتك.",cat:"groups"},
  {id:"groupHighlightMentions",title:"تمييز الإشارات في الجروبات",desc:"تمييز @ داخل رسائل المجموعات.",cat:"groups"},
  {id:"groupConfirmSend",title:"تأكيد الرسائل الطويلة",desc:"طلب تأكيد قبل إرسال رسالة طويلة إلى جروب.",cat:"groups"},
  {id:"groupAdminLabels",title:"علامات المشرفين",desc:"إظهار رتبة المشرف والمالك داخل واجهة إدارة المجموعة.",cat:"groups"},
  {id:"groupFavoritesFirst",title:"الجروبات المفضلة أولًا",desc:"عرض الجروبات المفضلة قبل باقي الجروبات.",cat:"groups"},
  // Stories — 10
  {id:"storyMuteVideo",title:"تشغيل فيديو الحالة بدون صوت",desc:"كتم صوت فيديو الحالة تلقائيًا عند فتحها.",cat:"stories"},
  {id:"storyAutoAdvance",title:"الانتقال التلقائي للحالة التالية",desc:"الانتقال بعد 8 ثوانٍ للصور أو انتهاء الفيديو.",cat:"stories"},
  {id:"storyHideCaption",title:"إخفاء وصف الحالة",desc:"إخفاء النص أسفل صورة أو فيديو الحالة.",cat:"stories"},
  {id:"storyReplyEnabled",title:"الرد على الحالات",desc:"إظهار خانة الرد على حالات الآخرين.",cat:"stories"},
  {id:"storyReactionEnabled",title:"تفاعلات الحالات",desc:"إظهار أزرار التفاعل على حالات الآخرين.",cat:"stories"},
  {id:"storyDownload",title:"حفظ الحالة المفتوحة",desc:"إظهار زر لتنزيل ملف الحالة التي فتحتها إذا سمح رابط الوسائط.",cat:"stories"},
  {id:"storySaveArchive",title:"أرشيف الحالات المشاهدة",desc:"حفظ بيانات الحالة التي شاهدتها محليًا في سجل خاص.",cat:"stories"},
  {id:"storyConfirmPublish",title:"تأكيد نشر الحالة",desc:"طلب تأكيد قبل رفع الحالة إلى الخدمة.",cat:"stories"},
  {id:"storyHideOwn",title:"إخفاء حالتك من الشريط",desc:"عدم عرض بطاقة حالتك ضمن شريط الحالات على جهازك.",cat:"stories"},
  {id:"storyViewProgress",title:"مؤشر تقدم الحالة",desc:"إظهار شريط يوضح تقدم مدة عرض الحالة.",cat:"stories"},
  // Calls — 10
  {id:"callAudioOnly",title:"المكالمات الصوتية افتراضيًا",desc:"تحويل طلب مكالمة الفيديو إلى مكالمة صوتية.",cat:"calls"},
  {id:"callMuteStart",title:"بدء المكالمة والميكروفون مكتوم",desc:"كتم مسار الميكروفون المحلي فور بدء المكالمة.",cat:"calls"},
  {id:"callCameraOff",title:"بدء الفيديو والكاميرا مغلقة",desc:"إبقاء الكاميرا مغلقة حتى تشغيلها يدويًا.",cat:"calls"},
  {id:"callShowSelfPreview",title:"معاينة صورتك أثناء المكالمة",desc:"إظهار معاينة الكاميرا المحلية أثناء الفيديو.",cat:"calls"},
  {id:"callLowData",title:"جودة فيديو موفرة للبيانات",desc:"طلب دقة ومعدل إطارات أقل للمكالمات المرئية.",cat:"calls"},
  {id:"callTimer",title:"عداد مدة المكالمة",desc:"إظهار مدة المكالمة على شاشة الاتصال.",cat:"calls"},
  {id:"callVibrate",title:"اهتزاز المكالمات",desc:"اهتزاز الهاتف عند وصول مكالمة إذا دعم المتصفح ذلك.",cat:"calls"},
  {id:"callConfirmEnd",title:"تأكيد إنهاء المكالمة",desc:"طلب تأكيد عند الضغط على زر إنهاء المكالمة.",cat:"calls"},
  {id:"callHistory",title:"سجل المكالمات المحلي",desc:"حفظ وقت ونوع ومدة المكالمات على هذا الجهاز.",cat:"calls"},
  {id:"callBackgroundAudio",title:"تجهيز صوت المكالمة للخلفية",desc:"إبقاء عنصر الصوت البعيد مهيأ عند الانتقال للخلفية؛ استمرار التشغيل نفسه يخضع لسياسة المتصفح والنظام.",cat:"calls"},
  // Profile — 10
  {id:"profileStatusText",title:"حالة شخصية قصيرة",desc:"إضافة عبارة حالة من 80 حرفًا لملفك وتخزينها في الملف العام.",cat:"profile"},
  {id:"profileShowCode",title:"إظهار كود حسابك",desc:"عرض كود BC الخاص بك في بطاقة الحساب والملف الشخصي.",cat:"profile"},
  {id:"profileQuickCopy",title:"نسخ الكود من الملف الشخصي",desc:"إضافة زر سريع لنسخ كود المستخدم من صفحة الملف.",cat:"profile"},
  {id:"profileCharCounter",title:"عداد أحرف الحالة",desc:"إظهار عدد أحرف حالتك أثناء الكتابة.",cat:"profile"},
  {id:"profileSaveDraft",title:"مسودة الملف الشخصي",desc:"حفظ الاسم والنبذة والحالة محليًا أثناء تعديل الملف.",cat:"profile"},
  {id:"profileHidePhone",title:"إخفاء حقل الهاتف",desc:"إخفاء حقل رقم هاتفك من واجهة الملف الشخصي المحلية.",cat:"profile"},
  {id:"profileHideAvatar",title:"إخفاء صورة الملف الشخصي",desc:"إخفاء معاينة الصورة والتحكم في رفعها داخل صفحة ملفك.",cat:"profile"},
  {id:"profileCompact",title:"بطاقة ملف مضغوطة",desc:"تقليل المساحات في عناصر الملف الشخصي.",cat:"profile"},
  {id:"profileShareCard",title:"مشاركة بطاقة حسابك",desc:"إنشاء نص جاهز باسمك وكودك ورابط الصفحة للمشاركة.",cat:"profile"},
  {id:"profileStatusExpiry",title:"تذكير بتحديث الحالة",desc:"عرض تذكير محلي بعد 24 ساعة لمراجعة حالتك الشخصية.",cat:"profile"},
  // Accessibility — 10
  {id:"accessLargeTargets",title:"أزرار أكبر للمس",desc:"زيادة الحد الأدنى لارتفاع الأزرار لتسهيل الضغط.",cat:"accessibility"},
  {id:"accessHighContrast",title:"تباين أعلى",desc:"رفع تباين النصوص والحدود لتحسين وضوح الواجهة.",cat:"accessibility"},
  {id:"accessReducedMotion",title:"تقليل الحركة",desc:"تقليل الحركات والانتقالات في التطبيق.",cat:"accessibility"},
  {id:"accessTextScale",title:"تكبير النص العام",desc:"تكبير النص في الواجهة وليس الرسائل فقط.",cat:"accessibility"},
  {id:"accessFocusMode",title:"وضع التركيز",desc:"تقليل بروز رأس المحادثة أثناء القراءة.",cat:"accessibility"},
  {id:"accessKeyboardShortcuts",title:"اختصارات لوحة المفاتيح",desc:"Alt+1 للرئيسية، Alt+2 للمحادثات، Escape للرجوع.",cat:"accessibility"},
  {id:"accessOneHanded",title:"وضع الاستخدام بيد واحدة",desc:"زيادة المساحة الجانبية حول شريط الكتابة على الهاتف.",cat:"accessibility"},
  {id:"accessReaderMode",title:"وضع قراءة الرسائل",desc:"تحسين قابلية تحديد النص ورفع تباعد سطور الرسائل.",cat:"accessibility"},
  {id:"accessLineSpacing",title:"تباعد سطور أكبر",desc:"زيادة المسافة بين السطور لتسهيل القراءة.",cat:"accessibility"},
  {id:"accessColorAssist",title:"ألوان واجهة أوضح",desc:"تقوية حدود العناصر وحالات التحديد لتسهيل تمييزها.",cat:"accessibility"},
  // Data & account — 10
  {id:"dataSaver",title:"توفير استهلاك البيانات",desc:"تقليل معاينات الوسائط وتحميلها عند الحاجة.",cat:"data"},
  {id:"dataConfirmUpload",title:"تأكيد رفع المرفقات",desc:"طلب تأكيد ثانٍ قبل رفع الصور والفيديو والملفات.",cat:"data"},
  {id:"dataBackupSettings",title:"نسخة احتياطية للإعدادات",desc:"تنزيل إعدادات BLACK PLUS وقوائمك المحلية كملف JSON.",cat:"data",type:"action"},
  {id:"dataExportChats",title:"تصدير نسخة من محادثاتك",desc:"تنزيل نسخة JSON من المحادثات والجروبات التي تسمح قواعد Firebase بقراءتها.",cat:"data",type:"action"},
  {id:"dataCleanDrafts",title:"تنظيف المسودات القديمة",desc:"حذف مسودات الكتابة المحلية دون حذف رسائلك على Firebase.",cat:"data",type:"action"},
  {id:"dataClearCache",title:"تنظيف ذاكرة التطبيق المحلية",desc:"مسح ذاكرة الملفات المؤقتة وذاكرة ملفات المستخدم المؤقتة فقط.",cat:"data",type:"action"},
  {id:"dataStorageInfo",title:"معلومات مساحة التخزين",desc:"عرض المساحة المحلية المتاحة والمستخدمة إذا دعم المتصفح ذلك.",cat:"data",type:"action"},
  {id:"dataDiagnostics",title:"فحص سلامة التطبيق",desc:"فحص العناصر الأساسية ودعم المتصفح وحالة المصادقة والاتصال.",cat:"data",type:"action"},
  {id:"dataActivityLog",title:"سجل نشاط محلي",desc:"تسجيل أحداث إدارة BLACK PLUS على هذا الجهاز فقط.",cat:"data"},
  {id:"dataRestoreDefaults",title:"استعادة الإعدادات الافتراضية",desc:"إعادة جميع إعدادات BLACK PLUS إلى القيم الافتراضية دون حذف حسابك أو محادثاتك.",cat:"data",type:"action"}
];

const BLACK_PLUS_CATEGORIES = {
  all:"كل المميزات",messages:"الرسائل",chats:"المحادثات",privacy:"الخصوصية",notifications:"الإشعارات",groups:"الجروبات",stories:"الحالات",calls:"المكالمات",profile:"الملف الشخصي",accessibility:"سهولة الاستخدام",data:"البيانات والحساب"
};
const BLACK_PLUS_DEFAULTS = {
  msgTimestamp:true,msgSafeLinks:true,msgMentionHighlight:true,msgSmartScroll:true,msgAutoDraft:true,
  chatActivity:true,chatShowAvatars:true,chatFavoritesFirst:true,chatLiveSearch:true,
  notifyPrivate:true,notifyGroups:true,notifyCalls:true,notifySound:true,notifyDesktop:false,notifyPreview:true,notifyInApp:true,
  groupAutoDraft:true,groupMessageTime:true,groupHighlightMentions:true,groupShowCount:true,groupFavoritesFirst:true,
  storyMuteVideo:true,storyReplyEnabled:true,storyReactionEnabled:true,storyDownload:true,storyViewProgress:true,
  callShowSelfPreview:true,callTimer:true,callBackgroundAudio:true,
  profileStatusText:true,profileShowCode:true,profileCharCounter:true,profileSaveDraft:true,
  accessLargeTargets:false,accessHighContrast:false,accessReducedMotion:false,accessTextScale:false,
  dataSaver:false,dataConfirmUpload:true,dataActivityLog:false
};
const blackPlusStoreKey = () => `black_plus_features_v1_${currentUser?.uid || "guest"}`;
const blackPlusListsKey = () => `black_plus_lists_v1_${currentUser?.uid || "guest"}`;
let blackPlusState = {};
let blackPlusLists = {favorites:[],archived:[],mutedGroups:[]};
let blackPlusCategory = "all";
let blackPlusStoryTimer = null;
let blackPlusStoryProgressTimer = null;
let blackPlusSeenStoryIds = null;
let blackPlusCallTimer = null;
let blackPlusCallStartedAt = 0;
let blackPlusLocked = false;
let blackPlusLockAttempts = 0;
let blackPlusLockCooldownUntil = 0;

function plusSafeParse(value,fallback){try{const v=JSON.parse(value);return v&&typeof v==="object"?v:fallback;}catch{return fallback;}}
function loadPlusState(){
  try{blackPlusState={...BLACK_PLUS_DEFAULTS,...plusSafeParse(localStorage.getItem(blackPlusStoreKey())||"{}",{})};}
  catch{blackPlusState={...BLACK_PLUS_DEFAULTS};}
  try{blackPlusLists={favorites:[],archived:[],mutedGroups:[],...plusSafeParse(localStorage.getItem(blackPlusListsKey())||"{}",{})};}
  catch{blackPlusLists={favorites:[],archived:[],mutedGroups:[]};}
  for(const k of ["favorites","archived","mutedGroups"])if(!Array.isArray(blackPlusLists[k]))blackPlusLists[k]=[];
  applyPlusFeatures();
  syncPlusQuietInputs();
}
function savePlusState(){try{localStorage.setItem(blackPlusStoreKey(),JSON.stringify(blackPlusState));}catch{toast("مساحة التخزين المحلية ممتلئة؛ بعض الإعدادات لم تُحفظ.");}}
function savePlusLists(){try{localStorage.setItem(blackPlusListsKey(),JSON.stringify(blackPlusLists));}catch{toast("تعذر حفظ قوائم المحادثات على الجهاز.");}}
function plusEnabled(id){return blackPlusState[id]===true;}
function plusRecord(action,detail=""){
  if(!plusEnabled("dataActivityLog"))return;
  try{const key=`black_plus_log_${currentUser?.uid||"guest"}`;const log=plusSafeParse(localStorage.getItem(key)||"[]",[]);log.unshift({action,detail:String(detail).slice(0,180),at:Date.now()});localStorage.setItem(key,JSON.stringify(log.slice(0,200)));}catch{}
}
function syncPlusQuietInputs(){const a=$("plusQuietStart"),b=$("plusQuietEnd");if(!a||!b)return;try{a.value=localStorage.getItem(`black_plus_quiet_start_${currentUser?.uid||"guest"}`)||"22:00";b.value=localStorage.getItem(`black_plus_quiet_end_${currentUser?.uid||"guest"}`)||"07:00";}catch{}}
function plusQuietNow(){
  if(!plusEnabled("notifyQuietHours"))return false;
  let a="22:00",b="07:00";try{a=localStorage.getItem(`black_plus_quiet_start_${currentUser?.uid||"guest"}`)||a;b=localStorage.getItem(`black_plus_quiet_end_${currentUser?.uid||"guest"}`)||b;}catch{}
  const toMin=v=>{const m=/^(\d{2}):(\d{2})$/.exec(v);return m?Number(m[1])*60+Number(m[2]):0;};
  const now=new Date(),n=now.getHours()*60+now.getMinutes(),start=toMin(a),end=toMin(b);
  if(start===end)return false;return start<end?(n>=start&&n<end):(n>=start||n<end);
}
function plusFeatureCount(){return BLACK_PLUS_FEATURES.filter(f=>plusEnabled(f.id)).length;}
function updatePlusCount(){const count=plusFeatureCount(),badge=$("plusEnabledBadge");if(badge)badge.textContent=`${count} / ${BLACK_PLUS_FEATURES.length} مفعّلة`;const results=$("blackPlusResultsCount");if(results)results.textContent=`${BLACK_PLUS_FEATURES.length} ميزة إجمالًا · ${count} مفعّلة`+ (blackPlusCategory!=="all"?` · ${BLACK_PLUS_CATEGORIES[blackPlusCategory]}`:"");}
function renderPlusGrid(){
  const grid=$("blackPlusGrid");if(!grid)return;
  const q=String($("blackPlusSearch")?.value||"").trim().toLocaleLowerCase();
  const items=BLACK_PLUS_FEATURES.filter(f=>(blackPlusCategory==="all"||f.cat===blackPlusCategory)&&(!q||`${f.title} ${f.desc} ${BLACK_PLUS_CATEGORIES[f.cat]}`.toLocaleLowerCase().includes(q)));
  grid.replaceChildren();
  items.forEach((f,index)=>{
    const card=document.createElement("article");card.className="plus-feature-card";card.dataset.plusFeature=f.id;
    const top=document.createElement("div");top.className="plus-feature-top";
    const icon=document.createElement("span");icon.className="plus-feature-icon";icon.textContent=(f.type==="action"?"↗":({messages:"✉",chats:"☷",privacy:"◈",notifications:"♬",groups:"♧",stories:"◉",calls:"☎",profile:"♙",accessibility:"◎",data:"▣"}[f.cat]||"✦"));
    const copy=document.createElement("div");copy.className="plus-feature-copy";
    const title=document.createElement("strong");title.textContent=`${BLACK_PLUS_FEATURES.findIndex(x=>x.id===f.id)+1}. ${f.title}`;
    const desc=document.createElement("p");desc.textContent=f.desc;copy.append(title,desc);top.append(icon,copy);card.append(top);
    const control=document.createElement("div");control.className="plus-feature-control";
    const state=document.createElement("small");state.textContent=f.type==="action"?"ميزة تنفيذية":"حالة الميزة";
    if(f.type==="action"){
      const button=document.createElement("button");button.type="button";button.className="plus-feature-action";button.dataset.plusAction=f.id;button.textContent="تنفيذ";control.append(state,button);
    }else{
      const label=document.createElement("label");label.className="plus-switch";label.setAttribute("aria-label",f.title);
      const input=document.createElement("input");input.type="checkbox";input.checked=plusEnabled(f.id);input.dataset.plusToggle=f.id;input.setAttribute("aria-label",`تفعيل ${f.title}`);
      const word=document.createElement("small");word.textContent=input.checked?"مفعّلة":"متوقفة";label.append(input,word);control.append(state,label);
    }
    card.append(control);grid.append(card);
  });
  updatePlusCount();
}
function applyPlusFeatures(){
  if(!document.documentElement)return;
  for(const f of BLACK_PLUS_FEATURES)document.documentElement.classList.toggle(`plus-${f.id}`,plusEnabled(f.id));
  if($("localChatFilter"))$("localChatFilter").hidden=!plusEnabled("chatLiveSearch");
  if($("profileStatus"))$("profileStatus").hidden=!plusEnabled("profileStatusText");
  if($("profileStatusCount"))$("profileStatusCount").hidden=!plusEnabled("profileCharCounter");
  if($("storyReplyRow"))$("storyReplyRow").hidden=!plusEnabled("storyReplyEnabled");
  document.querySelectorAll(".story-action-bar").forEach(x=>x.hidden=!plusEnabled("storyReactionEnabled"));
  if($("storyDownloadBtn"))$("storyDownloadBtn").hidden=!plusEnabled("storyDownload");
  updatePlusCount();
}
function renderPlusFeaturePage(){renderPlusGrid();syncPlusQuietInputs();}
function showPlusResult(text){const el=$("blackPlusActionResult");if(!el)return;el.hidden=false;el.textContent=String(text);el.scrollIntoView({behavior:"smooth",block:"nearest"});}
function plusDownload(filename,data,type="application/json;charset=utf-8"){
  const blob=data instanceof Blob?data:new Blob([typeof data==="string"?data:JSON.stringify(data,null,2)],{type});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
function plusScopeLocalStorage(){const prefix=`black_plus_log_${currentUser?.uid||"guest"}`;const keys=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&((k.startsWith("black_chat_draft_")&&k.includes(currentUser?.uid||"guest"))||k===prefix||k.startsWith(`black_plus_`)))keys.push(k);}return keys;}
async function runPlusAction(id){
  const result=$("blackPlusActionResult");if(result){result.hidden=false;result.textContent="جاري تنفيذ العملية...";}
  try{
    if(id==="dataBackupSettings"){
      const payload={app:"BLACK CHAT",kind:"BLACK PLUS settings backup",version:1,createdAt:new Date().toISOString(),features:blackPlusState,lists:blackPlusLists,quietHours:{start:localStorage.getItem(`black_plus_quiet_start_${currentUser?.uid||"guest"}`)||"22:00",end:localStorage.getItem(`black_plus_quiet_end_${currentUser?.uid||"guest"}`)||"07:00"}};
      plusDownload("BLACK_PLUS_SETTINGS_BACKUP.json",payload);showPlusResult("تم تنزيل نسخة إعدادات BLACK PLUS وقوائمك المحلية. لا تحتوي على كلمات مرور أو مفاتيح API.");plusRecord("backup-settings","تنزيل الإعدادات");
    }else if(id==="dataExportChats"){
      if(!currentUser)throw Error("سجل الدخول أولًا");
      const linksSnap=await get(ref(database,`userChats/${currentUser.uid}`));const ids=linksSnap.exists()?Object.keys(linksSnap.val()||{}).filter(k=>linksSnap.val()[k]===true):[];
      const conversations=[];
      for(const chatId of ids.slice(0,100)){
        const [chatSnap,msgSnap]=await Promise.all([get(ref(database,`chats/${chatId}`)),get(query(ref(database,`messages/${chatId}`),limitToLast(500)))]);
        if(chatSnap.exists())conversations.push({type:"private",id:chatId,chat:chatSnap.val(),messages:msgSnap.exists()?msgSnap.val():{}});
      }
      const groupsSnap=await get(ref(database,"groups"));const allGroups=groupsSnap.exists()?groupsSnap.val():{};
      for(const [groupId,g] of Object.entries(allGroups).filter(([,g])=>g?.members?.[currentUser.uid]).slice(0,100)){
        const msgSnap=await get(query(ref(database,`groupMessages/${groupId}`),limitToLast(500)));
        conversations.push({type:"group",id:groupId,group:g,messages:msgSnap.exists()?msgSnap.val():{}});
      }
      plusDownload("BLACK_CHAT_CONVERSATIONS_BACKUP.json",{app:"BLACK CHAT",uid:currentUser.uid,createdAt:new Date().toISOString(),conversations});
      showPlusResult(`تم تجهيز نسخة من ${conversations.length} محادثة/جروب، وبحد أقصى 500 رسالة لكل محادثة. قواعد Firebase هي التي تحدد ما يمكن تصديره.`);plusRecord("export-chats",`${conversations.length} conversations`);
    }else if(id==="dataCleanDrafts"){
      const keys=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith("black_chat_draft_")&&(!currentUser||k.includes(currentUser.uid)))keys.push(k);}keys.forEach(k=>localStorage.removeItem(k));
      showPlusResult(`تم حذف ${keys.length} مسودة محلية. الرسائل المنشورة لم تتأثر.`);plusRecord("clean-drafts",String(keys.length));
    }else if(id==="dataClearCache"){
      publicProfileCache?.clear?.();let count=0;if("caches" in window){const names=await caches.keys();await Promise.all(names.map(n=>caches.delete(n)));count=names.length;}
      showPlusResult(`تم تفريغ ذاكرة ملفات الحسابات المؤقتة${count?` وحذف ${count} مساحة Cache`:""}. لم يتم حذف الحساب أو المحادثات أو مفاتيح الذكاء الاصطناعي.`);plusRecord("clear-cache",String(count));
    }else if(id==="dataStorageInfo"){
      let estimate=null;try{estimate=await navigator.storage?.estimate?.();}catch{}
      let localBytes=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i)||"";localBytes+=(k.length+(localStorage.getItem(k)||"").length)*2;}}catch{}
      const msg=estimate?`المستخدم من تخزين الموقع: ${(estimate.usage/1024/1024).toFixed(2)} MB\nالحصة التقريبية: ${(estimate.quota/1024/1024).toFixed(2)} MB\n`:"تقدير التخزين غير مدعوم في هذا المتصفح.\n";
      showPlusResult(msg+`تقدير LocalStorage: ${(localBytes/1024).toFixed(1)} KB\nعدد عناصر LocalStorage: ${localStorage.length}`);plusRecord("storage-info","عرض المساحة");
    }else if(id==="dataDiagnostics"){
      const coreIds=["authScreen","mainScreen","chatScreen","messages","messageInput","sendMessageBtn","callOverlay","blackHubScreen","blackAiScreen","blackPlusScreen","blackPlusGrid"];
      const missing=coreIds.filter(x=>!$(x));const checks=[`المصادقة: ${auth.currentUser?"يوجد حساب مسجل":"لا يوجد حساب مسجل حاليًا"}`,`Realtime Database: ${firebaseConfig.databaseURL?"العنوان موجود في الإعدادات":"عنوان قاعدة البيانات ناقص"}`,`مكالمات WebRTC: ${typeof RTCPeerConnection!=="undefined"?"مدعومة في المتصفح":"غير مدعومة"}`,`الميكروفون: ${navigator.mediaDevices?.getUserMedia?"واجهة الميكروفون متاحة":"غير متاحة أو تحتاج HTTPS"}`,`إشعارات المتصفح: ${"Notification" in window?Notification.permission:"غير مدعومة"}`,`العناصر الأساسية الناقصة: ${missing.length?missing.join(", "):"لا توجد"}`,`عدد مميزات BLACK PLUS: ${BLACK_PLUS_FEATURES.length}`,`عدد تطبيقات BLACK HUB: ${document.querySelectorAll("[data-hub-tool]").length||"يُحسب عند فتح المركز"}`];
      showPlusResult(checks.join("\n"));plusRecord("diagnostics","فحص السلامة");
    }else if(id==="dataRestoreDefaults"){
      if(!confirm("إعادة إعدادات BLACK PLUS فقط؟ لن يتم حذف الحساب أو المحادثات أو إعدادات Firebase."))return;
      blackPlusState={...BLACK_PLUS_DEFAULTS};blackPlusLists={favorites:[],archived:[],mutedGroups:[]};savePlusState();savePlusLists();applyPlusFeatures();renderPlusGrid();showPlusResult("تمت إعادة إعدادات BLACK PLUS الافتراضية. لم يتم تغيير بيانات الحساب أو المحادثات.");plusRecord("restore-defaults","إعادة الإعدادات");
    }
  }catch(error){console.error("BLACK PLUS action:",error);showPlusResult("تعذر التنفيذ: "+(error?.message||String(error)));}
}

function plusToggleFeature(id,value){
  if(!BLACK_PLUS_FEATURES.some(f=>f.id===id&&f.type!=="action"))return;
  const old=plusEnabled(id);blackPlusState[id]=!!value;
  if(id==="privacyAppLock"&&value){configurePlusPin().then(ok=>{if(!ok){blackPlusState[id]=old;savePlusState();applyPlusFeatures();renderPlusGrid();}});}
  if(id==="privacyAppLock"&&!value){try{localStorage.removeItem(`black_plus_pin_${currentUser?.uid||"guest"}`);}catch{}blackPlusLocked=false;const overlay=$("blackPlusLockOverlay");if(overlay)overlay.hidden=true;}
  if(id==="privacyGhostDefault"){
    try{localStorage.setItem("black_chat_ghost_mode",value?"yes":"no");refreshGhostButton();if(currentUser)update(ref(database,`presence/${currentUser.uid}`),{ghost:!!value,connected:document.visibilityState==="visible",...(value?{}:{lastSeen:serverTimestamp()})}).catch(e=>console.warn("Ghost preference:",e));}catch{}
  }
  if(id==="notifyDesktop"&&value&&"Notification" in window&&Notification.permission==="default")Notification.requestPermission().then(()=>{}).catch(()=>{});
  savePlusState();applyPlusFeatures();renderPlusGrid();plusRecord("feature-toggle",`${id}:${!!value}`);
  if(["chatSortAlpha","chatFavoritesFirst","chatHideArchived","chatUnreadFilter"].includes(id)){
    if(id==="chatSortAlpha"||id==="chatFavoritesFirst")plusSortDecoratedRows($("chatList"),"chat");
    if(id!=="chatSortAlpha"&&id!=="chatFavoritesFirst")plusApplyUnreadFilter($("chatList"),blackPlusLastChats).catch(error=>console.warn("Chat preference refresh:",error));
  }
  if(["groupSortAlpha","groupFavoritesFirst","groupMuteDefault","groupCompactRows","groupShowCount"].includes(id))renderGroups(blackPlusLastGroups);
  if(id==="privacyAppLock"&&value)toast("تم إعداد القفل المحلي إذا أكملت إنشاء الرمز");else toast(value?"تم تفعيل الميزة":"تم إيقاف الميزة");
}

// App lock uses PBKDF2 in Web Crypto; only a salted derived value is stored locally.
async function plusDerivePin(pin,salt){
  if(!crypto?.subtle)throw Error("القفل المحلي يحتاج متصفحًا يدعم Web Crypto واتصال HTTPS");
  const material=await crypto.subtle.importKey("raw",new TextEncoder().encode(pin),"PBKDF2",false,["deriveBits"]);
  const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations:120000,hash:"SHA-256"},material,256);
  return [...new Uint8Array(bits)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
async function configurePlusPin(){
  const pin=prompt("أنشئ رمز قفل محلي من 6 إلى 12 رقمًا:");if(pin===null)return false;
  if(!/^\d{6,12}$/.test(pin)){toast("الرمز لازم يكون من 6 إلى 12 رقمًا");return false;}
  const confirmPin=prompt("أعد كتابة الرمز للتأكيد:");if(confirmPin!==pin){toast("الرمزان غير متطابقين");return false;}
  try{const salt=crypto.getRandomValues(new Uint8Array(16));const hash=await plusDerivePin(pin,salt);localStorage.setItem(`black_plus_pin_${currentUser?.uid||"guest"}`,JSON.stringify({salt:[...salt],hash}));toast("تم إعداد القفل المحلي");return true;}catch(error){toast(error.message);return false;}
}
function lockPlusApp(){if(!plusEnabled("privacyAppLock")||!currentUser||blackPlusLocked)return;blackPlusLocked=true;const overlay=$("blackPlusLockOverlay");if(overlay){overlay.hidden=false;$("plusLockPinInput").value="";$("plusLockStatus").textContent="";setTimeout(()=>$ ("plusLockPinInput")?.focus(),30);}}
async function unlockPlusApp(){
  const status=$("plusLockStatus"),pin=$("plusLockPinInput")?.value||"";
  if(Date.now()<blackPlusLockCooldownUntil){if(status)status.textContent="محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.";return;}
  if(!/^\d{6,12}$/.test(pin)){if(status)status.textContent="اكتب رمزًا من 6 إلى 12 رقمًا";return;}
  try{
    const raw=localStorage.getItem(`black_plus_pin_${currentUser?.uid||"guest"}`);if(!raw)throw Error("إعداد القفل غير مكتمل");const entry=JSON.parse(raw);const hash=await plusDerivePin(pin,new Uint8Array(entry.salt||[]));
    if(hash!==entry.hash){blackPlusLockAttempts++;if(blackPlusLockAttempts>=5){blackPlusLockCooldownUntil=Date.now()+30000;blackPlusLockAttempts=0;}if(status)status.textContent="الرمز غير صحيح";return;}
    blackPlusLockAttempts=0;blackPlusLocked=false;$("blackPlusLockOverlay").hidden=true;
  }catch(error){if(status)status.textContent=error.message||"تعذر فتح التطبيق";}
}
$("plusUnlockBtn")?.addEventListener("click",unlockPlusApp);
$("plusLockPinInput")?.addEventListener("keydown",e=>{if(e.key==="Enter")unlockPlusApp();});
document.addEventListener("visibilitychange",()=>{
  const hidden=document.visibilityState!=="visible";
  if(plusEnabled("privacyBlurOnHide"))document.body.classList.toggle("plus-hidden-private",hidden);
  if(hidden&&plusEnabled("privacyAppLock"))lockPlusApp();
  if(plusEnabled("callBackgroundAudio")&&activePeer&&activePeer.connectionState!=="closed"){
    const remoteAudio=$("remoteCallAudio");if(remoteAudio){remoteAudio.playsInline=true;if(remoteAudio.srcObject&&remoteAudio.paused)remoteAudio.play?.().catch(()=>{});}
  }
});

function plusCallConstraints(isVideo){
  const video=!!isVideo&&!plusEnabled("callAudioOnly");
  return {audio:true,video:video?(plusEnabled("callLowData")?{width:{ideal:480},height:{ideal:270},frameRate:{ideal:15,max:20}}:{width:{ideal:1280},height:{ideal:720}}):false};
}
function applyPlusCallTrackDefaults(stream,isVideo){
  const audio=stream?.getAudioTracks?.()[0],video=stream?.getVideoTracks?.()[0];
  if(audio&&plusEnabled("callMuteStart"))audio.enabled=false;
  if(video&&plusEnabled("callCameraOff"))video.enabled=false;
  const local=$("localCallVideo");if(local)local.hidden=!(isVideo&&plusEnabled("callShowSelfPreview"));
  if($("muteCallBtn")&&audio&&plusEnabled("callMuteStart"))$("muteCallBtn").textContent="تشغيل الصوت";
  if($("cameraCallBtn")&&video&&plusEnabled("callCameraOff"))$("cameraCallBtn").textContent="تشغيل الكاميرا";
}

function plusDownloadStory(){
  if(!activeStory?.mediaUrl)return;
  const a=document.createElement("a");a.href=activeStory.mediaUrl;a.target="_blank";a.rel="noopener noreferrer";a.download=activeStory.fileName||`BLACK_CHAT_story_${activeStory.id}`;document.body.append(a);a.click();a.remove();
  if(plusEnabled("storySaveArchive")){try{const key=`black_plus_story_archive_${currentUser?.uid||"guest"}`,arr=plusSafeParse(localStorage.getItem(key)||"[]",[]);arr.unshift({id:activeStory.id,uid:activeStory.uid,name:activeStory.displayName,mediaUrl:activeStory.mediaUrl,type:activeStory.type,caption:activeStory.caption,viewedAt:Date.now()});localStorage.setItem(key,JSON.stringify(arr.slice(0,100)));}catch{}}
  toast("تم فتح تنزيل الحالة. قد يمنع المتصفح التنزيل المباشر من مصدر خارجي.");
}
$("storyDownloadBtn")?.addEventListener("click",plusDownloadStory);

// Main UI button & navigation.
$("blackPlusOpenBtn")?.addEventListener("click",()=>{renderPlusFeaturePage();showScreen("blackPlusScreen");});
$("blackPlusBackBtn")?.addEventListener("click",()=>showScreen("mainScreen"));
$("blackPlusSearch")?.addEventListener("input",renderPlusGrid);
$("blackPlusClearSearch")?.addEventListener("click",()=>{$("blackPlusSearch").value="";renderPlusGrid();});
$("blackPlusCategories")?.addEventListener("click",e=>{const b=e.target.closest("[data-plus-category]");if(!b)return;blackPlusCategory=b.dataset.plusCategory;$("blackPlusCategories").querySelectorAll("[data-plus-category]").forEach(x=>x.classList.toggle("active",x===b));renderPlusGrid();});
$("blackPlusGrid")?.addEventListener("change",e=>{const box=e.target.closest("[data-plus-toggle]");if(box)plusToggleFeature(box.dataset.plusToggle,box.checked);});
$("blackPlusGrid")?.addEventListener("click",e=>{const button=e.target.closest("[data-plus-action]");if(button)runPlusAction(button.dataset.plusAction);});
$("plusQuietStart")?.addEventListener("change",e=>{try{localStorage.setItem(`black_plus_quiet_start_${currentUser?.uid||"guest"}`,e.target.value);}catch{}});
$("plusQuietEnd")?.addEventListener("change",e=>{try{localStorage.setItem(`black_plus_quiet_end_${currentUser?.uid||"guest"}`,e.target.value);}catch{}});
$("blackPlusExportSettings")?.addEventListener("click",()=>runPlusAction("dataBackupSettings"));

// Enhance each new message without changing the existing database message schema.
function plusRenderMessageText(container,text){
  container.replaceChildren();const raw=String(text||"");const pattern=/(https?:\/\/[^\s<>"']+)|(@[\p{L}\p{N}_.-]{2,})/giu;let last=0,m;
  while((m=pattern.exec(raw))){if(m.index>last)container.append(document.createTextNode(raw.slice(last,m.index)));const token=m[0];
    if(token.startsWith("http")&&plusEnabled("msgSafeLinks")){
      const a=document.createElement("a");a.href=token.replace(/[),.!؟،]+$/g,"");a.textContent=a.href;a.target="_blank";a.rel="noopener noreferrer nofollow";a.className="plus-message-link";container.append(a);const rest=token.slice(a.href.length);if(rest)container.append(document.createTextNode(rest));
    }else if(token.startsWith("@")&&(plusEnabled("msgMentionHighlight")||(currentConversation?.type==="group"&&plusEnabled("groupHighlightMentions")))){const mark=document.createElement("mark");mark.className="plus-mention";mark.textContent=token;container.append(mark);}else container.append(document.createTextNode(token));
    last=pattern.lastIndex;
  }
  if(last<raw.length)container.append(document.createTextNode(raw.slice(last)));
}
const blackPlusOriginalAddMessage=addMessage;
addMessage=function(message,isMine,messageId){
  blackPlusOriginalAddMessage(message,isMine,messageId);
  const node=Array.from($("messages")?.children||[]).find(x=>x.dataset?.messageId===String(messageId||""));if(!node)return;
  node.dataset.plusTimestamp=String(Number(message?.createdAt)||0);
  const textNode=node.querySelector(".message-text");const mentionHighlight = plusEnabled("msgMentionHighlight") || (currentConversation?.type === "group" && plusEnabled("groupHighlightMentions"));
  if(textNode&&(plusEnabled("msgSafeLinks")||mentionHighlight))plusRenderMessageText(textNode,message.text||"");
  if(plusEnabled("msgTimestamp")|| (currentConversation?.type==="group"&&plusEnabled("groupMessageTime"))){const stamp=Number(message?.createdAt);if(Number.isFinite(stamp)&&stamp>0){const time=document.createElement("small");time.className="plus-message-time";time.textContent=new Date(stamp).toLocaleTimeString("ar-EG",{hour:"2-digit",minute:"2-digit"});node.append(time);}}
};
const blackPlusOriginalRenderMessages=renderMessages;
renderMessages=function(data){
  const containerBefore=$("messages");
  const wasNearBottom=containerBefore ? (containerBefore.scrollHeight-containerBefore.scrollTop-containerBefore.clientHeight<140) : true;
  blackPlusOriginalRenderMessages(data);
  const container=$("messages");if(!container)return;
  if(plusEnabled("msgSmartScroll")&&wasNearBottom)requestAnimationFrame(()=>{container.scrollTop=container.scrollHeight;});
  container.querySelectorAll(".plus-day-separator").forEach(x=>x.remove());
  if(plusEnabled("msgDaySeparators")){
    let lastDay="";for(const node of Array.from(container.querySelectorAll(".message[data-plus-timestamp]"))){const stamp=Number(node.dataset.plusTimestamp||0);if(!stamp)continue;const d=new Date(stamp),day=`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;if(day!==lastDay){lastDay=day;const label=document.createElement("div");label.className="plus-day-separator";label.textContent=d.toLocaleDateString("ar-EG",{weekday:"long",day:"numeric",month:"long",year:"numeric"});container.insertBefore(label,node);}}
  }
};

// Message privacy: skip read receipts, but preserve delivery receipts and the existing listener flow.
const blackPlusOriginalReceiptWriter=markMessagesDeliveredAndRead;
markMessagesDeliveredAndRead=async function(rootPath,conversationId,data,otherUid){
  if(!plusEnabled("privacyNoReadReceipts")||!currentUser)return blackPlusOriginalReceiptWriter(rootPath,conversationId,data,otherUid);
  const copy={};for(const [id,msg] of Object.entries(data||{})){copy[id]={...msg,readBy:{...(msg?.readBy||{}),[currentUser.uid]:true}};}
  return blackPlusOriginalReceiptWriter(rootPath,conversationId,copy,otherUid);
};

// Presence controls are local display preferences; ghost mode itself is synced by the existing presence node.
const blackPlusOriginalPaintPresence=paintPrivatePresence;
paintPrivatePresence=function(otherUid,data){
  if(plusEnabled("privacyHideOnline")||plusEnabled("privacyHideLastSeen")){
    const status=$("chatStatus");if(status&&currentConversation?.type==="private"&&currentConversation.otherUid===otherUid){
      status.replaceChildren();const dot=document.createElement("span");dot.className="presence-dot";dot.hidden=plusEnabled("privacyHideOnline");const label=document.createElement("span");label.textContent=plusEnabled("privacyHideLastSeen")?"آخر ظهور مخفي":(data?.ghost?"غير متصل":data?.connected?"حالة الاتصال مخفية":"غير متصل");status.append(dot,label);return;
    }
  }
  return blackPlusOriginalPaintPresence(otherUid,data);
};

// Notification policy is checked here, before any sound, OS notification, vibration or in-app toast.
notifyIncomingMessage=function(message,conversationId,kind="private"){
  if(!message||message.senderId===currentUser?.uid)return;
  const isGroup=kind==="group";
  if(isGroup&&!plusEnabled("notifyGroups"))return;
  if(!isGroup&&!plusEnabled("notifyPrivate"))return;
  if(readChatToolList("mutedChats").includes(String(conversationId||"")))return;
  if(isGroup&&blackPlusLists.mutedGroups.includes(String(conversationId||"")))return;
  const isOpen=currentConversation?.id===conversationId&&!$("chatScreen")?.hidden&&document.visibilityState==="visible";
  if(isOpen)return;
  if(plusQuietNow())return;
  const preview=plusEnabled("notifyPreview")&&!plusEnabled("privacyGenericPreview");
  const body=preview?String(message.text||(message.type==="image"?"📷 صورة":message.type==="video"?"🎥 فيديو":"📎 ملف")).slice(0,110):"لديك رسالة جديدة";
  if(soundPrefs.notifications&&plusEnabled("notifySound"))playBlackTone(soundPrefs.notificationTone,180);
  if(plusEnabled("notifyVibrate")&&navigator.vibrate){try{navigator.vibrate([90,45,90]);}catch{}}
  if(plusEnabled("notifyDesktop")&&"Notification" in window&&Notification.permission==="granted"){
    try{new Notification(message.senderName||"رسالة جديدة",{body,tag:`black-chat-${conversationId}`});}catch{}
  }
  if(plusEnabled("notifyInApp"))toast(`${message.senderName||"مستخدم"}: ${body}`);
};

// Add local favorite/archive/mute actions to each list row. Firebase conversation records are not rewritten.
function plusToggleList(listName,id){const arr=Array.isArray(blackPlusLists[listName])?blackPlusLists[listName]:[];const next=arr.includes(id)?arr.filter(x=>x!==id):[...arr,id];blackPlusLists[listName]=next;savePlusLists();return next.includes(id);}
function plusDecorateListRows(container,type,data){
  if(!container)return;
  const nodes=Array.from(container.querySelectorAll(type==="group"?".group-item[data-group-id]":".chat-item[data-chat-id]")).filter(n=>n.parentElement===container);
  const wrappers=[];
  for(const node of nodes){
    const id=type==="group"?node.dataset.groupId:node.dataset.chatId;const listName=type==="group"?"favoriteGroups":"favorites";const isFav=(blackPlusLists[listName]||[]).includes(id);const archived=(blackPlusLists.archived||[]).includes(id);
    const wrap=document.createElement("div");wrap.className="plus-list-row";node.parentNode.insertBefore(wrap,node);wrap.append(node);
    if(type==="chat"&&plusEnabled("chatHideArchived")&&archived)wrap.hidden=true;
    if(type==="group"&&plusEnabled("groupMuteDefault")&&(blackPlusLists.mutedGroups||[]).includes(id))wrap.classList.add("plus-row-muted");
    const actions=document.createElement("div");actions.className="plus-row-actions";
    const fav=document.createElement("button");fav.type="button";fav.textContent=isFav?"★":"☆";fav.title=isFav?"إزالة من المفضلة":"إضافة للمفضلة";fav.setAttribute("aria-label",fav.title);
    fav.addEventListener("click",e=>{e.stopPropagation();const on=plusToggleList(listName,id);fav.textContent=on?"★":"☆";fav.title=on?"إزالة من المفضلة":"إضافة للمفضلة";plusSortDecoratedRows(container,type);});actions.append(fav);
    if(type==="chat"){
      const archive=document.createElement("button");archive.type="button";archive.textContent=archived?"↶":"▱";archive.title=archived?"إلغاء الأرشفة":"أرشفة المحادثة";archive.setAttribute("aria-label",archive.title);
      archive.addEventListener("click",e=>{e.stopPropagation();const on=plusToggleList("archived",id);wrap.hidden=plusEnabled("chatHideArchived")&&on;archive.textContent=on?"↶":"▱";archive.title=on?"إلغاء الأرشفة":"أرشفة المحادثة";});actions.append(archive);
    }else if(plusEnabled("groupMuteDefault")){
      const mute=document.createElement("button");mute.type="button";const muted=blackPlusLists.mutedGroups.includes(id);mute.textContent=muted?"🔕":"🔔";mute.title=muted?"تشغيل تنبيهات الجروب":"كتم الجروب";
      mute.addEventListener("click",e=>{e.stopPropagation();const on=plusToggleList("mutedGroups",id);mute.textContent=on?"🔕":"🔔";mute.title=on?"تشغيل تنبيهات الجروب":"كتم الجروب";});actions.append(mute);
    }
    wrap.append(actions);wrappers.push(wrap);
  }
  plusSortDecoratedRows(container,type);
}
function plusSortDecoratedRows(container,type){
  if(!container)return;const rows=Array.from(container.querySelectorAll(":scope > .plus-list-row"));const favName=type==="group"?"favoriteGroups":"favorites";const favs=new Set(blackPlusLists[favName]||[]);
  rows.sort((a,b)=>{
    const an=a.querySelector(type==="group"?"strong":".chat-item-copy strong")?.textContent||"";const bn=b.querySelector(type==="group"?"strong":".chat-item-copy strong")?.textContent||"";
    const aid=type==="group"?a.querySelector("[data-group-id]")?.dataset.groupId:a.querySelector("[data-chat-id]")?.dataset.chatId;const bid=type==="group"?b.querySelector("[data-group-id]")?.dataset.groupId:b.querySelector("[data-chat-id]")?.dataset.chatId;
    if((type==="group"&&plusEnabled("groupFavoritesFirst"))||(type==="chat"&&plusEnabled("chatFavoritesFirst"))){const f=Number(favs.has(bid))-Number(favs.has(aid));if(f)return f;}
    if((type==="group"&&plusEnabled("groupSortAlpha"))||(type==="chat"&&plusEnabled("chatSortAlpha")))return an.localeCompare(bn,"ar");
    return 0;
  });rows.forEach(r=>container.append(r));
}
let blackPlusLastChats={},blackPlusLastGroups={};
async function plusApplyUnreadFilter(container,data){
  if(!container)return;
  const rows=Array.from(container.querySelectorAll(".plus-list-row"));
  const q=String($("localChatFilter")?.value||"").trim().toLocaleLowerCase();
  const archived=row=>plusEnabled("chatHideArchived")&&blackPlusLists.archived.includes(row.querySelector("[data-chat-id]")?.dataset.chatId);
  const matches=row=>!q||row.textContent.toLocaleLowerCase().includes(q);
  if(!plusEnabled("chatUnreadFilter")){
    container.querySelector(".plus-unread-note")?.remove();
    rows.forEach(row=>{row.hidden=archived(row)||!matches(row);row.querySelector(".plus-unread-badge")?.remove();delete row.dataset.plusUnread;});
    return;
  }
  if(plusEnabled("privacyNoReadReceipts")){
    let note=container.querySelector(".plus-unread-note");
    if(!note){note=document.createElement("small");note.className="plus-unread-note";container.prepend(note);}
    note.textContent="لا يمكن حساب غير المقروء بدقة مع إيقاف إيصالات القراءة؛ عُرضت المحادثات دون فلترة. أوقف أحد الخيارين لتفعيل الفلتر.";
    rows.forEach(row=>{row.hidden=archived(row)||!matches(row);});
    return;
  }
  container.querySelector(".plus-unread-note")?.remove();
  const uid=currentUser?.uid;if(!uid)return;
  const ids=rows.map(row=>({row,id:row.querySelector("[data-chat-id]")?.dataset.chatId})).filter(x=>x.id);
  for(let i=0;i<ids.length;i+=6){
    await Promise.all(ids.slice(i,i+6).map(async item=>{
      try{
        const snap=await get(query(ref(database,`messages/${item.id}`),limitToLast(50)));
        const values=snap.exists()?Object.values(snap.val()||{}):[];
        const unread=values.filter(m=>m&&m.senderId!==uid&&m.readBy?.[uid]!==true).length;
        item.row.querySelector(".plus-unread-badge")?.remove();
        const title=item.row.querySelector(".chat-item-copy strong");
        if(unread&&title){const badge=document.createElement("span");badge.className="plus-unread-badge";badge.textContent=unread>50?"50+":String(unread);title.append(badge);}
        item.row.dataset.plusUnread=unread>0?"yes":"no";
        item.row.hidden=unread===0||archived(item.row)||!matches(item.row);
      }catch(error){console.warn("Unread filter:",error);item.row.hidden=archived(item.row)||!matches(item.row);}
    }));
  }
}
const blackPlusOriginalRenderChats=renderChats;
renderChats=async function(chats){
  blackPlusLastChats=chats||{};await blackPlusOriginalRenderChats(chats);const c=$("chatList");if(!c)return;plusDecorateListRows(c,"chat",chats);
  for(const row of c.querySelectorAll(".plus-list-row")){
    const id=row.querySelector("[data-chat-id]")?.dataset.chatId,record=chats?.[id]||{};
    if(plusEnabled("chatActivity")){let meta=row.querySelector(".plus-chat-activity");if(!meta){meta=document.createElement("small");meta.className="plus-chat-activity";row.querySelector(".chat-item-copy")?.append(meta);}const time=Number(record.updatedAt||record.lastMessageAt||row.querySelector("[data-chat-id]")?.dataset.sortTime||0);meta.textContent=time?`آخر نشاط: ${new Date(time).toLocaleString("ar-EG",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}`:"لا يوجد نشاط مسجل";}else row.querySelector(".plus-chat-activity")?.remove();
  }
  await plusApplyUnreadFilter(c,chats);
};
const blackPlusOriginalRenderGroups=renderGroups;
renderGroups=function(groups){blackPlusLastGroups=groups||{};blackPlusOriginalRenderGroups(groups);const c=$("groupList");if(!c)return;plusDecorateListRows(c,"group",groups);};

// Local search never invokes the public user search.
$("localChatFilter")?.addEventListener("input",()=>{plusApplyUnreadFilter($("chatList"),blackPlusLastChats).catch(error=>console.warn("Chat filter:",error));});

// Wrap message display settings after each Firebase render pass.
function plusReapplyMessageClasses(){applyPlusFeatures();}

// Stories: local audio/caption/reply controls, per-view archive, and optional auto advance.
const blackPlusOriginalShowStory=showStoryGroup;
showStoryGroup=function(items,index){
  clearTimeout(blackPlusStoryTimer);clearInterval(blackPlusStoryProgressTimer);

  if(plusEnabled("storyHideOwn")&&items?.[0]?.uid===currentUser?.uid){toast("إخفاء حالتك من العرض مفعل");return;}
  blackPlusOriginalShowStory(items,index);
  const mediaBox=$("storyViewerMedia");
  const video=mediaBox?.querySelector("video");if(video&&plusEnabled("storyMuteVideo"))video.muted=true;
  if($("storyViewerCaption"))$("storyViewerCaption").hidden=plusEnabled("storyHideCaption");
  if(mediaBox&&plusEnabled("storyViewProgress")){
    const bar=document.createElement("div");bar.className="plus-story-progress";const fill=document.createElement("span");bar.append(fill);mediaBox.append(bar);
    if(video){
      const paint=()=>{const duration=Number(video.duration);if(Number.isFinite(duration)&&duration>0)fill.style.transform=`scaleX(${Math.max(0,Math.min(1,video.currentTime/duration))})`;};
      video.addEventListener("timeupdate",paint);video.addEventListener("loadedmetadata",paint);paint();
    }else{
      const started=Date.now();blackPlusStoryProgressTimer=setInterval(()=>{const ratio=Math.min(1,(Date.now()-started)/8000);fill.style.transform=`scaleX(${ratio})`;if(ratio>=1){clearInterval(blackPlusStoryProgressTimer);blackPlusStoryProgressTimer=null;}},80);
    }
  }
  if($("storyReplyRow"))$("storyReplyRow").hidden=!plusEnabled("storyReplyEnabled");
  if($("storyDownloadBtn"))$("storyDownloadBtn").hidden=!plusEnabled("storyDownload");
  const bar=document.querySelector(".story-action-bar");if(bar)bar.hidden=!plusEnabled("storyReactionEnabled");
  if(activeStory&&plusEnabled("storySaveArchive")){
    try{const key=`black_plus_story_archive_${currentUser?.uid||"guest"}`,arr=plusSafeParse(localStorage.getItem(key)||"[]",[]);if(!arr.some(x=>x.id===activeStory.id&&x.uid===activeStory.uid)){arr.unshift({id:activeStory.id,uid:activeStory.uid,name:activeStory.displayName,mediaUrl:activeStory.mediaUrl,type:activeStory.type,caption:activeStory.caption,viewedAt:Date.now()});localStorage.setItem(key,JSON.stringify(arr.slice(0,100)));}}catch{}
  }
  if(plusEnabled("storyAutoAdvance")){
    if(video){video.addEventListener("ended",()=>showStoryGroup(items,index+1),{once:true});}
    else blackPlusStoryTimer=setTimeout(()=>{if(!$("storyViewer")?.hidden)showStoryGroup(items,index+1);},8000);
  }
};
const blackPlusOriginalCloseStory=closeStoryViewer;
closeStoryViewer=function(){clearTimeout(blackPlusStoryTimer);clearInterval(blackPlusStoryProgressTimer);blackPlusStoryProgressTimer=null;blackPlusOriginalCloseStory();};
const blackPlusOriginalRenderStories=renderStories;
renderStories=function(allStories){
  const currentIds=new Set();
  for(const [uid,items] of Object.entries(allStories||{}))for(const [id,story] of Object.entries(items||{})){
    if(Number(story?.expiresAt||0)>Date.now())currentIds.add(`${uid}:${id}`);
  }
  if(blackPlusSeenStoryIds!==null&&plusEnabled("notifyStories")&&!plusQuietNow()){
    const fresh=[...currentIds].filter(key=>!blackPlusSeenStoryIds.has(key)&&!key.startsWith(`${currentUser?.uid}:`));
    if(fresh.length){const message=`تم نشر ${fresh.length} حالة جديدة.`;if(plusEnabled("notifyInApp"))toast(message);if(plusEnabled("notifyDesktop")&&"Notification" in window&&Notification.permission==="granted"){try{new Notification("BLACK CHAT",{body:message,tag:"black-chat-stories"});}catch{}}}
  }
  blackPlusSeenStoryIds=currentIds;
  if(!plusEnabled("storyHideOwn")||!currentUser)return blackPlusOriginalRenderStories(allStories);
  const copy={...allStories};delete copy[currentUser.uid];return blackPlusOriginalRenderStories(copy);
};

// Calls: local call clock and optional history, without changing Firebase signalling paths.
const blackPlusOriginalShowCall=showCallOverlay;
showCallOverlay=function(title,text){
  blackPlusOriginalShowCall(title,text);
  if(plusEnabled("callTimer")){
    const timer=$("callTimerDisplay");if(timer){timer.hidden=false;timer.textContent="00:00";}
    clearInterval(blackPlusCallTimer);
    blackPlusCallTimer=setInterval(()=>{
      const connected=activePeer?.connectionState==="connected";
      if(connected&&!blackPlusCallStartedAt)blackPlusCallStartedAt=Date.now();
      const el=$("callTimerDisplay");
      if(el){const sec=blackPlusCallStartedAt?Math.max(0,Math.floor((Date.now()-blackPlusCallStartedAt)/1000)):0;el.textContent=`${String(Math.floor(sec/60)).padStart(2,"0")}:${String(sec%60).padStart(2,"0")}`;}
    },1000);
  }
  if(plusEnabled("callVibrate")&&navigator.vibrate){try{navigator.vibrate([180,70,180]);}catch{}}
};
const blackPlusOriginalHideCall=hideCallOverlay;
hideCallOverlay=function(){clearInterval(blackPlusCallTimer);blackPlusCallTimer=null;blackPlusCallStartedAt=0;const timer=$("callTimerDisplay");if(timer){timer.hidden=true;timer.textContent="00:00";}return blackPlusOriginalHideCall();};
const blackPlusOriginalEndCall=endCall;
endCall=async function(notify=true){
  const hadCall=!!(activePeer||activeCallRef||localCallStream);const started=blackPlusCallStartedAt;const kind=$("callTitle")?.textContent||"مكالمة";
  if(hadCall&&plusEnabled("callHistory")){
    try{const key=`black_plus_call_history_${currentUser?.uid||"guest"}`,arr=plusSafeParse(localStorage.getItem(key)||"[]",[]);arr.unshift({kind,startedAt:started||Date.now(),endedAt:Date.now(),durationSeconds:started?Math.max(0,Math.round((Date.now()-started)/1000)):0});localStorage.setItem(key,JSON.stringify(arr.slice(0,100)));}catch{}
  }
  return blackPlusOriginalEndCall(notify);
};
const blackPlusOriginalStartIncomingTone=startIncomingCallTone;
startIncomingCallTone=function(){if(!plusEnabled("notifyCalls"))return;return blackPlusOriginalStartIncomingTone();};

// Upload confirmation and story publish confirmation are opt-in safeguards.
const blackPlusOriginalConfirmMediaPreview=confirmMediaPreview;
confirmMediaPreview=async function(){if(pendingMediaFile&&plusEnabled("dataConfirmUpload")&&!confirm(`تأكيد رفع ${pendingMediaFile.name||"المرفق"}؟`))return;return blackPlusOriginalConfirmMediaPreview();};
$("addStoryBtn")?.addEventListener("click",event=>{if(plusEnabled("storyConfirmPublish")&&!confirm("هل تريد البدء في نشر حالة جديدة؟")){event.preventDefault();event.stopImmediatePropagation();}},{capture:true});

// Profile drafts are local only until the user presses Save.
function plusProfileDraftKey(){return `black_plus_profile_draft_${currentUser?.uid||"guest"}`;}
function savePlusProfileDraft(){if(!plusEnabled("profileSaveDraft"))return;const draft={name:$("displayName")?.value||"",bio:$("userBio")?.value||"",status:$("profileStatus")?.value||"",savedAt:Date.now()};try{localStorage.setItem(plusProfileDraftKey(),JSON.stringify(draft));}catch{}}
["displayName","userBio","profileStatus"].forEach(id=>$(id)?.addEventListener("input",savePlusProfileDraft));
const blackPlusOriginalProfileOpen= $("profileBtn");
$("profileBtn")?.addEventListener("click",()=>{if(!plusEnabled("profileSaveDraft"))return;try{const draft=plusSafeParse(localStorage.getItem(plusProfileDraftKey())||"null",null);if(draft&&Date.now()-Number(draft.savedAt||0)<7*86400000){if($("displayName")&&!$("displayName").value)$("displayName").value=draft.name||"";if($("userBio")&&!$("userBio").value)$("userBio").value=draft.bio||"";if($("profileStatus")&&!$("profileStatus").value)$("profileStatus").value=draft.status||"";}}catch{}});
$("profileStatus")?.addEventListener("input",e=>{const el=$("profileStatusCount");if(el)el.textContent=`${e.target.value.length} / 80`;});

// Profile buttons are injected into the existing profile card, not a new tools section.
function plusEnsureProfileActions(){
  const code=$("profileUserCode"),card=code?.parentElement;if(!card||$("plusProfileCopyBtn"))return;
  const copy=document.createElement("button");copy.id="plusProfileCopyBtn";copy.type="button";copy.className="icon-btn";copy.textContent="نسخ كود الحساب";copy.hidden=!plusEnabled("profileQuickCopy");copy.addEventListener("click",async()=>{const value=$("myUserCode")?.textContent||makeUserCode(currentUser?.uid);try{await navigator.clipboard.writeText(value);toast("تم نسخ كود الحساب");}catch{toast("كود الحساب: "+value);}});card.insertBefore(copy,code.nextSibling);
  const share=document.createElement("button");share.id="plusProfileShareBtn";share.type="button";share.className="icon-btn";share.textContent="مشاركة بطاقة الحساب";share.hidden=!plusEnabled("profileShareCard");share.addEventListener("click",async()=>{const text=`BLACK CHAT\n${currentUser?.displayName||"مستخدم"}\n${$("profileUserCode")?.textContent||""}\n${location.href}`;try{if(navigator.share)await navigator.share({title:"BLACK CHAT",text});else{await navigator.clipboard.writeText(text);toast("تم نسخ بطاقة الحساب");}}catch{} });card.insertBefore(share,copy.nextSibling);
  let history=$("plusCallHistoryBtn");if(!history){history=document.createElement("button");history.id="plusCallHistoryBtn";history.type="button";history.className="icon-btn";history.textContent="سجل المكالمات";history.addEventListener("click",()=>{
    const key=`black_plus_call_history_${currentUser?.uid||"guest"}`,arr=plusSafeParse(localStorage.getItem(key)||"[]",[]);
    let panel=$("plusCallHistoryPanel");if(!panel){panel=document.createElement("div");panel.id="plusCallHistoryPanel";panel.className="plus-call-history-panel";history.insertAdjacentElement("afterend",panel);}
    panel.textContent=arr.length?arr.slice(0,30).map(x=>`${new Date(x.startedAt).toLocaleString("ar-EG")} · ${x.kind} · ${Math.floor(x.durationSeconds/60)}:${String(x.durationSeconds%60).padStart(2,"0")}`).join("\n"):"لا يوجد سجل مكالمات محفوظ على هذا الجهاز بعد.";
  });card.appendChild(history);}
  history.hidden=!plusEnabled("callHistory");
  let archive=$("plusStoryArchiveBtn");if(!archive){archive=document.createElement("button");archive.id="plusStoryArchiveBtn";archive.type="button";archive.className="icon-btn";archive.textContent="أرشيف الحالات";archive.addEventListener("click",()=>{
    const key=`black_plus_story_archive_${currentUser?.uid||"guest"}`,items=plusSafeParse(localStorage.getItem(key)||"[]",[]);
    let panel=$("plusStoryArchivePanel");if(!panel){panel=document.createElement("div");panel.id="plusStoryArchivePanel";panel.className="plus-local-record-panel";archive.insertAdjacentElement("afterend",panel);}
    panel.replaceChildren();if(!items.length){panel.textContent="لا توجد حالات محفوظة في الأرشيف على هذا الجهاز.";return;}
    items.slice(0,40).forEach(item=>{const line=document.createElement("div");line.textContent=`${item.name||"حالة"} · ${new Date(item.viewedAt||Date.now()).toLocaleString("ar-EG")}`;panel.append(line);if(item.mediaUrl){const link=document.createElement("a");link.href=item.mediaUrl;link.target="_blank";link.rel="noopener noreferrer";link.textContent=item.type==="video"?"فتح الفيديو":"فتح الصورة";panel.append(link);}});
  });card.appendChild(archive);}
  archive.hidden=!plusEnabled("storySaveArchive");
  let activity=$("plusActivityLogBtn");if(!activity){activity=document.createElement("button");activity.id="plusActivityLogBtn";activity.type="button";activity.className="icon-btn";activity.textContent="سجل نشاط BLACK PLUS";activity.addEventListener("click",()=>{
    const key=`black_plus_log_${currentUser?.uid||"guest"}`,items=plusSafeParse(localStorage.getItem(key)||"[]",[]);
    let panel=$("plusActivityLogPanel");if(!panel){panel=document.createElement("div");panel.id="plusActivityLogPanel";panel.className="plus-local-record-panel";activity.insertAdjacentElement("afterend",panel);}
    panel.textContent=items.length?items.slice(0,60).map(item=>`${new Date(item.at).toLocaleString("ar-EG")} · ${item.action} · ${item.detail||""}`).join("\n"):"لا يوجد نشاط مسجل بعد. فعّل ميزة سجل النشاط أولاً.";
  });card.appendChild(activity);}
  activity.hidden=!plusEnabled("dataActivityLog");
}

// Group-specific local preferences and counts.
const blackPlusOriginalSendCurrentMessage=sendCurrentMessage;
sendCurrentMessage=async function(){if(currentConversation?.type==="group"&&plusEnabled("groupConfirmSend")){const text=$("messageInput")?.value||"";if(text.length>800&&!confirm("إرسال رسالة طويلة إلى الجروب؟"))return;}return blackPlusOriginalSendCurrentMessage();};

// Accessibility keyboard shortcuts are isolated from typing in form controls.
document.addEventListener("keydown",e=>{
  if(!plusEnabled("accessKeyboardShortcuts")||e.altKey!==true||e.ctrlKey||e.metaKey)return;
  const tag=e.target?.tagName;if(["INPUT","TEXTAREA","SELECT"].includes(tag))return;
  if(e.key==="1"){e.preventDefault();showScreen("mainScreen");}
  if(e.key==="2"){e.preventDefault();showScreen("mainScreen");$("chatsTab").hidden=false;$("groupsTab").hidden=true;$("storiesTab").hidden=true;}
  if(e.key.toLowerCase()==="p"){e.preventDefault();renderPlusFeaturePage();showScreen("blackPlusScreen");}
});

// Favorite/profile action visibility and page initialization.
function refreshPlusDependentUI(){
  plusEnsureProfileActions();
  if($("plusProfileCopyBtn"))$("plusProfileCopyBtn").hidden=!plusEnabled("profileQuickCopy");
  if($("plusProfileShareBtn"))$("plusProfileShareBtn").hidden=!plusEnabled("profileShareCard");
  if($("storyDownloadBtn"))$("storyDownloadBtn").hidden=!plusEnabled("storyDownload");
  if($("localChatFilter"))$("localChatFilter").hidden=!plusEnabled("chatLiveSearch");
  if($("profileStatus"))$("profileStatus").hidden=!plusEnabled("profileStatusText");
  if($("profileUserCode"))$("profileUserCode").hidden=!plusEnabled("profileShowCode");
  if($("plusCallHistoryBtn"))$("plusCallHistoryBtn").hidden=!plusEnabled("callHistory");
  if($("plusStoryArchiveBtn"))$("plusStoryArchiveBtn").hidden=!plusEnabled("storySaveArchive");
  if($("plusActivityLogBtn"))$("plusActivityLogBtn").hidden=!plusEnabled("dataActivityLog");
}

// Re-apply local filters after list updates and after BLACK PLUS settings change.
const blackPlusOriginalApply=applyPlusFeatures;
applyPlusFeatures=function(){blackPlusOriginalApply();refreshPlusDependentUI();};

// Group rows receive local favorites, mute, and member-count information.
const blackPlusRenderGroupsCore=blackPlusOriginalRenderGroups;
renderGroups=function(groups){
  blackPlusLastGroups=groups||{};blackPlusRenderGroupsCore(groups);const c=$("groupList");if(!c)return;
  for(const row of c.querySelectorAll(".group-item")){const id=row.dataset.groupId,g=groups?.[id];if(g&&plusEnabled("groupShowCount")){const heading=row.querySelector("strong");if(heading&&!heading.dataset.plusCount){heading.textContent+=` · ${Number(g.memberCount||Object.keys(g.members||{}).length)} عضو`;heading.dataset.plusCount="1";}}}
  plusDecorateListRows(c,"group",groups);
};

// Notifications: permission can be requested by a direct user action only.
function updatePlusUserPresence(){
  if(!currentUser)return;
  const ghost=localStorage.getItem("black_chat_ghost_mode")==="yes"||plusEnabled("privacyGhostDefault");
  update(ref(database,`presence/${currentUser.uid}`),{ghost,connected:document.visibilityState==="visible",...(ghost?{}:{lastSeen:serverTimestamp()})}).catch(e=>console.warn("BLACK PLUS presence:",e));
}

// App lock is activated after successful auth and when the page is hidden.
onAuthStateChanged(auth,user=>{
  loadPlusState();
  if(user&&plusEnabled("privacyAppLock")){
    const saved=localStorage.getItem(`black_plus_pin_${user.uid}`);if(saved)lockPlusApp();
  }
  if(user&&plusEnabled("privacyGhostDefault"))updatePlusUserPresence();
  renderPlusGrid();refreshPlusDependentUI();
});
loadPlusState();renderPlusGrid();refreshPlusDependentUI();

// Final safety checks for optional widgets: hide unsupported actions instead of leaving dead controls.
try {
  if(!navigator.mediaDevices?.getUserMedia){["callBtn","videoCallBtn"].forEach(id=>{const b=$(id);if(b){b.title="المكالمات تحتاج متصفحًا آمنًا يدعم الميكروفون";}});}
  if(!(window.SpeechRecognition||window.webkitSpeechRecognition)){const b=$("blackAiVoiceBtn");if(b)b.title="الإملاء الصوتي غير مدعوم في هذا المتصفح";}
  if(!("Notification" in window)){const b=$("blackPlusGrid");b?.querySelectorAll('[data-plus-toggle="notifyDesktop"]').forEach(x=>{x.disabled=true;});}
} catch(e) { console.debug("Optional feature capability check:",e); }

/* BLACK PLUS 2 — 100 additional app features, kept outside BLACK HUB. */
const BLACK_PLUS_EXTRA_FEATURES = [
  // Messages (101–110)
  {id:"msgCtrlEnterSend",title:"الإرسال بـ Ctrl + Enter",desc:"يجعل Enter لسطر جديد وCtrl+Enter لإرسال الرسالة.",cat:"messages"},
  {id:"msgDoubleClickCopy",title:"نسخ الرسالة بالنقر المزدوج",desc:"انسخ نص أي رسالة بالنقر المزدوج عليها.",cat:"messages"},
  {id:"msgCharacterCounter",title:"عداد الأحرف والكلمات المباشر",desc:"يعرض عدد الأحرف والكلمات أثناء كتابة الرسالة.",cat:"messages"},
  {id:"msgDuplicateGuard",title:"منع الإرسال المكرر",desc:"يمنع إرسال نفس النص مرتين متتاليتين خلال فترة قصيرة بالخطأ.",cat:"messages"},
  {id:"msgReadAloud",title:"الاستماع إلى الرسالة",desc:"يضيف زر قراءة صوتية لكل رسالة باستخدام صوت المتصفح.",cat:"messages"},
  {id:"msgExpandLong",title:"طي الرسائل الطويلة وفتحها",desc:"يختصر النص الطويل ويتيح عرضه كاملًا عند الطلب.",cat:"messages"},
  {id:"msgMultiSelect",title:"تحديد عدة رسائل دفعة واحدة",desc:"حدد مجموعة رسائل ثم انسخها أو صدّرها كنص.",cat:"messages"},
  {id:"msgAutoDirection",title:"اتجاه النص التلقائي",desc:"يضبط اتجاه كل رسالة حسب اللغة المكتوبة فيها.",cat:"messages"},
  {id:"msgExternalLinkConfirm",title:"تأكيد فتح روابط الرسائل",desc:"يطلب موافقتك قبل فتح أي رابط خارجي داخل الرسائل.",cat:"messages"},
  {id:"msgReplyPreview",title:"معاينة سياق الرد",desc:"يعرض اسم صاحب الرسالة ومقتطفها فوق مربع الكتابة عند الاقتباس.",cat:"messages"},
  // Chats (111–120)
  {id:"chatPinTop",title:"تثبيت محادثات مستقلة",desc:"يثبت المحادثات المختارة أعلى القائمة بعيدًا عن المفضلة.",cat:"chats"},
  {id:"chatLocalRename",title:"اسم محلي مخصص للمحادثة",desc:"غيّر الاسم الظاهر عندك فقط دون تعديل اسم الحساب الأصلي.",cat:"chats"},
  {id:"chatPrivateNotes",title:"ملاحظات خاصة لكل محادثة",desc:"احفظ ملاحظات محلية مرتبطة بمحادثة محددة.",cat:"chats"},
  {id:"chatColorLabels",title:"ألوان مخصصة للمحادثات",desc:"ضع علامة لونية على المحادثة لتسهيل تمييزها.",cat:"chats"},
  {id:"chatUnreadFirst",title:"ترتيب غير المقروء أولًا",desc:"يجمع المحادثات التي لديها رسائل غير مقروءة في أعلى القائمة.",cat:"chats"},
  {id:"chatHideMuted",title:"إخفاء المحادثات المكتومة",desc:"يخفي المحادثات التي كتمت تنبيهاتها من القائمة الرئيسية.",cat:"chats"},
  {id:"chatReminders",title:"تذكير مرتبط بمحادثة",desc:"أنشئ تذكيرًا محليًا للرجوع إلى محادثة لاحقًا أثناء فتح التطبيق.",cat:"chats"},
  {id:"chatCopyConversationId",title:"نسخ معرّف المحادثة",desc:"انسخ معرّف المحادثة الحالي أو المحدد لمراجعته.",cat:"chats"},
  {id:"chatShareContactCard",title:"مشاركة بطاقة جهة الاتصال",desc:"شارك اسم الطرف ومعرّف المحادثة عبر خيارات المشاركة المتاحة.",cat:"chats"},
  {id:"chatManualUnreadMark",title:"علامة غير مقروء يدويًا",desc:"ضع علامة محلية على محادثة لتعود إليها لاحقًا.",cat:"chats"},
  // Groups (121–130)
  {id:"groupPinTop",title:"تثبيت الجروبات المهمة",desc:"ضع الجروبات المختارة في مقدمة قائمة الجروبات.",cat:"groups"},
  {id:"groupLocalRename",title:"اسم محلي مخصص للجروب",desc:"غيّر اسم الجروب الظاهر عندك فقط دون تعديل اسم المجموعة للجميع.",cat:"groups"},
  {id:"groupPrivateNotes",title:"ملاحظات خاصة بالجروب",desc:"احتفظ بملاحظات محلية تخص كل مجموعة على حدة.",cat:"groups"},
  {id:"groupColorLabels",title:"علامات لونية للجروبات",desc:"ميّز كل جروب بلون تختاره على جهازك.",cat:"groups"},
  {id:"groupHideMuted",title:"إخفاء الجروبات المكتومة",desc:"أخفِ الجروبات التي كتمتها من قائمة الجروبات.",cat:"groups"},
  {id:"groupCopyIdentifier",title:"نسخ معرّف الجروب",desc:"انسخ المعرّف الداخلي للجروب لاستخدامه في الدعم أو الإدارة.",cat:"groups"},
  {id:"groupShareCode",title:"مشاركة معرّف الجروب",desc:"شارك معرّف المجموعة مع عضو موجود؛ لا ينشئ رابط انضمام عامًا.",cat:"groups"},
  {id:"groupReminders",title:"تذكير خاص بالجروب",desc:"حدد موعدًا محليًا للعودة إلى مجموعة معينة.",cat:"groups"},
  {id:"groupQuickSearch",title:"بحث سريع داخل رسائل الجروب",desc:"يفتح البحث داخل الرسائل بعد الدخول إلى المجموعة المختارة.",cat:"groups"},
  {id:"groupMentionHelper",title:"زر إشارة سريع للجروب",desc:"يضيف علامة @ إلى مربع الكتابة داخل الجروب لتبدأ الإشارة.",cat:"groups"},
  // Stories (131–140)
  {id:"storySwipeNavigation",title:"التنقل بين الحالات بالسحب",desc:"اسحب يمينًا أو يسارًا للانتقال بين حالات الشخص نفسه.",cat:"stories"},
  {id:"storyHoldToPause",title:"الضغط المطوّل لإيقاف الحالة",desc:"أوقف فيديو الحالة أو مؤقت الصورة أثناء الضغط ثم استكمل عند الرفع.",cat:"stories"},
  {id:"storyCopyCaption",title:"نسخ وصف الحالة",desc:"انسخ نص الحالة المفتوحة إلى الحافظة.",cat:"stories"},
  {id:"storyFavorites",title:"حفظ الحالات في المفضلة",desc:"احفظ الحالة الحالية في قائمة محلية للوصول إليها لاحقًا.",cat:"stories"},
  {id:"storyPrivateNotes",title:"ملاحظات على الحالة",desc:"أضف ملاحظة شخصية محلية مرتبطة بالحالة المفتوحة.",cat:"stories"},
  {id:"storyShare",title:"مشاركة الحالة المفتوحة",desc:"شارك رابط الوسائط والوصف عبر قائمة مشاركة الجهاز عند دعمها.",cat:"stories"},
  {id:"storyHideViewed",title:"إخفاء الحالات التي شاهدتها",desc:"يخفي بطاقات الحالات التي فتحتها سابقًا على هذا الجهاز.",cat:"stories"},
  {id:"storyReplay",title:"إعادة تشغيل الحالة",desc:"يعيد الصورة أو الفيديو الحالي إلى بدايته.",cat:"stories"},
  {id:"storyMuteMusic",title:"كتم موسيقى الحالة",desc:"يكتم صوت الفيديو والموسيقى المصاحبة للحالة المفتوحة.",cat:"stories"},
  {id:"storyFavoriteList",title:"قائمة الحالات المفضلة",desc:"يضيف إلى الملف الشخصي زرًا لعرض الحالات التي حفظتها محليًا.",cat:"stories"},
  // Calls (141–150)
  {id:"callMuteWhenHidden",title:"كتم الميكروفون عند إخفاء التطبيق",desc:"يكتم مسار الميكروفون عند الانتقال لتطبيق آخر ويعيد حالته السابقة عند الرجوع.",cat:"calls"},
  {id:"callMirrorPreview",title:"عكس معاينة الكاميرا",desc:"يعرض صورتك المحلية معكوسة أفقيًا مثل معاينة المرآة.",cat:"calls"},
  {id:"callPictureInPicture",title:"نافذة فيديو عائمة",desc:"يطلب تشغيل الفيديو في نافذة عائمة إذا دعم المتصفح ذلك.",cat:"calls"},
  {id:"callCaptureFrame",title:"التقاط صورة من المكالمة",desc:"يحفظ لقطة ثابتة من الفيديو الظاهر في المكالمة.",cat:"calls"},
  {id:"callConnectionStats",title:"تفاصيل جودة الاتصال",desc:"يعرض زمن الاستجابة ومعلومات الاتصال المتاحة من WebRTC.",cat:"calls"},
  {id:"callMicMeter",title:"مؤشر مستوى الميكروفون",desc:"يعرض مستوى الصوت الداخل من ميكروفونك أثناء المكالمة.",cat:"calls"},
  {id:"callSpeakerControl",title:"التحكم في مستوى صوت الطرف الآخر",desc:"يضيف منزلقًا للتحكم في صوت المكالمة على جهازك.",cat:"calls"},
  {id:"callConnectionLabel",title:"حالة الاتصال المباشرة",desc:"يعرض حالة WebRTC مثل متصل أو يعيد الاتصال أو منقطع.",cat:"calls"},
  {id:"callMuteShortcut",title:"اختصار كتم الميكروفون",desc:"استخدم Ctrl+Shift+M لتبديل كتم الميكروفون أثناء المكالمة.",cat:"calls"},
  {id:"callAutoEndDisconnected",title:"إنهاء الاتصال المنقطع طويلًا",desc:"ينهي المكالمة إذا ظل اتصال WebRTC منقطعًا مدة طويلة دون استعادة.",cat:"calls"},
  // Profile (151–160)
  {id:"profileNameCounter",title:"عداد أحرف الاسم",desc:"يعرض طول اسم العرض أثناء تعديله.",cat:"profile"},
  {id:"profileBioCounter",title:"عداد أحرف النبذة",desc:"يعرض عدد أحرف النبذة الشخصية أثناء الكتابة.",cat:"profile"},
  {id:"profilePreview",title:"معاينة الملف قبل الحفظ",desc:"يعرض الاسم والنبذة والحالة والصورة كما ستظهر في البطاقة.",cat:"profile"},
  {id:"profileAvatarZoom",title:"تكبير صورة الملف الشخصي",desc:"افتح صورة ملفك في عارض الصور المكبّر.",cat:"profile"},
  {id:"profileCopyBio",title:"نسخ النبذة الشخصية",desc:"انسخ نص نبذتك بضغطة واحدة.",cat:"profile"},
  {id:"profileBirthdayLocal",title:"تاريخ ميلاد خاص على جهازك",desc:"احفظ تاريخًا شخصيًا محليًا لا يُرفع إلى Firebase.",cat:"profile"},
  {id:"profilePrivateNote",title:"ملاحظة خاصة بالملف الشخصي",desc:"احتفظ بملاحظة لا يراها أي مستخدم آخر ولا تُرفع إلى الخادم.",cat:"profile"},
  {id:"profileExportCard",title:"تصدير بطاقة الملف الشخصي",desc:"نزّل بطاقة بياناتك العامة في ملف نصي أو JSON.",cat:"profile",type:"action"},
  {id:"profileStatusTemplates",title:"قوالب جاهزة للحالة",desc:"اختر حالة قصيرة جاهزة ثم عدّلها قبل حفظها.",cat:"profile"},
  {id:"profileCompletionMeter",title:"مؤشر اكتمال الملف الشخصي",desc:"يعرض الحقول المكتملة لمساعدتك على تجهيز ملفك.",cat:"profile"},
  // Privacy (161–170)
  {id:"privacyIdleLock",title:"قفل تلقائي بعد الخمول",desc:"يقفل التطبيق محليًا بعد خمس دقائق من عدم التفاعل إذا كان رمز القفل مضبوطًا.",cat:"privacy"},
  {id:"privacyMaskChatNames",title:"تمويه أسماء المحادثات",desc:"يطمس أسماء المحادثات في القائمة حتى توقفه.",cat:"privacy"},
  {id:"privacyExternalLinkWarning",title:"تحذير الروابط الخارجية",desc:"يطلب تأكيدًا قبل فتح الروابط خارج نطاق التطبيق.",cat:"privacy"},
  {id:"privacyHideChatAvatars",title:"إخفاء صور الحسابات داخل الدردشة",desc:"يخفي صور الحسابات في صفوف المحادثات على جهازك.",cat:"privacy"},
  {id:"privacyHideMedia",title:"إخفاء معاينات الوسائط",desc:"يخفي صور وفيديوهات الرسائل داخل المحادثة حتى توقف الخيار.",cat:"privacy"},
  {id:"privacyClearSearchOnExit",title:"مسح البحث عند مغادرة الدردشة",desc:"يمسح البحث المحلي عند الرجوع من شاشة المحادثة.",cat:"privacy"},
  {id:"privacyIdleSignOut",title:"تسجيل خروج بعد خمول طويل",desc:"يسجل خروج الحساب بعد ثلاثين دقيقة من الخمول على هذا الجهاز.",cat:"privacy"},
  {id:"privacyBlurComposer",title:"تمويه مربع الكتابة عند إخفاء التطبيق",desc:"يطمس منطقة كتابة الرسائل عند الانتقال إلى تطبيق آخر.",cat:"privacy"},
  {id:"privacyConfirmProfileSave",title:"تأكيد حفظ الملف الشخصي",desc:"يطلب تأكيدًا قبل إرسال تغييرات الملف الشخصي إلى Firebase.",cat:"privacy"},
  {id:"privacyMaskGroupNames",title:"تمويه أسماء الجروبات",desc:"يطمس أسماء الجروبات في القائمة حتى توقفه.",cat:"privacy"},
  // Notifications (171–180)
  {id:"notifyKeywordFilter",title:"تنبيهات بالكلمات المهمة فقط",desc:"يمكنك تحديد كلمات؛ لن يصدر تنبيه الرسائل إلا إذا احتوت الرسالة واحدة منها.",cat:"notifications"},
  {id:"notifyMentionsOnly",title:"تنبيه عند الإشارة إليك فقط",desc:"يقصر تنبيهات الجروبات على الرسائل التي تذكر اسمك أو @.",cat:"notifications"},
  {id:"notifyTitleCount",title:"عداد الرسائل في عنوان الصفحة",desc:"يعرض عدد التنبيهات الجديدة بجانب اسم التطبيق في تبويب المتصفح.",cat:"notifications"},
  {id:"notifyStoryCount",title:"عداد الحالات غير المشاهدة",desc:"يعرض عدد الحالات التي لم تفتحها بعد من القائمة الحالية.",cat:"notifications"},
  {id:"notifyShowSender",title:"إظهار اسم المرسل في التنبيه",desc:"يضيف اسم المرسل إلى التنبيه المحلي عند توفره.",cat:"notifications"},
  {id:"notifyQueue",title:"تنظيم التنبيهات في طابور",desc:"يعرض التنبيهات المتتابعة دون تداخل رسائل التوست.",cat:"notifications"},
  {id:"notifyPerChatMute",title:"كتم تنبيهات محادثة من القائمة",desc:"يظهر تحكمًا سريعًا لكتم أو تشغيل تنبيهات محادثة محددة.",cat:"notifications"},
  {id:"notifyDesktopOnlyWhenAway",title:"إشعار النظام عند غيابك فقط",desc:"لا يعرض إشعار نظام التشغيل إذا كانت نافذة التطبيق نشطة أمامك.",cat:"notifications"},
  {id:"notifyCallFlash",title:"وميض مرئي للمكالمة الواردة",desc:"يضيف تنبيهًا بصريًا متحركًا عند ظهور شاشة مكالمة.",cat:"notifications"},
  {id:"notifyVibrationPattern",title:"نمط اهتزاز مخصص",desc:"يستخدم نمط اهتزاز مختلفًا للرسائل إذا كان الجهاز يدعم الاهتزاز.",cat:"notifications"},
  // Accessibility / appearance (181–190)
  {id:"accessSystemFont",title:"استخدام خط النظام",desc:"يستخدم خط الجهاز الافتراضي لقراءة أسهل.",cat:"accessibility"},
  {id:"accessGrayscaleMedia",title:"عرض الوسائط بتدرج رمادي",desc:"يعرض الصور ومقاطع الفيديو بتدرج رمادي دون تعديل الملفات الأصلية.",cat:"accessibility"},
  {id:"accessWideMessages",title:"فقاعات رسائل أعرض",desc:"يوسع مساحة الرسالة لتقليل التفاف السطور.",cat:"accessibility"},
  {id:"accessLargeComposer",title:"مربع كتابة أكبر",desc:"يزيد ارتفاع وحجم مساحة كتابة الرسالة.",cat:"accessibility"},
  {id:"accessReduceGlow",title:"تقليل التوهج البصري",desc:"يخفف ظلال وتوهج عناصر الواجهة لتقليل التشتيت.",cat:"accessibility"},
  {id:"accessStickyComposer",title:"تثبيت شريط الكتابة",desc:"يحافظ على شريط كتابة الرسالة في أسفل شاشة المحادثة.",cat:"accessibility"},
  {id:"accessScrollButtons",title:"أزرار أعلى وأسفل الرسائل",desc:"يعرض أزرارًا سريعة للانتقال إلى أول وآخر المحادثة.",cat:"accessibility"},
  {id:"accessFocusComposer",title:"تركيز الكتابة عند فتح المحادثة",desc:"ينقل المؤشر تلقائيًا إلى مربع الكتابة بعد فتح الدردشة.",cat:"accessibility"},
  {id:"accessExtraLargeTargets",title:"مساحات لمس كبيرة جدًا",desc:"يوسع أزرار التفاعل والتحكم لتسهيل لمسها على الهاتف.",cat:"accessibility"},
  {id:"accessMessageContrast",title:"تباين أقوى لنص الرسائل",desc:"يرفع وضوح النص وحدود فقاعات الرسائل.",cat:"accessibility"},
  // Data / productivity (191–200)
  {id:"dataExportCurrentChat",title:"تصدير المحادثة الحالية",desc:"ينزّل رسائل المحادثة المفتوحة حاليًا في ملف JSON.",cat:"data",type:"action"},
  {id:"dataExportProfileCard",title:"تصدير بطاقة الحساب",desc:"ينزّل بيانات الملف الشخصي الحالية كملف نصي.",cat:"data",type:"action"},
  {id:"dataBackupDrafts",title:"نسخة احتياطية للمسودات",desc:"يجمع مسودات الرسائل والملف الشخصي في ملف JSON محلي.",cat:"data",type:"action"},
  {id:"dataImportPlusSettings",title:"استيراد إعدادات BLACK PLUS",desc:"يستورد ملف النسخة الاحتياطية بعد فحص بنيته ومفاتيحه.",cat:"data",type:"action"},
  {id:"dataConversationStats",title:"إحصائيات المحادثة الحالية",desc:"يحسب الرسائل والكلمات والوسائط الموجودة في المحادثة المحمّلة.",cat:"data",type:"action"},
  {id:"dataClearActivityLog",title:"مسح سجل النشاط المحلي",desc:"يحذف سجل نشاط BLACK PLUS من هذا الجهاز فقط.",cat:"data",type:"action"},
  {id:"dataShareApp",title:"مشاركة رابط BLACK CHAT",desc:"يفتح مشاركة النظام أو ينسخ رابط التطبيق.",cat:"data",type:"action"},
  {id:"dataExportGroups",title:"تصدير قائمة الجروبات",desc:"ينزّل قائمة الجروبات المتاحة لحسابك في ملف JSON.",cat:"data",type:"action"},
  {id:"dataStorageReport",title:"تنزيل تقرير مساحة التخزين",desc:"ينشئ تقريرًا محليًا عن حجم التخزين المستخدم والمتاح.",cat:"data",type:"action"},
  {id:"dataDiagnosticReport",title:"تنزيل تقرير فحص التطبيق",desc:"ينشئ تقريرًا تشخيصيًا عن العناصر الأساسية ودعم المتصفح.",cat:"data",type:"action"}
];


/* BLACK PLUS PREMIUM 200 — 200 additional premium features (201–400). */
const BLACK_PLUS_PREMIUM_FEATURES = [
  {
    "id": "premiumMessages01",
    "title": "تنسيق فقاعات الرسائل",
    "desc": "ميزة مدفوعة من BLACK PLUS: تنسيق فقاعات الرسائل. تحفظ كتفضيل محلي وتُطبّق على واجهة الرسائل دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "messages",
    "premium": true,
    "effect": "font-lg"
  },
  {
    "id": "premiumMessages02",
    "title": "وضع قراءة مريح",
    "desc": "ميزة مدفوعة من BLACK PLUS: وضع قراءة مريح. تحفظ كتفضيل محلي وتُطبّق على واجهة الرسائل دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "messages",
    "premium": true,
    "effect": "font-bold"
  },
  {
    "id": "premiumMessages03",
    "title": "تكبير النص داخل المحادثة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تكبير النص داخل المحادثة. تحفظ كتفضيل محلي وتُطبّق على واجهة الرسائل دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "messages",
    "premium": true,
    "effect": "wide"
  },
  {
    "id": "premiumMessages04",
    "title": "تباعد أسطر الرسائل",
    "desc": "ميزة مدفوعة من BLACK PLUS: تباعد أسطر الرسائل. تحفظ كتفضيل محلي وتُطبّق على واجهة الرسائل دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "messages",
    "premium": true,
    "effect": "round"
  },
  {
    "id": "premiumMessages05",
    "title": "عرض الرسائل بعرض أكبر",
    "desc": "ميزة مدفوعة من BLACK PLUS: عرض الرسائل بعرض أكبر. تحفظ كتفضيل محلي وتُطبّق على واجهة الرسائل دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "messages",
    "premium": true,
    "effect": "soft-shadow"
  },
  {
    "id": "premiumMessages06",
    "title": "إبراز الرسائل الطويلة",
    "desc": "ميزة مدفوعة من BLACK PLUS: إبراز الرسائل الطويلة. تحفظ كتفضيل محلي وتُطبّق على واجهة الرسائل دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "messages",
    "premium": true,
    "effect": "roomy"
  },
  {
    "id": "premiumMessages07",
    "title": "تمييز الروابط داخل الرسائل",
    "desc": "ميزة مدفوعة من BLACK PLUS: تمييز الروابط داخل الرسائل. تحفظ كتفضيل محلي وتُطبّق على واجهة الرسائل دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "messages",
    "premium": true,
    "effect": "compact"
  },
  {
    "id": "premiumMessages08",
    "title": "تظليل النص المحدد",
    "desc": "ميزة مدفوعة من BLACK PLUS: تظليل النص المحدد. تحفظ كتفضيل محلي وتُطبّق على واجهة الرسائل دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "messages",
    "premium": true,
    "effect": "contrast"
  },
  {
    "id": "premiumMessages09",
    "title": "إظهار فواصل الرسائل",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار فواصل الرسائل. تحفظ كتفضيل محلي وتُطبّق على واجهة الرسائل دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "messages",
    "premium": true,
    "effect": "soft"
  },
  {
    "id": "premiumMessages10",
    "title": "إخفاء الزخارف البصرية",
    "desc": "ميزة مدفوعة من BLACK PLUS: إخفاء الزخارف البصرية. تحفظ كتفضيل محلي وتُطبّق على واجهة الرسائل دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "messages",
    "premium": true,
    "effect": "no-motion"
  },
  {
    "id": "premiumMessages11",
    "title": "تجميع الرسائل المتتالية",
    "desc": "ميزة مدفوعة من BLACK PLUS: تجميع الرسائل المتتالية. تحفظ كتفضيل محلي وتُطبّق على واجهة الرسائل دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "messages",
    "premium": true,
    "effect": "border"
  },
  {
    "id": "premiumMessages12",
    "title": "تمييز رسائلك بلون هادئ",
    "desc": "ميزة مدفوعة من BLACK PLUS: تمييز رسائلك بلون هادئ. تحفظ كتفضيل محلي وتُطبّق على واجهة الرسائل دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "messages",
    "premium": true,
    "effect": "padding"
  },
  {
    "id": "premiumMessages13",
    "title": "تمييز رسائل الطرف الآخر",
    "desc": "ميزة مدفوعة من BLACK PLUS: تمييز رسائل الطرف الآخر. تحفظ كتفضيل محلي وتُطبّق على واجهة الرسائل دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "messages",
    "premium": true,
    "effect": "muted"
  },
  {
    "id": "premiumMessages14",
    "title": "عرض وقت الرسالة بشكل موسع",
    "desc": "ميزة مدفوعة من BLACK PLUS: عرض وقت الرسالة بشكل موسع. تحفظ كتفضيل محلي وتُطبّق على واجهة الرسائل دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "messages",
    "premium": true,
    "effect": "focus"
  },
  {
    "id": "premiumMessages15",
    "title": "توسيع مساحة القراءة",
    "desc": "ميزة مدفوعة من BLACK PLUS: توسيع مساحة القراءة. تحفظ كتفضيل محلي وتُطبّق على واجهة الرسائل دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "messages",
    "premium": true,
    "effect": "glass"
  },
  {
    "id": "premiumMessages16",
    "title": "خط مخصص للمحادثات",
    "desc": "ميزة مدفوعة من BLACK PLUS: خط مخصص للمحادثات. تحفظ كتفضيل محلي وتُطبّق على واجهة الرسائل دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "messages",
    "premium": true,
    "effect": "lift"
  },
  {
    "id": "premiumMessages17",
    "title": "وضع تركيز الرسائل",
    "desc": "ميزة مدفوعة من BLACK PLUS: وضع تركيز الرسائل. تحفظ كتفضيل محلي وتُطبّق على واجهة الرسائل دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "messages",
    "premium": true,
    "effect": "letter"
  },
  {
    "id": "premiumMessages18",
    "title": "تباين أعلى للرسائل",
    "desc": "ميزة مدفوعة من BLACK PLUS: تباين أعلى للرسائل. تحفظ كتفضيل محلي وتُطبّق على واجهة الرسائل دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "messages",
    "premium": true,
    "effect": "dense"
  },
  {
    "id": "premiumMessages19",
    "title": "تقليل المسافات بين الرسائل",
    "desc": "ميزة مدفوعة من BLACK PLUS: تقليل المسافات بين الرسائل. تحفظ كتفضيل محلي وتُطبّق على واجهة الرسائل دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "messages",
    "premium": true,
    "effect": "large-hit"
  },
  {
    "id": "premiumMessages20",
    "title": "حفظ تفضيلات عرض الرسائل",
    "desc": "ميزة مدفوعة من BLACK PLUS: حفظ تفضيلات عرض الرسائل. تحفظ كتفضيل محلي وتُطبّق على واجهة الرسائل دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "messages",
    "premium": true,
    "effect": "underline"
  },
  {
    "id": "premiumChats01",
    "title": "بطاقات محادثات أنيقة",
    "desc": "ميزة مدفوعة من BLACK PLUS: بطاقات محادثات أنيقة. تحفظ كتفضيل محلي وتُطبّق على واجهة المحادثات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "chats",
    "premium": true,
    "effect": "font-lg"
  },
  {
    "id": "premiumChats02",
    "title": "تكبير صور المحادثات",
    "desc": "ميزة مدفوعة من BLACK PLUS: تكبير صور المحادثات. تحفظ كتفضيل محلي وتُطبّق على واجهة المحادثات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "chats",
    "premium": true,
    "effect": "font-bold"
  },
  {
    "id": "premiumChats03",
    "title": "تصغير صفوف المحادثات",
    "desc": "ميزة مدفوعة من BLACK PLUS: تصغير صفوف المحادثات. تحفظ كتفضيل محلي وتُطبّق على واجهة المحادثات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "chats",
    "premium": true,
    "effect": "wide"
  },
  {
    "id": "premiumChats04",
    "title": "إظهار فواصل بين المحادثات",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار فواصل بين المحادثات. تحفظ كتفضيل محلي وتُطبّق على واجهة المحادثات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "chats",
    "premium": true,
    "effect": "round"
  },
  {
    "id": "premiumChats05",
    "title": "تمييز المحادثة النشطة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تمييز المحادثة النشطة. تحفظ كتفضيل محلي وتُطبّق على واجهة المحادثات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "chats",
    "premium": true,
    "effect": "soft-shadow"
  },
  {
    "id": "premiumChats06",
    "title": "توسيع معاينة آخر رسالة",
    "desc": "ميزة مدفوعة من BLACK PLUS: توسيع معاينة آخر رسالة. تحفظ كتفضيل محلي وتُطبّق على واجهة المحادثات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "chats",
    "premium": true,
    "effect": "roomy"
  },
  {
    "id": "premiumChats07",
    "title": "عرض الاسم بخط أوضح",
    "desc": "ميزة مدفوعة من BLACK PLUS: عرض الاسم بخط أوضح. تحفظ كتفضيل محلي وتُطبّق على واجهة المحادثات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "chats",
    "premium": true,
    "effect": "compact"
  },
  {
    "id": "premiumChats08",
    "title": "إظهار شارة المفضلة",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار شارة المفضلة. تحفظ كتفضيل محلي وتُطبّق على واجهة المحادثات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "chats",
    "premium": true,
    "effect": "contrast"
  },
  {
    "id": "premiumChats09",
    "title": "إظهار شارة التثبيت",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار شارة التثبيت. تحفظ كتفضيل محلي وتُطبّق على واجهة المحادثات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "chats",
    "premium": true,
    "effect": "soft"
  },
  {
    "id": "premiumChats10",
    "title": "إخفاء التفاصيل الثانوية",
    "desc": "ميزة مدفوعة من BLACK PLUS: إخفاء التفاصيل الثانوية. تحفظ كتفضيل محلي وتُطبّق على واجهة المحادثات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "chats",
    "premium": true,
    "effect": "no-motion"
  },
  {
    "id": "premiumChats11",
    "title": "تباعد مريح للقائمة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تباعد مريح للقائمة. تحفظ كتفضيل محلي وتُطبّق على واجهة المحادثات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "chats",
    "premium": true,
    "effect": "border"
  },
  {
    "id": "premiumChats12",
    "title": "وضع قائمة مضغوط جدًا",
    "desc": "ميزة مدفوعة من BLACK PLUS: وضع قائمة مضغوط جدًا. تحفظ كتفضيل محلي وتُطبّق على واجهة المحادثات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "chats",
    "premium": true,
    "effect": "padding"
  },
  {
    "id": "premiumChats13",
    "title": "تمييز غير المقروء بوضوح",
    "desc": "ميزة مدفوعة من BLACK PLUS: تمييز غير المقروء بوضوح. تحفظ كتفضيل محلي وتُطبّق على واجهة المحادثات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "chats",
    "premium": true,
    "effect": "muted"
  },
  {
    "id": "premiumChats14",
    "title": "تلوين خلفية صف المحادثة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تلوين خلفية صف المحادثة. تحفظ كتفضيل محلي وتُطبّق على واجهة المحادثات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "chats",
    "premium": true,
    "effect": "focus"
  },
  {
    "id": "premiumChats15",
    "title": "إظهار إطار صورة الحساب",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار إطار صورة الحساب. تحفظ كتفضيل محلي وتُطبّق على واجهة المحادثات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "chats",
    "premium": true,
    "effect": "glass"
  },
  {
    "id": "premiumChats16",
    "title": "عرض وقت النشاط بوضوح",
    "desc": "ميزة مدفوعة من BLACK PLUS: عرض وقت النشاط بوضوح. تحفظ كتفضيل محلي وتُطبّق على واجهة المحادثات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "chats",
    "premium": true,
    "effect": "lift"
  },
  {
    "id": "premiumChats17",
    "title": "تكبير مساحة اللمس",
    "desc": "ميزة مدفوعة من BLACK PLUS: تكبير مساحة اللمس. تحفظ كتفضيل محلي وتُطبّق على واجهة المحادثات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "chats",
    "premium": true,
    "effect": "letter"
  },
  {
    "id": "premiumChats18",
    "title": "إظهار حدود البطاقات",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار حدود البطاقات. تحفظ كتفضيل محلي وتُطبّق على واجهة المحادثات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "chats",
    "premium": true,
    "effect": "dense"
  },
  {
    "id": "premiumChats19",
    "title": "إبراز المحادثات المهمة",
    "desc": "ميزة مدفوعة من BLACK PLUS: إبراز المحادثات المهمة. تحفظ كتفضيل محلي وتُطبّق على واجهة المحادثات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "chats",
    "premium": true,
    "effect": "large-hit"
  },
  {
    "id": "premiumChats20",
    "title": "حفظ تخطيط قائمة المحادثات",
    "desc": "ميزة مدفوعة من BLACK PLUS: حفظ تخطيط قائمة المحادثات. تحفظ كتفضيل محلي وتُطبّق على واجهة المحادثات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "chats",
    "premium": true,
    "effect": "underline"
  },
  {
    "id": "premiumPrivacy01",
    "title": "تمويه معاينات المحادثات",
    "desc": "ميزة مدفوعة من BLACK PLUS: تمويه معاينات المحادثات. تحفظ كتفضيل محلي وتُطبّق على واجهة الخصوصية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "privacy",
    "premium": true,
    "effect": "font-lg"
  },
  {
    "id": "premiumPrivacy02",
    "title": "إخفاء محتوى الرسائل عند الابتعاد",
    "desc": "ميزة مدفوعة من BLACK PLUS: إخفاء محتوى الرسائل عند الابتعاد. تحفظ كتفضيل محلي وتُطبّق على واجهة الخصوصية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "privacy",
    "premium": true,
    "effect": "font-bold"
  },
  {
    "id": "premiumPrivacy03",
    "title": "إخفاء أسماء المحادثات مؤقتًا",
    "desc": "ميزة مدفوعة من BLACK PLUS: إخفاء أسماء المحادثات مؤقتًا. تحفظ كتفضيل محلي وتُطبّق على واجهة الخصوصية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "privacy",
    "premium": true,
    "effect": "wide"
  },
  {
    "id": "premiumPrivacy04",
    "title": "إخفاء صور الحسابات مؤقتًا",
    "desc": "ميزة مدفوعة من BLACK PLUS: إخفاء صور الحسابات مؤقتًا. تحفظ كتفضيل محلي وتُطبّق على واجهة الخصوصية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "privacy",
    "premium": true,
    "effect": "round"
  },
  {
    "id": "premiumPrivacy05",
    "title": "وضع خصوصية الشاشة",
    "desc": "ميزة مدفوعة من BLACK PLUS: وضع خصوصية الشاشة. تحفظ كتفضيل محلي وتُطبّق على واجهة الخصوصية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "privacy",
    "premium": true,
    "effect": "soft-shadow"
  },
  {
    "id": "premiumPrivacy06",
    "title": "قفل سريع من شريط التطبيق",
    "desc": "ميزة مدفوعة من BLACK PLUS: قفل سريع من شريط التطبيق. تحفظ كتفضيل محلي وتُطبّق على واجهة الخصوصية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "privacy",
    "premium": true,
    "effect": "roomy"
  },
  {
    "id": "premiumPrivacy07",
    "title": "تنبيه قبل مشاركة البيانات",
    "desc": "ميزة مدفوعة من BLACK PLUS: تنبيه قبل مشاركة البيانات. تحفظ كتفضيل محلي وتُطبّق على واجهة الخصوصية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "privacy",
    "premium": true,
    "effect": "compact"
  },
  {
    "id": "premiumPrivacy08",
    "title": "تأكيد قبل نسخ بيانات حساسة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تأكيد قبل نسخ بيانات حساسة. تحفظ كتفضيل محلي وتُطبّق على واجهة الخصوصية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "privacy",
    "premium": true,
    "effect": "contrast"
  },
  {
    "id": "premiumPrivacy09",
    "title": "إخفاء بيانات الملف الشخصي",
    "desc": "ميزة مدفوعة من BLACK PLUS: إخفاء بيانات الملف الشخصي. تحفظ كتفضيل محلي وتُطبّق على واجهة الخصوصية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "privacy",
    "premium": true,
    "effect": "soft"
  },
  {
    "id": "premiumPrivacy10",
    "title": "إخفاء حالة النشاط محليًا",
    "desc": "ميزة مدفوعة من BLACK PLUS: إخفاء حالة النشاط محليًا. تحفظ كتفضيل محلي وتُطبّق على واجهة الخصوصية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "privacy",
    "premium": true,
    "effect": "no-motion"
  },
  {
    "id": "premiumPrivacy11",
    "title": "إخفاء تفاصيل الإشعارات",
    "desc": "ميزة مدفوعة من BLACK PLUS: إخفاء تفاصيل الإشعارات. تحفظ كتفضيل محلي وتُطبّق على واجهة الخصوصية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "privacy",
    "premium": true,
    "effect": "border"
  },
  {
    "id": "premiumPrivacy12",
    "title": "تمويه قائمة الجروبات",
    "desc": "ميزة مدفوعة من BLACK PLUS: تمويه قائمة الجروبات. تحفظ كتفضيل محلي وتُطبّق على واجهة الخصوصية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "privacy",
    "premium": true,
    "effect": "padding"
  },
  {
    "id": "premiumPrivacy13",
    "title": "إخفاء معاينة الوسائط",
    "desc": "ميزة مدفوعة من BLACK PLUS: إخفاء معاينة الوسائط. تحفظ كتفضيل محلي وتُطبّق على واجهة الخصوصية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "privacy",
    "premium": true,
    "effect": "muted"
  },
  {
    "id": "premiumPrivacy14",
    "title": "حماية عرض الشاشة في الخلفية",
    "desc": "ميزة مدفوعة من BLACK PLUS: حماية عرض الشاشة في الخلفية. تحفظ كتفضيل محلي وتُطبّق على واجهة الخصوصية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "privacy",
    "premium": true,
    "effect": "focus"
  },
  {
    "id": "premiumPrivacy15",
    "title": "تنبيه عند فتح رابط خارجي",
    "desc": "ميزة مدفوعة من BLACK PLUS: تنبيه عند فتح رابط خارجي. تحفظ كتفضيل محلي وتُطبّق على واجهة الخصوصية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "privacy",
    "premium": true,
    "effect": "glass"
  },
  {
    "id": "premiumPrivacy16",
    "title": "تأكيد قبل تنزيل الملفات",
    "desc": "ميزة مدفوعة من BLACK PLUS: تأكيد قبل تنزيل الملفات. تحفظ كتفضيل محلي وتُطبّق على واجهة الخصوصية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "privacy",
    "premium": true,
    "effect": "lift"
  },
  {
    "id": "premiumPrivacy17",
    "title": "إخفاء آخر محادثة مفتوحة",
    "desc": "ميزة مدفوعة من BLACK PLUS: إخفاء آخر محادثة مفتوحة. تحفظ كتفضيل محلي وتُطبّق على واجهة الخصوصية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "privacy",
    "premium": true,
    "effect": "letter"
  },
  {
    "id": "premiumPrivacy18",
    "title": "إغلاق نافذة المعاينة تلقائيًا",
    "desc": "ميزة مدفوعة من BLACK PLUS: إغلاق نافذة المعاينة تلقائيًا. تحفظ كتفضيل محلي وتُطبّق على واجهة الخصوصية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "privacy",
    "premium": true,
    "effect": "dense"
  },
  {
    "id": "premiumPrivacy19",
    "title": "إخفاء محتوى البحث الأخير",
    "desc": "ميزة مدفوعة من BLACK PLUS: إخفاء محتوى البحث الأخير. تحفظ كتفضيل محلي وتُطبّق على واجهة الخصوصية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "privacy",
    "premium": true,
    "effect": "large-hit"
  },
  {
    "id": "premiumPrivacy20",
    "title": "حفظ تفضيلات الخصوصية",
    "desc": "ميزة مدفوعة من BLACK PLUS: حفظ تفضيلات الخصوصية. تحفظ كتفضيل محلي وتُطبّق على واجهة الخصوصية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "privacy",
    "premium": true,
    "effect": "underline"
  },
  {
    "id": "premiumNotifications01",
    "title": "نمط إشعارات هادئ",
    "desc": "ميزة مدفوعة من BLACK PLUS: نمط إشعارات هادئ. تحفظ كتفضيل محلي وتُطبّق على واجهة الإشعارات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "notifications",
    "premium": true,
    "effect": "font-lg"
  },
  {
    "id": "premiumNotifications02",
    "title": "تنبيه مرئي للرسائل المهمة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تنبيه مرئي للرسائل المهمة. تحفظ كتفضيل محلي وتُطبّق على واجهة الإشعارات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "notifications",
    "premium": true,
    "effect": "font-bold"
  },
  {
    "id": "premiumNotifications03",
    "title": "تمييز إشعارات الجروبات",
    "desc": "ميزة مدفوعة من BLACK PLUS: تمييز إشعارات الجروبات. تحفظ كتفضيل محلي وتُطبّق على واجهة الإشعارات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "notifications",
    "premium": true,
    "effect": "wide"
  },
  {
    "id": "premiumNotifications04",
    "title": "تنبيه منفصل للمكالمات",
    "desc": "ميزة مدفوعة من BLACK PLUS: تنبيه منفصل للمكالمات. تحفظ كتفضيل محلي وتُطبّق على واجهة الإشعارات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "notifications",
    "premium": true,
    "effect": "round"
  },
  {
    "id": "premiumNotifications05",
    "title": "إظهار عداد إشعارات موسع",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار عداد إشعارات موسع. تحفظ كتفضيل محلي وتُطبّق على واجهة الإشعارات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "notifications",
    "premium": true,
    "effect": "soft-shadow"
  },
  {
    "id": "premiumNotifications06",
    "title": "كتم تنبيهات المعاينة",
    "desc": "ميزة مدفوعة من BLACK PLUS: كتم تنبيهات المعاينة. تحفظ كتفضيل محلي وتُطبّق على واجهة الإشعارات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "notifications",
    "premium": true,
    "effect": "roomy"
  },
  {
    "id": "premiumNotifications07",
    "title": "تخصيص مدة التنبيه",
    "desc": "ميزة مدفوعة من BLACK PLUS: تخصيص مدة التنبيه. تحفظ كتفضيل محلي وتُطبّق على واجهة الإشعارات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "notifications",
    "premium": true,
    "effect": "compact"
  },
  {
    "id": "premiumNotifications08",
    "title": "إظهار اسم المرسل بوضوح",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار اسم المرسل بوضوح. تحفظ كتفضيل محلي وتُطبّق على واجهة الإشعارات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "notifications",
    "premium": true,
    "effect": "contrast"
  },
  {
    "id": "premiumNotifications09",
    "title": "إظهار نوع الرسالة في التنبيه",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار نوع الرسالة في التنبيه. تحفظ كتفضيل محلي وتُطبّق على واجهة الإشعارات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "notifications",
    "premium": true,
    "effect": "soft"
  },
  {
    "id": "premiumNotifications10",
    "title": "تقليل تكرار التنبيهات",
    "desc": "ميزة مدفوعة من BLACK PLUS: تقليل تكرار التنبيهات. تحفظ كتفضيل محلي وتُطبّق على واجهة الإشعارات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "notifications",
    "premium": true,
    "effect": "no-motion"
  },
  {
    "id": "premiumNotifications11",
    "title": "إخفاء التنبيه أثناء الكتابة",
    "desc": "ميزة مدفوعة من BLACK PLUS: إخفاء التنبيه أثناء الكتابة. تحفظ كتفضيل محلي وتُطبّق على واجهة الإشعارات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "notifications",
    "premium": true,
    "effect": "border"
  },
  {
    "id": "premiumNotifications12",
    "title": "تنبيه عند ذكر اسمك",
    "desc": "ميزة مدفوعة من BLACK PLUS: تنبيه عند ذكر اسمك. تحفظ كتفضيل محلي وتُطبّق على واجهة الإشعارات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "notifications",
    "premium": true,
    "effect": "padding"
  },
  {
    "id": "premiumNotifications13",
    "title": "تنبيه للرسائل ذات المرفقات",
    "desc": "ميزة مدفوعة من BLACK PLUS: تنبيه للرسائل ذات المرفقات. تحفظ كتفضيل محلي وتُطبّق على واجهة الإشعارات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "notifications",
    "premium": true,
    "effect": "muted"
  },
  {
    "id": "premiumNotifications14",
    "title": "تخصيص شكل التنبيه الداخلي",
    "desc": "ميزة مدفوعة من BLACK PLUS: تخصيص شكل التنبيه الداخلي. تحفظ كتفضيل محلي وتُطبّق على واجهة الإشعارات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "notifications",
    "premium": true,
    "effect": "focus"
  },
  {
    "id": "premiumNotifications15",
    "title": "تخصيص صوت الرسائل",
    "desc": "ميزة مدفوعة من BLACK PLUS: تخصيص صوت الرسائل. تحفظ كتفضيل محلي وتُطبّق على واجهة الإشعارات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "notifications",
    "premium": true,
    "effect": "glass"
  },
  {
    "id": "premiumNotifications16",
    "title": "تخصيص صوت الجروبات",
    "desc": "ميزة مدفوعة من BLACK PLUS: تخصيص صوت الجروبات. تحفظ كتفضيل محلي وتُطبّق على واجهة الإشعارات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "notifications",
    "premium": true,
    "effect": "lift"
  },
  {
    "id": "premiumNotifications17",
    "title": "وضع عدم الإزعاج الذكي",
    "desc": "ميزة مدفوعة من BLACK PLUS: وضع عدم الإزعاج الذكي. تحفظ كتفضيل محلي وتُطبّق على واجهة الإشعارات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "notifications",
    "premium": true,
    "effect": "letter"
  },
  {
    "id": "premiumNotifications18",
    "title": "جدولة الهدوء الأسبوعي",
    "desc": "ميزة مدفوعة من BLACK PLUS: جدولة الهدوء الأسبوعي. تحفظ كتفضيل محلي وتُطبّق على واجهة الإشعارات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "notifications",
    "premium": true,
    "effect": "dense"
  },
  {
    "id": "premiumNotifications19",
    "title": "تسجيل التنبيهات المحلية",
    "desc": "ميزة مدفوعة من BLACK PLUS: تسجيل التنبيهات المحلية. تحفظ كتفضيل محلي وتُطبّق على واجهة الإشعارات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "notifications",
    "premium": true,
    "effect": "large-hit"
  },
  {
    "id": "premiumNotifications20",
    "title": "حفظ إعدادات الإشعارات",
    "desc": "ميزة مدفوعة من BLACK PLUS: حفظ إعدادات الإشعارات. تحفظ كتفضيل محلي وتُطبّق على واجهة الإشعارات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "notifications",
    "premium": true,
    "effect": "underline"
  },
  {
    "id": "premiumGroups01",
    "title": "بطاقات جروبات متقدمة",
    "desc": "ميزة مدفوعة من BLACK PLUS: بطاقات جروبات متقدمة. تحفظ كتفضيل محلي وتُطبّق على واجهة الجروبات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "groups",
    "premium": true,
    "effect": "font-lg"
  },
  {
    "id": "premiumGroups02",
    "title": "تكبير صور الجروبات",
    "desc": "ميزة مدفوعة من BLACK PLUS: تكبير صور الجروبات. تحفظ كتفضيل محلي وتُطبّق على واجهة الجروبات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "groups",
    "premium": true,
    "effect": "font-bold"
  },
  {
    "id": "premiumGroups03",
    "title": "عرض الأعضاء بشكل أوضح",
    "desc": "ميزة مدفوعة من BLACK PLUS: عرض الأعضاء بشكل أوضح. تحفظ كتفضيل محلي وتُطبّق على واجهة الجروبات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "groups",
    "premium": true,
    "effect": "wide"
  },
  {
    "id": "premiumGroups04",
    "title": "تمييز مشرفي الجروب",
    "desc": "ميزة مدفوعة من BLACK PLUS: تمييز مشرفي الجروب. تحفظ كتفضيل محلي وتُطبّق على واجهة الجروبات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "groups",
    "premium": true,
    "effect": "round"
  },
  {
    "id": "premiumGroups05",
    "title": "تمييز الجروبات النشطة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تمييز الجروبات النشطة. تحفظ كتفضيل محلي وتُطبّق على واجهة الجروبات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "groups",
    "premium": true,
    "effect": "soft-shadow"
  },
  {
    "id": "premiumGroups06",
    "title": "إظهار شارة الجروب المثبت",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار شارة الجروب المثبت. تحفظ كتفضيل محلي وتُطبّق على واجهة الجروبات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "groups",
    "premium": true,
    "effect": "roomy"
  },
  {
    "id": "premiumGroups07",
    "title": "إخفاء تفاصيل الجروب الثانوية",
    "desc": "ميزة مدفوعة من BLACK PLUS: إخفاء تفاصيل الجروب الثانوية. تحفظ كتفضيل محلي وتُطبّق على واجهة الجروبات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "groups",
    "premium": true,
    "effect": "compact"
  },
  {
    "id": "premiumGroups08",
    "title": "توسيع وصف الجروب",
    "desc": "ميزة مدفوعة من BLACK PLUS: توسيع وصف الجروب. تحفظ كتفضيل محلي وتُطبّق على واجهة الجروبات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "groups",
    "premium": true,
    "effect": "contrast"
  },
  {
    "id": "premiumGroups09",
    "title": "تنسيق قائمة الأعضاء",
    "desc": "ميزة مدفوعة من BLACK PLUS: تنسيق قائمة الأعضاء. تحفظ كتفضيل محلي وتُطبّق على واجهة الجروبات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "groups",
    "premium": true,
    "effect": "soft"
  },
  {
    "id": "premiumGroups10",
    "title": "إبراز رسائل المشرفين",
    "desc": "ميزة مدفوعة من BLACK PLUS: إبراز رسائل المشرفين. تحفظ كتفضيل محلي وتُطبّق على واجهة الجروبات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "groups",
    "premium": true,
    "effect": "no-motion"
  },
  {
    "id": "premiumGroups11",
    "title": "إظهار مؤشر نشاط الجروب",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار مؤشر نشاط الجروب. تحفظ كتفضيل محلي وتُطبّق على واجهة الجروبات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "groups",
    "premium": true,
    "effect": "border"
  },
  {
    "id": "premiumGroups12",
    "title": "وضع عرض الجروبات المضغوط",
    "desc": "ميزة مدفوعة من BLACK PLUS: وضع عرض الجروبات المضغوط. تحفظ كتفضيل محلي وتُطبّق على واجهة الجروبات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "groups",
    "premium": true,
    "effect": "padding"
  },
  {
    "id": "premiumGroups13",
    "title": "تباعد مريح للجروبات",
    "desc": "ميزة مدفوعة من BLACK PLUS: تباعد مريح للجروبات. تحفظ كتفضيل محلي وتُطبّق على واجهة الجروبات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "groups",
    "premium": true,
    "effect": "muted"
  },
  {
    "id": "premiumGroups14",
    "title": "تلوين شارات الجروبات",
    "desc": "ميزة مدفوعة من BLACK PLUS: تلوين شارات الجروبات. تحفظ كتفضيل محلي وتُطبّق على واجهة الجروبات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "groups",
    "premium": true,
    "effect": "focus"
  },
  {
    "id": "premiumGroups15",
    "title": "إظهار حدود بطاقات الجروب",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار حدود بطاقات الجروب. تحفظ كتفضيل محلي وتُطبّق على واجهة الجروبات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "groups",
    "premium": true,
    "effect": "glass"
  },
  {
    "id": "premiumGroups16",
    "title": "إبراز الجروب الحالي",
    "desc": "ميزة مدفوعة من BLACK PLUS: إبراز الجروب الحالي. تحفظ كتفضيل محلي وتُطبّق على واجهة الجروبات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "groups",
    "premium": true,
    "effect": "lift"
  },
  {
    "id": "premiumGroups17",
    "title": "عرض عدد الأعضاء بوضوح",
    "desc": "ميزة مدفوعة من BLACK PLUS: عرض عدد الأعضاء بوضوح. تحفظ كتفضيل محلي وتُطبّق على واجهة الجروبات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "groups",
    "premium": true,
    "effect": "letter"
  },
  {
    "id": "premiumGroups18",
    "title": "تخصيص خط أسماء الجروبات",
    "desc": "ميزة مدفوعة من BLACK PLUS: تخصيص خط أسماء الجروبات. تحفظ كتفضيل محلي وتُطبّق على واجهة الجروبات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "groups",
    "premium": true,
    "effect": "dense"
  },
  {
    "id": "premiumGroups19",
    "title": "تمييز الجروبات المكتومة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تمييز الجروبات المكتومة. تحفظ كتفضيل محلي وتُطبّق على واجهة الجروبات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "groups",
    "premium": true,
    "effect": "large-hit"
  },
  {
    "id": "premiumGroups20",
    "title": "حفظ تخطيط الجروبات",
    "desc": "ميزة مدفوعة من BLACK PLUS: حفظ تخطيط الجروبات. تحفظ كتفضيل محلي وتُطبّق على واجهة الجروبات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "groups",
    "premium": true,
    "effect": "underline"
  },
  {
    "id": "premiumStories01",
    "title": "عارض حالات بملء الشاشة",
    "desc": "ميزة مدفوعة من BLACK PLUS: عارض حالات بملء الشاشة. تحفظ كتفضيل محلي وتُطبّق على واجهة الحالات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "stories",
    "premium": true,
    "effect": "font-lg"
  },
  {
    "id": "premiumStories02",
    "title": "إظهار شريط تقدم واضح",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار شريط تقدم واضح. تحفظ كتفضيل محلي وتُطبّق على واجهة الحالات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "stories",
    "premium": true,
    "effect": "font-bold"
  },
  {
    "id": "premiumStories03",
    "title": "تكبير نص الحالة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تكبير نص الحالة. تحفظ كتفضيل محلي وتُطبّق على واجهة الحالات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "stories",
    "premium": true,
    "effect": "wide"
  },
  {
    "id": "premiumStories04",
    "title": "تخصيص خلفية عارض الحالة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تخصيص خلفية عارض الحالة. تحفظ كتفضيل محلي وتُطبّق على واجهة الحالات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "stories",
    "premium": true,
    "effect": "round"
  },
  {
    "id": "premiumStories05",
    "title": "إخفاء عناصر العارض غير الضرورية",
    "desc": "ميزة مدفوعة من BLACK PLUS: إخفاء عناصر العارض غير الضرورية. تحفظ كتفضيل محلي وتُطبّق على واجهة الحالات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "stories",
    "premium": true,
    "effect": "soft-shadow"
  },
  {
    "id": "premiumStories06",
    "title": "تباعد مريح لأزرار الحالة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تباعد مريح لأزرار الحالة. تحفظ كتفضيل محلي وتُطبّق على واجهة الحالات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "stories",
    "premium": true,
    "effect": "roomy"
  },
  {
    "id": "premiumStories07",
    "title": "تمييز الحالات الجديدة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تمييز الحالات الجديدة. تحفظ كتفضيل محلي وتُطبّق على واجهة الحالات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "stories",
    "premium": true,
    "effect": "compact"
  },
  {
    "id": "premiumStories08",
    "title": "تمييز الحالات المفضلة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تمييز الحالات المفضلة. تحفظ كتفضيل محلي وتُطبّق على واجهة الحالات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "stories",
    "premium": true,
    "effect": "contrast"
  },
  {
    "id": "premiumStories09",
    "title": "عرض اسم الناشر بوضوح",
    "desc": "ميزة مدفوعة من BLACK PLUS: عرض اسم الناشر بوضوح. تحفظ كتفضيل محلي وتُطبّق على واجهة الحالات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "stories",
    "premium": true,
    "effect": "soft"
  },
  {
    "id": "premiumStories10",
    "title": "تحسين قراءة وصف الحالة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تحسين قراءة وصف الحالة. تحفظ كتفضيل محلي وتُطبّق على واجهة الحالات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "stories",
    "premium": true,
    "effect": "no-motion"
  },
  {
    "id": "premiumStories11",
    "title": "إظهار إطار للحالة الحالية",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار إطار للحالة الحالية. تحفظ كتفضيل محلي وتُطبّق على واجهة الحالات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "stories",
    "premium": true,
    "effect": "border"
  },
  {
    "id": "premiumStories12",
    "title": "تقليل الحركة بين الحالات",
    "desc": "ميزة مدفوعة من BLACK PLUS: تقليل الحركة بين الحالات. تحفظ كتفضيل محلي وتُطبّق على واجهة الحالات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "stories",
    "premium": true,
    "effect": "padding"
  },
  {
    "id": "premiumStories13",
    "title": "توسيع مساحة صورة الحالة",
    "desc": "ميزة مدفوعة من BLACK PLUS: توسيع مساحة صورة الحالة. تحفظ كتفضيل محلي وتُطبّق على واجهة الحالات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "stories",
    "premium": true,
    "effect": "muted"
  },
  {
    "id": "premiumStories14",
    "title": "تخصيص لون شريط التقدم",
    "desc": "ميزة مدفوعة من BLACK PLUS: تخصيص لون شريط التقدم. تحفظ كتفضيل محلي وتُطبّق على واجهة الحالات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "stories",
    "premium": true,
    "effect": "focus"
  },
  {
    "id": "premiumStories15",
    "title": "إخفاء معلومات الحالة مؤقتًا",
    "desc": "ميزة مدفوعة من BLACK PLUS: إخفاء معلومات الحالة مؤقتًا. تحفظ كتفضيل محلي وتُطبّق على واجهة الحالات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "stories",
    "premium": true,
    "effect": "glass"
  },
  {
    "id": "premiumStories16",
    "title": "حفظ ترتيب الحالات محليًا",
    "desc": "ميزة مدفوعة من BLACK PLUS: حفظ ترتيب الحالات محليًا. تحفظ كتفضيل محلي وتُطبّق على واجهة الحالات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "stories",
    "premium": true,
    "effect": "lift"
  },
  {
    "id": "premiumStories17",
    "title": "إظهار عداد الحالات",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار عداد الحالات. تحفظ كتفضيل محلي وتُطبّق على واجهة الحالات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "stories",
    "premium": true,
    "effect": "letter"
  },
  {
    "id": "premiumStories18",
    "title": "وضع عرض ليلي للحالات",
    "desc": "ميزة مدفوعة من BLACK PLUS: وضع عرض ليلي للحالات. تحفظ كتفضيل محلي وتُطبّق على واجهة الحالات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "stories",
    "premium": true,
    "effect": "dense"
  },
  {
    "id": "premiumStories19",
    "title": "تحسين أزرار التفاعل",
    "desc": "ميزة مدفوعة من BLACK PLUS: تحسين أزرار التفاعل. تحفظ كتفضيل محلي وتُطبّق على واجهة الحالات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "stories",
    "premium": true,
    "effect": "large-hit"
  },
  {
    "id": "premiumStories20",
    "title": "حفظ تفضيلات الحالات",
    "desc": "ميزة مدفوعة من BLACK PLUS: حفظ تفضيلات الحالات. تحفظ كتفضيل محلي وتُطبّق على واجهة الحالات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "stories",
    "premium": true,
    "effect": "underline"
  },
  {
    "id": "premiumCalls01",
    "title": "واجهة مكالمة مبسطة",
    "desc": "ميزة مدفوعة من BLACK PLUS: واجهة مكالمة مبسطة. تحفظ كتفضيل محلي وتُطبّق على واجهة المكالمات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "calls",
    "premium": true,
    "effect": "font-lg"
  },
  {
    "id": "premiumCalls02",
    "title": "تكبير أزرار المكالمة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تكبير أزرار المكالمة. تحفظ كتفضيل محلي وتُطبّق على واجهة المكالمات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "calls",
    "premium": true,
    "effect": "font-bold"
  },
  {
    "id": "premiumCalls03",
    "title": "إظهار حالة الاتصال بوضوح",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار حالة الاتصال بوضوح. تحفظ كتفضيل محلي وتُطبّق على واجهة المكالمات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "calls",
    "premium": true,
    "effect": "wide"
  },
  {
    "id": "premiumCalls04",
    "title": "إطار واضح للفيديو",
    "desc": "ميزة مدفوعة من BLACK PLUS: إطار واضح للفيديو. تحفظ كتفضيل محلي وتُطبّق على واجهة المكالمات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "calls",
    "premium": true,
    "effect": "round"
  },
  {
    "id": "premiumCalls05",
    "title": "عكس معاينة الكاميرا",
    "desc": "ميزة مدفوعة من BLACK PLUS: عكس معاينة الكاميرا. تحفظ كتفضيل محلي وتُطبّق على واجهة المكالمات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "calls",
    "premium": true,
    "effect": "soft-shadow"
  },
  {
    "id": "premiumCalls06",
    "title": "إخفاء عناصر المكالمة غير الضرورية",
    "desc": "ميزة مدفوعة من BLACK PLUS: إخفاء عناصر المكالمة غير الضرورية. تحفظ كتفضيل محلي وتُطبّق على واجهة المكالمات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "calls",
    "premium": true,
    "effect": "roomy"
  },
  {
    "id": "premiumCalls07",
    "title": "عرض مدة المكالمة بوضوح",
    "desc": "ميزة مدفوعة من BLACK PLUS: عرض مدة المكالمة بوضوح. تحفظ كتفضيل محلي وتُطبّق على واجهة المكالمات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "calls",
    "premium": true,
    "effect": "compact"
  },
  {
    "id": "premiumCalls08",
    "title": "تمييز زر كتم الميكروفون",
    "desc": "ميزة مدفوعة من BLACK PLUS: تمييز زر كتم الميكروفون. تحفظ كتفضيل محلي وتُطبّق على واجهة المكالمات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "calls",
    "premium": true,
    "effect": "contrast"
  },
  {
    "id": "premiumCalls09",
    "title": "تمييز زر الكاميرا",
    "desc": "ميزة مدفوعة من BLACK PLUS: تمييز زر الكاميرا. تحفظ كتفضيل محلي وتُطبّق على واجهة المكالمات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "calls",
    "premium": true,
    "effect": "soft"
  },
  {
    "id": "premiumCalls10",
    "title": "تنبيه عند ضعف الاتصال",
    "desc": "ميزة مدفوعة من BLACK PLUS: تنبيه عند ضعف الاتصال. تحفظ كتفضيل محلي وتُطبّق على واجهة المكالمات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "calls",
    "premium": true,
    "effect": "no-motion"
  },
  {
    "id": "premiumCalls11",
    "title": "تنسيق لوحة المكالمة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تنسيق لوحة المكالمة. تحفظ كتفضيل محلي وتُطبّق على واجهة المكالمات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "calls",
    "premium": true,
    "effect": "border"
  },
  {
    "id": "premiumCalls12",
    "title": "وضع مكالمة عالي التباين",
    "desc": "ميزة مدفوعة من BLACK PLUS: وضع مكالمة عالي التباين. تحفظ كتفضيل محلي وتُطبّق على واجهة المكالمات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "calls",
    "premium": true,
    "effect": "padding"
  },
  {
    "id": "premiumCalls13",
    "title": "إظهار حالة الميكروفون",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار حالة الميكروفون. تحفظ كتفضيل محلي وتُطبّق على واجهة المكالمات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "calls",
    "premium": true,
    "effect": "muted"
  },
  {
    "id": "premiumCalls14",
    "title": "توسيع مساحة الفيديو",
    "desc": "ميزة مدفوعة من BLACK PLUS: توسيع مساحة الفيديو. تحفظ كتفضيل محلي وتُطبّق على واجهة المكالمات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "calls",
    "premium": true,
    "effect": "focus"
  },
  {
    "id": "premiumCalls15",
    "title": "إظهار إطار المتحدث",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار إطار المتحدث. تحفظ كتفضيل محلي وتُطبّق على واجهة المكالمات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "calls",
    "premium": true,
    "effect": "glass"
  },
  {
    "id": "premiumCalls16",
    "title": "تقليل حركة واجهة المكالمة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تقليل حركة واجهة المكالمة. تحفظ كتفضيل محلي وتُطبّق على واجهة المكالمات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "calls",
    "premium": true,
    "effect": "lift"
  },
  {
    "id": "premiumCalls17",
    "title": "إظهار اختصارات المكالمة",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار اختصارات المكالمة. تحفظ كتفضيل محلي وتُطبّق على واجهة المكالمات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "calls",
    "premium": true,
    "effect": "letter"
  },
  {
    "id": "premiumCalls18",
    "title": "تأكيد إنهاء المكالمة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تأكيد إنهاء المكالمة. تحفظ كتفضيل محلي وتُطبّق على واجهة المكالمات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "calls",
    "premium": true,
    "effect": "dense"
  },
  {
    "id": "premiumCalls19",
    "title": "حفظ تفضيلات الصوت والفيديو",
    "desc": "ميزة مدفوعة من BLACK PLUS: حفظ تفضيلات الصوت والفيديو. تحفظ كتفضيل محلي وتُطبّق على واجهة المكالمات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "calls",
    "premium": true,
    "effect": "large-hit"
  },
  {
    "id": "premiumCalls20",
    "title": "حفظ تخطيط المكالمة",
    "desc": "ميزة مدفوعة من BLACK PLUS: حفظ تخطيط المكالمة. تحفظ كتفضيل محلي وتُطبّق على واجهة المكالمات دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "calls",
    "premium": true,
    "effect": "underline"
  },
  {
    "id": "premiumProfile01",
    "title": "بطاقة ملف شخصي موسعة",
    "desc": "ميزة مدفوعة من BLACK PLUS: بطاقة ملف شخصي موسعة. تحفظ كتفضيل محلي وتُطبّق على واجهة الملف الشخصي دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "profile",
    "premium": true,
    "effect": "font-lg"
  },
  {
    "id": "premiumProfile02",
    "title": "تكبير صورة الملف الشخصي",
    "desc": "ميزة مدفوعة من BLACK PLUS: تكبير صورة الملف الشخصي. تحفظ كتفضيل محلي وتُطبّق على واجهة الملف الشخصي دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "profile",
    "premium": true,
    "effect": "font-bold"
  },
  {
    "id": "premiumProfile03",
    "title": "تنسيق الاسم بخط أوضح",
    "desc": "ميزة مدفوعة من BLACK PLUS: تنسيق الاسم بخط أوضح. تحفظ كتفضيل محلي وتُطبّق على واجهة الملف الشخصي دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "profile",
    "premium": true,
    "effect": "wide"
  },
  {
    "id": "premiumProfile04",
    "title": "عرض النبذة بشكل موسع",
    "desc": "ميزة مدفوعة من BLACK PLUS: عرض النبذة بشكل موسع. تحفظ كتفضيل محلي وتُطبّق على واجهة الملف الشخصي دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "profile",
    "premium": true,
    "effect": "round"
  },
  {
    "id": "premiumProfile05",
    "title": "إبراز رمز المستخدم",
    "desc": "ميزة مدفوعة من BLACK PLUS: إبراز رمز المستخدم. تحفظ كتفضيل محلي وتُطبّق على واجهة الملف الشخصي دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "profile",
    "premium": true,
    "effect": "soft-shadow"
  },
  {
    "id": "premiumProfile06",
    "title": "إخفاء بيانات الملف غير الضرورية",
    "desc": "ميزة مدفوعة من BLACK PLUS: إخفاء بيانات الملف غير الضرورية. تحفظ كتفضيل محلي وتُطبّق على واجهة الملف الشخصي دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "profile",
    "premium": true,
    "effect": "roomy"
  },
  {
    "id": "premiumProfile07",
    "title": "إظهار شارة الحساب",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار شارة الحساب. تحفظ كتفضيل محلي وتُطبّق على واجهة الملف الشخصي دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "profile",
    "premium": true,
    "effect": "compact"
  },
  {
    "id": "premiumProfile08",
    "title": "تخصيص إطار الصورة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تخصيص إطار الصورة. تحفظ كتفضيل محلي وتُطبّق على واجهة الملف الشخصي دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "profile",
    "premium": true,
    "effect": "contrast"
  },
  {
    "id": "premiumProfile09",
    "title": "تحسين عرض الحالة الشخصية",
    "desc": "ميزة مدفوعة من BLACK PLUS: تحسين عرض الحالة الشخصية. تحفظ كتفضيل محلي وتُطبّق على واجهة الملف الشخصي دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "profile",
    "premium": true,
    "effect": "soft"
  },
  {
    "id": "premiumProfile10",
    "title": "توسيع مساحة النبذة",
    "desc": "ميزة مدفوعة من BLACK PLUS: توسيع مساحة النبذة. تحفظ كتفضيل محلي وتُطبّق على واجهة الملف الشخصي دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "profile",
    "premium": true,
    "effect": "no-motion"
  },
  {
    "id": "premiumProfile11",
    "title": "تنسيق حقول الملف الشخصي",
    "desc": "ميزة مدفوعة من BLACK PLUS: تنسيق حقول الملف الشخصي. تحفظ كتفضيل محلي وتُطبّق على واجهة الملف الشخصي دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "profile",
    "premium": true,
    "effect": "border"
  },
  {
    "id": "premiumProfile12",
    "title": "إظهار عداد اكتمال الملف",
    "desc": "ميزة مدفوعة من BLACK PLUS: إظهار عداد اكتمال الملف. تحفظ كتفضيل محلي وتُطبّق على واجهة الملف الشخصي دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "profile",
    "premium": true,
    "effect": "padding"
  },
  {
    "id": "premiumProfile13",
    "title": "تباعد مريح لحقول الملف",
    "desc": "ميزة مدفوعة من BLACK PLUS: تباعد مريح لحقول الملف. تحفظ كتفضيل محلي وتُطبّق على واجهة الملف الشخصي دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "profile",
    "premium": true,
    "effect": "muted"
  },
  {
    "id": "premiumProfile14",
    "title": "وضع عرض الملف المضغوط",
    "desc": "ميزة مدفوعة من BLACK PLUS: وضع عرض الملف المضغوط. تحفظ كتفضيل محلي وتُطبّق على واجهة الملف الشخصي دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "profile",
    "premium": true,
    "effect": "focus"
  },
  {
    "id": "premiumProfile15",
    "title": "إبراز معلومات التواصل",
    "desc": "ميزة مدفوعة من BLACK PLUS: إبراز معلومات التواصل. تحفظ كتفضيل محلي وتُطبّق على واجهة الملف الشخصي دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "profile",
    "premium": true,
    "effect": "glass"
  },
  {
    "id": "premiumProfile16",
    "title": "تمييز بيانات الحساب المحلية",
    "desc": "ميزة مدفوعة من BLACK PLUS: تمييز بيانات الحساب المحلية. تحفظ كتفضيل محلي وتُطبّق على واجهة الملف الشخصي دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "profile",
    "premium": true,
    "effect": "lift"
  },
  {
    "id": "premiumProfile17",
    "title": "حفظ تخطيط الملف الشخصي",
    "desc": "ميزة مدفوعة من BLACK PLUS: حفظ تخطيط الملف الشخصي. تحفظ كتفضيل محلي وتُطبّق على واجهة الملف الشخصي دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "profile",
    "premium": true,
    "effect": "letter"
  },
  {
    "id": "premiumProfile18",
    "title": "تصدير بطاقة ملف منسقة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تصدير بطاقة ملف منسقة. تحفظ كتفضيل محلي وتُطبّق على واجهة الملف الشخصي دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "profile",
    "premium": true,
    "effect": "dense"
  },
  {
    "id": "premiumProfile19",
    "title": "عرض معاينة البطاقة",
    "desc": "ميزة مدفوعة من BLACK PLUS: عرض معاينة البطاقة. تحفظ كتفضيل محلي وتُطبّق على واجهة الملف الشخصي دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "profile",
    "premium": true,
    "effect": "large-hit"
  },
  {
    "id": "premiumProfile20",
    "title": "حفظ تفضيلات الملف",
    "desc": "ميزة مدفوعة من BLACK PLUS: حفظ تفضيلات الملف. تحفظ كتفضيل محلي وتُطبّق على واجهة الملف الشخصي دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "profile",
    "premium": true,
    "effect": "underline"
  },
  {
    "id": "premiumAccessibility01",
    "title": "خط أكبر على مستوى التطبيق",
    "desc": "ميزة مدفوعة من BLACK PLUS: خط أكبر على مستوى التطبيق. تحفظ كتفضيل محلي وتُطبّق على واجهة سهولة الاستخدام دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "accessibility",
    "premium": true,
    "effect": "font-lg"
  },
  {
    "id": "premiumAccessibility02",
    "title": "خط أثقل لسهولة القراءة",
    "desc": "ميزة مدفوعة من BLACK PLUS: خط أثقل لسهولة القراءة. تحفظ كتفضيل محلي وتُطبّق على واجهة سهولة الاستخدام دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "accessibility",
    "premium": true,
    "effect": "font-bold"
  },
  {
    "id": "premiumAccessibility03",
    "title": "تباين مرتفع للتطبيق",
    "desc": "ميزة مدفوعة من BLACK PLUS: تباين مرتفع للتطبيق. تحفظ كتفضيل محلي وتُطبّق على واجهة سهولة الاستخدام دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "accessibility",
    "premium": true,
    "effect": "wide"
  },
  {
    "id": "premiumAccessibility04",
    "title": "تقليل الحركة والانتقالات",
    "desc": "ميزة مدفوعة من BLACK PLUS: تقليل الحركة والانتقالات. تحفظ كتفضيل محلي وتُطبّق على واجهة سهولة الاستخدام دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "accessibility",
    "premium": true,
    "effect": "round"
  },
  {
    "id": "premiumAccessibility05",
    "title": "أهداف لمس أكبر",
    "desc": "ميزة مدفوعة من BLACK PLUS: أهداف لمس أكبر. تحفظ كتفضيل محلي وتُطبّق على واجهة سهولة الاستخدام دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "accessibility",
    "premium": true,
    "effect": "soft-shadow"
  },
  {
    "id": "premiumAccessibility06",
    "title": "مسافات أوسع بين الأزرار",
    "desc": "ميزة مدفوعة من BLACK PLUS: مسافات أوسع بين الأزرار. تحفظ كتفضيل محلي وتُطبّق على واجهة سهولة الاستخدام دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "accessibility",
    "premium": true,
    "effect": "roomy"
  },
  {
    "id": "premiumAccessibility07",
    "title": "تركيز واضح لعناصر التحكم",
    "desc": "ميزة مدفوعة من BLACK PLUS: تركيز واضح لعناصر التحكم. تحفظ كتفضيل محلي وتُطبّق على واجهة سهولة الاستخدام دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "accessibility",
    "premium": true,
    "effect": "compact"
  },
  {
    "id": "premiumAccessibility08",
    "title": "تسطير الروابط",
    "desc": "ميزة مدفوعة من BLACK PLUS: تسطير الروابط. تحفظ كتفضيل محلي وتُطبّق على واجهة سهولة الاستخدام دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "accessibility",
    "premium": true,
    "effect": "contrast"
  },
  {
    "id": "premiumAccessibility09",
    "title": "تقليل الوهج البصري",
    "desc": "ميزة مدفوعة من BLACK PLUS: تقليل الوهج البصري. تحفظ كتفضيل محلي وتُطبّق على واجهة سهولة الاستخدام دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "accessibility",
    "premium": true,
    "effect": "soft"
  },
  {
    "id": "premiumAccessibility10",
    "title": "وضع قراءة مبسط",
    "desc": "ميزة مدفوعة من BLACK PLUS: وضع قراءة مبسط. تحفظ كتفضيل محلي وتُطبّق على واجهة سهولة الاستخدام دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "accessibility",
    "premium": true,
    "effect": "no-motion"
  },
  {
    "id": "premiumAccessibility11",
    "title": "تكبير عناوين الأقسام",
    "desc": "ميزة مدفوعة من BLACK PLUS: تكبير عناوين الأقسام. تحفظ كتفضيل محلي وتُطبّق على واجهة سهولة الاستخدام دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "accessibility",
    "premium": true,
    "effect": "border"
  },
  {
    "id": "premiumAccessibility12",
    "title": "تحسين وضوح حدود الحقول",
    "desc": "ميزة مدفوعة من BLACK PLUS: تحسين وضوح حدود الحقول. تحفظ كتفضيل محلي وتُطبّق على واجهة سهولة الاستخدام دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "accessibility",
    "premium": true,
    "effect": "padding"
  },
  {
    "id": "premiumAccessibility13",
    "title": "تقليل المؤثرات البصرية",
    "desc": "ميزة مدفوعة من BLACK PLUS: تقليل المؤثرات البصرية. تحفظ كتفضيل محلي وتُطبّق على واجهة سهولة الاستخدام دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "accessibility",
    "premium": true,
    "effect": "muted"
  },
  {
    "id": "premiumAccessibility14",
    "title": "تثبيت حجم الخط",
    "desc": "ميزة مدفوعة من BLACK PLUS: تثبيت حجم الخط. تحفظ كتفضيل محلي وتُطبّق على واجهة سهولة الاستخدام دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "accessibility",
    "premium": true,
    "effect": "focus"
  },
  {
    "id": "premiumAccessibility15",
    "title": "تباعد أسطر مريح",
    "desc": "ميزة مدفوعة من BLACK PLUS: تباعد أسطر مريح. تحفظ كتفضيل محلي وتُطبّق على واجهة سهولة الاستخدام دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "accessibility",
    "premium": true,
    "effect": "glass"
  },
  {
    "id": "premiumAccessibility16",
    "title": "إبراز العنصر المحدد",
    "desc": "ميزة مدفوعة من BLACK PLUS: إبراز العنصر المحدد. تحفظ كتفضيل محلي وتُطبّق على واجهة سهولة الاستخدام دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "accessibility",
    "premium": true,
    "effect": "lift"
  },
  {
    "id": "premiumAccessibility17",
    "title": "تلميحات أزرار موسعة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تلميحات أزرار موسعة. تحفظ كتفضيل محلي وتُطبّق على واجهة سهولة الاستخدام دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "accessibility",
    "premium": true,
    "effect": "letter"
  },
  {
    "id": "premiumAccessibility18",
    "title": "ألوان محايدة للواجهة",
    "desc": "ميزة مدفوعة من BLACK PLUS: ألوان محايدة للواجهة. تحفظ كتفضيل محلي وتُطبّق على واجهة سهولة الاستخدام دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "accessibility",
    "premium": true,
    "effect": "dense"
  },
  {
    "id": "premiumAccessibility19",
    "title": "توافق أفضل مع لوحة المفاتيح",
    "desc": "ميزة مدفوعة من BLACK PLUS: توافق أفضل مع لوحة المفاتيح. تحفظ كتفضيل محلي وتُطبّق على واجهة سهولة الاستخدام دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "accessibility",
    "premium": true,
    "effect": "large-hit"
  },
  {
    "id": "premiumAccessibility20",
    "title": "حفظ إعدادات الوصول",
    "desc": "ميزة مدفوعة من BLACK PLUS: حفظ إعدادات الوصول. تحفظ كتفضيل محلي وتُطبّق على واجهة سهولة الاستخدام دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "accessibility",
    "premium": true,
    "effect": "underline"
  },
  {
    "id": "premiumData01",
    "title": "نسخة احتياطية متقدمة للإعدادات",
    "desc": "ميزة مدفوعة من BLACK PLUS: نسخة احتياطية متقدمة للإعدادات. تحفظ كتفضيل محلي وتُطبّق على واجهة البيانات والإنتاجية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "data",
    "premium": true,
    "effect": "font-lg"
  },
  {
    "id": "premiumData02",
    "title": "تصدير تفضيلات العرض",
    "desc": "ميزة مدفوعة من BLACK PLUS: تصدير تفضيلات العرض. تحفظ كتفضيل محلي وتُطبّق على واجهة البيانات والإنتاجية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "data",
    "premium": true,
    "effect": "font-bold"
  },
  {
    "id": "premiumData03",
    "title": "تصدير قوائم المفضلة",
    "desc": "ميزة مدفوعة من BLACK PLUS: تصدير قوائم المفضلة. تحفظ كتفضيل محلي وتُطبّق على واجهة البيانات والإنتاجية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "data",
    "premium": true,
    "effect": "wide"
  },
  {
    "id": "premiumData04",
    "title": "تصدير قائمة المحادثات المحلية",
    "desc": "ميزة مدفوعة من BLACK PLUS: تصدير قائمة المحادثات المحلية. تحفظ كتفضيل محلي وتُطبّق على واجهة البيانات والإنتاجية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "data",
    "premium": true,
    "effect": "round"
  },
  {
    "id": "premiumData05",
    "title": "تصدير قائمة الجروبات المحلية",
    "desc": "ميزة مدفوعة من BLACK PLUS: تصدير قائمة الجروبات المحلية. تحفظ كتفضيل محلي وتُطبّق على واجهة البيانات والإنتاجية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "data",
    "premium": true,
    "effect": "soft-shadow"
  },
  {
    "id": "premiumData06",
    "title": "تقرير حجم الملفات المحلية",
    "desc": "ميزة مدفوعة من BLACK PLUS: تقرير حجم الملفات المحلية. تحفظ كتفضيل محلي وتُطبّق على واجهة البيانات والإنتاجية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "data",
    "premium": true,
    "effect": "roomy"
  },
  {
    "id": "premiumData07",
    "title": "تقرير استخدام التخزين",
    "desc": "ميزة مدفوعة من BLACK PLUS: تقرير استخدام التخزين. تحفظ كتفضيل محلي وتُطبّق على واجهة البيانات والإنتاجية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "data",
    "premium": true,
    "effect": "compact"
  },
  {
    "id": "premiumData08",
    "title": "تنظيف ملفات مؤقتة آمن",
    "desc": "ميزة مدفوعة من BLACK PLUS: تنظيف ملفات مؤقتة آمن. تحفظ كتفضيل محلي وتُطبّق على واجهة البيانات والإنتاجية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "data",
    "premium": true,
    "effect": "contrast"
  },
  {
    "id": "premiumData09",
    "title": "مراجعة إعدادات الخصوصية",
    "desc": "ميزة مدفوعة من BLACK PLUS: مراجعة إعدادات الخصوصية. تحفظ كتفضيل محلي وتُطبّق على واجهة البيانات والإنتاجية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "data",
    "premium": true,
    "effect": "soft"
  },
  {
    "id": "premiumData10",
    "title": "مراجعة إعدادات الإشعارات",
    "desc": "ميزة مدفوعة من BLACK PLUS: مراجعة إعدادات الإشعارات. تحفظ كتفضيل محلي وتُطبّق على واجهة البيانات والإنتاجية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "data",
    "premium": true,
    "effect": "no-motion"
  },
  {
    "id": "premiumData11",
    "title": "سجل تغييرات التفضيلات",
    "desc": "ميزة مدفوعة من BLACK PLUS: سجل تغييرات التفضيلات. تحفظ كتفضيل محلي وتُطبّق على واجهة البيانات والإنتاجية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "data",
    "premium": true,
    "effect": "border"
  },
  {
    "id": "premiumData12",
    "title": "استعادة تخطيط الواجهة",
    "desc": "ميزة مدفوعة من BLACK PLUS: استعادة تخطيط الواجهة. تحفظ كتفضيل محلي وتُطبّق على واجهة البيانات والإنتاجية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "data",
    "premium": true,
    "effect": "padding"
  },
  {
    "id": "premiumData13",
    "title": "نسخ إعدادات الجهاز",
    "desc": "ميزة مدفوعة من BLACK PLUS: نسخ إعدادات الجهاز. تحفظ كتفضيل محلي وتُطبّق على واجهة البيانات والإنتاجية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "data",
    "premium": true,
    "effect": "muted"
  },
  {
    "id": "premiumData14",
    "title": "استيراد إعدادات الجهاز",
    "desc": "ميزة مدفوعة من BLACK PLUS: استيراد إعدادات الجهاز. تحفظ كتفضيل محلي وتُطبّق على واجهة البيانات والإنتاجية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "data",
    "premium": true,
    "effect": "focus"
  },
  {
    "id": "premiumData15",
    "title": "مقارنة نسختين من الإعدادات",
    "desc": "ميزة مدفوعة من BLACK PLUS: مقارنة نسختين من الإعدادات. تحفظ كتفضيل محلي وتُطبّق على واجهة البيانات والإنتاجية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "data",
    "premium": true,
    "effect": "glass"
  },
  {
    "id": "premiumData16",
    "title": "تصدير تقرير تشخيص موسع",
    "desc": "ميزة مدفوعة من BLACK PLUS: تصدير تقرير تشخيص موسع. تحفظ كتفضيل محلي وتُطبّق على واجهة البيانات والإنتاجية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "data",
    "premium": true,
    "effect": "lift"
  },
  {
    "id": "premiumData17",
    "title": "تقرير حالة المتصفح",
    "desc": "ميزة مدفوعة من BLACK PLUS: تقرير حالة المتصفح. تحفظ كتفضيل محلي وتُطبّق على واجهة البيانات والإنتاجية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "data",
    "premium": true,
    "effect": "letter"
  },
  {
    "id": "premiumData18",
    "title": "تقرير صلاحيات الجهاز",
    "desc": "ميزة مدفوعة من BLACK PLUS: تقرير صلاحيات الجهاز. تحفظ كتفضيل محلي وتُطبّق على واجهة البيانات والإنتاجية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "data",
    "premium": true,
    "effect": "dense"
  },
  {
    "id": "premiumData19",
    "title": "قائمة اختصارات التطبيق",
    "desc": "ميزة مدفوعة من BLACK PLUS: قائمة اختصارات التطبيق. تحفظ كتفضيل محلي وتُطبّق على واجهة البيانات والإنتاجية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "data",
    "premium": true,
    "effect": "large-hit"
  },
  {
    "id": "premiumData20",
    "title": "مركز إدارة التفضيلات",
    "desc": "ميزة مدفوعة من BLACK PLUS: مركز إدارة التفضيلات. تحفظ كتفضيل محلي وتُطبّق على واجهة البيانات والإنتاجية دون تعديل بيانات الرسائل أو صلاحيات Firebase.",
    "cat": "data",
    "premium": true,
    "effect": "underline"
  }
];
/* BLACK PLUS 700 — added without changing Firebase authentication or message flows. */

/* BLACK PLUS paid extension — 200 additional Premium controls. The former 500 cosmetic free levels have been replaced by 500 independent BLACK HUB tools. */
const BLACK_PLUS_700_PREMIUM_FEATURES = [{"id":"premium700Messages011","title":"إطار فقاعات متقدم PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار فقاعات متقدم PRO، المستوى 1. تأثير متقدم على واجهة الرسائل محليًا، ويحتاج فتح صلاحية Premium.","cat":"messages","premium":true},{"id":"premium700Messages012","title":"إطار فقاعات متقدم PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار فقاعات متقدم PRO، المستوى 2. تأثير متقدم على واجهة الرسائل محليًا، ويحتاج فتح صلاحية Premium.","cat":"messages","premium":true},{"id":"premium700Messages013","title":"إطار فقاعات متقدم PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار فقاعات متقدم PRO، المستوى 3. تأثير متقدم على واجهة الرسائل محليًا، ويحتاج فتح صلاحية Premium.","cat":"messages","premium":true},{"id":"premium700Messages014","title":"إطار فقاعات متقدم PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار فقاعات متقدم PRO، المستوى 4. تأثير متقدم على واجهة الرسائل محليًا، ويحتاج فتح صلاحية Premium.","cat":"messages","premium":true},{"id":"premium700Messages015","title":"إطار فقاعات متقدم PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار فقاعات متقدم PRO، المستوى 5. تأثير متقدم على واجهة الرسائل محليًا، ويحتاج فتح صلاحية Premium.","cat":"messages","premium":true},{"id":"premium700Messages021","title":"تمييز رسائلك PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تمييز رسائلك PRO، المستوى 1. تأثير متقدم على واجهة الرسائل محليًا، ويحتاج فتح صلاحية Premium.","cat":"messages","premium":true},{"id":"premium700Messages022","title":"تمييز رسائلك PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تمييز رسائلك PRO، المستوى 2. تأثير متقدم على واجهة الرسائل محليًا، ويحتاج فتح صلاحية Premium.","cat":"messages","premium":true},{"id":"premium700Messages023","title":"تمييز رسائلك PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تمييز رسائلك PRO، المستوى 3. تأثير متقدم على واجهة الرسائل محليًا، ويحتاج فتح صلاحية Premium.","cat":"messages","premium":true},{"id":"premium700Messages024","title":"تمييز رسائلك PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تمييز رسائلك PRO، المستوى 4. تأثير متقدم على واجهة الرسائل محليًا، ويحتاج فتح صلاحية Premium.","cat":"messages","premium":true},{"id":"premium700Messages025","title":"تمييز رسائلك PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تمييز رسائلك PRO، المستوى 5. تأثير متقدم على واجهة الرسائل محليًا، ويحتاج فتح صلاحية Premium.","cat":"messages","premium":true},{"id":"premium700Messages031","title":"تأثير نص الرسائل PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير نص الرسائل PRO، المستوى 1. تأثير متقدم على واجهة الرسائل محليًا، ويحتاج فتح صلاحية Premium.","cat":"messages","premium":true},{"id":"premium700Messages032","title":"تأثير نص الرسائل PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير نص الرسائل PRO، المستوى 2. تأثير متقدم على واجهة الرسائل محليًا، ويحتاج فتح صلاحية Premium.","cat":"messages","premium":true},{"id":"premium700Messages033","title":"تأثير نص الرسائل PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير نص الرسائل PRO، المستوى 3. تأثير متقدم على واجهة الرسائل محليًا، ويحتاج فتح صلاحية Premium.","cat":"messages","premium":true},{"id":"premium700Messages034","title":"تأثير نص الرسائل PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير نص الرسائل PRO، المستوى 4. تأثير متقدم على واجهة الرسائل محليًا، ويحتاج فتح صلاحية Premium.","cat":"messages","premium":true},{"id":"premium700Messages035","title":"تأثير نص الرسائل PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير نص الرسائل PRO، المستوى 5. تأثير متقدم على واجهة الرسائل محليًا، ويحتاج فتح صلاحية Premium.","cat":"messages","premium":true},{"id":"premium700Messages041","title":"حدود الوسائط المتقدمة PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: حدود الوسائط المتقدمة PRO، المستوى 1. تأثير متقدم على واجهة الرسائل محليًا، ويحتاج فتح صلاحية Premium.","cat":"messages","premium":true},{"id":"premium700Messages042","title":"حدود الوسائط المتقدمة PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: حدود الوسائط المتقدمة PRO، المستوى 2. تأثير متقدم على واجهة الرسائل محليًا، ويحتاج فتح صلاحية Premium.","cat":"messages","premium":true},{"id":"premium700Messages043","title":"حدود الوسائط المتقدمة PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: حدود الوسائط المتقدمة PRO، المستوى 3. تأثير متقدم على واجهة الرسائل محليًا، ويحتاج فتح صلاحية Premium.","cat":"messages","premium":true},{"id":"premium700Messages044","title":"حدود الوسائط المتقدمة PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: حدود الوسائط المتقدمة PRO، المستوى 4. تأثير متقدم على واجهة الرسائل محليًا، ويحتاج فتح صلاحية Premium.","cat":"messages","premium":true},{"id":"premium700Messages045","title":"حدود الوسائط المتقدمة PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: حدود الوسائط المتقدمة PRO، المستوى 5. تأثير متقدم على واجهة الرسائل محليًا، ويحتاج فتح صلاحية Premium.","cat":"messages","premium":true},{"id":"premium700Chats011","title":"ظل صفوف المحادثة PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: ظل صفوف المحادثة PRO، المستوى 1. تأثير متقدم على واجهة المحادثات محليًا، ويحتاج فتح صلاحية Premium.","cat":"chats","premium":true},{"id":"premium700Chats012","title":"ظل صفوف المحادثة PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: ظل صفوف المحادثة PRO، المستوى 2. تأثير متقدم على واجهة المحادثات محليًا، ويحتاج فتح صلاحية Premium.","cat":"chats","premium":true},{"id":"premium700Chats013","title":"ظل صفوف المحادثة PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: ظل صفوف المحادثة PRO، المستوى 3. تأثير متقدم على واجهة المحادثات محليًا، ويحتاج فتح صلاحية Premium.","cat":"chats","premium":true},{"id":"premium700Chats014","title":"ظل صفوف المحادثة PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: ظل صفوف المحادثة PRO، المستوى 4. تأثير متقدم على واجهة المحادثات محليًا، ويحتاج فتح صلاحية Premium.","cat":"chats","premium":true},{"id":"premium700Chats015","title":"ظل صفوف المحادثة PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: ظل صفوف المحادثة PRO، المستوى 5. تأثير متقدم على واجهة المحادثات محليًا، ويحتاج فتح صلاحية Premium.","cat":"chats","premium":true},{"id":"premium700Chats021","title":"توهج صور المحادثة PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج صور المحادثة PRO، المستوى 1. تأثير متقدم على واجهة المحادثات محليًا، ويحتاج فتح صلاحية Premium.","cat":"chats","premium":true},{"id":"premium700Chats022","title":"توهج صور المحادثة PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج صور المحادثة PRO، المستوى 2. تأثير متقدم على واجهة المحادثات محليًا، ويحتاج فتح صلاحية Premium.","cat":"chats","premium":true},{"id":"premium700Chats023","title":"توهج صور المحادثة PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج صور المحادثة PRO، المستوى 3. تأثير متقدم على واجهة المحادثات محليًا، ويحتاج فتح صلاحية Premium.","cat":"chats","premium":true},{"id":"premium700Chats024","title":"توهج صور المحادثة PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج صور المحادثة PRO، المستوى 4. تأثير متقدم على واجهة المحادثات محليًا، ويحتاج فتح صلاحية Premium.","cat":"chats","premium":true},{"id":"premium700Chats025","title":"توهج صور المحادثة PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج صور المحادثة PRO، المستوى 5. تأثير متقدم على واجهة المحادثات محليًا، ويحتاج فتح صلاحية Premium.","cat":"chats","premium":true},{"id":"premium700Chats031","title":"تحريك صف المحادثة PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تحريك صف المحادثة PRO، المستوى 1. تأثير متقدم على واجهة المحادثات محليًا، ويحتاج فتح صلاحية Premium.","cat":"chats","premium":true},{"id":"premium700Chats032","title":"تحريك صف المحادثة PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تحريك صف المحادثة PRO، المستوى 2. تأثير متقدم على واجهة المحادثات محليًا، ويحتاج فتح صلاحية Premium.","cat":"chats","premium":true},{"id":"premium700Chats033","title":"تحريك صف المحادثة PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تحريك صف المحادثة PRO، المستوى 3. تأثير متقدم على واجهة المحادثات محليًا، ويحتاج فتح صلاحية Premium.","cat":"chats","premium":true},{"id":"premium700Chats034","title":"تحريك صف المحادثة PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تحريك صف المحادثة PRO، المستوى 4. تأثير متقدم على واجهة المحادثات محليًا، ويحتاج فتح صلاحية Premium.","cat":"chats","premium":true},{"id":"premium700Chats035","title":"تحريك صف المحادثة PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تحريك صف المحادثة PRO، المستوى 5. تأثير متقدم على واجهة المحادثات محليًا، ويحتاج فتح صلاحية Premium.","cat":"chats","premium":true},{"id":"premium700Chats041","title":"إطار بطاقة المحادثة PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار بطاقة المحادثة PRO، المستوى 1. تأثير متقدم على واجهة المحادثات محليًا، ويحتاج فتح صلاحية Premium.","cat":"chats","premium":true},{"id":"premium700Chats042","title":"إطار بطاقة المحادثة PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار بطاقة المحادثة PRO، المستوى 2. تأثير متقدم على واجهة المحادثات محليًا، ويحتاج فتح صلاحية Premium.","cat":"chats","premium":true},{"id":"premium700Chats043","title":"إطار بطاقة المحادثة PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار بطاقة المحادثة PRO، المستوى 3. تأثير متقدم على واجهة المحادثات محليًا، ويحتاج فتح صلاحية Premium.","cat":"chats","premium":true},{"id":"premium700Chats044","title":"إطار بطاقة المحادثة PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار بطاقة المحادثة PRO، المستوى 4. تأثير متقدم على واجهة المحادثات محليًا، ويحتاج فتح صلاحية Premium.","cat":"chats","premium":true},{"id":"premium700Chats045","title":"إطار بطاقة المحادثة PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار بطاقة المحادثة PRO، المستوى 5. تأثير متقدم على واجهة المحادثات محليًا، ويحتاج فتح صلاحية Premium.","cat":"chats","premium":true},{"id":"premium700Privacy011","title":"حماية معاينة الدردشة PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: حماية معاينة الدردشة PRO، المستوى 1. تأثير متقدم على واجهة الخصوصية محليًا، ويحتاج فتح صلاحية Premium.","cat":"privacy","premium":true},{"id":"premium700Privacy012","title":"حماية معاينة الدردشة PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: حماية معاينة الدردشة PRO، المستوى 2. تأثير متقدم على واجهة الخصوصية محليًا، ويحتاج فتح صلاحية Premium.","cat":"privacy","premium":true},{"id":"premium700Privacy013","title":"حماية معاينة الدردشة PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: حماية معاينة الدردشة PRO، المستوى 3. تأثير متقدم على واجهة الخصوصية محليًا، ويحتاج فتح صلاحية Premium.","cat":"privacy","premium":true},{"id":"premium700Privacy014","title":"حماية معاينة الدردشة PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: حماية معاينة الدردشة PRO، المستوى 4. تأثير متقدم على واجهة الخصوصية محليًا، ويحتاج فتح صلاحية Premium.","cat":"privacy","premium":true},{"id":"premium700Privacy015","title":"حماية معاينة الدردشة PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: حماية معاينة الدردشة PRO، المستوى 5. تأثير متقدم على واجهة الخصوصية محليًا، ويحتاج فتح صلاحية Premium.","cat":"privacy","premium":true},{"id":"premium700Privacy021","title":"حجب معاينة الوسائط PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: حجب معاينة الوسائط PRO، المستوى 1. تأثير متقدم على واجهة الخصوصية محليًا، ويحتاج فتح صلاحية Premium.","cat":"privacy","premium":true},{"id":"premium700Privacy022","title":"حجب معاينة الوسائط PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: حجب معاينة الوسائط PRO، المستوى 2. تأثير متقدم على واجهة الخصوصية محليًا، ويحتاج فتح صلاحية Premium.","cat":"privacy","premium":true},{"id":"premium700Privacy023","title":"حجب معاينة الوسائط PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: حجب معاينة الوسائط PRO، المستوى 3. تأثير متقدم على واجهة الخصوصية محليًا، ويحتاج فتح صلاحية Premium.","cat":"privacy","premium":true},{"id":"premium700Privacy024","title":"حجب معاينة الوسائط PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: حجب معاينة الوسائط PRO، المستوى 4. تأثير متقدم على واجهة الخصوصية محليًا، ويحتاج فتح صلاحية Premium.","cat":"privacy","premium":true},{"id":"premium700Privacy025","title":"حجب معاينة الوسائط PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: حجب معاينة الوسائط PRO، المستوى 5. تأثير متقدم على واجهة الخصوصية محليًا، ويحتاج فتح صلاحية Premium.","cat":"privacy","premium":true},{"id":"premium700Privacy031","title":"تمويه عنوان المحادثة PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تمويه عنوان المحادثة PRO، المستوى 1. تأثير متقدم على واجهة الخصوصية محليًا، ويحتاج فتح صلاحية Premium.","cat":"privacy","premium":true},{"id":"premium700Privacy032","title":"تمويه عنوان المحادثة PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تمويه عنوان المحادثة PRO، المستوى 2. تأثير متقدم على واجهة الخصوصية محليًا، ويحتاج فتح صلاحية Premium.","cat":"privacy","premium":true},{"id":"premium700Privacy033","title":"تمويه عنوان المحادثة PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تمويه عنوان المحادثة PRO، المستوى 3. تأثير متقدم على واجهة الخصوصية محليًا، ويحتاج فتح صلاحية Premium.","cat":"privacy","premium":true},{"id":"premium700Privacy034","title":"تمويه عنوان المحادثة PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تمويه عنوان المحادثة PRO، المستوى 4. تأثير متقدم على واجهة الخصوصية محليًا، ويحتاج فتح صلاحية Premium.","cat":"privacy","premium":true},{"id":"premium700Privacy035","title":"تمويه عنوان المحادثة PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تمويه عنوان المحادثة PRO، المستوى 5. تأثير متقدم على واجهة الخصوصية محليًا، ويحتاج فتح صلاحية Premium.","cat":"privacy","premium":true},{"id":"premium700Privacy041","title":"تقليل ظهور الملف الشخصي PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تقليل ظهور الملف الشخصي PRO، المستوى 1. تأثير متقدم على واجهة الخصوصية محليًا، ويحتاج فتح صلاحية Premium.","cat":"privacy","premium":true},{"id":"premium700Privacy042","title":"تقليل ظهور الملف الشخصي PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تقليل ظهور الملف الشخصي PRO، المستوى 2. تأثير متقدم على واجهة الخصوصية محليًا، ويحتاج فتح صلاحية Premium.","cat":"privacy","premium":true},{"id":"premium700Privacy043","title":"تقليل ظهور الملف الشخصي PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تقليل ظهور الملف الشخصي PRO، المستوى 3. تأثير متقدم على واجهة الخصوصية محليًا، ويحتاج فتح صلاحية Premium.","cat":"privacy","premium":true},{"id":"premium700Privacy044","title":"تقليل ظهور الملف الشخصي PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تقليل ظهور الملف الشخصي PRO، المستوى 4. تأثير متقدم على واجهة الخصوصية محليًا، ويحتاج فتح صلاحية Premium.","cat":"privacy","premium":true},{"id":"premium700Privacy045","title":"تقليل ظهور الملف الشخصي PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تقليل ظهور الملف الشخصي PRO، المستوى 5. تأثير متقدم على واجهة الخصوصية محليًا، ويحتاج فتح صلاحية Premium.","cat":"privacy","premium":true},{"id":"premium700Notifications011","title":"توهج التنبيه الذهبي PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج التنبيه الذهبي PRO، المستوى 1. تأثير متقدم على واجهة الإشعارات محليًا، ويحتاج فتح صلاحية Premium.","cat":"notifications","premium":true},{"id":"premium700Notifications012","title":"توهج التنبيه الذهبي PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج التنبيه الذهبي PRO، المستوى 2. تأثير متقدم على واجهة الإشعارات محليًا، ويحتاج فتح صلاحية Premium.","cat":"notifications","premium":true},{"id":"premium700Notifications013","title":"توهج التنبيه الذهبي PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج التنبيه الذهبي PRO، المستوى 3. تأثير متقدم على واجهة الإشعارات محليًا، ويحتاج فتح صلاحية Premium.","cat":"notifications","premium":true},{"id":"premium700Notifications014","title":"توهج التنبيه الذهبي PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج التنبيه الذهبي PRO، المستوى 4. تأثير متقدم على واجهة الإشعارات محليًا، ويحتاج فتح صلاحية Premium.","cat":"notifications","premium":true},{"id":"premium700Notifications015","title":"توهج التنبيه الذهبي PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج التنبيه الذهبي PRO، المستوى 5. تأثير متقدم على واجهة الإشعارات محليًا، ويحتاج فتح صلاحية Premium.","cat":"notifications","premium":true},{"id":"premium700Notifications021","title":"إطار التنبيه المميز PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار التنبيه المميز PRO، المستوى 1. تأثير متقدم على واجهة الإشعارات محليًا، ويحتاج فتح صلاحية Premium.","cat":"notifications","premium":true},{"id":"premium700Notifications022","title":"إطار التنبيه المميز PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار التنبيه المميز PRO، المستوى 2. تأثير متقدم على واجهة الإشعارات محليًا، ويحتاج فتح صلاحية Premium.","cat":"notifications","premium":true},{"id":"premium700Notifications023","title":"إطار التنبيه المميز PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار التنبيه المميز PRO، المستوى 3. تأثير متقدم على واجهة الإشعارات محليًا، ويحتاج فتح صلاحية Premium.","cat":"notifications","premium":true},{"id":"premium700Notifications024","title":"إطار التنبيه المميز PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار التنبيه المميز PRO، المستوى 4. تأثير متقدم على واجهة الإشعارات محليًا، ويحتاج فتح صلاحية Premium.","cat":"notifications","premium":true},{"id":"premium700Notifications025","title":"إطار التنبيه المميز PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار التنبيه المميز PRO، المستوى 5. تأثير متقدم على واجهة الإشعارات محليًا، ويحتاج فتح صلاحية Premium.","cat":"notifications","premium":true},{"id":"premium700Notifications031","title":"خلفية نتيجة محسنة PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: خلفية نتيجة محسنة PRO، المستوى 1. تأثير متقدم على واجهة الإشعارات محليًا، ويحتاج فتح صلاحية Premium.","cat":"notifications","premium":true},{"id":"premium700Notifications032","title":"خلفية نتيجة محسنة PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: خلفية نتيجة محسنة PRO، المستوى 2. تأثير متقدم على واجهة الإشعارات محليًا، ويحتاج فتح صلاحية Premium.","cat":"notifications","premium":true},{"id":"premium700Notifications033","title":"خلفية نتيجة محسنة PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: خلفية نتيجة محسنة PRO، المستوى 3. تأثير متقدم على واجهة الإشعارات محليًا، ويحتاج فتح صلاحية Premium.","cat":"notifications","premium":true},{"id":"premium700Notifications034","title":"خلفية نتيجة محسنة PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: خلفية نتيجة محسنة PRO، المستوى 4. تأثير متقدم على واجهة الإشعارات محليًا، ويحتاج فتح صلاحية Premium.","cat":"notifications","premium":true},{"id":"premium700Notifications035","title":"خلفية نتيجة محسنة PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: خلفية نتيجة محسنة PRO، المستوى 5. تأثير متقدم على واجهة الإشعارات محليًا، ويحتاج فتح صلاحية Premium.","cat":"notifications","premium":true},{"id":"premium700Notifications041","title":"مساحة مركز النتائج PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: مساحة مركز النتائج PRO، المستوى 1. تأثير متقدم على واجهة الإشعارات محليًا، ويحتاج فتح صلاحية Premium.","cat":"notifications","premium":true},{"id":"premium700Notifications042","title":"مساحة مركز النتائج PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: مساحة مركز النتائج PRO، المستوى 2. تأثير متقدم على واجهة الإشعارات محليًا، ويحتاج فتح صلاحية Premium.","cat":"notifications","premium":true},{"id":"premium700Notifications043","title":"مساحة مركز النتائج PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: مساحة مركز النتائج PRO، المستوى 3. تأثير متقدم على واجهة الإشعارات محليًا، ويحتاج فتح صلاحية Premium.","cat":"notifications","premium":true},{"id":"premium700Notifications044","title":"مساحة مركز النتائج PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: مساحة مركز النتائج PRO، المستوى 4. تأثير متقدم على واجهة الإشعارات محليًا، ويحتاج فتح صلاحية Premium.","cat":"notifications","premium":true},{"id":"premium700Notifications045","title":"مساحة مركز النتائج PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: مساحة مركز النتائج PRO، المستوى 5. تأثير متقدم على واجهة الإشعارات محليًا، ويحتاج فتح صلاحية Premium.","cat":"notifications","premium":true},{"id":"premium700Groups011","title":"إطار ذهبي للجروب PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار ذهبي للجروب PRO، المستوى 1. تأثير متقدم على واجهة الجروبات محليًا، ويحتاج فتح صلاحية Premium.","cat":"groups","premium":true},{"id":"premium700Groups012","title":"إطار ذهبي للجروب PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار ذهبي للجروب PRO، المستوى 2. تأثير متقدم على واجهة الجروبات محليًا، ويحتاج فتح صلاحية Premium.","cat":"groups","premium":true},{"id":"premium700Groups013","title":"إطار ذهبي للجروب PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار ذهبي للجروب PRO، المستوى 3. تأثير متقدم على واجهة الجروبات محليًا، ويحتاج فتح صلاحية Premium.","cat":"groups","premium":true},{"id":"premium700Groups014","title":"إطار ذهبي للجروب PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار ذهبي للجروب PRO، المستوى 4. تأثير متقدم على واجهة الجروبات محليًا، ويحتاج فتح صلاحية Premium.","cat":"groups","premium":true},{"id":"premium700Groups015","title":"إطار ذهبي للجروب PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار ذهبي للجروب PRO، المستوى 5. تأثير متقدم على واجهة الجروبات محليًا، ويحتاج فتح صلاحية Premium.","cat":"groups","premium":true},{"id":"premium700Groups021","title":"توهج اسم الجروب PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج اسم الجروب PRO، المستوى 1. تأثير متقدم على واجهة الجروبات محليًا، ويحتاج فتح صلاحية Premium.","cat":"groups","premium":true},{"id":"premium700Groups022","title":"توهج اسم الجروب PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج اسم الجروب PRO، المستوى 2. تأثير متقدم على واجهة الجروبات محليًا، ويحتاج فتح صلاحية Premium.","cat":"groups","premium":true},{"id":"premium700Groups023","title":"توهج اسم الجروب PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج اسم الجروب PRO، المستوى 3. تأثير متقدم على واجهة الجروبات محليًا، ويحتاج فتح صلاحية Premium.","cat":"groups","premium":true},{"id":"premium700Groups024","title":"توهج اسم الجروب PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج اسم الجروب PRO، المستوى 4. تأثير متقدم على واجهة الجروبات محليًا، ويحتاج فتح صلاحية Premium.","cat":"groups","premium":true},{"id":"premium700Groups025","title":"توهج اسم الجروب PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج اسم الجروب PRO، المستوى 5. تأثير متقدم على واجهة الجروبات محليًا، ويحتاج فتح صلاحية Premium.","cat":"groups","premium":true},{"id":"premium700Groups031","title":"توسيع بطاقة الجروب PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توسيع بطاقة الجروب PRO، المستوى 1. تأثير متقدم على واجهة الجروبات محليًا، ويحتاج فتح صلاحية Premium.","cat":"groups","premium":true},{"id":"premium700Groups032","title":"توسيع بطاقة الجروب PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توسيع بطاقة الجروب PRO، المستوى 2. تأثير متقدم على واجهة الجروبات محليًا، ويحتاج فتح صلاحية Premium.","cat":"groups","premium":true},{"id":"premium700Groups033","title":"توسيع بطاقة الجروب PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توسيع بطاقة الجروب PRO، المستوى 3. تأثير متقدم على واجهة الجروبات محليًا، ويحتاج فتح صلاحية Premium.","cat":"groups","premium":true},{"id":"premium700Groups034","title":"توسيع بطاقة الجروب PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توسيع بطاقة الجروب PRO، المستوى 4. تأثير متقدم على واجهة الجروبات محليًا، ويحتاج فتح صلاحية Premium.","cat":"groups","premium":true},{"id":"premium700Groups035","title":"توسيع بطاقة الجروب PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توسيع بطاقة الجروب PRO، المستوى 5. تأثير متقدم على واجهة الجروبات محليًا، ويحتاج فتح صلاحية Premium.","cat":"groups","premium":true},{"id":"premium700Groups041","title":"استدارة أزرار الإدارة PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: استدارة أزرار الإدارة PRO، المستوى 1. تأثير متقدم على واجهة الجروبات محليًا، ويحتاج فتح صلاحية Premium.","cat":"groups","premium":true},{"id":"premium700Groups042","title":"استدارة أزرار الإدارة PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: استدارة أزرار الإدارة PRO، المستوى 2. تأثير متقدم على واجهة الجروبات محليًا، ويحتاج فتح صلاحية Premium.","cat":"groups","premium":true},{"id":"premium700Groups043","title":"استدارة أزرار الإدارة PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: استدارة أزرار الإدارة PRO، المستوى 3. تأثير متقدم على واجهة الجروبات محليًا، ويحتاج فتح صلاحية Premium.","cat":"groups","premium":true},{"id":"premium700Groups044","title":"استدارة أزرار الإدارة PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: استدارة أزرار الإدارة PRO، المستوى 4. تأثير متقدم على واجهة الجروبات محليًا، ويحتاج فتح صلاحية Premium.","cat":"groups","premium":true},{"id":"premium700Groups045","title":"استدارة أزرار الإدارة PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: استدارة أزرار الإدارة PRO، المستوى 5. تأثير متقدم على واجهة الجروبات محليًا، ويحتاج فتح صلاحية Premium.","cat":"groups","premium":true},{"id":"premium700Stories011","title":"إطار الحالة الذهبي PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار الحالة الذهبي PRO، المستوى 1. تأثير متقدم على واجهة الحالات محليًا، ويحتاج فتح صلاحية Premium.","cat":"stories","premium":true},{"id":"premium700Stories012","title":"إطار الحالة الذهبي PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار الحالة الذهبي PRO، المستوى 2. تأثير متقدم على واجهة الحالات محليًا، ويحتاج فتح صلاحية Premium.","cat":"stories","premium":true},{"id":"premium700Stories013","title":"إطار الحالة الذهبي PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار الحالة الذهبي PRO، المستوى 3. تأثير متقدم على واجهة الحالات محليًا، ويحتاج فتح صلاحية Premium.","cat":"stories","premium":true},{"id":"premium700Stories014","title":"إطار الحالة الذهبي PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار الحالة الذهبي PRO، المستوى 4. تأثير متقدم على واجهة الحالات محليًا، ويحتاج فتح صلاحية Premium.","cat":"stories","premium":true},{"id":"premium700Stories015","title":"إطار الحالة الذهبي PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار الحالة الذهبي PRO، المستوى 5. تأثير متقدم على واجهة الحالات محليًا، ويحتاج فتح صلاحية Premium.","cat":"stories","premium":true},{"id":"premium700Stories021","title":"توهج صورة الحالة PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج صورة الحالة PRO، المستوى 1. تأثير متقدم على واجهة الحالات محليًا، ويحتاج فتح صلاحية Premium.","cat":"stories","premium":true},{"id":"premium700Stories022","title":"توهج صورة الحالة PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج صورة الحالة PRO، المستوى 2. تأثير متقدم على واجهة الحالات محليًا، ويحتاج فتح صلاحية Premium.","cat":"stories","premium":true},{"id":"premium700Stories023","title":"توهج صورة الحالة PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج صورة الحالة PRO، المستوى 3. تأثير متقدم على واجهة الحالات محليًا، ويحتاج فتح صلاحية Premium.","cat":"stories","premium":true},{"id":"premium700Stories024","title":"توهج صورة الحالة PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج صورة الحالة PRO، المستوى 4. تأثير متقدم على واجهة الحالات محليًا، ويحتاج فتح صلاحية Premium.","cat":"stories","premium":true},{"id":"premium700Stories025","title":"توهج صورة الحالة PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج صورة الحالة PRO، المستوى 5. تأثير متقدم على واجهة الحالات محليًا، ويحتاج فتح صلاحية Premium.","cat":"stories","premium":true},{"id":"premium700Stories031","title":"تأثير عارض الحالة PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير عارض الحالة PRO، المستوى 1. تأثير متقدم على واجهة الحالات محليًا، ويحتاج فتح صلاحية Premium.","cat":"stories","premium":true},{"id":"premium700Stories032","title":"تأثير عارض الحالة PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير عارض الحالة PRO، المستوى 2. تأثير متقدم على واجهة الحالات محليًا، ويحتاج فتح صلاحية Premium.","cat":"stories","premium":true},{"id":"premium700Stories033","title":"تأثير عارض الحالة PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير عارض الحالة PRO، المستوى 3. تأثير متقدم على واجهة الحالات محليًا، ويحتاج فتح صلاحية Premium.","cat":"stories","premium":true},{"id":"premium700Stories034","title":"تأثير عارض الحالة PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير عارض الحالة PRO، المستوى 4. تأثير متقدم على واجهة الحالات محليًا، ويحتاج فتح صلاحية Premium.","cat":"stories","premium":true},{"id":"premium700Stories035","title":"تأثير عارض الحالة PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير عارض الحالة PRO، المستوى 5. تأثير متقدم على واجهة الحالات محليًا، ويحتاج فتح صلاحية Premium.","cat":"stories","premium":true},{"id":"premium700Stories041","title":"خلفية وصف الحالة PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: خلفية وصف الحالة PRO، المستوى 1. تأثير متقدم على واجهة الحالات محليًا، ويحتاج فتح صلاحية Premium.","cat":"stories","premium":true},{"id":"premium700Stories042","title":"خلفية وصف الحالة PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: خلفية وصف الحالة PRO، المستوى 2. تأثير متقدم على واجهة الحالات محليًا، ويحتاج فتح صلاحية Premium.","cat":"stories","premium":true},{"id":"premium700Stories043","title":"خلفية وصف الحالة PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: خلفية وصف الحالة PRO، المستوى 3. تأثير متقدم على واجهة الحالات محليًا، ويحتاج فتح صلاحية Premium.","cat":"stories","premium":true},{"id":"premium700Stories044","title":"خلفية وصف الحالة PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: خلفية وصف الحالة PRO، المستوى 4. تأثير متقدم على واجهة الحالات محليًا، ويحتاج فتح صلاحية Premium.","cat":"stories","premium":true},{"id":"premium700Stories045","title":"خلفية وصف الحالة PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: خلفية وصف الحالة PRO، المستوى 5. تأثير متقدم على واجهة الحالات محليًا، ويحتاج فتح صلاحية Premium.","cat":"stories","premium":true},{"id":"premium700Calls011","title":"إطار سينمائي للمكالمة PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار سينمائي للمكالمة PRO، المستوى 1. تأثير متقدم على واجهة المكالمات محليًا، ويحتاج فتح صلاحية Premium.","cat":"calls","premium":true},{"id":"premium700Calls012","title":"إطار سينمائي للمكالمة PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار سينمائي للمكالمة PRO، المستوى 2. تأثير متقدم على واجهة المكالمات محليًا، ويحتاج فتح صلاحية Premium.","cat":"calls","premium":true},{"id":"premium700Calls013","title":"إطار سينمائي للمكالمة PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار سينمائي للمكالمة PRO، المستوى 3. تأثير متقدم على واجهة المكالمات محليًا، ويحتاج فتح صلاحية Premium.","cat":"calls","premium":true},{"id":"premium700Calls014","title":"إطار سينمائي للمكالمة PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار سينمائي للمكالمة PRO، المستوى 4. تأثير متقدم على واجهة المكالمات محليًا، ويحتاج فتح صلاحية Premium.","cat":"calls","premium":true},{"id":"premium700Calls015","title":"إطار سينمائي للمكالمة PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار سينمائي للمكالمة PRO، المستوى 5. تأثير متقدم على واجهة المكالمات محليًا، ويحتاج فتح صلاحية Premium.","cat":"calls","premium":true},{"id":"premium700Calls021","title":"تأثير فيديو الاتصال PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير فيديو الاتصال PRO، المستوى 1. تأثير متقدم على واجهة المكالمات محليًا، ويحتاج فتح صلاحية Premium.","cat":"calls","premium":true},{"id":"premium700Calls022","title":"تأثير فيديو الاتصال PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير فيديو الاتصال PRO، المستوى 2. تأثير متقدم على واجهة المكالمات محليًا، ويحتاج فتح صلاحية Premium.","cat":"calls","premium":true},{"id":"premium700Calls023","title":"تأثير فيديو الاتصال PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير فيديو الاتصال PRO، المستوى 3. تأثير متقدم على واجهة المكالمات محليًا، ويحتاج فتح صلاحية Premium.","cat":"calls","premium":true},{"id":"premium700Calls024","title":"تأثير فيديو الاتصال PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير فيديو الاتصال PRO، المستوى 4. تأثير متقدم على واجهة المكالمات محليًا، ويحتاج فتح صلاحية Premium.","cat":"calls","premium":true},{"id":"premium700Calls025","title":"تأثير فيديو الاتصال PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير فيديو الاتصال PRO، المستوى 5. تأثير متقدم على واجهة المكالمات محليًا، ويحتاج فتح صلاحية Premium.","cat":"calls","premium":true},{"id":"premium700Calls031","title":"توهج أزرار الاتصال PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج أزرار الاتصال PRO، المستوى 1. تأثير متقدم على واجهة المكالمات محليًا، ويحتاج فتح صلاحية Premium.","cat":"calls","premium":true},{"id":"premium700Calls032","title":"توهج أزرار الاتصال PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج أزرار الاتصال PRO، المستوى 2. تأثير متقدم على واجهة المكالمات محليًا، ويحتاج فتح صلاحية Premium.","cat":"calls","premium":true},{"id":"premium700Calls033","title":"توهج أزرار الاتصال PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج أزرار الاتصال PRO، المستوى 3. تأثير متقدم على واجهة المكالمات محليًا، ويحتاج فتح صلاحية Premium.","cat":"calls","premium":true},{"id":"premium700Calls034","title":"توهج أزرار الاتصال PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج أزرار الاتصال PRO، المستوى 4. تأثير متقدم على واجهة المكالمات محليًا، ويحتاج فتح صلاحية Premium.","cat":"calls","premium":true},{"id":"premium700Calls035","title":"توهج أزرار الاتصال PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج أزرار الاتصال PRO، المستوى 5. تأثير متقدم على واجهة المكالمات محليًا، ويحتاج فتح صلاحية Premium.","cat":"calls","premium":true},{"id":"premium700Calls041","title":"عمق واجهة المكالمة PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: عمق واجهة المكالمة PRO، المستوى 1. تأثير متقدم على واجهة المكالمات محليًا، ويحتاج فتح صلاحية Premium.","cat":"calls","premium":true},{"id":"premium700Calls042","title":"عمق واجهة المكالمة PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: عمق واجهة المكالمة PRO، المستوى 2. تأثير متقدم على واجهة المكالمات محليًا، ويحتاج فتح صلاحية Premium.","cat":"calls","premium":true},{"id":"premium700Calls043","title":"عمق واجهة المكالمة PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: عمق واجهة المكالمة PRO، المستوى 3. تأثير متقدم على واجهة المكالمات محليًا، ويحتاج فتح صلاحية Premium.","cat":"calls","premium":true},{"id":"premium700Calls044","title":"عمق واجهة المكالمة PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: عمق واجهة المكالمة PRO، المستوى 4. تأثير متقدم على واجهة المكالمات محليًا، ويحتاج فتح صلاحية Premium.","cat":"calls","premium":true},{"id":"premium700Calls045","title":"عمق واجهة المكالمة PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: عمق واجهة المكالمة PRO، المستوى 5. تأثير متقدم على واجهة المكالمات محليًا، ويحتاج فتح صلاحية Premium.","cat":"calls","premium":true},{"id":"premium700Profile011","title":"إطار احترافي للصورة PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار احترافي للصورة PRO، المستوى 1. تأثير متقدم على واجهة الملف الشخصي محليًا، ويحتاج فتح صلاحية Premium.","cat":"profile","premium":true},{"id":"premium700Profile012","title":"إطار احترافي للصورة PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار احترافي للصورة PRO، المستوى 2. تأثير متقدم على واجهة الملف الشخصي محليًا، ويحتاج فتح صلاحية Premium.","cat":"profile","premium":true},{"id":"premium700Profile013","title":"إطار احترافي للصورة PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار احترافي للصورة PRO، المستوى 3. تأثير متقدم على واجهة الملف الشخصي محليًا، ويحتاج فتح صلاحية Premium.","cat":"profile","premium":true},{"id":"premium700Profile014","title":"إطار احترافي للصورة PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار احترافي للصورة PRO، المستوى 4. تأثير متقدم على واجهة الملف الشخصي محليًا، ويحتاج فتح صلاحية Premium.","cat":"profile","premium":true},{"id":"premium700Profile015","title":"إطار احترافي للصورة PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إطار احترافي للصورة PRO، المستوى 5. تأثير متقدم على واجهة الملف الشخصي محليًا، ويحتاج فتح صلاحية Premium.","cat":"profile","premium":true},{"id":"premium700Profile021","title":"توهج صورة الملف PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج صورة الملف PRO، المستوى 1. تأثير متقدم على واجهة الملف الشخصي محليًا، ويحتاج فتح صلاحية Premium.","cat":"profile","premium":true},{"id":"premium700Profile022","title":"توهج صورة الملف PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج صورة الملف PRO، المستوى 2. تأثير متقدم على واجهة الملف الشخصي محليًا، ويحتاج فتح صلاحية Premium.","cat":"profile","premium":true},{"id":"premium700Profile023","title":"توهج صورة الملف PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج صورة الملف PRO، المستوى 3. تأثير متقدم على واجهة الملف الشخصي محليًا، ويحتاج فتح صلاحية Premium.","cat":"profile","premium":true},{"id":"premium700Profile024","title":"توهج صورة الملف PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج صورة الملف PRO، المستوى 4. تأثير متقدم على واجهة الملف الشخصي محليًا، ويحتاج فتح صلاحية Premium.","cat":"profile","premium":true},{"id":"premium700Profile025","title":"توهج صورة الملف PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج صورة الملف PRO، المستوى 5. تأثير متقدم على واجهة الملف الشخصي محليًا، ويحتاج فتح صلاحية Premium.","cat":"profile","premium":true},{"id":"premium700Profile031","title":"توسيع بطاقة الملف PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توسيع بطاقة الملف PRO، المستوى 1. تأثير متقدم على واجهة الملف الشخصي محليًا، ويحتاج فتح صلاحية Premium.","cat":"profile","premium":true},{"id":"premium700Profile032","title":"توسيع بطاقة الملف PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توسيع بطاقة الملف PRO، المستوى 2. تأثير متقدم على واجهة الملف الشخصي محليًا، ويحتاج فتح صلاحية Premium.","cat":"profile","premium":true},{"id":"premium700Profile033","title":"توسيع بطاقة الملف PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توسيع بطاقة الملف PRO، المستوى 3. تأثير متقدم على واجهة الملف الشخصي محليًا، ويحتاج فتح صلاحية Premium.","cat":"profile","premium":true},{"id":"premium700Profile034","title":"توسيع بطاقة الملف PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توسيع بطاقة الملف PRO، المستوى 4. تأثير متقدم على واجهة الملف الشخصي محليًا، ويحتاج فتح صلاحية Premium.","cat":"profile","premium":true},{"id":"premium700Profile035","title":"توسيع بطاقة الملف PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توسيع بطاقة الملف PRO، المستوى 5. تأثير متقدم على واجهة الملف الشخصي محليًا، ويحتاج فتح صلاحية Premium.","cat":"profile","premium":true},{"id":"premium700Profile041","title":"تأثير حقول الملف PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير حقول الملف PRO، المستوى 1. تأثير متقدم على واجهة الملف الشخصي محليًا، ويحتاج فتح صلاحية Premium.","cat":"profile","premium":true},{"id":"premium700Profile042","title":"تأثير حقول الملف PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير حقول الملف PRO، المستوى 2. تأثير متقدم على واجهة الملف الشخصي محليًا، ويحتاج فتح صلاحية Premium.","cat":"profile","premium":true},{"id":"premium700Profile043","title":"تأثير حقول الملف PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير حقول الملف PRO، المستوى 3. تأثير متقدم على واجهة الملف الشخصي محليًا، ويحتاج فتح صلاحية Premium.","cat":"profile","premium":true},{"id":"premium700Profile044","title":"تأثير حقول الملف PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير حقول الملف PRO، المستوى 4. تأثير متقدم على واجهة الملف الشخصي محليًا، ويحتاج فتح صلاحية Premium.","cat":"profile","premium":true},{"id":"premium700Profile045","title":"تأثير حقول الملف PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير حقول الملف PRO، المستوى 5. تأثير متقدم على واجهة الملف الشخصي محليًا، ويحتاج فتح صلاحية Premium.","cat":"profile","premium":true},{"id":"premium700Accessibility011","title":"وضع تباين قوي للروابط PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: وضع تباين قوي للروابط PRO، المستوى 1. تأثير متقدم على واجهة سهولة الاستخدام محليًا، ويحتاج فتح صلاحية Premium.","cat":"accessibility","premium":true},{"id":"premium700Accessibility012","title":"وضع تباين قوي للروابط PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: وضع تباين قوي للروابط PRO، المستوى 2. تأثير متقدم على واجهة سهولة الاستخدام محليًا، ويحتاج فتح صلاحية Premium.","cat":"accessibility","premium":true},{"id":"premium700Accessibility013","title":"وضع تباين قوي للروابط PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: وضع تباين قوي للروابط PRO، المستوى 3. تأثير متقدم على واجهة سهولة الاستخدام محليًا، ويحتاج فتح صلاحية Premium.","cat":"accessibility","premium":true},{"id":"premium700Accessibility014","title":"وضع تباين قوي للروابط PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: وضع تباين قوي للروابط PRO، المستوى 4. تأثير متقدم على واجهة سهولة الاستخدام محليًا، ويحتاج فتح صلاحية Premium.","cat":"accessibility","premium":true},{"id":"premium700Accessibility015","title":"وضع تباين قوي للروابط PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: وضع تباين قوي للروابط PRO، المستوى 5. تأثير متقدم على واجهة سهولة الاستخدام محليًا، ويحتاج فتح صلاحية Premium.","cat":"accessibility","premium":true},{"id":"premium700Accessibility021","title":"إبراز عناصر التركيز PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إبراز عناصر التركيز PRO، المستوى 1. تأثير متقدم على واجهة سهولة الاستخدام محليًا، ويحتاج فتح صلاحية Premium.","cat":"accessibility","premium":true},{"id":"premium700Accessibility022","title":"إبراز عناصر التركيز PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إبراز عناصر التركيز PRO، المستوى 2. تأثير متقدم على واجهة سهولة الاستخدام محليًا، ويحتاج فتح صلاحية Premium.","cat":"accessibility","premium":true},{"id":"premium700Accessibility023","title":"إبراز عناصر التركيز PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إبراز عناصر التركيز PRO، المستوى 3. تأثير متقدم على واجهة سهولة الاستخدام محليًا، ويحتاج فتح صلاحية Premium.","cat":"accessibility","premium":true},{"id":"premium700Accessibility024","title":"إبراز عناصر التركيز PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إبراز عناصر التركيز PRO، المستوى 4. تأثير متقدم على واجهة سهولة الاستخدام محليًا، ويحتاج فتح صلاحية Premium.","cat":"accessibility","premium":true},{"id":"premium700Accessibility025","title":"إبراز عناصر التركيز PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: إبراز عناصر التركيز PRO، المستوى 5. تأثير متقدم على واجهة سهولة الاستخدام محليًا، ويحتاج فتح صلاحية Premium.","cat":"accessibility","premium":true},{"id":"premium700Accessibility031","title":"مساحة ضغط موسعة PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: مساحة ضغط موسعة PRO، المستوى 1. تأثير متقدم على واجهة سهولة الاستخدام محليًا، ويحتاج فتح صلاحية Premium.","cat":"accessibility","premium":true},{"id":"premium700Accessibility032","title":"مساحة ضغط موسعة PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: مساحة ضغط موسعة PRO، المستوى 2. تأثير متقدم على واجهة سهولة الاستخدام محليًا، ويحتاج فتح صلاحية Premium.","cat":"accessibility","premium":true},{"id":"premium700Accessibility033","title":"مساحة ضغط موسعة PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: مساحة ضغط موسعة PRO، المستوى 3. تأثير متقدم على واجهة سهولة الاستخدام محليًا، ويحتاج فتح صلاحية Premium.","cat":"accessibility","premium":true},{"id":"premium700Accessibility034","title":"مساحة ضغط موسعة PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: مساحة ضغط موسعة PRO، المستوى 4. تأثير متقدم على واجهة سهولة الاستخدام محليًا، ويحتاج فتح صلاحية Premium.","cat":"accessibility","premium":true},{"id":"premium700Accessibility035","title":"مساحة ضغط موسعة PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: مساحة ضغط موسعة PRO، المستوى 5. تأثير متقدم على واجهة سهولة الاستخدام محليًا، ويحتاج فتح صلاحية Premium.","cat":"accessibility","premium":true},{"id":"premium700Accessibility041","title":"تركيز واضح للمدخلات PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تركيز واضح للمدخلات PRO، المستوى 1. تأثير متقدم على واجهة سهولة الاستخدام محليًا، ويحتاج فتح صلاحية Premium.","cat":"accessibility","premium":true},{"id":"premium700Accessibility042","title":"تركيز واضح للمدخلات PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تركيز واضح للمدخلات PRO، المستوى 2. تأثير متقدم على واجهة سهولة الاستخدام محليًا، ويحتاج فتح صلاحية Premium.","cat":"accessibility","premium":true},{"id":"premium700Accessibility043","title":"تركيز واضح للمدخلات PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تركيز واضح للمدخلات PRO، المستوى 3. تأثير متقدم على واجهة سهولة الاستخدام محليًا، ويحتاج فتح صلاحية Premium.","cat":"accessibility","premium":true},{"id":"premium700Accessibility044","title":"تركيز واضح للمدخلات PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تركيز واضح للمدخلات PRO، المستوى 4. تأثير متقدم على واجهة سهولة الاستخدام محليًا، ويحتاج فتح صلاحية Premium.","cat":"accessibility","premium":true},{"id":"premium700Accessibility045","title":"تركيز واضح للمدخلات PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تركيز واضح للمدخلات PRO، المستوى 5. تأثير متقدم على واجهة سهولة الاستخدام محليًا، ويحتاج فتح صلاحية Premium.","cat":"accessibility","premium":true},{"id":"premium700Data011","title":"تصميم متقدم لبطاقات المميزات PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تصميم متقدم لبطاقات المميزات PRO، المستوى 1. تأثير متقدم على واجهة البيانات والحساب محليًا، ويحتاج فتح صلاحية Premium.","cat":"data","premium":true},{"id":"premium700Data012","title":"تصميم متقدم لبطاقات المميزات PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تصميم متقدم لبطاقات المميزات PRO، المستوى 2. تأثير متقدم على واجهة البيانات والحساب محليًا، ويحتاج فتح صلاحية Premium.","cat":"data","premium":true},{"id":"premium700Data013","title":"تصميم متقدم لبطاقات المميزات PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تصميم متقدم لبطاقات المميزات PRO، المستوى 3. تأثير متقدم على واجهة البيانات والحساب محليًا، ويحتاج فتح صلاحية Premium.","cat":"data","premium":true},{"id":"premium700Data014","title":"تصميم متقدم لبطاقات المميزات PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تصميم متقدم لبطاقات المميزات PRO، المستوى 4. تأثير متقدم على واجهة البيانات والحساب محليًا، ويحتاج فتح صلاحية Premium.","cat":"data","premium":true},{"id":"premium700Data015","title":"تصميم متقدم لبطاقات المميزات PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تصميم متقدم لبطاقات المميزات PRO، المستوى 5. تأثير متقدم على واجهة البيانات والحساب محليًا، ويحتاج فتح صلاحية Premium.","cat":"data","premium":true},{"id":"premium700Data021","title":"تأثير إطار مركز البيانات PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير إطار مركز البيانات PRO، المستوى 1. تأثير متقدم على واجهة البيانات والحساب محليًا، ويحتاج فتح صلاحية Premium.","cat":"data","premium":true},{"id":"premium700Data022","title":"تأثير إطار مركز البيانات PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير إطار مركز البيانات PRO، المستوى 2. تأثير متقدم على واجهة البيانات والحساب محليًا، ويحتاج فتح صلاحية Premium.","cat":"data","premium":true},{"id":"premium700Data023","title":"تأثير إطار مركز البيانات PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير إطار مركز البيانات PRO، المستوى 3. تأثير متقدم على واجهة البيانات والحساب محليًا، ويحتاج فتح صلاحية Premium.","cat":"data","premium":true},{"id":"premium700Data024","title":"تأثير إطار مركز البيانات PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير إطار مركز البيانات PRO، المستوى 4. تأثير متقدم على واجهة البيانات والحساب محليًا، ويحتاج فتح صلاحية Premium.","cat":"data","premium":true},{"id":"premium700Data025","title":"تأثير إطار مركز البيانات PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تأثير إطار مركز البيانات PRO، المستوى 5. تأثير متقدم على واجهة البيانات والحساب محليًا، ويحتاج فتح صلاحية Premium.","cat":"data","premium":true},{"id":"premium700Data031","title":"توهج عداد المميزات PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج عداد المميزات PRO، المستوى 1. تأثير متقدم على واجهة البيانات والحساب محليًا، ويحتاج فتح صلاحية Premium.","cat":"data","premium":true},{"id":"premium700Data032","title":"توهج عداد المميزات PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج عداد المميزات PRO، المستوى 2. تأثير متقدم على واجهة البيانات والحساب محليًا، ويحتاج فتح صلاحية Premium.","cat":"data","premium":true},{"id":"premium700Data033","title":"توهج عداد المميزات PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج عداد المميزات PRO، المستوى 3. تأثير متقدم على واجهة البيانات والحساب محليًا، ويحتاج فتح صلاحية Premium.","cat":"data","premium":true},{"id":"premium700Data034","title":"توهج عداد المميزات PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج عداد المميزات PRO، المستوى 4. تأثير متقدم على واجهة البيانات والحساب محليًا، ويحتاج فتح صلاحية Premium.","cat":"data","premium":true},{"id":"premium700Data035","title":"توهج عداد المميزات PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: توهج عداد المميزات PRO، المستوى 5. تأثير متقدم على واجهة البيانات والحساب محليًا، ويحتاج فتح صلاحية Premium.","cat":"data","premium":true},{"id":"premium700Data041","title":"تباعد لوحة البيانات PRO — المستوى 1","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تباعد لوحة البيانات PRO، المستوى 1. تأثير متقدم على واجهة البيانات والحساب محليًا، ويحتاج فتح صلاحية Premium.","cat":"data","premium":true},{"id":"premium700Data042","title":"تباعد لوحة البيانات PRO — المستوى 2","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تباعد لوحة البيانات PRO، المستوى 2. تأثير متقدم على واجهة البيانات والحساب محليًا، ويحتاج فتح صلاحية Premium.","cat":"data","premium":true},{"id":"premium700Data043","title":"تباعد لوحة البيانات PRO — المستوى 3","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تباعد لوحة البيانات PRO، المستوى 3. تأثير متقدم على واجهة البيانات والحساب محليًا، ويحتاج فتح صلاحية Premium.","cat":"data","premium":true},{"id":"premium700Data044","title":"تباعد لوحة البيانات PRO — المستوى 4","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تباعد لوحة البيانات PRO، المستوى 4. تأثير متقدم على واجهة البيانات والحساب محليًا، ويحتاج فتح صلاحية Premium.","cat":"data","premium":true},{"id":"premium700Data045","title":"تباعد لوحة البيانات PRO — المستوى 5","desc":"ميزة مدفوعة إضافية من BLACK PLUS: تباعد لوحة البيانات PRO، المستوى 5. تأثير متقدم على واجهة البيانات والحساب محليًا، ويحتاج فتح صلاحية Premium.","cat":"data","premium":true}];
BLACK_PLUS_PREMIUM_FEATURES.push(...BLACK_PLUS_700_PREMIUM_FEATURES);

BLACK_PLUS_FEATURES.push(...BLACK_PLUS_EXTRA_FEATURES, ...BLACK_PLUS_PREMIUM_FEATURES);
Object.assign(BLACK_PLUS_DEFAULTS, Object.fromEntries([...BLACK_PLUS_EXTRA_FEATURES,...BLACK_PLUS_PREMIUM_FEATURES].filter(f=>f.type!=="action").map(f=>[f.id,false])));


const plus2Key=(name)=>`black_plus2_${currentUser?.uid||"guest"}_${name}`;
function plus2Read(name,fallback={}){try{const v=JSON.parse(localStorage.getItem(plus2Key(name))||"null");return v===null?fallback:v;}catch{return fallback;}}
function plus2Write(name,value){try{localStorage.setItem(plus2Key(name),JSON.stringify(value));return true;}catch{toast("تعذر حفظ البيانات المحلية؛ مساحة المتصفح قد تكون ممتلئة.");return false;}}
function plus2Map(name){const v=plus2Read(name,{});return v&&typeof v==="object"&&!Array.isArray(v)?v:{};}
function plus2List(name){const v=plus2Read(name,[]);return Array.isArray(v)?v:[];}
function plus2ToggleList(name,id){const a=plus2List(name),on=!a.includes(id);plus2Write(name,on?[...a,id]:a.filter(x=>x!==id));return on;}
async function plus2Copy(text,success="تم النسخ") {
  const value=String(text||"");if(!value)return false;
  try { if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(value);toast(success);return true;} } catch (_) {}
  try { const area=document.createElement("textarea");area.value=value;area.style.position="fixed";area.style.opacity="0";document.body.append(area);area.select();const ok=document.execCommand("copy");area.remove();if(ok){toast(success);return true;} } catch (_) {}
  toast("تعذر النسخ التلقائي؛ حدّد النص وانسخه يدويًا.");return false;
}
async function plus2Share(payload,fallback){try{if(navigator.share){await navigator.share(payload);return true;}}catch(e){if(e?.name==="AbortError")return false;}return plus2Copy(fallback||payload.text||payload.url||"","تم نسخ المحتوى للمشاركة");}
function plus2Reminder(label,minutes){const mins=Number(minutes);if(!Number.isFinite(mins)||mins<1||mins>10080){toast("اكتب مدة من دقيقة إلى 7 أيام");return;}const when=new Date(Date.now()+mins*60000);setTimeout(()=>{const msg=`تذكير BLACK CHAT: ${label}`;toast(msg);if(plusEnabled("notifyDesktop")&&"Notification"in window&&Notification.permission==="granted"&&!document.hasFocus()){try{new Notification("BLACK CHAT",{body:msg});}catch{}}},mins*60000);toast(`تم ضبط التذكير بعد ${mins} دقيقة. يجب أن يظل التطبيق مفتوحًا.`);}
function plus2CurrentUid(){return currentUser?.uid||"guest";}
function plus2EscapeText(s){return String(s||"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[ch]));}

function plus2EnhanceMessage(node){
  if(!node||!node.classList?.contains("message"))return;
  const text=node.querySelector(".message-text");
  if(text){if(plusEnabled("msgAutoDirection"))text.dir="auto";else text.removeAttribute("dir");}
  if(text&&plusEnabled("msgExpandLong")&&text.textContent.length>420&&!node.querySelector(".plus2-expand")){
    const btn=document.createElement("button");btn.type="button";btn.className="plus2-inline-btn plus2-expand";btn.textContent="عرض المزيد";btn.addEventListener("click",()=>{const collapsed=text.classList.toggle("plus2-collapsed");btn.textContent=collapsed?"عرض المزيد":"عرض أقل";});text.classList.add("plus2-collapsed");text.insertAdjacentElement("afterend",btn);
  }
  if(!plusEnabled("msgExpandLong"))node.querySelector(".plus2-expand")?.remove();
  let actions=node.querySelector(".message-extra-actions");
  if(plusEnabled("msgReadAloud")&&text&&actions&&!actions.querySelector(".plus2-read-aloud")){
    const b=document.createElement("button");b.type="button";b.className="plus2-read-aloud";b.textContent="🔊 استماع";actions.append(b);
  }
  if(!plusEnabled("msgReadAloud"))node.querySelector(".plus2-read-aloud")?.remove();
  let box=node.querySelector(".plus2-select-wrap");
  if(plusEnabled("msgMultiSelect")){
    if(!box){box=document.createElement("label");box.className="plus2-select-wrap";const input=document.createElement("input");input.type="checkbox";input.className="plus2-message-check";input.setAttribute("aria-label","تحديد الرسالة");box.append(input,document.createTextNode(" تحديد"));node.insertBefore(box,node.firstChild);}
  }else box?.remove();
}
function plus2ApplyMessageUI(){
  const root=$("chatScreen"),messages=$("messages");if(!root||!messages)return;
  root.classList.toggle("plus2-select-mode",plusEnabled("msgMultiSelect"));
  messages.querySelectorAll(":scope > .message").forEach(plus2EnhanceMessage);
  let counter=$("plus2MessageCounter");if(plusEnabled("msgCharacterCounter")){
    if(!counter){counter=document.createElement("small");counter.id="plus2MessageCounter";counter.className="plus2-message-counter";$("messageInput")?.insertAdjacentElement("afterend",counter);}
    const value=$("messageInput")?.value||"";counter.textContent=`${value.length} حرف · ${value.trim()?value.trim().split(/\s+/).length:0} كلمة`;
  }else counter?.remove();
  let bar=$("plus2SelectionBar");if(plusEnabled("msgMultiSelect")){
    if(!bar){bar=document.createElement("div");bar.id="plus2SelectionBar";bar.className="plus2-selection-bar";bar.innerHTML='<span>حدد الرسائل</span><button type="button" data-plus2-select="copy">نسخ المحدد</button><button type="button" data-plus2-select="export">تصدير المحدد</button><button type="button" data-plus2-select="clear">إلغاء التحديد</button>' ;messages.insertAdjacentElement("beforebegin",bar);}
    bar.hidden=false;
  }else if(bar)bar.remove();
}
function plus2SelectedMessages(){return Array.from($("messages")?.querySelectorAll(".message")||[]).filter(n=>n.querySelector(".plus2-message-check")?.checked);}
const plus2OriginalAddMessage=addMessage;
addMessage=function(message,isMine,messageId){plus2OriginalAddMessage(message,isMine,messageId);plus2EnhanceMessage(Array.from($("messages")?.children||[]).find(n=>n.dataset?.messageId===String(messageId||"")));};
const plus2OriginalRenderMessages=renderMessages;
renderMessages=function(data){plus2OriginalRenderMessages(data);plus2ApplyMessageUI();};
$("messageInput")?.addEventListener("input",()=>{if(plusEnabled("msgCharacterCounter"))plus2ApplyMessageUI();});
$("messageInput")?.addEventListener("keydown",e=>{
  if(!plusEnabled("msgCtrlEnterSend"))return;
  if(e.key==="Enter"&&e.ctrlKey&&!e.shiftKey){e.preventDefault();e.stopImmediatePropagation();sendCurrentMessage();}
  else if(e.key==="Enter"&&!e.ctrlKey&&!e.metaKey){e.stopImmediatePropagation();}
},true);
$("messages")?.addEventListener("dblclick",async e=>{if(!plusEnabled("msgDoubleClickCopy"))return;const node=e.target.closest(".message");const text=node?.querySelector(".message-text")?.textContent;if(text)await plus2Copy(text,"تم نسخ نص الرسالة");});
$("messages")?.addEventListener("click",e=>{
  const read=e.target.closest(".plus2-read-aloud");if(read){const text=read.closest(".message")?.querySelector(".message-text")?.textContent;if(!text||!window.speechSynthesis||!window.SpeechSynthesisUtterance){toast("القراءة الصوتية غير مدعومة في هذا المتصفح");return;}speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(text);utterance.lang="ar-EG";speechSynthesis.speak(utterance);return;}
  const selectAction=e.target.closest("[data-plus2-select]");if(selectAction){const selected=plus2SelectedMessages();const text=selected.map(n=>n.querySelector(".message-text")?.textContent||"[مرفق]").join("\n\n────────\n\n");if(selectAction.dataset.plus2Select==="copy")plus2Copy(text,"تم نسخ الرسائل المحددة");if(selectAction.dataset.plus2Select==="export")plusDownload("BLACK_CHAT_SELECTED_MESSAGES.txt",text,"text/plain;charset=utf-8");if(selectAction.dataset.plus2Select==="clear")$("messages")?.querySelectorAll(".plus2-message-check").forEach(x=>x.checked=false);return;}
  if(plusEnabled("msgReplyPreview")){const quote=e.target.closest(".message-extra-actions button");if(quote&&quote.textContent.includes("اقتباس")){const node=quote.closest(".message"),text=node?.querySelector(".message-text")?.textContent||"مرفق",sender=node?.querySelector(".message-sender")?.textContent||"مستخدم";let preview=$("plus2ReplyPreview");if(!preview){preview=document.createElement("div");preview.id="plus2ReplyPreview";preview.className="plus2-reply-preview";$("messageInput")?.insertAdjacentElement("beforebegin",preview);}preview.textContent=`رد على ${sender}: ${text.slice(0,90)}`;}}
});
$("messages")?.addEventListener("click",e=>{if(e.__plus2ExternalConfirmed||!(plusEnabled("msgExternalLinkConfirm")||plusEnabled("privacyExternalLinkWarning")))return;const a=e.target.closest("a[href]");if(!a)return;const u=new URL(a.href,location.href);if(u.origin!==location.origin&&!confirm(`فتح رابط خارجي؟\n${u.href}`)){e.preventDefault();e.stopImmediatePropagation();}},true);

// Duplicate-send guard is applied around the existing sender; Firebase message format is unchanged.
const plus2OriginalSendMessage=sendCurrentMessage;
let plus2LastSent={key:"",at:0};
sendCurrentMessage=async function(){
  const text=$("messageInput")?.value?.trim()||"";const key=`${currentConversation?.id||""}|${text}`;
  if(plusEnabled("msgDuplicateGuard")&&text&&key===plus2LastSent.key&&Date.now()-plus2LastSent.at<5000){toast("منعنا إرسال نفس الرسالة مرتين بسرعة بالخطأ");return;}
  const result=await plus2OriginalSendMessage();if(text&&!$("messageInput")?.value?.trim()){plus2LastSent={key,at:Date.now()};$("plus2ReplyPreview")?.remove();}return result;
};

// Local per-chat/group actions. No cloud schema or shared profile names are modified.
function plus2ApplyRowName(row,type,id){const data=plus2Map(type==="group"?"groupNames":"chatNames");const title=row.querySelector(type==="group"?"strong":".chat-item-copy strong");if(title&&data[id])title.textContent=data[id];}
function plus2SetRowColor(row,type,id){const data=plus2Map(type==="group"?"groupColors":"chatColors");row.style.borderInlineStart=data[id]?`4px solid ${data[id]}`:"";}
function plus2RowButton(parent,label,title,handler){const b=document.createElement("button");b.type="button";b.className="plus2-row-btn";b.textContent=label;b.title=title;b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();handler(e);});parent.append(b);return b;}
function plus2DecorateRows(container,type){
  if(!container)return;
  const nodes=Array.from(container.querySelectorAll(type==="group"?".group-item[data-group-id]":".chat-item[data-chat-id]"));
  nodes.forEach(node=>{
    const id=type==="group"?node.dataset.groupId:node.dataset.chatId;if(!id)return;
    const row=node.closest(".plus-list-row")||node;plus2ApplyRowName(node,type,id);plus2SetRowColor(row,type,id);
    if(type==="chat"){row.hidden=!!(plusEnabled("chatHideMuted")&&plus2List("mutedChats").includes(id));row.classList.toggle("plus2-manual-unread",plus2List("manualUnreadChats").includes(id));}
    if(type==="group"){row.hidden=!!(plusEnabled("groupHideMuted")&&plus2List("mutedGroups").includes(id));}
    if(row.querySelector(".plus2-row-actions"))return;
    const actions=document.createElement("div");actions.className="plus2-row-actions";
    if(type==="chat"){
      if(plusEnabled("chatPinTop"))plus2RowButton(actions,plus2List("pinnedChats").includes(id)?"📌":"📍","تثبيت / إلغاء تثبيت",()=>{plus2ToggleList("pinnedChats",id);plus2SortRows(container,type);});
      if(plusEnabled("chatLocalRename"))plus2RowButton(actions,"✎","اسم محلي مخصص",()=>{const names=plus2Map("chatNames"),old=names[id]||node.querySelector(".chat-item-copy strong")?.textContent||"";const v=prompt("اكتب الاسم الذي يظهر عندك فقط:",old);if(v===null)return;names[id]=v.trim().slice(0,60);plus2Write("chatNames",names);plus2ApplyRowName(node,type,id);});
      if(plusEnabled("chatPrivateNotes"))plus2RowButton(actions,"📝","ملاحظة خاصة",()=>{const notes=plus2Map("chatNotes"),v=prompt("ملاحظتك الخاصة لهذه المحادثة:",notes[id]||"");if(v!==null){notes[id]=v.slice(0,3000);plus2Write("chatNotes",notes);toast("تم حفظ الملاحظة على جهازك");}});
      if(plusEnabled("chatColorLabels"))plus2RowButton(actions,"🎨","تغيير اللون",()=>{const colors=plus2Map("chatColors"),palette=["#d6ad55","#45d6a0","#62baff","#ff7188","#b69aff","#d4dce8"];const next=palette[(palette.indexOf(colors[id])+1+palette.length)%palette.length];colors[id]=next;plus2Write("chatColors",colors);plus2SetRowColor(row,type,id);});
      if(plusEnabled("chatReminders"))plus2RowButton(actions,"⏰","تذكير",()=>{const v=prompt("التذكير بعد كام دقيقة؟","30");if(v!==null)plus2Reminder("الرجوع إلى المحادثة "+(node.querySelector(".chat-item-copy strong")?.textContent||""),v);});
      if(plusEnabled("chatCopyConversationId"))plus2RowButton(actions,"ID","نسخ معرّف المحادثة",()=>plus2Copy(id,"تم نسخ معرّف المحادثة"));
      if(plusEnabled("chatShareContactCard"))plus2RowButton(actions,"↗","مشاركة بطاقة جهة الاتصال",()=>{const name=node.querySelector(".chat-item-copy strong")?.textContent||"محادثة";plus2Share({title:"BLACK CHAT",text:`${name}\nمعرّف المحادثة: ${id}`},`${name}\n${id}`);});
      if(plusEnabled("chatManualUnreadMark"))plus2RowButton(actions,plus2List("manualUnreadChats").includes(id)?"✓":"●","وضع علامة غير مقروء محلية",()=>{const on=plus2ToggleList("manualUnreadChats",id);row.classList.toggle("plus2-manual-unread",on);toast(on?"تم وضع علامة غير مقروء":"تمت إزالة العلامة");});
      if(plusEnabled("chatHideMuted")||plusEnabled("notifyPerChatMute"))plus2RowButton(actions,plus2List("mutedChats").includes(id)?"🔕":"🔔","كتم / تشغيل التنبيهات",()=>{const on=plus2ToggleList("mutedChats",id);row.hidden=plusEnabled("chatHideMuted")&&on;toast(on?"تم كتم المحادثة":"تم تشغيل تنبيهات المحادثة");});
    }else{
      if(plusEnabled("groupPinTop"))plus2RowButton(actions,plus2List("pinnedGroups").includes(id)?"📌":"📍","تثبيت / إلغاء تثبيت الجروب",()=>{plus2ToggleList("pinnedGroups",id);plus2SortRows(container,type);});
      if(plusEnabled("groupLocalRename"))plus2RowButton(actions,"✎","تغيير الاسم الظاهر عندك",()=>{const names=plus2Map("groupNames"),old=names[id]||node.querySelector("strong")?.textContent||"";const v=prompt("اسم الجروب المحلي:",old);if(v===null)return;names[id]=v.trim().slice(0,60);plus2Write("groupNames",names);plus2ApplyRowName(node,type,id);});
      if(plusEnabled("groupPrivateNotes"))plus2RowButton(actions,"📝","ملاحظة خاصة بالجروب",()=>{const notes=plus2Map("groupNotes"),v=prompt("ملاحظتك الخاصة بهذا الجروب:",notes[id]||"");if(v!==null){notes[id]=v.slice(0,3000);plus2Write("groupNotes",notes);toast("تم حفظ الملاحظة محليًا");}});
      if(plusEnabled("groupColorLabels"))plus2RowButton(actions,"🎨","تغيير لون الجروب",()=>{const colors=plus2Map("groupColors"),palette=["#d6ad55","#45d6a0","#62baff","#ff7188","#b69aff","#d4dce8"];const next=palette[(palette.indexOf(colors[id])+1+palette.length)%palette.length];colors[id]=next;plus2Write("groupColors",colors);plus2SetRowColor(row,type,id);});
      if(plusEnabled("groupReminders"))plus2RowButton(actions,"⏰","تذكير للجروب",()=>{const v=prompt("التذكير بعد كام دقيقة؟","30");if(v!==null)plus2Reminder("الرجوع إلى الجروب "+(node.querySelector("strong")?.textContent||""),v);});
      if(plusEnabled("groupCopyIdentifier"))plus2RowButton(actions,"ID","نسخ معرّف الجروب",()=>plus2Copy(id,"تم نسخ معرّف الجروب"));
      if(plusEnabled("groupShareCode"))plus2RowButton(actions,"↗","مشاركة معرّف الجروب",()=>{const name=node.querySelector("strong")?.textContent||"جروب";plus2Share({title:"BLACK CHAT GROUP",text:`${name}\nمعرّف المجموعة: ${id}`},`${name}\n${id}`);});
      if(plusEnabled("groupQuickSearch"))plus2RowButton(actions,"⌕","فتح البحث داخل الجروب",()=>{const name=node.querySelector("strong")?.textContent||"جروب";openGroup(id,name);setTimeout(()=>$("chatToolsBtn")?.click(),250);setTimeout(()=>$("chatToolsSearch")?.focus(),400);});
      if(plusEnabled("groupHideMuted"))plus2RowButton(actions,plus2List("mutedGroups").includes(id)?"🔕":"🔔","كتم / تشغيل الجروب",()=>{const on=plus2ToggleList("mutedGroups",id);blackPlusLists.mutedGroups=on?[...new Set([...(blackPlusLists.mutedGroups||[]),id])]:(blackPlusLists.mutedGroups||[]).filter(x=>x!==id);savePlusLists();row.hidden=plusEnabled("groupHideMuted")&&on;toast(on?"تم كتم الجروب":"تم تشغيل الجروب");});
    }
    if(actions.children.length){row.append(actions);}
  });
}
const plus2OriginalDecorateRows=plusDecorateListRows;
plusDecorateListRows=function(container,type,data){plus2OriginalDecorateRows(container,type,data);plus2DecorateRows(container,type);};
const plus2OriginalSortRows=plusSortDecoratedRows;
plusSortDecoratedRows=function(container,type){
  plus2OriginalSortRows(container,type);if(!container)return;
  const rows=Array.from(container.querySelectorAll(":scope > .plus-list-row"));const pins=new Set(plus2List(type==="group"?"pinnedGroups":"pinnedChats"));
  rows.sort((a,b)=>{
    const an=a.querySelector(type==="group"?"strong":".chat-item-copy strong")?.textContent||"",bn=b.querySelector(type==="group"?"strong":".chat-item-copy strong")?.textContent||"";
    const ai=type==="group"?a.querySelector("[data-group-id]")?.dataset.groupId:a.querySelector("[data-chat-id]")?.dataset.chatId;const bi=type==="group"?b.querySelector("[data-group-id]")?.dataset.groupId:b.querySelector("[data-chat-id]")?.dataset.chatId;
    const pin=Number(pins.has(bi))-Number(pins.has(ai));if(pin)return pin;
    if(type==="chat"&&plusEnabled("chatUnreadFirst")){const unread=Number(b.dataset.plusUnread==="yes"||b.classList.contains("plus2-manual-unread"))-Number(a.dataset.plusUnread==="yes"||a.classList.contains("plus2-manual-unread"));if(unread)return unread;}
    return 0;
  });rows.forEach(row=>container.append(row));
};
const plus2OriginalRenderChats=renderChats;
renderChats=async function(chats){const result=await plus2OriginalRenderChats(chats);const c=$("chatList");if(plusEnabled("chatUnreadFirst")&&currentUser&&c){const rows=Array.from(c.querySelectorAll(".plus-list-row"));for(let i=0;i<rows.length;i+=5)await Promise.all(rows.slice(i,i+5).map(async row=>{const id=row.querySelector("[data-chat-id]")?.dataset.chatId;if(!id)return;try{const snap=await get(query(ref(database,`messages/${id}`),limitToLast(50)));const uid=currentUser.uid;const unread=Object.values(snap.val()||{}).some(m=>m&&m.senderId!==uid&&m.readBy?.[uid]!==true);row.dataset.plusUnread=unread?"yes":"no";}catch{row.dataset.plusUnread="no";}}));plusSortDecoratedRows(c,"chat");}return result;};

// Story enhancements are local except sharing the already accessible media URL.
let plus2CurrentStory={items:[],index:0};
let plus2StoryImageDeadline=0,plus2StoryImageRemaining=0;
const plus2OriginalShowStory=showStoryGroup;
function plus2StoryKey(story){return `${story?.uid||""}:${story?.id||""}`;}
function plus2AddStoryButton(id,label,handler){const bar=$("plus2StoryActions");if(!bar)return;let b=bar.querySelector(`[data-plus2-story="${id}"]`);if(!b){b=document.createElement("button");b.type="button";b.dataset.plus2Story=id;b.textContent=label;b.addEventListener("click",handler);bar.append(b);}return b;}
function plus2RenderStoryActions(){
  const viewer=$("storyViewer");if(!viewer)return;let bar=$("plus2StoryActions");if(!bar){bar=document.createElement("div");bar.id="plus2StoryActions";bar.className="plus2-story-actions";viewer.append(bar);}
  bar.replaceChildren();const story=activeStory;if(!story)return;
  const add=(id,label,fn)=>{const b=document.createElement("button");b.type="button";b.dataset.plus2Story=id;b.textContent=label;b.addEventListener("click",fn);bar.append(b);};
  if(plusEnabled("storyCopyCaption"))add("copy","نسخ الوصف",()=>plus2Copy(story.caption||"لا يوجد وصف للحالة","تم نسخ الوصف"));
  if(plusEnabled("storyFavorites"))add("favorite",plus2List("favoriteStories").includes(plus2StoryKey(story))?"★ إزالة المفضلة":"☆ حفظ بالمفضلة",()=>{const on=plus2ToggleList("favoriteStories",plus2StoryKey(story));const details=plus2Map("favoriteStoryDetails");if(on)details[plus2StoryKey(story)]={id:story.id,uid:story.uid,name:story.displayName||"حالة",caption:story.caption||"",mediaUrl:story.mediaUrl||"",type:story.type||"image",savedAt:Date.now()};else delete details[plus2StoryKey(story)];plus2Write("favoriteStoryDetails",details);toast(on?"تم حفظ الحالة في المفضلة":"تمت إزالة الحالة من المفضلة");plus2RenderStoryActions();});
  if(plusEnabled("storyPrivateNotes"))add("note","📝 ملاحظة",()=>{const notes=plus2Map("storyNotes"),key=plus2StoryKey(story),v=prompt("ملاحظة خاصة عن الحالة:",notes[key]||"");if(v!==null){notes[key]=v.slice(0,2000);plus2Write("storyNotes",notes);toast("تم حفظ الملاحظة محليًا");}});
  if(plusEnabled("storyShare"))add("share","↗ مشاركة",()=>plus2Share({title:"BLACK CHAT STORY",text:story.caption||"حالة من BLACK CHAT",url:story.mediaUrl},story.mediaUrl));
  if(plusEnabled("storyReplay"))add("replay","↻ إعادة",()=>{const media=$("storyViewerMedia")?.querySelector("video,img");if(media){if(media.tagName==="VIDEO"){media.currentTime=0;media.play?.().catch(()=>{});}else{media.style.opacity=".3";setTimeout(()=>media.style.opacity="1",100);}}});
  if(plusEnabled("storyMuteMusic"))add("mute","🔇 كتم / تشغيل الصوت",()=>{const media=$("storyViewerMedia")?.querySelector("video"),music=document.querySelector(".story-music-player audio");if(media)media.muted=!media.muted;if(music)music.muted=!music.muted;toast((media?.muted||music?.muted)?"تم كتم صوت الحالة":"تم تشغيل صوت الحالة");});
}
showStoryGroup=function(items,index){plus2CurrentStory={items,index};const story=items?.[index];if(story){const seen=plus2List("viewedStories");if(!seen.includes(plus2StoryKey(story)))plus2Write("viewedStories",[...seen,plus2StoryKey(story)].slice(-500));}const result=plus2OriginalShowStory(items,index);if(story){if(story.type!=="video"&&plusEnabled("storyAutoAdvance")){if(blackPlusStoryTimer)clearTimeout(blackPlusStoryTimer);plus2StoryImageRemaining=8000;plus2StoryImageDeadline=Date.now()+8000;blackPlusStoryTimer=setTimeout(()=>showStoryGroup(items,index+1),8000);}const bar=$("plus2StoryActions");if(bar)bar.remove();plus2RenderStoryActions();}return result;};
let plus2LastStories={};
const plus2OriginalRenderStories=renderStories;
renderStories=function(allStories){
  plus2LastStories=allStories||{};
  if(plusEnabled("notifyStoryCount")){const count=Object.entries(plus2LastStories).reduce((sum,[uid,items])=>sum+Object.entries(items||{}).filter(([id,story])=>Number(story?.expiresAt||0)>Date.now()&&!plus2List("viewedStories").includes(`${uid}:${id}`)).length,0);let badge=$("plus2StoryCountBadge");const host=$("storiesTab")?.querySelector(".section-title");if(host&&!badge){badge=document.createElement("small");badge.id="plus2StoryCountBadge";badge.className="plus2-story-count";host.append(badge);}if(badge){badge.hidden=false;badge.textContent=`${count} حالة جديدة`;}}else $("plus2StoryCountBadge")?.remove();
  if(!plusEnabled("storyHideViewed"))return plus2OriginalRenderStories(allStories);
  const seen=new Set(plus2List("viewedStories"));const filtered={};for(const [uid,items] of Object.entries(allStories||{})){const keep={};for(const [id,story] of Object.entries(items||{})){if(!seen.has(`${uid}:${id}`))keep[id]=story;}if(Object.keys(keep).length)filtered[uid]=keep;}return plus2OriginalRenderStories(filtered);
};
$("storyViewer")?.addEventListener("pointerdown",e=>{if(!plusEnabled("storySwipeNavigation")&&!plusEnabled("storyHoldToPause"))return;window.__plus2StoryTouch={x:e.clientX,y:e.clientY,at:Date.now()};if(plusEnabled("storyHoldToPause")){const video=$("storyViewerMedia")?.querySelector("video");if(video){video.pause();window.__plus2StoryPaused="video";}else{window.__plus2StoryPaused="image";if(blackPlusStoryTimer){plus2StoryImageRemaining=Math.max(0,plus2StoryImageDeadline-Date.now());clearTimeout(blackPlusStoryTimer);blackPlusStoryTimer=null;}}}});
$("storyViewer")?.addEventListener("pointerup",e=>{const start=window.__plus2StoryTouch;if(!start)return;window.__plus2StoryTouch=null;const dx=e.clientX-start.x,dy=e.clientY-start.y;if(plusEnabled("storySwipeNavigation")&&Math.abs(dx)>70&&Math.abs(dx)>Math.abs(dy)){const next=dx<0?plus2CurrentStory.index+1:plus2CurrentStory.index-1;showStoryGroup(plus2CurrentStory.items,Math.max(0,next));window.__plus2StoryPaused=null;return;}if(plusEnabled("storyHoldToPause")&&window.__plus2StoryPaused){if(window.__plus2StoryPaused==="video"){const video=$("storyViewerMedia")?.querySelector("video");video?.play?.().catch(()=>{});}else if(plusEnabled("storyAutoAdvance")){const remaining=Math.max(500,plus2StoryImageRemaining||8000);plus2StoryImageDeadline=Date.now()+remaining;blackPlusStoryTimer=setTimeout(()=>showStoryGroup(plus2CurrentStory.items,plus2CurrentStory.index+1),remaining);}window.__plus2StoryPaused=null;}});

// Call controls that depend on optional browser APIs are only shown when available.
function plus2EnsureCallControls(){
  const host=document.querySelector("#callOverlay .call-actions");if(!host)return;
  const add=(id,label,feature,fn)=>{let b=$(id);if(!b){b=document.createElement("button");b.id=id;b.type="button";b.className="secondary";b.textContent=label;b.addEventListener("click",fn);host.append(b);}b.hidden=!plusEnabled(feature);};
  add("plus2PipBtn","▣ نافذة عائمة","callPictureInPicture",async()=>{const v=$("remoteCallVideo");try{if(v?.requestPictureInPicture)await v.requestPictureInPicture();else toast("ميزة النافذة العائمة غير مدعومة هنا");}catch(e){toast("تعذر تشغيل النافذة العائمة: "+e.message);}});
  add("plus2CaptureBtn","📸 لقطة شاشة","callCaptureFrame",()=>{const v=$("remoteCallVideo");if(!v||v.hidden||!v.videoWidth){toast("لا يوجد فيديو ظاهر لالتقاطه");return;}const c=document.createElement("canvas");c.width=v.videoWidth;c.height=v.videoHeight;c.getContext("2d").drawImage(v,0,0);c.toBlob(blob=>{if(blob)plusDownload("BLACK_CHAT_CALL_FRAME.png",blob,"image/png");else toast("تعذر التقاط الصورة");},"image/png");});
  add("plus2StatsBtn","📶 جودة الاتصال","callConnectionStats",async()=>{if(!activePeer?.getStats){toast("إحصائيات WebRTC غير متاحة الآن");return;}try{const stats=await activePeer.getStats();let rtt="غير متاح",bytes=0,packets=0;stats.forEach(x=>{if(x.type==="candidate-pair"&&x.state==="succeeded"&&x.currentRoundTripTime!=null)rtt=`${Math.round(x.currentRoundTripTime*1000)} ms`;if(x.type==="inbound-rtp"&&!x.isRemote){bytes+=x.bytesReceived||0;packets+=x.packetsLost||0;}});toast(`زمن الاستجابة: ${rtt} · البيانات المستقبلة: ${(bytes/1024).toFixed(0)} KB · الحزم المفقودة: ${packets}`);}catch(e){toast("تعذر قراءة إحصائيات الاتصال");}});
  let volume=$("plus2SpeakerVolume");if(plusEnabled("callSpeakerControl")){if(!volume){volume=document.createElement("input");volume.id="plus2SpeakerVolume";volume.type="range";volume.min="0";volume.max="100";volume.value="100";volume.title="مستوى صوت الطرف الآخر";volume.addEventListener("input",()=>{const v=Number(volume.value)/100;$("remoteCallAudio").volume=v;$("remoteCallVideo").volume=v;});host.append(volume);}volume.hidden=false;}else if(volume)volume.hidden=true;
  let label=$("plus2CallConnectionLabel");if(plusEnabled("callConnectionLabel")){if(!label){label=document.createElement("small");label.id="plus2CallConnectionLabel";label.className="plus2-call-state";host.append(label);}label.hidden=false;}else if(label)label.hidden=true;
  let meter=$("plus2MicMeter");if(plusEnabled("callMicMeter")){if(!meter){meter=document.createElement("div");meter.id="plus2MicMeter";meter.className="plus2-mic-meter";meter.innerHTML='<span></span>';host.append(meter);}meter.hidden=false;}else if(meter)meter.hidden=true;
}
let plus2MicContext=null,plus2MicFrame=0,plus2DisconnectSince=0,plus2CallMonitor=null,plus2HiddenAudioState=null;
function plus2StopMicMeter(){if(plus2MicFrame)cancelAnimationFrame(plus2MicFrame);plus2MicFrame=0;try{plus2MicContext?.close?.();}catch{}plus2MicContext=null;}
async function plus2StartMicMeter(stream){if(!plusEnabled("callMicMeter")||!stream?.getAudioTracks?.().length)return;try{plus2StopMicMeter();const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;plus2MicContext=new Ctx();const source=plus2MicContext.createMediaStreamSource(stream),analyser=plus2MicContext.createAnalyser();analyser.fftSize=256;source.connect(analyser);const data=new Uint8Array(analyser.frequencyBinCount);const draw=()=>{analyser.getByteTimeDomainData(data);let sum=0;for(const n of data){const x=(n-128)/128;sum+=x*x;}const level=Math.min(1,Math.sqrt(sum/data.length)*4);const span=$("plus2MicMeter")?.firstElementChild;if(span)span.style.width=`${Math.round(level*100)}%`;plus2MicFrame=requestAnimationFrame(draw);};draw();}catch(e){console.warn("Mic meter:",e);}}
const plus2OriginalApplyCallDefaults=applyPlusCallTrackDefaults;
applyPlusCallTrackDefaults=function(stream,isVideo){plus2OriginalApplyCallDefaults(stream,isVideo);const local=$("localCallVideo");if(local)local.style.transform=plusEnabled("callMirrorPreview")?"scaleX(-1)":"";plus2StartMicMeter(stream);plus2EnsureCallControls();};
const plus2OriginalShowCall=showCallOverlay;
showCallOverlay=function(title,text){plus2OriginalShowCall(title,text);plus2EnsureCallControls();const overlay=$("callOverlay");if(plusEnabled("notifyCallFlash"))overlay?.classList.add("plus2-call-flash");else overlay?.classList.remove("plus2-call-flash");if(!plus2CallMonitor)plus2CallMonitor=setInterval(()=>{if($("callOverlay")?.hidden){clearInterval(plus2CallMonitor);plus2CallMonitor=null;return;}if(plusEnabled("callConnectionLabel")){const state=activePeer?.connectionState||"جاري الإعداد";const label=$("plus2CallConnectionLabel");if(label)label.textContent=`حالة الاتصال: ${state}`;}if(plusEnabled("callAutoEndDisconnected")&&activePeer){if(activePeer.connectionState==="disconnected"){if(!plus2DisconnectSince)plus2DisconnectSince=Date.now();if(Date.now()-plus2DisconnectSince>25000){plus2DisconnectSince=0;toast("تم إنهاء المكالمة بعد انقطاع الاتصال لمدة طويلة");endCall(true);}}else plus2DisconnectSince=0;}},2000);};
const plus2OriginalHideCall=hideCallOverlay;
hideCallOverlay=function(){plus2StopMicMeter();if(plus2CallMonitor)clearInterval(plus2CallMonitor);plus2CallMonitor=null;plus2DisconnectSince=0;return plus2OriginalHideCall();};
document.addEventListener("visibilitychange",()=>{if(!activePeer||!localCallStream)return;const track=localCallStream.getAudioTracks?.()[0];if(!track)return;if(plusEnabled("callMuteWhenHidden")){if(document.hidden){if(plus2HiddenAudioState===null)plus2HiddenAudioState=track.enabled;track.enabled=false;}else if(plus2HiddenAudioState!==null){track.enabled=plus2HiddenAudioState;plus2HiddenAudioState=null;}}});
document.addEventListener("keydown",e=>{if(plusEnabled("callMuteShortcut")&&e.ctrlKey&&e.shiftKey&&e.key.toLowerCase()==="m"&&!$("callOverlay")?.hidden&&!(["INPUT","TEXTAREA","SELECT"].includes(e.target?.tagName))){e.preventDefault();const track=localCallStream?.getAudioTracks?.()[0];if(track){track.enabled=!track.enabled;const b=$("muteCallBtn");if(b)b.textContent=track.enabled?"كتم الصوت":"تشغيل الصوت";}}});

// Profile enhancements stay local unless the existing Save button is used.
function plus2ChooseStatusTemplate(){
  const options=["متاح للدردشة 💬","مشغول حاليًا ⏳","في وضع التركيز 🎯","الحمد لله دائمًا 🖤","راجع قريبًا 🔔"];
  const backdrop=document.createElement("div");backdrop.className="plus2-choice-modal";backdrop.setAttribute("role","dialog");backdrop.setAttribute("aria-modal","true");backdrop.setAttribute("aria-label","قوالب الحالة");
  const card=document.createElement("section"),heading=document.createElement("h3"),hint=document.createElement("p");heading.textContent="اختار قالب الحالة";hint.textContent="يمكنك تعديله بعد اختياره.";card.append(heading,hint);
  options.forEach(value=>{const b=document.createElement("button");b.type="button";b.textContent=value;b.addEventListener("click",()=>{const input=$("profileStatus");if(input){input.value=value;input.dispatchEvent(new Event("input",{bubbles:true}));input.focus();}backdrop.remove();});card.append(b);});
  const close=document.createElement("button");close.type="button";close.className="plus2-choice-close";close.textContent="إلغاء";close.addEventListener("click",()=>backdrop.remove());card.append(close);backdrop.addEventListener("click",e=>{if(e.target===backdrop)backdrop.remove();});backdrop.append(card);document.body.append(backdrop);card.querySelector("button")?.focus();
}
function plus2EnsureProfileUI(){
  const card=$("profileScreen")?.querySelector(".form-card");if(!card)return;
  const addCounter=(inputId,counterId,label)=>{const input=$(inputId);if(!input)return;let counter=$(counterId);if(!counter){counter=document.createElement("small");counter.id=counterId;counter.className="plus-muted";input.insertAdjacentElement("afterend",counter);}counter.hidden=!plusEnabled(inputId==="displayName"?"profileNameCounter":"profileBioCounter");counter.textContent=`${label}: ${input.value.length}`;};
  if(plusEnabled("profileNameCounter"))addCounter("displayName","plus2NameCounter","أحرف الاسم");else $("plus2NameCounter")?.remove();
  if(plusEnabled("profileBioCounter"))addCounter("userBio","plus2BioCounter","أحرف النبذة");else $("plus2BioCounter")?.remove();
  let row=$("plus2ProfileActions");if(!row){row=document.createElement("div");row.id="plus2ProfileActions";row.className="plus2-profile-actions";$("saveProfileBtn")?.insertAdjacentElement("beforebegin",row);}
  row.replaceChildren();
  const add=(id,label,feature,fn)=>{if(!plusEnabled(feature))return;const b=document.createElement("button");b.id=id;b.type="button";b.textContent=label;b.addEventListener("click",fn);row.append(b);};
  add("plus2PreviewProfile","👁 معاينة الملف","profilePreview",()=>plus2PreviewProfile());
  add("plus2CopyBio","نسخ النبذة","profileCopyBio",()=>plus2Copy($("userBio")?.value||"","تم نسخ النبذة"));
  add("plus2StatusTemplates","قوالب الحالة","profileStatusTemplates",()=>plus2ChooseStatusTemplate());
  add("plus2ProfileNote","ملاحظة خاصة","profilePrivateNote",()=>{const v=prompt("ملاحظة خاصة بالملف الشخصي (محلية فقط):",plus2Read("profileNote",""));if(v!==null){plus2Write("profileNote",v.slice(0,3000));toast("تم حفظ الملاحظة محليًا");}});
  add("plus2Birthday","🎂 تاريخ الميلاد","profileBirthdayLocal",()=>{const v=prompt("تاريخ ميلادك (YYYY-MM-DD) — يحفظ محليًا فقط:",plus2Read("birthday",""));if(v!==null){if(v&&!/^\d{4}-\d{2}-\d{2}$/.test(v)){toast("استخدم الصيغة YYYY-MM-DD");return;}plus2Write("birthday",v);toast("تم حفظ التاريخ على جهازك فقط");}});
  add("plus2ExportProfile","تنزيل بطاقة الحساب","profileExportCard",()=>runPlusAction("profileExportCard"));
  add("plus2StoryFavoritesBtn","⭐ الحالات المفضلة","storyFavoriteList",()=>plus2ShowStoryFavorites());
  row.hidden=!row.children.length;
  let meter=$("plus2ProfileCompletion");if(plusEnabled("profileCompletionMeter")){if(!meter){meter=document.createElement("div");meter.id="plus2ProfileCompletion";meter.className="plus2-profile-completion";row.insertAdjacentElement("afterend",meter);}const fields=[$("displayName")?.value,$("userBio")?.value,$("profileStatus")?.value,$("avatarPreview")?.src&& !$("avatarPreview").hidden];const done=fields.filter(Boolean).length;meter.textContent=`اكتمال الملف: ${Math.round(done/fields.length*100)}% · ${done} من ${fields.length}`;}else meter?.remove();
  const avatar=$("avatarPreview");if(avatar&&plusEnabled("profileAvatarZoom")){avatar.style.cursor="zoom-in";avatar.onclick=()=>{if(avatar.src)openImageViewer(avatar.src,"الصورة الشخصية");};}else if(avatar){avatar.style.cursor="";avatar.onclick=null;}
}

function plus2ShowStoryFavorites(){const items=Object.values(plus2Map("favoriteStoryDetails"));let modal=$("plus2StoryFavoritesModal");if(modal)modal.remove();modal=document.createElement("div");modal.id="plus2StoryFavoritesModal";modal.className="plus2-modal";const card=document.createElement("section"),close=document.createElement("button"),heading=document.createElement("h3"),list=document.createElement("div");close.className="plus2-modal-close";close.textContent="إغلاق";close.addEventListener("click",()=>modal.remove());heading.textContent="الحالات المفضلة على هذا الجهاز";card.append(close,heading,list);if(!items.length){const empty=document.createElement("p");empty.textContent="لم تحفظ حالات في المفضلة بعد.";list.append(empty);}items.slice(0,100).forEach(item=>{const row=document.createElement("div");row.className="plus2-favorite-story-row";const label=document.createElement("span");label.textContent=`${item.name} · ${item.caption||"بدون وصف"}`;row.append(label);if(item.mediaUrl){const link=document.createElement("a");link.href=item.mediaUrl;link.target="_blank";link.rel="noopener noreferrer";link.textContent=item.type==="video"?"فتح الفيديو":"فتح الصورة";row.append(link);}list.append(row);});modal.append(card);modal.addEventListener("click",e=>{if(e.target===modal)modal.remove();});document.body.append(modal);}
function plus2PreviewProfile(){const name=$("displayName")?.value||"مستخدم",bio=$("userBio")?.value||"",status=$("profileStatus")?.value||"",img=$("avatarPreview");let modal=$("plus2ProfilePreviewModal");if(!modal){modal=document.createElement("div");modal.id="plus2ProfilePreviewModal";modal.className="plus2-modal";modal.innerHTML='<section><button type="button" class="plus2-modal-close">✕</button><h3>معاينة الملف الشخصي</h3><div class="plus2-preview-avatar"></div><strong class="plus2-preview-name"></strong><p class="plus2-preview-bio"></p><small class="plus2-preview-status"></small></section>';document.body.append(modal);modal.querySelector(".plus2-modal-close").addEventListener("click",()=>modal.remove());modal.addEventListener("click",e=>{if(e.target===modal)modal.remove();});}modal.querySelector(".plus2-preview-name").textContent=name;modal.querySelector(".plus2-preview-bio").textContent=bio;modal.querySelector(".plus2-preview-status").textContent=status;const avatarBox=modal.querySelector(".plus2-preview-avatar");avatarBox.replaceChildren();if(img&&!img.hidden&&img.src){const picture=document.createElement("img");picture.src=img.src;picture.alt="صورة الحساب";avatarBox.append(picture);}else avatarBox.textContent="BLACK";}
["displayName","userBio","profileStatus"].forEach(id=>$(id)?.addEventListener("input",()=>{plus2EnsureProfileUI();}));
$("profileScreen")?.addEventListener("click",e=>{if(plusEnabled("privacyConfirmProfileSave")&&e.target.closest("#saveProfileBtn")){if(!confirm("هل تريد حفظ تغييرات الملف الشخصي؟")){e.preventDefault();e.stopImmediatePropagation();}}},true);

// Privacy timers use the existing local PIN lock; idle sign-out is an opt-in separate safeguard.
let plus2IdleLockTimer=null,plus2IdleSignOutTimer=null;
function plus2ResetIdleTimers(){clearTimeout(plus2IdleLockTimer);clearTimeout(plus2IdleSignOutTimer);if(plusEnabled("privacyIdleLock")&&plusEnabled("privacyAppLock"))plus2IdleLockTimer=setTimeout(()=>lockPlusApp(),5*60000);if(plusEnabled("privacyIdleSignOut"))plus2IdleSignOutTimer=setTimeout(()=>{toast("تم تسجيل الخروج بعد فترة خمول طويلة");signOut(auth).catch(e=>console.warn("Idle signout:",e));},30*60000);}
["pointerdown","keydown","touchstart","mousemove"].forEach(evt=>document.addEventListener(evt,plus2ResetIdleTimers,{passive:true}));
plus2ResetIdleTimers();
document.addEventListener("visibilitychange",()=>{document.body.classList.toggle("plus2-blurred-private",document.hidden&&plusEnabled("privacyBlurComposer"));if(document.hidden)$("messageInput")?.blur();});
$("backBtn")?.addEventListener("click",()=>{if(plusEnabled("privacyClearSearchOnExit")){if($("localChatFilter"))$("localChatFilter").value="";if($("chatToolsSearch"))$("chatToolsSearch").value="";filterLoadedMessages("");}},{capture:true});

// Notification extensions wrap the existing notification gate rather than bypassing it.
let plus2TitleCount=0,plus2StoryCount=0,plus2ToastQueue=[],plus2ToastBusy=false;

document.addEventListener("click",e=>{if(!(plusEnabled("privacyExternalLinkWarning")||plusEnabled("msgExternalLinkConfirm")))return;const a=e.target?.closest?.("a[href]");if(!a)return;let u;try{u=new URL(a.href,location.href);}catch{return;}if(u.origin===location.origin)return;if(!confirm(`فتح رابط خارجي؟\n${u.href}`)){e.preventDefault();e.stopImmediatePropagation();}else e.__plus2ExternalConfirmed=true;},true);
function plus2QueueToast(text){plus2ToastQueue.push(text);if(plus2ToastBusy)return;plus2ToastBusy=true;const next=()=>{const msg=plus2ToastQueue.shift();if(!msg){plus2ToastBusy=false;return;}toast(msg);setTimeout(next,2200);};next();}
const plus2OriginalNotify=notifyIncomingMessage;
notifyIncomingMessage=function(message,conversationId,kind="private"){
  if(plusEnabled("notifyKeywordFilter")){const words=plus2Read("keywords",[]);if(Array.isArray(words)&&words.length&&!words.some(w=>String(message?.text||"").toLocaleLowerCase().includes(w)))return;}
  if(plusEnabled("notifyMentionsOnly")&&kind==="group"){const name=String(currentUser?.displayName||"").trim().toLocaleLowerCase(),text=String(message?.text||"").toLocaleLowerCase();if(!name||(!text.includes(`@${name}`)&&!text.includes(name)))return;}
  if(plus2List("mutedChats").includes(String(conversationId||""))||plus2List("mutedGroups").includes(String(conversationId||"")))return;
  if(plusEnabled("notifyTitleCount")&&!document.hasFocus()){plus2TitleCount++;document.title=`(${plus2TitleCount}) BLACK CHAT`;}
  const originalName=message?.senderName;if(!plusEnabled("notifyShowSender")&&message)message={...message,senderName:"رسالة جديدة"};
  if(plusEnabled("notifyQueue")&&plusEnabled("notifyInApp")){const before=window.__blackPlus2LastToastAt||0;if(Date.now()-before<1500){plus2QueueToast(`رسالة جديدة في ${kind==="group"?"جروب":"محادثة"}`);}window.__blackPlus2LastToastAt=Date.now();}
  if(plusEnabled("notifyVibrationPattern")&&navigator.vibrate){try{navigator.vibrate([160,60,160,60,260]);}catch{}}
  if(plusEnabled("notifyDesktopOnlyWhenAway")&&document.hasFocus()){const save=blackPlusState.notifyDesktop;blackPlusState.notifyDesktop=false;try{return plus2OriginalNotify(message,conversationId,kind);}finally{blackPlusState.notifyDesktop=save;}}
  return plus2OriginalNotify(message,conversationId,kind);
};
document.addEventListener("visibilitychange",()=>{if(!document.hidden){plus2TitleCount=0;document.title="BLACK CHAT";}});

// Accessibility presentation plus quick scroll buttons.
function plus2EnsureScrollButtons(){const host=$("chatScreen");if(!host)return;let bar=$("plus2ScrollButtons");if(!plusEnabled("accessScrollButtons")){bar?.remove();return;}if(!bar){bar=document.createElement("div");bar.id="plus2ScrollButtons";bar.className="plus2-scroll-buttons";bar.innerHTML='<button type="button" data-scroll="top" aria-label="أعلى الرسائل">↑</button><button type="button" data-scroll="bottom" aria-label="آخر الرسائل">↓</button>';host.append(bar);bar.addEventListener("click",e=>{const b=e.target.closest("[data-scroll]");if(!b)return;const m=$("messages");m?.scrollTo({top:b.dataset.scroll==="top"?0:m.scrollHeight,behavior:"smooth"});});}bar.hidden=false;}
$("chatScreen")?.addEventListener("click",e=>{const b=e.target.closest("[data-plus2-mention]");if(b&&$("messageInput")){const input=$("messageInput");input.value=(input.value?input.value+" ":"")+"@";input.focus();input.dispatchEvent(new Event("input",{bubbles:true}));}});

// Actions in the feature page are explicit operations, not cosmetic switches.
async function plus2RunAction(id){
  const result=$("blackPlusActionResult");
  if(id==="profileExportCard"){
    const data={name:$ ("displayName")?.value||currentUser?.displayName||"",bio:$ ("userBio")?.value||"",status:$ ("profileStatus")?.value||"",userCode:$ ("profileUserCode")?.textContent||$ ("myUserCode")?.textContent||"",exportedAt:new Date().toISOString()};
    plusDownload("BLACK_CHAT_PROFILE_CARD.json",data);showPlusResult("تم تنزيل بطاقة ملفك الشخصي.");return true;
  }
  if(id==="dataExportCurrentChat"){
    if(!currentConversation)throw new Error("افتح محادثة أولًا");
    const messages=Array.from($("messages")?.querySelectorAll(".message")||[]).map(n=>({sender:n.querySelector(".message-sender")?.textContent||"",text:n.querySelector(".message-text")?.textContent||"",media:n.querySelector(".message-media")?.getAttribute("src")||n.querySelector(".message-file-link")?.href||"",messageId:n.dataset.messageId||""}));
    plusDownload("BLACK_CHAT_CURRENT_CONVERSATION.json",{conversation:currentConversation,messages,exportedAt:new Date().toISOString()});showPlusResult(`تم تصدير ${messages.length} رسالة محمّلة من المحادثة الحالية.`);return true;
  }
  if(id==="dataExportProfileCard"){
    const data={displayName:currentUser?.displayName||$("displayName")?.value||"",bio:$ ("userBio")?.value||"",status:$ ("profileStatus")?.value||"",userCode:$ ("profileUserCode")?.textContent||"",exportedAt:new Date().toISOString()};plusDownload("BLACK_CHAT_PROFILE.txt",Object.entries(data).map(([k,v])=>`${k}: ${v}`).join("\n"),"text/plain;charset=utf-8");showPlusResult("تم تنزيل ملف بيانات الحساب النصي.");return true;
  }
  if(id==="dataBackupDrafts"){
    const drafts={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i)||"";if(k.includes(plus2CurrentUid())&&(k.includes("draft")||k.includes("Draft")))drafts[k]=localStorage.getItem(k);}plusDownload("BLACK_CHAT_DRAFTS_BACKUP.json",{createdAt:new Date().toISOString(),drafts});showPlusResult(`تمت تعبئة نسخة احتياطية تضم ${Object.keys(drafts).length} عنصر مسودة محلي.`);return true;
  }
  if(id==="dataImportPlusSettings"){
    const file=document.createElement("input");file.type="file";file.accept="application/json,.json";file.addEventListener("change",async()=>{
      const f=file.files?.[0];if(!f)return;
      try{
        const payload=JSON.parse(await f.text());
        const source=payload.features||payload.settings||payload;
        if(!source||typeof source!=="object"||Array.isArray(source))throw new Error("بنية الملف غير صالحة");
        const allowed=new Set(BLACK_PLUS_FEATURES.map(x=>x.id));let count=0;
        for(const [k,v] of Object.entries(source)){if(allowed.has(k)&&typeof v==="boolean"){blackPlusState[k]=v;count++;}}
        let listCount=0;
        if(payload.lists&&typeof payload.lists==="object"&&!Array.isArray(payload.lists)){
          for(const k of ["favorites","archived","mutedGroups"]){if(Array.isArray(payload.lists[k])){blackPlusLists[k]=[...new Set(payload.lists[k].filter(x=>typeof x==="string").slice(0,2000))];listCount+=blackPlusLists[k].length;}}
          savePlusLists();
        }
        if(payload.quietHours&&typeof payload.quietHours==="object"){
          const validTime=v=>typeof v==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
          if(validTime(payload.quietHours.start))localStorage.setItem(`black_plus_quiet_start_${currentUser?.uid||"guest"}`,payload.quietHours.start);
          if(validTime(payload.quietHours.end))localStorage.setItem(`black_plus_quiet_end_${currentUser?.uid||"guest"}`,payload.quietHours.end);
        }
        savePlusState();syncPlusQuietInputs();applyPlusFeatures();renderPlusGrid();
        showPlusResult(`تم استيراد ${count} إعدادًا و${listCount} عنصرًا من القوائم المحلية. لم يتم استيراد كلمات مرور أو مفاتيح API.`);
      }catch(e){showPlusResult("فشل استيراد الإعدادات: "+e.message);}
    });file.click();return true;
  }
  if(id==="dataConversationStats"){
    if(!currentConversation)throw new Error("افتح محادثة أولًا");const nodes=Array.from($("messages")?.querySelectorAll(":scope > .message")||[]),texts=nodes.map(n=>n.querySelector(".message-text")?.textContent||""),words=texts.join(" ").trim().split(/\s+/).filter(Boolean).length,media=nodes.filter(n=>n.querySelector(".message-media,.message-file-link")).length;showPlusResult(`إحصائيات الرسائل المحمّلة\nعدد الرسائل: ${nodes.length}\nالكلمات: ${words}\nالوسائط والملفات: ${media}\nرسائلك: ${nodes.filter(n=>n.classList.contains("sent")).length}\nرسائل الطرف الآخر: ${nodes.filter(n=>n.classList.contains("received")).length}`);return true;
  }
  if(id==="dataClearActivityLog"){
    if(!confirm("مسح سجل نشاط BLACK PLUS المحلي فقط؟"))return true;localStorage.removeItem(`black_plus_log_${plus2CurrentUid()}`);showPlusResult("تم مسح سجل النشاط المحلي فقط.");return true;
  }
  if(id==="dataShareApp"){
    const shared=await plus2Share({title:"BLACK CHAT",text:"جرّب BLACK CHAT",url:location.href},location.href);if(shared)showPlusResult("تم فتح المشاركة أو نسخ رابط التطبيق.");else showPlusResult("تم إلغاء المشاركة.");return true;
  }
  if(id==="dataExportGroups"){
    const groups=blackPlusLastGroups||{};const list=Object.entries(groups).filter(([,g])=>g?.members?.[currentUser?.uid]).map(([id,g])=>({id,name:g.name||g.groupName||"جروب",description:g.description||"",membersCount:Object.keys(g.members||{}).length}));plusDownload("BLACK_CHAT_GROUPS.json",{exportedAt:new Date().toISOString(),groups:list});showPlusResult(`تم تصدير ${list.length} جروب من البيانات المتاحة حاليًا.`);return true;
  }
  if(id==="dataStorageReport"){
    let usage=null,quota=null;try{const e=await navigator.storage?.estimate?.();usage=e?.usage;quota=e?.quota;}catch{}let bytes=0;for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i)||"";bytes+=(k.length+(localStorage.getItem(k)||"").length)*2;}const report=`BLACK CHAT STORAGE REPORT\nLocalStorage estimate: ${(bytes/1024).toFixed(1)} KB\nOrigin storage used: ${usage==null?"not available":(usage/1048576).toFixed(2)+" MB"}\nOrigin quota: ${quota==null?"not available":(quota/1048576).toFixed(2)+" MB"}\nLocalStorage items: ${localStorage.length}\nGenerated: ${new Date().toISOString()}`;plusDownload("BLACK_CHAT_STORAGE_REPORT.txt",report,"text/plain;charset=utf-8");showPlusResult(report);return true;
  }
  if(id==="dataDiagnosticReport"){
    const required=["authScreen","mainScreen","chatScreen","messages","messageInput","sendMessageBtn","callOverlay","blackHubScreen","blackAiScreen","blackPlusScreen","blackPlusGrid"];
    const missing=required.filter(x=>!$(x));const report=["BLACK CHAT DIAGNOSTIC REPORT",`Date: ${new Date().toISOString()}`,`Signed in: ${!!auth.currentUser}`,`Firebase URL configured: ${!!firebaseConfig.databaseURL}`,`WebRTC: ${typeof RTCPeerConnection!=="undefined"}`,`Camera/mic API: ${!!navigator.mediaDevices?.getUserMedia}`,`Notifications: ${"Notification" in window?Notification.permission:"unsupported"}`,`Speech synthesis: ${!!window.speechSynthesis}`,`BLACK PLUS features: ${BLACK_PLUS_FEATURES.length}`,`BLACK HUB apps: ${document.querySelectorAll("[data-hub-tool]").length||"rendered on open"}`,`Missing required elements: ${missing.join(", ")||"none"}`].join("\n");plusDownload("BLACK_CHAT_DIAGNOSTICS.txt",report,"text/plain;charset=utf-8");showPlusResult(report);return true;
  }
  return false;
}
const plus2OriginalRunPlusAction=runPlusAction;
runPlusAction=async function(id){if(BLACK_PLUS_EXTRA_FEATURES.some(f=>f.id===id&&f.type==="action")){try{await plus2RunAction(id);}catch(e){showPlusResult("تعذر تنفيذ العملية: "+(e?.message||e));}return;}return plus2OriginalRunPlusAction(id);};

// Visibility and layout preferences for the second 100 features.
function plus2EnsureMentionHelper(){const tools=$("chatScreen")?.querySelector(".message-tools");if(!tools)return;let button=$("plus2MentionBtn");if(plusEnabled("groupMentionHelper")){if(!button){button=document.createElement("button");button.id="plus2MentionBtn";button.type="button";button.textContent="@";button.title="إدراج إشارة";button.addEventListener("click",()=>{const input=$("messageInput");if(input){input.value=(input.value?input.value+" ":"")+"@";input.focus();input.dispatchEvent(new Event("input",{bubbles:true}));}});tools.insertBefore(button,$("messageInput"));}}else button?.remove();if(button)button.hidden=currentConversation?.type!=="group";}
function plus2ApplyUI(){
  plus2ApplyMessageUI();plus2EnsureCallControls();plus2EnsureProfileUI();plus2EnsureScrollButtons();plus2EnsureMentionHelper();if(plusEnabled("callMicMeter")&&localCallStream)plus2StartMicMeter(localCallStream);
  document.documentElement.classList.toggle("plus2-blurred-private",document.hidden&&plusEnabled("privacyBlurComposer"));
  if($("localCallVideo"))$("localCallVideo").style.transform=plusEnabled("callMirrorPreview")?"scaleX(-1)":"";
}
const plus2OriginalApplyFeatures=applyPlusFeatures;
applyPlusFeatures=function(){plus2OriginalApplyFeatures();plus2ApplyUI();};


const plus2OriginalToggleFeature=plusToggleFeature;
plusToggleFeature=function(id,value){
  if(id==="notifyKeywordFilter"&&value){const raw=prompt("اكتب الكلمات المهمة مفصولة بفاصلة:",plus2List("keywords").join(", "));if(raw===null)value=false;else{const words=String(raw).split(/[،,]/).map(x=>x.trim().toLocaleLowerCase()).filter(Boolean);plus2Write("keywords",words);if(!words.length)value=false;}}
  const result=plus2OriginalToggleFeature(id,value);
  if(["chatPinTop","chatLocalRename","chatPrivateNotes","chatColorLabels","chatUnreadFirst","chatHideMuted","chatReminders","chatCopyConversationId","chatShareContactCard","chatManualUnreadMark","notifyPerChatMute"].includes(id)&&currentUser)renderChats(blackPlusLastChats).catch(e=>console.warn("BLACK PLUS chat refresh:",e));
  if(["groupPinTop","groupLocalRename","groupPrivateNotes","groupColorLabels","groupHideMuted","groupCopyIdentifier","groupShareCode","groupReminders","groupQuickSearch"].includes(id))renderGroups(blackPlusLastGroups);
  if(["storyHideViewed","notifyStoryCount"].includes(id))renderStories(plus2LastStories);
  if(id.startsWith("story")&&activeStory)plus2RenderStoryActions();
  if(id==="privacyIdleLock"||id==="privacyIdleSignOut")plus2ResetIdleTimers();
  if(id==="groupMentionHelper")plus2EnsureMentionHelper();
  plus2ApplyUI();return result;
};
const plus2OriginalOpenChat=openChat;
openChat=async function(...args){const result=await plus2OriginalOpenChat(...args);plus2EnsureMentionHelper();if(plusEnabled("accessFocusComposer"))setTimeout(()=>$ ("messageInput")?.focus(),80);return result;};
const plus2OriginalOpenGroup=openGroup;
openGroup=function(...args){const result=plus2OriginalOpenGroup(...args);plus2EnsureMentionHelper();if(plusEnabled("accessFocusComposer"))setTimeout(()=>$ ("messageInput")?.focus(),80);return result;};

// Premium feature access. This is a local UI entitlement only; real payments require server-side verification.
const BLACK_PREMIUM_DEV_HASH = "14d827841c8285cbaa8a1246764781ff8e17bbdad99ac39b6500599682574c65";
const BLACK_PREMIUM_SESSION_KEY = "black_chat_dev_premium_session_v1";
let blackPremiumDeveloperUnlocked = false;
try { blackPremiumDeveloperUnlocked = sessionStorage.getItem(BLACK_PREMIUM_SESSION_KEY) === "active"; } catch {}
function premiumSetStatus(){
  const el=$("premiumAccessStatus");
  if(el)el.textContent=blackPremiumDeveloperUnlocked?"✓ صلاحية المطوّر مفعّلة — كل مميزات Premium متاحة":"🔒 ${BLACK_PLUS_PREMIUM_FEATURES.length} ميزة Premium مقفولة للمستخدمين";
  document.documentElement.classList.toggle("premium-dev-unlocked",blackPremiumDeveloperUnlocked);
}
function premiumOpenPanel(){const p=$("premiumDeveloperPanel");if(p)p.hidden=false;$("premiumDeveloperCode")?.focus();}
function premiumClosePanel(){const p=$("premiumDeveloperPanel");if(p)p.hidden=true;}
async function premiumUnlockDeveloper(){
  const input=$("premiumDeveloperCode"),msg=$("premiumDeveloperMessage"),code=String(input?.value||"").trim();
  if(!code){if(msg)msg.textContent="اكتب كود المطوّر أولًا.";return;}
  try{
    if(!crypto?.subtle)throw new Error("المتصفح يحتاج HTTPS لدعم التحقق الآمن.");
    const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(code));
    const hash=[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("");
    if(hash!==BLACK_PREMIUM_DEV_HASH){if(msg)msg.textContent="الكود غير صحيح.";if(input){input.value="";input.focus();}return;}
    blackPremiumDeveloperUnlocked=true;
    try{sessionStorage.setItem(BLACK_PREMIUM_SESSION_KEY,"active");}catch{}
    premiumSetStatus();premiumClosePanel();renderPlusGrid();applyPlusFeatures();
    if(msg)msg.textContent="تم فتح مميزات المطوّر لهذه الجلسة.";
    toast(`تم تفعيل صلاحية المطوّر وفتح ${BLACK_PLUS_PREMIUM_FEATURES.length} ميزة Premium.`);
  }catch(e){if(msg)msg.textContent=e.message||"تعذر التحقق من الكود.";}
}
function premiumLockDeveloper(){
  blackPremiumDeveloperUnlocked=false;
  try{sessionStorage.removeItem(BLACK_PREMIUM_SESSION_KEY);}catch{}
  premiumSetStatus();renderPlusGrid();applyPlusFeatures();toast("تم قفل مميزات Premium.");
}
const premiumBaseRenderPlusGrid=renderPlusGrid;
renderPlusGrid=function(){
  premiumBaseRenderPlusGrid();
  for(const f of BLACK_PLUS_PREMIUM_FEATURES){
    const card=document.querySelector(`[data-plus-feature="${f.id}"]`);if(!card)continue;
    const control=card.querySelector(".plus-feature-control");if(!control)continue;
    const tag=document.createElement("span");tag.className="premium-tag";tag.textContent=blackPremiumDeveloperUnlocked?"PREMIUM مفتوح":"PREMIUM";
    card.querySelector(".plus-feature-copy strong")?.append(tag);
    if(!blackPremiumDeveloperUnlocked){
      card.classList.add("premium-locked");
      control.replaceChildren();
      const lock=document.createElement("button");lock.type="button";lock.className="premium-lock-btn";lock.textContent="🔒 ميزة مدفوعة";lock.addEventListener("click",premiumOpenPanel);
      const note=document.createElement("small");note.textContent="تحتاج اشتراكًا أو صلاحية المطوّر";control.append(note,lock);
    }
  }
  premiumSetStatus();
};
const premiumBaseToggleFeature=plusToggleFeature;
plusToggleFeature=function(id,value){
  if(BLACK_PLUS_PREMIUM_FEATURES.some(f=>f.id===id)&&!blackPremiumDeveloperUnlocked){premiumOpenPanel();toast("الميزة دي Premium ومقفولة حاليًا.");return;}
  return premiumBaseToggleFeature(id,value);
};
function applyPremiumFeatureEffects(){
  const root=document.documentElement;
  for(const effect of ["font-lg","font-bold","wide","round","soft-shadow","roomy","compact","contrast","soft","no-motion","border","padding","muted","focus","glass","lift","letter","dense","large-hit","underline"])root.classList.remove(`premium-effect-${effect}`);
  if(!blackPremiumDeveloperUnlocked)return;
  const enabled=BLACK_PLUS_PREMIUM_FEATURES.filter(f=>plusEnabled(f.id));
  enabled.forEach(f=>root.classList.add(`premium-effect-${f.effect}`));
}
const premiumBaseApplyFeatures=applyPlusFeatures;
applyPlusFeatures=function(){premiumBaseApplyFeatures();applyPremiumFeatureEffects();};
$("premiumDeveloperOpen")?.addEventListener("click",premiumOpenPanel);
$("premiumDeveloperClose")?.addEventListener("click",premiumClosePanel);
$("premiumDeveloperUnlock")?.addEventListener("click",premiumUnlockDeveloper);
$("premiumDeveloperCode")?.addEventListener("keydown",e=>{if(e.key==="Enter")premiumUnlockDeveloper();});
// Do not retain developer access when the app session is closed.
window.addEventListener("pagehide",()=>{try{sessionStorage.removeItem(BLACK_PREMIUM_SESSION_KEY);}catch{}});

// The five levels of each new visual control are mutually exclusive.
const black700BaseToggleFeature = plusToggleFeature;
plusToggleFeature = function(id, value) {
  const match = /^(free700[A-Za-z]+|premium700[A-Za-z]+)(\d{2})(\d)$/.exec(String(id));
  if (match && value && (!id.startsWith("premium700") || blackPremiumDeveloperUnlocked)) {
    for (const feature of BLACK_PLUS_700_PREMIUM_FEATURES) {
      const other = /^(free700[A-Za-z]+|premium700[A-Za-z]+)(\d{2})(\d)$/.exec(feature.id);
      if (other && other[1] === match[1] && other[2] === match[2] && feature.id !== id) blackPlusState[feature.id] = false;
    }
    savePlusState();
  }
  return black700BaseToggleFeature(id, value);
};

// Ensure each newly added feature starts disabled unless the user turns it on.
loadPlusState();renderPlusGrid();applyPlusFeatures();



/* =========================================================
   BLACK CHAT — FINAL RELIABILITY / CHAT UX PATCH
   Keeps the existing Firebase project, authentication,
   database paths, message paths, call paths and Cloudinary.
========================================================= */

// ---------- 1) Reliable presence: lastSeen changes on disconnect, not on connect ----------
let blackFixOnlineHandler = null;
let blackFixOfflineHandler = null;
const blackFixPreviousStartPresence = startPresence;
startPresence = async function(user) {
  if (!user) return;
  const uid = user.uid;
  const presenceRef = ref(database, `presence/${uid}`);
  const ghostEnabled = () => localStorage.getItem("black_chat_ghost_mode") === "yes" ||
    (typeof plusEnabled === "function" && plusEnabled("privacyGhostDefault"));

  if (typeof stopPresenceInfo === "function") stopPresenceInfo();
  if (presenceVisibilityHandler) document.removeEventListener("visibilitychange", presenceVisibilityHandler);

  const publishNetworkState = connected => {
    const dot = $("networkStatusDot");
    if (!dot) return;
    dot.style.background = connected ? "#20d878" : "#e34b4b";
    dot.style.boxShadow = connected ? "0 0 8px #20d87888" : "0 0 8px #e34b4b88";
    dot.title = connected ? "متصل بالإنترنت" : "غير متصل بالإنترنت";
  };

  const setOnline = async () => {
    if (auth.currentUser?.uid !== uid) return;
    const ghost = ghostEnabled();
    try {
      // Register the disconnect write before marking the user online.
      await onDisconnect(presenceRef).update({
        connected: false,
        lastSeen: serverTimestamp()
      });
      await update(presenceRef, { connected: true, ghost });
    } catch (error) {
      console.warn("Presence online update:", error);
    }
  };

  const setOffline = () => {
    if (auth.currentUser?.uid !== uid) return;
    const ghost = ghostEnabled();
    update(presenceRef, {
      connected: false,
      ghost,
      ...(ghost ? {} : { lastSeen: serverTimestamp() })
    }).catch(error => console.warn("Presence offline update:", error));
  };

  presenceVisibilityHandler = () => {
    if (document.visibilityState === "visible") setOnline();
    else setOffline();
  };
  document.addEventListener("visibilitychange", presenceVisibilityHandler);
  if (blackFixOnlineHandler) window.removeEventListener("online", blackFixOnlineHandler);
  if (blackFixOfflineHandler) window.removeEventListener("offline", blackFixOfflineHandler);
  blackFixOnlineHandler = setOnline;
  blackFixOfflineHandler = setOffline;
  window.addEventListener("online", blackFixOnlineHandler);
  window.addEventListener("offline", blackFixOfflineHandler);

  stopPresenceInfo = onValue(ref(database, ".info/connected"), snap => {
    const connected = snap.val() === true;
    publishNetworkState(connected);
    if (connected) setOnline();
  }, error => console.warn("Presence connection listener:", error));
};

// ---------- 2) IndexedDB cache for private and group messages ----------
const BLACK_CHAT_CACHE_DB = "black-chat-message-cache-v1";
let blackFixDbPromise = null;
function blackFixOpenCacheDb() {
  if (!window.indexedDB) return Promise.resolve(null);
  if (blackFixDbPromise) return blackFixDbPromise;
  blackFixDbPromise = new Promise(resolve => {
    try {
      const request = indexedDB.open(BLACK_CHAT_CACHE_DB, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("threads")) db.createObjectStore("threads", { keyPath: "key" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
  return blackFixDbPromise;
}
function blackFixCacheKey(type, id) { return `${currentUser?.uid || "guest"}|${type}|${id}`; }
async function blackFixReadThreadCache(key) {
  const db = await blackFixOpenCacheDb();
  if (!db) return {};
  return new Promise(resolve => {
    try {
      const request = db.transaction("threads", "readonly").objectStore("threads").get(key);
      request.onsuccess = () => resolve(request.result?.messages || {});
      request.onerror = () => resolve({});
    } catch { resolve({}); }
  });
}
async function blackFixWriteThreadCache(key, messages) {
  const db = await blackFixOpenCacheDb();
  if (!db) return;
  const entries = Object.entries(messages || {}).filter(([, value]) => value && typeof value === "object")
    .sort((a, b) => Number(a[1].createdAt || 0) - Number(b[1].createdAt || 0) || a[0].localeCompare(b[0]))
    .slice(-400);
  const trimmed = Object.fromEntries(entries);
  return new Promise(resolve => {
    try {
      const tx = db.transaction("threads", "readwrite");
      tx.objectStore("threads").put({ key, messages: trimmed, savedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch { resolve(); }
  });
}
function blackFixCachedListener(type, id, starter, callback) {
  let active = true;
  let live = {};
  let cached = {};
  let gotLive = false;
  const key = blackFixCacheKey(type, id);
  const publish = () => {
    if (!active) return;
    const combined = { ...cached, ...live };
    callback(combined);
  };
  const stopLive = starter(data => {
    live = data || {};
    gotLive = true;
    publish();
    blackFixWriteThreadCache(key, { ...cached, ...live }).catch(() => {});
  });
  blackFixReadThreadCache(key).then(saved => {
    if (!active || !saved || !Object.keys(saved).length) return;
    cached = saved;
    publish();
    if (gotLive) blackFixWriteThreadCache(key, { ...cached, ...live }).catch(() => {});
  }).catch(() => {});
  const stop = () => { active = false; try { stopLive(); } catch {} };
  if (typeof stopLive.loadOlder === "function") stop.loadOlder = (...args) => stopLive.loadOlder(...args);
  Object.defineProperties(stop, {
    hasMore: { get: () => !!stopLive.hasMore },
    loadingOlder: { get: () => !!stopLive.loadingOlder }
  });
  return stop;
}
const blackFixOriginalListenMessages = listenMessages;
listenMessages = function(chatId, callback) {
  return blackFixCachedListener("private", chatId, cb => blackFixOriginalListenMessages(chatId, cb), callback);
};
const blackFixOriginalListenGroupMessages = listenGroupMessages;
listenGroupMessages = function(groupId, callback) {
  return blackFixCachedListener("group", groupId, cb => blackFixOriginalListenGroupMessages(groupId, cb), callback);
};

// ---------- 3) Small WhatsApp-style message bubbles + hidden long-press reaction menu ----------
let blackFixLongPressTimer = 0;
let blackFixLongPressTarget = null;
let blackFixActiveReply = null;
let blackFixLiveMessages = Object.create(null);
const blackFixPendingMessages = new Map();
const blackFixPendingAliases = new Map();
const blackFixLastSendAt = new Map();
function blackFixConversationKey(conversation = currentConversation) {
  return conversation ? `${conversation.type}:${conversation.id}` : "none";
}
function blackFixPendingFor(key) {
  if (!blackFixPendingMessages.has(key)) blackFixPendingMessages.set(key, Object.create(null));
  return blackFixPendingMessages.get(key);
}
function blackFixAliasesFor(key) {
  if (!blackFixPendingAliases.has(key)) blackFixPendingAliases.set(key, new Map());
  return blackFixPendingAliases.get(key);
}
function blackFixReleasePendingObject(message) {
  const src = message?.mediaUrl || "";
  if (src.startsWith("blob:")) { try { URL.revokeObjectURL(src); } catch {} }
}
function blackFixRenderCurrent() {
  const key = blackFixConversationKey();
  renderMessages(blackFixLiveMessages[key] || {});
}
function blackFixReplyPreview() {
  const tools = $("chatScreen")?.querySelector(".message-tools");
  if (!tools) return;
  let panel = $("blackReplyPreview");
  if (!blackFixActiveReply) { panel?.remove(); return; }
  if (!panel) {
    panel = document.createElement("div");
    panel.id = "blackReplyPreview";
    panel.className = "black-reply-preview";
    tools.insertAdjacentElement("beforebegin", panel);
  }
  panel.replaceChildren();
  const copy = document.createElement("div");
  const title = document.createElement("strong");
  title.textContent = `رد على ${blackFixActiveReply.senderName || "مستخدم"}`;
  const body = document.createElement("small");
  body.textContent = blackFixActiveReply.text || "مرفق";
  copy.append(title, body);
  const close = document.createElement("button");
  close.type = "button"; close.textContent = "✕"; close.title = "إلغاء الرد";
  close.addEventListener("click", () => { blackFixActiveReply = null; blackFixReplyPreview(); });
  panel.append(copy, close);
}
function blackFixReplyFromNode(node) {
  const message = node?.__blackMessageData || {};
  const previewText = message.text || (message.type === "audio" ? "🎙️ رسالة صوتية" : message.type === "image" ? "📷 صورة" : message.type === "video" ? "🎥 فيديو" : message.fileName ? `📎 ${message.fileName}` : "مرفق");
  blackFixActiveReply = {
    messageId: node?.dataset.messageId || "",
    senderId: message.senderId || "",
    senderName: message.senderName || (message.senderId === currentUser?.uid ? "أنت" : "مستخدم"),
    text: String(previewText).replace(/\s+/g, " ").slice(0, 280),
    type: message.type || "text"
  };
  blackFixReplyPreview();
  $("messageInput")?.focus();
}

// Swipe left OR right on a bubble to trigger the same reply state used by the reply menu.
(function installBlackChatSwipeReply(){
  const host=$("messages"); if(!host)return;
  let gesture=null;
  host.addEventListener("pointerdown",event=>{
    const node=event.target.closest(".message[data-message-id]");
    if(!node||event.target.closest("button,a,input,textarea,audio,video,select"))return;
    if(event.pointerType==="mouse"&&event.button!==0)return;
    gesture={x:event.clientX,y:event.clientY,pointerId:event.pointerId,node};
  },{passive:true});
  document.addEventListener("pointerup",event=>{
    if(!gesture||gesture.pointerId!==event.pointerId)return;
    const active=gesture;gesture=null;
    const dx=event.clientX-active.x,dy=event.clientY-active.y;
    if(Math.abs(dx)<52||Math.abs(dx)<Math.abs(dy)*1.25)return;
    if(!active.node?.isConnected||!active.node.dataset.messageId)return;
    blackFixReplyFromNode(active.node);
    active.node.classList.add("message-reply-armed");
    setTimeout(()=>active.node?.classList.remove("message-reply-armed"),450);
    try{navigator.vibrate?.(12);}catch{}
  },{passive:true});
  document.addEventListener("pointercancel",()=>{gesture=null;},{passive:true});
})();

function blackFixOpenReactionMenu(node) {
  if (!node || !$("messages")?.contains(node)) return;
  document.querySelectorAll(".black-longpress-menu").forEach(menu => { if (menu.parentElement !== node) menu.remove(); });
  let menu = node.querySelector(".black-longpress-menu");
  if (!menu) {
    menu = document.createElement("div");
    menu.className = "black-longpress-menu";
    const emojis = document.createElement("div"); emojis.className = "black-longpress-emojis";
    ["❤️", "😂", "👍", "🔥", "😍", "😢", "👏", "😮"].forEach(emoji => {
      const button = document.createElement("button"); button.type = "button"; button.textContent = emoji;
      button.addEventListener("click", async event => {
        event.preventDefault(); event.stopPropagation();
        const messageId = node.dataset.messageId; const conversation = currentConversation;
        if (!messageId || !conversation || !currentUser) return;
        const root = conversation.type === "group" ? "groupMessages" : "messages";
        const mineRef = ref(database, `${root}/${conversation.id}/${messageId}/reactions/${currentUser.uid}`);
        try {
          const snap = await get(mineRef);
          if (snap.exists() && snap.val() === emoji) await remove(mineRef);
          else await set(mineRef, emoji);
          menu.remove();
        } catch (error) { toast("تعذر حفظ التفاعل: " + error.message); }
      });
      emojis.appendChild(button);
    });
    const actions = document.createElement("div"); actions.className = "black-longpress-actions";
    const reply = document.createElement("button"); reply.type = "button"; reply.textContent = "↩ رد / اقتباس";
    reply.addEventListener("click", event => { event.stopPropagation(); blackFixReplyFromNode(node); menu.remove(); });
    const copy = document.createElement("button"); copy.type = "button"; copy.textContent = "نسخ";
    copy.addEventListener("click", async event => {
      event.stopPropagation(); const text = node.querySelector(".message-text")?.textContent || node.__blackMessageData?.fileName || "";
      try { await navigator.clipboard.writeText(text); toast("تم نسخ الرسالة"); } catch { toast("تعذر النسخ من المتصفح"); }
      menu.remove();
    });
    actions.append(reply, copy); menu.append(emojis, actions); node.appendChild(menu);
  }
  menu.hidden = false;
  node.classList.add("black-message-menu-open");
  clearTimeout(node.__blackMenuCloseTimer);
  node.__blackMenuCloseTimer = setTimeout(() => { menu.hidden = true; node.classList.remove("black-message-menu-open"); }, 6000);
}
const blackFixPreviousAddMessage = addMessage;
addMessage = function(message, isMine, messageId) {
  blackFixPreviousAddMessage(message, isMine, messageId);
  const node = Array.from($("messages")?.children || []).find(item => item.dataset?.messageId === String(messageId || ""));
  if (!node) return;
  node.__blackMessageData = message || {};
  node.style.position = "relative";
  // The picker and action row must not sit permanently under every message.
  node.querySelector(".message-reactions")?.remove();
  node.querySelector(".message-extra-actions")?.remove();
  const oldQuote = node.querySelector(".black-reply-quote");
  if (message?.replyTo && !oldQuote) {
    const quote = document.createElement("div"); quote.className = "black-reply-quote";
    const who = document.createElement("strong"); who.textContent = message.replyTo.senderName || "مستخدم";
    const text = document.createElement("small"); text.textContent = message.replyTo.text || "مرفق";
    quote.append(who, text);
    quote.title = "الانتقال إلى الرسالة الأصلية";
    quote.addEventListener("click", () => {
      const targetId = String(message.replyTo.messageId || "");
      const original = Array.from($("messages")?.querySelectorAll(".message[data-message-id]") || []).find(item => item.dataset.messageId === targetId);
      if (original) { original.scrollIntoView({behavior:"smooth",block:"center"}); original.classList.add("message-reply-armed"); setTimeout(()=>original.classList.remove("message-reply-armed"),500); }
    });
    const target = node.querySelector(".message-text,.message-media,.message-audio,.message-file-link");
    if (target) node.insertBefore(quote, target); else node.insertBefore(quote, node.firstChild);
  }
  if (message?.__blackPending) {
    const meta = document.createElement("small"); meta.className = "black-pending-label";
    meta.textContent = message.__blackSent ? "✓ تم الإرسال" : "◌ جاري الإرسال";
    node.appendChild(meta);
  }
};
const blackFixPreviousRenderMessages = renderMessages;
renderMessages = function(data) {
  const key = blackFixConversationKey();
  const raw = data || {};
  blackFixLiveMessages[key] = raw;
  const aliases = blackFixAliasesFor(key);
  for (const [localId, serverId] of aliases.entries()) {
    if (Object.prototype.hasOwnProperty.call(raw, serverId)) {
      const pending = blackFixPendingFor(key)[localId];
      blackFixReleasePendingObject(pending);
      delete blackFixPendingFor(key)[localId];
      aliases.delete(localId);
    }
  }
  // Firebase can publish child_added just before set() resolves. Match the
  // optimistic item by sender + content + near timestamp, then collapse it.
  const pendingMap = blackFixPendingFor(key);
  for (const [localId, pending] of Object.entries(pendingMap)) {
    let matchedServerId = aliases.get(localId) || "";
    if (!matchedServerId || !Object.prototype.hasOwnProperty.call(raw, matchedServerId)) {
      matchedServerId = Object.entries(raw).find(([serverId, serverMessage]) => {
        if (!serverMessage || serverMessage.senderId !== pending.senderId || serverMessage.type !== pending.type) return false;
        const nearTime = Math.abs(Number(serverMessage.createdAt || 0) - Number(pending.createdAt || 0));
        if (Number.isFinite(nearTime) && nearTime > 60000) return false;
        if (pending.type === "text") return String(serverMessage.text || "") === String(pending.text || "");
        return String(serverMessage.fileName || "") === String(pending.fileName || "") && Boolean(serverMessage.mediaUrl);
      })?.[0] || "";
    }
    if (matchedServerId && Object.prototype.hasOwnProperty.call(raw, matchedServerId)) {
      blackFixReleasePendingObject(pending);
      delete pendingMap[localId];
      aliases.delete(localId);
    }
  }
  const merged = { ...raw, ...pendingMap };
  blackFixPreviousRenderMessages(merged);
};
function blackFixAddPending(conversation, payload, localId, objectUrl = "") {
  const key = blackFixConversationKey(conversation);
  const pending = { ...payload, createdAt: Date.now(), __blackPending: true, __blackLocalId: localId };
  if (objectUrl) pending.mediaUrl = objectUrl;
  blackFixPendingFor(key)[localId] = pending;
  renderMessages(blackFixLiveMessages[key] || {});
  const box = $("messages"); if (box) box.scrollTop = box.scrollHeight;
  return key;
}
function blackFixMarkPendingSent(key, localId, serverId) {
  const pendingMap = blackFixPendingFor(key);
  if (!pendingMap[localId]) return;
  blackFixAliasesFor(key).set(localId, serverId);
  const raw = blackFixLiveMessages[key] || {};
  if (Object.prototype.hasOwnProperty.call(raw, serverId)) {
    blackFixReleasePendingObject(pendingMap[localId]); delete pendingMap[localId]; renderMessages(raw); return;
  }
  pendingMap[localId].__blackSent = true;
  renderMessages(raw);
  setTimeout(() => {
    if (pendingMap[localId] && blackFixAliasesFor(key).get(localId) === serverId) {
      // Keep a sent bubble visible until the realtime listener catches up.
      renderMessages(blackFixLiveMessages[key] || {});
    }
  }, 8000);
}
function blackFixRemovePending(key, localId) {
  const pending = blackFixPendingFor(key)[localId];
  blackFixReleasePendingObject(pending);
  delete blackFixPendingFor(key)[localId];
  blackFixAliasesFor(key).delete(localId);
  if (blackFixConversationKey() === key) renderMessages(blackFixLiveMessages[key] || {});
}

// Long press (mobile) and right click (desktop) open the reaction picker.
const blackFixMessagesElement = $("messages");
if (blackFixMessagesElement) {
  blackFixMessagesElement.addEventListener("pointerdown", event => {
    const node = event.target.closest(".message[data-message-id]");
    if (!node || event.target.closest("button,a,input,video,audio")) return;
    clearTimeout(blackFixLongPressTimer); blackFixLongPressTarget = node;
    blackFixLongPressTimer = setTimeout(() => { blackFixOpenReactionMenu(node); blackFixLongPressTarget = null; }, 480);
  }, true);
  ["pointerup", "pointercancel", "pointerleave"].forEach(type => blackFixMessagesElement.addEventListener(type, () => { clearTimeout(blackFixLongPressTimer); blackFixLongPressTarget = null; }, true));
  blackFixMessagesElement.addEventListener("contextmenu", event => {
    const node = event.target.closest(".message[data-message-id]");
    if (!node) return;
    event.preventDefault(); blackFixOpenReactionMenu(node);
  });
  blackFixMessagesElement.addEventListener("click", event => {
    if (event.target.closest(".black-longpress-menu")) return;
    document.querySelectorAll(".black-longpress-menu").forEach(menu => { menu.hidden = true; menu.parentElement?.classList.remove("black-message-menu-open"); });
  });
}

// ---------- 4) Replies stored on the existing message record ----------
const blackFixPreviousSendMessage = sendMessage;
sendMessage = function(chatId, text, replyData = null) {
  return blackFixPreviousSendMessage(chatId, text, replyData);
};
const blackFixPreviousSendGroupMessage = sendGroupMessage;
sendGroupMessage = function(groupId, text, replyData = null) {
  return blackFixPreviousSendGroupMessage(groupId, text, replyData);
};

// ---------- 5) Optimistic text send: render immediately, sync in the background ----------
const blackFixInFlightTextSends = new Set();
async function blackFixSendCurrentMessage() {
  const input = $("messageInput");
  const text = String(input?.value || "").trim();
  const conversation = currentConversation ? { ...currentConversation } : null;
  const user = currentUser;
  if (!text) return;
  if (!conversation) { toast("افتح محادثة أولاً"); return; }
  if (!user) { toast("سجل الدخول أولاً"); return; }
  if (text.length > 5000) { toast("الرسالة طويلة جداً"); return; }
  if (conversation.type === "group" && typeof plusEnabled === "function" && plusEnabled("groupConfirmSend") && text.length > 800 && !confirm("الرسالة طويلة. هل تريد إرسالها للجروب؟")) return;

  const conversationKey = `${conversation.type}:${conversation.id}`;
  // One text write per chat at a time prevents parallel click/Enter handlers
  // from creating multiple Firebase push keys for a single visible send.
  if (blackFixInFlightTextSends.has(conversationKey)) return;
  blackFixInFlightTextSends.add(conversationKey);

  const replyData = blackFixActiveReply ? { ...blackFixActiveReply } : null;
  const localId = `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const preview = { senderId:user.uid, senderName:user.displayName || "مستخدم", text, type:"text", replyTo:replyData || undefined, readBy:{}, deliveredTo:{}, __blackPending:true };
  const key = blackFixAddPending(conversation, preview, localId);
  if (input && currentConversation?.id === conversation.id) { input.value = ""; input.dispatchEvent(new Event("input", { bubbles:true })); }
  clearBlackChatDraft(conversation);
  blackFixActiveReply = null; blackFixReplyPreview();
  const button = $("sendMessageBtn"); if (button) button.disabled = true;
  try {
    const serverId = conversation.type === "private"
      ? await sendMessage(conversation.id, text, replyData)
      : await sendGroupMessage(conversation.id, text, replyData);
    blackFixMarkPendingSent(key, localId, serverId);
  } catch (error) {
    blackFixRemovePending(key, localId);
    if (currentConversation?.id === conversation.id && input && !input.value) { input.value = text; input.dispatchEvent(new Event("input", { bubbles:true })); }
    console.error("Optimistic send failed:", error);
    toast("فشل إرسال الرسالة: " + (error?.message || error));
  } finally {
    blackFixInFlightTextSends.delete(conversationKey);
    if (button) button.disabled = false;
  }
}
sendCurrentMessage = blackFixSendCurrentMessage;
// The original click listener captured an earlier function reference; intercept it before it runs.
$("sendMessageBtn")?.addEventListener("click", event => {
  event.preventDefault(); event.stopImmediatePropagation(); blackFixSendCurrentMessage();
}, true);

// ---------- 6) Cloudinary upload progress + instant attachment bubble ----------
function blackFixUploadProgress(label, percent) {
  let panel = $("blackUploadProgress");
  if (!panel) {
    panel = document.createElement("div"); panel.id = "blackUploadProgress"; panel.className = "black-upload-progress";
    panel.innerHTML = '<div class="black-upload-progress-copy"><span class="black-upload-label"></span><strong class="black-upload-percent">0%</strong></div><div class="black-upload-track"><i></i></div>';
    document.body.appendChild(panel);
  }
  panel.querySelector(".black-upload-label").textContent = label;
  panel.querySelector(".black-upload-percent").textContent = `${Math.round(percent)}%`;
  panel.querySelector(".black-upload-track i").style.width = `${Math.max(0, Math.min(100, percent))}%`;
  panel.hidden = false;
}
function blackFixHideUploadProgress(delay = 450) {
  setTimeout(() => { const panel = $("blackUploadProgress"); if (panel) panel.hidden = true; }, delay);
}
uploadMediaFile = async function(file, folder) {
  if (!file) throw new Error("لم يتم اختيار ملف");
  const mime = String(file.type || "").toLowerCase();
  const name = String(file.name || "media");
  const low = name.toLowerCase();
  const isImage = mime.startsWith("image/") || (!mime && /\.(png|jpe?g|gif|webp|bmp|heic|heif)$/.test(low));
  const isVideo = mime.startsWith("video/") || (!mime && /\.(mp4|mov|webm|m4v|avi|mkv)$/.test(low));
  const isAudio = mime.startsWith("audio/") || (!mime && /\.(mp3|m4a|aac|ogg|wav|webm|3gp)$/.test(low));
  const maxBytes = isImage ? 10 * 1024 * 1024 : isVideo ? 50 * 1024 * 1024 : 20 * 1024 * 1024;
  if (file.size > maxBytes) throw new Error(isImage ? "أقصى حجم للصورة 10 ميجابايت" : isVideo ? "أقصى حجم للفيديو 50 ميجابايت" : "أقصى حجم للملف 20 ميجابايت");
  const user = requireUser(); let uploadFile = file;
  if (isImage && !/\.gif$/i.test(name) && file.size > 1200 * 1024 && typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file); const maxSide = 1920;
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d", { alpha: true }); ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close?.();
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", 0.82));
      if (blob && blob.size < file.size) uploadFile = new File([blob], name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp", lastModified: Date.now() });
    } catch (error) { console.info("Image compression skipped:", error); }
  }
  const safeName = String(uploadFile.name || "media").replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
  const formData = new FormData(); formData.append("file", uploadFile); formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  formData.append("folder", `black-chat/${folder}/${user.uid}`);
  formData.append("public_id", `${Date.now()}_${Math.random().toString(36).slice(2,10)}_${safeName.replace(/\.[^.]+$/, "")}`);
  // Cloudinary stores all audio and video assets under resource_type=video.
  // Keep the app's message type separate so the UI still renders voice notes as audio.
  const cloudinaryResourceType = (isVideo || isAudio) ? "video" : "auto";
  const endpoint = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/${cloudinaryResourceType}/upload`;
  const label = String(folder).includes("stories") ? "رفع الحالة" : "رفع المرفق";
  try {
    const result = await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest(); xhr.open("POST", endpoint, true); xhr.responseType = "text";
      xhr.upload.onprogress = event => { if (event.lengthComputable) blackFixUploadProgress(label, event.loaded / event.total * 100); else blackFixUploadProgress(label, 15); };
      xhr.onerror = () => reject(new Error("انقطع الاتصال أثناء الرفع"));
      xhr.onabort = () => reject(new Error("تم إلغاء الرفع"));
      xhr.onload = () => {
        let data = {}; try { data = JSON.parse(xhr.responseText || "{}"); } catch {}
        if (xhr.status < 200 || xhr.status >= 300) reject(new Error(data?.error?.message || `فشل رفع Cloudinary (${xhr.status})`));
        else if (!data.secure_url) reject(new Error("Cloudinary لم يرجع رابط الملف"));
        else resolve(data);
      };
      blackFixUploadProgress(label, 0); xhr.send(formData);
    });
    blackFixUploadProgress(label, 100); blackFixHideUploadProgress();
    const appMediaType = isAudio ? "audio" : isVideo ? "video" : isImage ? "image" : "file";
    return { url: result.secure_url, type: appMediaType, fileName: file.name || safeName, publicId: result.public_id || "" };
  } catch (error) { blackFixHideUploadProgress(100); throw error; }
};

// Return the Firebase push key from media send, without changing the existing record schema.
const blackFixOriginalSendMedia = sendMediaToCurrentConversation;
sendMediaToCurrentConversation = async function(file) {
  const result = await blackFixOriginalSendMedia(file);
  return result;
};
// Add the return value to the original implementation by tracking the newest push key after send.
// The actual message listener remains the source of truth for delivery confirmation.

const blackFixInFlightMediaSends = new Set();
async function blackFixSendMediaFast(file) {
  const conversation = currentConversation ? { ...currentConversation } : null;
  const user = currentUser;
  if (!conversation || !user) { toast("افتح محادثة وسجل الدخول أولاً"); return false; }
  const fileLock = `${conversation.type}:${conversation.id}|${file?.name || "media"}|${file?.size || 0}|${file?.lastModified || 0}`;
  if (blackFixInFlightMediaSends.has(fileLock)) return false;
  blackFixInFlightMediaSends.add(fileLock);
  const mime = String(file.type || "").toLowerCase();
  const kind = mime.startsWith("image/") ? "image" : mime.startsWith("video/") ? "video" : mime.startsWith("audio/") ? "audio" : "file";
  const localUrl = URL.createObjectURL(file);
  const localId = `local_media_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const payload = { senderId: user.uid, senderName: user.displayName || "مستخدم", text: "", type: kind, mediaUrl: localUrl, fileName: file.name || "مرفق", replyTo: (typeof blackFixActiveReply !== "undefined" && blackFixActiveReply) ? { ...blackFixActiveReply } : undefined, readBy: {}, deliveredTo: {}, __blackPending: true };
  const key = blackFixAddPending(conversation, payload, localId, localUrl);
  try {
    const serverId = await blackFixOriginalSendMedia(file);
    if (typeof blackFixActiveReply !== "undefined" && blackFixActiveReply) { blackFixActiveReply = null; blackFixReplyPreview(); }
    // Reconcile the temporary bubble with the Firebase child-added event.
    if (serverId) blackFixMarkPendingSent(key, localId, serverId);
    else { const pending = blackFixPendingFor(key)[localId]; if (pending) pending.__blackSent = true; renderMessages(blackFixLiveMessages[key] || {}); }
    setTimeout(() => { const p = blackFixPendingFor(key)[localId]; if (p && p.__blackSent) blackFixRemovePending(key, localId); }, 12000);
    return true;
  } catch (error) {
    blackFixRemovePending(key, localId);
    console.error("Fast media send failed:", error); toast("تعذر إرسال الملف: " + (error?.message || error));
    return false;
  } finally {
    blackFixInFlightMediaSends.delete(fileLock);
  }
}
// Capture phase prevents the older modal-preview handler from running.
$("fileInput")?.addEventListener("change", event => {
  event.stopImmediatePropagation();
  const file = event.target.files?.[0];
  if (file) blackFixSendMediaFast(file);
  event.target.value = "";
}, true);

// ---------- 7) Voice recording preview lives above the composer (WhatsApp-style) ----------
let blackFixVoiceFile = null;
let blackFixVoiceObjectUrl = "";
let blackFixVoiceConversationKey = "";
function blackFixCloseVoicePreview() {
  const panel = $("blackVoiceComposerPreview"); if (panel) panel.remove();
  if (blackFixVoiceObjectUrl) { try { URL.revokeObjectURL(blackFixVoiceObjectUrl); } catch {} }
  blackFixVoiceObjectUrl = ""; blackFixVoiceFile = null; blackFixVoiceConversationKey = "";
}
function blackFixShowVoicePreview(file) {
  blackFixCloseVoicePreview(); blackFixVoiceFile=file; blackFixVoiceObjectUrl=URL.createObjectURL(file);
  blackFixVoiceConversationKey=`${currentConversation?.type||""}:${currentConversation?.id||""}`;
  const tools=$("chatScreen")?.querySelector(".message-tools"); if(!tools)return;
  const panel=document.createElement("div");panel.id="blackVoiceComposerPreview";panel.className="black-voice-preview";
  const title=document.createElement("strong");title.textContent="معاينة الرسالة الصوتية — اسمعها قبل الإرسال";
  const audio=document.createElement("audio");audio.className="black-voice-source";audio.preload="metadata";audio.src=blackFixVoiceObjectUrl;
  const player=createBlackVoicePlayer(audio,"black-voice-preview-player");
  const actions=document.createElement("div");actions.className="black-voice-preview-actions";
  const cancel=document.createElement("button");cancel.type="button";cancel.className="voice-discard-btn";cancel.textContent="حذف";cancel.addEventListener("click",blackFixCloseVoicePreview);
  const send=document.createElement("button");send.type="button";send.className="main-btn";send.textContent="إرسال الصوت";
  send.addEventListener("click",async()=>{
    if(!blackFixVoiceFile)return;
    const key=`${currentConversation?.type||""}:${currentConversation?.id||""}`;
    if(key!==blackFixVoiceConversationKey){toast("المحادثة اتغيرت؛ احذف التسجيل وسجّل داخل المحادثة المطلوبة");return;}
    const selected=blackFixVoiceFile;send.disabled=true;send.textContent="جاري الإرسال...";
    const ok=await blackFixSendMediaFast(selected);
    if(ok){blackFixCloseVoicePreview();toast("تم إرسال الرسالة الصوتية");}
    else{send.disabled=false;send.textContent="إعادة المحاولة";}
  });
  actions.append(cancel,send);panel.append(title,player,actions);tools.insertAdjacentElement("beforebegin",panel);
}
$("voiceRecordBtn")?.addEventListener("click", async event => {
  event.preventDefault(); event.stopImmediatePropagation();
  const button = $("voiceRecordBtn");
  try {
    if (voiceRecorder && voiceRecorder.state === "recording") { button.disabled = true; button.textContent = "⏳"; voiceRecorder.stop(); return; }
    if (!currentConversation) throw new Error("افتح محادثة أولاً");
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error("التسجيل الصوتي غير مدعوم في هذا المتصفح");
    blackFixCloseVoicePreview();
    voiceStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation:true, noiseSuppression:true, autoGainControl:true } }); voiceChunks = [];
    const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find(type => MediaRecorder.isTypeSupported?.(type)) || "";
    const recorder = new MediaRecorder(voiceStream, mimeType ? { mimeType } : undefined); voiceRecorder = recorder;
    recorder.ondataavailable = e => { if (e.data?.size) voiceChunks.push(e.data); };
    recorder.onstop = () => {
      try {
        const actualType = recorder.mimeType || voiceChunks.find(chunk => chunk.type)?.type || "audio/webm";
        const blob = new Blob(voiceChunks, { type: actualType });
        if (!blob.size) throw new Error("التسجيل فارغ؛ اتكلم لمدة أطول وجرب تاني");
        if (blob.size > 20 * 1024 * 1024) throw new Error("التسجيل أكبر من 20 ميجابايت");
        const ext = actualType.includes("mp4") ? "m4a" : actualType.includes("ogg") ? "ogg" : "webm";
        blackFixShowVoicePreview(new File([blob], `voice_${Date.now()}.${ext}`, { type: actualType }));
      } catch (error) { toast("تعذر تجهيز التسجيل: " + error.message); }
      finally {
        voiceStream?.getTracks().forEach(track => track.stop()); voiceStream = null; voiceRecorder = null; voiceChunks = [];
        button.disabled = false; button.classList.remove("recording"); button.textContent = "🎙️"; button.title = "تسجيل رسالة صوتية";
      }
    };
    recorder.start(250); button.textContent = "⏹️"; button.classList.add("recording"); button.title = "اضغط لإيقاف التسجيل ومعاينته"; toast("جاري التسجيل... اضغط إيقاف ثم استمع قبل الإرسال");
  } catch (error) {
    voiceStream?.getTracks().forEach(track => track.stop()); voiceStream = null; voiceRecorder = null;
    button.classList.remove("recording"); button.textContent = "🎙️"; button.disabled = false; toast("تعذر بدء التسجيل: " + (error?.message || error));
  }
}, true);

// ---------- 8) Live presence badges in the outer chat list ----------
const blackFixPresenceListStops = new Map();
function blackFixRenderPresenceList(uid, data) {
  document.querySelectorAll(`.chat-item[data-other-uid="${CSS.escape(uid)}"]`).forEach(row => {
    let label = row.querySelector(".black-chat-list-presence");
    if (!label) { label = document.createElement("small"); label.className = "black-chat-list-presence"; row.querySelector(".chat-item-copy")?.appendChild(label); }
    const hiddenOnline = typeof plusEnabled === "function" && plusEnabled("privacyHideOnline");
    const hiddenSeen = typeof plusEnabled === "function" && plusEnabled("privacyHideLastSeen");
    const online = data?.connected === true && data?.ghost !== true;
    label.textContent = hiddenSeen ? "آخر ظهور مخفي" : hiddenOnline ? (data?.ghost ? "غير متصل" : "حالة الاتصال مخفية") : data?.ghost === true ? "غير متصل" : online ? "● متصل الآن" : `آخر ظهور ${formatLastSeen(data?.lastSeen)}`;
    label.classList.toggle("online", online && !hiddenOnline);
  });
}
const blackFixPreviousRenderChats = renderChats;
renderChats = async function(chats) {
  const result = await blackFixPreviousRenderChats(chats);
  const desired = new Set();
  const uid = currentUser?.uid;
  if (!uid) return result;
  for (const [chatId, chat] of Object.entries(chats || {})) {
    const other = Object.keys(chat?.participants || {}).find(id => id !== uid);
    if (!other) continue; desired.add(other);
    document.querySelectorAll(`.chat-item[data-chat-id="${CSS.escape(chatId)}"]`).forEach(row => { row.dataset.otherUid = other; });
  }
  for (const [other, stop] of blackFixPresenceListStops.entries()) {
    if (!desired.has(other)) { try { stop(); } catch {} blackFixPresenceListStops.delete(other); }
  }
  for (const other of desired) {
    if (blackFixPresenceListStops.has(other)) continue;
    const stop = onValue(ref(database, `presence/${other}`), snap => blackFixRenderPresenceList(other, snap.val() || {}), error => console.warn("Chat-list presence:", error));
    blackFixPresenceListStops.set(other, stop);
  }
  return result;
};
const blackFixPreviousStopAllListeners = stopAllListeners;
stopAllListeners = function() {
  for (const stop of blackFixPresenceListStops.values()) { try { stop(); } catch {} }
  blackFixPresenceListStops.clear();
  if (blackFixOnlineHandler) window.removeEventListener("online", blackFixOnlineHandler);
  if (blackFixOfflineHandler) window.removeEventListener("offline", blackFixOfflineHandler);
  blackFixOnlineHandler = null; blackFixOfflineHandler = null;
  blackFixPreviousStopAllListeners();
};

// ---------- 9) Call timeout and connection diagnostics ----------
let blackFixCallTimeout = 0;
function blackFixMonitorCall(peer, kind) {
  clearTimeout(blackFixCallTimeout);
  if (!peer) return;
  if (peer.connectionState === "connected" || peer.iceConnectionState === "connected" || peer.iceConnectionState === "completed") return;
  const connected = () => {
    if (peer.connectionState === "connected" || peer.iceConnectionState === "connected" || peer.iceConnectionState === "completed") {
      clearTimeout(blackFixCallTimeout); blackFixCallTimeout = 0;
    }
  };
  peer.addEventListener?.("connectionstatechange", connected);
  peer.addEventListener?.("iceconnectionstatechange", connected);
  blackFixCallTimeout = setTimeout(async () => {
    if (activePeer !== peer || peer.connectionState === "connected" || peer.iceConnectionState === "connected" || peer.iceConnectionState === "completed") return;
    toast(kind === "outgoing" ? "مفيش استجابة أو الشبكة منعت اكتمال الاتصال. جرّب شبكة مختلفة أو أعد المحاولة." : "تعذر إكمال الاتصال بالطرف الآخر. جرّب إعادة المكالمة.");
    await endCall(true);
  }, 45000);
}
const blackFixPreviousStartCall = startCall;
startCall = async function(isVideo = false) {
  clearTimeout(blackFixCallTimeout);
  await blackFixPreviousStartCall(isVideo);
  if (activePeer) blackFixMonitorCall(activePeer, "outgoing");
};
const blackFixPreviousAcceptCall = acceptIncomingCall;
acceptIncomingCall = async function() {
  clearTimeout(blackFixCallTimeout);
  await blackFixPreviousAcceptCall();
  if (activePeer) blackFixMonitorCall(activePeer, "incoming");
};
const blackFixPreviousEndCall = endCall;
endCall = async function(notify = true) {
  clearTimeout(blackFixCallTimeout); blackFixCallTimeout = 0;
  return blackFixPreviousEndCall(notify);
};
// Optional TURN configuration can be supplied later without changing the Firebase call schema.
try {
  rtcConfig.iceCandidatePoolSize = 10;
  if (Array.isArray(window.BLACK_CHAT_TURN_SERVERS) && window.BLACK_CHAT_TURN_SERVERS.length) {
    rtcConfig.iceServers = [...rtcConfig.iceServers, ...window.BLACK_CHAT_TURN_SERVERS];
  }
} catch (error) { console.warn("Optional TURN configuration:", error); }

// Optimized Firebase writes: keep the same DB paths and fields, but avoid repeated permission reads.
sendMessage = async function(chatId, message, replyData = null) {
  const user = requireUser();
  const text = String(message || "").trim();
  if (!chatId || typeof chatId !== "string") throw new Error("المحادثة غير صحيحة");
  if (!text) throw new Error("اكتب رسالة أولاً");
  if (text.length > 5000) throw new Error("الرسالة طويلة جداً");
  const participantsSnap = await get(ref(database, `chats/${chatId}/participants`));
  const participants = participantsSnap.exists() ? participantsSnap.val() : {};
  if (participants[user.uid] !== true) throw new Error("أنت لست عضواً في هذه المحادثة");
  const otherUid = Object.keys(participants).find(uid => uid !== user.uid);
  if (otherUid) {
    const [mine, theirs] = await Promise.all([
      get(ref(database, `blocks/${user.uid}/${otherUid}`)),
      get(ref(database, `blocks/${otherUid}/${user.uid}`))
    ]);
    if (mine.exists() || theirs.exists()) throw new Error("إرسال الرسائل غير متاح بسبب الحظر");
  }
  const messageRef = push(ref(database, `messages/${chatId}`));
  const payload = {
    senderId: user.uid, senderName: user.displayName || "مستخدم", text, type: "text",
    createdAt: serverTimestamp(), deliveredTo: { [user.uid]: true }, readBy: { [user.uid]: true },
    ...(replyData ? { replyTo: replyData } : {})
  };
  await set(messageRef, payload);
  update(ref(database, `chats/${chatId}`), { lastMessage: text, updatedAt: serverTimestamp() })
    .catch(error => console.warn("Chat preview update:", error));
  return messageRef.key;
};
sendGroupMessage = async function(groupId, message, replyData = null) {
  const user = requireUser();
  const text = String(message || "").trim();
  if (!groupId) throw new Error("الجروب غير صحيح");
  if (!text) throw new Error("اكتب رسالة أولاً");
  if (text.length > 5000) throw new Error("الرسالة طويلة جداً");
  const member = await get(ref(database, `groups/${groupId}/members/${user.uid}`));
  if (!member.exists() || !member.val()) throw new Error("أنت لست عضواً في هذا الجروب");
  const messageRef = push(ref(database, `groupMessages/${groupId}`));
  await set(messageRef, {
    senderId: user.uid, senderName: user.displayName || "مستخدم", text, type: "text",
    createdAt: serverTimestamp(), deliveredTo: { [user.uid]: true }, readBy: { [user.uid]: true },
    ...(replyData ? { replyTo: replyData } : {})
  });
  update(ref(database, `groups/${groupId}`), { lastMessage: text, lastMessageAt: serverTimestamp() })
    .catch(error => console.warn("Group preview update:", error));
  return messageRef.key;
};

// ---------- 10) Consistent compact message appearance ----------
try {
  const style = document.createElement("style");
  style.id = "black-chat-reliability-style";
  style.textContent = `
    #messages .message{max-width:min(76%,460px);padding:8px 10px;margin:6px 0;position:relative}
    #messages .message-text{font-size:14px!important;line-height:1.55!important;overflow-wrap:anywhere}
    #messages .message-sender{font-size:11px;margin-bottom:3px}
    .black-longpress-menu{position:absolute;z-index:40;inset-inline-start:0;bottom:calc(100% + 7px);min-width:210px;padding:8px;border:1px solid #8a6a32;border-radius:13px;background:#141820;box-shadow:0 10px 28px #000c}
    .black-longpress-menu[hidden]{display:none!important}
    .black-longpress-emojis{display:flex;gap:4px;justify-content:space-between;flex-wrap:wrap}
    .black-longpress-emojis button,.black-longpress-actions button{border:1px solid #ffffff20;background:#222936;color:#fff;border-radius:9px;padding:6px 8px;font-size:17px;min-width:32px}
    .black-longpress-actions{display:flex;gap:6px;margin-top:7px}.black-longpress-actions button{font-size:11px;flex:1;color:#f0d18b}
    .black-message-menu-open{z-index:20}
    .black-reply-preview{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 7px;padding:8px 11px;border-inline-start:3px solid #d6ad55;border-radius:9px;background:#1a202a;color:#f2d18c}
    .black-reply-preview div{display:grid;gap:2px;min-width:0}.black-reply-preview small{color:#c4cad3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:75vw}.black-reply-preview button{min-width:30px!important;min-height:30px!important;padding:4px!important}
    .black-reply-quote{display:grid;gap:2px;padding:6px 8px;margin-bottom:6px;border-inline-start:3px solid #d6ad55;border-radius:7px;background:#ffffff0a;max-width:100%}.black-reply-quote strong{font-size:10px;color:#e7c77d}.black-reply-quote small{font-size:11px;color:#c1c7d1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .black-pending-label{display:block;margin-top:5px;text-align:end;font-size:10px;color:#c9ad73;opacity:.85}
    .black-chat-list-presence{display:block;margin-top:4px;font-size:10px;color:#9ba5b3}.black-chat-list-presence.online{color:#20d878}
    .black-upload-progress{position:fixed;z-index:21000;top:calc(10px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);width:min(92vw,440px);padding:10px 13px;border:1px solid #7b6031;border-radius:12px;background:#10151d;box-shadow:0 10px 30px #000b;color:#f0d18b}
    .black-upload-progress[hidden]{display:none!important}.black-upload-progress-copy{display:flex;justify-content:space-between;gap:10px;font-size:11px;margin-bottom:7px}.black-upload-track{height:6px;border-radius:9px;background:#303744;overflow:hidden}.black-upload-track i{display:block;height:100%;width:0;background:linear-gradient(90deg,#9f762e,#f0d18b);transition:width .12s}
    .black-voice-preview{display:grid;gap:8px;margin:0 0 7px;padding:10px;border:1px solid #6f552c;border-radius:13px;background:#151a22}.black-voice-preview strong{font-size:12px;color:#f0d18b}.black-voice-preview audio{width:100%;height:38px}.black-voice-preview-actions{display:flex;justify-content:flex-end;gap:8px}.black-voice-preview-actions button{min-height:36px!important;padding:7px 13px!important}
    @media(max-width:480px){#messages .message{max-width:84%;padding:7px 9px}.black-longpress-menu{min-width:195px}}
  `;
  document.head.appendChild(style);
} catch (error) { console.warn("Message style patch:", error); }

console.info("BLACK CHAT reliability patch loaded: presence, IndexedDB message cache, optimistic sending, long-press reactions, voice composer preview, upload progress and call timeout.");


/* Previous BLACK CHAT admin interface retained. */
const BLACK_ADMIN_ACCESS_CODE = 'BLACK 12200';
const BLACK_ADMIN_PREFS_KEY = 'black_chat_admin_ui_settings_v1';
const BLACK_ADMIN_DEFAULTS = Object.freeze({
  features: Object.freeze({ ai:true, calls:true, videoCalls:true, groups:true, stories:true, media:true, plus:true, hub:true, notifications:true, signup:true }),
  theme: 'gold'
});
function blackAdminReadSettings() {
  try {
    const raw = JSON.parse(localStorage.getItem(BLACK_ADMIN_PREFS_KEY) || '{}');
    const features = { ...BLACK_ADMIN_DEFAULTS.features, ...(raw.features || {}) };
    return { features, theme: BLACK_CHAT_THEMES.includes(raw.theme) ? raw.theme : BLACK_ADMIN_DEFAULTS.theme };
  } catch { return { features: { ...BLACK_ADMIN_DEFAULTS.features }, theme: BLACK_ADMIN_DEFAULTS.theme }; }
}
function blackAdminWriteSettings(settings) {
  try { localStorage.setItem(BLACK_ADMIN_PREFS_KEY, JSON.stringify(settings)); return true; }
  catch (error) { console.warn('Admin settings local storage:', error); toast('تعذر حفظ الإعدادات على هذا الجهاز'); return false; }
}
function blackAdminApplySettings(settings = blackAdminReadSettings()) {
  const root = document.documentElement;
  for (const [feature, enabled] of Object.entries(settings.features || {})) {
    root.classList.toggle(`black-admin-off-${feature}`, enabled === false);
  }
  if (BLACK_CHAT_THEMES.includes(settings.theme)) applyBlackChatTheme(settings.theme);
}
const blackAdminOriginalNotify = notifyIncomingMessage;
notifyIncomingMessage = function(...args) {
  if (blackAdminReadSettings().features.notifications === false) return;
  return blackAdminOriginalNotify.apply(this, args);
};

(function initBlackAdminPanel() {
  const $admin = id => document.getElementById(id);
  const backdrop = $admin('blackAdminBackdrop');
  const login = $admin('blackAdminLogin');
  const dashboard = $admin('blackAdminDashboard');
  const codeInput = $admin('blackAdminCode');
  if (!backdrop || !login || !dashboard) return;

  function openAdmin() {
    if (!currentUser) { toast('سجل الدخول أولاً لفتح لوحة الإدارة'); return; }
    backdrop.hidden = false;
    login.hidden = false;
    dashboard.hidden = true;
    $admin('blackAdminLoginError').textContent = '';
    codeInput.value = '';
    codeInput.focus();
  }
  function closeAdmin() {
    backdrop.hidden = true;
    login.hidden = false;
    dashboard.hidden = true;
    codeInput.value = '';
  }
  function showAdminTab(name) {
    document.querySelectorAll('[data-admin-tab]').forEach(button => button.classList.toggle('active', button.dataset.adminTab === name));
    document.querySelectorAll('[data-admin-panel]').forEach(panel => { panel.hidden = panel.dataset.adminPanel !== name; });
  }
  function syncControls() {
    const settings = blackAdminReadSettings();
    document.querySelectorAll('[data-admin-feature]').forEach(input => { input.checked = settings.features[input.dataset.adminFeature] !== false; });
    const theme = $admin('blackAdminTheme'); if (theme) theme.value = settings.theme;
    const network = $admin('blackAdminNetworkState'); if (network) network.textContent = navigator.onLine ? 'متصل' : 'غير متصل';
    const state = $admin('blackAdminUserState'); if (state) state.textContent = currentUser ? 'تم تسجيل الدخول' : 'غير مسجل';
    const account = $admin('blackAdminCurrentUser'); if (account) account.textContent = currentUser?.email || currentUser?.displayName || 'حساب Firebase';
    const uid = $admin('blackAdminUid'); if (uid) uid.textContent = currentUser?.uid || '—';
  }
  function unlock() {
    if (String(codeInput.value || '').trim() !== BLACK_ADMIN_ACCESS_CODE) {
      $admin('blackAdminLoginError').textContent = 'رمز الدخول غير صحيح';
      codeInput.select();
      return;
    }
    login.hidden = true;
    dashboard.hidden = false;
    syncControls();
    showAdminTab('overview');
  }
  $admin('blackAdminOpenBtn')?.addEventListener('click', openAdmin);
  $admin('blackAdminClose')?.addEventListener('click', closeAdmin);
  $admin('blackAdminUnlock')?.addEventListener('click', unlock);
  codeInput?.addEventListener('keydown', event => { if (event.key === 'Enter') unlock(); });
  backdrop.addEventListener('click', event => { if (event.target === backdrop) closeAdmin(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !backdrop.hidden) closeAdmin(); });
  document.querySelectorAll('[data-admin-tab]').forEach(button => button.addEventListener('click', () => showAdminTab(button.dataset.adminTab)));
  $admin('blackAdminSaveFeatures')?.addEventListener('click', () => {
    const settings = blackAdminReadSettings();
    document.querySelectorAll('[data-admin-feature]').forEach(input => { settings.features[input.dataset.adminFeature] = !!input.checked; });
    blackAdminWriteSettings(settings);
    blackAdminApplySettings(settings);
    toast('تم حفظ إعدادات الميزات على هذا الجهاز');
  });
  $admin('blackAdminApplyTheme')?.addEventListener('click', () => {
    const settings = blackAdminReadSettings();
    const choice = $admin('blackAdminTheme')?.value || 'gold';
    settings.theme = BLACK_CHAT_THEMES.includes(choice) ? choice : 'gold';
    blackAdminWriteSettings(settings);
    blackAdminApplySettings(settings);
    toast('تم تطبيق مظهر BLACK CHAT');
  });
  $admin('blackAdminExport')?.addEventListener('click', () => {
    const payload = { app:'BLACK CHAT', kind:'Local admin UI settings', exportedAt:new Date().toISOString(), uid:currentUser?.uid || null, settings:blackAdminReadSettings() };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type:'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob); const link = document.createElement('a');
    link.href = url; link.download = 'BLACK_CHAT_ADMIN_SETTINGS.json'; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  });
  $admin('blackAdminReset')?.addEventListener('click', () => {
    if (!confirm('استعادة إعدادات لوحة الإدارة المحلية فقط؟ لن يتم حذف الرسائل أو الحسابات.')) return;
    const defaults = { features:{ ...BLACK_ADMIN_DEFAULTS.features }, theme:BLACK_ADMIN_DEFAULTS.theme };
    blackAdminWriteSettings(defaults); blackAdminApplySettings(defaults); syncControls();
    toast('تمت استعادة إعدادات الواجهة الافتراضية');
  });
  $admin('blackAdminLock')?.addEventListener('click', () => { closeAdmin(); toast('تم قفل لوحة الإدارة'); });
  window.addEventListener('online', () => { const el=$admin('blackAdminNetworkState'); if(el) el.textContent='متصل'; });
  window.addEventListener('offline', () => { const el=$admin('blackAdminNetworkState'); if(el) el.textContent='غير متصل'; });
  blackAdminApplySettings();
})();


// Installable Android PWA shell; account, database, media and AI requests are never cached.
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(new URL('../sw.js', import.meta.url), { scope: new URL('../', import.meta.url).pathname })
      .then(registration => console.info('BLACK CHAT PWA ready:', registration.scope))
      .catch(error => console.warn('PWA service worker unavailable:', error));
  }, { once: true });
}


/* ================================================================
   BLACK CHAT — interaction, history, deletion and delivery hardening
   ================================================================ */
let blackChatPopupNode = null;
let blackChatPopupMenu = null;
let blackHiddenConversationKey = "";
let blackHiddenMessageIds = new Set();
const blackRawMessageCache = new Map();
const blackAutoHistoryLocks = new Set();

function blackChatConversationKey(conversation = currentConversation) {
  return conversation ? `${conversation.type}:${conversation.id}` : "none";
}
function blackHiddenStorageKey(conversation = currentConversation) {
  return `black_chat_hidden_messages_v2:${currentUser?.uid || "guest"}:${blackChatConversationKey(conversation)}`;
}
function blackReadLocalHidden(conversation = currentConversation) {
  try {
    const value = JSON.parse(localStorage.getItem(blackHiddenStorageKey(conversation)) || "[]");
    return new Set(Array.isArray(value) ? value.map(String) : []);
  } catch { return new Set(); }
}
function blackSaveLocalHidden(conversation, ids) {
  try { localStorage.setItem(blackHiddenStorageKey(conversation), JSON.stringify([...ids].slice(-5000))); } catch {}
}
function blackHiddenFirebasePath(conversation, messageId) {
  return `hiddenMessages/${currentUser.uid}/${conversation.type}_${conversation.id}/${messageId}`;
}
function blackRenderVisibleMessages(conversation = currentConversation) {
  if (!conversation) return;
  const key = blackChatConversationKey(conversation);
  const raw = blackRawMessageCache.get(key) || blackFixLiveMessages[key] || {};
  renderMessages(raw);
}
async function blackLoadHiddenMessages(conversation) {
  if (!conversation || !currentUser) return;
  const key = blackChatConversationKey(conversation);
  blackHiddenConversationKey = key;
  blackHiddenMessageIds = blackReadLocalHidden(conversation);
  blackRenderVisibleMessages(conversation);
  try {
    const snap = await get(ref(database, `hiddenMessages/${currentUser.uid}/${conversation.type}_${conversation.id}`));
    if (currentUser && currentConversation && blackChatConversationKey() === key) {
      const fromServer = snap.exists() ? snap.val() : {};
      Object.entries(fromServer).forEach(([id, hidden]) => { if (hidden === true) blackHiddenMessageIds.add(String(id)); });
      blackSaveLocalHidden(conversation, blackHiddenMessageIds);
      blackRenderVisibleMessages(conversation);
    }
  } catch (error) {
    // Local hide remains available when a deployment still uses old Firebase rules.
    console.warn("Hidden-message sync unavailable; device-only hide remains active:", error?.message || error);
  }
}
const blackOriginalOpenChatForHidden = openChat;
openChat = function(...args) {
  const result = blackOriginalOpenChatForHidden.apply(this, args);
  const conversation = currentConversation ? { ...currentConversation } : null;
  if (conversation) void blackLoadHiddenMessages(conversation);
  return result;
};
const blackOriginalOpenGroupForHidden = openGroup;
openGroup = function(...args) {
  const result = blackOriginalOpenGroupForHidden.apply(this, args);
  const conversation = currentConversation ? { ...currentConversation } : null;
  if (conversation) void blackLoadHiddenMessages(conversation);
  return result;
};
const blackOriginalRenderWithHidden = renderMessages;
renderMessages = function(data) {
  const conversation = currentConversation;
  if (!conversation) return blackOriginalRenderWithHidden(data);
  const key = blackChatConversationKey(conversation);
  const raw = data || {};
  blackRawMessageCache.set(key, raw);
  const hidden = key === blackHiddenConversationKey ? blackHiddenMessageIds : blackReadLocalHidden(conversation);
  const visible = {};
  Object.entries(raw).forEach(([id, message]) => { if (!hidden.has(String(id))) visible[id] = message; });
  return blackOriginalRenderWithHidden(visible);
};

async function blackDeleteForMe(node) {
  const conversation = currentConversation ? { ...currentConversation } : null;
  const messageId = String(node?.dataset?.messageId || "");
  if (!conversation || !messageId || !currentUser) return;
  const key = blackChatConversationKey(conversation);
  if (key !== blackHiddenConversationKey) {
    blackHiddenConversationKey = key;
    blackHiddenMessageIds = blackReadLocalHidden(conversation);
  }
  blackHiddenMessageIds.add(messageId);
  blackSaveLocalHidden(conversation, blackHiddenMessageIds);
  blackRenderVisibleMessages(conversation);
  try {
    await set(ref(database, blackHiddenFirebasePath(conversation, messageId)), true);
    toast("تم مسح الرسالة لديك على أجهزتك المسجلة");
  } catch (error) {
    toast("تم إخفاؤها على هذا الجهاز فقط. لن تتم المزامنة بين الأجهزة إلا بعد نشر قواعد Firebase المرفقة.");
    console.warn("Delete for me sync:", error?.message || error);
  }
}
function blackMessagePreview(message) {
  if (!message) return "";
  if (message.type === "image") return "📷 صورة";
  if (message.type === "video") return "🎥 فيديو";
  if (message.type === "audio") return "🎙️ رسالة صوتية";
  if (message.type === "file") return `📎 ${message.fileName || "ملف"}`;
  return String(message.text || "").slice(0, 120);
}
async function blackDeleteForEveryone(node) {
  const conversation = currentConversation ? { ...currentConversation } : null;
  const messageId = String(node?.dataset?.messageId || "");
  if (!conversation || !messageId || !currentUser) return;
  const rootPath = conversation.type === "group" ? "groupMessages" : "messages";
  const messageRef = ref(database, `${rootPath}/${conversation.id}/${messageId}`);
  try {
    const snap = await get(messageRef);
    if (!snap.exists()) { blackRenderVisibleMessages(conversation); return; }
    const message = snap.val();
    if (message.senderId !== currentUser.uid) throw new Error("مسح الرسالة لدى الجميع متاح لمرسلها فقط");
    await remove(messageRef);
    const cacheKey = blackChatConversationKey(conversation);
    const raw = { ...(blackRawMessageCache.get(cacheKey) || {}) };
    delete raw[messageId];
    blackRawMessageCache.set(cacheKey, raw);
    blackHiddenMessageIds.delete(messageId);
    blackSaveLocalHidden(conversation, blackHiddenMessageIds);
    blackRenderVisibleMessages(conversation);
    try {
      const latestSnap = await get(query(ref(database, `${rootPath}/${conversation.id}`), limitToLast(1)));
      const latest = latestSnap.exists() ? Object.values(latestSnap.val())[0] : null;
      const parentPath = conversation.type === "group" ? `groups/${conversation.id}` : `chats/${conversation.id}`;
      const updateData = conversation.type === "group"
        ? { lastMessage: blackMessagePreview(latest), lastMessageAt: serverTimestamp() }
        : { lastMessage: blackMessagePreview(latest), updatedAt: serverTimestamp() };
      await update(ref(database, parentPath), updateData);
    } catch (previewError) { console.warn("Could not refresh conversation preview after delete:", previewError); }
    toast("تم مسح الرسالة لدى الجميع");
  } catch (error) {
    console.error("Delete for everyone failed:", error);
    toast("تعذر مسح الرسالة لدى الجميع: " + (error?.message || error) + " — راجع نشر قواعد Firebase المرفقة.");
  }
}
function blackCloseMessagePopup() {
  if (blackChatPopupMenu) blackChatPopupMenu.remove();
  blackChatPopupMenu = null;
  blackChatPopupNode = null;
}
function blackPositionMessagePopup(menu, node) {
  const rect = node.getBoundingClientRect();
  const vv = window.visualViewport;
  const leftEdge = vv?.offsetLeft || 0;
  const topEdge = vv?.offsetTop || 0;
  const width = Math.min(320, Math.max(220, (vv?.width || window.innerWidth) - 24));
  menu.style.width = `${width}px`;
  menu.style.maxWidth = `calc(100vw - 24px)`;
  menu.style.left = "12px";
  menu.style.top = "12px";
  const menuHeight = menu.getBoundingClientRect().height;
  const viewWidth = vv?.width || window.innerWidth;
  const viewHeight = vv?.height || window.innerHeight;
  const center = rect.left + rect.width / 2;
  const left = Math.max(leftEdge + 12, Math.min(leftEdge + viewWidth - width - 12, center - width / 2));
  let top = rect.top - menuHeight - 10;
  if (top < topEdge + 12) top = rect.bottom + 10;
  top = Math.max(topEdge + 12, Math.min(topEdge + viewHeight - menuHeight - 12, top));
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
}
blackFixOpenReactionMenu = function(node) {
  if (!node || !$('messages')?.contains(node)) return;
  blackCloseMessagePopup();
  const messageId = String(node.dataset.messageId || "");
  const message = node.__blackMessageData || blackRawMessageCache.get(blackChatConversationKey())?.[messageId] || {};
  const conversation = currentConversation ? { ...currentConversation } : null;
  if (!messageId || !conversation || !currentUser) return;

  const menu = document.createElement("div");
  menu.id = "blackLongpressPopup";
  menu.className = "black-longpress-menu";
  menu.setAttribute("role", "dialog");
  menu.setAttribute("aria-label", "تفاعلات وإجراءات الرسالة");
  const heading = document.createElement("div"); heading.className = "black-longpress-heading"; heading.textContent = "تفاعل مع الرسالة";
  const emojiGrid = document.createElement("div"); emojiGrid.className = "black-longpress-emojis";
  ["❤️", "😂", "👍", "🔥", "😍", "😢", "👏", "😮"].forEach(emoji => {
    const button = document.createElement("button"); button.type = "button"; button.textContent = emoji; button.setAttribute("aria-label", `تفاعل ${emoji}`);
    button.addEventListener("click", async event => {
      event.preventDefault(); event.stopPropagation();
      if (currentConversation?.id !== conversation.id || !currentUser) return blackCloseMessagePopup();
      const rootPath = conversation.type === "group" ? "groupMessages" : "messages";
      const mineRef = ref(database, `${rootPath}/${conversation.id}/${messageId}/reactions/${currentUser.uid}`);
      try {
        const current = await get(mineRef);
        if (current.exists() && current.val() === emoji) await remove(mineRef); else await set(mineRef, emoji);
        blackCloseMessagePopup();
      } catch (error) { toast("تعذر حفظ التفاعل: " + (error?.message || error)); }
    });
    emojiGrid.appendChild(button);
  });
  const actions = document.createElement("div"); actions.className = "black-longpress-actions";
  const reply = document.createElement("button"); reply.type = "button"; reply.textContent = "↩ رد / اقتباس";
  reply.addEventListener("click", event => { event.stopPropagation(); blackFixReplyFromNode(node); blackCloseMessagePopup(); });
  const copy = document.createElement("button"); copy.type = "button"; copy.textContent = "نسخ";
  copy.addEventListener("click", async event => {
    event.stopPropagation(); const text = node.querySelector(".message-text")?.textContent || message.fileName || "";
    try { await navigator.clipboard.writeText(text); toast("تم نسخ الرسالة"); } catch { toast("تعذر النسخ من المتصفح"); }
    blackCloseMessagePopup();
  });
  const deleteBtn = document.createElement("button"); deleteBtn.type = "button"; deleteBtn.className = "black-longpress-delete"; deleteBtn.textContent = "🗑 حذف";
  actions.append(reply, copy, deleteBtn);
  const deleteOptions = document.createElement("div"); deleteOptions.className = "black-longpress-delete-options"; deleteOptions.hidden = true;
  const deleteTitle = document.createElement("strong"); deleteTitle.textContent = "مسح الرسالة";
  const localDelete = document.createElement("button"); localDelete.type = "button"; localDelete.textContent = "لدي فقط";
  localDelete.addEventListener("click", async event => { event.stopPropagation(); await blackDeleteForMe(node); blackCloseMessagePopup(); });
  deleteOptions.append(deleteTitle, localDelete);
  if (message.senderId === currentUser.uid) {
    const everyoneDelete = document.createElement("button"); everyoneDelete.type = "button"; everyoneDelete.textContent = "لدى الجميع";
    everyoneDelete.addEventListener("click", async event => { event.stopPropagation(); await blackDeleteForEveryone(node); blackCloseMessagePopup(); });
    deleteOptions.append(everyoneDelete);
  }
  deleteBtn.addEventListener("click", event => { event.stopPropagation(); deleteOptions.hidden = !deleteOptions.hidden; });
  menu.append(heading, emojiGrid, actions, deleteOptions);
  menu.addEventListener("pointerdown", event => event.stopPropagation());
  menu.addEventListener("click", event => event.stopPropagation());
  document.body.appendChild(menu);
  blackChatPopupNode = node;
  blackChatPopupMenu = menu;
  blackPositionMessagePopup(menu, node);
  clearTimeout(menu.__closeTimer);
  menu.__closeTimer = setTimeout(blackCloseMessagePopup, 12000);
};
document.addEventListener("pointerdown", event => {
  if (blackChatPopupMenu && !blackChatPopupMenu.contains(event.target)) blackCloseMessagePopup();
}, true);
window.addEventListener("resize", () => { if (blackChatPopupMenu && blackChatPopupNode?.isConnected) blackPositionMessagePopup(blackChatPopupMenu, blackChatPopupNode); });
window.visualViewport?.addEventListener("resize", () => { if (blackChatPopupMenu && blackChatPopupNode?.isConnected) blackPositionMessagePopup(blackChatPopupMenu, blackChatPopupNode); });

// Load older history automatically when the user scrolls near the top. Manual
// button remains available for browsers that do not emit scroll events reliably.
(function installBlackChatAutoHistory() {
  const box = $("messages");
  if (!box) return;
  let scheduled = false;
  box.addEventListener("scroll", () => {
    if (scheduled || box.scrollTop > 55) return;
    scheduled = true;
    requestAnimationFrame(async () => {
      scheduled = false;
      const conversation = currentConversation;
      const listener = stopMessages;
      if (!conversation || !listener || typeof listener.loadOlder !== "function" || listener.loadingOlder || listener.hasMore === false) return;
      const key = blackChatConversationKey(conversation);
      if (blackAutoHistoryLocks.has(key)) return;
      blackAutoHistoryLocks.add(key);
      const oldHeight = box.scrollHeight;
      const oldTop = box.scrollTop;
      try {
        const result = await listener.loadOlder();
        if (currentConversation && blackChatConversationKey() === key && result.loaded > 0) {
          requestAnimationFrame(() => { box.scrollTop = oldTop + (box.scrollHeight - oldHeight); });
        }
        const button = $("loadOlderMessagesBtn");
        if (button && currentConversation && blackChatConversationKey() === key) {
          button.hidden = result.hasMore === false;
          button.textContent = result.hasMore ? "تحميل الرسائل الأقدم" : "وصلت إلى أقدم رسالة";
        }
      } catch (error) { console.warn("Auto history load:", error); }
      finally { blackAutoHistoryLocks.delete(key); }
    });
  }, { passive: true });
})();

// A clear local diagnostic for the message subsystem without touching Firebase data.
window.BLACK_CHAT_MESSAGE_DIAGNOSTICS = Object.freeze({
  version: "2026-12-message-hardening-2",
  getCurrentConversation: () => currentConversation ? { type:currentConversation.type, id:currentConversation.id } : null,
  getLoadedMessageCount: () => Object.keys(blackRawMessageCache.get(blackChatConversationKey()) || {}).length,
  getHiddenMessageCount: () => blackHiddenMessageIds.size,
  getVoiceRecorderState: () => voiceRecorder?.state || "idle",
  getActivePeerState: () => activePeer?.connectionState || "none"
});
