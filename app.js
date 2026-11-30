
import { auth, googleProvider, db } from "./firebase.js";
import {
  signInWithPopup, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  collection, doc, getDoc, getDocs, query, where, setDoc, addDoc,
  onSnapshot, orderBy, serverTimestamp, limit
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const $ = (id) => document.getElementById(id);
const authScreen = $("authScreen"), appScreen = $("appScreen");
let currentUser = null, myProfile = null, activeFriend = null;
let stopContacts = null, stopMessages = null, toastTimer = null;

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 5000);
}

function setAuthError(message = "") {
  $("authError").textContent = message;
}

function safeText(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[c]));
}

function makePublicId() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "KH-";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

async function ensureProfile(user) {
  const ref = doc(db, "profiles", user.uid);
  const existing = await getDoc(ref);
  if (existing.exists()) return existing.data();

  let publicId = makePublicId();

  for (let tries = 0; tries < 8; tries++) {
    const q = query(
      collection(db, "profiles"),
      where("publicId", "==", publicId),
      limit(1)
    );
    const found = await getDocs(q);
    if (found.empty) break;
    publicId = makePublicId();
  }

  const profile = {
    uid: user.uid,
    publicId,
    displayName: user.displayName || "مستخدم Chat-KH",
    photoURL: user.photoURL || "",
    createdAt: serverTimestamp()
  };

  await setDoc(ref, profile);
  return profile;
}

function showApp(profile) {
  myProfile = profile;
  authScreen.classList.add("hidden");
  appScreen.classList.remove("hidden");

  $("myName").textContent = profile.displayName || "مستخدم";
  $("myPublicId").textContent = profile.publicId || "";
  $("myPhoto").src = profile.photoURL || "";
  $("profilePhoto").src = profile.photoURL || "";

  startContacts();
}

function showAuth() {
  appScreen.classList.add("hidden");
  authScreen.classList.remove("hidden");

  if (stopContacts) stopContacts();
  if (stopMessages) stopMessages();

  stopContacts = stopMessages = null;
  activeFriend = null;
  myProfile = null;
}

$("googleBtn").addEventListener("click", async () => {
  setAuthError("");
  $("googleBtn").disabled = true;

  try {
    await signInWithPopup(auth, googleProvider);
  } catch (e) {
    console.error(e);

    const messages = {
      "auth/popup-closed-by-user": "أغلقت نافذة تسجيل الدخول قبل إكمال العملية.",
      "auth/unauthorized-domain": "نطاق الموقع غير مصرح به في Firebase.",
      "auth/popup-blocked": "المتصفح منع النافذة المنبثقة. اسمح بالنوافذ المنبثقة ثم أعد المحاولة."
    };

    setAuthError(messages[e.code] || `تعذر تسجيل الدخول: ${e.message}`);
  } finally {
    $("googleBtn").disabled = false;
  }
});

$("logoutBtn").addEventListener("click", async () => {
  try {
    await signOut(auth);
    toast("تم تسجيل الخروج");
  } catch (e) {
    console.error(e);
    toast("تعذر تسجيل الخروج");
  }
});

onAuthStateChanged(auth, async user => {
  currentUser = user;

  if (!user) {
    showAuth();
    return;
  }

  try {
    const profile = await ensureProfile(user);
    showApp(profile);
  } catch (e) {
    console.error("PROFILE ERROR:", e);
    showAuth();
    setAuthError(
      "تم تسجيل الدخول، لكن تعذر إنشاء ملفك في قاعدة البيانات. تأكد من نشر قواعد Firestore."
    );
  }
});

function startContacts() {
  if (stopContacts) stopContacts();

  const ref = collection(db, "profiles", currentUser.uid, "contacts");

  stopContacts = onSnapshot(ref, snap => {
    const list = $("contactsList");
    list.innerHTML = "";
    $("contactCount").textContent = snap.size;

    if (snap.empty) {
      list.innerHTML = '<div class="empty-small">لا توجد محادثات بعد</div>';
      return;
    }

    const contacts = snap.docs.map(d => d.data())
      .sort((a, b) => (a.displayName || "").localeCompare(b.displayName || ""));

    for (const friend of contacts) {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "contact" +
        (activeFriend?.uid === friend.uid ? " selected" : "");

      item.innerHTML = `
        <img src="${safeText(friend.photoURL || "")}" alt="">
        <span>
          <strong>${safeText(friend.displayName || "صديق")}</strong>
          <small>${safeText(friend.publicId || "")}</small>
        </span>
      `;

      item.addEventListener("click", () => openChat(friend));
      list.appendChild(item);
    }
  }, err => {
    console.error("CONTACTS ERROR:", err);
    toast("تعذر تحميل الأصدقاء: " + err.code);
  });
}

