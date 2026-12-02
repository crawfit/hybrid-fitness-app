import { addDays, startOfWeek, weekday } from '@/lib/dates';
import { INTENSITY_META, segments, workoutTotals } from '@/lib/runs';
import type { AssignedRun, RunIntensity, RunLog, RunPlan, RunSplit, RunStep, RunType, RunWorkoutItem } from '../types';

/**
 * Jordan's Runna-style plan ("Sub-50 10K", 12 weeks), following Aj's weekly split:
 *   Mon easy · Tue threshold / CV (rotates intervals → threshold → tempo) · Wed — (Hyrox, on Train)
 *   Thu easy · Fri easy 5 km · Sat long 10 km+ · Sun off
 * Sessions are generated for every week up to next week; past ones get a logged run with
 * per-km splits made from the planned steps (so the summary can compare against targets).
 */

export const PLAN_WEEKS = 12;
/** the plan is in its 4th week "today" */
const CURRENT_WEEK = 4;

let stepSeq = 0;
const sid = (p: string) => `${p}-${++stepSeq}`;

const E = { paceSec: 335, paceMaxSec: 365 }; // easy 5:35–6:05
const L = { paceSec: 345, paceMaxSec: 375 }; // long 5:45–6:15

function easy(km: number, label = 'Easy run'): RunWorkoutItem[] {
  return [{ id: sid('st'), kind: 'run', intensity: 'easy', label, distanceM: km * 1000, ...E }];
}

function long(km: number): RunWorkoutItem[] {
  return [{ id: sid('st'), kind: 'run', intensity: 'steady', label: 'Long run', distanceM: km * 1000, ...L }];
}

const warmup = (m: number): RunStep => ({ id: sid('st'), kind: 'warmup', intensity: 'easy', distanceM: m, paceSec: 345 });
const cooldown = (m: number): RunStep => ({ id: sid('st'), kind: 'cooldown', intensity: 'easy', distanceM: m, paceSec: 350 });

/** Tuesday quality session, rotating by week. */
function quality(week: number): { type: RunType; title: string; steps: RunWorkoutItem[]; notes: string } {
  switch (week % 3) {
    case 1:
      return {
        type: 'intervals',
        title: 'CV intervals',
        notes: 'Smooth and controlled on the reps, relaxed shoulders. Jog the recoveries, don’t stop.',
        steps: [
          warmup(2000),
          {
            id: sid('rp'),
            kind: 'repeat',
            times: 6,
            steps: [
              { id: sid('st'), kind: 'interval', intensity: 'interval', label: 'Rep', distanceM: 800, paceSec: 225 },
              { id: sid('st'), kind: 'recovery', intensity: 'recovery', label: 'Jog', durationSec: 90 },
            ],
          },
          cooldown(1500),
        ],
      };
    case 2:
      return {
        type: 'threshold',
        title: 'Threshold reps',
        notes: 'Comfortably hard: you could say a few words, not a sentence.',
        steps: [
          warmup(2000),
          {
            id: sid('rp'),
            kind: 'repeat',
            times: 3,
            steps: [
              { id: sid('st'), kind: 'interval', intensity: 'threshold', label: 'Threshold', distanceM: 1600, paceSec: 250 },
              { id: sid('st'), kind: 'recovery', intensity: 'recovery', label: 'Jog', durationSec: 90 },
            ],
          },
          cooldown(1500),
        ],
      };
    default:
      return {
        type: 'tempo',
        title: 'Tempo',
        notes: 'Settle into the pace in the first km, then hold it.',
        steps: [warmup(2000), { id: sid('st'), kind: 'run', intensity: 'tempo', label: 'Tempo', distanceM: 4000, paceSec: 265 }, cooldown(1500)],
      };
  }
}

function sessionFor(clientId: string, planId: string, date: string, week: number): AssignedRun | null {
  const dow = weekday(date); // 0 Sun … 6 Sat
  const base = { clientId, date, planId, week, id: `ars-${clientId}-${date}` };
  const withTotals = (type: RunType, title: string, steps: RunWorkoutItem[], notes?: string, pace?: { paceSec?: number; paceMaxSec?: number }): AssignedRun => ({
    ...base,
    type,
    title,
    steps,
    notes,
    targetKm: Math.round(workoutTotals(steps).distanceM / 100) / 10,
    targetPaceSec: pace?.paceSec,
    targetPaceMaxSec: pace?.paceMaxSec,
  });
  if (dow === 1) return withTotals('easy', 'Easy run', easy(6), 'Zone 2. Nasal breathing if you can.', E);
  if (dow === 2) {
    const q = quality(week);
    return withTotals(q.type, q.title, q.steps, q.notes);
  }
  if (dow === 4) return withTotals('easy', 'Easy run', easy(week >= 3 ? 7 : 6), 'Easy legs after Hyrox: keep it truly easy.', E);
  if (dow === 5) return withTotals('easy', 'Easy 5K', easy(5, 'Easy 5K'), 'Short and easy before the long run.', E);
  if (dow === 6) return withTotals('long', 'Long run', long(10 + Math.floor((week - 1) / 2)), 'Conversational. Fuel every 40 min.', L);
  return null; // Wed = Hyrox (Train), Sun = off
}

