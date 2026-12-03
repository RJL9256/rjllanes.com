// Starting data, copied from RJ's tracker sheet (Dec 2, 2026).
export const DEFAULT_SETTINGS = {
  profile: { preCut: 220, start: 197, startDate: "2026-11-28", goal: 175, goalLabel: "Body recomp" },
  macros: { cal: 2000, p: 200, c: 150, f: 67 },
  theme: { accent: "#c6f432", p: "#ff5c8a", f: "#ffc53d", c: "#4cc9f0", glow: true, glass: "liquid", motion: false },
  eosyDate: "2027-06-12",
  lifts: [
    { id: "bench", name: "Bench press", goalYear: 250, goalEosy: 315 },
    { id: "deadlift", name: "Deadlift", goalYear: null, goalEosy: 455 },
    { id: "clean", name: "Power clean", goalYear: null, goalEosy: 225 }
  ],
  // index = JS weekday (0 = Sunday)
  split: [
    { label: "Sun", focus: "Rest", note: "10k+ steps", exercises: [] },
    { label: "Mon", focus: "Legs & power clean", note: "", exercises: [
      { name: "Power clean", sets: "4", reps: "1–10", note: "Ramp up to a heavy single" },
      { name: "Seated leg curl", sets: "2", reps: "10", note: "" },
      { name: "Leg extension", sets: "2", reps: "10", note: "" },
      { name: "Back extension", sets: "2", reps: "10–15", note: "Weight added", unit: "+lbs" }
    ] },
    { label: "Tue", focus: "Push", note: "", exercises: [
      { name: "Bench press", sets: "4", reps: "1–10", note: "Ramp up to a top set" },
      { name: "Incline dumbbell bench press", sets: "2", reps: "4–10", note: "" },
      { name: "Machine chest fly", sets: "2", reps: "8–10", note: "" },
      { name: "Iso-lateral shoulder press", sets: "1", reps: "10", note: "" }
    ] },
    { label: "Wed", focus: "Pull", note: "", exercises: [
      { name: "Lat pulldown", sets: "2", reps: "5–10", note: "Warm-up set first, drop set last" },
      { name: "T-bar row", sets: "2", reps: "8–10", note: "Drop set last" },
      { name: "One-arm seated cable row", sets: "2", reps: "10–15", note: "" },
      { name: "Machine reverse fly", sets: "2", reps: "8–10", note: "" },
      { name: "Bayesian curl", sets: "2", reps: "3–10", note: "Drop set last" },
      { name: "Dips", sets: "2", reps: "15", note: "Bodyweight", unit: "+lbs" },
      { name: "Hanging knee raise", sets: "3", reps: "5–20", note: "", unit: "+lbs" },
      { name: "Back extension", sets: "2", reps: "8–15", note: "Weight added", unit: "+lbs" },
      { name: "Treadmill", sets: "1", reps: "1 mi · 20 min", note: "", unit: "cardio" }
    ] },
    { label: "Thu", focus: "Arms & delts", note: "Side delts get a 2nd hit this week", exercises: [
      { name: "EZ-bar preacher curl ⟷ Smith JM press", sets: "2", reps: "5–9 each", note: "Superset · heaviest arm work first" },
      { name: "Bayesian cable curl ⟷ Triceps pushdown", sets: "2", reps: "6–10 each", note: "Superset · face away from the cable for curls" },
      { name: "Dumbbell hammer curl", sets: "1–2", reps: "6–10", note: "Brachialis / forearm thickness" },
      { name: "Machine lateral raise", sets: "2", reps: "6–10", note: "Second delt hit of the week" },
      { name: "Reverse pec deck", sets: "1", reps: "6–10", note: "Optional if time allows" }
    ] },
    { label: "Fri", focus: "Rest", note: "10k+ steps", exercises: [] },
    { label: "Sat", focus: "Rest", note: "10k+ steps", exercises: [] }
  ],
  rules: [
    "2 sets of 5–9 reps per exercise, taken to failure",
    "Hit 9 reps on every set, then add weight",
    "10k+ steps daily, incl. 1 mile uphill and 1 mile downhill"
  ],
  food: [
    { id: "beef", name: "MP1 beef (½ pack 93/7)", qty: 2, cal: 454, p: 61.4, c: 0, f: 21.4 },
    { id: "eggs", name: "Eggs (3 large)", qty: 2, cal: 210, p: 18, c: 0, f: 15 },
    { id: "veg", name: "Stir-fry veggies (1 cup)", qty: 2, cal: 40, p: 1, c: 8, f: 0 },
    { id: "whey", name: "Gold Standard whey (1 scoop)", qty: 2, cal: 120, p: 24, c: 3, f: 1.5 },
    { id: "mct", name: "MCT oil (1 tbsp)", qty: 1, cal: 120, p: 0, c: 0, f: 14 },
    { id: "rkt", name: "Rice Krispies Treat", qty: 1, cal: 90, p: 1, c: 17, f: 2 },
    { id: "rice", name: "Jasmine rice (½ cup cooked)", qty: 0, cal: 105, p: 2, c: 23, f: 0 }
  ],
  supps: [
    { id: "calmag1", when: "Meal 1", name: "Cal/Mag/Zinc + D3", dose: "Half the label serving", note: "2 hrs away from iron and meds" },
    { id: "creatine", when: "Meal 1", name: "Creatine", dose: "5 g", note: "Don't double up if you miss a day" },
    { id: "mct", when: "Meal 1", name: "MCT oil", dose: "1 tsp → 1 tbsp", note: "Or 30–60 min pre-lift" },
    { id: "goli", when: "Meal 1", name: "Goli Pre+Post+Probiotic", dose: "Label serving", note: "" },
    { id: "whey1", when: "Meal 1", name: "Gold Standard whey", dose: "1 scoop", note: "" },
    { id: "calmag2", when: "Meal 2", name: "Cal/Mag/Zinc + D3", dose: "Other half", note: "" },
    { id: "ashwa", when: "Meal 2", name: "Ashwagandha", dose: "2 caps (1,000 mg)", note: "8–12 wks on, then a break; AM if groggy" },
    { id: "whey2", when: "Meal 2", name: "Gold Standard whey", dose: "1 scoop", note: "" }
  ]
};

