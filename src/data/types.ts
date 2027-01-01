/**
 * Domain model. These types are backend-agnostic: the mock repository and the
 * Supabase repository both return exactly these shapes. Column names in
 * supabase/schema.sql are the snake_case equivalents of these fields.
 *
 * Dates are ISO day strings ("YYYY-MM-DD") unless a field ends in `At`
 * (full ISO timestamp).
 */

export type ISODate = string;
export type Role = 'client' | 'coach';

export interface User {
  id: string;
  name: string;
  role: Role;
  coachId?: string;
  avatarColor: string;
  goal?: string;
  startWeightKg?: number;
}

export interface Session {
  userId: string;
  role: Role;
}

// ---------- Challenge & habits ----------

export interface Challenge {
  clientId: string;
  name: string; // e.g. "ALL-IN"
  startDate: ISODate;
  lengthDays: number;
}

export interface Habit {
  id: string;
  label: string;
  icon: string; // Ionicons name
}

export interface HabitLog {
  clientId: string;
  date: ISODate;
  completed: string[]; // habit ids
}

// ---------- Strength ----------

/** How an exercise is logged: weight × reps, reps only (bodyweight), or time. */
export type ExerciseKind = 'weight_reps' | 'reps_only' | 'duration';

export interface Exercise {
  id: string;
  name: string;
  /** primary muscle group, e.g. "Chest", "Upper Back", "Full Body" */
  muscle: string;
  equipment: string; // "Barbell", "Dumbbell", "Cable", "Machine", "Bodyweight", …
  kind: ExerciseKind;
  custom?: boolean;
}

export interface TemplateExercise {
  exerciseId: string;
  sets: number;
  reps: string; // "8-10", "5", "AMRAP"
  targetRpe?: number;
  /** Rest after a set of this exercise. 0 = rest timer off. */
  restSec: number;
  /** Exercises sharing a group letter are performed as a superset. */
  supersetGroup?: string;
  /** Add a drop set after the final working set. */
  dropSet?: boolean;
  notes?: string;
  /** Per-set plan (user-built routines). When present it replaces sets/reps/dropSet. */
  setPlan?: PlannedSet[];
}

export interface PlannedSet {
  type: SetType;
  weightKg?: number;
  reps?: string; // "8" or "8-12"
  durationSec?: number;
}

/**
 * A routine. Coach templates have no ownerId; client-built routines have
 * ownerId = the client and an optional folderId (null = "My Routines").
 */
export interface WorkoutTemplate {
  id: string;
  name: string;
  focus: string;
  estMinutes: number;
  exercises: TemplateExercise[];
  ownerId?: string;
  folderId?: string | null;
  updatedAt?: string;
}

export interface RoutineFolder {
  id: string;
  ownerId: string;
  name: string;
  createdAt: string;
}

export interface Program {
  id: string;
  name: string;
  description: string;
  weeks: number;
  /** weekday (0 = Sun) -> template id */
  schedule: Record<number, string>;
}

export interface AssignedWorkout {
  id: string;
  clientId: string;
  date: ISODate;
  templateId: string;
  programId?: string;
  completedLogId?: string;
}

export type SetType = 'normal' | 'warmup' | 'drop' | 'failure';

export interface SetLog {
  id: string;
  type: SetType;
  weightKg: number;
  reps: number;
  /** duration exercises only */
  durationSec?: number;
  rpe?: number;
  done: boolean;
}

export interface ExerciseLog {
  exerciseId: string;
  supersetGroup?: string;
  /** session note for this exercise */
  note?: string;
  sets: SetLog[];
}

export interface WorkoutLog {
  id: string;
  clientId: string;
  assignedId?: string;
  templateId?: string;
  name: string;
  date: ISODate;
  startedAt: string;
  durationSec: number;
  exercises: ExerciseLog[];
  notes?: string;
}

export type PRKind = 'weight' | 'e1rm' | 'volume' | 'reps' | 'duration';

