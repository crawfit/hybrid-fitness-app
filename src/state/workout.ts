/**
 * The live (in-progress) workout.
 *
 * Lives outside any screen so the log can be minimised (chevron-down) and
 * resumed from the bar above the tab bar, and survives reloads (persisted to
 * AsyncStorage — localStorage on web). Only one workout can be active.
 *
 * Nothing here touches the Repository until the user saves: completed sets
 * are converted to a WorkoutLog by `toWorkoutLog()` on the Save screen.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { useSyncExternalStore } from 'react';

import type { Exercise, ExerciseKind, PlannedSet, SetLog, SetType, TemplateExercise, WorkoutLog, WorkoutTemplate } from '@/data/types';
import { today } from '@/lib/dates';
import { parseDuration, uid } from '@/lib/format';
import { addToBests, bestsFor, setPR, type Bests } from '@/lib/prs';

// ---------------------------------------------------------------- types

export interface LiveSet {
  id: string;
  type: SetType;
  /** what the user typed ('' = not typed; the target shows as a muted placeholder) */
  weight: string;
  reps: string;
  time: string; // "mm:ss" for duration exercises
  rpe?: number;
  done: boolean;
  /** routine / previous values, shown muted on unchecked rows and used to auto-fill on check */
  targetWeight?: number;
  targetReps?: string; // "8", "10-12"
  targetTime?: number;
  /** PR label set when this set was checked, e.g. "Heaviest Weight - 55 kg" */
  pr?: string;
}

export interface LiveExercise {
  key: string;
  exerciseId: string;
  supersetId?: string;
  /** seconds; 0 = rest timer off */
  restSec: number;
  pinnedNote?: string;
  note: string;
  sets: LiveSet[];
}

export interface RestState {
  endsAt: number;
  totalSec: number;
  exerciseKey: string;
  setId: string;
}

export interface ActiveWorkout {
  id: string;
  userId: string;
  name: string;
  assignedId?: string;
  templateId?: string;
  startedAt: number; // epoch ms
  pausedAt: number | null;
  pausedMs: number;
  exercises: LiveExercise[];
  rest: RestState | null;
  /** last live PR, drives the banner */
  prBanner: { label: string; exerciseId: string; at: number } | null;
}

export interface WorkoutPrefs {
  rpe: boolean;
  includeWarmups: boolean;
  defaultRestSec: number;
  previousSource: 'any' | 'routine';
  keepAwake: boolean;
}

const DEFAULT_PREFS: WorkoutPrefs = { rpe: true, includeWarmups: false, defaultRestSec: 90, previousSource: 'any', keepAwake: true };

// ---------------------------------------------------------------- tiny persisted stores

export function createStore<T>(key: string | null, initial: T, migrate?: (v: T) => T) {
  let value = initial;
  let ready = false;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  let saveTimer: ReturnType<typeof setTimeout> | null = null;

  const hydrate = key ? AsyncStorage.getItem(key) : Promise.resolve(null);
  hydrate
    .then((raw) => {
      if (raw) value = { ...(initial as object), ...JSON.parse(raw) } as T;
      if (migrate) value = migrate(value);
    })
    .catch(() => {})
    .finally(() => {
      ready = true;
      emit();
    });

  return {
    get: () => value,
    isReady: () => ready,
    set(next: T) {
      value = next;
      emit();
      if (saveTimer) clearTimeout(saveTimer);
      if (!key) return;
      saveTimer = setTimeout(() => {
        AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {});
      }, 150);
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

/**
 * v2 key: drops in-progress workouts persisted by earlier builds (e.g. a demo "Lower A" left running).
 * A workout untouched for more than 24 h is treated as abandoned and not resumed.
 */
const ACTIVE_KEY = 'hybrid-fitness/active-workout-v2';
const STALE_MS = 24 * 60 * 60 * 1000;
AsyncStorage.removeItem('hybrid-fitness/active-workout').catch(() => {});
const workoutStore = createStore<{ w: ActiveWorkout | null }>(ACTIVE_KEY, { w: null }, (v) =>
  v.w && Date.now() - v.w.startedAt > STALE_MS ? { w: null } : v,
);
const prefsStore = createStore<WorkoutPrefs>('hybrid-fitness/workout-prefs', DEFAULT_PREFS);

/** The active workout for `userId` (null if none, or it belongs to another demo user). */
export function useActiveWorkout(userId: string): { ready: boolean; workout: ActiveWorkout | null } {
  const state = useSyncExternalStore(workoutStore.subscribe, workoutStore.get, workoutStore.get);
  const ready = useSyncExternalStore(workoutStore.subscribe, workoutStore.isReady, workoutStore.isReady);
  return { ready, workout: state.w && state.w.userId === userId ? state.w : null };
}

export function getActiveWorkout(): ActiveWorkout | null {
  return workoutStore.get().w;
}

export function usePrefs(): WorkoutPrefs {
  return useSyncExternalStore(prefsStore.subscribe, prefsStore.get, prefsStore.get);
}

export function setPrefs(patch: Partial<WorkoutPrefs>) {
  prefsStore.set({ ...prefsStore.get(), ...patch });
}

export function startWorkout(w: ActiveWorkout) {
  workoutStore.set({ w });
}

export function discardWorkout() {
  workoutStore.set({ w: null });
}

/** Immutable update of the active workout. */
export function updateWorkout(fn: (w: ActiveWorkout) => ActiveWorkout) {
  const w = workoutStore.get().w;
  if (w) workoutStore.set({ w: fn(w) });
}

export function updateExercise(key: string, fn: (e: LiveExercise) => LiveExercise) {
  updateWorkout((w) => ({ ...w, exercises: w.exercises.map((e) => (e.key === key ? fn(e) : e)) }));
}

export function updateSet(exKey: string, setId: string, patch: Partial<LiveSet>) {
  updateExercise(exKey, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }));
}

