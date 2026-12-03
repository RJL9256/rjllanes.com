// Data layer: Firestore when configured, otherwise this device's localStorage (demo mode).
//
// Privacy model
//   users/{uid}/...         your own data. Only you can read or write it.
//   gt_shares/{uid}         the summary you share (latest workout, best lifts, optional bodyweight).
//                           Readable only by the people listed in its `viewers`: friends you both accepted.
//   gt_codes/{code}         maps your friend code to your account, so a friend can send you a request.
//   gt_requests/{to}_{from} a friend request. Accepting it adds each person to the other's viewers;
//                           deleting it (decline / remove) takes both people off each other's lists.
import { firebaseConfig, OWNER_HASH } from "./firebase-config.js";
import { DEFAULT_SETTINGS, BLANK_SETTINGS, SEED, IMPORTS, PAY_IMPORTS, applyImport } from "./seed.js";

export const DEMO = firebaseConfig.apiKey.startsWith("YOUR_");
const COLS = ["weighins", "prs", "workouts", "payouts"];
const SDK = "https://www.gstatic.com/firebasejs/10.14.1";
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I, so codes are easy to read out
const newCode = () => Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");

/* ---------- Local (demo) store ---------- */
function localStore() {
  const blank = new URLSearchParams(location.search).has("blank"); // ?blank previews a friend's first sign-in
  const KEY = blank ? "rjfit-v1-blank" : "rjfit-v1";
  const listeners = new Set();
  let db;
  try { db = JSON.parse(localStorage.getItem(KEY)); } catch { db = null; }
  if (!db) {
    db = { settings: structuredClone(blank ? BLANK_SETTINGS : DEFAULT_SETTINGS), days: {} };
    for (const c of COLS) db[c] = blank ? [] : (SEED[c] || []).map((d) => ({ id: uid(), ...d }));
    persist();
  }
  for (const c of COLS) db[c] ||= [];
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
  if (!blank) for (const imp of PAY_IMPORTS) {
    const done = db.settings.imports || [];
    if (done.includes(imp.key)) continue;
    for (const e of imp.entries) db.payouts.push({ id: uid(), ...e });
    db.settings = { ...db.settings, imports: [...done, imp.key] };
    persist();
  }
  function emit() { persist(); listeners.forEach((fn) => fn()); }

  // Demo friends so the Friends tab can be tried without an account.
  const today = dayKey(), yesterday = dayKey(new Date(Date.now() - 864e5));
  const demoFriends = [
    { uid: "demo-a", name: "Andrew (demo)", bw: 176.4, showBw: true, weekCount: 4, updatedAt: Date.now() - 6 * 60e3,
      latest: { date: today, focus: "Push", minutes: 64, exercises: [
        { name: "Bench press", unit: "lbs", sets: [{ t: "W", w: 135, r: 8 }, { t: "N", w: 205, r: 5 }, { t: "N", w: 215, r: 3 }] },
        { name: "Machine chest fly", unit: "lbs", sets: [{ t: "N", w: 150, r: 10 }, { t: "N", w: 150, r: 9 }] }] },
      prs: [{ name: "Bench press", w: 215, r: 3, e1rm: 237, date: today }, { name: "Squat", w: 275, r: 5, e1rm: 321, date: yesterday }, { name: "Deadlift", w: 345, r: 3, e1rm: 380, date: yesterday }] },
    { uid: "demo-b", name: "Brody (demo)", bw: null, showBw: false, weekCount: 3, updatedAt: Date.now() - 3 * 3600e3,
      latest: { date: yesterday, focus: "Legs", minutes: 72, exercises: [
        { name: "Squat", unit: "lbs", sets: [{ t: "N", w: 315, r: 5 }, { t: "N", w: 335, r: 3 }] }] },
      prs: [{ name: "Squat", w: 335, r: 3, e1rm: 369, date: yesterday }, { name: "Bench press", w: 225, r: 2, e1rm: 240, date: yesterday }] }
  ];
  const social = {
    me: { uid: "me", name: blank ? "" : "RJ" },
    code: "DEMO42",
    friends: blank ? [] : demoFriends,
    requests: blank ? [] : [{ id: "me_demo-c", from: "demo-c", to: "me", fromName: "Jordan (demo)", status: "pending" }],
    shareCount: 0,
    error: ""
  };
  social.shareCount = social.friends.length;

  return {
    mode: "demo",
    isOwner: !blank,
    user: { email: "Demo mode (this device only)", displayName: blank ? "" : "RJ", uid: "me" },
    async signIn() {}, async signOut() {},
    onChange(fn) { listeners.add(fn); fn(); },
    get settings() { return db.settings; },
    list(col) { return db[col]; },
    day(key) { return db.days[key] || {}; },
    async saveSettings(patch) { db.settings = { ...db.settings, ...patch }; emit(); },
    async add(col, data) { db[col].push({ id: uid(), ...data }); emit(); },
    async remove(col, id) { db[col] = db[col].filter((d) => d.id !== id); emit(); },
    async update(col, id, data) { const { id: _, ...rest } = data; if (db[col].some((d) => d.id === id)) db[col] = db[col].map((d) => (d.id === id ? { ...rest, id } : d)); else db[col].push({ ...rest, id }); emit(); },
    newId: () => uid(),
    async putImage(id, dataUrl) { try { localStorage.setItem(`${KEY}-img-${id}`, dataUrl); } catch { throw new Error("This device's demo storage is full."); } },
    async getImage(id) { return localStorage.getItem(`${KEY}-img-${id}`); },
    async removeImage(id) { localStorage.removeItem(`${KEY}-img-${id}`); },
    async setDay(key, data) { db.days[key] = { ...(db.days[key] || {}), ...data }; emit(); },
    async reset() { localStorage.removeItem(KEY); location.reload(); },
    social,
    async publishShare() {},
    async sendRequest(code) {
      if (code.trim().toUpperCase() === social.code) throw new Error("That's your own code.");
      throw new Error("Friend codes work once you're signed in on rjllanes.com/fit.");
    },
    async acceptRequest(id) {
      social.requests = social.requests.filter((r) => r.id !== id);
      social.friends = [...social.friends, { uid: "demo-c", name: "Jordan (demo)", bw: 189.2, showBw: true, weekCount: 2, updatedAt: Date.now(),
        latest: null, prs: [{ name: "Deadlift", w: 405, r: 1, e1rm: 405, date: today }] }];
      social.shareCount = social.friends.length; emit();
    },
    async declineRequest(id) { social.requests = social.requests.filter((r) => r.id !== id); emit(); },
    async removeFriend(otherUid) { social.friends = social.friends.filter((f) => f.uid !== otherUid); social.shareCount = social.friends.length; emit(); }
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
  const data = { settings: null, weighins: [], prs: [], workouts: [], payouts: [], days: {} };
  const social = { me: null, code: null, friends: [], requests: [], shareCount: 0, error: "" };
  let unsubs = [], isOwner = false, lastViewers = null;
  const emit = () => listeners.forEach((fn) => fn());
  const defaults = () => (isOwner ? DEFAULT_SETTINGS : BLANK_SETTINGS);

  A.getRedirectResult(auth).catch((e) => onAuth({ error: e.message }));

  A.onAuthStateChanged(auth, async (user) => {
    unsubs.forEach((u) => u()); unsubs = [];
    lastViewers = null;
    social.friends = []; social.requests = []; social.code = null; social.shareCount = 0;
    if (!user) return onAuth({ user: null });
    isOwner = !!user.email && (await sha(user.email)) === OWNER_HASH;
    const base = `users/${user.uid}`;
    const sref = F.doc(fs, base);
    try {
      const snap = await F.getDoc(sref);
      if (!snap.exists()) {
        // First sign-in: the owner gets their tracker data, everyone else a blank slate.
        const first = (user.displayName || "").split(" ")[0];
        const b = F.writeBatch(fs);
        b.set(sref, { ...defaults(), profile: { ...defaults().profile, name: isOwner ? "RJ" : first } });
        if (isOwner) for (const c of COLS) for (const d of SEED[c] || []) b.set(F.doc(F.collection(fs, `${base}/${c}`)), d);
        await b.commit();
      }
      const current = { ...defaults(), ...((await F.getDoc(sref)).data() || {}) };
      if (isOwner) for (const imp of IMPORTS) {
        const done = current.imports || [];
        if (done.includes(imp.key)) continue;
        const qs = await F.getDocs(F.collection(fs, `${base}/workouts`));
        const { split, adds, updates } = applyImport(imp, current, qs.docs.map((d) => ({ id: d.id, ...d.data() })));
        const b = F.writeBatch(fs);
        b.set(sref, { split, imports: [...done, imp.key] }, { merge: true });
        for (const u of updates) { const { id, ...rest } = u.data; b.set(F.doc(fs, `${base}/workouts/${u.id}`), rest); }
        for (const a of adds) b.set(F.doc(F.collection(fs, `${base}/workouts`)), a);
        await b.commit();
        current.imports = [...done, imp.key];
      }
      if (isOwner) for (const imp of PAY_IMPORTS) {
        const done = current.imports || [];
        if (done.includes(imp.key)) continue;
        const b = F.writeBatch(fs);
        b.set(sref, { imports: [...done, imp.key] }, { merge: true });
        for (const e of imp.entries) b.set(F.doc(F.collection(fs, `${base}/payouts`)), e);
        await b.commit();
        current.imports = [...done, imp.key];
      }
      social.me = { uid: user.uid, name: current.profile?.name || user.displayName || "", photo: user.photoURL || null };
      social.code = current.friendCode || null;
    } catch (e) {
      return onAuth({ user: null, rulesBlocked: e.code === "permission-denied", error: e.code === "permission-denied"
        ? "Signed in, but your Firestore rules don't allow Gym Tracker's data yet. Add the rule below in the Firebase console."
        : e.message });
    }
    unsubs.push(F.onSnapshot(sref, (s) => { data.settings = { ...defaults(), ...s.data() }; emit(); }));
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
    startSocial(user);
    onAuth({ user });
  });

  /* ----- friends ----- */
  const socialFail = (e) => {
    social.error = e?.code === "permission-denied" ? "rules" : (e?.message || String(e));
    emit();
  };
  async function ensureCode(user) {
    if (social.code) return;
    for (let tries = 0; tries < 5; tries++) {
      const code = newCode(), ref = F.doc(fs, `gt_codes/${code}`);
      if ((await F.getDoc(ref)).exists()) continue;
      await F.setDoc(ref, { uid: user.uid, name: social.me?.name || "" });
      await F.setDoc(F.doc(fs, `users/${user.uid}`), { friendCode: code }, { merge: true });
      social.code = code; emit(); return;
    }
  }
  function startSocial(user) {
    social.error = "";
    ensureCode(user).catch(socialFail);
    unsubs.push(F.onSnapshot(F.query(F.collection(fs, "gt_shares"), F.where("viewers", "array-contains", user.uid)), (qs) => {
      social.friends = qs.docs.map((d) => ({ uid: d.id, ...d.data(), updatedAt: d.data().updatedAt?.toMillis?.() || null }));
      emit();
    }, socialFail));
    const byId = new Map();
    const onReq = (qs) => {
      qs.docChanges().forEach((ch) => (ch.type === "removed" ? byId.delete(ch.doc.id) : byId.set(ch.doc.id, { id: ch.doc.id, ...ch.doc.data() })));
      social.requests = [...byId.values()];
      syncViewers(user.uid).catch(socialFail);
      emit();
    };
    unsubs.push(F.onSnapshot(F.query(F.collection(fs, "gt_requests"), F.where("to", "==", user.uid)), onReq, socialFail));
    unsubs.push(F.onSnapshot(F.query(F.collection(fs, "gt_requests"), F.where("from", "==", user.uid)), onReq, socialFail));
  }
  // Who may read my shared summary: exactly the people with an accepted request, in either direction.
  async function syncViewers(me) {
    const viewers = [...new Set(social.requests.filter((r) => r.status === "accepted").map((r) => (r.from === me ? r.to : r.from)))].sort();
    social.shareCount = viewers.length;
    const key = viewers.join(",");
    if (key === lastViewers) return;
    lastViewers = key;
    await F.setDoc(F.doc(fs, `gt_shares/${me}`), { viewers }, { merge: true });
  }

  const store = {
    mode: "firebase",
    get user() { return auth.currentUser; },
    get isOwner() { return isOwner; },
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
    update: (col, id, d) => { const { id: _, ...rest } = d; return F.setDoc(F.doc(fs, `${store.base}/${col}/${id}`), rest); },
    setDay: (key, d) => F.setDoc(F.doc(fs, `${store.base}/days/${key}`), d, { merge: true }),
    // Payout screenshots live in their own docs so the list stays light; they load when you open one.
    newId: () => F.doc(F.collection(fs, `${store.base}/payouts`)).id,
    putImage: (id, dataUrl) => F.setDoc(F.doc(fs, `${store.base}/payimgs/${id}`), { data: dataUrl }),
    async getImage(id) { const d = await F.getDoc(F.doc(fs, `${store.base}/payimgs/${id}`)); return d.exists() ? d.data().data : null; },
    removeImage: (id) => F.deleteDoc(F.doc(fs, `${store.base}/payimgs/${id}`)),
    social,
    async publishShare(payload) {
      const me = auth.currentUser?.uid; if (!me) return;
      await F.setDoc(F.doc(fs, `gt_shares/${me}`), { ...payload, updatedAt: F.serverTimestamp() }, { merge: true }).catch(socialFail);
      if (social.code && payload.name) F.setDoc(F.doc(fs, `gt_codes/${social.code}`), { uid: me, name: payload.name }).catch(() => {});
    },
    async sendRequest(raw) {
      const me = auth.currentUser.uid, code = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (code.length !== 6) throw new Error("Friend codes are 6 letters and numbers.");
      if (code === social.code) throw new Error("That's your own code.");
      const target = await F.getDoc(F.doc(fs, `gt_codes/${code}`));
      if (!target.exists()) throw new Error("No one has that code. Double-check it with your friend.");
      const to = target.data().uid;
      const theirs = social.requests.find((r) => r.from === to && r.to === me);
      if (theirs) return F.updateDoc(F.doc(fs, `gt_requests/${theirs.id}`), { status: "accepted" }); // they already invited you
      if (social.requests.some((r) => r.from === me && r.to === to)) throw new Error("You already sent them a request.");
      await F.setDoc(F.doc(fs, `gt_requests/${to}_${me}`), {
        from: me, to, fromName: social.me?.name || auth.currentUser.displayName || "", toName: target.data().name || "",
        status: "pending", createdAt: F.serverTimestamp()
      });
    },
    acceptRequest: (id) => F.updateDoc(F.doc(fs, `gt_requests/${id}`), { status: "accepted" }),
    declineRequest: (id) => F.deleteDoc(F.doc(fs, `gt_requests/${id}`)),
    async removeFriend(otherUid) {
      const me = auth.currentUser.uid;
      for (const r of social.requests.filter((x) => (x.from === me && x.to === otherUid) || (x.from === otherUid && x.to === me))) {
        await F.deleteDoc(F.doc(fs, `gt_requests/${r.id}`));
      }
    }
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
