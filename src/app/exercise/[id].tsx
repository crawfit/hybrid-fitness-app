import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LineChart } from '@/components/charts';
import { Loading } from '@/components/ui';
import { SET_TYPE_META, setGlyph } from '@/components/workout/ExerciseBlock';
import { formatDay, formatShort } from '@/lib/dates';
import { formatClock, formatNum, plural } from '@/lib/format';
import { ExerciseThumb } from '@/components/workout/ExerciseThumb';
import { bestsFor } from '@/lib/prs';
import { e1rm } from '@/lib/scoring';
import { useQuery, useUserId } from '@/state';
import { colors, font, fontFamily, hairline, logColors, radius, spacing } from '@/theme';

/** Exercise history: records, trend, and past performances. */
export default function ExerciseHistory() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useUserId();
  const { data } = useQuery(async (r) => ({ exercises: await r.listExercises(), logs: await r.listWorkoutLogs(uid) }), [uid, id]);
  if (!data) return <Loading />;
  const ex = data.exercises.find((e) => e.id === id);
  const kind = ex?.kind ?? 'weight_reps';
  const sessions = data.logs
    .map((l) => ({ log: l, ex: l.exercises.find((e) => e.exerciseId === id) }))
    .filter((x): x is { log: (typeof data.logs)[number]; ex: NonNullable<(typeof data.logs)[number]['exercises'][number]> } => !!x.ex);
  const best = bestsFor(data.logs, id);
  const bestSession = Math.max(0, ...sessions.map((s) => s.ex.sets.filter((x) => x.type !== 'warmup').reduce((a, x) => a + x.weightKg * x.reps, 0)));

  const trend = sessions
    .slice()
    .reverse()
    .map((s) => {
      const work = s.ex.sets.filter((x) => x.type !== 'warmup');
      const v = kind === 'duration' ? Math.max(0, ...work.map((x) => x.durationSec ?? 0)) : kind === 'reps_only' ? Math.max(0, ...work.map((x) => x.reps)) : Math.max(0, ...work.map((x) => e1rm(x.weightKg, x.reps)));
      return { label: formatShort(s.log.date), value: Math.round(v * 10) / 10 };
    });

  const records: [string, string][] =
    kind === 'duration'
      ? [['Best duration', best ? formatClock(best.duration) : '—']]
      : kind === 'reps_only'
        ? [['Most reps', best ? String(best.reps) : '—']]
        : [
            ['Heaviest weight', best ? `${formatNum(best.weight)} kg` : '—'],
            ['Best 1RM (est.)', best ? `${Math.round(best.e1rm)} kg` : '—'],
            ['Best set volume', best ? `${formatNum(best.volume)} kg` : '—'],
            ['Best session volume', bestSession ? `${formatNum(bestSession)} kg` : '—'],
          ];

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen options={{ title: ex?.name ?? 'Exercise' }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <ExerciseThumb muscle={ex?.muscle} size={48} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.h1}>{ex?.name ?? id}</Text>
            <Text style={styles.sub}>
              {ex?.muscle} · {ex?.equipment} · {plural(sessions.length, 'session')}
            </Text>
          </View>
        </View>

        <View style={styles.records}>
          {records.map(([k, v]) => (
            <View key={k} style={styles.recordRow}>
              <Text style={styles.recordKey}>{k}</Text>
              <Text style={styles.recordVal}>{v}</Text>
            </View>
          ))}
        </View>

        {trend.length > 1 ? (
          <View style={{ gap: spacing.sm }}>
            <Text style={styles.section}>{kind === 'duration' ? 'Best duration (s)' : kind === 'reps_only' ? 'Most reps' : 'Estimated 1RM (kg)'}</Text>
            <LineChart data={trend} />
          </View>
        ) : null}

        <Text style={styles.section}>History</Text>
        {sessions.length === 0 ? <Text style={styles.sub}>Not logged yet.</Text> : null}
        {sessions.slice(0, 20).map((s) => (
          <Pressable key={s.log.id} onPress={() => router.push(`/workout/complete?log=${s.log.id}`)} style={({ pressed }) => [styles.session, pressed && { backgroundColor: logColors.surface2 }]}>
            <Text style={styles.sessionName}>{s.log.name}</Text>
            <Text style={styles.sessionDate}>{formatDay(s.log.date)}</Text>
            {s.ex.sets.map((x, i) => (
              <View key={i} style={styles.setRow}>
                <Text style={[styles.glyph, { color: x.type === 'normal' ? colors.textDim : SET_TYPE_META[x.type].color }]}>{setGlyph(s.ex.sets, i)}</Text>
                <Text style={styles.setVal}>{kind === 'duration' ? formatClock(x.durationSec ?? 0) : kind === 'reps_only' || !x.weightKg ? `${x.reps} reps` : `${formatNum(x.weightKg)} kg × ${x.reps}`}</Text>
              </View>
            ))}
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: logColors.canvas },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl * 2, width: '100%', maxWidth: 640, alignSelf: 'center' },
  h1: { color: colors.text, fontSize: 24, fontWeight: font.bold, fontFamily },
  sub: { color: colors.textDim, fontSize: 14, fontFamily },
  records: { backgroundColor: logColors.surface, borderRadius: radius.md, borderWidth: hairline, borderColor: logColors.hairline, paddingHorizontal: spacing.lg },
  recordRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: hairline, borderBottomColor: logColors.hairline },
  recordKey: { color: colors.textDim, fontSize: 15, fontFamily },
  recordVal: { color: colors.text, fontSize: 15, fontWeight: font.semibold, fontFamily, fontVariant: ['tabular-nums'] },
  section: { color: colors.text, fontSize: 17, fontWeight: font.semibold, fontFamily },
  session: { borderRadius: radius.md, borderWidth: hairline, borderColor: logColors.hairline, backgroundColor: logColors.surface, padding: spacing.lg, gap: 4 },
  sessionName: { color: colors.text, fontSize: 15, fontWeight: font.semibold, fontFamily },
  sessionDate: { color: colors.textDim, fontSize: 13, fontFamily, marginBottom: 4 },
  setRow: { flexDirection: 'row', gap: spacing.md },
  glyph: { width: 18, fontSize: 14, fontWeight: font.bold, fontFamily, textAlign: 'center' },
  setVal: { color: colors.text, fontSize: 14, fontFamily, fontVariant: ['tabular-nums'] },
});
