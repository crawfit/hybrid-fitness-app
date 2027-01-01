import AsyncStorage from '@react-native-async-storage/async-storage';

import { addDays, startOfWeek, today, weekday } from '@/lib/dates';
import { challengeDay, compliance, computeFlags, computePoints, computeStreak } from '@/lib/scoring';
import type { Repository } from '../repository';
import type {
  AppNotification,
  AssignedRun,
  AssignedWorkout,
  ClientSummary,
  ISODate,
  LeaderboardEntry,
  LeaderboardPeriod,
  Settings,
} from '../types';
import { COACH_ID, DEFAULT_CLIENT_ID, EXERCISES, HABITS, PROGRAMS, TEMPLATES, USERS } from './catalog';
import { dayItems, deriveXpEvents, gameState } from '@/lib/xp';
import { newProfile, seedGame, xpInputFor } from './game';
import { applyRunPlan, PLAN_SEED_VERSION } from './runPlan';
import { buildSeed, DB_VERSION, prng, type MockDb } from './seed';

const STORAGE_KEY = 'hybrid-fitness/mock-db';
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const inRange = (d: ISODate, from: ISODate, to: ISODate) => d >= from && d <= to;

/**
 * Local, key-free implementation of Repository.
 * State lives in memory and is persisted to AsyncStorage (localStorage on web).
 * Returned objects are deep copies so callers can't mutate the store.
 */
/**
 * Seed v5 could pick the same food twice for one meal (e.g. two "Lean beef mince 5%" at lunch).
 * Drops the repeat from stored demo data without reseeding; only seeded ids
 * (fe-<client>-<date>-<meal>-<n>) are touched, never entries the user logged or copied.
 */
