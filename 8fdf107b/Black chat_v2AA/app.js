
import "./auth.js";

import {
  auth,
  updateProfile,
  onAuthStateChanged
} from "./firebase.js";

import {
  database,
  ref,
  get,
  saveUser,
  getUser,
  updateUser,
  findUserByPhone,
  searchUsersByName,
  createChat,
  sendMessage,
  listenMessages,
  listenMyChats,
  listenData
} from "./database.js";

import {
  createNewGroup,
  sendGroupMessage,
  listenGroupMessages
} from "./groups.js";

const $ = id => document.getElementById(id);

let currentConversation = null;
let currentUser = null;

let stopMessages = null;
let stopChats = null;
let stopGroups = null;

let authRunId = 0;
let chatRenderId = 0;
let toastTimer = null;

// التنبيهات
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

// التنقل بين الشاشات
function showScreen(screenId) {
  document.querySelectorAll(".screen").forEach(screen => {
    screen.hidden = true;
  });

  const screen = $(screenId);

  if (screen) {
    screen.hidden = false;
  }
}

// إيقاف متابعة الرسائل
function stopCurrentMessages() {
  if (typeof stopMessages === "function") {
    stopMessages();
  }

  stopMessages = null;
}

// إيقاف كل المتابعات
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
}

// توحيد صيغة رقم الهاتف المصري
function normalizePhone(value) {
  let phone = String(value || "").replace(/[^\d+]/g, "");

  if (phone.startsWith("00")) {
    phone = "+" + phone.slice(2);
  }

  if (phone.startsWith("+")) {
    return phone;
  }

  if (phone.startsWith("01") && phone.length === 11) {
    return "+20" + phone.slice(1);
  }

  if (phone.startsWith("1") && phone.length === 10) {
    return "+20" + phone;
  }

  if (phone.startsWith("20")) {
    return "+" + phone;
  }

  return "+" + phone;
}

// إضافة رسالة للواجهة
function addMessage(message, isMine) {
  const container = $("messages");

  if (!container) return;

  const item = document.createElement("div");

  item.className = isMine
    ? "message sent"
    : "message received";

  const sender = document.createElement("small");

  sender.className = "message-sender";

  sender.textContent = isMine
    ? "أنت"
    : (message.senderName || "مستخدم");

  const text = document.createElement("div");

  text.className = "message-text";
  text.textContent = message.text || "";

  item.appendChild(sender);
  item.appendChild(text);

  container.appendChild(item);
}

// عرض الرسائل
function renderMessages(data) {
  const container = $("messages");

  if (!container) return;

  container.innerHTML = "";

  const messages = Object.values(data || {});

  messages.sort((a, b) => {
    return Number(a.createdAt || 0) -
      Number(b.createdAt || 0);
  });

  messages.forEach(message => {
    addMessage(
      message,
      message.senderId === currentUser?.uid
    );
  });

  container.scrollTop = container.scrollHeight;
}

// فتح محادثة خاصة
async function openChat(chatId, otherUid) {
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
  }

  showScreen("chatScreen");

  try {
    const snapshot = await get(
      ref(database, `publicProfiles/${otherUid}`)
    );

    if (currentConversation !== selectedConversation) {
      return;
    }

    if (snapshot.exists()) {
      const profile = snapshot.val();

      if (title) {
        title.textContent = profile.displayName || "مستخدم";
      }
    }

    if (status) {
      status.textContent = "محادثة خاصة";
    }

    stopMessages = listenMessages(
      chatId,
      data => {
        if (currentConversation === selectedConversation) {
          renderMessages(data);
        }
      }
    );

  } catch (error) {
    console.error("Open chat error:", error);
    toast("تعذر فتح المحادثة: " + error.message);
  }
}

// فتح جروب
function openGroup(groupId, groupName) {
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
    status.textContent = "مجموعة";
  }

  if ($("messages")) {
    $("messages").innerHTML = "";
  }

  showScreen("chatScreen");

  try {
    stopMessages = listenGroupMessages(
      groupId,
      data => {
        if (currentConversation === selectedConversation) {
          renderMessages(data);
        }
      }
    );
  } catch (error) {
    console.error("Group messages error:", error);
    toast("تعذر تحميل رسائل الجروب");
  }
}

// عرض المحادثات
async function renderChats(chats) {
  const container = $("chatList");

  if (!container || !currentUser) return;

  const renderId = ++chatRenderId;
  const userId = currentUser.uid;

  container.innerHTML = "";

  const entries = Object.entries(chats || {});

  if (!entries.length) {
    container.textContent = "لا توجد محادثات حتى الآن";
    return;
  }

  try {
    const rendered = await Promise.all(
      entries.map(async ([chatId, chat]) => {
        const participants = Object.keys(
          chat.participants || {}
        );

        const otherUid = participants.find(
          uid => uid !== userId
        );

        if (!otherUid) return null;

        let name = "مستخدم";

        const snapshot = await get(
          ref(database, `publicProfiles/${otherUid}`)
        );

        if (snapshot.exists()) {
          name = snapshot.val().displayName || name;
        }

        return {
          chatId,
          chat,
          otherUid,
          name
        };
      })
    );

    if (
      renderId !== chatRenderId ||
      !currentUser ||
      currentUser.uid !== userId
    ) {
      return;
    }

    container.innerHTML = "";

    const validChats = rendered.filter(Boolean);

    if (!validChats.length) {
      container.textContent = "لا توجد محادثات حتى الآن";
      return;
    }

    validChats.forEach(item => {
      const button = document.createElement("button");

      button.className = "chat-item";
      button.type = "button";

      const heading = document.createElement("strong");
      heading.textContent = item.name;

      const preview = document.createElement("p");

      preview.textContent =
        item.chat.lastMessage || "ابدأ المحادثة";

      button.appendChild(heading);
      button.appendChild(preview);

      button.addEventListener("click", () => {
        openChat(item.chatId, item.otherUid);
      });

      container.appendChild(button);
    });

  } catch (error) {
    console.error("Render chats error:", error);
    toast("تعذر عرض المحادثات");
  }
}