const HR: Record<RunIntensity, number> = { recovery: 138, easy: 142, steady: 147, tempo: 166, threshold: 170, interval: 176 };

/** Splits from the planned steps: each step run at its target ± a little noise, sometimes off target. */
function splitsFor(items: RunWorkoutItem[], rand: () => number): { splits: RunSplit[]; distanceM: number; durationSec: number; avgHr: number } {
  const segs = segments(items).map((s) => {
    const target = s.step.paceSec && s.step.paceMaxSec ? (s.step.paceSec + s.step.paceMaxSec) / 2 : s.step.paceSec ?? (s.step.intensity === 'recovery' ? 420 : 350);
    const roll = rand();
    // ~15 % of steps drift off target: reps too fast, easy running too fast, long runs fade late
    const off = roll < 0.08 ? -(14 + rand() * 10) : roll < 0.15 ? 14 + rand() * 10 : (rand() - 0.5) * 8;
    return { ...s, pace: target + off };
  });
  const total = segs.length ? segs[segs.length - 1].endM : 0;
  const splits: RunSplit[] = [];
  let at = 0;
  let hrSum = 0;
  for (let i = 1; at < total - 1; i++) {
    const to = Math.min(total, at + 1000);
    let dur = 0;
    let hr = 0;
    for (const s of segs) {
      const o = Math.min(to, s.endM) - Math.max(at, s.startM);
      if (o > 0) {
        dur += (o / 1000) * s.pace;
        hr += HR[s.step.intensity] * o;
      }
    }
    const d = Math.round(to - at);
    const avgHr = Math.round(hr / (to - at) + (rand() - 0.5) * 4 + i * 0.4);
    splits.push({ index: i, distanceM: d, durationSec: Math.round(dur), avgHr });
    hrSum += avgHr * d;
    at = to;
  }
  const durationSec = splits.reduce((n, s) => n + s.durationSec, 0);
  return { splits, distanceM: Math.round(total), durationSec, avgHr: Math.round(hrSum / Math.max(1, total)) };
}

/**
 * Replaces a client's seeded runs with the plan (keeps runs the user logged themselves,
 * whose ids don't start with the seed prefixes). Returns what was added.
 */
export function applyRunPlan(
  db: { runPlans: RunPlan[]; assignedRuns: AssignedRun[]; runLogs: RunLog[] },
  clientId: string,
  todayISO: string,
  rand: () => number,
) {
  const wk0 = addDays(startOfWeek(todayISO), -7 * (CURRENT_WEEK - 1));
  const plan: RunPlan = { id: `plan-${clientId}`, clientId, name: 'Sub-50 10K', goal: '10K under 50 minutes', startDate: wk0, weeks: PLAN_WEEKS, otherDays: { 3: 'Hyrox' } };
  const seeded = (id: string) => id.startsWith(`ar-${clientId}-`) || id.startsWith(`ars-${clientId}-`);
  const seededLog = (id: string) => id.startsWith(`rl-${clientId}-`) || id.startsWith(`rlp-${clientId}-`);
  db.runPlans = [...db.runPlans.filter((p) => p.clientId !== clientId), plan];
  db.assignedRuns = db.assignedRuns.filter((a) => !(a.clientId === clientId && seeded(a.id)));
  db.runLogs = db.runLogs.filter((l) => !(l.clientId === clientId && seededLog(l.id)));

  for (let w = 1; w <= CURRENT_WEEK + 1; w++) {
    for (let d = 0; d < 7; d++) {
      const date = addDays(wk0, (w - 1) * 7 + d);
      const s = sessionFor(clientId, plan.id, date, w);
      if (!s) continue;
      // one missed run (week 3, Thursday) so the plan shows every status
      const missed = w === CURRENT_WEEK - 1 && weekday(date) === 4;
      if (date < todayISO && !missed) {
        const items = s.steps ?? [];
        const r = splitsFor(items, rand);
        const startH = 6 + Math.floor(rand() * 3);
        const log: RunLog = {
          id: `rlp-${clientId}-${date}`,
          clientId,
          assignedId: s.id,
          date,
          type: s.type,
          distanceKm: Math.round(r.distanceM / 10) / 100,
          durationSec: r.durationSec,
          avgHr: r.avgHr,
          maxHr: r.avgHr + 12 + Math.round(INTENSITY_META[s.type === 'intervals' ? 'interval' : 'easy'].level * 2),
          splits: r.splits,
          source: 'manual',
          startedAt: `${date}T0${startH}:${String(Math.floor(rand() * 50) + 10)}:00`,
        };
        db.runLogs.push(log);
        s.completedRunId = log.id;
      }
      db.assignedRuns.push(s);
    }
  }
  return plan;
}
