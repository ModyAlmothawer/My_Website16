import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// إعدادات مشروع Firebase الذي أرسلته
const firebaseConfig = {
  apiKey: "AIzaSyC93KMqETlGQc2GsxXvoor5UHO7puITmDY",
  authDomain: "mdark7-love-chat.firebaseapp.com",
  projectId: "mdark7-love-chat",
  storageBucket: "mdark7-love-chat.firebasestorage.app",
  messagingSenderId: "862511543645",
  appId: "1:862511543645:web:4fb3f9427a442d5a9d24b4",
  measurementId: "G-P94PNVRNLJ"
};
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
