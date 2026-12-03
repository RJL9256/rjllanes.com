import { createStore, dayKey, DEMO } from "./store.js";
import { DEFAULT_SETTINGS } from "./seed.js";

const $ = (s, el = document) => el.querySelector(s);
const app = $("#app");
let store;
const SHOW_FOOD = false; // food is logged in MyFitnessPal for now; set to true to bring the Food tab back
let tab = localStorage.getItem("rjfit-tab") || "home";
let logSeg = "weighins";
let authError = "";
let rulesHelp = false;
// Payouts is only for the owner; friends never get the tab.
const tabsFor = (owner) => ["home", "log", ...(SHOW_FOOD ? ["food"] : []), "train", "friends", ...(owner ? ["payouts"] : []), "supps"];
let TABS = tabsFor(false);
let lastTab = localStorage.getItem("rjfit-tab") || "home";

/* ---------- helpers ---------- */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const n1 = (x) => (Math.round(x * 10) / 10).toLocaleString("en-US", { maximumFractionDigits: 1 });
const n0 = (x) => Math.round(x).toLocaleString("en-US");
const sign = (x) => (x > 0 ? "+" : x < 0 ? "−" : "") + n1(Math.abs(x));
const fmtDate = (k, opts = { month: "short", day: "numeric" }) => new Date(k + "T12:00").toLocaleDateString("en-US", opts);
const today = () => dayKey();
const byDate = (a, b) => a.date.localeCompare(b.date);
const pct = (v, max) => Math.max(0, Math.min(100, (v / max) * 100));

function weights() { return [...store.list("weighins")].sort(byDate); }
function currentWeight() { const w = weights(); return w.length ? w[w.length - 1].weight : (store.settings.profile?.start ?? null); }
const LIFT_NAMES = { squat: ["squat", "back squat", "barbell squat"], bench: ["bench press", "barbell bench press"], deadlift: ["deadlift", "conventional deadlift"], clean: ["power clean"] };
function liftBest(id) {
  const lift = store.settings.lifts.find((l) => l.id === id);
  const names = LIFT_NAMES[id] || [norm(lift?.name)];
  const c = store.list("prs").filter((p) => p.lift === id).map((p) => ({ weight: p.weight, date: p.date }));
  for (const w of store.list("workouts")) for (const ex of w.exercises || []) {
    if (!names.includes(norm(ex.name))) continue;
    for (const s of ex.sets || []) if (s.t !== "W" && s.w > 0 && s.r > 0) c.push({ weight: s.w, date: w.date });
  }
  if (!c.length) return null;
  return c.reduce((a, b) => (b.weight > a.weight || (b.weight === a.weight && b.date > a.date) ? b : a));
}
function daysUntil(k) { return k ? Math.ceil((new Date(k + "T00:00") - new Date(today() + "T00:00")) / 864e5) : null; }
const has = (v) => typeof v === "number" && !isNaN(v);


/* ---------- theme ---------- */
const DEFAULT_THEME = { accent: "#c6f432", p: "#ff5c8a", f: "#ffc53d", c: "#4cc9f0", glow: true, glass: "liquid", motion: false };
const ACCENTS = ["#c6f432", "#34d399", "#22d3ee", "#60a5fa", "#a78bfa", "#f472b6", "#fb7185", "#fb923c", "#facc15", "#f5f5f5"];
const PALETTES = {
  Classic: { p: "#ff5c8a", f: "#ffc53d", c: "#4cc9f0" },
  Ocean: { p: "#38bdf8", f: "#a78bfa", c: "#2dd4bf" },
  Sunset: { p: "#fb7185", f: "#fb923c", c: "#facc15" },
  Mono: { p: "#e5e7eb", f: "#9ca3af", c: "#6b7280" }
};

/* ---------- light that follows your finger and the phone's tilt ---------- */
const root = document.documentElement;
function setLight(x, y) {
  x = Math.max(0, Math.min(1, x)); y = Math.max(0, Math.min(1, y));
  root.style.setProperty("--lx", x.toFixed(3));
  root.style.setProperty("--ly", y.toFixed(3));
  root.style.setProperty("--la", (100 + (x - 0.5) * 120).toFixed(1) + "deg");
}
setLight(0.3, 0.2);
addEventListener("pointermove", (e) => setLight(e.clientX / innerWidth, e.clientY / innerHeight), { passive: true });
let motionOn = false;
function onTilt(e) { if (e.gamma == null) return; setLight(0.5 + e.gamma / 70, 0.5 + (e.beta - 45) / 90); }
function setMotion(on) {
  if (on === motionOn) return;
  motionOn = on;
  if (on) addEventListener("deviceorientation", onTilt); else removeEventListener("deviceorientation", onTilt);
}
async function askMotion() {
  try {
    if (typeof DeviceOrientationEvent !== "undefined" && DeviceOrientationEvent.requestPermission) {
      return (await DeviceOrientationEvent.requestPermission()) === "granted";
    }
    return true;
  } catch { return false; }
}
// Chromium can bend what's behind the glass (true refraction); Safari gets the clear glass + highlights.
if (navigator.userAgentData) root.classList.add("refract");

function inkFor(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const L = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return L > 0.55 ? "#11140c" : "#ffffff";
}
function applyTheme(t) {
  t = { ...DEFAULT_THEME, ...(t || {}) };
  const r = document.documentElement.style;
  r.setProperty("--accent", t.accent);
  r.setProperty("--accent-ink", inkFor(t.accent));
  r.setProperty("--c-p", t.p); r.setProperty("--c-f", t.f); r.setProperty("--c-c", t.c);
  r.setProperty("--glow", t.glow ? 1 : 0);
  document.documentElement.dataset.glass = t.glass;
  setMotion(t.motion);
  try { localStorage.setItem("rjfit-theme", JSON.stringify(t)); } catch {}
}
try { applyTheme(JSON.parse(localStorage.getItem("rjfit-theme"))); } catch { applyTheme(); }

function appearanceSheet() {
  const saved = { ...DEFAULT_THEME, ...(store.settings.theme || {}) };
  let t = { ...saved }, saving = false;
  const dlg = document.createElement("dialog");
  dlg.className = "sheet";
  const draw = () => {
    dlg.innerHTML = `${sheetHead("Appearance", "Settings")}
      <div class="grid-gap">
        <p class="label">Accent</p>
        <div class="swatches">${ACCENTS.map((c) => `<button class="swatch ${c === t.accent ? "on" : ""}" style="background:${c}" data-accent="${c}" aria-label="${c}"></button>`).join("")}</div>
        <label class="color-row"><span><i class="dot" style="background:${t.accent}"></i>Custom accent</span><input type="color" data-key="accent" value="${t.accent}"></label>
        <p class="label">Macro colors</p>
        <div class="swatches">${Object.entries(PALETTES).map(([n, p]) => `<button class="pill-btn sm ghost" data-pal="${n}">${n}</button>`).join("")}</div>
        ${[["p", "Protein"], ["f", "Fat"], ["c", "Carbs"]].map(([k, l]) => `<label class="color-row"><span><i class="dot" style="background:${t[k]}"></i>${l}</span><input type="color" data-key="${k}" value="${t[k]}"></label>`).join("")}
        <p class="label">Glass</p>
        <div class="seg glass two">${[["liquid", "Liquid"], ["frosted", "Frosted"]].map(([k, l]) => `<button class="${t.glass === k ? "on" : ""}" data-glass-style="${k}">${l}</button>`).join("")}</div>
        <div class="color-row"><span>Tilt highlights<br><small class="muted">Glare moves as you tilt your phone</small></span><button class="toggle ${t.motion ? "on" : ""}" data-motion aria-label="Tilt highlights"></button></div>
        <div class="color-row"><span>Background glow</span><button class="toggle ${t.glow ? "on" : ""}" data-glow aria-label="Background glow"></button></div>
        <div class="preview"><span class="pill-btn sm">Button</span><span class="chip good">Done</span><div class="bar" style="flex:1;min-width:80px"><span style="width:62%"></span></div></div>
        <div class="row gap"><button class="pill-btn ghost" data-reset>Reset</button><button class="pill-btn" style="flex:1" data-save>Save</button></div>
      </div>`;
  };
  draw();
  const set = (patch) => { t = { ...t, ...patch }; applyTheme(t); draw(); };
  dlg.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    e.stopPropagation();
    if (b.dataset.accent) set({ accent: b.dataset.accent });
    else if (b.dataset.pal) set(PALETTES[b.dataset.pal]);
    else if ("glow" in b.dataset) set({ glow: !t.glow });
    else if (b.dataset.glassStyle) set({ glass: b.dataset.glassStyle });
    else if ("motion" in b.dataset) { const on = !t.motion; if (on && !(await askMotion())) return; set({ motion: on }); }
    else if ("reset" in b.dataset) set({ ...DEFAULT_THEME });
    else if ("save" in b.dataset) { saving = true; await store.saveSettings({ theme: t }); dlg.close(); }
    else if ("x" in b.dataset) dlg.close();
  });
  dlg.addEventListener("input", (e) => { if (e.target.dataset.key) { t[e.target.dataset.key] = e.target.value; applyTheme(t); } });
  dlg.addEventListener("change", (e) => { if (e.target.dataset.key) draw(); });
  dlg.addEventListener("close", () => { if (!saving) applyTheme(saved); dlg.remove(); });
  document.body.append(dlg);
  dlg.showModal();
}

/* ---------- shared layout pieces, so every page and sheet is built the same way ---------- */
const longDate = () => fmtDate(today(), { weekday: "long", month: "long", day: "numeric" });
function pageHead(title, action = "") {
  return `<header class="top"><div><p class="eyebrow">${longDate()}</p><h1>${title}</h1></div>${action}</header>`;
}
function cardHead(title, right = "") {
  return `<div class="card-head"><h2>${title}</h2>${right}</div>`;
}
function sheetHead(title, eyebrow = "", extra = "") {
  return `<div class="sheet-head"><div>${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ""}<h2 class="sheet-title">${title}</h2></div>
    <div class="row gap">${extra}<button type="button" class="x" data-x data-close aria-label="Close">×</button></div></div>`;
}

/* ---------- render ---------- */
const TAB_ICONS = [["home", "Home", "M3 11l9-8 9 8v10a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1z"],
  ["log", "Log", "M4 19h16M7 16V9m5 7V5m5 11v-4"],
  ["food", "Food", "M7 3v8a3 3 0 006 0V3M10 3v18M17 3c-1.5 2-2 4-2 6s1 3 2 3v9"],
  ["train", "Train", "M6 8v8M3 10v4m15-6v8m3-6v4M6 12h12"],
  ["friends", "Friends", "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5M16 4.3a3.5 3.5 0 010 6.4M18 14.8c2.1.6 3.5 2.4 3.5 5.2"],
  ["payouts", "Payouts", "M12 3v18M16.5 7.5c0-1.7-2-3-4.5-3S7.5 5.8 7.5 7.5s2 2.6 4.5 3 4.5 1.3 4.5 3-2 3-4.5 3-4.5-1.3-4.5-3"],
  ["supps", "Supps", "M9 4h6v4a6 6 0 01-6 0zM8 8l-2 12h12L16 8"]];