export const SEED = {
  weighins: [
    { date: "2026-11-27", weight: 196 },
    { date: "2026-11-28", weight: 197 },
    { date: "2026-11-29", weight: 199 },
    { date: "2026-12-01", weight: 198 },
    { date: "2026-12-02", weight: 196.6 }
  ],
  prs: [
    { lift: "bench", weight: 205, reps: 5, date: "2026-11-28" },
    { lift: "bench", weight: 225, reps: 1, date: "2026-11-28" },
    { lift: "bench", weight: 235, reps: 1, date: "2026-12-01" },
    { lift: "deadlift", weight: 315, reps: 1, date: "2026-12-02" },
    { lift: "clean", weight: 185, reps: 1, date: "2026-12-02" }
  ],
  workouts: [
    { date: "2026-12-02", focus: "Pull", minutes: 107, activeCal: 1304, totalCal: 1507, avgHr: 148, maxHr: 184, effort: 10, note: "All out" }
  ]
};

// One-time import into existing accounts: RJ's Nov 30 – Dec 2 sessions (read from his old tracker)
// and the matching Mon/Tue/Wed split. A workout on the same date gets these exercises merged in.
const S = (w, r, t = "N") => ({ t, w, r });
export const IMPORTS = [{
  key: "dec2026-workouts-v1",
  splitDays: [1, 2, 3],
  workouts: [
    { date: "2026-11-30", focus: "Legs & power clean", minutes: 101, exercises: [
      { name: "Power clean", unit: "lbs", sets: [S(135, 10), S(155, 10), S(175, 6), S(185, 1)] },
      { name: "Seated leg curl", unit: "lbs", sets: [S(130, 10), S(130, 10)] },
      { name: "Leg extension", unit: "lbs", sets: [S(150, 10), S(150, 10)] },
      { name: "Back extension", unit: "+lbs", sets: [S(25, 15), S(45, 10)] }
    ] },
    { date: "2026-12-01", focus: "Push", minutes: 69, exercises: [
      { name: "Bench press", unit: "lbs", sets: [S(135, 10), S(185, 5), S(205, 6), S(235, 1)] },
      { name: "Incline dumbbell bench press", unit: "lbs", sets: [S(70, 10), S(80, 4)] },
      { name: "Machine chest fly", unit: "lbs", sets: [S(165, 8), S(143, 10)] },
      { name: "Iso-lateral shoulder press", unit: "lbs", sets: [S(110, 10)] }
    ] },
    { date: "2026-12-02", focus: "Pull", minutes: 81, exercises: [
      { name: "Lat pulldown", unit: "lbs", sets: [S(100, 12, "W"), S(180, 10), S(180, 5), S(160, 5, "D")] },
      { name: "T-bar row", unit: "lbs", sets: [S(90, 10), S(100, 8), S(90, 4, "D")] },
      { name: "One-arm seated cable row", unit: "lbs", sets: [S(40, 15), S(75, 10)] },
      { name: "Machine reverse fly", unit: "lbs", sets: [S(110, 10), S(110, 8)] },
      { name: "Bayesian curl", unit: "lbs", sets: [S(40, 10), S(50, 3), S(40, 10, "D")] },
      { name: "Dips", unit: "+lbs", sets: [S(null, 15), S(null, 15)] },
      { name: "Hanging knee raise", unit: "+lbs", sets: [S(10, 10), S(10, 5), S(0, 20)] },
      { name: "Back extension", unit: "+lbs", sets: [S(45, 15), S(70, 8)] },
      { name: "Treadmill", unit: "cardio", sets: [{ t: "N", mi: 1, time: "20:00" }] }
    ] }
  ]
}];

