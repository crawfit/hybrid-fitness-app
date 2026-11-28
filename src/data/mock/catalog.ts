import type { Exercise, Food, Habit, Program, User, WorkoutTemplate } from '../types';

export const COACH_ID = 'coach-aj';
export const DEFAULT_CLIENT_ID = 'client-jordan';

export const USERS: User[] = [
  { id: COACH_ID, name: 'AJ Craw', role: 'coach', avatarColor: '#E10600' },
  { id: DEFAULT_CLIENT_ID, name: 'Jordan Reeves', role: 'client', coachId: COACH_ID, avatarColor: '#FF6B35', goal: 'Sub-50 10k + 140 kg squat', startWeightKg: 86 },
  { id: 'client-maya', name: 'Maya Chen', role: 'client', coachId: COACH_ID, avatarColor: '#8B5CF6', goal: 'First half marathon', startWeightKg: 64 },
  { id: 'client-tom', name: 'Tom Okafor', role: 'client', coachId: COACH_ID, avatarColor: '#10B981', goal: 'Hyrox Pro', startWeightKg: 92 },
  { id: 'client-priya', name: 'Priya Shah', role: 'client', coachId: COACH_ID, avatarColor: '#F59E0B', goal: 'Lose 6 kg, keep strength', startWeightKg: 71 },
  { id: 'client-sam', name: 'Sam Walker', role: 'client', coachId: COACH_ID, avatarColor: '#3B82F6', goal: 'Marathon PB', startWeightKg: 78 },
  { id: 'client-leo', name: 'Leo Martins', role: 'client', coachId: COACH_ID, avatarColor: '#EC4899', goal: 'Recomp', startWeightKg: 83 },
];

export const HABITS: Habit[] = [
  { id: 'h-train', label: 'Train or run (as programmed)', icon: 'barbell' },
  { id: 'h-protein', label: 'Hit protein target', icon: 'nutrition' },
  { id: 'h-water', label: 'Drink 3 L water', icon: 'water' },
  { id: 'h-steps', label: '10,000 steps', icon: 'footsteps' },
  { id: 'h-sleep', label: '7+ hours sleep', icon: 'moon' },
];