function render() {
  if (!store?.settings) return;
  const s = store.settings;
  if (!document.querySelector('dialog[open]')) applyTheme(s.theme);
  const views = { home: viewHome, log: viewLog, food: viewFood, train: viewTrain, friends: viewFriends, payouts: viewPayouts, supps: viewSupps };
  let nav = app.querySelector(".tabbar");
  if (!nav) {
    TABS = tabsFor(!!store.isOwner);
    if (!TABS.includes(tab)) tab = "home";
    // First paint (or after the sign-in screen): build the shell once. Later renders only swap the page.
    app.innerHTML = `<main class="view"></main><div class="bg"><i></i><i></i><i></i></div>
      <nav class="tabbar glass lens" style="--n:${TABS.length}"><span class="tab-ind" style="--i:${TABS.indexOf(tab)}"></span>
      ${TAB_ICONS.filter(([id]) => TABS.includes(id)).map(([id, label, d]) => `<button class="tab" data-tab="${id}" aria-label="${label}"><svg viewBox="0 0 24 24"><path d="${d}"/></svg><span>${label}</span></button>`).join("")}
      </nav>`;
    nav = app.querySelector(".tabbar");
    lastTab = tab;
  }
  app.querySelector("main.view").innerHTML = (views[tab] || viewHome)(s);
  if (drag?.moved) return; // the finger owns the bubble right now
  nav.querySelectorAll(".tab").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  if (lastTab !== tab) {
    const ind = nav.querySelector(".tab-ind");
    ind.style.setProperty("--i", TABS.indexOf(tab));
    ind.classList.remove("moving"); void ind.offsetWidth; ind.classList.add("moving");
    lastTab = tab;
  }
}

const MC = { cal: "var(--c-cal)", p: "var(--c-p)", c: "var(--c-c)", f: "var(--c-f)" };

// Smoothed "trend weight": exponential moving average over daily weigh-ins, so one salty day doesn't swing it.
function trendSeries(w) {
  let t = null, prevDate = null;
  return w.map((x) => {
    if (t === null) t = x.weight;
    else {
      const days = Math.max(1, (new Date(x.date) - new Date(prevDate)) / 864e5);
      const a = 1 - Math.pow(0.9, days);
      t = t + a * (x.weight - t);
    }
    prevDate = x.date;
    return { date: x.date, trend: t, weight: x.weight };
  });
}
function weeklyChange(tr) {
  if (tr.length < 2) return null;
  const last = tr[tr.length - 1], cutoff = +new Date(last.date) - 7 * 864e5;
  const base = [...tr].reverse().find((x) => +new Date(x.date) <= cutoff) || tr[0];
  const days = (new Date(last.date) - new Date(base.date)) / 864e5 || 1;
  return ((last.trend - base.trend) / days) * 7;
}

function ring(label, v, goal, color, unit = "") {
  const R = 30, C = 2 * Math.PI * R, frac = Math.min(1, v / (goal || 1));
  const left = goal - v;
  return `<div class="ring">
    <svg viewBox="0 0 72 72"><circle cx="36" cy="36" r="${R}" class="track"/>
      <circle cx="36" cy="36" r="${R}" stroke="${color}" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - frac)}" class="prog ${v > goal ? "over" : ""}"/></svg>
    <div class="ring-in"><b>${n0(Math.abs(left))}</b><span>${left >= 0 ? "left" : "over"}</span></div>
    <p class="ring-label"><i style="background:${color}"></i>${label}</p>
    <p class="ring-sub">${n0(v)} / ${n0(goal)}${unit}</p>
  </div>`;
}
function rings(e, m) {
  return `<div class="rings">${ring("Calories", e.cal, m.cal, MC.cal)}${ring("Protein", e.p, m.p, MC.p, "g")}${ring("Fat", e.f, m.f, MC.f, "g")}${ring("Carbs", e.c, m.c, MC.c, "g")}</div>`;
}

function viewHome(s) {
  const w = weights(), cur = currentWeight(), p = s.profile;
  const tr = trendSeries(w), trend = tr.length ? tr[tr.length - 1].trend : cur, wk = weeklyChange(tr);
  const t = today(), split = s.split[new Date().getDay()];
  const d = store.day(t), doneS = s.supps.filter((x) => d.supps?.[x.id]).length;
  const eaten = macroTotals(s.food, (f) => d.food?.[f.id] || 0);
  const goalSet = has(p.preCut) && has(p.goal) && has(trend) && p.preCut !== p.goal;
  const prog = goalSet ? pct(p.preCut - trend, p.preCut - p.goal) : 0;
  const fresh = !w.length && !store.list("workouts").length;
  return `
    ${pageHead("Dashboard", `<button class="icon glass" data-act="settings" aria-label="Settings"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg></button>`)}
    ${DEMO ? `<p class="banner glass">Demo mode: saving to this device only.</p>` : ""}
    ${fresh ? `<section class="card glass span2 welcome">${cardHead(`Welcome${s.profile?.name ? `, ${esc(s.profile.name)}` : ""}`)}
      <p class="muted">Everything here is private to you. A quick start:</p>
      <ol class="steps"><li><b>Log a weigh-in</b> to start your trend line.</li><li><b>Set up your week</b> in Train: tap a day, then Edit.</li><li><b>Add friends</b> with their code to share progress live.</li><li><b>Set goals</b> under the gear icon.</li></ol>
      <div class="row gap"><button class="pill-btn sm" data-act="add-weighin">+ Weigh-in</button><button class="pill-btn sm ghost" data-tab="train">Set up my week</button><button class="pill-btn sm ghost" data-tab="friends">Add friends</button></div>
    </section>` : ""}

    ${SHOW_FOOD ? `<section class="card glass" data-tab="food">
      ${cardHead("Nutrition", '<span class="muted">Today ›</span>')}
      ${rings(eaten, s.macros)}
    </section>` : ""}

    <section class="card glass span2">
      ${cardHead("Weight Trend", `<button class="pill-btn sm ghost" data-act="add-weighin">+ Weigh-in</button>`)}
      ${weightPanel(tr, p)}
      ${goalSet ? `<div class="goalbar">
        <div class="row between hint"><span>${p.preCut}</span><span><b class="txt">${n1(Math.max(0, trend - p.goal))} lb</b> to ${p.goal}</span><span>${p.goal}</span></div>
        <div class="bar"><span style="width:${prog}%"></span></div>
      </div>` : `<p class="hint">Set a starting and goal weight under the gear icon to track progress toward it.</p>`}
    </section>

    <section class="grid2 span2">
      <button class="card glass tile" data-tab="train"><p class="label">Today</p><p class="mid">${esc(split.focus)}</p><p class="hint">${esc(split.note || "Lift day")}</p></button>
      <button class="card glass tile" data-tab="supps"><p class="label">Supplements</p><p class="mid">${s.supps.length ? `${doneS}<span class="muted">/${s.supps.length}</span>` : "—"}</p>${s.supps.length ? `<div class="bar thin"><span style="width:${pct(doneS, s.supps.length)}%"></span></div>` : `<p class="hint">Add yours</p>`}</button>
    </section>

    <section class="card glass">
      ${cardHead("Insights &amp; Data", `<span class="muted">Trend weight</span>`)}
      <p class="label">Weight changes</p>
      ${insights(tr)}
    </section>


    <section class="card glass">
      ${cardHead("Strength goals", `<button class="pill-btn sm ghost" data-act="add-pr">+ PR</button>`)}
      ${s.lifts.map((l) => liftRow(l, s)).join("")}
      ${has(daysUntil(s.eosyDate)) ? `<p class="hint">${daysUntil(s.eosyDate)} days to ${store.isOwner ? "end of school year" : "your goal date"}</p>` : ""}
    </section>`;
}

function liftRow(l, s) {
  const best = liftBest(l.id), cur = best?.weight || 0;
  if (!has(l.goalEosy)) return `<div class="lift"><div class="row between"><p><b>${esc(l.name)}</b> <span class="muted">${best ? fmtDate(best.date) : "no PR yet"}</span></p><p><b>${cur || "—"}</b></p></div>
    <p class="hint">No goal yet. Set one under the gear icon.</p></div>`;
  const yearMark = l.goalYear ? `<i class="mark" style="left:${pct(l.goalYear, l.goalEosy)}%" title="Dec 31 goal"></i>` : "";
  return `<div class="lift">
    <div class="row between"><p><b>${esc(l.name)}</b> <span class="muted">${best ? fmtDate(best.date) : "no PR yet"}</span></p>
      <p><b>${cur}</b><span class="muted"> / ${l.goalEosy}</span></p></div>
    <div class="bar">${yearMark}<span style="width:${pct(cur, l.goalEosy)}%"></span></div>
    <p class="hint">${l.goalYear ? `${l.goalYear} by Dec 31 (${Math.max(0, l.goalYear - cur)} to go) · ` : ""}${Math.max(0, l.goalEosy - cur)} lb to ${store.isOwner ? "school-year" : "long-term"} goal</p>
  </div>`;
}

const RANGES = { "1W": 7, "1M": 30, "3M": 91, "6M": 182, "1Y": 365, All: Infinity };
let range = localStorage.getItem("rjfit-range") || "1M";

function inRange(tr) {
  if (!tr.length) return tr;
  const end = +new Date(tr[tr.length - 1].date), days = RANGES[range] ?? 30;
  const r = tr.filter((x) => end - +new Date(x.date) <= days * 864e5);
  return r.length >= 2 ? r : tr.slice(-2);
}

function weightPanel(trAll, p) {
  const tr = inRange(trAll);
  if (tr.length < 2) return `<p class="hint">Log a couple of weigh-ins to see your trend.</p>`;
  const avg = tr.reduce((s, x) => s + x.weight, 0) / tr.length;
  const diff = tr[tr.length - 1].trend - tr[0].trend;
  return `
    <div class="kpis">
      <div><p class="label">Average</p><p class="big">${n1(avg)}<small> lb</small></p></div>
      <div><p class="label">Difference</p><p class="mid ${diff <= 0 ? "good" : "warn-t"}">${sign(diff)}<small class="unit"> lb</small></p></div>
      <div><p class="label">Trend now</p><p class="mid">${n1(trAll[trAll.length - 1].trend)}</p></div>
    </div>
    <p class="hint">${fmtDate(tr[0].date)} – ${fmtDate(tr[tr.length - 1].date, { month: "short", day: "numeric", year: "numeric" })}</p>
    ${chart(tr)}
    <div class="row between chips-row">
      <div class="chips glass">${Object.keys(RANGES).map((k) => `<button class="${k === range ? "on" : ""}" data-range="${k}">${k}</button>`).join("")}</div>
      <span class="legend"><i class="lg-scale"></i>Scale <i class="lg-line"></i>Trend</span>
    </div>`;
}

function insights(tr) {
  if (tr.length < 2) return `<p class="hint">More weigh-ins unlock your weekly changes.</p>`;
  const last = tr[tr.length - 1];
  return [3, 7, 14, 30].map((d) => {
    const cutoff = +new Date(last.date) - d * 864e5;
    const base = [...tr].reverse().find((x) => +new Date(x.date) <= cutoff);
    if (!base) return `<div class="ins"><span class="muted">${d}-day</span><span class="muted">Not enough data yet</span></div>`;
    const ch = last.trend - base.trend, down = ch <= 0;
    return `<div class="ins"><span class="muted">${d}-day</span>
      <span class="ins-v ${down ? "good" : "warn-t"}"><svg viewBox="0 0 24 12"><path d="${down ? "M1 2 C8 2 14 10 23 10" : "M1 10 C8 10 14 2 23 2"}"/></svg>${sign(ch)} lb</span>
      <span class="muted">${down ? "Decrease" : "Increase"}</span></div>`;
  }).join("");
}

