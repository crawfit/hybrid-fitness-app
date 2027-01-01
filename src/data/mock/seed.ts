/**
 * Deterministic demo data generated relative to "today" so the app always
 * looks lived-in: ~5 weeks of history and 2 weeks of upcoming assignments.
 */
import { addDays, today as todayFn, weekday } from '@/lib/dates';
import { getCommonFood } from '../food/common';
import type {
  AppNotification,
  AssignedRun,
  AssignedWorkout,
  Challenge,
  CheckIn,
  DailyMetrics,
  Exercise,
  FoodEntry,
  FoodItem,
  HabitLog,
  MacroTargets,
  Meal,
  RunLog,
  GameProfile,
  PillarLog,
  RunPlan,
  RoutineFolder,
  SavedMeal,
  SetLog,
  Settings,
  WorkoutLog,
  WorkoutTemplate,
} from '../types';
import { applyRunPlan } from './runPlan';
import { seedGame } from './game';
import {
  BASE_WEIGHTS,
  CHECKIN_QUESTIONS,
  COACH_ID,
  DEFAULT_CLIENT_ID,
  EXERCISES,
  FOODS,
  HABITS,
  PROGRAMS,
  RUN_PATTERN,
  TEMPLATES,
  USERS,
} from './catalog';

export interface MockDb {
  version: number;
  seededOn: string;
  session: { userId: string; role: 'client' | 'coach' } | null;
  challenges: Challenge[];
  habitLogs: HabitLog[];
  assignedWorkouts: AssignedWorkout[];
  workoutLogs: WorkoutLog[];
  assignedRuns: AssignedRun[];
  runLogs: RunLog[];
  runPlans: RunPlan[];
  macroTargets: MacroTargets[];
  foodEntries: FoodEntry[];
  favoriteFoods: { clientId: string; food: FoodItem; addedAt: string }[];
  customFoods: FoodItem[];
  savedMeals: SavedMeal[];
  metrics: DailyMetrics[];
  checkIns: CheckIn[];
  notifications: AppNotification[];
  customExercises: Exercise[];
  gameProfiles: GameProfile[];
  pillarLogs: PillarLog[];
  routines: WorkoutTemplate[];
  routineFolders: RoutineFolder[];
  settings: Settings[];
}

export const DB_VERSION = 5;

/** Mulberry32 — tiny seeded PRNG so demo data is stable per day. */
export function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How reliably each client follows the plan (0..1). */
const DILIGENCE: Record<string, number> = {
  [DEFAULT_CLIENT_ID]: 0.9,
  'client-maya': 0.95,
  'client-tom': 0.85,
  'client-priya': 0.55,
  'client-sam': 0.8,
  'client-leo': 0.35,
};

const STRENGTH_SCALE: Record<string, number> = {
  [DEFAULT_CLIENT_ID]: 1,
  'client-maya': 0.55,
  'client-tom': 1.15,
  'client-priya': 0.6,
  'client-sam': 0.75,
  'client-leo': 0.9,
};

const CHALLENGE_START: Record<string, number> = {
  [DEFAULT_CLIENT_ID]: 37,
  'client-maya': 52,
  'client-tom': 20,
  'client-priya': 12,
  'client-sam': 64,
  'client-leo': 8,
};

const round25 = (n: number) => Math.round(n / 2.5) * 2.5;