// ---------------------------------------------------------------- ops (shared by live log + routine editor)

/** The mutations an exercise list needs. The live log and the routine editor each provide one. */
export interface ExerciseOps {
  getExercises(): LiveExercise[];
  setExercises(fn: (list: LiveExercise[]) => LiveExercise[]): void;
}

export const workoutOps: ExerciseOps = {
  getExercises: () => workoutStore.get().w?.exercises ?? [],
  setExercises: (fn) =>
    updateWorkout((w) => {
      const exercises = fn(w.exercises);
      return { ...w, exercises, rest: w.rest && exercises.some((e) => e.key === w.rest!.exerciseKey) ? w.rest : null };
    }),
};

export function opsUpdateExercise(ops: ExerciseOps, key: string, fn: (e: LiveExercise) => LiveExercise) {
  ops.setExercises((list) => list.map((e) => (e.key === key ? fn(e) : e)));
}

export function opsUpdateSet(ops: ExerciseOps, exKey: string, setId: string, patch: Partial<LiveSet>) {
  opsUpdateExercise(ops, exKey, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }));
}

// ---------------------------------------------------------------- routine editor draft

export interface RoutineDraft {
  id: string;
  isNew: boolean;
  name: string;
  folderId: string | null;
  exercises: LiveExercise[];
}

const draftStore = createStore<{ d: RoutineDraft | null }>(null, { d: null });

export function useRoutineDraft(): RoutineDraft | null {
  return useSyncExternalStore(draftStore.subscribe, draftStore.get, draftStore.get).d;
}
export function getRoutineDraft(): RoutineDraft | null {
  return draftStore.get().d;
}
export function setRoutineDraft(d: RoutineDraft | null) {
  draftStore.set({ d });
}
export function updateRoutineDraft(fn: (d: RoutineDraft) => RoutineDraft) {
  const d = draftStore.get().d;
  if (d) draftStore.set({ d: fn(d) });
}

export const draftOps: ExerciseOps = {
  getExercises: () => draftStore.get().d?.exercises ?? [],
  setExercises: (fn) => updateRoutineDraft((d) => ({ ...d, exercises: fn(d.exercises) })),
};

/** Routine (template) → editable draft: plan values become typed values. */
export function draftFromRoutine(r: WorkoutTemplate, isNew = false): RoutineDraft {
  const groupIds: Record<string, string> = {};
  return {
    id: r.id,
    isNew,
    name: r.name,
    folderId: r.folderId ?? null,
    exercises: r.exercises.map((te) => {
      if (te.supersetGroup && !groupIds[te.supersetGroup]) groupIds[te.supersetGroup] = uid('ss');
      const plan: PlannedSet[] = te.setPlan?.length
        ? te.setPlan
        : [...Array.from({ length: te.sets }, () => ({ type: 'normal' as const, reps: te.reps })), ...(te.dropSet ? [{ type: 'drop' as const, reps: te.reps }] : [])];
      return {
        key: uid('lx'),
        exerciseId: te.exerciseId,
        supersetId: te.supersetGroup ? groupIds[te.supersetGroup] : undefined,
        restSec: te.restSec,
        pinnedNote: te.notes,
        note: '',
        sets: plan.map((p) => newSet(p.type, { weight: p.weightKg != null ? String(p.weightKg) : '', reps: p.reps ?? '', time: p.durationSec ? formatTime(p.durationSec) : '' })),
      };
    }),
  };
}

