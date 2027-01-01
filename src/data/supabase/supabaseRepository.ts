import type { SupabaseClient } from '@supabase/supabase-js';

import type { Repository } from '../repository';
import type {
  FoodEntry,
  HabitLog,
  ISODate,
  MacroTargets,
  RunLog,
  Session,
  Settings,
  User,
} from '../types';

/**
 * Supabase-backed Repository — STUB.
 *
 * The methods most screens hit first are implemented against the tables in
 * supabase/schema.sql so the wiring pattern is clear. Everything else throws
 * `NotImplemented` until it's ported. To switch on:
 *
 *   EXPO_PUBLIC_DATA_BACKEND=supabase
 *   EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
 *   EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon key>
 *
 * Mapping convention: snake_case columns <-> camelCase fields via the small
 * `toX` helpers below. Keep derived logic in src/lib (or SQL views) — never
 * in screens.
 */
class NotImplemented extends Error {
  constructor(method: string) {
    super(`SupabaseRepository.${method} is not implemented yet — set EXPO_PUBLIC_DATA_BACKEND=mock or port it.`);
  }
}

const todo = (m: string) => (): never => {
  throw new NotImplemented(m);
};

function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

type Row = Record<string, any>;

const toUser = (r: Row): User => ({
  id: r.id,
  name: r.full_name,
  role: r.role,
  coachId: r.coach_id ?? undefined,
  avatarColor: r.avatar_color ?? '#E10600',
  goal: r.goal ?? undefined,
  startWeightKg: r.start_weight_kg ?? undefined,
});

const toFood = (r: Row): FoodEntry => ({
  id: r.id,
  clientId: r.client_id,
  date: r.date,
  meal: r.meal,
  name: r.name,
  servings: Number(r.servings),
  kcal: Number(r.kcal),
  proteinG: Number(r.protein_g),
  carbsG: Number(r.carbs_g),
  fatG: Number(r.fat_g),
  foodId: r.food_id ?? undefined,
});

const toMacros = (r: Row): MacroTargets => ({
  clientId: r.client_id,
  kcal: r.kcal,
  proteinG: r.protein_g,
  carbsG: r.carbs_g,
  fatG: r.fat_g,
  updatedAt: r.updated_at,
});

const toRun = (r: Row): RunLog => ({
  id: r.id,
  clientId: r.client_id,
  assignedId: r.assigned_id ?? undefined,
  date: r.date,
  type: r.type,
  distanceKm: Number(r.distance_km),
  durationSec: r.duration_sec,
  avgHr: r.avg_hr ?? undefined,
  maxHr: r.max_hr ?? undefined,
  notes: r.notes ?? undefined,
  splits: r.splits ?? undefined,
  source: r.source ?? undefined,
  externalId: r.external_id ?? undefined,
  startedAt: r.started_at ?? undefined,
  elevationGainM: r.elevation_gain_m ?? undefined,
  routePolyline: r.route_polyline ?? undefined,
});

export class SupabaseRepository implements Repository {
  constructor(private sb: SupabaseClient) {}

  // ---- auth
  async getSession(): Promise<Session | null> {
    const { data } = await this.sb.auth.getSession();
    const uid = data.session?.user.id;
    if (!uid) return null;
    const profile = await this.getUser(uid);
    return profile ? { userId: uid, role: profile.role } : null;
  }
  async signIn(email: string): Promise<Session> {
    // Magic-link sign in; the session becomes available after the redirect.
    must(await this.sb.auth.signInWithOtp({ email }));
    throw new Error('Check your email for a sign-in link.');
  }
  async signOut() {
    await this.sb.auth.signOut();
  }
  listDemoUsers = async () => [] as User[];

  // ---- users
  async getUser(id: string) {
    const r = must(await this.sb.from('profiles').select('*').eq('id', id).maybeSingle());
    return r ? toUser(r) : null;
  }
  async listClients(coachId: string) {
    return must(await this.sb.from('profiles').select('*').eq('coach_id', coachId)).map(toUser);
  }

  // ---- habits
  getChallenge = todo('getChallenge');
  getHabits = todo('getHabits');
  async listHabitLogs(clientId: string, from: ISODate, to: ISODate): Promise<HabitLog[]> {
    const rows = must(await this.sb.from('habit_logs').select('*').eq('client_id', clientId).gte('date', from).lte('date', to));
    return rows.map((r: Row) => ({ clientId: r.client_id, date: r.date, completed: r.completed ?? [] }));
  }
  toggleHabit = todo('toggleHabit'); // implement as an RPC: toggle_habit(client_id, date, habit_id)

  // ---- strength
  listExercises = todo('listExercises');
  createExercise = todo('createExercise');
  listTemplates = todo('listTemplates');
  getTemplate = todo('getTemplate');
  listPrograms = todo('listPrograms');
  listRoutines = todo('listRoutines');
  saveRoutine = todo('saveRoutine');
  deleteRoutine = todo('deleteRoutine');
  listRoutineFolders = todo('listRoutineFolders');
  saveRoutineFolder = todo('saveRoutineFolder');
  deleteRoutineFolder = todo('deleteRoutineFolder');
  listAssignedWorkouts = todo('listAssignedWorkouts');
  getAssignedWorkout = todo('getAssignedWorkout');
  listWorkoutLogs = todo('listWorkoutLogs');
  getWorkoutLog = todo('getWorkoutLog');
  saveWorkoutLog = todo('saveWorkoutLog'); // store `exercises` as jsonb
  deleteWorkoutLog = todo('deleteWorkoutLog');

