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

export type RunType = 'easy' | 'threshold' | 'long' | 'intervals' | 'race';

export interface AssignedRun {
  id: string;
  clientId: string;
  date: ISODate;
  type: RunType;
  targetKm: number;
  /** target pace in seconds per km */
  targetPaceSec?: number;
  notes?: string;
  completedRunId?: string;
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
  notes?: string;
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