export function buildSeed(todayISO: string = todayFn()): MockDb {
  const rand = prng(Number(todayISO.replace(/-/g, '')));
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
  const db: MockDb = {
    version: DB_VERSION,
    seededOn: todayISO,
    session: null,
    challenges: [],
    habitLogs: [],
    assignedWorkouts: [],
    workoutLogs: [],
    assignedRuns: [],
    runLogs: [],
    runPlans: [],
    macroTargets: [],
    foodEntries: [],
    favoriteFoods: [],
    customFoods: [],
    savedMeals: [],
    metrics: [],
    checkIns: [],
    notifications: [],
    settings: [],
    customExercises: [],
    gameProfiles: [],
    pillarLogs: [],
    routineFolders: [{ id: 'fld-jordan-hyrox', ownerId: DEFAULT_CLIENT_ID, name: 'Hyrox Prep', createdAt: new Date().toISOString() }],
    routines: [
      {
        id: 'rt-jordan-engine',
        ownerId: DEFAULT_CLIENT_ID,
        folderId: 'fld-jordan-hyrox',
        name: 'Hyrox Engine',
        focus: 'Stations + carries',
        estMinutes: 45,
        updatedAt: new Date().toISOString(),
        exercises: [
          { exerciseId: 'ex-wallball', sets: 3, reps: '20', restSec: 0, supersetGroup: 'A', setPlan: [{ type: 'normal', weightKg: 6, reps: '20' }, { type: 'normal', weightKg: 6, reps: '20' }, { type: 'normal', weightKg: 6, reps: '20' }] },
          { exerciseId: 'ex-kbswing', sets: 3, reps: '15', restSec: 90, supersetGroup: 'A', setPlan: [{ type: 'normal', weightKg: 24, reps: '15' }, { type: 'normal', weightKg: 24, reps: '15' }, { type: 'normal', weightKg: 24, reps: '15' }] },
          { exerciseId: 'ex-farmer', sets: 3, reps: '60', restSec: 60, notes: 'Tall posture, quick steps.', setPlan: [{ type: 'normal', durationSec: 60 }, { type: 'normal', durationSec: 60 }, { type: 'normal', durationSec: 60 }] },
        ],
      },
      {
        id: 'rt-jordan-arms',
        ownerId: DEFAULT_CLIENT_ID,
        folderId: null,
        name: 'Arms & Abs Finisher',
        focus: 'Accessories',
        estMinutes: 25,
        updatedAt: new Date().toISOString(),
        exercises: [
          { exerciseId: 'ex-curl', sets: 3, reps: '10-12', restSec: 60, setPlan: [{ type: 'normal', reps: '10-12' }, { type: 'normal', reps: '10-12' }, { type: 'normal', reps: '10-12' }, { type: 'drop', reps: '12' }] },
          { exerciseId: 'ex-pushdown', sets: 3, reps: '10-12', restSec: 60 },
          { exerciseId: 'ex-hanging', sets: 3, reps: '12', restSec: 45 },
        ],
      },
    ],
  };

  const HISTORY = 35;
  const FUTURE = 14;
  const clients = USERS.filter((u) => u.role === 'client');

  clients.forEach((c, ci) => {
    const dil = DILIGENCE[c.id] ?? 0.7;
    const scale = STRENGTH_SCALE[c.id] ?? 1;
    const program = ci % 3 === 1 ? PROGRAMS[1] : PROGRAMS[0];
    const startOffset = CHALLENGE_START[c.id] ?? 30;

    db.challenges.push({ clientId: c.id, name: 'ALL-IN', startDate: addDays(todayISO, -(startOffset - 1)), lengthDays: 75 });

    const weightBase = c.startWeightKg ?? 75;
    const kcal = Math.round((weightBase * 31) / 50) * 50;
    const proteinG = Math.round(weightBase * 2);
    const fatG = Math.round(weightBase * 0.9);
    const carbsG = Math.round((kcal - proteinG * 4 - fatG * 9) / 4);
    db.macroTargets.push({ clientId: c.id, kcal, proteinG, carbsG, fatG, updatedAt: new Date().toISOString() });

    db.settings.push({
      userId: c.id,
      workoutReminders: true,
      habitReminders: true,
      checkInReminders: true,
      coachMessages: true,
      leaderboardUpdates: true,
      leaderboardOptOut: c.id === 'client-leo',
      units: 'metric',
    });

    let sessionIndex = 0;
    for (let i = -HISTORY; i <= FUTURE; i++) {
      const date = addDays(todayISO, i);
      const dow = weekday(date);
      const isPast = i < 0;
      const isToday = i === 0;
      const followsPlan = rand() < dil;

      // --- strength
      const tplId = program.schedule[dow];
      if (tplId) {
        const a: AssignedWorkout = { id: `aw-${c.id}-${date}`, clientId: c.id, date, templateId: tplId, programId: program.id };
        if (isPast && followsPlan) {
          const tpl = TEMPLATES.find((t) => t.id === tplId)!;
          const progress = 1 + sessionIndex * 0.006;
          const startedAt = `${date}T${String(6 + Math.floor(rand() * 12)).padStart(2, '0')}:15:00.000Z`;
          const log: WorkoutLog = {
            id: `wl-${c.id}-${date}`,
            clientId: c.id,
            assignedId: a.id,
            templateId: tplId,
            name: tpl.name,
            date,
            startedAt,
            durationSec: tpl.estMinutes * 60 + Math.floor(rand() * 600 - 300),
            exercises: tpl.exercises.map((te) => {
              const kind = EXERCISES.find((e) => e.id === te.exerciseId)?.kind ?? 'weight_reps';
              const w = kind === 'weight_reps' ? round25((BASE_WEIGHTS[te.exerciseId] ?? 20) * scale * progress) : 0;
              const reps = parseInt(te.reps, 10) || 10;
              const sets: SetLog[] = [];
              // main barbell lifts get two warm-up sets
              if (['ex-squat', 'ex-bench', 'ex-deadlift'].includes(te.exerciseId)) {
                sets.push({ id: 's-w1', type: 'warmup', weightKg: round25(w * 0.4), reps: 8, done: true });
                sets.push({ id: 's-w2', type: 'warmup', weightKg: round25(w * 0.7), reps: 4, done: true });
              }
              for (let si = 0; si < te.sets; si++) {
                if (kind === 'duration') {
                  sets.push({ id: `s-${si}`, type: 'normal', weightKg: 0, reps: 0, durationSec: reps + Math.floor(rand() * 4) * 5 + sessionIndex, done: true });
                  continue;
                }
                sets.push({
                  id: `s-${si}`,
                  type: 'normal',
                  weightKg: w,
                  reps: Math.max(1, reps + (rand() < 0.2 ? 1 : 0) - (si === te.sets - 1 && rand() < 0.3 ? 1 : 0)),
                  rpe: te.targetRpe ? Math.min(10, te.targetRpe + (si === te.sets - 1 ? 1 : 0)) : undefined,
                  done: true,
                });
              }
              if (te.dropSet) sets.push({ id: 's-drop', type: 'drop', weightKg: round25(w * 0.7), reps: reps + 4, rpe: 10, done: true });
              return { exerciseId: te.exerciseId, supersetGroup: te.supersetGroup, sets };
            }),
          };
          db.workoutLogs.push(log);
          a.completedLogId = log.id;
          sessionIndex++;
        }
        db.assignedWorkouts.push(a);
      }

      // --- running
      const rp = RUN_PATTERN[dow];
      if (rp) {
        const [type, baseKm, pace] = rp;
        const km = type === 'long' ? baseKm + Math.floor((i + HISTORY) / 7) % 3 : baseKm;
        const ar: AssignedRun = {
          id: `ar-${c.id}-${date}`,
          clientId: c.id,
          date,
          type,
          targetKm: km,
          targetPaceSec: pace,
          notes: type === 'threshold' ? '2 km WU, 3 x 1.6 km @ threshold w/ 90s jog, CD' : type === 'long' ? 'Conversational. Fuel every 40 min.' : 'Zone 2. Nasal breathing if you can.',
        };
        if (isPast && rand() < dil) {
          const dist = Math.round((km + (rand() - 0.4)) * 100) / 100;
          const p = pace + Math.floor(rand() * 20 - 8);
          const run: RunLog = {
            id: `rl-${c.id}-${date}`,
            clientId: c.id,
            assignedId: ar.id,
            date,
            type,
            distanceKm: dist,
            durationSec: Math.round(dist * p),
            avgHr: type === 'threshold' ? 165 + Math.floor(rand() * 8) : 138 + Math.floor(rand() * 12),
          };
          db.runLogs.push(run);
          ar.completedRunId = run.id;
        }
        db.assignedRuns.push(ar);
      }

      if (!isPast && !isToday) continue;

      // --- habits
      const habitCount = isToday
        ? (c.id === DEFAULT_CLIENT_ID ? 2 : Math.floor(rand() * 4))
        : followsPlan
          ? 5
          : Math.floor(rand() * 5);
      db.habitLogs.push({ clientId: c.id, date, completed: HABITS.slice(0, habitCount).map((h) => h.id) });

      // --- steps & weight
      const stepBase = c.id === 'client-leo' || c.id === 'client-priya' ? 4800 : 9500;
      const trend = (i + HISTORY) * -0.035; // slow cut
      db.metrics.push({
        clientId: c.id,
        date,
        steps: isToday ? Math.round(stepBase * 0.45) : Math.round(stepBase + (rand() - 0.5) * 4000),
        weightKg: Math.round((weightBase + trend + (rand() - 0.5) * 0.8) * 10) / 10,
      });

      // --- food (lapsed clients stop logging recently)
      const lapsed = (c.id === 'client-leo' && i > -4) || (c.id === 'client-priya' && i > -3);
      if (!lapsed && (isToday || rand() < dil + 0.05)) {
        const meals: Meal[] = isToday ? ['breakfast', 'lunch'] : ['breakfast', 'lunch', 'dinner', 'snacks'];
        meals.forEach((meal) => {
          const pool =
            meal === 'breakfast' ? ['f-oats', 'f-whey', 'f-banana', 'f-eggs', 'f-toast', 'f-greek', 'f-berries'] :
            meal === 'snacks' ? ['f-bar', 'f-apple', 'f-greek', 'f-pb', 'f-cottage'] :
            ['f-chicken', 'f-rice', 'f-salmon', 'f-potato', 'f-beef', 'f-pasta', 'f-broccoli', 'f-avocado', 'f-wrap', 'f-tuna'];
          const n = meal === 'snacks' ? 1 : 3;
          const chosen = new Set<string>();
          for (let k = 0; k < n; k++) {
            let foodId = pick(pool);
            while (chosen.has(foodId)) foodId = pick(pool); // no duplicates within a meal
            chosen.add(foodId);
            const f = FOODS.find((x) => x.id === foodId)!;
            db.foodEntries.push({
              id: `fe-${c.id}-${date}-${meal}-${k}`,
              clientId: c.id,
              date,
              meal,
              name: f.name,
              servings: 1,
              kcal: f.kcal,
              proteinG: f.proteinG,
              carbsG: f.carbsG,
              fatG: f.fatG,
              foodId: f.id,
              portion: f.servingLabel,
            });
          }
        });
      }

      // --- weekly check-in on Sundays
      if (isPast && dow === 0 && rand() < dil + 0.1) {
        db.checkIns.push({
          id: `ci-${c.id}-${date}`,
          clientId: c.id,
          date,
          weightKg: Math.round((weightBase + trend) * 10) / 10,
          photoCount: 3,
          answers: CHECKIN_QUESTIONS.map((q, qi) => ({ question: q, answer: ['8', 'Felt strong, slight calf tightness', '90%', '7.5 h', 'Hit all sessions', 'Keep the volume'][qi] })),
          coachReply: rand() < 0.7 ? 'Great week. Keep easy runs EASY — let threshold day do the work.' : undefined,
        });
      }
    }

    db.notifications.push(
      { id: `n-${c.id}-1`, userId: c.id, title: 'New program week unlocked', body: `${program.name} — week ${Math.min(program.weeks, Math.ceil(startOffset / 7))} is live.`, createdAt: new Date(Date.now() - 3600_000 * 2).toISOString(), read: false, kind: 'workout' },
      { id: `n-${c.id}-2`, userId: c.id, title: 'Message from AJ', body: 'Big week ahead. Protein first, then everything else. Lock in.', createdAt: new Date(Date.now() - 3600_000 * 20).toISOString(), read: false, kind: 'coach' },
      { id: `n-${c.id}-3`, userId: c.id, title: 'Check-in due Sunday', body: 'Weight, photos and 6 quick questions.', createdAt: new Date(Date.now() - 3600_000 * 46).toISOString(), read: true, kind: 'checkin' },
      { id: `n-${c.id}-4`, userId: c.id, title: 'You climbed the leaderboard', body: 'You moved up 2 places this week.', createdAt: new Date(Date.now() - 3600_000 * 70).toISOString(), read: true, kind: 'rank' },
    );
  });

  // --- Jordan's weekend sessions: varied strength + Hyrox work so the history feed isn't all program days
  type ExtraEx = [exerciseId: string, sets: number, weightKg: number, repsOrSec: number, warmups?: number];
  const EXTRA: { name: string; templateId?: string; minutes: number; notes?: string; ex: ExtraEx[] }[] = [
    { name: 'Hyrox Engine', templateId: 'rt-jordan-engine', minutes: 42, notes: 'Wall balls unbroken every round. Grip went on the last carry.', ex: [['ex-wallball', 3, 6, 20], ['ex-kbswing', 3, 24, 15], ['ex-farmer', 3, 0, 60], ['ex-sledpush', 4, 0, 30]] },
    { name: 'Pull Day — Back & Biceps', minutes: 55, ex: [['ex-pullup', 4, 12.5, 6, 1], ['ex-latpull', 3, 62.5, 10], ['ex-dbrow', 3, 32, 10], ['ex-facepull', 3, 22.5, 15], ['ex-curl', 3, 14, 12]] },
    { name: 'Glutes & Hamstrings', minutes: 50, notes: 'Hip thrust felt smooth, pause at the top.', ex: [['ex-hipthrust', 4, 100, 10, 1], ['ex-rdl', 3, 90, 10], ['ex-legcurl', 3, 42.5, 12], ['ex-kbswing', 3, 28, 15]] },
    { name: 'Arms & Abs Finisher', templateId: 'rt-jordan-arms', minutes: 26, ex: [['ex-curl', 3, 16, 12], ['ex-pushdown', 3, 30, 12], ['ex-hanging', 3, 0, 12]] },
    { name: 'Hyrox Simulation', minutes: 64, notes: 'Race-pace stations. Sled was the limiter, wall balls felt strong.', ex: [['ex-sledpush', 4, 0, 40], ['ex-wallball', 4, 6, 25], ['ex-farmer', 4, 0, 75], ['ex-kbswing', 3, 32, 15], ['ex-lunge', 3, 22, 20]] },
  ];
  const weekendDays: string[] = [];
  for (let i = -27; i <= -1; i++) {
    const d = addDays(todayISO, i);
    if (weekday(d) === 0 || weekday(d) === 6) weekendDays.push(d);
  }
  const step = Math.max(1, Math.floor(weekendDays.length / EXTRA.length));
  EXTRA.forEach((w, k) => {
    const date = weekendDays[Math.min(weekendDays.length - 1, k * step + 1)];
    if (!date) return;
    db.workoutLogs.push({
      id: `wl-${DEFAULT_CLIENT_ID}-x${k}`,
      clientId: DEFAULT_CLIENT_ID,
      templateId: w.templateId,
      name: w.name,
      date,
      startedAt: `${date}T${String(8 + k).padStart(2, '0')}:30:00.000Z`,
      durationSec: w.minutes * 60 + 17 * k,
      notes: w.notes,
      exercises: w.ex.map(([exerciseId, n, weightKg, v, warm = 0]) => {
        const kind = EXERCISES.find((e) => e.id === exerciseId)?.kind ?? 'weight_reps';
        const sets: SetLog[] = [];
        for (let wi = 0; wi < warm; wi++) sets.push({ id: `x-w${wi}`, type: 'warmup', weightKg: round25(weightKg * 0.5), reps: 8, done: true });
        for (let si = 0; si < n; si++) {
          sets.push(
            kind === 'duration'
              ? { id: `x-${si}`, type: 'normal', weightKg, reps: 0, durationSec: v, done: true }
              : { id: `x-${si}`, type: 'normal', weightKg, reps: Math.max(1, v - (si === n - 1 && si > 1 ? 1 : 0)), done: true },
          );
        }
        return { exerciseId, sets };
      }),
    });
  });

  // --- Jordan's food library: favourites, one custom food, one saved meal
  const common = (id: string) => getCommonFood(id)!;
  const favIds = ['usda-chicken-breast-skinless-cooked-roasted', 'usda-oats-rolled-dry', 'usda-greek-yogurt-nonfat-plain', 'usda-banana', 'usda-whey-protein-powder', 'usda-white-rice-cooked'];
  favIds.forEach((id, i) => db.favoriteFoods.push({ clientId: DEFAULT_CLIENT_ID, food: common(id), addedAt: new Date(Date.now() - i * 3600_000).toISOString() }));
  const overnightOats: FoodItem = {
    id: 'custom-jordan-overnight-oats',
    ownerId: DEFAULT_CLIENT_ID,
    name: 'Overnight protein oats',
    source: 'custom',
    // per 100 g of a 350 g jar: 520 kcal, 42P, 62C, 11F
    per100: { kcal: 148.6, proteinG: 12, carbsG: 17.7, fatG: 3.1, fiberG: 2.3 },
    portions: [{ label: '1 jar', grams: 350 }],
  };
  db.customFoods.push(overnightOats);
  db.savedMeals.push({
    id: 'meal-jordan-shake',
    ownerId: DEFAULT_CLIENT_ID,
    name: 'Post-workout shake',
    createdAt: new Date().toISOString(),
    items: [
      { food: common('usda-whey-protein-powder'), portion: { label: '1 scoop', grams: 30 }, qty: 1 },
      { food: common('usda-banana'), portion: { label: '1 medium', grams: 118 }, qty: 1 },
      { food: common('usda-milk-2'), portion: { label: '1 cup', grams: 244 }, qty: 1 },
    ],
  });

  db.settings.push({
    userId: COACH_ID,
    workoutReminders: false,
    habitReminders: false,
    checkInReminders: true,
    coachMessages: true,
    leaderboardUpdates: true,
    leaderboardOptOut: true,
    units: 'metric',
  });
  db.notifications.push(
    { id: 'n-coach-1', userId: COACH_ID, title: 'Leo Martins needs attention', body: 'No food logs in 3 days and 3 missed sessions.', createdAt: new Date(Date.now() - 3600_000).toISOString(), read: false, kind: 'coach' },
    { id: 'n-coach-2', userId: COACH_ID, title: 'New check-in: Maya Chen', body: 'Weight 63.1 kg, 3 photos.', createdAt: new Date(Date.now() - 3600_000 * 30).toISOString(), read: false, kind: 'checkin' },
  );

  // Jordan follows a Runna-style plan instead of the generic run pattern
  applyRunPlan(db, DEFAULT_CLIENT_ID, todayISO, prng(Number(todayISO.replace(/-/g, '')) + 7));

  // levels, pillar checklists and Mind history (after all activity exists)
  seedGame(db, todayISO, prng(Number(todayISO.replace(/-/g, '')) + 11));

  return db;
}