  // ---- game (XP is derived: port lib/xp.ts to a SQL view or an edge function)
  getGameProfile = todo('getGameProfile');
  saveGameProfile = todo('saveGameProfile');
  listPillarLogs = todo('listPillarLogs');
  togglePillarHabit = todo('togglePillarHabit');
  getGameState = todo('getGameState');
  listXpEvents = todo('listXpEvents');

  // ---- running
  listAssignedRuns = todo('listAssignedRuns'); // assigned_runs.steps is jsonb (RunWorkoutItem[])
  getRunPlan = todo('getRunPlan'); // run_plans where client_id = ? (latest start_date)
  getAssignedRun = todo('getAssignedRun');
  async getRunLog(id: string) {
    const { data, error } = await this.sb.from('run_logs').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data ? toRun(data) : null;
  }
  async listRunLogs(clientId: string) {
    return must(await this.sb.from('run_logs').select('*').eq('client_id', clientId).order('date', { ascending: false })).map(toRun);
  }
  async saveRunLog(log: RunLog) {
    const row = {
      id: log.id,
      client_id: log.clientId,
      assigned_id: log.assignedId ?? null,
      date: log.date,
      type: log.type,
      distance_km: log.distanceKm,
      duration_sec: log.durationSec,
      avg_hr: log.avgHr ?? null,
      max_hr: log.maxHr ?? null,
      notes: log.notes ?? null,
      splits: log.splits ?? null,
      source: log.source ?? 'manual',
      external_id: log.externalId ?? null,
      started_at: log.startedAt ?? null,
      elevation_gain_m: log.elevationGainM ?? null,
      route_polyline: log.routePolyline ?? null,
    };
    return toRun(must(await this.sb.from('run_logs').upsert(row).select().single()));
  }

  // ---- nutrition
  async getMacroTargets(clientId: string) {
    const r = must(await this.sb.from('macro_targets').select('*').eq('client_id', clientId).maybeSingle());
    return r ? toMacros(r) : null;
  }
  async setMacroTargets(t: MacroTargets) {
    const row = { client_id: t.clientId, kcal: t.kcal, protein_g: t.proteinG, carbs_g: t.carbsG, fat_g: t.fatG, updated_at: new Date().toISOString() };
    return toMacros(must(await this.sb.from('macro_targets').upsert(row).select().single()));
  }
  async listFoodEntries(clientId: string, from: ISODate, to: ISODate) {
    return must(await this.sb.from('food_entries').select('*').eq('client_id', clientId).gte('date', from).lte('date', to)).map(toFood);
  }
  async addFoodEntry(e: FoodEntry) {
    const row = {
      id: e.id,
      client_id: e.clientId,
      date: e.date,
      meal: e.meal,
      name: e.name,
      servings: e.servings,
      kcal: e.kcal,
      protein_g: e.proteinG,
      carbs_g: e.carbsG,
      fat_g: e.fatG,
      food_id: e.foodId ?? null,
    };
    return toFood(must(await this.sb.from('food_entries').insert(row).select().single()));
  }
  async removeFoodEntry(id: string) {
    must(await this.sb.from('food_entries').delete().eq('id', id));
  }
  updateFoodEntry = todo('updateFoodEntry');
  listFavoriteFoods = todo('listFavoriteFoods'); // table favorite_foods (client_id, food_id, food jsonb)
  setFavoriteFood = todo('setFavoriteFood');
  listCustomFoods = todo('listCustomFoods'); // table custom_foods
  saveCustomFood = todo('saveCustomFood');
  deleteCustomFood = todo('deleteCustomFood');
  listSavedMeals = todo('listSavedMeals'); // table saved_meals (items jsonb)
  saveSavedMeal = todo('saveSavedMeal');
  deleteSavedMeal = todo('deleteSavedMeal');

  // ---- body
  listDailyMetrics = todo('listDailyMetrics');
  upsertDailyMetrics = todo('upsertDailyMetrics');
  listCheckIns = todo('listCheckIns');
  submitCheckIn = todo('submitCheckIn'); // photos -> Supabase Storage bucket "checkin-photos"

  // ---- notifications & settings
  listNotifications = todo('listNotifications');
  markNotificationsRead = todo('markNotificationsRead');
  async getSettings(userId: string): Promise<Settings> {
    const r = must<Row | null>(await this.sb.from('settings').select('*').eq('user_id', userId).maybeSingle());
    return {
      userId,
      workoutReminders: r?.workout_reminders ?? true,
      habitReminders: r?.habit_reminders ?? true,
      checkInReminders: r?.checkin_reminders ?? true,
      coachMessages: r?.coach_messages ?? true,
      leaderboardUpdates: r?.leaderboard_updates ?? true,
      leaderboardOptOut: r?.leaderboard_opt_out ?? false,
      units: r?.units ?? 'metric',
    };
  }
  updateSettings = todo('updateSettings');

  // ---- leaderboard: back with a SQL view `leaderboard_weekly` / `leaderboard_all`
  getLeaderboard = todo('getLeaderboard');

  // ---- coach
  listClientSummaries = todo('listClientSummaries');
  assignProgram = todo('assignProgram');
  assignWorkout = todo('assignWorkout');
  assignRun = todo('assignRun');
  removeAssignedRun = todo('removeAssignedRun');

  async resetDemoData() {
    /* no-op on a real backend */
  }
}
