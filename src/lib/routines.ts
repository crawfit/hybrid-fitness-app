import type { TemplateExercise, WorkoutTemplate } from '@/data/types';

/**
 * Single source of truth for "how big is this routine". Mirrors exactly how
 * `workoutFromTemplate` (state/workout.ts) builds the live workout: a per-set plan when the
 * routine has one, otherwise `sets` working sets plus one drop set when `dropSet` is on.
 * Use these everywhere a routine is summarised (Today hero, overview, routine cards) so the
 * numbers match the logger header.
 */
export function plannedSetCount(te: TemplateExercise): number {
  return te.setPlan?.length ? te.setPlan.length : te.sets + (te.dropSet ? 1 : 0);
}

export function routineSummary(tpl: Pick<WorkoutTemplate, 'exercises'>): { exercises: number; sets: number } {
  return { exercises: tpl.exercises.length, sets: tpl.exercises.reduce((n, te) => n + plannedSetCount(te), 0) };
}
