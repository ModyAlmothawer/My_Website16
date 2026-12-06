
import {
  getDatabase,
  ref,
  set,
  get,
  update,
  push,
  onValue,
  remove,
  serverTimestamp,
  query,
  orderByChild,
  equalTo,
  startAt,
  endAt,
  limitToFirst
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

import { app, auth } from "./firebase.js";

const database = getDatabase(
  app,
  "https://black-chat-4372f-default-rtdb.firebaseio.com"
);

// تجهيز الاسم للبحث
function normalizeName(name) {
  return String(name || "مستخدم").trim().toLowerCase();
}

// التأكد من تسجيل الدخول
function requireUser() {
  const user = auth.currentUser;
  if (!user) throw new Error("يجب تسجيل الدخول أولاً");
  return user;
}

// حفظ بيانات المستخدم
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
    phoneNumber: data.phoneNumber || user.phoneNumber || "",
    updatedAt: serverTimestamp()
  });
}

// قراءة بيانات المستخدم
async function getUser(uid) {
  requireUser();

  const snapshot = await get(ref(database, `users/${uid}`));
  return snapshot.exists() ? snapshot.val() : null;
}

// تحديث بيانات المستخدم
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
    publicData.phoneNumber = data.phoneNumber;
  }

  await update(ref(database, `publicProfiles/${uid}`), publicData);
}

// البحث عن مستخدم برقم الهاتف
async function findUserByPhone(phone) {
  requireUser();

  const cleanPhone = String(phone || "").trim().replace(/\s/g, "");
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

// البحث عن مستخدم بالاسم
async function searchUsersByName(name) {
  requireUser();

  const searchName = normalizeName(name);
  if (!searchName || searchName === "مستخدم") return [];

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

// إنشاء أو فتح محادثة بين شخصين
async function createChat(otherUid) {
  const user = requireUser();

  if (!otherUid || otherUid === user.uid) {
    throw new Error("المستخدم غير صحيح");
  }

  const ids = [user.uid, otherUid].sort();
  const chatId = ids.join("__");

  const chatRef = ref(database, `chats/${chatId}`);

  // إنشاء المحادثة أو تحديث المشاركين
  await update(chatRef, {
    [`participants/${user.uid}`]: true,
    [`participants/${otherUid}`]: true,
    updatedAt: serverTimestamp()
  });

  // تسجيل المحادثة عند الطرفين
  await Promise.all([
    set(ref(database, `userChats/${user.uid}/${chatId}`), true),
    set(ref(database, `userChats/${otherUid}/${chatId}`), true)
  ]);

  return chatId;
}

// إرسال رسالة
async function sendMessage(chatId, message) {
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
    text,
    type: "text",
    createdAt: serverTimestamp()
  });

  await update(ref(database, `chats/${chatId}`), {
    lastMessage: text,
    updatedAt: serverTimestamp()
  });

  return messageRef.key;
}

// متابعة الرسائل مباشرة
function listenMessages(chatId, callback) {
  requireUser();

  return onValue(
    ref(database, `messages/${chatId}`),
    snapshot => {
      callback(snapshot.exists() ? snapshot.val() : {});
    },
    error => {
      console.error("خطأ متابعة الرسائل:", error);
    }
  );
}

// متابعة محادثات المستخدم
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

// إنشاء جروب - الدالة الاحتياطية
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

// قراءة الجروبات
async function getGroups() {
  requireUser();

  const snapshot = await get(ref(database, "groups"));
  return snapshot.exists() ? snapshot.val() : {};
}

// متابعة البيانات مباشرة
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

export {
  database,
  ref,
  set,
  get,
  update,
  push,
  remove,
  serverTimestamp,
  saveUser,
  getUser,
  updateUser,
  findUserByPhone,
  searchUsersByName,
  createChat,
  sendMessage,
  listenMessages,
  listenMyChats,
  createGroup,
  getGroups,
  listenData
};