// Smooth curve through points (Catmull-Rom → cubic Bézier), like MacroFactor's charts.
function smoothPath(pts) {
  if (pts.length < 3) return pts.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join(" ");
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

function chart(tr) {
  const wide = matchMedia("(min-width: 900px)").matches;
  const W = wide ? 860 : 360, H = wide ? 240 : 150, px = 4, py = 12, axisW = wide ? 40 : 30;
  const t0 = +new Date(tr[0].date), t1 = +new Date(tr[tr.length - 1].date);
  const vals = tr.flatMap((x) => [x.weight, x.trend]);
  const lo = Math.floor(Math.min(...vals) - 0.5), hi = Math.ceil(Math.max(...vals) + 0.5);
  const X = (d) => px + ((+new Date(d) - t0) / (t1 - t0 || 1)) * (W - px - axisW);
  const Y = (v) => py + (1 - (v - lo) / (hi - lo || 1)) * (H - py * 2);
  const tp = tr.map((x) => [X(x.date), Y(x.trend)]);
  const sp = tr.map((x) => [X(x.date), Y(x.weight)]);
  const tline = smoothPath(tp), sline = smoothPath(sp);
  const area = `${tline} L${tp[tp.length - 1][0]},${H} L${tp[0][0]},${H} Z`;
  const ticks = [hi, (lo + hi) / 2, lo];
  const xl = tr.length <= 8 ? tr : [tr[0], tr[Math.floor(tr.length / 2)], tr[tr.length - 1]];
  return `<svg class="chart" viewBox="0 0 ${W} ${H + 18}" role="img" aria-label="Weight trend">
    <defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".28"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
    ${ticks.map((v) => `<line x1="0" x2="${W - axisW + 4}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${W}" y="${Y(v) + 3}" class="axis" text-anchor="end">${n1(v)}</text>`).join("")}
    <path d="${area}" fill="url(#ga)"/>
    <path d="${sline}" fill="none" class="scale-line"/>
    ${sp.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="2.6" class="dot"/>`).join("")}
    <path d="${tline}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"/>
    ${tp.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === tp.length - 1 ? 5.5 : 3}" fill="var(--bg)" stroke="var(--accent)" stroke-width="${i === tp.length - 1 ? 3 : 2}"/>`).join("")}
    ${xl.map((x) => `<text x="${X(x.date)}" y="${H + 14}" class="axis" text-anchor="middle">${new Date(x.date + "T12:00").toLocaleDateString("en-US", tr.length <= 8 ? { weekday: "short" } : { month: "short", day: "numeric" })}</text>`).join("")}
  </svg>`;
}

function viewLog() {
  const segs = { weighins: "Weigh-ins", prs: "PRs", workouts: "Workouts" };
  const lifts = Object.fromEntries(store.settings.lifts.map((l) => [l.id, l.name]));
  const rows = [...store.list(logSeg)].sort(byDate).reverse();
  const sorted = [...store.list("weighins")].sort(byDate);
  const item = {
    weighins: (r) => { const i = sorted.findIndex((x) => x.id === r.id); const d = i > 0 ? r.weight - sorted[i - 1].weight : null;
      return `<div><b>${n1(r.weight)} lb</b><p class="muted">${fmtDate(r.date, { weekday: "short", month: "short", day: "numeric" })}</p></div>
        ${d === null ? "" : `<span class="chip ${d <= 0 ? "good" : "warn"}">${sign(d)}</span>`}`; },
    prs: (r) => `<div><b>${esc(lifts[r.lift] || r.lift)}</b><p class="muted">${fmtDate(r.date, { weekday: "short", month: "short", day: "numeric" })}</p></div><span class="chip">${r.weight} × ${r.reps}</span>`,
    workouts: (r) => { const ex = r.exercises || [], vol = workoutVolume(r);
      return `<button class="li-open" data-wview="${r.id}"><b>${esc(r.focus || "Workout")}</b><p class="muted">${fmtDate(r.date, { weekday: "short", month: "short", day: "numeric" })}${r.minutes ? ` · ${r.minutes} min` : ""}${ex.length ? ` · ${ex.length} exercises` : ""}${vol ? ` · ${n0(vol)} lb` : ""}</p></button>${r.effort ? `<span class="chip">${r.effort}/10</span>` : ""}<span class="chev">›</span>`; }
  };
  const add = { weighins: "add-weighin", prs: "add-pr", workouts: "add-workout" }[logSeg];
  return `
    ${pageHead("Log", `<button class="pill-btn sm" data-act="${add}">+ Add</button>`)}
    <div class="seg glass">${Object.entries(segs).map(([k, v]) => `<button class="${k === logSeg ? "on" : ""}" data-seg="${k}">${v}</button>`).join("")}</div>
    <section class="card glass list span2">
      ${rows.length ? rows.map((r) => `<div class="li">${item[logSeg](r)}<button class="x" data-del="${logSeg}:${r.id}" aria-label="Delete">×</button></div>`).join("") : `<p class="hint">Nothing logged yet.</p>`}
    </section>`;
}

function macroTotals(food, qtyOf) {
  return food.reduce((t, f) => { const q = qtyOf(f); t.cal += q * f.cal; t.p += q * f.p; t.c += q * f.c; t.f += q * f.f; return t; }, { cal: 0, p: 0, c: 0, f: 0 });
}

function viewFood(s) {
  const t = today(), d = store.day(t), eatenOf = (f) => d.food?.[f.id] || 0;
  const eaten = macroTotals(s.food, eatenOf), plan = macroTotals(s.food, (f) => f.qty);
  return `
    ${pageHead("Food", `<button class="pill-btn sm" data-act="edit-food">Edit plan</button>`)}
    <section class="card glass">${cardHead("Eaten today")}${rings(eaten, s.macros)}
      <p class="hint center">Full plan: ${n0(plan.cal)} cal · ${n0(plan.p)}P · ${n0(plan.f)}F · ${n0(plan.c)}C</p></section>
    <section class="card glass list">
      ${cardHead("Today's plan", `<button class="pill-btn sm ghost" data-act="eat-plan">Eat all</button>`)}
      ${s.food.map((f) => { const e = eatenOf(f); return `<div class="li">
        <div><b>${esc(f.name)}</b><p class="macros-line"><span>${f.cal} cal</span><span style="color:var(--c-p)">${n1(f.p)}P</span><span style="color:var(--c-f)">${n1(f.f)}F</span><span style="color:var(--c-c)">${n1(f.c)}C</span>${f.qty ? `<span class="muted">plan ${f.qty}</span>` : ""}</p></div>
        <div class="stepper ${f.qty && e >= f.qty ? "done" : ""}"><button data-food="${f.id}:-1" aria-label="Less">−</button><span>${e}</span><button data-food="${f.id}:1" aria-label="More">+</button></div>
      </div>`; }).join("")}
    </section>`;
}

// A saved split from before exercises existed falls back to the program's exercises for that day.
function exercisesFor(s, i) { return s.split[i].exercises ?? DEFAULT_SETTINGS.split[i].exercises ?? []; }

function viewTrain(s) {
  const wd = new Date().getDay();
  const order = [1, 2, 3, 4, 5, 6, 0];
  return `
    ${pageHead("Train", `<button class="pill-btn sm" data-act="add-workout">+ Workout</button>`)}
    <section class="card glass list">
      ${cardHead("This week")}
      ${order.map((i) => { const d = s.split[i], ex = exercisesFor(s, i); return `<button class="li day ${i === wd ? "today" : ""}" data-day="${i}">
        <div><b>${d.label} · ${esc(d.focus)}</b><p class="muted">${ex.length ? `${ex.length} exercises · ${ex.reduce((n, e) => n + (parseInt(e.sets) || 0), 0)} working sets` : esc(d.note || "Rest")}</p></div>
        ${i === wd ? `<span class="chip good">Today</span>` : ""}<span class="chev">›</span></button>`; }).join("")}
    </section>
    <section class="card glass">
      ${cardHead("Strength goals", `<button class="pill-btn sm ghost" data-act="add-pr">+ PR</button>`)}
      ${s.lifts.map((l) => liftRow(l, s)).join("")}
    </section>`;
}

function daySheet(i) {
  let editing = false;
  const s = store.settings, d = s.split[i];
  let ex = structuredClone(exercisesFor(s, i));
  let focusDraft = d.focus;
  const dlg = document.createElement("dialog");
  dlg.className = "sheet";
  const draw = () => {
    dlg.innerHTML = `${sheetHead(esc(focusDraft), ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][i], `<button class="pill-btn sm ghost" data-edit>${editing ? "Done" : "Edit"}</button>`)}
      ${editing ? `
        <div class="fields"><label>Day name<input data-focus value="${esc(focusDraft)}" placeholder="Push, Pull, Legs, Rest…"></label></div>
        <p class="hint">Name, sets, reps, and a note for each exercise. Clear a name to remove it.</p>
        <div class="ex-edit-list">${[...ex, { name: "", sets: "2", reps: "6–10", note: "" }].map((e, k) => `
          <div class="ex-edit" data-k="${k}">
            <input name="name" value="${esc(e.name)}" placeholder="Add an exercise">
            <div class="ex-nums"><label class="tiny">Sets<input name="sets" value="${esc(e.sets)}"></label><label class="tiny">Reps<input name="reps" value="${esc(e.reps)}"></label></div>
            <input name="note" value="${esc(e.note)}" placeholder="Note (optional)">
          </div>`).join("")}</div>
        <button class="pill-btn full" data-save>Save</button>`
      : ex.length ? `<div class="ex-list">${ex.map((e, k) => `
          <div class="ex"><span class="ex-n">${k + 1}</span>
            <div><b>${esc(e.name)}</b>${e.note ? `<p class="muted">${esc(e.note)}</p>` : ""}</div>
            <span class="ex-sr"><b>${esc(e.sets)}</b><span class="muted"> × </span><b>${esc(e.reps)}</b></span></div>`).join("")}</div>
          <p class="hint">Every working set to 0–1 reps in reserve. Hit the top of the range on all sets, then add weight.</p>
          <button class="pill-btn full" data-start>Start workout</button>`
      : `<p class="hint">Rest day. ${esc(d.note || "")}</p>`}`;
  };
  const collect = () => [...dlg.querySelectorAll(".ex-edit")].map((r) => {
    const v = (k) => r.querySelector(`[name=${k}]`).value.trim();
    return { name: v("name"), sets: v("sets"), reps: v("reps"), note: v("note") };
  }).filter((e) => e.name);
  draw();
  dlg.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    e.stopPropagation();
    if ("x" in b.dataset) dlg.close();
    else if ("start" in b.dataset) { dlg.close(); workoutSheet(templateFromDay(i)); }
    else if ("edit" in b.dataset) { if (editing) { ex = collect(); focusDraft = dlg.querySelector("[data-focus]")?.value.trim() || focusDraft; } editing = !editing; draw(); }
    else if ("save" in b.dataset) {
      ex = collect();
      focusDraft = dlg.querySelector("[data-focus]")?.value.trim() || (ex.length ? "Workout" : "Rest");
      const split = store.settings.split.map((day, k) => ({ ...day, focus: k === i ? focusDraft : day.focus, exercises: k === i ? ex : exercisesFor(store.settings, k) }));
      await store.saveSettings({ split });
      editing = false; draw();
    }
  });
  dlg.addEventListener("close", () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}

function viewSupps(s) {
  const t = today(), d = store.day(t), done = s.supps.filter((x) => d.supps?.[x.id]).length;
  const groups = [...new Set(s.supps.map((x) => x.when))];
  return `
    ${pageHead("Supplements", `<div class="row gap">${s.supps.length ? `<span class="pill-btn sm ghost static">${done}/${s.supps.length}</span>` : ""}<button class="pill-btn sm" data-act="edit-supps">${s.supps.length ? "Edit" : "+ Add"}</button></div>`)}
    ${s.supps.length ? "" : `<section class="card glass span2"><p class="muted">No supplements yet. Tap <b>+ Add</b> to build your daily checklist, grouped however you like: Morning, Meal 1, Pre-workout, and so on.</p></section>`}
    ${groups.map((g) => { const items = s.supps.filter((x) => x.when === g), n = items.filter((x) => d.supps?.[x.id]).length;
      return `<section class="card glass list">${cardHead(esc(g), `<span class="muted">${n}/${items.length}</span>`)}
      ${s.supps.filter((x) => x.when === g).map((x) => `<button class="li check ${d.supps?.[x.id] ? "on" : ""}" data-supp="${x.id}">
        <span class="box"></span><div><b>${esc(x.name)}</b><p class="muted">${esc(x.dose)}${x.note ? ` · ${esc(x.note)}` : ""}</p></div></button>`).join("")}
    </section>`; }).join("")}
    ${s.supps.length ? `<p class="hint center">Resets every day at midnight.</p>` : ""}`;
}


/* ---------- workouts: set-by-set logging ---------- */
const norm = (s) => String(s || "").trim().toLowerCase();
// Estimated one-rep max (Epley), the same math the old tracker showed.
const e1rm = (w, r) => (w > 0 && r > 0 ? Math.round(r === 1 ? w : w * (1 + r / 30)) : null);
function workoutVolume(w) {
  return (w.exercises || []).reduce((t, ex) => ((ex.unit || "lbs") !== "lbs" ? t
    : t + (ex.sets || []).reduce((s, x) => (x.t === "W" ? s : s + (x.w || 0) * (x.r || 0)), 0)), 0);
}
function workingSets(w) { return (w.exercises || []).reduce((t, ex) => t + (ex.sets || []).filter((x) => x.t !== "W").length, 0); }
function setLabels(sets) { let n = 0; return sets.map((x) => (x.t === "W" ? "W" : x.t === "D" ? "D" : String(++n))); }
function lastSetsFor(name, beforeDate, skipId) {
  const ws = [...store.list("workouts")].filter((w) => w.id !== skipId && (!beforeDate || w.date <= beforeDate)).sort(byDate).reverse();
  for (const w of ws) { const ex = (w.exercises || []).find((e) => norm(e.name) === norm(name)); if (ex) return { date: w.date, sets: ex.sets }; }
  return null;
}
function fmtSet(x, unit) {
  if (unit === "cardio") return `${x.mi ?? "–"} mi${x.time ? ` · ${x.time}` : ""}`;
  return `${x.w == null || x.w === "" ? (unit === "+lbs" ? "BW" : "–") : (unit === "+lbs" && x.w > 0 ? "+" : "") + x.w}×${x.r ?? "–"}`;
}
function knownExercises() {
  const names = new Map();
  for (const day of store.settings.split.map((_, i) => exercisesFor(store.settings, i))) for (const e of day)
    for (const part of e.name.split("⟷")) names.set(norm(part), part.trim());
  for (const w of store.list("workouts")) for (const ex of w.exercises || []) names.set(norm(ex.name), ex.name);
  return [...names.values()].sort();
}
function templateFromDay(i) {
  const s = store.settings, day = s.split[i];
  const exercises = exercisesFor(s, i).flatMap((e) => e.name.split("⟷").map((part) => {
    const unit = e.unit || "lbs", n = Math.max(1, ...String(e.sets).match(/\d+/g)?.map(Number) || [2]);
    return { name: part.trim(), unit, sets: unit === "cardio" ? [{ t: "N", mi: null, time: "" }] : Array.from({ length: n }, () => ({ t: "N", w: null, r: null })) };
  }));
  return { date: today(), focus: day.focus === "Rest" ? "" : day.focus, exercises };
}

function workoutSheet(initial) {
  const isEdit = !!initial.id;
  const wk = structuredClone(initial);
  wk.exercises = wk.exercises || [];
  const dlg = document.createElement("dialog");
  dlg.className = "sheet wide";
  let saving = false;
  const exCard = (ex, i) => {
    const unit = ex.unit || "lbs", cardio = unit === "cardio", labels = setLabels(ex.sets);
    const last = ex.name ? lastSetsFor(ex.name, wk.date, wk.id) : null;
    return `<div class="wx">
      <div class="wx-head"><input class="wx-name" list="ex-names" data-ex="${i}" data-k="name" value="${esc(ex.name)}" placeholder="Exercise name">
        <select data-ex="${i}" data-k="unit" aria-label="Weight type">${[["lbs", "lbs"], ["+lbs", "+lbs"], ["cardio", "Cardio"]].map(([v, l]) => `<option value="${v}" ${v === unit ? "selected" : ""}>${l}</option>`).join("")}</select>
        <button class="x" data-rmex="${i}" aria-label="Remove exercise">×</button></div>
      ${last ? `<p class="wx-last">Last (${fmtDate(last.date)}): ${last.sets.map((x) => fmtSet(x, unit)).join(" · ")}</p>` : ""}
      <div class="wx-grid">
        <span class="wx-h">Set</span><span class="wx-h">${cardio ? "Mi" : unit}</span><span class="wx-h">${cardio ? "Time" : "Reps"}</span><span class="wx-h">${cardio || unit === "+lbs" ? "" : "1RM"}</span><span></span>
        ${ex.sets.map((x, j) => {
          const prev = last?.sets?.filter((p) => p.t !== "W")[ex.sets.slice(0, j + 1).filter((q) => q.t !== "W").length - 1];
          return `<button class="set-t t-${x.t}" data-cyc="${i}.${j}" title="Tap: normal → warm-up → drop set">${labels[j]}</button>
          ${cardio
            ? `<input data-set="${i}.${j}" data-k="mi" inputmode="decimal" value="${x.mi ?? ""}" placeholder="mi"><input data-set="${i}.${j}" data-k="time" value="${esc(x.time || "")}" placeholder="mm:ss">`
            : `<input data-set="${i}.${j}" data-k="w" inputmode="decimal" value="${x.w ?? ""}" placeholder="${prev?.w ?? x.hint ?? (unit === "+lbs" ? "BW" : "lbs")}"><input data-set="${i}.${j}" data-k="r" inputmode="numeric" value="${x.r ?? ""}" placeholder="${prev?.r ?? "reps"}">`}
          <span class="rm" data-rm="${i}.${j}">${!cardio && unit === "lbs" ? (e1rm(+x.w, +x.r) ?? "") : ""}</span>
          <button class="x sm" data-rmset="${i}.${j}" aria-label="Remove set">×</button>`; }).join("")}
      </div>
      <button class="link sm" data-addset="${i}">+ Add set</button>
    </div>`;
  };
  const draw = () => {
    const scroll = dlg.scrollTop;
    dlg.innerHTML = `${sheetHead(isEdit ? "Edit workout" : "Log workout", fmtDate(wk.date, { weekday: "long", month: "short", day: "numeric" }))}
      <div class="fields">
        <label class="half">Date<input type="date" data-f="date" value="${wk.date}"></label>
        <label class="half">Focus<input data-f="focus" value="${esc(wk.focus || "")}" placeholder="Push, Pull, Legs…"></label>
        <label class="half">Duration (min)<input data-f="minutes" inputmode="numeric" value="${wk.minutes ?? ""}"></label>
        <label class="half">Effort (1–10)<input data-f="effort" inputmode="numeric" value="${wk.effort ?? ""}"></label>
      </div>
      <div class="wx-list">${wk.exercises.map(exCard).join("") || `<p class="hint">No exercises yet.</p>`}</div>
      <button class="pill-btn ghost full" data-addex>+ Add exercise</button>
      <datalist id="ex-names">${knownExercises().map((n) => `<option value="${esc(n)}">`).join("")}</datalist>
      <button class="pill-btn full" data-save>${isEdit ? "Save changes" : "Save workout"}</button>`;
    dlg.scrollTop = scroll;
  };
  const at = (path) => { const [i, j] = path.split(".").map(Number); return [wk.exercises[i], wk.exercises[i].sets[j], i, j]; };
  dlg.addEventListener("input", (e) => {
    const t = e.target;
    if (t.dataset.f) wk[t.dataset.f] = t.value;
    else if (t.dataset.ex && t.dataset.k === "name") wk.exercises[+t.dataset.ex].name = t.value;
    else if (t.dataset.set) {
      const [ex, set] = at(t.dataset.set);
      set[t.dataset.k] = t.value;
      const rm = dlg.querySelector(`[data-rm="${t.dataset.set}"]`);
      if (rm && (ex.unit || "lbs") === "lbs") rm.textContent = e1rm(+set.w, +set.r) ?? "";
    }
  });
  dlg.addEventListener("change", (e) => {
    const t = e.target;
    if (t.dataset.ex && t.dataset.k === "unit") {
      const ex = wk.exercises[+t.dataset.ex]; ex.unit = t.value;
      if (t.value === "cardio") ex.sets = [{ t: "N", mi: null, time: "" }];
      draw();
    } else if (t.dataset.ex && t.dataset.k === "name") {
      // Refresh only this exercise's card (its "Last" line and placeholders), so a tap on Save right after typing still lands.
      const i = +t.dataset.ex, card = dlg.querySelectorAll(".wx")[i];
      if (card) { const tmp = document.createElement("div"); tmp.innerHTML = exCard(wk.exercises[i], i); card.replaceWith(tmp.firstElementChild); }
    } else if (t.dataset.f === "date") draw();
  });
  dlg.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    e.stopPropagation();
    const d = b.dataset;
    if ("x" in d) dlg.close();
    else if (d.cyc) { const [, set] = at(d.cyc); set.t = { N: "W", W: "D", D: "N" }[set.t || "N"]; draw(); }
    else if (d.rmset) { const [ex, , , j] = at(d.rmset); ex.sets.splice(j, 1); draw(); }
    else if (d.addset) {
      const ex = wk.exercises[+d.addset], prev = ex.sets[ex.sets.length - 1];
      ex.sets.push(ex.unit === "cardio" ? { t: "N", mi: null, time: "" } : { t: "N", w: null, r: null, hint: prev?.w ?? null });
      draw();
    }
    else if (d.rmex) { wk.exercises.splice(+d.rmex, 1); draw(); }
    else if ("addex" in d) {
      wk.exercises.push({ name: "", unit: "lbs", sets: [{ t: "N", w: null, r: null }, { t: "N", w: null, r: null }] });
      draw(); dlg.querySelectorAll(".wx-name")[wk.exercises.length - 1]?.focus();
    }
    else if ("save" in d) {
      const num = (v) => (v === "" || v == null || isNaN(+v) ? null : +v);
      const exercises = wk.exercises.filter((ex) => ex.name.trim()).map((ex) => ({
        name: ex.name.trim(), unit: ex.unit || "lbs",
        sets: ex.sets.map((x) => (ex.unit === "cardio" ? { t: x.t || "N", mi: num(x.mi), time: (x.time || "").trim() } : { t: x.t || "N", w: num(x.w), r: num(x.r) }))
          .filter((x) => (ex.unit === "cardio" ? x.mi != null || x.time : x.w != null || x.r != null))
      })).filter((ex) => ex.sets.length);
      const data = { ...initial, date: wk.date, focus: (wk.focus || "").trim(), minutes: num(wk.minutes), effort: num(wk.effort), exercises };
      delete data.id;
      saving = true;
      if (isEdit) await store.update("workouts", initial.id, data); else await store.add("workouts", data);
      dlg.close();
    }
  });
  dlg.addEventListener("close", () => dlg.remove());
  draw();
  document.body.append(dlg);
  dlg.showModal();
}

function workoutView(id) {
  const w = store.list("workouts").find((x) => x.id === id);
  if (!w) return;
  const ex = w.exercises || [], vol = workoutVolume(w);
  const dlg = document.createElement("dialog");
  dlg.className = "sheet wide";
  const stat = (label, value) => (value ? `<div class="wv-stat"><p class="label">${label}</p><p class="mid">${value}</p></div>` : "");
  dlg.innerHTML = `${sheetHead(esc(w.focus || "Workout"), fmtDate(w.date, { weekday: "long", month: "long", day: "numeric" }), `<button class="pill-btn sm ghost" data-editw>Edit</button>`)}
    <div class="wv-stats">${stat("Duration", w.minutes ? `${w.minutes}<small> min</small>` : "")}${stat("Volume", vol ? `${n0(vol)}<small> lb</small>` : "")}${stat("Sets", workingSets(w) || "")}${stat("Effort", w.effort ? `${w.effort}<small>/10</small>` : "")}${stat("Active cal", w.activeCal ? n0(w.activeCal) : "")}${stat("Avg HR", w.avgHr ? `${w.avgHr}<small> bpm</small>` : "")}</div>
    ${ex.length ? ex.map((e) => { const unit = e.unit || "lbs", cardio = unit === "cardio", labels = setLabels(e.sets || []);
      return `<div class="wv-ex"><b>${esc(e.name)}</b>
        <div class="wv-grid ${cardio ? "cardio" : ""}"><span class="wx-h">Set</span><span class="wx-h">${cardio ? "Mi" : unit}</span><span class="wx-h">${cardio ? "Time" : "Reps"}</span><span class="wx-h">${unit === "lbs" ? "1RM" : ""}</span>
        ${(e.sets || []).map((x, j) => `<span class="set-t t-${x.t} static">${labels[j]}</span>${cardio ? `<span>${x.mi ?? "–"}</span><span>${esc(x.time || "–")}</span><span></span>`
          : `<span>${x.w == null ? (unit === "+lbs" ? "BW" : "–") : (unit === "+lbs" && x.w > 0 ? "+" : "") + x.w}</span><span>${x.r ?? "–"}</span><span class="rm">${unit === "lbs" ? (e1rm(x.w, x.r) ?? "") : ""}</span>`}`).join("")}
        </div></div>`; }).join("")
      : `<p class="hint">No exercises logged for this workout. Tap Edit to add them.</p>`}
    <button class="link danger" data-delw>Delete workout</button>`;
  dlg.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    e.stopPropagation();
    if ("x" in b.dataset) dlg.close();
    else if ("editw" in b.dataset) { dlg.close(); workoutSheet(w); }
    else if ("delw" in b.dataset) { if (confirm("Delete this workout?")) { await store.remove("workouts", w.id); dlg.close(); } }
  });
  dlg.addEventListener("close", () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}


/* ---------- friends: live sharing ---------- */
const BIG_LIFTS = [["Bench press", ["bench press", "barbell bench press", "bench"]], ["Squat", ["squat", "back squat", "barbell squat"]],
  ["Deadlift", ["deadlift", "conventional deadlift"]], ["Power clean", ["power clean", "clean"]]];
let lbLift = localStorage.getItem("rjfit-lb") || "Bench press";
let lbMetric = localStorage.getItem("rjfit-lbm") || "w";
const ago = (ms) => { if (!ms) return ""; const m = Math.round((Date.now() - ms) / 60e3);
  return m < 1 ? "just now" : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
const ratio = (w, bw) => (w && bw ? (w / bw).toFixed(2) : null);
const initials = (n) => (String(n || "?").replace(/\(.*\)/, "").trim().split(/\s+/).map((x) => x[0]).slice(0, 2).join("") || "?").toUpperCase();
const avatar = (f) => `<span class="av">${f.photo ? `<img src="${esc(f.photo)}" alt="" referrerpolicy="no-referrer">` : esc(initials(f.name))}</span>`;
const dayLabel = (k) => (k === today() ? "Today" : k === dayKey(new Date(Date.now() - 864e5)) ? "Yesterday" : fmtDate(k));

// Best set per exercise, from logged workouts plus the PR list.
function exerciseBests() {
  const best = new Map();
  const consider = (name, w, r, date) => {
    if (!name || !(w > 0) || !(r > 0)) return;
    const k = norm(name), e = e1rm(w, r), cur = best.get(k);
    if (!cur || w > cur.w || (w === cur.w && r > cur.r)) best.set(k, { name, w, r, e1rm: Math.max(e, cur?.e1rm || 0), date });
    else if (e > cur.e1rm) cur.e1rm = e;
  };
  for (const wk of store.list("workouts")) for (const ex of wk.exercises || []) {
    if ((ex.unit || "lbs") !== "lbs") continue;
    for (const x of ex.sets || []) if (x.t !== "W") consider(ex.name, x.w, x.r, wk.date);
  }
  const liftName = (id) => store.settings.lifts.find((l) => l.id === id)?.name || id;
  for (const p of store.list("prs")) consider(liftName(p.lift), p.weight, p.reps, p.date);
  return [...best.values()].sort((a, b) => b.e1rm - a.e1rm).slice(0, 30);
}
function buildShare() {
  const s = store.settings, w = weights(), showBw = s.sharing?.showBw !== false;
  const tr = trendSeries(w), bw = showBw && tr.length ? Math.round(tr[tr.length - 1].trend * 10) / 10 : null;
  const ws = [...store.list("workouts")].sort(byDate), last = ws[ws.length - 1];
  const weekAgo = dayKey(new Date(Date.now() - 6 * 864e5));
  return {
    name: s.profile?.name || store.user?.displayName || "Friend", photo: store.user?.photoURL || null, showBw, bw,
    prs: exerciseBests(),
    latest: last ? { date: last.date, focus: last.focus || "Workout", minutes: last.minutes || null,
      exercises: (last.exercises || []).map((e) => ({ name: e.name, unit: e.unit || "lbs", sets: (e.sets || []).map((x) => ({ t: x.t, w: x.w ?? null, r: x.r ?? null, mi: x.mi ?? null, time: x.time ?? null })) })) } : null,
    weekCount: ws.filter((x) => x.date >= weekAgo).length
  };
}
let shareTimer = null, lastShared = "";
function queueShare() {
  if (store?.mode !== "firebase" || !store.user || !store.settings) return;
  clearTimeout(shareTimer);
  shareTimer = setTimeout(() => {
    const p = buildShare(), json = JSON.stringify(p);
    if (json === lastShared) return;
    lastShared = json; store.publishShare(p);
  }, 2500);
}
function bigLift(prs, label) {
  const names = BIG_LIFTS.find(([l]) => l === label)?.[1] || [norm(label)];
  return (prs || []).filter((p) => names.includes(norm(p.name))).sort((a, b) => b.w - a.w)[0] || null;
}
function workoutSummary(l) {
  if (!l) return `<p class="hint">No workouts shared yet.</p>`;
  const top = (l.exercises || []).slice(0, 3).map((e) => {
    const ns = (e.sets || []).filter((x) => x.t !== "W" && x.w > 0);
    const b = ns.sort((a, c) => c.w - a.w)[0];
    return `<li><span>${esc(e.name)}</span><b>${b ? `${b.w} × ${b.r ?? "–"}` : `${(e.sets || []).length} sets`}</b></li>`;
  }).join("");
  return `<p class="hint"><b class="txt">${dayLabel(l.date)}</b> · ${esc(l.focus)}${l.minutes ? ` · ${l.minutes} min` : ""}</p>${top ? `<ul class="fw-list">${top}</ul>` : ""}`;
}
function viewFriends() {
  const so = store.social || { friends: [], requests: [] }, me = store.user?.uid;
  const mine = buildShare();
  const incoming = so.requests.filter((r) => r.status === "pending" && r.to === me);
  const outgoing = so.requests.filter((r) => r.status === "pending" && r.from === me);
  const rows = [{ ...mine, uid: "me", name: "You", you: true }, ...so.friends].map((f) => {
    const b = bigLift(f.prs, lbLift);
    return { f, b, val: b ? (lbMetric === "x" ? (f.bw ? b.w / f.bw : null) : b.w) : null };
  }).filter((r) => r.val != null).sort((a, b) => b.val - a.val);
  return `
    ${pageHead("Friends", `<button class="pill-btn sm" data-act="add-friend">+ Add</button>`)}
    ${so.error === "rules" ? `<section class="card glass span2"><p class="error">Sharing needs one more Firestore rule before it works. Ask RJ, or paste the rules from the setup notes.</p></section>` : so.error ? `<p class="error">${esc(so.error)}</p>` : ""}
    <section class="card glass code-card">
      ${cardHead("Your friend code")}
      <p class="code-big">${esc(so.code || "······")}</p>
      <div class="row gap"><button class="pill-btn sm" data-act="share-code" ${so.code ? "" : "disabled"}>Share</button><button class="pill-btn sm ghost" data-act="copy-code" ${so.code ? "" : "disabled"}>Copy</button></div>
      <p class="hint">${so.shareCount ? `Sharing live with ${so.shareCount} friend${so.shareCount === 1 ? "" : "s"}.` : "Nothing is shared until you and a friend both accept."} They see your latest workout and best lifts${mine.showBw ? ", plus your bodyweight for ratios" : ""}. Your log, weigh-ins, and supplements stay private.</p>
    </section>
    ${incoming.length || outgoing.length ? `<section class="card glass list">${cardHead("Requests")}
      ${incoming.map((r) => `<div class="li"><div><b>${esc(r.fromName || "Someone")}</b><p class="muted">wants to share progress</p></div>
        <div class="row gap"><button class="pill-btn sm" data-fx="accept:${r.id}">Accept</button><button class="pill-btn sm ghost" data-fx="decline:${r.id}">Decline</button></div></div>`).join("")}
      ${outgoing.map((r) => `<div class="li"><div><b>${esc(r.toName || "Friend")}</b><p class="muted">Waiting for them to accept</p></div>
        <button class="pill-btn sm ghost" data-fx="decline:${r.id}">Cancel</button></div>`).join("")}
    </section>` : ""}
    <section class="card glass span2">
      ${cardHead("Leaderboard", `<div class="seg mini">${[["w", "lb"], ["x", "× BW"]].map(([k, l]) => `<button class="${lbMetric === k ? "on" : ""}" data-fx="metric:${k}">${l}</button>`).join("")}</div>`)}
      <div class="chips">${BIG_LIFTS.map(([l]) => `<button class="chip ${l === lbLift ? "on" : ""}" data-fx="lift:${l}">${l}</button>`).join("")}</div>
      ${rows.length ? `<ol class="lb">${rows.map((r, i) => `<li class="${r.f.you ? "you" : ""}" ${r.f.you ? "" : `data-fx="friend:${r.f.uid}"`}>
        <span class="rank">${i + 1}</span>${avatar(r.f)}<span class="lb-name">${esc(r.f.name)}<small>${r.b.w} × ${r.b.r}${r.f.bw ? ` · ${ratio(r.b.w, r.f.bw)}× BW` : ""}</small></span>
        <b>${lbMetric === "x" ? `${r.val.toFixed(2)}×` : `${r.b.w}<small> lb</small>`}</b></li>`).join("")}</ol>`
        : `<p class="hint">${lbMetric === "x" ? "Ratios need a shared bodyweight. " : ""}No one has logged a ${lbLift.toLowerCase()} yet.</p>`}
    </section>
    ${so.friends.length ? so.friends.map((f) => `<button class="card glass friend" data-fx="friend:${f.uid}">
      <div class="row between"><div class="row gap">${avatar(f)}<div><b>${esc(f.name)}</b><p class="muted">${f.bw ? `${n1(f.bw)} lb · ` : ""}${f.weekCount ?? 0} workout${f.weekCount === 1 ? "" : "s"} this week</p></div></div>
      <span class="hint">${ago(f.updatedAt)}</span></div>
      ${workoutSummary(f.latest)}
      ${f.prs?.length ? `<div class="pr-chips">${BIG_LIFTS.map(([l]) => bigLift(f.prs, l)).filter(Boolean).slice(0, 3).map((p) => `<span class="pr-chip"><small>${esc(p.name)}</small><b>${p.w}</b>${f.bw ? `<small>${ratio(p.w, f.bw)}×</small>` : ""}</span>`).join("")}</div>` : ""}
    </button>`).join("")
    : `<section class="card glass span2"><p class="muted">No friends yet. Send someone your code. Once they sign in at <b>rjllanes.com/fit</b> and add it, you'll both see each other's progress here, live.</p></section>`}`;
}
function friendSheet(uid) {
  const f = store.social.friends.find((x) => x.uid === uid); if (!f) return;
  const l = f.latest, prs = [...(f.prs || [])].sort((a, b) => b.e1rm - a.e1rm);
  const dlg = document.createElement("dialog");
  dlg.className = "sheet wide";
  const stat = (label, value) => `<div class="wv-stat"><p class="label">${label}</p><p class="mid">${value}</p></div>`;
  dlg.innerHTML = `${sheetHead(esc(f.name), `Updated ${ago(f.updatedAt) || "—"}`)}
    <div class="wv-stats">${stat("Bodyweight", f.bw ? `${n1(f.bw)}<small> lb</small>` : "Hidden")}${stat("This week", `${f.weekCount ?? 0}<small> workouts</small>`)}${BIG_LIFTS.map(([lb]) => bigLift(f.prs, lb)).filter(Boolean).slice(0, 2).map((p) => stat(esc(p.name), `${p.w}${f.bw ? `<small> · ${ratio(p.w, f.bw)}×</small>` : ""}`)).join("")}</div>
    <p class="label field-head">${l ? `${dayLabel(l.date)} · ${esc(l.focus)}${l.minutes ? ` · ${l.minutes} min` : ""}` : "Latest workout"}</p>
    ${l?.exercises?.length ? l.exercises.map((e) => { const unit = e.unit || "lbs", cardio = unit === "cardio", labels = setLabels(e.sets || []);
      return `<div class="wv-ex"><b>${esc(e.name)}</b>
        <div class="wv-grid ${cardio ? "cardio" : ""}"><span class="wx-h">Set</span><span class="wx-h">${cardio ? "Mi" : unit}</span><span class="wx-h">${cardio ? "Time" : "Reps"}</span><span class="wx-h">${unit === "lbs" ? "1RM" : ""}</span>
        ${(e.sets || []).map((x, j) => `<span class="set-t t-${x.t} static">${labels[j]}</span>${cardio ? `<span>${x.mi ?? "–"}</span><span>${esc(x.time || "–")}</span><span></span>`
          : `<span>${x.w == null ? (unit === "+lbs" ? "BW" : "–") : (unit === "+lbs" && x.w > 0 ? "+" : "") + x.w}</span><span>${x.r ?? "–"}</span><span class="rm">${unit === "lbs" ? (e1rm(x.w, x.r) ?? "") : ""}</span>`}`).join("")}
        </div></div>`; }).join("") : `<p class="hint">No workout shared yet.</p>`}
    <p class="label field-head">Personal records</p>
    ${prs.length ? `<div class="pr-table"><span class="wx-h">Exercise</span><span class="wx-h">Best</span><span class="wx-h">e1RM</span><span class="wx-h">× BW</span>
      ${prs.map((p) => `<span>${esc(p.name)}</span><span>${p.w} × ${p.r}</span><span class="rm">${p.e1rm ?? ""}</span><span>${f.bw ? ratio(p.w, f.bw) : "–"}</span>`).join("")}</div>` : `<p class="hint">No PRs shared yet.</p>`}
    <button class="link danger" data-rm>Remove friend</button>`;
  dlg.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    e.stopPropagation();
    if ("x" in b.dataset) dlg.close();
    else if ("rm" in b.dataset && confirm(`Stop sharing with ${f.name}? You'll both disappear from each other's lists.`)) { await store.removeFriend(uid); dlg.close(); }
  });
  dlg.addEventListener("close", () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}
async function friendAction(v) {
  const i = v.indexOf(":"), k = v.slice(0, i), arg = v.slice(i + 1);
  try {
    if (k === "accept") await store.acceptRequest(arg);
    else if (k === "decline") await store.declineRequest(arg);
    else if (k === "friend") friendSheet(arg);
    else if (k === "lift") { lbLift = arg; localStorage.setItem("rjfit-lb", arg); render(); }
    else if (k === "pay") { payPeriod = arg; localStorage.setItem("rjfit-payp", arg); render(); }
    else if (k === "metric") { lbMetric = arg; localStorage.setItem("rjfit-lbm", arg); render(); }
  } catch (e) { alert(e.message || e); }
}
function suppsSheet() {
  let rows = structuredClone(store.settings.supps || []);
  const dlg = document.createElement("dialog");
  dlg.className = "sheet wide";
  const collect = () => [...dlg.querySelectorAll(".sup-edit")].map((r) => { const v = (k) => r.querySelector(`[name=${k}]`).value.trim();
    return { id: r.dataset.id, name: v("name"), when: v("when") || "Daily", dose: v("dose"), note: v("note") }; });
  const draw = () => {
    dlg.innerHTML = `${sheetHead("Supplements", "Your daily checklist")}
      <p class="hint">Group is how they're sorted (Morning, Meal 1, Pre-workout…). Clear a name to remove one.</p>
      <div class="sup-list">${rows.map((x) => `<div class="sup-edit glass" data-id="${esc(x.id)}">
        <div class="fields"><label class="half">Name<input name="name" value="${esc(x.name)}" placeholder="Creatine"></label><label class="half">Group<input name="when" value="${esc(x.when)}" placeholder="Morning" list="sup-groups"></label>
        <label class="half">Dose<input name="dose" value="${esc(x.dose)}" placeholder="5 g"></label><label class="half">Note<input name="note" value="${esc(x.note || "")}" placeholder="Optional"></label></div>
        <button type="button" class="link danger" data-rmsup>Remove</button></div>`).join("")}</div>
      <datalist id="sup-groups">${[...new Set(rows.map((x) => x.when).filter(Boolean))].map((g) => `<option value="${esc(g)}">`).join("")}</datalist>
      <button type="button" class="pill-btn ghost full" data-addsup>+ Add supplement</button>
      <button type="button" class="pill-btn full" data-savesup>Save</button>`;
  };
  draw();
  dlg.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    e.stopPropagation();
    if ("x" in b.dataset) dlg.close();
    else if ("addsup" in b.dataset) { rows = collect(); rows.push({ id: "s" + Date.now().toString(36), name: "", when: rows.at(-1)?.when || "Morning", dose: "", note: "" }); draw(); dlg.querySelector(".sup-edit:last-child input")?.focus(); }
    else if ("rmsup" in b.dataset) { rows = collect().filter((r) => r.id !== b.closest(".sup-edit").dataset.id); draw(); }
    else if ("savesup" in b.dataset) { await store.saveSettings({ supps: collect().filter((r) => r.name) }); dlg.close(); }
  });
  dlg.addEventListener("close", () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}


/* ---------- payouts (owner only) ---------- */
let payPeriod = localStorage.getItem("rjfit-payp") || "month";
const PERIODS = { day: "Today", week: "This week", month: "This month", year: "This year" };
const money = (x, signed = false) => { const v = Math.abs(x), s = v.toLocaleString("en-US", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
  return `${signed ? (x > 0 ? "+" : x < 0 ? "−" : "") : x < 0 ? "−" : ""}$${s}`; };
const netOf = (list) => list.reduce((t, x) => t + (x.kind === "cost" ? -1 : 1) * (Number(x.amount) || 0), 0);
function periodStart(p, d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  if (p === "week") x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // weeks start Monday
  if (p === "month") x.setDate(1);
  if (p === "year") { x.setMonth(0); x.setDate(1); }
  return x;
}
function shiftPeriod(p, d, n) {
  const x = new Date(d);
  if (p === "day") x.setDate(x.getDate() + n); else if (p === "week") x.setDate(x.getDate() + 7 * n);
  else if (p === "month") x.setMonth(x.getMonth() + n); else x.setFullYear(x.getFullYear() + n);
  return x;
}
function inPeriod(list, p, offset = 0) {
  const a = shiftPeriod(p, periodStart(p), offset), b = shiftPeriod(p, a, 1);
  const ka = dayKey(a), kb = dayKey(b);
  return list.filter((x) => x.date >= ka && x.date < kb);
}
function bucketLabel(p, d) {
  return p === "day" ? d.toLocaleDateString("en-US", { weekday: "narrow" }) : p === "week" ? `${d.getMonth() + 1}/${d.getDate()}`
    : p === "month" ? d.toLocaleDateString("en-US", { month: "narrow" }) : String(d.getFullYear()).slice(2);
}
function payBars(list, p) {
  const n = { day: 7, week: 8, month: 12, year: 5 }[p];
  const bars = Array.from({ length: n }, (_, i) => { const off = i - n + 1, start = shiftPeriod(p, periodStart(p), off);
    return { label: bucketLabel(p, start), v: netOf(inPeriod(list, p, off)), cur: off === 0 }; });
  const max = Math.max(1, ...bars.map((b) => Math.abs(b.v)));
  return `<div class="pbars">${bars.map((b) => `<div class="pbar ${b.cur ? "cur" : ""}" title="${money(b.v, true)}">
    <span class="pv">${b.v && b.cur ? money(Math.round(b.v)).replace(".00", "") : ""}</span>
    <i class="${b.v < 0 ? "neg" : ""}" style="height:${Math.max(b.v ? 4 : 0, (Math.abs(b.v) / max) * 100)}%"></i><span class="pl">${b.label}</span></div>`).join("")}</div>`;
}
function viewPayouts() {
  const list = [...(store.list("payouts") || [])].sort((a, b) => b.date.localeCompare(a.date) || (b.created || 0) - (a.created || 0));
  const cur = inPeriod(list, payPeriod), prev = inPeriod(list, payPeriod, -1);
  const net = netOf(cur), pnet = netOf(prev), paid = netOf(cur.filter((x) => x.kind !== "cost")), cost = -netOf(cur.filter((x) => x.kind === "cost"));
  const allNet = netOf(list), allPaid = netOf(list.filter((x) => x.kind !== "cost")), allCost = allPaid - allNet;
  const tile = (p) => { const v = netOf(inPeriod(list, p));
    return `<button class="ptile ${p === payPeriod ? "on" : ""}" data-fx="pay:${p}"><p class="label">${PERIODS[p]}</p><p class="mid ${v < 0 ? "neg" : v > 0 ? "pos" : ""}">${money(v, true)}</p></button>`; };
  const yr = inPeriod(list, "year"), firms = [...new Set(yr.map((x) => x.firm || "Other"))]
    .map((f) => ({ f, v: netOf(yr.filter((x) => (x.firm || "Other") === f)), n: yr.filter((x) => (x.firm || "Other") === f && x.kind !== "cost").length }))
    .sort((a, b) => b.v - a.v);
  const months = [...new Set(list.map((x) => x.date.slice(0, 7)))];
  return `
    ${pageHead("Payouts", `<button class="pill-btn sm" data-act="add-payout">+ Add</button>`)}
    <section class="card glass span2">
      <div class="ptiles">${Object.keys(PERIODS).map(tile).join("")}</div>
      <div class="row between pnet"><div><p class="label">Net · ${PERIODS[payPeriod].toLowerCase()}</p><p class="big ${net < 0 ? "neg" : ""}">${money(net)}</p></div>
        ${prev.length || cur.length ? `<span class="chip ${net >= pnet ? "good" : "warn"}">${money(net - pnet, true)} vs last ${payPeriod}</span>` : ""}</div>
      <p class="hint"><b class="txt">${money(paid)}</b> paid out · <b class="txt">${money(cost)}</b> in fees and costs</p>
      ${list.length ? payBars(list, payPeriod) : ""}
    </section>
    <section class="card glass">
      ${cardHead("All time")}
      <p class="big ${allNet < 0 ? "neg" : ""}">${money(allNet)}</p>
      <p class="hint">${money(allPaid)} paid out · ${money(allCost)} spent${allCost > 0 ? ` · ${(allPaid / allCost).toFixed(1)}× return on fees` : ""}</p>
    </section>
    <section class="card glass list">
      ${cardHead(`By firm · ${new Date().getFullYear()}`)}
      ${firms.length ? firms.map((x) => `<div class="li"><div><b>${esc(x.f)}</b><p class="muted">${x.n ? `${x.n} payout${x.n === 1 ? "" : "s"}` : "Fees only"}</p></div><b class="${x.v < 0 ? "neg" : "pos"}">${money(x.v, true)}</b></div>`).join("")
        : `<p class="hint">Nothing logged this year yet.</p>`}
    </section>
    ${list.length ? months.map((m) => { const items = list.filter((x) => x.date.startsWith(m));
      return `<section class="card glass list span2">${cardHead(new Date(m + "-15T12:00").toLocaleDateString("en-US", { month: "long", year: "numeric" }), `<span class="${netOf(items) < 0 ? "neg" : "pos"}"><b>${money(netOf(items), true)}</b></span>`)}
        ${items.map((x) => `<button class="li pay-row" data-pay="${x.id}"><span class="pthumb ${x.kind === "cost" ? "cost" : ""}">${x.hasImg ? `<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-8 8"/></svg>` : x.kind === "cost" ? "−" : "$"}</span>
          <div><b>${esc(x.firm || (x.kind === "cost" ? "Cost" : "Payout"))}${x.account ? ` <span class="muted">${esc(x.account)}</span>` : ""}</b><p class="muted">${fmtDate(x.date, { weekday: "short", month: "short", day: "numeric" })}${x.kind === "cost" ? " · fee" : ""}${x.note ? ` · ${esc(x.note)}` : ""}</p></div>
          <b class="${x.kind === "cost" ? "neg" : "pos"}">${x.kind === "cost" ? "−" : "+"}${money(Number(x.amount) || 0)}</b></button>`).join("")}
      </section>`; }).join("")
      : `<section class="card glass span2"><p class="muted">Log each payout with its screenshot, plus eval and account fees as costs. Your net profit for the day, week, month, and year updates as you go.</p></section>`}`;
}
async function compressImage(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  const img = bmp || await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  let max = 1600, q = 0.82, out = "";
  for (let k = 0; k < 8; k++) {
    const sc = Math.min(1, max / Math.max(img.width, img.height));
    const c = Object.assign(document.createElement("canvas"), { width: Math.round(img.width * sc), height: Math.round(img.height * sc) });
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    out = c.toDataURL("image/jpeg", q);
    if (out.length < 900_000) return out; // stays under Firestore's 1 MB document limit
    if (q > 0.6) q -= 0.1; else max = Math.round(max * 0.8);
  }
  return out;
}
function payoutSheet(initial) {
  const x = initial ? { ...initial } : { kind: "payout", date: today(), amount: "", firm: "", account: "", note: "" };
  let kind = x.kind || "payout", img = null, imgChanged = false, removeImg = false;
  const firms = [...new Set((store.list("payouts") || []).map((p) => p.firm).filter(Boolean))];
  const dlg = document.createElement("dialog");
  dlg.className = "sheet";
  dlg.innerHTML = `<form>${sheetHead(initial ? "Edit entry" : "New entry")}
    <div class="seg two glass" data-kind>${[["payout", "Payout"], ["cost", "Fee / cost"]].map(([k, l]) => `<button type="button" class="${k === kind ? "on" : ""}" data-k="${k}">${l}</button>`).join("")}</div>
    <div class="fields">
      <label class="half">Amount ($)<input name="amount" type="number" inputmode="decimal" step="any" required value="${esc(x.amount)}" placeholder="0.00"></label>
      <label class="half">Date<input name="date" type="date" required value="${esc(x.date)}"></label>
      <label class="half">Firm<input name="firm" list="pay-firms" value="${esc(x.firm)}" placeholder="MyFundedPerps"></label>
      <label class="half">Account<input name="account" value="${esc(x.account || "")}" placeholder="Direct 10K"></label>
      <label>Note<input name="note" value="${esc(x.note || "")}" placeholder="Optional"></label>
    </div>
    <datalist id="pay-firms">${firms.map((f) => `<option value="${esc(f)}">`).join("")}</datalist>
    <label class="upload glass"><input type="file" accept="image/*" hidden><span class="up-empty">＋ Add screenshot</span><img alt="" hidden></label>
    <button type="button" class="link danger" data-noimg hidden>Remove screenshot</button>
    <p class="error" hidden></p>
    <button class="pill-btn full" data-save>Save</button></form>`;
  const prev = dlg.querySelector(".upload img"), empty = dlg.querySelector(".up-empty"), rm = dlg.querySelector("[data-noimg]"), err = dlg.querySelector(".error");
  const show = (src) => { prev.hidden = !src; empty.hidden = !!src; rm.hidden = !src; if (src) prev.src = src; };
  if (x.hasImg) store.getImage(x.id).then((d) => { if (d && !imgChanged) show(d); }).catch(() => {});
  dlg.querySelector("input[type=file]").addEventListener("change", async (e) => {
    const f = e.target.files[0]; if (!f) return;
    empty.textContent = "Processing…";
    try { img = await compressImage(f); imgChanged = true; removeImg = false; show(img); }
    catch { empty.textContent = "Couldn't read that image. Try another."; }
  });
  dlg.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if ("x" in b.dataset) { e.preventDefault(); dlg.close(); }
    else if (b.dataset.k) { kind = b.dataset.k; dlg.querySelectorAll("[data-k]").forEach((y) => y.classList.toggle("on", y === b)); }
    else if ("noimg" in b.dataset) { img = null; imgChanged = false; removeImg = true; show(null); empty.textContent = "＋ Add screenshot"; }
  });
  dlg.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    const id = x.id || store.newId(), save = dlg.querySelector("[data-save]");
    const hasImg = imgChanged ? true : removeImg ? false : !!x.hasImg;
    save.disabled = true; save.textContent = "Saving…";
    try {
      if (imgChanged) await store.putImage(id, img);
      if (removeImg && x.hasImg) await store.removeImage(id);
      await store.update("payouts", id, { kind, amount: Math.abs(Number(fd.amount)) || 0, date: fd.date, firm: fd.firm.trim(), account: fd.account.trim(), note: fd.note.trim(), hasImg, created: x.created || Date.now() });
      dlg.close();
    } catch (er) { err.hidden = false; err.textContent = er.message || String(er); save.disabled = false; save.textContent = "Save"; }
  });
  dlg.addEventListener("close", () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}
function payoutView(id) {
  const x = (store.list("payouts") || []).find((p) => p.id === id); if (!x) return;
  const dlg = document.createElement("dialog");
  dlg.className = "sheet wide";
  dlg.innerHTML = `${sheetHead(`${x.kind === "cost" ? "−" : "+"}${money(Number(x.amount) || 0)}`, `${esc(x.firm || (x.kind === "cost" ? "Cost" : "Payout"))}${x.account ? ` · ${esc(x.account)}` : ""}`, `<button class="pill-btn sm ghost" data-edit>Edit</button>`)}
    <p class="hint">${fmtDate(x.date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}${x.kind === "cost" ? " · fee / cost" : " · payout"}${x.note ? ` · ${esc(x.note)}` : ""}</p>
    ${x.hasImg ? `<div class="pay-img"><p class="hint">Loading screenshot…</p></div>` : `<p class="hint">No screenshot. Tap Edit to add one.</p>`}
    <button class="link danger" data-del>Delete entry</button>`;
  if (x.hasImg) store.getImage(id).then((d) => { const box = dlg.querySelector(".pay-img"); if (box) box.innerHTML = d ? `<a href="${d}" target="_blank" rel="noopener"><img src="${d}" alt="Payout screenshot"></a>` : `<p class="hint">Screenshot not found.</p>`; })
    .catch(() => { const box = dlg.querySelector(".pay-img"); if (box) box.innerHTML = `<p class="hint">Couldn't load the screenshot.</p>`; });
  dlg.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if ("x" in b.dataset) dlg.close();
    else if ("edit" in b.dataset) { dlg.close(); payoutSheet(x); }
    else if ("del" in b.dataset && confirm("Delete this entry and its screenshot?")) { if (x.hasImg) await store.removeImage(id).catch(() => {}); await store.remove("payouts", id); dlg.close(); }
  });
  dlg.addEventListener("close", () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}

