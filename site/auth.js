// Google sign-in and per-person storage for the hosted version of Overload.
// The app asks window.claude.use("db" | "user" | "downloads"); here those are answered by Firebase.
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, signOut } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, collection, getDoc, setDoc, deleteDoc, deleteField, onSnapshot,
  waitForPendingWrites, terminate, clearIndexedDbPersistence,
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const $ = id => document.getElementById(id);
const gate = $("gate"), btn = $("gate-google"), msg = $("gate-msg");
const wait = ms => new Promise(r => setTimeout(r, ms));
const say = text => { msg.textContent = text; msg.hidden = !text; };

function showGate(ready) {
  gate.hidden = false;
  document.documentElement.classList.add("gated");
  btn.hidden = !ready;
  $("gate-wait").hidden = true;
}
function hideGate() {
  gate.hidden = true;
  document.documentElement.classList.remove("gated");
}
function notice(text) {
  const n = $("sync-notice");
  n.textContent = text; n.hidden = false;
  clearTimeout(notice.t); notice.t = setTimeout(() => { n.hidden = true; }, 12000);
}

/* Firestore keeps writes on the device and sends them when there is signal, but its promise
   only settles once the server answers. Don't hold the app up for that in a gym basement:
   report an early failure to the app, and a late one in a notice. */
function saved(promise) {
  let handed = false;
  const settled = promise.catch(e => {
    if (handed) { console.error(e); notice("Some changes couldn't be saved online (" + e.code + "). Export a backup from Exercises › Settings."); return; }
    throw e;
  });
  return Promise.race([settled, wait(2000).then(() => { handed = true; })]);
}

function makeDb(fs) {
  const docRef = path => {
    const ref = doc(fs, path);
    return {
      id: ref.id, path,
      get: async () => { const d = await getDoc(ref); return { id: d.id, exists: d.exists(), data: () => d.data(), metadata: d.metadata }; },
      set: data => saved(setDoc(ref, data)),
      delete: () => saved(deleteDoc(ref)),
      /* change only these fields and exercises (null = remove); the rest of the document stays as it is */
      patch(fields, entries) {
        const data = {}, list = {};
        Object.entries(fields).forEach(([k, v]) => { data[k] = v === null ? deleteField() : v; });
        Object.entries(entries).forEach(([k, v]) => { list[k] = v === null ? deleteField() : v; });
        if (Object.keys(list).length) data.entries = list; /* an empty map here would wipe every exercise */
        return saved(setDoc(ref, data, { merge: true }));
      },
    };
  };
  return {
    doc: docRef,
    collection: path => ({
      path,
      doc: id => docRef(path + "/" + id),
      onSnapshot(next, error) {
        let lastFromCache = null;
        return onSnapshot(collection(fs, path), { includeMetadataChanges: true }, snap => {
          /* skip "write confirmed" events: nothing on screen changes */
          if (lastFromCache === snap.metadata.fromCache && !snap.docChanges().length) return;
          lastFromCache = snap.metadata.fromCache;
          next({ docs: snap.docs, size: snap.size, empty: snap.empty, metadata: snap.metadata });
        }, error);
      },
    }),
  };
}

const downloads = {
  async save({ filename, data }) {
    const url = URL.createObjectURL(data), a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  },
};

/* nothing of one person's log may greet the next one on a shared phone */
function forgetDevice() {
  try { Object.keys(localStorage).filter(k => k.startsWith("overload.") && k !== "overload.theme").forEach(k => localStorage.removeItem(k)); } catch (e) { /* storage blocked */ }
}

async function start() {
  let firebaseConfig, ownLoginHost;
  try { ({ firebaseConfig, ownLoginHost } = await import("./firebase-config.js")); } catch (e) { console.error(e); }
  if (!firebaseConfig) {
    showGate(false);
    say("Setup problem in firebase-config.js. Keep the words \"export const firebaseConfig =\" and check the commas.");
    return;
  }
  if (/PASTE_/.test(JSON.stringify(firebaseConfig))) {
    showGate(false);
    say("Setup isn't finished: add your Firebase config to firebase-config.js.");
    return;
  }
  /* our own address for the login pages keeps the login in the same storage as the app */
  const own = location.hostname === ownLoginHost;
  const app = initializeApp(own ? { ...firebaseConfig, authDomain: ownLoginHost } : firebaseConfig), auth = getAuth(app);
  /* opened from a home screen icon: a login window can't report back there, so go to Google and return */
  const fromIcon = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  auth.useDeviceLanguage();
  let current = null, leaving = false;

  onAuthStateChanged(auth, user => {
    if (leaving) return;
    if (current) { if (!user || user.uid !== current) { if (!user) localStorage.removeItem("overload.rest"); location.reload(); } return; }
    if (!user) { showGate(true); return; }

    current = user.uid;
    /* ask the browser not to clear the login and unsent sets when storage runs low */
    try { navigator.storage?.persist?.().catch(() => {}); } catch (e) { /* not supported */ }
    const fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
    window.overloadAccount = {
      label: user.email || user.displayName || "Google account",
      async signOut() {
        const sent = window.overloadDrain().then(() => waitForPendingWrites(fs));
        sent.catch(() => {});
        await Promise.race([sent, wait(8000).then(() => { throw new Error("offline"); })]);
        leaving = true;
        await signOut(auth);
        /* leave nothing behind on a shared phone or computer */
        try { await terminate(fs); await clearIndexedDbPersistence(fs); } catch (e) { console.warn(e); }
        forgetDevice();
        location.reload();
      },
    };
    hideGate();
    window.__overloadReady({ db: makeDb(fs), user: { id: async () => user.uid }, downloads });
  });

  /* Google refuses to sign people in inside in-app browsers */
  if (/Instagram|FBAN|FBAV|FB_IAB|Line\/|WhatsApp|; wv\)/i.test(navigator.userAgent)) {
    say("Google login doesn't work inside this app's browser. Open this link in Chrome or Safari.");
  }

  const explain = e => {
    const text = {
      "auth/popup-closed-by-user": "",
      "auth/cancelled-popup-request": "",
      "auth/popup-blocked": "Your browser blocked the login window. Allow pop-ups for this site and try again.",
      "auth/unauthorized-domain": "This web address isn't allowed yet. Add " + location.hostname + " in Firebase › Authentication › Settings › Authorized domains.",
      "auth/operation-not-allowed": "Google login is off. Turn it on in Firebase › Authentication › Sign-in method.",
      "auth/configuration-not-found": "Google login is off. Turn it on in Firebase › Authentication › Sign-in method.",
      "auth/network-request-failed": "No connection. Check your internet and try again.",
    }[e.code];
    say(text ?? "Couldn't log in (" + (e.code || e.message) + "). Try again.");
  };
  if (own) getRedirectResult(auth).catch(explain);

  btn.addEventListener("click", async () => {
    say(""); btn.disabled = true;
    try {
      const google = new GoogleAuthProvider();
      google.setCustomParameters({ prompt: "select_account" });
      if (own && fromIcon) { await signInWithRedirect(auth, google); return; }
      try { await signInWithPopup(auth, google); }
      catch (e) { if (own && e.code === "auth/popup-blocked") await signInWithRedirect(auth, google); else throw e; }
    } catch (e) {
      explain(e);
    } finally { btn.disabled = false; }
  });
}

start().catch(e => { console.error(e); showGate(false); say("Couldn't start (" + (e.code || e.message) + "). Reload the page to try again."); });
