import type { AssignedRun, RunIntensity, RunLog, RunSplit, RunStep, RunType, RunWorkoutItem } from '@/data/types';
import { colors } from '@/theme';

/**
 * Pure running logic shared by the Run tab, the workout detail, the post-run summary and the seed.
 * Paces are seconds per km; distances metres unless the name says km.
 */

export const RUN_TYPE_META: Record<RunType, { label: string; color: string; hint: string; intensity: RunIntensity }> = {
  easy: { label: 'Easy', color: colors.intensityEasy, hint: 'Zone 2, conversational', intensity: 'easy' },
  threshold: { label: 'Threshold / CV', color: colors.intensityThreshold, hint: 'Comfortably hard, ~1 h race effort', intensity: 'threshold' },
  tempo: { label: 'Tempo', color: colors.intensityTempo, hint: 'Steady and strong, controlled breathing', intensity: 'tempo' },
  intervals: { label: 'Intervals', color: colors.intensityInterval, hint: 'Short reps, full focus', intensity: 'interval' },
  long: { label: 'Long', color: colors.intensitySteady, hint: 'Aerobic endurance, fuel it', intensity: 'steady' },
  race: { label: 'Race', color: colors.intensityThreshold, hint: 'Send it', intensity: 'threshold' },
};

export const RUN_TYPES = Object.keys(RUN_TYPE_META) as RunType[];
/** Types a coach assigns from the quick form. */
export const ASSIGNABLE_RUN_TYPES: RunType[] = ['easy', 'threshold', 'intervals', 'long'];

export const INTENSITY_META: Record<RunIntensity, { label: string; color: string; level: number }> = {
  recovery: { label: 'Recovery', color: colors.intensityRecovery, level: 1 },
  easy: { label: 'Easy', color: colors.intensityEasy, level: 2 },
  steady: { label: 'Steady', color: colors.intensitySteady, level: 3 },
  tempo: { label: 'Tempo', color: colors.intensityTempo, level: 4 },
  threshold: { label: 'Threshold', color: colors.intensityThreshold, level: 5 },
  interval: { label: 'Interval', color: colors.intensityInterval, level: 6 },
};

const KIND_LABEL: Record<RunStep['kind'], string> = { warmup: 'Warm-up', run: 'Run', interval: 'Rep', recovery: 'Jog recovery', cooldown: 'Cool-down' };
export const stepLabel = (s: RunStep) => s.label ?? KIND_LABEL[s.kind];

/** Pace used to turn time ↔ distance: the middle of the range, or a sensible default per intensity. */
export function stepPace(s: RunStep): number {
  if (s.paceSec && s.paceMaxSec) return (s.paceSec + s.paceMaxSec) / 2;
  if (s.paceSec) return s.paceSec;
  return s.intensity === 'recovery' ? 420 : 360;
}

export function stepDistanceM(s: RunStep): number {
  return s.distanceM ?? ((s.durationSec ?? 0) / stepPace(s)) * 1000;
}

export function stepDurationSec(s: RunStep): number {
  return s.durationSec ?? (stepDistanceM(s) / 1000) * stepPace(s);
}

/** A session's workout: its steps, or one synthesised step from targetKm / targetPace. */
export function sessionItems(a: Pick<AssignedRun, 'id' | 'type' | 'targetKm' | 'targetPaceSec' | 'targetPaceMaxSec' | 'steps'>): RunWorkoutItem[] {
  if (a.steps?.length) return a.steps;
  return [
    {
      id: `${a.id}-main`,
      kind: 'run',
      intensity: RUN_TYPE_META[a.type].intensity,
      label: RUN_TYPE_META[a.type].label === 'Easy' ? 'Easy run' : RUN_TYPE_META[a.type].label,
      distanceM: a.targetKm * 1000,
      paceSec: a.targetPaceSec,
      paceMaxSec: a.targetPaceMaxSec,
    },
  ];
}

/** Flattens repeat blocks: 3 × (rep + jog) → rep, jog, rep, jog, rep, jog (with rep numbers). */
export function flattenSteps(items: RunWorkoutItem[]): (RunStep & { rep?: number; of?: number })[] {
  const out: (RunStep & { rep?: number; of?: number })[] = [];
  for (const it of items) {
    if (it.kind === 'repeat') {
      for (let r = 1; r <= it.times; r++) for (const s of it.steps) out.push({ ...s, rep: r, of: it.times });
    } else out.push(it);
  }
  return out;
}

export function workoutTotals(items: RunWorkoutItem[]): { distanceM: number; durationSec: number } {
  return flattenSteps(items).reduce((t, s) => ({ distanceM: t.distanceM + stepDistanceM(s), durationSec: t.durationSec + stepDurationSec(s) }), { distanceM: 0, durationSec: 0 });
}

