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
    { label: "Mon", focus: "Pull", note: "", exercises: [
      { name: "Wide-grip lat pulldown", sets: "2", reps: "5–9", note: "Full stretch at the top every rep" },
      { name: "T-bar row ⟷ Kelso shrug", sets: "2", reps: "5–9 each", note: "Superset · chest-supported if available" },
      { name: "Single-arm cable row", sets: "2", reps: "6–10", note: "Pull elbow toward your hip for lats" },
      { name: "Reverse pec deck", sets: "2", reps: "6–10", note: "Rear delts; don't shrug" },
      { name: "Seated dumbbell curl", sets: "2", reps: "6–10", note: "Slow negatives" },
      { name: "Cable hammer curl", sets: "1", reps: "6–10", note: "Rope attachment" }
    ] },
    { label: "Tue", focus: "Push", note: "Barbell bench in place of Smith incline", exercises: [
      { name: "Barbell bench press", sets: "2", reps: "5–9", note: "In place of Smith incline, to protect your bench" },
      { name: "Machine chest press", sets: "2", reps: "5–9", note: "Deep stretch, controlled" },
      { name: "Pec deck / machine fly", sets: "2", reps: "6–10", note: "Pause in the stretch" },
      { name: "Machine shoulder press", sets: "1", reps: "5–9", note: "One all-out set" },
      { name: "Cable lateral raise", sets: "2", reps: "6–10", note: "Cable behind you for stretch" },
      { name: "Single-arm cable triceps extension", sets: "2", reps: "6–10", note: "Overhead angle for long head" }
    ] },
    { label: "Wed", focus: "Legs", note: "", exercises: [
      { name: "Standing calf raise", sets: "2", reps: "6–10", note: "Pause 1–2 sec at the bottom" },
      { name: "Leg extension", sets: "2", reps: "6–10", note: "Pre-exhausts quads, warms the knees" },
      { name: "Hack squat (or leg press)", sets: "2", reps: "5–9", note: "Main quad lift; go deep" },
      { name: "Seated hamstring curl", sets: "2", reps: "6–10", note: "Lean forward for more stretch" },
      { name: "Stiff-leg deadlift", sets: "2", reps: "5–9", note: "Hips back, slight knee bend" },
      { name: "Hip adductor machine", sets: "1–2", reps: "6–10", note: "Big muscle, often skipped" }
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
    { date: "2026-12-02", focus: "Legs", minutes: 107, activeCal: 1304, totalCal: 1507, avgHr: 148, maxHr: 184, effort: 10, note: "All out" }
  ]
};