$("addFriendBtn").addEventListener("click", addFriend);
$("friendId").addEventListener("keydown", e => {
  if (e.key === "Enter") addFriend();
});

async function addFriend() {
  const publicId = $("friendId").value.trim().toUpperCase();
  $("friendStatus").textContent = "";

  if (!/^KH-[A-Z0-9]{6}$/.test(publicId)) {
    $("friendStatus").textContent = "اكتب ID بالشكل KH-XXXXXX";
    return;
  }

  if (!currentUser || publicId === myProfile.publicId) {
    $("friendStatus").textContent = "لا يمكنك إضافة نفسك.";
    return;
  }

  $("addFriendBtn").disabled = true;

  try {
    const q = query(
      collection(db, "profiles"),
      where("publicId", "==", publicId),
      limit(1)
    );

    const result = await getDocs(q);

    if (result.empty) {
      $("friendStatus").textContent = "لم نعثر على مستخدم بهذا ID.";
      return;
    }

    const friend = result.docs[0].data();

    await setDoc(
      doc(db, "profiles", currentUser.uid, "contacts", friend.uid),
      {
        uid: friend.uid,
        publicId: friend.publicId,
        displayName: friend.displayName,
        photoURL: friend.photoURL || "",
        addedAt: serverTimestamp()
      }
    );

    $("friendId").value = "";
    $("friendStatus").textContent = "تمت إضافة الصديق إلى قائمتك.";
    toast("تمت إضافة الصديق");
    openChat(friend);

  } catch (e) {
    console.error("ADD FRIEND ERROR:", e);
    $("friendStatus").textContent =
      "تعذرت الإضافة: " + e.code + " - " + e.message;
  } finally {
    $("addFriendBtn").disabled = false;
  }
}

function chatIdFor(a, b) {
  return [a, b].sort().join("_");
}

async function openChat(friend) {
  activeFriend = friend;

  if (stopMessages) stopMessages();

  $("emptyChat").classList.add("hidden");
  $("chatView").classList.remove("hidden");
  $("chatName").textContent = friend.displayName || "صديق";
  $("chatId").textContent = friend.publicId || "";
  $("chatPhoto").src = friend.photoURL || "";

  const chatId = chatIdFor(currentUser.uid, friend.uid);
  const chatRef = doc(db, "chats", chatId);

  try {
    const existing = await getDoc(chatRef);

    if (!existing.exists()) {
      await setDoc(chatRef, {
        members: [currentUser.uid, friend.uid].sort(),
        createdAt: serverTimestamp(),
        lastMessage: "",
        lastMessageAt: serverTimestamp()
      });
    }

    const messagesRef = collection(db, "chats", chatId, "messages");
    const q = query(
      messagesRef,
      orderBy("createdAt", "asc"),
      limit(150)
    );

    stopMessages = onSnapshot(q, snap => {
      const box = $("messages");
      box.innerHTML = "";

      snap.forEach(d => {
        const m = d.data();
        const bubble = document.createElement("div");

        bubble.className = "bubble " +
          (m.senderId === currentUser.uid ? "mine" : "theirs");

        const time = m.createdAt?.toDate
          ? m.createdAt.toDate().toLocaleTimeString("ar", {
              hour: "2-digit",
              minute: "2-digit"
            })
          : "";

        bubble.innerHTML = `${safeText(m.text || "")}<time>${time}</time>`;
        box.appendChild(bubble);
      });

      box.scrollTop = box.scrollHeight;

    }, err => {
      console.error("MESSAGES LISTENER ERROR:", err);
      toast("تعذر تحميل الرسائل: " + err.code);
    });

  } catch (e) {
    console.error("OPEN CHAT ERROR:", e);
    toast("تعذر فتح المحادثة: " + e.code + " - " + e.message);
  }
}

$("messageForm").addEventListener("submit", async e => {
  e.preventDefault();

  const text = $("messageInput").value.trim();

  if (!text || !activeFriend || !currentUser) return;

  const send = $("sendBtn");
  send.disabled = true;

  const chatId = chatIdFor(currentUser.uid, activeFriend.uid);

  try {
    await addDoc(
      collection(db, "chats", chatId, "messages"),
      {
        text,
        senderId: currentUser.uid,
        createdAt: serverTimestamp()
      }
    );

    $("messageInput").value = "";
    toast("تم إرسال الرسالة");

  } catch (e) {
    console.error("SEND MESSAGE ERROR:", e);

    toast(
      "خطأ الإرسال: " +
      (e.code || "unknown") +
      " - " +
      (e.message || "خطأ غير معروف")
    );

  } finally {
    send.disabled = false;
  }
});

$("copyIdBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(myProfile.publicId);
    toast("تم نسخ ID");
  } catch (e) {
    toast(`ID الخاص بك: ${myProfile.publicId}`);
  }
});