/** The pace range of the main (hardest, longest) work in a session, for list rows. */
export function sessionPaceRange(items: RunWorkoutItem[]): { paceSec?: number; paceMaxSec?: number } {
  const steps = flattenSteps(items).filter((s) => s.kind !== 'recovery' && s.kind !== 'warmup' && s.kind !== 'cooldown');
  const main = (steps.length ? steps : flattenSteps(items)).sort((a, b) => INTENSITY_META[b.intensity].level - INTENSITY_META[a.intensity].level)[0];
  return main ? { paceSec: main.paceSec, paceMaxSec: main.paceMaxSec } : {};
}

// ---------------------------------------------------------------- splits vs targets

export interface Segment {
  startM: number;
  endM: number;
  step: RunStep & { rep?: number; of?: number };
}

export function segments(items: RunWorkoutItem[]): Segment[] {
  let at = 0;
  return flattenSteps(items).map((step) => {
    const d = stepDistanceM(step);
    const seg = { startM: at, endM: at + d, step };
    at += d;
    return seg;
  });
}

export interface SplitTarget {
  /** distance-weighted target pace over the split */
  paceSec?: number;
  /** allowed range (fast..slow) */
  minSec?: number;
  maxSec?: number;
  /** what the split mostly covered, e.g. "Rep 3", "Warm-up" */
  label: string;
  intensity: RunIntensity;
}

/** Tolerance either side of a single target pace (s/km). */
export const PACE_TOLERANCE = 10;

/** The target for a split covering [fromM, toM): distance-weighted over the steps it overlaps. */
export function targetFor(segs: Segment[], fromM: number, toM: number): SplitTarget {
  let w = 0;
  let pace = 0;
  let lo = 0;
  let hi = 0;
  let best: Segment | undefined;
  let bestOverlap = 0;
  for (const s of segs) {
    const o = Math.min(toM, s.endM) - Math.max(fromM, s.startM);
    if (o <= 0) continue;
    const p = stepPace(s.step);
    const fast = s.step.paceSec ? (s.step.paceMaxSec ? s.step.paceSec : s.step.paceSec - PACE_TOLERANCE) : p - 30;
    const slow = s.step.paceMaxSec ?? (s.step.paceSec ? s.step.paceSec + PACE_TOLERANCE : p + 45);
    w += o;
    pace += p * o;
    lo += fast * o;
    hi += slow * o;
    if (o > bestOverlap) {
      bestOverlap = o;
      best = s;
    }
  }
  if (!best || !w) return { label: 'Extra', intensity: 'easy' };
  const st = best.step;
  const label = st.rep ? `${stepLabel(st)} ${st.rep} of ${st.of}` : stepLabel(st);
  return { paceSec: pace / w, minSec: lo / w, maxSec: hi / w, label, intensity: st.intensity };
}

export type SplitVerdict = 'on' | 'fast' | 'slow' | 'none';

export function splitPace(s: RunSplit): number {
  return s.distanceM > 0 ? (s.durationSec / s.distanceM) * 1000 : 0;
}

export function verdict(s: RunSplit, t: SplitTarget): SplitVerdict {
  if (t.minSec == null || t.maxSec == null) return 'none';
  const p = splitPace(s);
  if (p < t.minSec) return 'fast';
  if (p > t.maxSec) return 'slow';
  return 'on';
}

export interface SplitReview {
  split: RunSplit;
  paceSec: number;
  target: SplitTarget;
  verdict: SplitVerdict;
}

/** Splits matched to the planned steps (by cumulative distance). */
export function reviewSplits(log: Pick<RunLog, 'splits'>, items: RunWorkoutItem[] | null): SplitReview[] {
  const segs = items ? segments(items) : [];
  let at = 0;
  return (log.splits ?? []).map((split) => {
    const target = segs.length ? targetFor(segs, at, at + split.distanceM) : { label: `Km ${split.index}`, intensity: 'easy' as const };
    at += split.distanceM;
    return { split, paceSec: splitPace(split), target, verdict: verdict(split, target) };
  });
}

/**
 * Workout score 0–100: 80 % how much of the distance was run on target pace (by split),
 * 20 % how much of the planned distance was completed. Without splits, only completion counts.
 */
export function workoutScore(log: Pick<RunLog, 'splits' | 'distanceKm'>, items: RunWorkoutItem[] | null): number | null {
  if (!items) return null;
  const planned = workoutTotals(items).distanceM;
  const completion = planned ? Math.min(1, (log.distanceKm * 1000) / planned) : 1;
  const rev = reviewSplits(log, items).filter((r) => r.verdict !== 'none');
  if (!rev.length) return Math.round(completion * 100);
  const total = rev.reduce((n, r) => n + r.split.distanceM, 0);
  const on = rev.filter((r) => r.verdict === 'on').reduce((n, r) => n + r.split.distanceM, 0);
  return Math.round((0.8 * (on / total) + 0.2 * completion) * 100);
}

/** Session status relative to today. */
export function sessionStatus(a: Pick<AssignedRun, 'date' | 'completedRunId'>, todayISO: string): 'done' | 'missed' | 'today' | 'upcoming' {
  if (a.completedRunId) return 'done';
  if (a.date < todayISO) return 'missed';
  if (a.date === todayISO) return 'today';
  return 'upcoming';
}