export interface PersonalRecord {
  exerciseId: string;
  setId: string;
  kind: PRKind;
  value: number;
  previous: number;
  /** e.g. "Heaviest Weight - 55 kg" */
  label: string;
}

// ---------- Running ----------

export type RunType = 'easy' | 'threshold' | 'tempo' | 'intervals' | 'long' | 'race';

/** How hard a step is (drives the Runna-style step colours). */
export type RunIntensity = 'recovery' | 'easy' | 'steady' | 'tempo' | 'threshold' | 'interval';

/** One block of a structured run: a distance OR a duration, at a target pace (or range). */
export interface RunStep {
  id: string;
  kind: 'warmup' | 'run' | 'interval' | 'recovery' | 'cooldown';
  intensity: RunIntensity;
  /** e.g. "Warm-up", "Rep", "Jog" — defaults from `kind` */
  label?: string;
  distanceM?: number;
  durationSec?: number;
  /** target pace in seconds per km (the fast end of a range) */
  paceSec?: number;
  /** slow end of a pace range, seconds per km */
  paceMaxSec?: number;
}

/** `times` × the inner steps, e.g. 6 × (800 m @ 3:45 + 90 s jog). */
export interface RunRepeat {
  id: string;
  kind: 'repeat';
  times: number;
  steps: RunStep[];
}

export type RunWorkoutItem = RunStep | RunRepeat;

/** A coach's run plan (Runna-style block, e.g. "Sub-50 10K", 12 weeks). Sessions point at it via `planId`. */
export interface RunPlan {
  id: string;
  clientId: string;
  name: string;
  goal?: string;
  startDate: ISODate; // Monday of week 1
  weeks: number;
  /** non-running days shown in the week view, by weekday (0 Sun … 6 Sat), e.g. { 3: 'Hyrox' } */
  otherDays?: Record<number, string>;
  /** mock only: version of the generated demo plan */
  seedVersion?: number;
}

/** A planned run session (coach-assigned, optionally part of a plan). */
export interface AssignedRun {
  id: string;
  clientId: string;
  date: ISODate;
  type: RunType;
  targetKm: number;
  /** target pace in seconds per km (fast end of the range) */
  targetPaceSec?: number;
  /** slow end of the target pace range, seconds per km */
  targetPaceMaxSec?: number;
  notes?: string;
  completedRunId?: string;
  planId?: string;
  /** 1-based plan week */
  week?: number;
  /** e.g. "CV intervals", "Long run" */
  title?: string;
  /** structured workout; absent → one step at targetKm / targetPace */
  steps?: RunWorkoutItem[];
}

/** Where a completed run came from. Manual today; Apple Health / Strava imports are the next phase. */
export type RunSource = 'manual' | 'apple_health' | 'strava' | 'garmin';

/** One split (normally a whole km; the last may be partial). */
export interface RunSplit {
  /** 1-based */
  index: number;
  distanceM: number;
  durationSec: number;
  avgHr?: number;
  /** metres climbed in this split (imports) */
  elevationM?: number;
}

/**
 * A watch lap = one workout step as recorded (Apple Watch custom workouts lap per step).
 * `stepId` + `rep` tie it to the planned step, so reps are judged against their own target.
 */
export interface RunLap extends RunSplit {
  stepId?: string;
  /** 1-based repeat number for steps inside a repeat block */
  rep?: number;
}

export interface RunLog {
  id: string;
  clientId: string;
  assignedId?: string;
  date: ISODate;
  type: RunType;
  distanceKm: number;
  durationSec: number;
  avgHr?: number;
  maxHr?: number;
  notes?: string;
  /** per-km splits (manual entry now; device imports later) */
  splits?: RunSplit[];
  /** per-step laps (intervals / threshold reps); same shape an Apple Health workout's segments map to */
  laps?: RunLap[];
  source?: RunSource;
  /** id in the source system (HealthKit workout UUID, Strava activity id) for de-duplicating imports */
  externalId?: string;
  /** ISO timestamp of the start, when known */
  startedAt?: string;
  elevationGainM?: number;
  /** encoded route polyline from an import; the summary shows a placeholder until present */
  routePolyline?: string;
}

