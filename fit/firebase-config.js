// Same Firebase project as the rest of rjllanes.com (this web config is meant to be public).
export const firebaseConfig = {
  apiKey: "AIzaSyCMdtfXWZkJCXI4dNMKW49zgH-GZial4ao",
  authDomain: "rjllanes-812a1.firebaseapp.com",
  projectId: "rjllanes-812a1",
  storageBucket: "rjllanes-812a1.firebasestorage.app",
  messagingSenderId: "245372151354",
  appId: "1:245372151354:web:af6c39f13627d1174e7703"
};

// Only the owner's Google account gets in: SHA-256 of the owner's email (same check Card Room 21 uses),
// so the email itself never appears in this public code.
export const OWNER_HASH = "acdfba7b82915b57955b673bc946dcc3ae84841ac428acd77f1356a423489f7b";
