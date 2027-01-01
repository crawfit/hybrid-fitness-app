import type {
  AssignedRun,
  AssignedWorkout,
  FoodEntry,
  GameProfile,
  GameState,
  GameSummary,
  LevelInfo,
  PillarDayItem,
  PillarItemState,
  HabitLog,
  ISODate,
  MacroTargets,
  Pillar,
  PillarHabit,
  PillarLog,
  PillarStat,
  RunLog,
  WorkoutLog,
  XpEvent,
} from '@/data/types';
import { addDays, rangeDays } from './dates';
import { reviewRun, sessionItems } from './runs';

/**
 * Aura-style gamification, as pure functions (like lib/scoring.ts) so the mock and a future SQL
 * view agree. XP is never stored by screens: it is derived from what the client actually did
 * (runs, workouts, food, steps, checks) plus a per-pillar starting balance (GameProfile.baseXp).
 * Tune every number here.
 */

export const PILLARS: Pillar[] = ['run', 'lift', 'fuel', 'mind'];

export const PILLAR_META: Record<Pillar, { label: string; hint: string }> = {
  run: { label: 'Run', hint: 'Planned runs and steps' },
  lift: { label: 'Lift', hint: 'Strength sessions' },
  fuel: { label: 'Fuel', hint: 'Protein, meals and water' },
  mind: { label: 'Mind', hint: 'Faith, reflection and rest' },
};

export const XP = {
  plannedRun: 100,
  /** run's workout score ≥ TARGET_SCORE */
  targetPaces: 50,
  TARGET_SCORE: 80,
  extraRun: 60,
  workout: 100,
  /** ticking off a day with nothing planned */
  restDay: 15,
  perPR: 25,
  maxPRBonus: 100,
  steps: 30,
  protein: 40,
  meals: 30,
  /** calories within ±CAL_TOLERANCE of target on a day with all meals logged */
  calories: 30,
  CAL_TOLERANCE: 0.1,
  water: 15,
  mind: 25,
  sleep: 20,
  custom: 20,
  /** a day also keeps the streak alive with this much XP */
  streakMinXp: 200,
  STEP_GOAL: 10000,
  PROTEIN_SHARE: 0.95,
};

/** Default checklist (user-editable; custom items go in GameProfile.habits). */
export const DEFAULT_PILLAR_HABITS: PillarHabit[] = [
  { id: 'p-run', pillar: 'run', label: "Today's planned run", xp: XP.plannedRun, auto: 'planned_run' },
  { id: 'p-steps', pillar: 'run', label: '10,000 steps', xp: XP.steps, auto: 'steps', challengeHabitId: 'h-steps' },
  { id: 'p-lift', pillar: 'lift', label: "Today's workout", xp: XP.workout, auto: 'workout' },
  { id: 'p-protein', pillar: 'fuel', label: 'Hit protein', xp: XP.protein, auto: 'protein', challengeHabitId: 'h-protein' },
  { id: 'p-meals', pillar: 'fuel', label: 'Log all meals', xp: XP.meals, auto: 'meals' },
  { id: 'p-water', pillar: 'fuel', label: 'Drink 3 L water', xp: XP.water, challengeHabitId: 'h-water' },
  { id: 'p-bible', pillar: 'mind', label: 'Bible reading and prayer', xp: XP.mind },
  { id: 'p-journal', pillar: 'mind', label: 'Journal', xp: XP.mind },
  { id: 'p-nophone', pillar: 'mind', label: 'No phone for the first hour', xp: XP.mind },
  { id: 'p-sleep', pillar: 'mind', label: '7+ hours sleep', xp: XP.sleep, challengeHabitId: 'h-sleep' },
];

// ---------------------------------------------------------------- levels

/** XP needed to go from level n to n + 1 (Lvl 31 → 32 needs 5,100). */
export const xpToNext = (n: number) => 100 * (n + 20);
/** pillars level up faster than the overall level */
export const pillarXpToNext = (n: number) => 50 * (n + 10);

export function levelFor(total: number, curve: (n: number) => number = xpToNext): LevelInfo {
  let level = 1;
  let left = Math.max(0, Math.round(total));
  while (left >= curve(level)) {
    left -= curve(level);
    level++;
  }
  return { level, into: left, need: curve(level), total: Math.round(total) };
}

