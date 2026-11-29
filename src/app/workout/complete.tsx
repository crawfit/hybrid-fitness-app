import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionSheet, Dialog } from '@/components/sheets';
import { Button, Icon, Loading } from '@/components/ui';
import { MuscleBar, PRBadges, StatRow, startTime, workingSets } from '@/components/workout/WorkoutSummary';
import { Celebration } from '@/components/workout/Celebration';
import { ReadOnlyExercise } from '@/components/workout/ReadOnly';
import type { Exercise, WorkoutLog } from '@/data';
import { addDays, formatDay, startOfWeek } from '@/lib/dates';
import { formatDurationCompact, formatVolume } from '@/lib/format';
import { prsInLog } from '@/lib/prs';
import { POINTS, workoutVolume } from '@/lib/scoring';
import { mutate, useQuery, useUserId } from '@/state';
import { colors, hairline, logColors, palette, radius, spacing, outline, F } from '@/theme';

/**
 * `fresh=1` → post-save summary (calm recap + PRs).
 * Otherwise → workout detail: read-only log, ⋯ = Copy Workout / Share / Delete.
 */
export default function WorkoutDetail() {
  const { log: logId, fresh } = useLocalSearchParams<{ log: string; fresh?: string }>();
  const uid = useUserId();
  const [menu, setMenu] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [celebrating, setCelebrating] = useState(fresh === '1');
  const { data } = useQuery(
    async (r) => {
      const [log, history, exercises] = await Promise.all([r.getWorkoutLog(logId), r.listWorkoutLogs(uid), r.listExercises()]);
      return { log, history, exercises };
    },
    [logId, uid],
  );
  if (!data) return <Loading />;
  const { log, history, exercises } = data;
  const isFresh = fresh === '1';
  const done = () => {
    if (!isFresh && router.canGoBack()) return router.back();
    // back to the tabs root, then the Train tab (avoids stacking a second Train screen)
    if (router.canDismiss()) router.dismissAll();
    router.navigate('/train');
  };

  if (!log)
    return (
      <SafeAreaView style={styles.screen}>
        <View style={{ padding: spacing.xl, gap: spacing.md }}>
          <Text style={styles.h1}>Workout not found</Text>
          <Button label="Back to Train" onPress={() => router.replace('/train')} />
        </View>
      </SafeAreaView>
    );

  const meta = new Map<string, Exercise>(exercises.map((e) => [e.id, e]));
  const prs = prsInLog(log, history, (id) => meta.get(id)?.kind ?? 'weight_reps');
  // keyed by exercise + set: seeded/imported logs may reuse set ids across exercises
  const prSets = new Set(prs.map((p) => `${p.exerciseId}:${p.setId}`));
  const sets = workingSets(log);
  const { weekCount, weekStreak } = weekStats(log, history);
  const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

  return (
    <SafeAreaView style={styles.screen} edges={isFresh ? ['top', 'bottom'] : ['bottom']}>
      <Stack.Screen
        options={{
          headerShown: !isFresh,
          title: 'Workout',
          headerRight: () => (
            <Pressable onPress={() => setMenu(true)} style={styles.headerBtn} accessibilityLabel="Workout options">
              <Icon name="ellipsis-horizontal" size={22} color={colors.text} />
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {isFresh ? (
          <View style={styles.hero}>
            <View style={[styles.heroIcon, prs.length ? { borderColor: logColors.prLine, backgroundColor: logColors.prSoft } : null]}>
              <Icon name={prs.length ? 'trophy' : 'checkmark'} size={30} color={prs.length ? logColors.pr : logColors.done} />
            </View>
            <Text style={styles.kicker}>{prs.length ? `Workout complete · ${prs.length} new PR${prs.length > 1 ? 's' : ''}` : 'Workout complete'}</Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <View style={{ gap: 4 }}>
            <Text style={styles.date}>
              {formatDay(log.date)} at {startTime(log)}
            </Text>
            <Text style={styles.h1}>{log.name}</Text>
          </View>
          <View style={styles.chips}>
            <View style={[styles.chip, { borderColor: colors.red }]}>
              <Icon name="flame" size={14} color={colors.red} />
              <Text style={styles.chipText}>{weekStreak > 1 ? `${weekStreak}-week streak` : 'Streak started'}</Text>
            </View>
            <View style={styles.chip}>
              <Icon name="calendar-outline" size={14} color={colors.textDim} />
              <Text style={styles.chipText}>{ordinal(weekCount)} workout this week</Text>
            </View>
            {isFresh ? (
              <View style={[styles.chip, { borderColor: palette.effort }]}>
                <Icon name="add-circle-outline" size={14} color={palette.effort} />
                <Text style={styles.chipText}>{POINTS.workout} points</Text>
              </View>
            ) : null}
          </View>
          <StatRow
            items={[
              { label: 'Duration', value: formatDurationCompact(log.durationSec) },
              { label: 'Volume', value: formatVolume(workoutVolume(log)) },
              { label: 'Sets', value: String(sets) },
              { label: 'PRs', value: String(prs.length), color: prs.length ? logColors.pr : undefined },
            ]}
          />
          {log.notes ? <Text style={styles.notes}>{log.notes}</Text> : null}
        </View>

        {prs.length ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Personal records</Text>
            <PRBadges prs={prs} meta={meta} />
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Muscle split</Text>
          <MuscleBar log={log} meta={meta} />
        </View>

        <View style={[styles.card, { paddingVertical: spacing.sm }]}>
          {log.exercises.map((e, i) => {
            const sameGroupAsPrev = !!e.supersetGroup && log.exercises[i - 1]?.supersetGroup === e.supersetGroup;
            return (
              <View key={`${e.exerciseId}-${i}`} style={i > 0 && !sameGroupAsPrev ? styles.sep : undefined}>
                <ReadOnlyExercise
                  log={sameGroupAsPrev ? { ...e, supersetGroup: undefined } : e}
                  meta={meta.get(e.exerciseId)}
                  prSets={prSets}
                  supersetColor={e.supersetGroup ? groupColor(e.supersetGroup) : undefined}
                  onOpen={() => router.push(`/exercise/${e.exerciseId}`)}
                />
              </View>
            );
          })}
        </View>

        {isFresh ? (
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <Button style={{ flex: 1 }} variant="secondary" icon="share-outline" label="Share" onPress={() => router.push(`/share?workout=${log.id}`)} />
            <Button style={{ flex: 1 }} label="Done" onPress={done} />
          </View>
        ) : null}
      </ScrollView>

      <ActionSheet
        visible={menu}
        onClose={() => setMenu(false)}
        actions={[
          { label: 'Copy Workout', icon: 'copy-outline', onPress: () => router.push(`/workout/new?copy=${log.id}`) },
          { label: 'Share', icon: 'share-outline', onPress: () => router.push(`/share?workout=${log.id}`) },
          { label: 'Delete Workout', icon: 'trash-outline', destructive: true, onPress: () => setTimeout(() => setConfirmDelete(true), 50) },
        ]}
      />
      <Dialog
        visible={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete workout?"
        message="This removes it from your history. This cannot be undone."
        buttons={[
          {
            label: 'Delete Workout',
            style: 'destructive',
            onPress: async () => {
              await mutate((r) => r.deleteWorkoutLog(log.id));
              router.replace('/workout/history');
            },
          },
          { label: 'Cancel', style: 'cancel' },
        ]}
      />
      {isFresh && celebrating ? (
        <Celebration
          title={log.name}
          stats={[
            { label: 'Duration', value: formatDurationCompact(log.durationSec) },
            { label: 'Volume', value: formatVolume(workoutVolume(log)) },
            { label: 'Sets', value: String(sets) },
          ]}
          prs={prs}
          meta={meta}
          onContinue={() => setCelebrating(false)}
        />
      ) : null}
    </SafeAreaView>
  );
}

/** Stable colour per superset letter (A, B, …). */
function groupColor(letter: string) {
  return logColors.superset[(letter.charCodeAt(0) - 65) % logColors.superset.length];
}

/** Workouts this week up to and including `log`, and consecutive weeks (ending at its week) with a workout. */
function weekStats(log: WorkoutLog, history: WorkoutLog[]) {
  const all = history.some((h) => h.id === log.id) ? history : [...history, log];
  const wk = startOfWeek(log.date);
  const weekCount = all.filter((h) => startOfWeek(h.date) === wk && h.startedAt <= log.startedAt).length;
  const weeks = new Set(all.filter((h) => h.startedAt <= log.startedAt).map((h) => startOfWeek(h.date)));
  let weekStreak = 0;
  for (let w = wk; weeks.has(w); w = addDays(w, -7)) weekStreak++;
  return { weekCount, weekStreak };
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: logColors.canvas },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl * 2, gap: spacing.md, width: '100%', maxWidth: 640, alignSelf: 'center' },
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  hero: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.lg },
  heroIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: logColors.surface2, ...outline, alignItems: 'center', justifyContent: 'center' },
  kicker: { color: colors.textDim, fontSize: 14, ...F.medium },
  card: { backgroundColor: logColors.surface, borderRadius: 18, padding: spacing.lg, gap: spacing.md },
  date: { color: colors.textDim, fontSize: 13, ...F.medium },
  h1: { color: colors.text, fontSize: 28, lineHeight: 33, ...F.extrabold },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 10, paddingVertical: 5 },
  chipText: { color: colors.text, fontSize: 12, ...F.semibold },
  notes: { color: colors.text, fontSize: 15, lineHeight: 21, ...F.regular },
  sectionTitle: { color: colors.text, fontSize: 17, ...F.bold },
  sep: { borderTopWidth: hairline, borderTopColor: logColors.hairline },
});
