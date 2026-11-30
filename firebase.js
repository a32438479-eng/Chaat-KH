import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getAuth, GoogleAuthProvider } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDBVxtKlmxszmI0Cs8pcgAJpk1WpW8tp5I",
  authDomain: "chat-kh-bd1a2.firebaseapp.com",
  projectId: "chat-kh-bd1a2",
  storageBucket: "chat-kh-bd1a2.firebasestorage.app",
  messagingSenderId: "137397966071",
  appId: "1:137397966071:web:39ff39b4cdf5d2811e2ff2",
  measurementId: "G-PSNPNJW06N"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });
export const db = getFirestore(app);
