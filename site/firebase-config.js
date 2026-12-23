// Your Firebase web config. These values are not secret: they only say which project to talk to.
// What keeps each person's data private is firestore.rules.
export const firebaseConfig = {
  apiKey: "AIzaSyAXOkKbzeLcRAe_iZsHz1r3CPUTbujjBq0",
  authDomain: "overload-4de11.firebaseapp.com",
  projectId: "overload-4de11",
  storageBucket: "overload-4de11.firebasestorage.app",
  messagingSenderId: "167044711484",
  appId: "1:167044711484:web:f1a142199f8bf65fc2ef39",
};

// On this address the Google login runs through the site itself (netlify.toml forwards /__/auth/ to Firebase),
// so iPhones don't treat it as another website. The address must be listed under Authorized redirect URIs of the
// web client in Google Cloud, as https://<address>/__/auth/handler.
export const ownLoginHost = "myoverload.netlify.app";
