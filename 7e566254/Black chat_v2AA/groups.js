
import {
  database,
  ref,
  get,
  set,
  update,
  push,
  serverTimestamp,
  listenData
} from "./database.js";

import { auth } from "./firebase.js";

// التأكد من تسجيل الدخول
function requireUser() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("يجب تسجيل الدخول أولاً");
  }

  return user;
}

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
async function createNewGroup(name, description = "") {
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

  // التأكد من وجود الحساب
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
    {
      role: newRole
    }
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

// إرسال رسالة جروب
async function sendGroupMessage(groupId, message) {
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

    createdAt: serverTimestamp()
  });

  await update(ref(database, `groups/${groupId}`), {
    lastMessage: text,
    lastMessageAt: serverTimestamp()
  });

  return messageRef.key;
}

// متابعة رسائل الجروب
function listenGroupMessages(groupId, callback) {
  requireUser();

  return listenData(
    `groupMessages/${groupId}`,
    callback
  );
}

// متابعة بيانات الجروب
function listenGroup(groupId, callback) {
  requireUser();

  return listenData(
    `groups/${groupId}`,
    callback
  );
}

export {
  getGroup,
  checkAdmin,
  createNewGroup,
  addGroupMember,
  removeGroupMember,
  changeMemberRole,
  leaveGroup,
  sendGroupMessage,
  listenGroupMessages,
  listenGroup
};
