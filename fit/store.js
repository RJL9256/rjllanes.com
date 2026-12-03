// Data layer: Firestore when configured, otherwise this device's localStorage (demo mode).
import { firebaseConfig, OWNER_HASH } from "./firebase-config.js";
import { DEFAULT_SETTINGS, SEED, IMPORTS, applyImport } from "./seed.js";

export const DEMO = firebaseConfig.apiKey.startsWith("YOUR_");
const COLS = ["weighins", "prs", "workouts"];
const SDK = "https://www.gstatic.com/firebasejs/10.14.1";

/* ---------- Local (demo) store ---------- */
function localStore() {
  const KEY = "rjfit-v1";
  const listeners = new Set();
  let db;
  try { db = JSON.parse(localStorage.getItem(KEY)); } catch { db = null; }
  if (!db) {
    db = { settings: structuredClone(DEFAULT_SETTINGS), days: {} };
    for (const c of COLS) db[c] = SEED[c].map((d) => ({ id: uid(), ...d }));
    persist();
  }
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} }
  for (const imp of IMPORTS) {
    const done = db.settings.imports || [];
    if (done.includes(imp.key)) continue;
    const { split, adds, updates } = applyImport(imp, { ...DEFAULT_SETTINGS, ...db.settings }, db.workouts);
    db.settings = { ...db.settings, split, imports: [...done, imp.key] };
    for (const u of updates) db.workouts = db.workouts.map((w) => (w.id === u.id ? { ...u.data, id: u.id } : w));
    for (const a of adds) db.workouts.push({ id: uid(), ...a });
    persist();
  }
  function emit() { persist(); listeners.forEach((fn) => fn()); }
  return {
    mode: "demo",
    user: { email: "Demo mode (this device only)" },
    async signIn() {}, async signOut() {},
    onChange(fn) { listeners.add(fn); fn(); },
    get settings() { return db.settings; },
    list(col) { return db[col]; },
    day(key) { return db.days[key] || {}; },
    async saveSettings(patch) { db.settings = { ...db.settings, ...patch }; emit(); },
    async add(col, data) { db[col].push({ id: uid(), ...data }); emit(); },
    async remove(col, id) { db[col] = db[col].filter((d) => d.id !== id); emit(); },
    async update(col, id, data) { db[col] = db[col].map((d) => (d.id === id ? { ...data, id } : d)); emit(); },
    async setDay(key, data) { db.days[key] = { ...(db.days[key] || {}), ...data }; emit(); },
    async reset() { localStorage.removeItem(KEY); location.reload(); }
  };
}

/* ---------- Firebase store ---------- */
async function firebaseStore(onAuth) {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-auth.js`),
    import(`${SDK}/firebase-firestore.js`)
  ]);
  const app = initializeApp(firebaseConfig);
  const auth = A.getAuth(app);
  const fs = F.initializeFirestore(app, {
    localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() })
  });
  const provider = new A.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  const listeners = new Set();
  const data = { settings: null, weighins: [], prs: [], workouts: [], days: {} };
  let unsubs = [];
  const emit = () => listeners.forEach((fn) => fn());

  A.getRedirectResult(auth).catch((e) => onAuth({ error: e.message }));

  A.onAuthStateChanged(auth, async (user) => {
    unsubs.forEach((u) => u()); unsubs = [];
    if (!user) return onAuth({ user: null });
    if (!user.email || (await sha(user.email)) !== OWNER_HASH) {
      await A.signOut(auth);
      return onAuth({ user: null, error: `${user.email} doesn't have access.` });
    }
    const base = `users/${user.uid}`;
    const sref = F.doc(fs, base);
    try {
      const snap = await F.getDoc(sref);
      if (!snap.exists()) {
        const b = F.writeBatch(fs);
        b.set(sref, DEFAULT_SETTINGS);
        for (const c of COLS) for (const d of SEED[c]) b.set(F.doc(F.collection(fs, `${base}/${c}`)), d);
        await b.commit();
      }
      const current = { ...DEFAULT_SETTINGS, ...((await F.getDoc(sref)).data() || {}) };
      for (const imp of IMPORTS) {
        const done = current.imports || [];
        if (done.includes(imp.key)) continue;
        const qs = await F.getDocs(F.collection(fs, `${base}/workouts`));
        const { split, adds, updates } = applyImport(imp, current, qs.docs.map((d) => ({ id: d.id, ...d.data() })));
        const b = F.writeBatch(fs);
        b.set(sref, { split, imports: [...done, imp.key] }, { merge: true });
        for (const u of updates) { const { id, ...data } = u.data; b.set(F.doc(fs, `${base}/workouts/${u.id}`), data); }
        for (const a of adds) b.set(F.doc(F.collection(fs, `${base}/workouts`)), a);
        await b.commit();
        current.imports = [...done, imp.key];
      }
    } catch (e) {
      return onAuth({ user: null, rulesBlocked: e.code === "permission-denied", error: e.code === "permission-denied"
        ? "Signed in, but your Firestore rules don't allow Gym Tracker's data yet. Add the rule below in the Firebase console."
        : e.message });
    }
    unsubs.push(F.onSnapshot(sref, (s) => { data.settings = { ...DEFAULT_SETTINGS, ...s.data() }; emit(); }));
    for (const c of COLS) {
      unsubs.push(F.onSnapshot(F.collection(fs, `${base}/${c}`), (qs) => {
        data[c] = qs.docs.map((d) => ({ id: d.id, ...d.data() })); emit();
      }));
    }
    const since = new Date(); since.setDate(since.getDate() - 14);
    unsubs.push(F.onSnapshot(F.query(F.collection(fs, `${base}/days`), F.where(F.documentId(), ">=", dayKey(since))), (qs) => {
      data.days = {}; qs.docs.forEach((d) => (data.days[d.id] = d.data())); emit();
    }));
    store.base = base;
    onAuth({ user });
  });

  const store = {
    mode: "firebase",
    get user() { return auth.currentUser; },
    async signIn() {
      try { await A.signInWithPopup(auth, provider); }
      catch (e) {
        if (e.code === "auth/popup-closed-by-user") return;
        if (/popup-blocked|operation-not-supported/.test(e.code)) return A.signInWithRedirect(auth, provider);
        throw e;
      }
    },
    signOut: () => A.signOut(auth),
    onChange(fn) { listeners.add(fn); },
    get settings() { return data.settings; },
    list: (col) => data[col],
    day: (key) => data.days[key] || {},
    saveSettings: (patch) => F.setDoc(F.doc(fs, store.base), patch, { merge: true }),
    add: (col, d) => F.addDoc(F.collection(fs, `${store.base}/${col}`), d),
    remove: (col, id) => F.deleteDoc(F.doc(fs, `${store.base}/${col}/${id}`)),
    update: (col, id, d) => { const { id: _, ...data } = d; return F.setDoc(F.doc(fs, `${store.base}/${col}/${id}`), data); },
    setDay: (key, d) => F.setDoc(F.doc(fs, `${store.base}/days/${key}`), d, { merge: true })
  };
  return store;
}

export async function createStore(onAuth) {
  if (DEMO) { const s = localStore(); queueMicrotask(() => onAuth({ user: s.user })); return s; }
  return firebaseStore(onAuth);
}

export function dayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
async function sha(t) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t.trim().toLowerCase()));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
