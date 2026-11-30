import { router, Stack } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Loading } from '@/components/ui';
import { WorkoutFeedCard, workingSets } from '@/components/workout/WorkoutSummary';
import type { Exercise, WorkoutLog } from '@/data';
import { addDays, formatDay, startOfWeek, today } from '@/lib/dates';
import { formatDurationCompact, formatVolume, plural } from '@/lib/format';
import { prsInLog } from '@/lib/prs';
import { workoutVolume } from '@/lib/scoring';
import { useQuery, useSession, useUserId } from '@/state';
import { colors, F, logColors, spacing } from '@/theme';

/** Workout history as a Strava-style feed, grouped by week (newest first). */
export default function History() {
  const uid = useUserId();
  const { user } = useSession();
  const { data } = useQuery(async (r) => ({ logs: await r.listWorkoutLogs(uid), exercises: await r.listExercises() }), [uid]);
  if (!data) return <Loading />;
  const meta = new Map<string, Exercise>(data.exercises.map((e) => [e.id, e]));
  const kindOf = (id: string) => meta.get(id)?.kind ?? 'weight_reps';
  const logs = [...data.logs].sort((a, b) => b.startedAt.localeCompare(a.startedAt));

  const thisWeek = startOfWeek(today());
  const weeks: { start: string; logs: WorkoutLog[] }[] = [];
  for (const l of logs) {
    const wk = startOfWeek(l.date);
    const last = weeks[weeks.length - 1];
    if (last && last.start === wk) last.logs.push(l);
    else weeks.push({ start: wk, logs: [l] });
  }
  const weekTitle = (wk: string) => (wk === thisWeek ? 'This week' : wk === addDays(thisWeek, -7) ? 'Last week' : `Week of ${formatDay(wk).slice(4)}`);

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen options={{ title: 'History' }} />
      <ScrollView contentContainerStyle={styles.content}>
        {logs.length === 0 ? <Text style={styles.empty}>No workouts yet. Finish a workout and it shows up here.</Text> : null}
        {weeks.map((w) => {
          const vol = w.logs.reduce((v, l) => v + workoutVolume(l), 0);
          const time = w.logs.reduce((t, l) => t + l.durationSec, 0);
          return (
            <View key={w.start} style={{ gap: spacing.md }}>
              <View style={styles.weekHead}>
                <Text style={styles.weekTitle}>{weekTitle(w.start)}</Text>
                <Text style={styles.weekMeta}>
                  {plural(w.logs.length, 'workout')} · {formatDurationCompact(time)} · {formatVolume(vol)} · {w.logs.reduce((n, l) => n + workingSets(l), 0)} sets
                </Text>
              </View>
              {w.logs.map((l) => (
                <WorkoutFeedCard key={l.id} log={l} user={user} prs={prsInLog(l, data.logs, kindOf)} meta={meta} onPress={() => router.push(`/workout/complete?log=${l.id}`)} />
              ))}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: logColors.canvas },
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxl * 2, width: '100%', maxWidth: 640, alignSelf: 'center' },
  empty: { color: colors.textDim, fontSize: 16, ...F.regular, textAlign: 'center', padding: spacing.xl },
  weekHead: { gap: 2 },
  weekTitle: { color: colors.text, fontSize: 17, ...F.semibold },
  weekMeta: { color: colors.textDim, fontSize: 13, ...F.regular, fontVariant: ['tabular-nums'] },
});