/** Total XP at the start of `level` (inverse of levelFor). */
export function xpAtLevel(level: number, curve: (n: number) => number = xpToNext) {
  let t = 0;
  for (let n = 1; n < level; n++) t += curve(n);
  return t;
}

/** Profile titles, unlocked by overall level. */
export const TITLES: { id: string; label: string; level: number }[] = [
  { id: 'rookie', label: 'Rookie', level: 1 },
  { id: 'grinder', label: 'Grinder', level: 5 },
  { id: 'dual-threat', label: 'Dual Threat', level: 10 },
  { id: 'engine', label: 'Engine', level: 20 },
  { id: 'hybrid-athlete', label: 'Hybrid Athlete', level: 30 },
  { id: 'iron-lungs', label: 'Iron Lungs', level: 40 },
  { id: 'all-in', label: 'All-In Legend', level: 50 },
];

export function titleFor(level: number, chosenId?: string) {
  const unlocked = TITLES.filter((t) => t.level <= level);
  return unlocked.find((t) => t.id === chosenId) ?? unlocked[unlocked.length - 1];
}

// ---------------------------------------------------------------- deriving XP

export interface XpInput {
  clientId: string;
  profile: GameProfile;
  assignedRuns: AssignedRun[];
  runLogs: RunLog[];
  assignedWorkouts: AssignedWorkout[];
  workoutLogs: WorkoutLog[];
  /** PRs per workout log id (lib/prs prsInLog) */
  prCount: Record<string, number>;
  food: FoodEntry[];
  targets: MacroTargets | null;
  steps: Record<ISODate, number>;
  habitLogs: HabitLog[];
  pillarLogs: PillarLog[];
}

/** The challenge's "train or run" habit: logging ticks it, and a rest day can be ticked by hand. */
export const TRAIN_HABIT = 'h-train';

/** Is this item on the checklist on `date`? */
export const isActive = (h: PillarHabit, date: ISODate) => (!h.addedOn || date >= h.addedOn) && (!h.removedOn || date < h.removedOn);