// عرض الجروبات
function renderGroups(groups) {
  const container = $("groupList");

  if (!container || !currentUser) return;

  container.innerHTML = "";

  const entries = Object.entries(groups || {}).filter(
    ([id, group]) => group.members?.[currentUser.uid]
  );

  if (!entries.length) {
    container.textContent = "لم تنضم لأي جروب حتى الآن";
    return;
  }

  entries.forEach(([groupId, group]) => {
    const button = document.createElement("button");

    button.className = "group-item";
    button.type = "button";

    const heading = document.createElement("strong");
    heading.textContent = group.name || "جروب";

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

// البحث عن مستخدم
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

    const looksLikePhone =
      searchText.startsWith("+") ||
      /^[\d\s()-]+$/.test(searchText);

    if (looksLikePhone) {
      const phone = normalizePhone(searchText);

      const user = await findUserByPhone(phone);

      if (user) {
        results = [user];
      }
    }

    if (!results.length && !looksLikePhone) {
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

      const phone = document.createElement("p");
      phone.textContent = user.phoneNumber || "";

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

// متابعة تسجيل الدخول والبيانات
onAuthStateChanged(auth, async user => {
  const runId = ++authRunId;

  currentUser = user;

  stopAllListeners();

  currentConversation = null;
  chatRenderId++;

  if (!user) {
    showScreen("authScreen");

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
    stopChats = listenMyChats(renderChats);

    stopGroups = listenData(
      "groups",
      groups => renderGroups(groups || {})
    );

  } catch (error) {
    console.error("Listeners error:", error);
    toast("تعذر تحميل المحادثات والجروبات");
  }
});

// التبويبات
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

// فتح الملف الشخصي
$("profileBtn")?.addEventListener("click", async () => {
  const user = auth.currentUser;

  if (!user) {
    toast("سجل الدخول أولاً");
    return;
  }

  showScreen("profileScreen");

  const nameInput = $("displayName");
  const bioInput = $("userBio");

  if (nameInput) {
    nameInput.value = user.displayName || "";
  }

  if (bioInput) {
    bioInput.value = "";
  }

  try {
    const data = await getUser(user.uid);

    if (auth.currentUser?.uid !== user.uid) return;

    if (bioInput) {
      bioInput.value = data?.bio || "";
    }

  } catch (error) {
    console.error("Profile load error:", error);
    toast("تعذر تحميل بيانات الملف الشخصي");
  }
});

// إغلاق الملف الشخصي
$("closeProfileBtn")?.addEventListener("click", () => {
  showScreen("mainScreen");
});

// حفظ الملف الشخصي
$("saveProfileBtn")?.addEventListener("click", async () => {
  const user = auth.currentUser;

  const name = $("displayName")?.value.trim() || "";
  const bio = $("userBio")?.value.trim() || "";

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

    await updateUser(user.uid, {
      displayName: name,
      bio
    });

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

// فتح إنشاء جروب
$("createGroupBtn")?.addEventListener("click", () => {
  showScreen("createGroupScreen");
});

// إلغاء إنشاء جروب
$("cancelGroupBtn")?.addEventListener("click", () => {
  showScreen("mainScreen");
});

// إنشاء جروب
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
    await createNewGroup(name, description);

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

// البحث
$("searchBtn")?.addEventListener("click", searchForUsers);

$("searchInput")?.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    searchForUsers();
  }
});

// محادثة جديدة
$("newChatBtn")?.addEventListener("click", () => {
  $("searchInput")?.focus();
  toast("اكتب اسم المستخدم أو رقم هاتفه للبحث");
});

// إرسال رسالة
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

// إرسال الرسالة بزر Enter
$("messageInput")?.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendCurrentMessage();
  }
});

// الرجوع من المحادثة
$("backBtn")?.addEventListener("click", () => {
  stopCurrentMessages();

  currentConversation = null;

  showScreen("mainScreen");
});

// الحالات
$("addStoryBtn")?.addEventListener("click", () => {
  toast("نظام الحالات سيتم تجهيزه لاحقاً");
});

// المرفقات
$("attachBtn")?.addEventListener("click", () => {
  $("fileInput")?.click();
});

$("fileInput")?.addEventListener("change", event => {
  if (event.target.files?.length) {
    toast("رفع الملفات يحتاج تفعيل Firebase Storage");
    event.target.value = "";
  }
});

// أزرار لم يتم تفعيل وظائفها بعد
$("callBtn")?.addEventListener("click", () => {
  toast("ميزة المكالمات لم يتم تفعيلها بعد");
});

$("chatMoreBtn")?.addEventListener("click", () => {
  toast("خيارات المحادثة سيتم تجهيزها لاحقاً");
});

console.log("BLACK CHAT V2 Started");
