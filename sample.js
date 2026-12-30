/* Made-up data for the ?demo address. It is never saved. */
window.sampleState = function (today) {
  const L = window.L, at = (d, h, m = 0) => { const x = L.day(d); x.setHours(h, m); return +x; }, D = n => L.addDays(today, n);
  const wave = (i, a, b) => a + Math.round(b * Math.abs(Math.sin(i * 2.3)));
  const t = (text, cat, date, o) => ({ id: L.uid(), text, cat, date, time: null, mins: 30, imp: false, done: null, ...o });
  const st = {
    v: 1, energy: { [today]: 60 }, days: {}, active: null, calMap: {}, lastCopy: null,
    settings: { kcal: 2400, protein: 150, carbs: 260, fat: 80, water: 2000, sleep: 480, hide: false },
    tasks: [t('Send the video brief', 'travail', today, { imp: true, mins: 45 }), t('Call the plumber', 'perso', today, { time: '14:00', mins: 10 }), t('Buy candles', 'fetes', today, { mins: 15 }), t('Sort the holiday photos', 'famille', today, { mins: 120 }), t('Deep clean the kitchen', 'perso', today, { mins: 90 }), t('Renew the passport', 'perso', D(3), {}), t('Gift for Mum', 'famille', D(5), { imp: true }), t('Ideas for the next video', 'travail', null, {}), t('Book a table for eight', 'fetes', null, { mins: 10 }), t('Pay the rent', 'perso', D(-1), { done: at(D(-1), 9) })],
    habits: [], events: [], plans: [], sessions: [], accounts: []
  };
  for (let i = 0; i < 28; i++) {
    const d = D(-i), h = {};
    if (i !== 6) { const total = wave(i, 385, 110); h.sleep = { total, deep: 70 + i, rem: 95 - i, core: total - 165, awake: 18, from: at(D(-i - 1), 23, 20), to: at(D(-i - 1), 23, 20) + (total + 18) * 6e4 }; h.resting = 52 + i % 4; h.hrv = 58 - i % 7; }
    Object.assign(h, i ? { kcal: wave(i, 1950, 600), protein: wave(i, 105, 50), carbs: wave(i, 190, 90), fat: wave(i, 58, 28), water: wave(i, 1250, 900) } : { kcal: 1240, protein: 82, carbs: 128, fat: 41, water: 500 });
    st.days[d] = { health: h, water: i ? 0 : 500, food: [] };
  }
  const H = (name, days, miss) => { const log = {}; for (let i = 1; i < 60; i++) if (i % miss && L.habitDue({ days }, D(-i))) log[D(-i)] = 1; return { id: L.uid(), name, days, log }; };
  st.habits = [H('Read 20 minutes', [], 9), H('Stretch', [], 4), H('No phone in bed', [1, 2, 3, 4, 0], 13)]; st.habits[0].log[today] = 1;
  const E = (n, h, m, len, cal, title) => st.events.push({ s: at(D(n), h, m), e: at(D(n), h, m) + len * 6e4, cal, title });
  E(0, 9, 30, 60, 'Travail', 'Team call'); E(0, 18, 0, 90, 'Perso', 'Gym'); E(0, 20, 30, 120, 'Famille', 'Dinner at my parents'); E(1, 11, 0, 45, 'Perso', 'Dentist'); E(1, 21, 0, 180, 'Fêtes', 'Party at Hugo and Inès'); E(3, 10, 0, 60, 'Travail', 'Client review'); E(6, 12, 30, 90, 'Famille', 'Lunch with Grandma'); E(9, 19, 0, 120, 'Fêtes', 'Birthday dinner');
  const wd = L.day(today).getDay();
  st.plans = [{ id: 'p1', name: 'Push', days: [wd, (wd + 4) % 7], ex: [{ name: 'Bench press', sets: 4, reps: 8, kg: 62.5 }, { name: 'Shoulder press', sets: 3, reps: 10, kg: 18 }, { name: 'Dips', sets: 3, reps: 12, kg: null }] }, { id: 'p2', name: 'Pull', days: [(wd + 5) % 7], ex: [{ name: 'Pull-ups', sets: 4, reps: 6, kg: null }, { name: 'Row', sets: 4, reps: 10, kg: 50 }] }, { id: 'p3', name: 'Legs', days: [(wd + 2) % 7], ex: [{ name: 'Squat', sets: 4, reps: 6, kg: 85 }] }];
  st.sessions = [{ id: 's1', name: 'Push', s: at(D(-3), 18), e: at(D(-3), 19, 5), sets: [{ name: 'Bench press', kg: 60, reps: 8 }, { name: 'Bench press', kg: 60, reps: 7 }, { name: 'Shoulder press', kg: 18, reps: 10 }], health: { name: 'Strength', mins: 63 } }, { id: 's2', name: 'Pull', s: at(D(-2), 18), e: at(D(-2), 18, 55), sets: [{ name: 'Row', kg: 50, reps: 10 }] }, { id: 'h3', src: 'health', name: 'Outdoor run', s: at(D(-1), 8), e: at(D(-1), 8, 34), sets: [] }];
  const hist = (a, s) => [150, 120, 90, 60, 30, 8].map((n, i) => ({ d: D(-n), v: a + s * i + (i % 2 ? s * .6 : 0) }));
  st.accounts = [{ id: 'a1', name: 'BoursoBank', kind: 'cash', hist: hist(2100, 90) }, { id: 'a2', name: 'Trade Republic cash', kind: 'cash', hist: hist(900, 40) }, { id: 'a3', name: 'Trade Republic investments', kind: 'invest', hist: hist(5200, 310) }];
  st.lastImport = { at: Date.now() - 24e5, got: { kcal: 3, protein: 3, carbs: 3, fat: 3, water: 3, sleep: 3, resting: 3, hrv: 3, event: 8, workout: 1 }, bad: [], badCount: 0 };
  const M = window.M, goal = M.targets(st.settings, 30, 35), slot = m => ({ id: m.recipe.id, scale: m.scale });
  st.meals = { from: 'today', days: 7, people: 1, lunch: 30, dinner: 35, budget: 50, veg: false, start: D(-2), got: { riz: 1 }, ratings: { curry_poulet: 'like' }, extra: [],
    plan: M.pickPlan(M.RECIPES, goal.lunch, goal.dinner, 50, 1, 7, {}).map(d => ({ lunch: slot(d.lunch), dinner: slot(d.dinner) })) };
  return st;
};
