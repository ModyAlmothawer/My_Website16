
import {
  auth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  onAuthStateChanged,
  signOut
} from "./firebase.js";

let confirmationResult = null;
let recaptchaVerifier = null;
let sendingCode = false;
let verifyingCode = false;

const $ = (id) => document.getElementById(id);

// عرض الرسائل
function showMessage(message) {
  const element = $("authMessage");
  if (element) element.textContent = message;
}

// تنظيف reCAPTCHA
async function clearRecaptcha() {
  if (recaptchaVerifier) {
    try {
      await recaptchaVerifier.clear();
    } catch (error) {
      console.warn("تعذر تنظيف reCAPTCHA:", error);
    }

    recaptchaVerifier = null;
  }
}

// إنشاء reCAPTCHA
function setupRecaptcha() {
  if (recaptchaVerifier) return recaptchaVerifier;

  const container = $("recaptcha-container");

  if (!container) {
    throw new Error("عنصر التحقق reCAPTCHA غير موجود في الصفحة");
  }

  recaptchaVerifier = new RecaptchaVerifier(
    auth,
    container,
    {
      size: "invisible",

      callback: () => {
        console.log("تم اجتياز التحقق");
      },

      "expired-callback": () => {
        showMessage("انتهت صلاحية التحقق، حاول مرة أخرى");
      }
    }
  );

  return recaptchaVerifier;
}

// إرسال كود SMS
const sendCodeButton = $("sendCodeBtn");

if (sendCodeButton) {
  sendCodeButton.addEventListener("click", async () => {
    if (sendingCode) return;

    const phoneInput = $("phoneInput");
    const phone = phoneInput?.value.trim() || "";

    if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
      showMessage("اكتب رقم الهاتف بكود الدولة، مثال +201xxxxxxxxx");
      return;
    }

    sendingCode = true;

    sendCodeButton.disabled = true;
    sendCodeButton.textContent = "جاري إرسال الكود...";

    try {
      const verifier = setupRecaptcha();

      confirmationResult = await signInWithPhoneNumber(
        auth,
        phone,
        verifier
      );

      const phoneStep = $("phoneStep");
      const codeStep = $("codeStep");

      if (phoneStep) phoneStep.hidden = true;
      if (codeStep) codeStep.hidden = false;

      showMessage("تم إرسال كود التحقق بنجاح");

    } catch (error) {
      console.error("خطأ إرسال SMS:", error);

      confirmationResult = null;

      const messages = {
        "auth/invalid-phone-number": "رقم الهاتف غير صحيح",
        "auth/too-many-requests": "محاولات كثيرة، حاول لاحقًا",
        "auth/quota-exceeded": "تم تجاوز حد إرسال الرسائل",
        "auth/captcha-check-failed": "فشل التحقق، حاول مرة أخرى",
        "auth/unauthorized-domain": "نطاق الموقع غير مسموح في Firebase",
        "auth/network-request-failed": "تحقق من اتصال الإنترنت"
      };

      showMessage(
        messages[error.code] ||
        "فشل إرسال الكود: " + error.message
      );

      await clearRecaptcha();

    } finally {
      sendingCode = false;
      sendCodeButton.disabled = false;
      sendCodeButton.textContent = "إرسال كود التحقق";
    }
  });
}

// تأكيد كود SMS
const verifyCodeButton = $("verifyCodeBtn");

if (verifyCodeButton) {
  verifyCodeButton.addEventListener("click", async () => {
    if (verifyingCode) return;

    const code = $("codeInput")?.value.trim() || "";

    if (!confirmationResult) {
      showMessage("اطلب كود التحقق الأول");
      return;
    }

    if (!/^\d{6}$/.test(code)) {
      showMessage("اكتب كود التحقق المكون من 6 أرقام");
      return;
    }

    verifyingCode = true;

    verifyCodeButton.disabled = true;
    verifyCodeButton.textContent = "جاري التحقق...";

    try {
      await confirmationResult.confirm(code);

      showMessage("تم تسجيل الدخول بنجاح");

      confirmationResult = null;

    } catch (error) {
      console.error("خطأ تأكيد الكود:", error);

      const messages = {
        "auth/invalid-verification-code": "كود التحقق غير صحيح",
        "auth/code-expired": "انتهت صلاحية الكود، اطلب كودًا جديدًا",
        "auth/session-expired": "انتهت جلسة التحقق، اطلب كودًا جديدًا"
      };

      showMessage(
        messages[error.code] ||
        "فشل التحقق: " + error.message
      );

    } finally {
      verifyingCode = false;
      verifyCodeButton.disabled = false;
      verifyCodeButton.textContent = "تأكيد الدخول";
    }
  });
}

// متابعة حالة تسجيل الدخول
onAuthStateChanged(auth, (user) => {
  const authScreen = $("authScreen");
  const mainScreen = $("mainScreen");
  const chatScreen = $("chatScreen");

  if (user) {
    if (authScreen) authScreen.hidden = true;
    if (mainScreen) mainScreen.hidden = false;

    const welcomeName = $("welcomeName");

    if (welcomeName) {
      welcomeName.textContent =
        user.displayName || "أهلاً بك في BLACK CHAT";
    }

    window.currentUser = user;

  } else {
    if (authScreen) authScreen.hidden = false;
    if (mainScreen) mainScreen.hidden = true;
    if (chatScreen) chatScreen.hidden = true;

    window.currentUser = null;
  }
});

// تسجيل الخروج
const logoutButton = $("logoutBtn");

if (logoutButton) {
  logoutButton.addEventListener("click", async () => {
    try {
      logoutButton.disabled = true;

      await signOut(auth);

      confirmationResult = null;

    } catch (error) {
      console.error("خطأ تسجيل الخروج:", error);
      showMessage("تعذر تسجيل الخروج، حاول مرة أخرى");

    } finally {
      logoutButton.disabled = false;
    }
  });
}