/** What a day looks like from the data: per checklist item, done / open / not today, plus XP events. */
export function dayItems(input: XpInput, date: ISODate): { items: PillarDayItem[]; events: XpEvent[] } {
  const ticks = new Set([...(input.habitLogs.find((l) => l.date === date)?.completed ?? []), ...(input.pillarLogs.find((l) => l.date === date)?.done ?? [])]);
  const events: XpEvent[] = [];
  const ev = (pillar: Pillar, xp: number, label: string, extra: Partial<XpEvent> = {}) =>
    events.push({ id: `xp-${date}-${extra.habitId ?? extra.refId ?? label}-${events.length}`, clientId: input.clientId, date, pillar, xp, label, ...extra });

  // a habit taken off the list keeps the XP of every day it was ticked
  const habits = input.profile.habits.filter((h) => isActive(h, date) || (!h.auto && ticks.has(h.challengeHabitId ?? h.id)));
  const plannedRuns = input.assignedRuns.filter((a) => a.date === date);
  const runsToday = input.runLogs.filter((l) => l.date === date);
  const assignedW = input.assignedWorkouts.filter((a) => a.date === date);
  const liftsToday = input.workoutLogs.filter((l) => l.date === date);
  const food = input.food.filter((f) => f.date === date);
  const protein = food.reduce((n, f) => n + f.proteinG * f.servings, 0);
  const kcal = food.reduce((n, f) => n + f.kcal * f.servings, 0);
  const steps = input.steps[date] ?? 0;
  // sessions completed by a log on another day get their XP on the planned day, not twice
  const linkedRuns = new Set(input.assignedRuns.map((a) => a.completedRunId).filter(Boolean));
  const linkedLifts = new Set(input.assignedWorkouts.map((a) => a.completedLogId).filter(Boolean));
  const freeLifts = liftsToday.filter((l) => !linkedLifts.has(l.id));
  const restDay = !plannedRuns.length && !assignedW.length && !runsToday.length && !liftsToday.length;
  let liftUsed: string | undefined;
  const mealsLogged = (['breakfast', 'lunch', 'dinner'] as const).every((m) => food.some((f) => f.meal === m));

  const items: PillarDayItem[] = habits.map((h) => {
    const manual = ticks.has(h.challengeHabitId ?? h.id) || ticks.has(h.id);
    let state: PillarItemState = manual ? 'done' : 'open';
    let label = h.label;
    let xp = h.xp;
    let detail: string | undefined;
    let ref: PillarDayItem['ref'];
    switch (h.auto) {
      case 'planned_run': {
        const a = plannedRuns[0];
        if (!a) state = 'na';
        else {
          const log = input.runLogs.find((l) => l.id === a.completedRunId);
          state = log ? 'done' : 'open';
          ref = { kind: 'run', id: a.id, logId: log?.id };
          detail = a.title;
          if (log) {
            const score = reviewRun(log, sessionItems(a)).score;
            if (score != null && score >= XP.TARGET_SCORE) ev('run', XP.targetPaces, 'Target paces hit', { habitId: h.id, refId: log.id, bonus: true });
          }
        }
        break;
      }
      case 'workout': {
        const a = assignedW[0];
        const log = input.workoutLogs.find((l) => l.id === a?.completedLogId) ?? freeLifts[0];
        liftUsed = log?.id;
        if (restDay) {
          label = 'Rest day, as planned';
          xp = XP.restDay;
          state = ticks.has(TRAIN_HABIT) ? 'done' : 'open';
        } else if (!a && !log) state = 'na';
        else {
          state = log ? 'done' : 'open';
          if (a || log) ref = { kind: 'workout', id: a?.id ?? '', logId: log?.id };
          if (log) {
            const prs = Math.min(XP.maxPRBonus, (input.prCount[log.id] ?? 0) * XP.perPR);
            if (prs) ev('lift', prs, `${input.prCount[log.id]} PR${input.prCount[log.id] === 1 ? '' : 's'}`, { habitId: h.id, refId: log.id, bonus: true });
          }
        }
        break;
      }
      case 'steps':
        if (steps >= XP.STEP_GOAL) state = 'done';
        detail = `${steps.toLocaleString('en-US')} / ${XP.STEP_GOAL.toLocaleString('en-US')}`;
        break;
      case 'protein':
        // the food log decides; a hand tick only counts on a day with no food logged
        if (input.targets && food.length) state = protein >= input.targets.proteinG * XP.PROTEIN_SHARE ? 'done' : 'open';
        if (input.targets) detail = `${Math.round(protein)} / ${input.targets.proteinG} g`;
        break;
      case 'meals':
        state = mealsLogged ? 'done' : 'open';
        if (mealsLogged && input.targets && Math.abs(kcal - input.targets.kcal) <= input.targets.kcal * XP.CAL_TOLERANCE)
          ev('fuel', XP.calories, 'Calories on target', { habitId: h.id, bonus: true });
        break;
    }
    if (state === 'done') ev(h.pillar, xp, label, { habitId: h.id, refId: ref?.logId });
    return { habit: h, label, state, xp: 0, ref, detail };
  });

  // runs and lifts beyond the plan still earn XP
  for (const a of plannedRuns.slice(1)) if (a.completedRunId) ev('run', XP.plannedRun, a.title ?? 'Planned run', { refId: a.completedRunId });
  for (const l of runsToday) if (!linkedRuns.has(l.id)) ev('run', XP.extraRun, `Extra run · ${l.distanceKm} km`, { refId: l.id });
  for (const a of assignedW.slice(1)) if (a.completedLogId) ev('lift', XP.workout, 'Workout', { refId: a.completedLogId });
  for (const l of freeLifts) if (l.id !== liftUsed) ev('lift', XP.workout, l.name, { refId: l.id });

  for (const it of items) it.xp = events.filter((e) => e.habitId === it.habit.id).reduce((n, e) => n + e.xp, 0);
  return { items: items.filter((i) => isActive(i.habit, date)), events };
}

/** XP events for every day in [from, to]. */
export function deriveXpEvents(input: XpInput, from: ISODate, to: ISODate): XpEvent[] {
  return rangeDays(from, to).flatMap((d) => dayItems(input, d).events);
}