export const EXERCISES: Exercise[] = [
  { id: 'ex-squat', name: 'Squat (Barbell)', muscle: 'Quadriceps', equipment: 'Barbell', kind: 'weight_reps' },
  { id: 'ex-rdl', name: 'Romanian Deadlift (Barbell)', muscle: 'Hamstrings', equipment: 'Barbell', kind: 'weight_reps' },
  { id: 'ex-split', name: 'Bulgarian Split Squat', muscle: 'Quadriceps', equipment: 'Dumbbell', kind: 'weight_reps' },
  { id: 'ex-calf', name: 'Standing Calf Raise (Machine)', muscle: 'Calves', equipment: 'Machine', kind: 'weight_reps' },
  { id: 'ex-legcurl', name: 'Seated Leg Curl (Machine)', muscle: 'Hamstrings', equipment: 'Machine', kind: 'weight_reps' },
  { id: 'ex-bench', name: 'Bench Press (Barbell)', muscle: 'Chest', equipment: 'Barbell', kind: 'weight_reps' },
  { id: 'ex-row', name: 'Chest Supported Row (Dumbbell)', muscle: 'Upper Back', equipment: 'Dumbbell', kind: 'weight_reps' },
  { id: 'ex-ohp', name: 'Overhead Press (Barbell)', muscle: 'Shoulders', equipment: 'Barbell', kind: 'weight_reps' },
  { id: 'ex-pullup', name: 'Pull Up (Weighted)', muscle: 'Lats', equipment: 'Bodyweight', kind: 'weight_reps' },
  { id: 'ex-lateral', name: 'Lateral Raise (Dumbbell)', muscle: 'Shoulders', equipment: 'Dumbbell', kind: 'weight_reps' },
  { id: 'ex-curl', name: 'Bicep Curl (Dumbbell)', muscle: 'Biceps', equipment: 'Dumbbell', kind: 'weight_reps' },
  { id: 'ex-pushdown', name: 'Triceps Pushdown (Cable)', muscle: 'Triceps', equipment: 'Cable', kind: 'weight_reps' },
  { id: 'ex-deadlift', name: 'Trap Bar Deadlift', muscle: 'Full Body', equipment: 'Trap Bar', kind: 'weight_reps' },
  { id: 'ex-incline', name: 'Incline Bench Press (Dumbbell)', muscle: 'Chest', equipment: 'Dumbbell', kind: 'weight_reps' },
  { id: 'ex-lunge', name: 'Walking Lunge (Dumbbell)', muscle: 'Quadriceps', equipment: 'Dumbbell', kind: 'weight_reps' },
  { id: 'ex-plank', name: 'Plank', muscle: 'Abdominals', equipment: 'Bodyweight', kind: 'duration' },
  { id: 'ex-chinup', name: 'Chin Up', muscle: 'Lats', equipment: 'Bodyweight', kind: 'reps_only' },
  { id: 'ex-pushup', name: 'Push Up', muscle: 'Chest', equipment: 'Bodyweight', kind: 'reps_only' },
  { id: 'ex-latpull', name: 'Lat Pulldown (Cable)', muscle: 'Lats', equipment: 'Cable', kind: 'weight_reps' },
  { id: 'ex-legpress', name: 'Leg Press (Machine)', muscle: 'Quadriceps', equipment: 'Machine', kind: 'weight_reps' },
  { id: 'ex-hipthrust', name: 'Hip Thrust (Barbell)', muscle: 'Glutes', equipment: 'Barbell', kind: 'weight_reps' },
  { id: 'ex-facepull', name: 'Face Pull (Cable)', muscle: 'Shoulders', equipment: 'Cable', kind: 'weight_reps' },
  { id: 'ex-dbrow', name: 'Dumbbell Row', muscle: 'Upper Back', equipment: 'Dumbbell', kind: 'weight_reps' },
  { id: 'ex-kbswing', name: 'Kettlebell Swing', muscle: 'Glutes', equipment: 'Kettlebell', kind: 'weight_reps' },
  { id: 'ex-wallball', name: 'Wall Ball', muscle: 'Full Body', equipment: 'Medicine Ball', kind: 'weight_reps' },
  { id: 'ex-farmer', name: "Farmer's Carry", muscle: 'Full Body', equipment: 'Kettlebell', kind: 'duration' },
  { id: 'ex-sledpush', name: 'Sled Push', muscle: 'Full Body', equipment: 'Sled', kind: 'duration' },
  { id: 'ex-hanging', name: 'Hanging Leg Raise', muscle: 'Abdominals', equipment: 'Bodyweight', kind: 'reps_only' },
];

/** Equipment choices for custom exercises. The picker filter only lists equipment actually in use. */
export const EQUIPMENT = ['Barbell', 'Dumbbell', 'Kettlebell', 'Cable', 'Machine', 'Bodyweight', 'Trap Bar', 'Medicine Ball', 'Sled', 'Other'];
export const MUSCLES = ['Chest', 'Upper Back', 'Lats', 'Shoulders', 'Biceps', 'Triceps', 'Quadriceps', 'Hamstrings', 'Glutes', 'Calves', 'Abdominals', 'Full Body'];