// ---------- Nutrition ----------

export interface MacroTargets {
  clientId: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  updatedAt: string;
}

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snacks';

/** Legacy seed-catalog food (src/data/mock/catalog.ts); the Food tab uses FoodItem. */
export interface Food {
  id: string;
  name: string;
  brand?: string;
  servingLabel: string; // "100 g", "1 scoop (30 g)"
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  source: 'mock' | 'custom';
}

/**
 * A logged item. kcal / macros are PER UNIT (one `portion`); totals = value × servings.
 */
export interface FoodEntry {
  id: string;
  clientId: string;
  date: ISODate;
  meal: Meal;
  name: string;
  servings: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG?: number;
  foodId?: string;
  brand?: string;
  /** human unit for one serving, e.g. "1 large egg" or "g" */
  portion?: string;
  /** grams in one serving (portion) */
  grams?: number;
  /** snapshot of the food so the entry can be re-logged / edited without a lookup */
  food?: FoodItem;
}

// ---------- Food database (Food tab v2) ----------

export interface Nutrients {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG?: number;
}

/** A human serving unit and its weight. Grams are always available as their own unit. */
export interface FoodPortion {
  label: string;
  grams: number;
}

/**
 * usda   — bundled common foods (src/data/food/common-foods.json, USDA FoodData Central values)
 * off    — Open Food Facts branded product
 * custom — user-created ("My Foods")
 * quick  — Quick Add (raw calories / macros)
 */
export type FoodSource = 'usda' | 'off' | 'custom' | 'quick';

export interface FoodItem {
  id: string;
  name: string;
  brand?: string;
  source: FoodSource;
  category?: string;
  barcode?: string;
  /** nutrients per 100 g */
  per100: Nutrients;
  /** human portions; the first is the default */
  portions: FoodPortion[];
  ownerId?: string;
}

export interface SavedMealItem {
  food: FoodItem;
  portion: FoodPortion;
  qty: number;
}

/** "My Foods" saved meal: a named group of foods logged together. */
export interface SavedMeal {
  id: string;
  ownerId: string;
  name: string;
  items: SavedMealItem[];
  createdAt: string;
}

// ---------- Body & check-ins ----------

export interface DailyMetrics {
  clientId: string;
  date: ISODate;
  steps?: number;
  weightKg?: number;
}

export interface CheckInAnswer {
  question: string;
  answer: string;
}

export interface CheckIn {
  id: string;
  clientId: string;
  date: ISODate;
  weightKg: number;
  photoCount: number;
  answers: CheckInAnswer[];
  coachReply?: string;
}

// ---------- Social / misc ----------

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  kind: 'coach' | 'workout' | 'habit' | 'checkin' | 'rank';
}

export interface Settings {
  userId: string;
  workoutReminders: boolean;
  habitReminders: boolean;
  checkInReminders: boolean;
  coachMessages: boolean;
  leaderboardUpdates: boolean;
  leaderboardOptOut: boolean;
  units: 'metric' | 'imperial';
}

export type LeaderboardPeriod = 'week' | 'all';

export interface PointsBreakdown {
  workouts: number;
  runs: number;
  habits: number;
  logging: number;
  streak: number;
}

export interface LeaderboardEntry {
  userId: string;
  name: string;
  avatarColor: string;
  points: number;
  breakdown: PointsBreakdown;
  rank: number;
  isMe: boolean;
}

export type ClientFlagKind = 'missed_workouts' | 'no_food_logs' | 'low_steps';

export interface ClientFlag {
  kind: ClientFlagKind;
  label: string;
}

