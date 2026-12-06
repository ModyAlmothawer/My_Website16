
import {
  initializeApp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";

import {
  getAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  onAuthStateChanged,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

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

const firebaseConfig = {
  apiKey: "AIzaSyDNyDkZ2gb7-l_c6Ep-mEOdUSJGyMQQ5j",
  authDomain: "black-chat-4372f.firebaseapp.com",
  databaseURL: "https://black-chat-4372f-default-rtdb.firebaseio.com",
  projectId: "black-chat-4372f",
  storageBucket: "black-chat-4372f.firebasestorage.app",
  messagingSenderId: "593965173956",
  appId: "1:593965173956:web:9343afcce0f2c6fc664d91"
};

const app = initializeApp(firebaseConfig);

const auth = getAuth(app);

const database = getDatabase(
  app,
  "https://black-chat-4372f-default-rtdb.firebaseio.com"
);

export {
  app,
  auth,
  database,

  getAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  onAuthStateChanged,
  signOut,
  updateProfile,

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
};