/** restSec 0 = rest timer off (used on the first movement of a superset). */
export const TEMPLATES: WorkoutTemplate[] = [
  {
    id: 'tpl-lower-a',
    name: 'Lower A — Strength',
    focus: 'Squat focus',
    estMinutes: 60,
    exercises: [
      { exerciseId: 'ex-squat', sets: 4, reps: '5', targetRpe: 8, restSec: 180, notes: 'Brace hard, sit between the hips, drive the floor away. Leave 2 reps in the tank.' },
      { exerciseId: 'ex-rdl', sets: 3, reps: '8', targetRpe: 7, restSec: 120, notes: 'Soft knees, push the hips back, bar stays on the legs.' },
      { exerciseId: 'ex-split', sets: 3, reps: '10', targetRpe: 8, restSec: 0, supersetGroup: 'A' },
      { exerciseId: 'ex-calf', sets: 3, reps: '12', targetRpe: 8, restSec: 75, supersetGroup: 'A' },
      { exerciseId: 'ex-legcurl', sets: 2, reps: '10-12', targetRpe: 9, restSec: 60, dropSet: true },
    ],
  },
  {
    id: 'tpl-upper-a',
    name: 'Upper A — Push/Pull',
    focus: 'Bench + rows',
    estMinutes: 55,
    exercises: [
      { exerciseId: 'ex-bench', sets: 4, reps: '6', targetRpe: 8, restSec: 150, notes: 'Control the movement and pause briefly at the chest before pressing.' },
      { exerciseId: 'ex-row', sets: 4, reps: '8-10', targetRpe: 8, restSec: 90 },
      { exerciseId: 'ex-ohp', sets: 3, reps: '8', targetRpe: 8, restSec: 90 },
      { exerciseId: 'ex-curl', sets: 3, reps: '10-12', targetRpe: 9, restSec: 0, supersetGroup: 'A' },
      { exerciseId: 'ex-pushdown', sets: 3, reps: '10-12', targetRpe: 9, restSec: 60, supersetGroup: 'A', dropSet: true },
      { exerciseId: 'ex-lateral', sets: 3, reps: '12-15', targetRpe: 9, restSec: 45, dropSet: true },
    ],
  },
  {
    id: 'tpl-full',
    name: 'Full Body — Power',
    focus: 'Hinge + pull',
    estMinutes: 50,
    exercises: [
      { exerciseId: 'ex-deadlift', sets: 4, reps: '4', targetRpe: 8, restSec: 180, notes: 'Explosive off the floor. Reset every rep.' },
      { exerciseId: 'ex-pullup', sets: 4, reps: '6', targetRpe: 8, restSec: 120 },
      { exerciseId: 'ex-incline', sets: 3, reps: '10', targetRpe: 8, restSec: 0, supersetGroup: 'A' },
      { exerciseId: 'ex-lunge', sets: 3, reps: '12', targetRpe: 8, restSec: 75, supersetGroup: 'A' },
      { exerciseId: 'ex-plank', sets: 3, reps: '45', restSec: 45 },
    ],
  },
];

export const PROGRAMS: Program[] = [
  {
    id: 'prog-hybrid-base',
    name: 'Hybrid Base (3 lift / 3 run)',
    description: 'Lower, upper, full body lifts with easy, threshold and long runs between.',
    weeks: 8,
    schedule: { 1: 'tpl-lower-a', 3: 'tpl-upper-a', 5: 'tpl-full' },
  },
  {
    id: 'prog-strength-bias',
    name: 'Strength Bias (4 lift)',
    description: 'Extra lower session for clients prioritising strength.',
    weeks: 6,
    schedule: { 1: 'tpl-lower-a', 2: 'tpl-upper-a', 4: 'tpl-lower-a', 5: 'tpl-full' },
  },
  {
    id: 'prog-run-bias',
    name: 'Run Bias (2 lift)',
    description: 'Maintenance lifting for race blocks.',
    weeks: 10,
    schedule: { 2: 'tpl-full', 5: 'tpl-upper-a' },
  },
];

/** Default weekly run pattern: weekday -> [type, km, pace sec/km]. */
export const RUN_PATTERN: Record<number, [import('../types').RunType, number, number]> = {
  2: ['easy', 6, 345],
  4: ['threshold', 8, 290],
  6: ['long', 14, 355],
};

/** Starting working weights (kg) for Jordan; other clients are scaled. */
export const BASE_WEIGHTS: Record<string, number> = {
  'ex-squat': 120,
  'ex-rdl': 100,
  'ex-split': 24,
  'ex-calf': 60,
  'ex-legcurl': 45,
  'ex-bench': 90,
  'ex-row': 32,
  'ex-ohp': 55,
  'ex-pullup': 15,
  'ex-lateral': 10,
  'ex-curl': 16,
  'ex-pushdown': 30,
  'ex-deadlift': 160,
  'ex-incline': 30,
  'ex-lunge': 20,
  'ex-plank': 0,
  'ex-chinup': 0,
};