/** Earliest date with any of the client's data (where XP history starts). */
export function firstDataDate(input: XpInput, fallback: ISODate): ISODate {
  const dates = [
    ...input.runLogs.map((x) => x.date),
    ...input.workoutLogs.map((x) => x.date),
    ...input.food.map((x) => x.date),
    ...input.habitLogs.map((x) => x.date),
    ...input.pillarLogs.map((x) => x.date),
    ...Object.keys(input.steps),
  ].sort();
  return dates[0] && dates[0] < fallback ? dates[0] : fallback;
}

// ---------------------------------------------------------------- summaries

export const SCORE_DAYS = 14;

/**
 * Levels, pillar scores and streak from the derived events. `days` holds the day checklists
 * (dayItems) for at least the last SCORE_DAYS days, ending today.
 */
export function summarize(profile: GameProfile, events: XpEvent[], days: { date: ISODate; items: PillarDayItem[] }[], todayISO: ISODate): GameSummary {
  const byPillar = (p: Pillar) => profile.baseXp[p] + events.filter((e) => e.pillar === p).reduce((n, e) => n + e.xp, 0);
  const totalXp = PILLARS.reduce((n, p) => n + byPillar(p), 0);
  const total = levelFor(totalXp);
  const recent = days.filter((d) => d.date > addDays(todayISO, -SCORE_DAYS) && d.date <= todayISO);
  const pillars = PILLARS.map((p) => {
    const its = recent.flatMap((d) => d.items.filter((i) => i.habit.pillar === p && i.state !== 'na'));
    const done = its.filter((i) => i.state === 'done').length;
    const xp = byPillar(p);
    return { pillar: p, xp, level: levelFor(xp, pillarXpToNext), score: its.length ? Math.round((done / its.length) * 100) : 0 };
  });
  const xpOn = (d: ISODate) => events.filter((e) => e.date === d).reduce((n, e) => n + e.xp, 0);
  const hit = (d: ISODate) => {
    const day = days.find((x) => x.date === d);
    if (!day) return xpOn(d) >= XP.streakMinXp;
    const every = PILLARS.every((p) => {
      const its = day.items.filter((i) => i.habit.pillar === p && i.state !== 'na');
      return !its.length || its.some((i) => i.state === 'done');
    });
    return every || xpOn(d) >= XP.streakMinXp;
  };
  let streak = 0;
  // today only breaks the streak once it's over: count from yesterday if today isn't hit yet
  for (let d = hit(todayISO) ? todayISO : addDays(todayISO, -1); hit(d) && streak < 400; d = addDays(d, -1)) streak++;
  return {
    total,
    title: titleFor(total.level, profile.titleId),
    pillars,
    streak,
    week: Array.from({ length: 7 }, (_, i) => addDays(todayISO, i - 6)).map((date) => ({ date, hit: hit(date) })),
    todayXp: xpOn(todayISO),
  };
}

/** % of a pillar's items done on one day (null when it has nothing today). */
export function pillarPercent(items: PillarDayItem[], p: Pillar): number | null {
  const its = items.filter((i) => i.habit.pillar === p && i.state !== 'na');
  if (!its.length) return null;
  return Math.round((its.filter((i) => i.state === 'done').length / its.length) * 100);
}

/** A new custom checklist item. */
export function customHabit(pillar: Pillar, label: string, id: string, addedOn: ISODate): PillarHabit {
  return { id, pillar, label: label.trim(), xp: XP.custom, custom: true, addedOn };
}

/** Full game state for a client on a day: every day's checklist from the first data, then the summary. */
export function gameState(input: XpInput, todayISO: ISODate): GameState {
  const from = firstDataDate(input, addDays(todayISO, -SCORE_DAYS));
  const days = rangeDays(from, todayISO).map((date) => ({ date, ...dayItems(input, date) }));
  const events = days.flatMap((d) => d.events);
  const today = days[days.length - 1];
  return {
    profile: input.profile,
    summary: summarize(input.profile, events, days, todayISO),
    items: today.items,
    events: today.events,
    counts: { runs: input.runLogs.length, lifts: input.workoutLogs.length, daysLogged: new Set(events.map((e) => e.date)).size },
  };
}
