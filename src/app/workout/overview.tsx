import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PhotoCover, gymPhotoFor } from '@/components/covers';
import { Button, Icon, Loading, goBack } from '@/components/ui';
import { ExerciseThumb } from '@/components/workout/ExerciseThumb';
import type { Exercise, TemplateExercise } from '@/data';
import { relativeDay } from '@/lib/dates';
import { formatClock, formatRest } from '@/lib/format';
import { useQuery } from '@/state';
import { colors, F, logColors, spacing } from '@/theme';

/**
 * Workout overview (Everfit-style): header photo, exercise list with thumbnails and
 * sets × reps, and one red Start Workout button.
 *  /workout/overview?assigned=<assignedWorkoutId>
 *  /workout/overview?template=<templateOrRoutineId>
 */
export default function WorkoutOverview() {
  const { assigned, template } = useLocalSearchParams<{ assigned?: string; template?: string }>();
  const insets = useSafeAreaInsets();
  const { data } = useQuery(
    async (r) => {
      const a = assigned ? await r.getAssignedWorkout(assigned) : null;
      const tplId = a?.templateId ?? template;
      const [tpl, exercises] = await Promise.all([tplId ? r.getTemplate(tplId) : Promise.resolve(null), r.listExercises()]);
      return { a, tpl, exercises };
    },
    [assigned, template],
  );
  if (!data) return <Loading />;
  const { a, tpl } = data;
  const meta = new Map<string, Exercise>(data.exercises.map((e) => [e.id, e]));
  const start = () => router.push(a ? `/workout/${a.id}` : `/workout/new?template=${tpl?.id}`);

  if (!tpl)
    return (
      <View style={[styles.screen, { paddingTop: insets.top + spacing.xl, padding: spacing.xl, gap: spacing.md }]}>
        <Text style={styles.title}>Workout not found</Text>
        <Button label="Back" onPress={() => goBack('/train')} />
      </View>
    );

  const sets = tpl.exercises.reduce((n, e) => n + (e.setPlan?.length ?? e.sets + (e.dropSet ? 1 : 0)), 0);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}>
        <PhotoCover source={gymPhotoFor(tpl.name)} height={300 + insets.top}>
          <View style={[styles.headerBar, { paddingTop: insets.top + 8 }]}>
            <Pressable onPress={() => goBack('/train')} style={styles.round} accessibilityLabel="Back">
              <Icon name="chevron-back" size={22} color={colors.text} />
            </Pressable>
          </View>
          <View style={styles.headerText}>
            <Text style={styles.kicker}>{a ? `Coach AJ · ${relativeDay(a.date)}` : tpl.ownerId ? 'My routine' : 'Coach library'}</Text>
            <Text style={styles.title}>{tpl.name}</Text>
            {tpl.focus ? <Text style={styles.focus}>{tpl.focus}</Text> : null}
          </View>
        </PhotoCover>

        <View style={styles.body}>
          <View style={styles.stats}>
            <Stat icon="time-outline" value={`${tpl.estMinutes} min`} label="Duration" />
            <View style={styles.vr} />
            <Stat icon="barbell-outline" value={String(tpl.exercises.length)} label="Exercises" />
            <View style={styles.vr} />
            <Stat icon="layers-outline" value={String(sets)} label="Sets" />
          </View>

          <Text style={styles.section}>Exercises</Text>
          <View style={styles.list}>
            {tpl.exercises.map((e, i) => {
              const m = meta.get(e.exerciseId);
              const grouped = !!e.supersetGroup && (tpl.exercises[i - 1]?.supersetGroup === e.supersetGroup || tpl.exercises[i + 1]?.supersetGroup === e.supersetGroup);
              return (
                <Pressable key={`${e.exerciseId}-${i}`} onPress={() => router.push(`/exercise/${e.exerciseId}`)} style={({ pressed }) => [styles.row, i > 0 && styles.rowDivider, pressed && { opacity: 0.7 }]}>
                  <ExerciseThumb muscle={m?.muscle} size={56} />
                  <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                    {grouped ? <Text style={styles.superset}>Superset {e.supersetGroup}</Text> : null}
                    <Text style={styles.exName} numberOfLines={2}>
                      {m?.name ?? 'Exercise'}
                    </Text>
                    <Text style={styles.exMeta}>{planLabel(e, m?.kind)}</Text>
                  </View>
                  <Icon name="chevron-forward" size={18} color={colors.textMuted} />
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Button label={a?.completedLogId ? 'Start again' : 'Start Workout'} icon="play" onPress={start} style={{ minHeight: 56 }} />
      </View>
    </View>
  );
}

/** "4 sets × 5 reps · rest 3min 0s" (or per-set plan / timed sets). */
function planLabel(e: TemplateExercise, kind?: Exercise['kind']) {
  const n = e.setPlan?.length ?? e.sets + (e.dropSet ? 1 : 0);
  const reps = e.setPlan?.find((p) => p.type !== 'warmup')?.reps ?? e.reps;
  const timed = kind === 'duration';
  const per = timed ? formatClock(Number(e.setPlan?.[0]?.durationSec ?? reps) || 0) : `${reps} reps`;
  const rest = e.restSec ? ` · rest ${formatRest(e.restSec)}` : '';
  return `${n} sets × ${per}${rest}`;
}

function Stat({ icon, value, label }: { icon: React.ComponentProps<typeof Icon>['name']; value: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
      <Icon name={icon} size={18} color={colors.red} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  headerBar: { paddingHorizontal: spacing.lg, flexDirection: 'row' },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center' },
  headerText: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 20, gap: 4 },
  kicker: { color: colors.onPhotoDim, fontSize: 12, ...F.semibold, letterSpacing: 1.3, textTransform: 'uppercase' },
  title: { color: colors.text, fontSize: 30, lineHeight: 36, ...F.bold, letterSpacing: -0.6 },
  focus: { color: colors.onPhoto, fontSize: 15, ...F.medium },
  body: { padding: spacing.lg, gap: spacing.lg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  stats: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: colors.cardBorder, paddingVertical: 16 },
  vr: { width: 1, alignSelf: 'stretch', backgroundColor: colors.cardBorder },
  statValue: { color: colors.text, fontSize: 18, ...F.bold, fontVariant: ['tabular-nums'] },
  statLabel: { color: colors.textDim, fontSize: 12, ...F.medium },
  section: { color: colors.text, fontSize: 20, ...F.semibold, marginTop: spacing.sm },
  list: { backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: colors.cardBorder, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  superset: { color: logColors.superset[0], fontSize: 11, ...F.bold, letterSpacing: 1, textTransform: 'uppercase' },
  exName: { color: colors.text, fontSize: 16, ...F.semibold },
  exMeta: { color: colors.textDim, fontSize: 13, ...F.medium, fontVariant: ['tabular-nums'] },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.lg, paddingTop: spacing.md, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.cardBorder },
});