export const FOODS: Food[] = [
  { id: 'f-oats', name: 'Rolled oats', servingLabel: '50 g', kcal: 190, proteinG: 6.5, carbsG: 32, fatG: 3.5, source: 'mock' },
  { id: 'f-whey', name: 'Whey protein', brand: 'Generic', servingLabel: '1 scoop (30 g)', kcal: 120, proteinG: 24, carbsG: 3, fatG: 1.5, source: 'mock' },
  { id: 'f-banana', name: 'Banana', servingLabel: '1 medium', kcal: 105, proteinG: 1.3, carbsG: 27, fatG: 0.4, source: 'mock' },
  { id: 'f-eggs', name: 'Whole eggs', servingLabel: '2 large', kcal: 144, proteinG: 12.6, carbsG: 0.8, fatG: 9.6, source: 'mock' },
  { id: 'f-toast', name: 'Sourdough toast', servingLabel: '1 slice', kcal: 120, proteinG: 4, carbsG: 23, fatG: 0.8, source: 'mock' },
  { id: 'f-greek', name: 'Greek yoghurt 0%', servingLabel: '170 g', kcal: 100, proteinG: 17, carbsG: 6, fatG: 0, source: 'mock' },
  { id: 'f-berries', name: 'Mixed berries', servingLabel: '100 g', kcal: 50, proteinG: 0.8, carbsG: 12, fatG: 0.3, source: 'mock' },
  { id: 'f-chicken', name: 'Chicken breast, cooked', servingLabel: '150 g', kcal: 248, proteinG: 46, carbsG: 0, fatG: 5.4, source: 'mock' },
  { id: 'f-rice', name: 'White rice, cooked', servingLabel: '200 g', kcal: 260, proteinG: 5.4, carbsG: 57, fatG: 0.6, source: 'mock' },
  { id: 'f-salmon', name: 'Salmon fillet', servingLabel: '150 g', kcal: 312, proteinG: 31, carbsG: 0, fatG: 20, source: 'mock' },
  { id: 'f-potato', name: 'Sweet potato, baked', servingLabel: '200 g', kcal: 180, proteinG: 4, carbsG: 41, fatG: 0.3, source: 'mock' },
  { id: 'f-beef', name: 'Lean beef mince 5%', servingLabel: '150 g', kcal: 207, proteinG: 32, carbsG: 0, fatG: 8, source: 'mock' },
  { id: 'f-pasta', name: 'Pasta, cooked', servingLabel: '200 g', kcal: 316, proteinG: 11.6, carbsG: 62, fatG: 1.8, source: 'mock' },
  { id: 'f-avocado', name: 'Avocado', servingLabel: '½ fruit', kcal: 120, proteinG: 1.5, carbsG: 6, fatG: 11, source: 'mock' },
  { id: 'f-pb', name: 'Peanut butter', servingLabel: '1 tbsp (16 g)', kcal: 94, proteinG: 3.6, carbsG: 3, fatG: 8, source: 'mock' },
  { id: 'f-wrap', name: 'Tortilla wrap', servingLabel: '1 wrap', kcal: 140, proteinG: 4, carbsG: 24, fatG: 3, source: 'mock' },
  { id: 'f-broccoli', name: 'Broccoli', servingLabel: '100 g', kcal: 35, proteinG: 2.4, carbsG: 7, fatG: 0.4, source: 'mock' },
  { id: 'f-gel', name: 'Energy gel', servingLabel: '1 gel', kcal: 100, proteinG: 0, carbsG: 25, fatG: 0, source: 'mock' },
  { id: 'f-bar', name: 'Protein bar', servingLabel: '1 bar (60 g)', kcal: 210, proteinG: 20, carbsG: 22, fatG: 7, source: 'mock' },
  { id: 'f-milk', name: 'Semi-skimmed milk', servingLabel: '250 ml', kcal: 125, proteinG: 8.5, carbsG: 12, fatG: 4.5, source: 'mock' },
  { id: 'f-cottage', name: 'Cottage cheese', servingLabel: '150 g', kcal: 147, proteinG: 17, carbsG: 5, fatG: 6.5, source: 'mock' },
  { id: 'f-tuna', name: 'Tuna, canned in water', servingLabel: '1 can (110 g)', kcal: 120, proteinG: 27, carbsG: 0, fatG: 1, source: 'mock' },
  { id: 'f-bagel', name: 'Plain bagel', servingLabel: '1 bagel', kcal: 250, proteinG: 10, carbsG: 48, fatG: 1.5, source: 'mock' },
  { id: 'f-apple', name: 'Apple', servingLabel: '1 medium', kcal: 95, proteinG: 0.5, carbsG: 25, fatG: 0.3, source: 'mock' },
];

export const CHECKIN_QUESTIONS = [
  'How was your energy this week (1-10)?',
  'How did training feel? Any pain or niggles?',
  'How closely did you follow your nutrition (%)?',
  'Average sleep per night?',
  'Biggest win this week?',
  'What do you need from me next week?',
];