/* ---------- modal forms ---------- */
function modal(title, fields, onSave, extra = "") {
  const dlg = document.createElement("dialog");
  dlg.className = "sheet";
  dlg.innerHTML = `<form method="dialog">
    ${sheetHead(title)}
    <div class="fields">${fields.map((f) => f.type === "heading" ? `<p class="label field-head">${f.label}</p>` : f.type === "select"
      ? `<label class="${f.half ? "half" : ""}">${f.label}<select name="${f.name}">${f.options.map(([v, l]) => `<option value="${v}" ${v === f.value ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`
      : `<label class="${f.half ? "half" : ""}">${f.label}<input name="${f.name}" type="${f.type || "text"}" ${f.type === "number" ? `inputmode="decimal" step="any"` : ""} value="${esc(f.value ?? "")}" ${f.required ? "required" : ""} placeholder="${esc(f.placeholder || "")}"></label>`).join("")}</div>
    ${extra}
    <button class="pill-btn full" value="save">Save</button>
  </form>`;
  document.body.append(dlg);
  dlg.showModal();
  dlg.querySelector("[data-close]").onclick = () => dlg.close();
  dlg.addEventListener("close", () => dlg.remove());
  dlg.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    for (const f of fields) if (f.type === "number" && f.name) fd[f.name] = fd[f.name] === "" ? null : Number(fd[f.name]);
    try { await onSave(fd, dlg); } catch { return; }
    dlg.close();
  });
  setTimeout(() => dlg.querySelector("input")?.focus(), 50);
  return dlg;
}

const actions = {
  "add-weighin": () => modal("Weigh-in", [
    { name: "weight", label: "Weight (lb)", type: "number", required: true, value: currentWeight() },
    { name: "date", label: "Date", type: "date", value: today(), required: true }
  ], (d) => store.add("weighins", d)),

  "add-pr": () => modal("New PR", [
    { name: "lift", label: "Lift", type: "select", options: store.settings.lifts.map((l) => [l.id, l.name]), value: "bench" },
    { name: "weight", label: "Weight (lb)", type: "number", required: true, half: true },
    { name: "reps", label: "Reps", type: "number", value: 1, required: true, half: true },
    { name: "date", label: "Date", type: "date", value: today(), required: true }
  ], (d) => store.add("prs", d)),

  "add-workout": () => workoutSheet(templateFromDay(new Date().getDay())),

  "edit-food": () => {
    const food = store.settings.food;
    const dlg = modal("Daily food plan", [], async (_, dl) => {
      const rows = [...dl.querySelectorAll(".food-edit")].map((r) => {
        const v = (k) => r.querySelector(`[name=${k}]`).value;
        return { id: r.dataset.id, name: v("name").trim(), qty: +v("qty") || 0, cal: +v("cal") || 0, p: +v("p") || 0, c: +v("c") || 0, f: +v("f") || 0 };
      }).filter((r) => r.name);
      await store.saveSettings({ food: rows });
    }, `<p class="hint">Qty/day, then calories, protein, carbs, and fat per unit. Clear a name to remove it.</p>
      <div class="food-list">${[...food, { id: "new" + Date.now(), name: "", qty: 1, cal: "", p: "", c: "", f: "" }].map((f) => `
        <div class="food-edit" data-id="${f.id}">
          <input name="name" value="${esc(f.name)}" placeholder="Add an item">
          <div class="nums">${["qty", "cal", "p", "c", "f"].map((k) => `<label class="tiny">${{ qty: "Qty", cal: "Cal", p: "P", c: "C", f: "F" }[k]}<input name="${k}" inputmode="decimal" value="${f[k]}"></label>`).join("")}</div>
        </div>`).join("")}</div>`);
    return dlg;
  },

  "eat-plan": () => {
    const food = {}; store.settings.food.forEach((f) => (food[f.id] = f.qty));
    store.setDay(today(), { food });
  },

  settings: () => {
    const s = store.settings, p = s.profile, m = s.macros;
    const liftFields = s.lifts.flatMap((l) => [
      { name: `y_${l.id}`, label: `${l.name} · Dec 31`, type: "number", value: l.goalYear, half: true },
      { name: `e_${l.id}`, label: `${l.name} · ${store.isOwner ? "School year" : "Long-term"}`, type: "number", value: l.goalEosy, half: true }
    ]);
    modal("Settings", [
      { type: "heading", label: "Friends" },
      { name: "name", label: "Name friends see", value: p.name ?? "", half: true },
      { name: "showBw", label: "Share bodyweight", type: "select", value: s.sharing?.showBw === false ? "no" : "yes", options: [["yes", "Yes, with ratios"], ["no", "No"]], half: true },
      { type: "heading", label: "Body" },
      { name: "goalLabel", label: "Goal", value: p.goalLabel, half: true },
      { name: "goal", label: "Goal weight (lb)", type: "number", value: p.goal, half: true },
      { name: "preCut", label: store.isOwner ? "Pre-cut (lb)" : "Starting weight (lb)", type: "number", value: p.preCut, half: true },
      { name: "start", label: "Start (lb)", type: "number", value: p.start, half: true },
      ...(SHOW_FOOD ? [
        { type: "heading", label: "Daily targets" },
        { name: "cal", label: "Calories", type: "number", value: m.cal, half: true },
        { name: "p", label: "Protein (g)", type: "number", value: m.p, half: true },
        { name: "c", label: "Carbs (g)", type: "number", value: m.c, half: true },
        { name: "f", label: "Fat (g)", type: "number", value: m.f, half: true }] : []),
      { type: "heading", label: "Strength goals" },
      ...liftFields,
      { name: "eosyDate", label: store.isOwner ? "End of school year" : "Goal date", type: "date", value: s.eosyDate ?? "" }
    ], (d) => store.saveSettings({
      profile: { ...p, name: (d.name || "").trim(), goalLabel: d.goalLabel, preCut: d.preCut, start: d.start, goal: d.goal },
      sharing: { ...(s.sharing || {}), showBw: d.showBw !== "no" },
      macros: SHOW_FOOD ? { cal: d.cal, p: d.p, c: d.c, f: d.f } : m,
      lifts: s.lifts.map((l) => ({ ...l, goalYear: d[`y_${l.id}`], goalEosy: d[`e_${l.id}`] ?? l.goalEosy })),
      eosyDate: d.eosyDate
    }), `<p class="hint">Signed in as ${esc(store.user?.email)}</p>
      <button type="button" class="pill-btn ghost full" data-act="appearance">🎨 Appearance</button>
      <div class="row gap"><button type="button" class="pill-btn ghost" data-act="export">Export data</button>
      <button type="button" class="pill-btn ghost danger" data-act="signout">${DEMO ? "Reset demo" : "Sign out"}</button></div>`);
  },

  "edit-supps": () => suppsSheet(),
  "add-payout": () => payoutSheet(),

  "add-friend": () => modal("Add a friend", [
    { name: "code", label: "Their friend code", required: true, placeholder: "ABC234" }
  ], async (d, dlg) => {
    try { await store.sendRequest(d.code); }
    catch (e) { const p = dlg.querySelector(".error") || dlg.querySelector(".fields").insertAdjacentElement("afterend", Object.assign(document.createElement("p"), { className: "error" })); p.textContent = e.message || e; throw e; }
  }, `<p class="hint">Ask them for the code on their Friends tab. Once they accept, you'll see each other's progress.</p>`),

  "share-code": async () => {
    const code = store.social?.code; if (!code) return;
    const text = `Add me on Gym Tracker: open rjllanes.com/fit, sign in with Google, go to Friends, and enter ${code}`;
    if (navigator.share) { try { await navigator.share({ title: "Gym Tracker", text, url: "https://rjllanes.com/fit/" }); } catch {} }
    else actions["copy-code"]();
  },
  "copy-code": async () => {
    const code = store.social?.code; if (!code) return;
    try { await navigator.clipboard.writeText(code); } catch {}
    const b = document.querySelector('[data-act="copy-code"]'); if (b) { b.textContent = "Copied"; setTimeout(() => (b.textContent = "Copy"), 1500); }
  },

  appearance: () => { document.querySelector("dialog[open]")?.close(); appearanceSheet(); },

  export: () => {
    const blob = new Blob([JSON.stringify({ settings: store.settings, weighins: store.list("weighins"), prs: store.list("prs"), workouts: store.list("workouts"), payouts: store.list("payouts") }, null, 2)], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `gym-tracker-${today()}.json` });
    a.click();
  },

  signout: () => (DEMO ? confirm("Reset demo data?") && store.reset() : store.signOut())
};


/* ---------- drag the tab bar bubble ---------- */
let drag = null, suppressClick = false;
document.addEventListener("pointerdown", (e) => {
  const bar = e.target.closest(".tabbar");
  if (!bar) return;
  const r = bar.getBoundingClientRect(), vert = r.height > r.width;
  const w = ((vert ? r.height : r.width) - 12) / TABS.length;
  drag = { bar, r, vert, w, ind: bar.querySelector(".tab-ind"), x0: e.clientX, y0: e.clientY, moved: false,
    idx: TABS.indexOf(tab), id: e.pointerId, cur: TABS.indexOf(tab) * w, target: TABS.indexOf(tab) * w, hist: [], raf: 0 };
});

// Past either end the bubble meets growing resistance and can never hang out more than a quarter of itself.
function rubber(raw, max, spill) {
  if (raw < 0) return -spill * (1 - Math.exp(raw / spill));
  if (raw > max) return max + spill * (1 - Math.exp(-(raw - max) / spill));
  return raw;
}
function dragFrame() {
  if (!drag?.moved) return;
  const d = drag;
  d.cur += (d.target - d.cur) * 0.38; // ease toward the finger each frame instead of jumping
  if (Math.abs(d.target - d.cur) < 0.1) d.cur = d.target;
  d.ind.style.translate = d.vert ? `0 ${d.cur.toFixed(2)}px` : `${d.cur.toFixed(2)}px 0`;
  const idx = Math.max(0, Math.min(TABS.length - 1, Math.round(d.cur / d.w)));
  if (idx !== d.idx) {
    d.idx = idx;
    d.bar.querySelectorAll(".tab").forEach((t, i) => t.classList.toggle("on", i === idx));
  }
  d.raf = requestAnimationFrame(dragFrame);
}
document.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const d = drag;
  if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return;
  if (!d.moved) {
    d.moved = true;
    try { d.bar.setPointerCapture(d.id); } catch {}
    d.ind.classList.remove("moving");
    d.ind.classList.add("dragging");
    d.ind.style.transition = "scale .35s cubic-bezier(.3,1.5,.5,1), background .25s";
    d.raf = requestAnimationFrame(dragFrame);
  }
  const pos = d.vert ? e.clientY - d.r.top : e.clientX - d.r.left;
  // (accounts for the bar's 6px padding and the 1.15× lift so exactly 1/4 of the lifted bubble hangs out)
  const spill = d.w * 0.2125 + 6;
  d.target = rubber(pos - 6 - d.w / 2, d.w * (TABS.length - 1), spill);
  const now = performance.now();
  d.hist.push([now, d.target]);
  while (d.hist.length > 2 && now - d.hist[0][0] > 90) d.hist.shift();
});
function endDrag() {
  if (!drag) return;
  const d = drag;
  drag = null;
  cancelAnimationFrame(d.raf);
  if (!d.moved) return;
  suppressClick = true;
  setTimeout(() => (suppressClick = false), 50);
  // A quick flick carries the bubble on to the next tab.
  const [t0, x0] = d.hist[0] || [0, d.cur], [t1, x1] = d.hist[d.hist.length - 1] || [1, d.cur];
  const v = t1 > t0 ? (x1 - x0) / (t1 - t0) : 0;
  const idx = Math.max(0, Math.min(TABS.length - 1, Math.round((d.cur + v * 110) / d.w)));
  d.ind.classList.remove("dragging");
  d.ind.style.transition = "";
  d.ind.style.setProperty("--i", idx);
  d.ind.style.translate = ""; // glides from where it is to the tab, on the bar's own spring
  d.bar.querySelectorAll(".tab").forEach((t, i) => t.classList.toggle("on", i === idx));
  tab = TABS[idx]; lastTab = tab;
  localStorage.setItem("rjfit-tab", tab);
  render(); scrollTo(0, 0);
}
document.addEventListener("pointerup", endDrag);
document.addEventListener("pointercancel", endDrag);

/* ---------- events ---------- */
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-tab],[data-act],[data-seg],[data-del],[data-food],[data-supp],[data-range],[data-day],[data-wview],[data-fx],[data-pay]");
  if (!el) return;
  if (suppressClick && el.closest(".tabbar")) return;
  if (el.dataset.tab) { tab = el.dataset.tab; localStorage.setItem("rjfit-tab", tab); render(); scrollTo(0, 0); }
  else if (el.dataset.act) actions[el.dataset.act]?.();
  else if (el.dataset.seg) { logSeg = el.dataset.seg; render(); }
  else if (el.dataset.day) daySheet(Number(el.dataset.day));
  else if (el.dataset.wview) workoutView(el.dataset.wview);
  else if (el.dataset.fx) friendAction(el.dataset.fx);
  else if (el.dataset.pay) payoutView(el.dataset.pay);
  else if (el.dataset.range) { range = el.dataset.range; localStorage.setItem("rjfit-range", range); render(); }
  else if (el.dataset.del) { const [c, id] = el.dataset.del.split(":"); if (confirm("Delete this entry?")) store.remove(c, id); }
  else if (el.dataset.food) {
    const [id, delta] = el.dataset.food.split(":"); const d = store.day(today());
    const food = { ...(d.food || {}) }; food[id] = Math.max(0, (food[id] || 0) + Number(delta));
    store.setDay(today(), { food });
  } else if (el.dataset.supp) {
    const d = store.day(today()); const supps = { ...(d.supps || {}) }; supps[el.dataset.supp] = !supps[el.dataset.supp];
    store.setDay(today(), { supps });
  }
});

function viewLogin() {
  app.innerHTML = `<main class="login">
    <img src="icons/icon-192.png" alt="" width="88" height="88">
    <h1>Gym Tracker</h1><p class="muted">Sign in with Google to start. Your data is private to you.</p>
    ${authError ? `<p class="error">${esc(authError)}</p>` : ""}
    ${rulesHelp ? `<pre class="code">match /users/{uid}/{doc=**} {
  allow read, write: if request.auth != null
    && request.auth.uid == uid;
}
match /users/{uid} {
  allow read, write: if request.auth != null
    && request.auth.uid == uid;
}</pre><p class="muted">Firebase console → Firestore Database → Rules. Paste inside the existing <b>match /databases/{database}/documents</b> block, then Publish and reload.</p>` : ""}
    <button class="pill-btn full" id="signin">Sign in with Google</button></main>`;
  $("#signin").onclick = () => store.signIn().catch((e) => { authError = e.message; viewLogin(); });
}

(async () => {
  app.innerHTML = `<main class="login"><p class="muted">Loading…</p></main>`;
  store = await createStore(({ user, error, rulesBlocked }) => {
    if (error) authError = error;
    rulesHelp = !!rulesBlocked;
    if (!user) return viewLogin();
    render();
  });
  store.onChange(() => { if (store.user && store.settings) { render(); queueShare(); } });
  queueShare();
})();

let wasWide = matchMedia("(min-width: 900px)").matches;
addEventListener("resize", () => { const w = matchMedia("(min-width: 900px)").matches; if (w !== wasWide) { wasWide = w; render(); } });

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
