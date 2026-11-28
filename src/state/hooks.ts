import { addDays, startOfWeek, today } from '@/lib/dates';
import { challengeDay, computeStreak, sumMacros } from '@/lib/scoring';
import { useQuery } from './index';

/** Everything the Today tab (and share card) needs, in one query. */
export function useDashboard(clientId: string) {
  const t = today();
  return useQuery(
    async (r) => {
      const [challenge, habits, habitLogs, workouts, runs, targets, food, notifications, templates] = await Promise.all([
        r.getChallenge(clientId),
        r.getHabits(clientId),
        r.listHabitLogs(clientId, addDays(t, -120), t),
        r.listAssignedWorkouts(clientId, t, t),
        r.listAssignedRuns(clientId, t, t),
        r.getMacroTargets(clientId),
        r.listFoodEntries(clientId, t, t),
        r.listNotifications(clientId),
        r.listTemplates(),
      ]);
      const todayLog = habitLogs.find((l) => l.date === t);
      return {
        today: t,
        challenge,
        day: challenge ? challengeDay(challenge, t) : 0,
        habits,
        completed: todayLog?.completed ?? [],
        streak: computeStreak(habitLogs, t, habits.length),
        workout: workouts[0] ? { ...workouts[0], template: templates.find((x) => x.id === workouts[0].templateId) } : undefined,
        run: runs[0],
        targets,
        totals: sumMacros(food),
        unread: notifications.filter((n) => !n.read).length,
      };
    },
    [clientId, t],
  );
}

export function useWeekStats(clientId: string) {
  const t = today();
  const from = startOfWeek(t);
  return useQuery(
    async (r) => {
      const [logs, runs] = await Promise.all([r.listWorkoutLogs(clientId), r.listRunLogs(clientId)]);
      const wk = logs.filter((l) => l.date >= from && l.date <= t);
      const rk = runs.filter((l) => l.date >= from && l.date <= t);
      return {
        workouts: wk.length,
        runs: rk.length,
        km: Math.round(rk.reduce((s, x) => s + x.distanceKm, 0) * 10) / 10,
        minutes: Math.round((wk.reduce((s, x) => s + x.durationSec, 0) + rk.reduce((s, x) => s + x.durationSec, 0)) / 60),
      };
    },
    [clientId, t],
  );
}