function dedupeSeededFood(db: MockDb): boolean {
  const seeded = /^fe-.+-\d{4}-\d{2}-\d{2}-(breakfast|lunch|dinner|snacks)-\d+$/;
  const seen = new Set<string>();
  const before = db.foodEntries.length;
  db.foodEntries = db.foodEntries.filter((e) => {
    if (!seeded.test(e.id)) return true;
    const key = `${e.clientId}|${e.date}|${e.meal}|${e.foodId ?? e.name}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return db.foodEntries.length !== before;
}

/**
 * Stored v5 data predates run plans: give Jordan the Runna-style plan in place (only seeded
 * runs are replaced; runs the user logged keep their ids and stay).
 */
function addRunPlan(db: MockDb): boolean {
  db.runPlans ??= [];
  if (db.runPlans.some((p) => p.clientId === DEFAULT_CLIENT_ID && p.seedVersion === PLAN_SEED_VERSION)) return false;
  applyRunPlan(db, DEFAULT_CLIENT_ID, db.seededOn, prng(Number(db.seededOn.replace(/-/g, '')) + 7));
  return true;
}

/** Stored v5 data predates gamification: seed game profiles and Mind history in place. */
function addGame(db: MockDb): boolean {
  if (db.gameProfiles?.length) return false;
  seedGame(db, today(), prng(Number(db.seededOn.replace(/-/g, '')) + 11));
  return true;
}

/**
 * Runs a food / steps write, then mirrors a changed data-driven item (protein, steps) onto its
 * challenge habit, the way saving a workout ticks "train". Ticks made by hand are left alone.
 */
function withChallengeSync(db: MockDb, clientId: string, date: ISODate, write: () => void) {
  const hits = () => {
    const noTicks = { ...xpInputFor(db, clientId), habitLogs: [], pillarLogs: [] };
    return dayItems(noTicks, date).items.filter((i) => i.habit.challengeHabitId && i.habit.auto);
  };
  const before = new Map(hits().map((i) => [i.habit.id, i.state]));
  write();
  for (const i of hits()) {
    const id = i.habit.challengeHabitId!;
    if (before.get(i.habit.id) === i.state) continue;
    let log = db.habitLogs.find((l) => l.clientId === clientId && l.date === date);
    if (!log) db.habitLogs.push((log = { clientId, date, completed: [] }));
    log.completed = log.completed.filter((x) => x !== id);
    if (i.state === 'done') log.completed.push(id);
  }
}

export class MockRepository implements Repository {
  private db: MockDb | null = null;
  private loading: Promise<MockDb> | null = null;

  private async load(): Promise<MockDb> {
    if (this.db) return this.db;
    if (!this.loading) {
      this.loading = (async () => {
        try {
          const raw = await AsyncStorage.getItem(STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as MockDb;
            // Re-seed when the schema changes or the data is >3 days stale, keeping the session.
            const stale = parsed.seededOn < addDays(today(), -3);
            if (parsed.version === DB_VERSION && !stale) {
              this.db = parsed;
              const fixed = dedupeSeededFood(parsed);
              const planned = addRunPlan(parsed);
              if (addGame(parsed) || planned || fixed) await this.save();
              return parsed;
            }
            const fresh = buildSeed();
            fresh.session = parsed.session ?? null;
            return (this.db = fresh);
          }
        } catch {
          // fall through to a fresh seed
        }
        return (this.db = buildSeed());
      })();
    }
    return this.loading;
  }

  private async save() {
    if (!this.db) return;
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(this.db));
    } catch {
      // storage unavailable (private mode etc.) — keep running in memory
    }
  }

  // ---------------- auth ----------------
  async getSession() {
    return clone((await this.load()).session);
  }
  async signIn(userId: string) {
    const db = await this.load();
    const user = USERS.find((u) => u.id === userId);
    if (!user) throw new Error('Unknown user');
    db.session = { userId, role: user.role };
    await this.save();
    return clone(db.session);
  }
  async signOut() {
    const db = await this.load();
    db.session = null;
    await this.save();
  }
  async listDemoUsers() {
    return clone(USERS);
  }

  // ---------------- users ----------------
  async getUser(id: string) {
    return clone(USERS.find((u) => u.id === id) ?? null);
  }
  async listClients(coachId: string) {
    return clone(USERS.filter((u) => u.role === 'client' && u.coachId === coachId));
  }

  // ---------------- habits ----------------
  async getChallenge(clientId: string) {
    return clone((await this.load()).challenges.find((c) => c.clientId === clientId) ?? null);
  }
  async getHabits() {
    return clone(HABITS);
  }
  async listHabitLogs(clientId: string, from: ISODate, to: ISODate) {
    const db = await this.load();
    return clone(db.habitLogs.filter((l) => l.clientId === clientId && inRange(l.date, from, to)));
  }
  async toggleHabit(clientId: string, date: ISODate, habitId: string) {
    const db = await this.load();
    let log = db.habitLogs.find((l) => l.clientId === clientId && l.date === date);
    if (!log) {
      log = { clientId, date, completed: [] };
      db.habitLogs.push(log);
    }
    log.completed = log.completed.includes(habitId)
      ? log.completed.filter((h) => h !== habitId)
      : [...log.completed, habitId];
    await this.save();
    return clone(log);
  }

  // ---------------- game ----------------
  async getGameProfile(clientId: string) {
    const db = await this.load();
    let p = db.gameProfiles.find((x) => x.clientId === clientId);
    if (!p) {
      p = newProfile(clientId);
      db.gameProfiles.push(p);
    }
    return clone(p);
  }
  async saveGameProfile(p: import('../types').GameProfile) {
    const db = await this.load();
    db.gameProfiles = db.gameProfiles.filter((x) => x.clientId !== p.clientId);
    db.gameProfiles.push(clone(p));
    await this.save();
    return clone(p);
  }
  async listPillarLogs(clientId: string, from: ISODate, to: ISODate) {
    const db = await this.load();
    return clone(db.pillarLogs.filter((l) => l.clientId === clientId && inRange(l.date, from, to)));
  }
  async togglePillarHabit(clientId: string, date: ISODate, habitId: string) {
    const db = await this.load();
    let log = db.pillarLogs.find((l) => l.clientId === clientId && l.date === date);
    if (!log) {
      log = { clientId, date, done: [] };
      db.pillarLogs.push(log);
    }
    log.done = log.done.includes(habitId) ? log.done.filter((x) => x !== habitId) : [...log.done, habitId];
    await this.save();
    return clone(log);
  }
  async getGameState(clientId: string, date: ISODate) {
    return clone(gameState(xpInputFor(await this.load(), clientId), date));
  }
  async listXpEvents(clientId: string, from: ISODate, to: ISODate) {
    return clone(deriveXpEvents(xpInputFor(await this.load(), clientId), from, to));
  }

  // ---------------- strength ----------------
  async listExercises() {
    const db = await this.load();
    return clone([...EXERCISES, ...(db.customExercises ?? [])]);
  }
  async createExercise(e: import('../types').Exercise) {
    const db = await this.load();
    db.customExercises = [...(db.customExercises ?? []), { ...e, custom: true }];
    await this.save();
    return clone({ ...e, custom: true });
  }
  async listTemplates() {
    return clone(TEMPLATES);
  }
  async getTemplate(id: string) {
    const db = await this.load();
    return clone(TEMPLATES.find((t) => t.id === id) ?? (db.routines ?? []).find((r) => r.id === id) ?? null);
  }
  async listRoutines(ownerId: string) {
    const db = await this.load();
    return clone((db.routines ?? []).filter((r) => r.ownerId === ownerId));
  }
  async saveRoutine(r: import('../types').WorkoutTemplate) {
    const db = await this.load();
    const saved = { ...r, updatedAt: new Date().toISOString() };
    db.routines = [...(db.routines ?? []).filter((x) => x.id !== r.id), saved];
    await this.save();
    return clone(saved);
  }
  async deleteRoutine(id: string) {
    const db = await this.load();
    db.routines = (db.routines ?? []).filter((x) => x.id !== id);
    await this.save();
  }
  async listRoutineFolders(ownerId: string) {
    const db = await this.load();
    return clone((db.routineFolders ?? []).filter((f) => f.ownerId === ownerId).sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
  }
  async saveRoutineFolder(f: import('../types').RoutineFolder) {
    const db = await this.load();
    db.routineFolders = [...(db.routineFolders ?? []).filter((x) => x.id !== f.id), f];
    await this.save();
    return clone(f);
  }
  async deleteRoutineFolder(id: string) {
    const db = await this.load();
    db.routineFolders = (db.routineFolders ?? []).filter((x) => x.id !== id);
    (db.routines ?? []).forEach((r) => {
      if (r.folderId === id) r.folderId = null;
    });
    await this.save();
  }
  async listPrograms() {
    return clone(PROGRAMS);
  }
  async listAssignedWorkouts(clientId: string, from: ISODate, to: ISODate) {
    const db = await this.load();
    return clone(
      db.assignedWorkouts
        .filter((a) => a.clientId === clientId && inRange(a.date, from, to))
        .sort((a, b) => a.date.localeCompare(b.date)),
    );
  }
  async getAssignedWorkout(id: string) {
    return clone((await this.load()).assignedWorkouts.find((a) => a.id === id) ?? null);
  }
  async listWorkoutLogs(clientId: string) {
    const db = await this.load();
    return clone(
      db.workoutLogs.filter((l) => l.clientId === clientId).sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
    );
  }
  async getWorkoutLog(id: string) {
    return clone((await this.load()).workoutLogs.find((l) => l.id === id) ?? null);
  }
  async saveWorkoutLog(log: import('../types').WorkoutLog) {
    const db = await this.load();
    db.workoutLogs = db.workoutLogs.filter((l) => l.id !== log.id);
    db.workoutLogs.push(clone(log));
    if (log.assignedId) {
      const a = db.assignedWorkouts.find((x) => x.id === log.assignedId);
      if (a) a.completedLogId = log.id;
    }
    // Logging a session ticks the "train" habit automatically.
    const hl = db.habitLogs.find((l) => l.clientId === log.clientId && l.date === log.date);
    if (hl && !hl.completed.includes('h-train')) hl.completed.push('h-train');
    if (!hl) db.habitLogs.push({ clientId: log.clientId, date: log.date, completed: ['h-train'] });
    await this.save();
    return clone(log);
  }

  async deleteWorkoutLog(id: string) {
    const db = await this.load();
    db.workoutLogs = db.workoutLogs.filter((l) => l.id !== id);
    db.assignedWorkouts.forEach((a) => {
      if (a.completedLogId === id) a.completedLogId = undefined;
    });
    await this.save();
  }

  // ---------------- running ----------------
  async listAssignedRuns(clientId: string, from: ISODate, to: ISODate) {
    const db = await this.load();
    return clone(
      db.assignedRuns
        .filter((a) => a.clientId === clientId && inRange(a.date, from, to))
        .sort((a, b) => a.date.localeCompare(b.date)),
    );
  }
  async getRunPlan(clientId: string) {
    const db = await this.load();
    const p = db.runPlans.find((x) => x.clientId === clientId);
    return p ? clone(p) : null;
  }
  async getAssignedRun(id: string) {
    const db = await this.load();
    const a = db.assignedRuns.find((x) => x.id === id);
    return a ? clone(a) : null;
  }
  async getRunLog(id: string) {
    const db = await this.load();
    const l = db.runLogs.find((x) => x.id === id);
    return l ? clone(l) : null;
  }
  async listRunLogs(clientId: string) {
    const db = await this.load();
    return clone(db.runLogs.filter((r) => r.clientId === clientId).sort((a, b) => b.date.localeCompare(a.date)));
  }
  async saveRunLog(log: import('../types').RunLog) {
    const db = await this.load();
    db.runLogs = db.runLogs.filter((r) => r.id !== log.id);
    db.runLogs.push(clone(log));
    if (log.assignedId) {
      const a = db.assignedRuns.find((x) => x.id === log.assignedId);
      if (a) a.completedRunId = log.id;
    }
    const hl = db.habitLogs.find((l) => l.clientId === log.clientId && l.date === log.date);
    if (hl && !hl.completed.includes('h-train')) hl.completed.push('h-train');
    if (!hl) db.habitLogs.push({ clientId: log.clientId, date: log.date, completed: ['h-train'] });
    await this.save();
    return clone(log);
  }

  // ---------------- nutrition ----------------
  async getMacroTargets(clientId: string) {
    return clone((await this.load()).macroTargets.find((m) => m.clientId === clientId) ?? null);
  }
  async setMacroTargets(t: import('../types').MacroTargets) {
    const db = await this.load();
    db.macroTargets = db.macroTargets.filter((m) => m.clientId !== t.clientId);
    db.macroTargets.push(clone(t));
    this.notify(db, t.clientId, 'Macros updated by AJ', `${t.kcal} kcal · ${t.proteinG}P / ${t.carbsG}C / ${t.fatG}F`, 'coach');
    await this.save();
    return clone(t);
  }
  async listFoodEntries(clientId: string, from: ISODate, to: ISODate) {
    const db = await this.load();
    return clone(db.foodEntries.filter((f) => f.clientId === clientId && inRange(f.date, from, to)));
  }
  async addFoodEntry(e: import('../types').FoodEntry) {
    const db = await this.load();
    withChallengeSync(db, e.clientId, e.date, () => db.foodEntries.push(clone(e)));
    await this.save();
    return clone(e);
  }
  async removeFoodEntry(id: string) {
    const db = await this.load();
    const gone = db.foodEntries.find((f) => f.id === id);
    if (!gone) return;
    withChallengeSync(db, gone.clientId, gone.date, () => {
      db.foodEntries = db.foodEntries.filter((f) => f.id !== id);
    });
    await this.save();
  }
  async updateFoodEntry(e: import('../types').FoodEntry) {
    const db = await this.load();
    withChallengeSync(db, e.clientId, e.date, () => {
      db.foodEntries = db.foodEntries.map((x) => (x.id === e.id ? clone(e) : x));
    });
    await this.save();
    return clone(e);
  }
  async listFavoriteFoods(clientId: string) {
    const db = await this.load();
    return clone(db.favoriteFoods.filter((f) => f.clientId === clientId).sort((a, b) => b.addedAt.localeCompare(a.addedAt)).map((f) => f.food));
  }
  async setFavoriteFood(clientId: string, food: import('../types').FoodItem, on: boolean) {
    const db = await this.load();
    db.favoriteFoods = db.favoriteFoods.filter((f) => !(f.clientId === clientId && f.food.id === food.id));
    if (on) db.favoriteFoods.push({ clientId, food: clone(food), addedAt: new Date().toISOString() });
    await this.save();
  }
  async listCustomFoods(clientId: string) {
    const db = await this.load();
    return clone(db.customFoods.filter((f) => f.ownerId === clientId));
  }
  async saveCustomFood(clientId: string, food: import('../types').FoodItem) {
    const db = await this.load();
    const f = { ...clone(food), ownerId: clientId, source: 'custom' as const };
    db.customFoods = [...db.customFoods.filter((x) => x.id !== f.id), f];
    await this.save();
    return clone(f);
  }
  async deleteCustomFood(id: string) {
    const db = await this.load();
    db.customFoods = db.customFoods.filter((f) => f.id !== id);
    db.favoriteFoods = db.favoriteFoods.filter((f) => f.food.id !== id);
    await this.save();
  }
  async listSavedMeals(clientId: string) {
    const db = await this.load();
    return clone(db.savedMeals.filter((m) => m.ownerId === clientId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }
  async saveSavedMeal(m: import('../types').SavedMeal) {
    const db = await this.load();
    db.savedMeals = [...db.savedMeals.filter((x) => x.id !== m.id), clone(m)];
    await this.save();
    return clone(m);
  }
  async deleteSavedMeal(id: string) {
    const db = await this.load();
    db.savedMeals = db.savedMeals.filter((m) => m.id !== id);
    await this.save();
  }

  // ---------------- body ----------------
  async listDailyMetrics(clientId: string, from: ISODate, to: ISODate) {
    const db = await this.load();
    return clone(
      db.metrics.filter((m) => m.clientId === clientId && inRange(m.date, from, to)).sort((a, b) => a.date.localeCompare(b.date)),
    );
  }
  async upsertDailyMetrics(m: import('../types').DailyMetrics) {
    const db = await this.load();
    const ex = db.metrics.find((x) => x.clientId === m.clientId && x.date === m.date);
    withChallengeSync(db, m.clientId, m.date, () => {
      if (ex) Object.assign(ex, m);
      else db.metrics.push(clone(m));
    });
    await this.save();
    return clone(ex ?? m);
  }
  async listCheckIns(clientId: string) {
    const db = await this.load();
    return clone(db.checkIns.filter((c) => c.clientId === clientId).sort((a, b) => b.date.localeCompare(a.date)));
  }
  async submitCheckIn(c: import('../types').CheckIn) {
    const db = await this.load();
    db.checkIns = db.checkIns.filter((x) => x.id !== c.id);
    db.checkIns.push(clone(c));
    await this.upsertDailyMetrics({ clientId: c.clientId, date: c.date, weightKg: c.weightKg });
    const name = USERS.find((u) => u.id === c.clientId)?.name ?? 'Client';
    this.notify(db, COACH_ID, `New check-in: ${name}`, `Weight ${c.weightKg} kg, ${c.photoCount} photos.`, 'checkin');
    await this.save();
    return clone(c);
  }

  // ---------------- notifications & settings ----------------
  private notify(db: MockDb, userId: string, title: string, body: string, kind: AppNotification['kind']) {
    db.notifications.push({ id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, userId, title, body, kind, read: false, createdAt: new Date().toISOString() });
  }
  async listNotifications(userId: string) {
    const db = await this.load();
    return clone(db.notifications.filter((n) => n.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }
  async markNotificationsRead(userId: string) {
    const db = await this.load();
    db.notifications.forEach((n) => {
      if (n.userId === userId) n.read = true;
    });
    await this.save();
  }
  async getSettings(userId: string): Promise<Settings> {
    const db = await this.load();
    let s = db.settings.find((x) => x.userId === userId);
    if (!s) {
      s = { userId, workoutReminders: true, habitReminders: true, checkInReminders: true, coachMessages: true, leaderboardUpdates: true, leaderboardOptOut: false, units: 'metric' };
      db.settings.push(s);
    }
    return clone(s);
  }
  async updateSettings(userId: string, patch: Partial<Settings>) {
    const db = await this.load();
    await this.getSettings(userId);
    const s = db.settings.find((x) => x.userId === userId)!;
    Object.assign(s, patch, { userId });
    await this.save();
    return clone(s);
  }

  // ---------------- leaderboard ----------------
  async getLeaderboard(viewerId: string, period: LeaderboardPeriod): Promise<LeaderboardEntry[]> {
    const db = await this.load();
    const t = today();
    const from = period === 'week' ? startOfWeek(t) : '0000-01-01';
    const rows = USERS.filter((u) => u.role === 'client')
      .filter((u) => !db.settings.find((s) => s.userId === u.id)?.leaderboardOptOut)
      .map((u) => {
        const within = <T extends { clientId: string; date: string }>(arr: T[]) => arr.filter((x) => x.clientId === u.id && x.date >= from && x.date <= t);
        const habitLogsAll = db.habitLogs.filter((l) => l.clientId === u.id);
        const { total, breakdown } = computePoints({
          workouts: within(db.workoutLogs),
          runs: within(db.runLogs),
          habitLogs: within(db.habitLogs),
          food: within(db.foodEntries),
          streak: computeStreak(habitLogsAll, t),
        });
        return { userId: u.id, name: u.name, avatarColor: u.avatarColor, points: total, breakdown, rank: 0, isMe: u.id === viewerId };
      })
      .sort((a, b) => b.points - a.points);
    rows.forEach((r, i) => (r.rank = i + 1));
    return rows;
  }

  // ---------------- coach ----------------
  async listClientSummaries(coachId: string): Promise<ClientSummary[]> {
    const db = await this.load();
    const t = today();
    const from = addDays(t, -14);
    return USERS.filter((u) => u.role === 'client' && u.coachId === coachId).map((u) => {
      const own = <T extends { clientId: string }>(arr: T[]) => arr.filter((x) => x.clientId === u.id);
      const aw = own(db.assignedWorkouts).filter((a) => a.date >= from && a.date <= t);
      const ar = own(db.assignedRuns).filter((a) => a.date >= from && a.date <= t);
      const ch = db.challenges.find((c) => c.clientId === u.id);
      const day = ch ? challengeDay(ch, t) : 0;
      const lastCheckIn = own(db.checkIns).map((c) => c.date).sort().pop();
      return {
        user: clone(u),
        challengeDay: day,
        challengeLength: ch?.lengthDays ?? 0,
        streak: computeStreak(own(db.habitLogs), t),
        compliance7d: compliance(aw, ar, t),
        lastCheckIn,
        flags: computeFlags({ todayISO: t, assignedWorkouts: aw, assignedRuns: ar, food: own(db.foodEntries), metrics: own(db.metrics) }),
      };
    });
  }

  async assignProgram(clientId: string, programId: string, startDate: ISODate) {
    const db = await this.load();
    const program = PROGRAMS.find((p) => p.id === programId);
    if (!program) throw new Error('Unknown program');
    // Replace future, not-yet-completed assignments from startDate on.
    db.assignedWorkouts = db.assignedWorkouts.filter((a) => !(a.clientId === clientId && a.date >= startDate && !a.completedLogId));
    let n = 0;
    for (let i = 0; i < program.weeks * 7; i++) {
      const date = addDays(startDate, i);
      const tpl = program.schedule[weekday(date)];
      if (!tpl) continue;
      if (db.assignedWorkouts.some((a) => a.clientId === clientId && a.date === date)) continue;
      db.assignedWorkouts.push({ id: `aw-${clientId}-${date}-${programId}`, clientId, date, templateId: tpl, programId });
      n++;
    }
    this.notify(db, clientId, 'New program assigned', `${program.name} starts ${startDate}.`, 'workout');
    await this.save();
    return n;
  }
  async assignWorkout(a: AssignedWorkout) {
    const db = await this.load();
    db.assignedWorkouts = db.assignedWorkouts.filter((x) => x.id !== a.id);
    db.assignedWorkouts.push(clone(a));
    await this.save();
    return clone(a);
  }
  async assignRun(a: AssignedRun) {
    const db = await this.load();
    db.assignedRuns = db.assignedRuns.filter((x) => x.id !== a.id);
    db.assignedRuns.push(clone(a));
    this.notify(db, a.clientId, 'New run assigned', `${a.type} · ${a.targetKm} km on ${a.date}`, 'workout');
    await this.save();
    return clone(a);
  }
  async removeAssignedRun(id: string) {
    const db = await this.load();
    db.assignedRuns = db.assignedRuns.filter((x) => x.id !== id);
    await this.save();
  }

  async resetDemoData() {
    const session = (await this.load()).session;
    this.db = buildSeed();
    this.db.session = session;
    this.loading = Promise.resolve(this.db);
    await this.save();
  }
}
