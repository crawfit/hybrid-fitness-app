/**
 * Personal-record rules (pure). Used live while logging (medal + banner on a
 * checked set) and after the fact (summary / history detail).
 *
 * Rules (Hevy-style):
 *  - Kinds: heaviest weight, best estimated 1RM, best set volume (weight × reps),
 *    most reps (reps-only exercises), best duration (duration exercises).
 *  - The first time an exercise is ever logged is NOT a PR — there is nothing to beat.
 *  - Warm-up sets never count.
 *  - A set reports at most one PR, in the priority order above.
 */
import type { ExerciseKind, PersonalRecord, PRKind, SetType, WorkoutLog } from '@/data/types';
import { formatClock, formatNum } from './format';
import { e1rm } from './scoring';

export interface Bests {
  weight: number;
  e1rm: number;
  volume: number;
  reps: number;
  duration: number;
}

export interface PRSet {
  id: string;
  type: SetType;
  weightKg: number;
  reps: number;
  durationSec?: number;
}

const EMPTY: Bests = { weight: 0, e1rm: 0, volume: 0, reps: 0, duration: 0 };

export function addToBests(b: Bests, s: PRSet): Bests {
  if (s.type === 'warmup') return b;
  return {
    weight: Math.max(b.weight, s.weightKg),
    e1rm: Math.max(b.e1rm, e1rm(s.weightKg, s.reps)),
    volume: Math.max(b.volume, s.weightKg * s.reps),
    reps: Math.max(b.reps, s.reps),
    duration: Math.max(b.duration, s.durationSec ?? 0),
  };
}

/** Best values for an exercise across `logs`; null when it has never been logged. */
export function bestsFor(logs: WorkoutLog[], exerciseId: string): Bests | null {
  let found = false;
  let b = EMPTY;
  for (const l of logs)
    for (const e of l.exercises) {
      if (e.exerciseId !== exerciseId) continue;
      for (const s of e.sets) {
        if (!s.done || s.type === 'warmup') continue;
        found = true;
        b = addToBests(b, s);
      }
    }
  return found ? b : null;
}

const LABEL: Record<PRKind, string> = {
  weight: 'Heaviest Weight',
  e1rm: 'Best 1RM',
  volume: 'Best Set Volume',
  reps: 'Most Reps',
  duration: 'Best Duration',
};

/** The PR this set sets against `best`, or null. */
export function setPR(s: PRSet, best: Bests | null, kind: ExerciseKind): { kind: PRKind; value: number; previous: number; label: string } | null {
  if (!best || s.type === 'warmup') return null;
  const mk = (k: PRKind, value: number, previous: number, shown: string) => ({ kind: k, value, previous, label: `${LABEL[k]} - ${shown}` });
  if (kind === 'duration') {
    const d = s.durationSec ?? 0;
    return d > best.duration ? mk('duration', d, best.duration, formatClock(d)) : null;
  }
  if (kind === 'reps_only' || s.weightKg === 0) {
    return s.reps > best.reps && best.weight === 0 ? mk('reps', s.reps, best.reps, String(s.reps)) : null;
  }
  if (s.weightKg > best.weight) return mk('weight', s.weightKg, best.weight, `${formatNum(s.weightKg)} kg`);
  const est = e1rm(s.weightKg, s.reps);
  if (est > best.e1rm + 0.01) return mk('e1rm', Math.round(est), Math.round(best.e1rm), `${Math.round(est)} kg`);
  const vol = s.weightKg * s.reps;
  if (vol > best.volume) return mk('volume', vol, best.volume, `${formatNum(vol)} kg`);
  return null;
}

/** All PRs in `log`, judged against every workout logged before it. */
export function prsInLog(log: WorkoutLog, history: WorkoutLog[], kindOf: (exerciseId: string) => ExerciseKind): PersonalRecord[] {
  const prior = history.filter((h) => h.id !== log.id && h.startedAt < log.startedAt);
  const out: PersonalRecord[] = [];
  for (const ex of log.exercises) {
    let best = bestsFor(prior, ex.exerciseId);
    if (!best) continue; // first-ever log: not a PR
    for (const s of ex.sets) {
      if (!s.done) continue;
      const pr = setPR(s, best, kindOf(ex.exerciseId));
      if (pr) out.push({ exerciseId: ex.exerciseId, setId: s.id, ...pr });
      best = addToBests(best, s);
    }
  }
  return out;
}
