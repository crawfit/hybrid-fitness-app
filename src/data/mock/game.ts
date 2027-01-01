import { addDays } from '@/lib/dates';
import { prsInLog } from '@/lib/prs';
import { DEFAULT_PILLAR_HABITS, PILLARS, gameState, xpAtLevel, type XpInput } from '@/lib/xp';
import type { ExerciseKind, GameProfile, Pillar } from '../types';
import { DEFAULT_CLIENT_ID, EXERCISES } from './catalog';
import type { MockDb } from './seed';

/** Demo levels per client: [level, XP into it]. Jordan matches the Aura-style "Lvl 31 · 3,860 / 5,100". */
const DEMO_LEVEL: Record<string, [number, number]> = {
  [DEFAULT_CLIENT_ID]: [31, 3860],
  'client-maya': [27, 1900],
  'client-tom': [35, 800],
  'client-priya': [12, 2100],
  'client-sam': [22, 3300],
  'client-leo': [6, 1200],
};
/** how the starting balance splits across pillars */
const SHARE: Record<Pillar, number> = { run: 0.32, lift: 0.3, fuel: 0.22, mind: 0.16 };

export function newProfile(clientId: string): GameProfile {
  return { clientId, baseXp: { run: 0, lift: 0, fuel: 0, mind: 0 }, habits: DEFAULT_PILLAR_HABITS.map((h) => ({ ...h })) };
}

/** Everything lib/xp needs for one client, read from the mock store. */
export function xpInputFor(db: MockDb, clientId: string): XpInput {
  const profile = db.gameProfiles.find((p) => p.clientId === clientId) ?? newProfile(clientId);
  const workoutLogs = db.workoutLogs.filter((l) => l.clientId === clientId);
  const kinds = new Map<string, ExerciseKind>([...EXERCISES, ...(db.customExercises ?? [])].map((e) => [e.id, e.kind]));
  const kindOf = (id: string) => kinds.get(id) ?? 'weight_reps';
  const prCount: Record<string, number> = {};
  for (const l of workoutLogs) prCount[l.id] = prsInLog(l, workoutLogs, kindOf).length;
  const steps: Record<string, number> = {};
  for (const m of db.metrics) if (m.clientId === clientId && m.steps != null) steps[m.date] = m.steps;
  return {
    clientId,
    profile,
    assignedRuns: db.assignedRuns.filter((a) => a.clientId === clientId),
    runLogs: db.runLogs.filter((l) => l.clientId === clientId),
    assignedWorkouts: db.assignedWorkouts.filter((a) => a.clientId === clientId),
    workoutLogs,
    prCount,
    food: db.foodEntries.filter((f) => f.clientId === clientId),
    targets: db.macroTargets.find((t) => t.clientId === clientId) ?? null,
    steps,
    habitLogs: db.habitLogs.filter((l) => l.clientId === clientId),
    pillarLogs: db.pillarLogs.filter((l) => l.clientId === clientId),
  };
}

/** Mind-pillar history: the three default Mind items ticked most days (by diligence), today partly done. */
function seedMindChecks(db: MockDb, clientId: string, todayISO: string, rand: () => number, diligence: number) {
  db.pillarLogs = db.pillarLogs.filter((l) => l.clientId !== clientId);
  const ids = ['p-bible', 'p-journal', 'p-nophone'];
  for (let i = 42; i >= 0; i--) {
    const date = addDays(todayISO, -i);
    const done = i === 0 ? (clientId === DEFAULT_CLIENT_ID ? ['p-bible'] : []) : ids.filter(() => rand() < diligence);
    if (done.length) db.pillarLogs.push({ clientId, date, done });
  }
}

/**
 * Game profiles for every client: default checklist, seeded Mind history, and a starting XP
 * balance chosen so each client lands on their demo level today.
 */
export function seedGame(db: MockDb, todayISO: string, rand: () => number) {
  db.gameProfiles ??= [];
  db.pillarLogs ??= [];
  const clients = [...new Set([...db.habitLogs, ...db.workoutLogs, ...db.runLogs].map((x) => x.clientId))];
  for (const clientId of clients) {
    if (db.gameProfiles.some((p) => p.clientId === clientId)) continue;
    const dil = clientId === DEFAULT_CLIENT_ID ? 0.85 : clientId === 'client-leo' ? 0.3 : clientId === 'client-priya' ? 0.5 : 0.7;
    seedMindChecks(db, clientId, todayISO, rand, dil);
    const profile = newProfile(clientId);
    db.gameProfiles.push(profile);
    const derived = gameState(xpInputFor(db, clientId), todayISO).summary.pillars;
    const [lvl, into] = DEMO_LEVEL[clientId] ?? [8, 500];
    const target = xpAtLevel(lvl) + into;
    const earned = derived.reduce((n, p) => n + p.xp, 0);
    // spread the missing XP by share; keep the exact total
    const missing = Math.max(0, target - earned);
    let given = 0;
    PILLARS.forEach((p, i) => {
      const v = i === PILLARS.length - 1 ? missing - given : Math.round(missing * SHARE[p]);
      profile.baseXp[p] = v;
      given += v;
    });
  }
}