export interface ClientSummary {
  user: User;
  challengeDay: number;
  challengeLength: number;
  streak: number;
  compliance7d: number; // 0..1 share of assigned sessions completed
  lastCheckIn?: ISODate;
  flags: ClientFlag[];
}

// ---------- Gamification (Aura-style levels, pillars, XP) ----------

/** The four pillars every day is scored on. */
export type Pillar = 'run' | 'lift' | 'fuel' | 'mind';

/** Checklist items that complete themselves from data already in the app. */
export type PillarAuto = 'planned_run' | 'steps' | 'workout' | 'protein' | 'meals';

/** One item in the daily pillar checklist. */
export interface PillarHabit {
  id: string;
  pillar: Pillar;
  label: string;
  /** XP for completing it (bonuses, e.g. target paces or PRs, come as separate events) */
  xp: number;
  /** completes itself from run / workout / food / step data */
  auto?: PillarAuto;
  /** mirrors an ALL-IN challenge habit (HabitLog), so ticking it here also counts for the challenge */
  challengeHabitId?: string;
  /** added by the client (can be deleted) */
  custom?: boolean;
  /** first day it is on the checklist (default: always), so a new habit doesn't lower past scores */
  addedOn?: ISODate;
  /** off the checklist from this day (kept in the profile so XP already earned stays) */
  removedOn?: ISODate;
}

/** A client's game state that isn't derived: starting XP, their checklist and chosen title. */
export interface GameProfile {
  clientId: string;
  /** XP carried in from before the tracked history, per pillar */
  baseXp: Record<Pillar, number>;
  habits: PillarHabit[];
  /** chosen title id (must be unlocked); default = highest unlocked */
  titleId?: string;
}

/** Manual pillar checks for one day (items not mirrored to a challenge habit). */
export interface PillarLog {
  clientId: string;
  date: ISODate;
  done: string[]; // PillarHabit ids
}

/**
 * XP earned for one thing on one day. Derived from the data (runs, workouts, food, steps,
 * checks) by lib/xp.ts, so the mock and a future SQL view agree; never stored by screens.
 */
export interface XpEvent {
  id: string;
  clientId: string;
  date: ISODate;
  pillar: Pillar;
  xp: number;
  label: string;
  /** the checklist item it belongs to, if any */
  habitId?: string;
  /** what it came from: a run log, workout log … */
  refId?: string;
  bonus?: boolean;
}

export interface LevelInfo {
  level: number;
  /** XP into the current level */
  into: number;
  /** XP the current level needs */
  need: number;
  total: number;
}

export type PillarItemState = 'done' | 'open' | 'na';

/** One checklist item on one day, as the data says. */
export interface PillarDayItem {
  habit: PillarHabit;
  /** what to show (a rest day relabels the workout item) */
  label: string;
  /** 'na' = nothing to do today (no planned run / workout) */
  state: PillarItemState;
  /** XP it gave that day (base + bonuses) */
  xp: number;
  /** where tapping goes instead of a manual tick */
  ref?: { kind: 'run' | 'workout'; id: string; logId?: string };
  /** progress text for auto items, e.g. "6,420 / 10,000" */
  detail?: string;
}

export interface PillarStat {
  pillar: Pillar;
  xp: number;
  level: LevelInfo;
  /** 0–100: share of this pillar's items done over the last 14 days */
  score: number;
}

export interface GameSummary {
  total: LevelInfo;
  title: { id: string; label: string; level: number };
  pillars: PillarStat[];
  streak: number;
  /** last 7 days, oldest first: did the day count for the streak? */
  week: { date: ISODate; hit: boolean }[];
  todayXp: number;
}

/** Everything the game screens need for a client on a day (computed through lib/xp.ts). */
export interface GameState {
  profile: GameProfile;
  summary: GameSummary;
  /** the day's checklist */
  items: PillarDayItem[];
  /** the day's XP events */
  events: XpEvent[];
  counts: { runs: number; lifts: number; daysLogged: number };
}
