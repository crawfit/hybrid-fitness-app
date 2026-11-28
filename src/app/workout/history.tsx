import { router, Stack } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, Loading } from '@/components/ui';
import type { Exercise } from '@/data';
import { formatDay } from '@/lib/dates';
import { formatElapsed, formatNum, plural } from '@/lib/format';
import { ExerciseThumb } from '@/components/workout/ExerciseThumb';
import { prsInLog } from '@/lib/prs';
import { workoutVolume } from '@/lib/scoring';
import { useQuery, useUserId } from '@/state';
import { colors, font, fontFamily, hairline, logColors, radius, spacing } from '@/theme';

/** Workout history: newest first, Hevy-style cards. */
export default function History() {
  const uid = useUserId();
  const { data } = useQuery(async (r) => ({ logs: await r.listWorkoutLogs(uid), exercises: await r.listExercises() }), [uid]);
  if (!data) return <Loading />;
  const meta = new Map<string, Exercise>(data.exercises.map((e) => [e.id, e]));
  const kindOf = (id: string) => meta.get(id)?.kind ?? 'weight_reps';

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen options={{ title: 'History' }} />
      <ScrollView contentContainerStyle={styles.content}>
        {data.logs.length === 0 ? <Text style={styles.empty}>No workouts yet. Finish a workout and it shows up here.</Text> : null}
        {data.logs.map((l) => {
          const prs = prsInLog(l, data.logs, kindOf).length;
          const sets = l.exercises.reduce((s, e) => s + e.sets.length, 0);
          return (
            <Pressable key={l.id} onPress={() => router.push(`/workout/complete?log=${l.id}`)} style={({ pressed }) => [styles.card, pressed && { backgroundColor: logColors.surface2 }]}>
              <Text style={styles.date}>
                {formatDay(l.date)} · {new Date(l.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
              <Text style={styles.name}>{l.name}</Text>
              <View style={styles.stats}>
                <Stat label="Time" value={formatElapsed(l.durationSec)} />
                <Stat label="Volume" value={`${formatNum(Math.round(workoutVolume(l)))} kg`} />
                <Stat label="Sets" value={String(sets)} />
                {prs ? (
                  <View style={styles.prChip}>
                    <Icon name="medal" size={14} color={logColors.pr} />
                    <Text style={styles.prText}>
                      {prs} PR{prs > 1 ? 's' : ''}
                    </Text>
                  </View>
                ) : null}
              </View>
              {l.exercises.slice(0, 3).map((e, i) => (
                <View key={`${e.exerciseId}-${i}`} style={styles.exRow}>
                  <ExerciseThumb muscle={meta.get(e.exerciseId)?.muscle} size={24} />
                  <Text style={styles.exText} numberOfLines={1}>
                    {plural(e.sets.length, 'set')} {meta.get(e.exerciseId)?.name}
                  </Text>
                </View>
              ))}
              {l.exercises.length > 3 ? <Text style={styles.more}>See {plural(l.exercises.length - 3, 'more exercise', 'more exercises')}</Text> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 1, minWidth: 64 }}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: logColors.canvas },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl * 2, width: '100%', maxWidth: 640, alignSelf: 'center' },
  empty: { color: colors.textDim, fontSize: 15, fontFamily, textAlign: 'center', padding: spacing.xl },
  card: { borderRadius: radius.md, borderWidth: hairline, borderColor: logColors.hairline, backgroundColor: logColors.surface, padding: spacing.lg, gap: 6 },
  date: { color: colors.textDim, fontSize: 13, fontFamily },
  name: { color: colors.text, fontSize: 17, fontWeight: font.bold, fontFamily },
  stats: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.lg, paddingVertical: 6 },
  statLabel: { color: colors.textDim, fontSize: 12, fontFamily },
  statValue: { color: colors.text, fontSize: 15, fontWeight: font.semibold, fontFamily, fontVariant: ['tabular-nums'] },
  prChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: logColors.prSoft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, marginLeft: 'auto' },
  prText: { color: logColors.pr, fontSize: 12, fontWeight: font.semibold, fontFamily },
  exRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  thumb: { width: 24, height: 24, borderRadius: 12, backgroundColor: logColors.surface2, alignItems: 'center', justifyContent: 'center' },
  exText: { flex: 1, color: colors.text, fontSize: 14, fontFamily },
  more: { color: colors.textDim, fontSize: 13, fontFamily, marginTop: 2 },
});
