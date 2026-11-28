/**
 * Pure business rules shared by every Repository implementation.
 * Keep these free of I/O so they can be unit-tested and reused server-side
 * (e.g. ported to a Supabase edge function / SQL view).
 */
import type {
  AssignedRun,
  AssignedWorkout,
  ClientFlag,
  DailyMetrics,
  ExerciseLog,
  FoodEntry,
  HabitLog,
  ISODate,
  PersonalRecord,
  PointsBreakdown,
  RunLog,
  WorkoutLog,
} from '@/data/types';
import { addDays, diffDays } from './dates';

export const HABITS_PER_DAY = 5;

export const POINTS = {
  workout: 50,
  run: 30,
  runPerKm: 2,
  habit: 10,
  allHabitsBonus: 20,
  foodLoggedDay: 15,
  streakPerDay: 5, // multiplied by current streak, capped
  streakCap: 30,
} as const;

/** Consecutive days (ending today, or yesterday if today isn't finished) with all habits done. */
export function computeStreak(logs: HabitLog[], todayISO: ISODate, perDay = HABITS_PER_DAY): number {
  const full = new Set(logs.filter((l) => l.completed.length >= perDay).map((l) => l.date));
  let day = full.has(todayISO) ? todayISO : addDays(todayISO, -1);
  let n = 0;
  while (full.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export function computePoints(input: {
  workouts: WorkoutLog[];
  runs: RunLog[];
  habitLogs: HabitLog[];
  food: FoodEntry[];
  streak: number;
}): { total: number; breakdown: PointsBreakdown } {
  const workouts = input.workouts.length * POINTS.workout;
  const runs = input.runs.reduce(
    (s, r) => s + POINTS.run + Math.round(r.distanceKm * POINTS.runPerKm),
    0,
  );
  const habits = input.habitLogs.reduce(
    (s, l) =>
      s + l.completed.length * POINTS.habit + (l.completed.length >= HABITS_PER_DAY ? POINTS.allHabitsBonus : 0),
    0,
  );
  const loggedDays = new Set(input.food.map((f) => f.date)).size;
  const logging = loggedDays * POINTS.foodLoggedDay;
  const streak = Math.min(input.streak, POINTS.streakCap) * POINTS.streakPerDay;
  const breakdown = { workouts, runs, habits, logging, streak };
  return { total: workouts + runs + habits + logging + streak, breakdown };
}

/** Epley estimated 1RM. */
export function e1rm(weightKg: number, reps: number): number {
  if (reps <= 0 || weightKg <= 0) return 0;
  if (reps === 1) return weightKg;
  return weightKg * (1 + reps / 30);
}

function bestOf(ex: ExerciseLog) {
  let bestE = 0;
  let bestW = 0;
  for (const s of ex.sets) {
    if (!s.done || s.type === 'warmup') continue;
    bestE = Math.max(bestE, e1rm(s.weightKg, s.reps));
    bestW = Math.max(bestW, s.weightKg);
  }
  return { bestE, bestW };
}

/** PRs set by `log` compared with all earlier `history`. */
export function detectPRs(
  log: WorkoutLog,
  history: WorkoutLog[],
  exerciseName: (id: string) => string,
): PersonalRecord[] {
  const prior = history.filter((h) => h.id !== log.id && h.startedAt < log.startedAt);
  const prs: PersonalRecord[] = [];
  for (const ex of log.exercises) {
    const now = bestOf(ex);
    if (now.bestE === 0) continue;
    let prevE = 0;
    let prevW = 0;
    for (const h of prior) {
      for (const hx of h.exercises) {
        if (hx.exerciseId !== ex.exerciseId) continue;
        const b = bestOf(hx);
        prevE = Math.max(prevE, b.bestE);
        prevW = Math.max(prevW, b.bestW);
      }
    }
    const name = exerciseName(ex.exerciseId);
    if (now.bestW > prevW && prevW > 0) {
      prs.push({ exerciseId: ex.exerciseId, kind: 'weight', value: now.bestW, previous: prevW, detail: `${name}: heaviest set ${now.bestW} kg (was ${prevW} kg)` });
    } else if (now.bestE > prevE + 0.01 && prevE > 0) {
      prs.push({ exerciseId: ex.exerciseId, kind: 'e1rm', value: Math.round(now.bestE), previous: Math.round(prevE), detail: `${name}: est. 1RM ${Math.round(now.bestE)} kg (was ${Math.round(prevE)} kg)` });
    } else if (prevE === 0) {
      prs.push({ exerciseId: ex.exerciseId, kind: 'e1rm', value: Math.round(now.bestE), detail: `${name}: first log — baseline ${Math.round(now.bestE)} kg e1RM` });
    }
  }
  return prs;
}

export function workoutVolume(log: WorkoutLog): number {
  return log.exercises.reduce(
    (s, ex) => s + ex.sets.filter((x) => x.done && x.type !== 'warmup').reduce((a, x) => a + x.weightKg * x.reps, 0),
    0,
  );
}

export function sumMacros(entries: FoodEntry[]) {
  return entries.reduce(
    (t, e) => ({
      kcal: t.kcal + e.kcal * e.servings,
      proteinG: t.proteinG + e.proteinG * e.servings,
      carbsG: t.carbsG + e.carbsG * e.servings,
      fatG: t.fatG + e.fatG * e.servings,
    }),
    { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
  );
}

export const FLAG_RULES = {
  missedWorkoutsDays: 7,
  missedWorkoutsMin: 2,
  noFoodDays: 2,
  lowStepsDays: 3,
  lowStepsAvg: 6000,
};

/** Coach dashboard flags. `todayISO` is excluded from "missed" (the day isn't over). */
export function computeFlags(input: {
  todayISO: ISODate;
  assignedWorkouts: AssignedWorkout[];
  assignedRuns: AssignedRun[];
  food: FoodEntry[];
  metrics: DailyMetrics[];
}): ClientFlag[] {
  const { todayISO } = input;
  const flags: ClientFlag[] = [];
  const inWindow = (d: ISODate, days: number) => d < todayISO && diffDays(todayISO, d) <= days;

  const missed =
    input.assignedWorkouts.filter((a) => inWindow(a.date, FLAG_RULES.missedWorkoutsDays) && !a.completedLogId).length +
    input.assignedRuns.filter((a) => inWindow(a.date, FLAG_RULES.missedWorkoutsDays) && !a.completedRunId).length;
  if (missed >= FLAG_RULES.missedWorkoutsMin) flags.push({ kind: 'missed_workouts', label: `${missed} missed sessions` });

  const recentFood = input.food.filter((f) => inWindow(f.date, FLAG_RULES.noFoodDays));
  if (recentFood.length === 0) flags.push({ kind: 'no_food_logs', label: `No food logs ${FLAG_RULES.noFoodDays}d` });

  const steps = input.metrics.filter((m) => inWindow(m.date, FLAG_RULES.lowStepsDays) && m.steps != null);
  if (steps.length > 0) {
    const avg = steps.reduce((s, m) => s + (m.steps ?? 0), 0) / steps.length;
    if (avg < FLAG_RULES.lowStepsAvg) flags.push({ kind: 'low_steps', label: `Low steps (${Math.round(avg / 100) / 10}k avg)` });
  }
  return flags;
}

export function compliance(assignedWorkouts: AssignedWorkout[], assignedRuns: AssignedRun[], todayISO: ISODate, days = 7): number {
  const inW = (d: ISODate) => d < todayISO && diffDays(todayISO, d) <= days;
  const w = assignedWorkouts.filter((a) => inW(a.date));
  const r = assignedRuns.filter((a) => inW(a.date));
  const total = w.length + r.length;
  if (total === 0) return 1;
  const done = w.filter((a) => a.completedLogId).length + r.filter((a) => a.completedRunId).length;
  return done / total;
}

/** 1-based day number within a challenge, clamped to [1, lengthDays]. */
export function challengeDay(ch: { startDate: ISODate; lengthDays: number }, todayISO: ISODate): number {
  return Math.min(ch.lengthDays, Math.max(1, diffDays(todayISO, ch.startDate) + 1));
}
