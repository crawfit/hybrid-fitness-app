import type {
  AppNotification,
  AssignedRun,
  AssignedWorkout,
  Challenge,
  CheckIn,
  ClientSummary,
  DailyMetrics,
  Exercise,
  FoodEntry,
  FoodItem,
  Habit,
  HabitLog,
  ISODate,
  LeaderboardEntry,
  LeaderboardPeriod,
  MacroTargets,
  Program,
  RoutineFolder,
  RunLog,
  GameProfile,
  GameState,
  PillarLog,
  XpEvent,
  RunPlan,
  SavedMeal,
  Session,
  Settings,
  User,
  WorkoutLog,
  WorkoutTemplate,
} from './types';

/**
 * The single data-access contract for the app.
 *
 * Screens never talk to a backend directly — they call these methods through
 * `useRepo()` / `useQuery()` (src/state). Two implementations exist:
 *   - MockRepository     (src/data/mock)      — default, no keys, persisted locally
 *   - SupabaseRepository (src/data/supabase)  — enabled with EXPO_PUBLIC_DATA_BACKEND=supabase
 *
 * Rules:
 *   - Every method is async, even when the mock could be sync.
 *   - Methods return domain types from ./types, never raw rows.
 *   - Derived numbers (points, flags, streaks) are computed with the pure
 *     helpers in src/lib so both implementations agree.
 */
export interface Repository {
  // auth
  getSession(): Promise<Session | null>;
  signIn(userId: string): Promise<Session>; // mock: pick a demo user. supabase: magic link / password.
  signOut(): Promise<void>;
  listDemoUsers(): Promise<User[]>;

  // users
  getUser(id: string): Promise<User | null>;
  listClients(coachId: string): Promise<User[]>;

  // challenge & habits
  getChallenge(clientId: string): Promise<Challenge | null>;
  getHabits(clientId: string): Promise<Habit[]>;
  listHabitLogs(clientId: string, from: ISODate, to: ISODate): Promise<HabitLog[]>;
  toggleHabit(clientId: string, date: ISODate, habitId: string): Promise<HabitLog>;

  // strength
  listExercises(): Promise<Exercise[]>;
  createExercise(e: Exercise): Promise<Exercise>;
  listTemplates(): Promise<WorkoutTemplate[]>;
  getTemplate(id: string): Promise<WorkoutTemplate | null>;
  listPrograms(): Promise<Program[]>;
  /** Client-built routines + folders (coach templates come from listTemplates). */
  listRoutines(ownerId: string): Promise<WorkoutTemplate[]>;
  saveRoutine(r: WorkoutTemplate): Promise<WorkoutTemplate>;
  deleteRoutine(id: string): Promise<void>;
  listRoutineFolders(ownerId: string): Promise<RoutineFolder[]>;
  saveRoutineFolder(f: RoutineFolder): Promise<RoutineFolder>;
  /** Deletes the folder; its routines move to "My Routines". */
  deleteRoutineFolder(id: string): Promise<void>;
  listAssignedWorkouts(clientId: string, from: ISODate, to: ISODate): Promise<AssignedWorkout[]>;
  getAssignedWorkout(id: string): Promise<AssignedWorkout | null>;
  listWorkoutLogs(clientId: string): Promise<WorkoutLog[]>;
  getWorkoutLog(id: string): Promise<WorkoutLog | null>;
  saveWorkoutLog(log: WorkoutLog): Promise<WorkoutLog>;
  deleteWorkoutLog(id: string): Promise<void>;

  // game: levels, pillars, XP
  /** starting XP, the pillar checklist and chosen title (created on first read) */
  getGameProfile(clientId: string): Promise<GameProfile>;
  saveGameProfile(p: GameProfile): Promise<GameProfile>;
  listPillarLogs(clientId: string, from: ISODate, to: ISODate): Promise<PillarLog[]>;
  /** ticks / unticks a manual checklist item (challenge-mirrored items go through toggleHabit) */
  togglePillarHabit(clientId: string, date: ISODate, habitId: string): Promise<PillarLog>;
  /** levels, pillar scores, streak and the day's checklist, derived from the client's data (lib/xp.ts) */
  getGameState(clientId: string, date: ISODate): Promise<GameState>;
  /** XP events per day in [from, to] (history, feeds) */
  listXpEvents(clientId: string, from: ISODate, to: ISODate): Promise<XpEvent[]>;

  // running
  listAssignedRuns(clientId: string, from: ISODate, to: ISODate): Promise<AssignedRun[]>;
  /** the client's current run plan (Runna-style block: name, start date, weeks) */
  getRunPlan(clientId: string): Promise<RunPlan | null>;
  getAssignedRun(id: string): Promise<AssignedRun | null>;
  getRunLog(id: string): Promise<RunLog | null>;
  listRunLogs(clientId: string): Promise<RunLog[]>;
  /** splits / HR may come from an import later (RunLog.source = 'apple_health' | 'strava'); same shape as manual logs */
  saveRunLog(log: RunLog): Promise<RunLog>;

  // nutrition
  getMacroTargets(clientId: string): Promise<MacroTargets | null>;
  setMacroTargets(targets: MacroTargets): Promise<MacroTargets>;
  listFoodEntries(clientId: string, from: ISODate, to: ISODate): Promise<FoodEntry[]>;
  addFoodEntry(entry: FoodEntry): Promise<FoodEntry>;
  removeFoodEntry(id: string): Promise<void>;
  updateFoodEntry(entry: FoodEntry): Promise<FoodEntry>;
  /** favourites store a food snapshot so branded (OFF) foods work offline */
  listFavoriteFoods(clientId: string): Promise<FoodItem[]>;
  setFavoriteFood(clientId: string, food: FoodItem, on: boolean): Promise<void>;
  listCustomFoods(clientId: string): Promise<FoodItem[]>;
  saveCustomFood(clientId: string, food: FoodItem): Promise<FoodItem>;
  deleteCustomFood(id: string): Promise<void>;
  listSavedMeals(clientId: string): Promise<SavedMeal[]>;
  saveSavedMeal(meal: SavedMeal): Promise<SavedMeal>;
  deleteSavedMeal(id: string): Promise<void>;

  // body & check-ins
  listDailyMetrics(clientId: string, from: ISODate, to: ISODate): Promise<DailyMetrics[]>;
  upsertDailyMetrics(m: DailyMetrics): Promise<DailyMetrics>;
  listCheckIns(clientId: string): Promise<CheckIn[]>;
  submitCheckIn(c: CheckIn): Promise<CheckIn>;

  // notifications & settings
  listNotifications(userId: string): Promise<AppNotification[]>;
  markNotificationsRead(userId: string): Promise<void>;
  getSettings(userId: string): Promise<Settings>;
  updateSettings(userId: string, patch: Partial<Settings>): Promise<Settings>;

  // leaderboard
  getLeaderboard(viewerId: string, period: LeaderboardPeriod): Promise<LeaderboardEntry[]>;

  // coach
  listClientSummaries(coachId: string): Promise<ClientSummary[]>;
  assignProgram(clientId: string, programId: string, startDate: ISODate): Promise<number>;
  assignWorkout(a: AssignedWorkout): Promise<AssignedWorkout>;
  assignRun(a: AssignedRun): Promise<AssignedRun>;
  removeAssignedRun(id: string): Promise<void>;

  // dev
  resetDemoData(): Promise<void>;
}