/** Draft → routine (template) with an exact per-set plan. */
export function routineFromDraft(d: RoutineDraft, ownerId: string, kindOf: (id: string) => ExerciseKind): WorkoutTemplate {
  const letters: Record<string, string> = {};
  const exercises: TemplateExercise[] = d.exercises.map((e) => {
    if (e.supersetId && !letters[e.supersetId]) letters[e.supersetId] = String.fromCharCode(65 + Object.keys(letters).length);
    const kind = kindOf(e.exerciseId);
    const setPlan: PlannedSet[] = e.sets.map((s) => ({
      type: s.type,
      weightKg: kind === 'weight_reps' ? num(s.weight) ?? s.targetWeight : undefined,
      reps: kind === 'duration' ? undefined : s.reps || s.targetReps || undefined,
      durationSec: kind === 'duration' ? (s.time ? parseDuration(s.time) || undefined : s.targetTime) : undefined,
    }));
    const normal = setPlan.filter((p) => p.type === 'normal');
    return {
      exerciseId: e.exerciseId,
      sets: normal.length || setPlan.length,
      reps: normal[0]?.reps ?? '',
      restSec: e.restSec,
      supersetGroup: e.supersetId ? letters[e.supersetId] : undefined,
      notes: e.pinnedNote?.trim() || undefined,
      setPlan,
    };
  });
  return { id: d.id, name: d.name.trim() || 'New routine', focus: '', estMinutes: Math.max(10, exercises.length * 10), exercises, ownerId, folderId: d.folderId };
}

// ---------------------------------------------------------------- builders

export function elapsedSec(w: ActiveWorkout, now = Date.now()): number {
  return Math.max(0, ((w.pausedAt ?? now) - w.startedAt - w.pausedMs) / 1000);
}

/** The most recent logged sets for an exercise (PREVIOUS column). */
export function previousSets(history: WorkoutLog[], exerciseId: string, prefs: WorkoutPrefs, templateId?: string): SetLog[] {
  const logs = prefs.previousSource === 'routine' && templateId ? history.filter((h) => h.templateId === templateId) : history;
  for (const h of logs) {
    const e = h.exercises.find((x) => x.exerciseId === exerciseId);
    if (e?.sets.length) return e.sets;
  }
  return [];
}

/**
 * PREVIOUS value for row `idx`. Warm-ups map to last session's warm-ups by order;
 * every other set (normal / failure / drop) maps by its position among non-warm-up
 * sets — so marking a set as Failure or Drop never shifts the rows after it.
 */
export function previousFor(prev: { type: SetType }[], sets: { type: SetType }[], idx: number): SetLog | undefined {
  const warm = sets[idx]?.type === 'warmup';
  const same = (t: SetType) => (t === 'warmup') === warm;
  const n = sets.slice(0, idx).filter((s) => same(s.type)).length;
  return (prev as SetLog[]).filter((p) => same(p.type))[n];
}

const newSet = (type: SetType, t: Partial<LiveSet> = {}): LiveSet => ({ id: uid('set'), type, weight: '', reps: '', time: '', done: false, ...t });

/** Sets for a newly added exercise: same structure + values as last time, or 3 empty sets. */
function setsFromPrevious(prev: SetLog[]): LiveSet[] {
  if (!prev.length) return [newSet('normal'), newSet('normal'), newSet('normal')];
  return prev.map((p) => newSet(p.type, { targetWeight: p.weightKg || undefined, targetReps: p.reps ? String(p.reps) : undefined, targetTime: p.durationSec }));
}

export function liveExercise(ex: Exercise, history: WorkoutLog[], prefs: WorkoutPrefs, templateId?: string): LiveExercise {
  return {
    key: uid('lx'),
    exerciseId: ex.id,
    restSec: ex.kind === 'duration' ? Math.min(prefs.defaultRestSec, 60) : prefs.defaultRestSec,
    note: '',
    sets: setsFromPrevious(previousSets(history, ex.id, prefs, templateId)),
  };
}