// Apply an import to plain data (used by both the Firestore and the on-device store).
export function applyImport(imp, settings, workouts) {
  const split = settings.split.map((day, i) => imp.splitDays.includes(i)
    ? { ...DEFAULT_SETTINGS.split[i] }
    : { ...day, exercises: day.exercises ?? DEFAULT_SETTINGS.split[i].exercises });
  const adds = [], updates = [];
  for (const w of imp.workouts) {
    const same = workouts.find((x) => x.date === w.date);
    if (same) updates.push({ id: same.id, data: { ...same, focus: w.focus, exercises: w.exercises, minutes: same.minutes ?? w.minutes } });
    else adds.push(w);
  }
  return { split, adds, updates };
}

// A friend's first sign-in: nothing of RJ's, just an empty, editable setup.
export const BLANK_SETTINGS = {
  profile: { preCut: null, start: null, startDate: null, goal: null, goalLabel: "", name: "" },
  macros: { cal: 2000, p: 150, c: 200, f: 70 },
  theme: { ...DEFAULT_SETTINGS.theme },
  eosyDate: null,
  lifts: [
    { id: "bench", name: "Bench press", goalYear: null, goalEosy: null },
    { id: "squat", name: "Squat", goalYear: null, goalEosy: null },
    { id: "deadlift", name: "Deadlift", goalYear: null, goalEosy: null }
  ],
  split: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label) => ({ label, focus: "Rest", note: "", exercises: [] })),
  rules: [],
  food: [],
  supps: [],
  imports: IMPORTS.map((i) => i.key), // never apply RJ's imports to anyone else
  sharing: { showBw: true }
};

// One-time owner import: account fees charged by Funding Perpetuals (from card screenshots, Dec 2026).
export const PAY_IMPORTS = [{ key: "pay-costs-dec2026-v1", entries: [
  { kind: "cost", amount: 180, date: "2026-11-30", firm: "Funding Perpetuals", account: "", note: "Card charge 8:22 PM", hasImg: false, created: 1 },
  { kind: "cost", amount: 186, date: "2026-12-01", firm: "Funding Perpetuals", account: "", note: "Card charge 12:18 AM", hasImg: false, created: 2 },
  { kind: "cost", amount: 178, date: "2026-12-03", firm: "Funding Perpetuals", account: "", note: "Card charge 4:17 AM", hasImg: false, created: 3 },
  { kind: "cost", amount: 380, date: "2026-12-03", firm: "Funding Perpetuals", account: "", note: "Card charge 4:23 AM", hasImg: false, created: 4 }
] }];
