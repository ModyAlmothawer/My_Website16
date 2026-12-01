// MDARK7 LOVE CHAT — Firebase client
// ضع إعدادات مشروع Firebase في firebaseConfig أدناه قبل التشغيل.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, addDoc, query, orderBy, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getStorage, ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js";

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const $ = (id) => document.getElementById(id);
const intro = $("intro"), app = $("app");
const authView = $("authView"), chatView = $("chatView"), memoriesView = $("memoriesView");
let auth, db, storage, currentUser = null, stopMessages = null, selectedFile = null, toastTimer;

function toast(text) {
  const el = $("toast"); el.textContent = text; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
}
function showApp() { intro.classList.add("hidden"); app.classList.remove("hidden"); }
function showChat() { memoriesView.classList.add("hidden"); authView.classList.add("hidden"); chatView.classList.remove("hidden"); }
function showMemories() { chatView.classList.add("hidden"); memoriesView.classList.remove("hidden"); }
function firebaseReady() { return firebaseConfig.apiKey !== "YOUR_API_KEY" && firebaseConfig.projectId !== "YOUR_PROJECT_ID"; }

function initFirebase() {
  if (!firebaseReady()) {
    $("connection").innerHTML = "<i></i> إعداد Firebase مطلوب";
    $("enterBtn").disabled = false; $("enterBtn").textContent = "الدخول إلى عالمنا ♡";
    $("authMessage").textContent = "قبل تسجيل الدخول، أضف إعدادات Firebase حسب ملف README.";
    return false;
  }
  const fb = initializeApp(firebaseConfig);
  auth = getAuth(fb); db = getFirestore(fb); storage = getStorage(fb);
  $("connection").innerHTML = "<i></i> متصل بالخدمة";
  onAuthStateChanged(auth, user => {
    currentUser = user;
    if (user) {
      authView.classList.add("hidden"); showChat(); listenMessages();
    } else {
      if (stopMessages) stopMessages();
      stopMessages = null; chatView.classList.add("hidden"); memoriesView.classList.add("hidden"); authView.classList.remove("hidden");
    }
  });
  return true;
}

function beginIntro() {
  // المقدمة عبارة عن مشهد متحرك بملء الشاشة؛ الموسيقى غير مضافة تلقائياً احتراماً لإعدادات الجهاز.
  setTimeout(() => {
    $("enterBtn").disabled = false;
    $("enterBtn").textContent = "ادخلوا عالمكم ♡";
  }, 2600);
  $("enterBtn").addEventListener("click", showApp);
  $("skipIntro").addEventListener("click", showApp);
}
beginIntro();
const ready = initFirebase();

$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (!ready) { $("authMessage").textContent = "أضف إعدادات Firebase أولاً ثم أعد تحميل الصفحة."; return; }
  $("authMessage").textContent = "جاري تسجيل الدخول...";
  try {
    await signInWithEmailAndPassword(auth, $("email").value.trim(), $("password").value);
    $("authMessage").textContent = "";
  } catch (err) {
    $("authMessage").textContent = friendlyAuthError(err.code);
  }
});
function friendlyAuthError(code) {
  const map = {
    "auth/invalid-credential":"البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    "auth/user-not-found":"الحساب غير موجود.",
    "auth/wrong-password":"كلمة المرور غير صحيحة.",
    "auth/too-many-requests":"محاولات كثيرة. انتظر قليلاً ثم حاول مرة أخرى.",
    "auth/invalid-email":"صيغة البريد الإلكتروني غير صحيحة."
  };
  return map[code] || "تعذر تسجيل الدخول. راجع إعدادات Firebase وحاول مرة أخرى.";
}
$("logoutBtn").addEventListener("click", async () => { if (auth && currentUser) await signOut(auth); });
$("themeBtn").addEventListener("click", () => document.body.classList.toggle("light"));
$("memoriesBtn").addEventListener("click", showMemories);
$("backToChat").addEventListener("click", showChat);
$("clearDraftBtn").addEventListener("click", () => { $("messageInput").value = ""; $("messageInput").focus(); });
$("attachment").addEventListener("change", e => {
  selectedFile = e.target.files?.[0] || null;
  $("filePreview").classList.toggle("hidden", !selectedFile);
  $("filePreview").textContent = selectedFile ? `المرفق: ${selectedFile.name}` : "";
});

$("messageForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (!currentUser) return;
  const text = $("messageInput").value.trim();
  if (!text && !selectedFile) return;
  const sendBtn = document.querySelector(".send-btn"); sendBtn.disabled = true;
  try {
    let attachment = null;
    if (selectedFile) {
      if (selectedFile.size > 20 * 1024 * 1024) throw new Error("حجم الملف أكبر من 20 ميجابايت.");
      const safeName = selectedFile.name.replace(/[^\w.\-\u0600-\u06FF]/g, "_");
      const path = `chat/${currentUser.uid}/${Date.now()}_${safeName}`;
      const fileRef = ref(storage, path);
      await uploadBytes(fileRef, selectedFile);
      attachment = { name: selectedFile.name, type: selectedFile.type, url: await getDownloadURL(fileRef) };
    }
    await addDoc(collection(db, "messages"), {
      text, attachment, senderId: currentUser.uid,
      senderName: currentUser.email || "عضو",
      createdAt: serverTimestamp()
    });
    $("messageInput").value = ""; $("attachment").value = ""; selectedFile = null;
    $("filePreview").classList.add("hidden"); $("filePreview").textContent = "";
  } catch (err) { toast(err.message || "لم يتم إرسال الرسالة."); }
  finally { sendBtn.disabled = false; }
});

function listenMessages() {
  if (stopMessages) stopMessages();
  const q = query(collection(db, "messages"), orderBy("createdAt", "asc"));
  stopMessages = onSnapshot(q, snap => {
    const box = $("messages"); box.innerHTML = "";
    if (snap.empty) {
      box.innerHTML = '<div class="empty-state"><div>♡</div><b>لسه دي بداية الحكاية</b><p>ابعث أول رسالة وخلي المكان ده مليان ذكريات.</p></div>';
      return;
    }
    snap.forEach(docSnap => {
      const m = docSnap.data(), mine = m.senderId === currentUser.uid;
      const el = document.createElement("article"); el.className = `msg${mine ? " mine" : ""}`;
      const sender = document.createElement("div"); sender.className = "sender"; sender.textContent = mine ? "أنت" : "حبيبتي";
      el.append(sender);
      if (m.text) { const p = document.createElement("div"); p.textContent = m.text; el.append(p); }
      if (m.attachment?.url) {
        if (m.attachment.type?.startsWith("image/")) {
          const img = document.createElement("img"); img.src = m.attachment.url; img.alt = m.attachment.name || "صورة مرفقة"; img.loading = "lazy"; el.append(img);
        } else {
          const a = document.createElement("a"); a.href = m.attachment.url; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = `📎 ${m.attachment.name || "فتح المرفق"}`; el.append(a);
        }
      }
      const time = document.createElement("div"); time.className = "time";
      time.textContent = m.createdAt?.toDate ? m.createdAt.toDate().toLocaleString("ar-EG", {hour:"2-digit",minute:"2-digit",day:"numeric",month:"short"}) : "الآن";
      el.append(time); box.append(el);
    });
    box.scrollTop = box.scrollHeight;
  }, err => toast("تعذر تحميل الرسائل. راجع صلاحيات Firestore."));
}
$("messageInput").addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("messageForm").requestSubmit(); }
});