export function emptyWorkout(userId: string): ActiveWorkout {
  return { id: uid('live'), userId, name: 'Workout', startedAt: Date.now(), pausedAt: null, pausedMs: 0, exercises: [], rest: null, prBanner: null };
}

/** A routine (coach template, optionally tied to an assignment) → live workout. */
export function workoutFromTemplate(
  userId: string,
  tpl: WorkoutTemplate,
  exercises: Exercise[],
  history: WorkoutLog[],
  prefs: WorkoutPrefs,
  assignedId?: string,
): ActiveWorkout {
  const groupIds: Record<string, string> = {};
  return {
    ...emptyWorkout(userId),
    name: tpl.name,
    templateId: tpl.id,
    assignedId,
    exercises: tpl.exercises.map((te) => {
      const ex = exercises.find((e) => e.id === te.exerciseId);
      const prev = previousSets(history, te.exerciseId, prefs, tpl.id).filter((s) => s.type === 'normal');
      const lastWeight = prev[prev.length - 1]?.weightKg || undefined;
      const lastTime = prev[prev.length - 1]?.durationSec;
      const isDuration = ex?.kind === 'duration';
      let sets: LiveSet[];
      // keep in step with lib/routines.ts plannedSetCount()
      if (te.setPlan?.length) {
        // user-built routine: exact per-set plan (falls back to last weight when the plan has none)
        sets = te.setPlan.map((p) =>
          newSet(p.type, { targetWeight: p.weightKg ?? (p.type === 'warmup' ? undefined : lastWeight), targetReps: p.reps, targetTime: p.durationSec ?? (isDuration ? lastTime : undefined) }),
        );
      } else {
        sets = Array.from({ length: te.sets }, () =>
          newSet('normal', isDuration ? { targetTime: lastTime ?? (parseInt(te.reps, 10) || undefined) } : { targetWeight: lastWeight, targetReps: te.reps }),
        );
        if (te.dropSet) sets.push(newSet('drop', { targetWeight: lastWeight ? Math.round((lastWeight * 0.7) / 2.5) * 2.5 : undefined, targetReps: te.reps }));
      }
      if (te.supersetGroup && !groupIds[te.supersetGroup]) groupIds[te.supersetGroup] = uid('ss');
      return {
        key: uid('lx'),
        exerciseId: te.exerciseId,
        supersetId: te.supersetGroup ? groupIds[te.supersetGroup] : undefined,
        restSec: te.restSec,
        pinnedNote: te.notes,
        note: '',
        sets,
      };
    }),
  };
}

/** "Copy workout" from history: same exercises and sets, last session's values as targets. */
export function workoutFromLog(userId: string, log: WorkoutLog, prefs: WorkoutPrefs): ActiveWorkout {
  const groupIds: Record<string, string> = {};
  return {
    ...emptyWorkout(userId),
    name: log.name,
    templateId: log.templateId,
    exercises: log.exercises.map((e) => {
      if (e.supersetGroup && !groupIds[e.supersetGroup]) groupIds[e.supersetGroup] = uid('ss');
      return {
        key: uid('lx'),
        exerciseId: e.exerciseId,
        supersetId: e.supersetGroup ? groupIds[e.supersetGroup] : undefined,
        restSec: prefs.defaultRestSec,
        note: '',
        sets: setsFromPrevious(e.sets),
      };
    }),
  };
}

// ---------------------------------------------------------------- reading values

const num = (s: string) => {
  const n = parseFloat(s.replace(',', '.'));
  return isNaN(n) ? undefined : n;
};

/** Resolved numbers for a set: typed value, else target. */
export function setValues(s: LiveSet) {
  return {
    weightKg: num(s.weight) ?? s.targetWeight ?? 0,
    reps: num(s.reps) ?? (s.targetReps ? parseInt(s.targetReps, 10) || 0 : 0),
    durationSec: s.time ? parseDuration(s.time) || 0 : s.targetTime ?? 0,
  };
}

export function workoutStats(w: ActiveWorkout, includeWarmups: boolean) {
  let volume = 0;
  let sets = 0;
  let total = 0;
  let done = 0;
  for (const e of w.exercises)
    for (const s of e.sets) {
      total++;
      if (!s.done) continue;
      done++;
      if (s.type === 'warmup' && !includeWarmups) continue;
      sets++;
      const v = setValues(s);
      volume += v.weightKg * v.reps;
    }
  return { volume, sets, total, done };
}

// ---------------------------------------------------------------- check-off

function haptic() {
  if (Platform.OS === 'web') return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/**
 * Toggle a set's check. On check (Hevy behaviour):
 *  1. empty cells auto-fill from PREVIOUS, else the target
 *  2. live PR check against history + earlier sets this session (first-ever log never PRs)
 *  3. rest timer auto-starts unless rest is Off or the next set is a drop set
 * On uncheck: clears the PR and cancels rest if this set started it.
 */
export function toggleSetDone(
  exKey: string,
  setId: string,
  ctx: { history: WorkoutLog[]; kindOf: (exerciseId: string) => ExerciseKind; prefs: WorkoutPrefs },
) {
  updateWorkout((w) => {
    const ex = w.exercises.find((e) => e.key === exKey);
    const idx = ex?.sets.findIndex((s) => s.id === setId) ?? -1;
    if (!ex || idx < 0) return w;
    const set = ex.sets[idx];

    if (set.done) {
      const sets = ex.sets.map((s) => (s.id === setId ? { ...s, done: false, pr: undefined } : s));
      return {
        ...w,
        exercises: w.exercises.map((e) => (e.key === exKey ? { ...e, sets } : e)),
        rest: w.rest?.setId === setId ? null : w.rest,
      };
    }

    haptic();
    const kind = ctx.kindOf(ex.exerciseId);
    const prev = previousFor(previousSets(ctx.history, ex.exerciseId, ctx.prefs, w.templateId), ex.sets, idx);
    const filled: LiveSet = { ...set, done: true };
    if (kind === 'duration') {
      if (!filled.time) filled.time = formatTime(prev?.durationSec ?? set.targetTime ?? 0);
    } else {
      if (!filled.weight && kind === 'weight_reps') {
        const w0 = prev?.weightKg ?? set.targetWeight;
        if (w0) filled.weight = String(w0);
      }
      if (!filled.reps) {
        const r0 = prev?.reps ?? (set.targetReps ? parseInt(set.targetReps, 10) : undefined);
        if (r0) filled.reps = String(r0);
      }
    }

    // live PR
    let best: Bests | null = bestsFor(ctx.history, ex.exerciseId);
    if (best) for (const s of ex.sets) if (s.done && s.id !== setId) best = addToBests(best, { ...setValues(s), id: s.id, type: s.type });
    const v = setValues(filled);
    const pr = setPR({ ...v, id: filled.id, type: filled.type }, best, kind);
    if (pr) filled.pr = pr.label;

    const sets = ex.sets.map((s) => (s.id === setId ? filled : s));
    const nextIsDrop = ex.sets[idx + 1]?.type === 'drop';
    const rest =
      ex.restSec > 0 && !nextIsDrop ? { endsAt: Date.now() + ex.restSec * 1000, totalSec: ex.restSec, exerciseKey: exKey, setId } : nextIsDrop ? null : w.rest;
    return {
      ...w,
      exercises: w.exercises.map((e) => (e.key === exKey ? { ...e, sets } : e)),
      rest,
      prBanner: pr ? { label: pr.label, exerciseId: ex.exerciseId, at: Date.now() } : w.prBanner,
    };
  });
}

function formatTime(sec: number) {
  if (!sec) return '';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// ---------------------------------------------------------------- save

/** Completed sets only (Hevy stores only completed work). */
export function toWorkoutLog(w: ActiveWorkout, opts: { name: string; durationSec: number; notes?: string }): WorkoutLog {
  const groupLetters: Record<string, string> = {};
  return {
    id: uid('wl'),
    clientId: w.userId,
    assignedId: w.assignedId,
    templateId: w.templateId,
    name: opts.name.trim() || 'Workout',
    date: today(),
    startedAt: new Date(w.startedAt).toISOString(),
    durationSec: Math.round(opts.durationSec),
    notes: opts.notes?.trim() || undefined,
    exercises: w.exercises
      .map((e) => {
        if (e.supersetId && !groupLetters[e.supersetId]) groupLetters[e.supersetId] = String.fromCharCode(65 + Object.keys(groupLetters).length);
        return {
          exerciseId: e.exerciseId,
          supersetGroup: e.supersetId ? groupLetters[e.supersetId] : undefined,
          note: e.note.trim() || undefined,
          sets: e.sets
            .filter((s) => s.done)
            .map((s) => {
              const v = setValues(s);
              return { id: s.id, type: s.type, weightKg: v.weightKg, reps: v.reps, durationSec: v.durationSec || undefined, rpe: s.rpe, done: true };
            }),
        };
      })
      .filter((e) => e.sets.length > 0),
  };
}
