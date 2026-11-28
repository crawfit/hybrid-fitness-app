import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionSheet, Dialog } from '@/components/sheets';
import { Button, Icon, Loading } from '@/components/ui';
import { ReadOnlyExercise } from '@/components/workout/ReadOnly';
import type { Exercise } from '@/data';
import { formatDay } from '@/lib/dates';
import { formatElapsed, formatNum, plural } from '@/lib/format';
import { prsInLog } from '@/lib/prs';
import { POINTS, workoutVolume } from '@/lib/scoring';
import { mutate, useQuery, useUserId } from '@/state';
import { colors, font, fontFamily, hairline, logColors, radius, spacing, outline } from '@/theme';

/**
 * `fresh=1` → post-save summary (calm recap + PRs).
 * Otherwise → workout detail: read-only log, ⋯ = Copy Workout / Share / Delete.
 */
export default function WorkoutDetail() {
  const { log: logId, fresh } = useLocalSearchParams<{ log: string; fresh?: string }>();
  const uid = useUserId();
  const [menu, setMenu] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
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
  const sets = log.exercises.reduce((s, e) => s + e.sets.length, 0);
  const statsRow = (
    <View style={styles.stats}>
      <Stat label="Duration" value={formatElapsed(log.durationSec)} />
      <Stat label="Volume" value={`${formatNum(Math.round(workoutVolume(log)))} kg`} />
      <Stat label="Sets" value={String(sets)} />
      {isFresh ? <Stat label="Exercises" value={String(log.exercises.length)} /> : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.screen} edges={isFresh ? ['top', 'bottom'] : ['bottom']}>
      <Stack.Screen
        options={{
          headerShown: !isFresh,
          title: 'Workout',
          headerRight: () => (
            <Pressable onPress={() => setMenu(true)} hitSlop={10} style={{ paddingHorizontal: spacing.sm }} accessibilityLabel="Workout options">
              <Icon name="ellipsis-horizontal" size={22} color={colors.text} />
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {isFresh ? (
          <View style={styles.hero}>
            <View style={styles.heroIcon}>
              <Icon name={prs.length ? 'trophy' : 'checkmark'} size={30} color={prs.length ? logColors.pr : logColors.done} />
            </View>
            <Text style={styles.kicker}>Workout complete</Text>
            <Text style={[styles.h1, { textAlign: 'center' }]}>{log.name}</Text>
            <Text style={styles.sub}>+{POINTS.workout} points · “Train” non-negotiable ticked</Text>
          </View>
        ) : (
          <View style={{ gap: 2 }}>
            <Text style={styles.kicker}>
              {formatDay(log.date)} · {new Date(log.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Text>
            <Text style={styles.h1}>{log.name}</Text>
          </View>
        )}

        {statsRow}
        {log.notes ? <Text style={styles.notes}>{log.notes}</Text> : null}

        {prs.length ? (
          <View style={styles.prBox}>
            <Text style={styles.sectionTitle}>Personal records</Text>
            {prs.map((p) => (
              <View key={`${p.exerciseId}:${p.setId}`} style={styles.prRow}>
                <Icon name="medal" size={18} color={logColors.pr} />
                <View style={{ flex: 1, gap: 1 }}>
                  <Text style={styles.prName} numberOfLines={2}>
                    {meta.get(p.exerciseId)?.name}
                  </Text>
                  <Text style={styles.prLabel}>{p.label}</Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {isFresh ? (
          <View>
            <Text style={styles.sectionTitle}>Exercises</Text>
            {log.exercises.map((e, i) => (
              <View key={`${e.exerciseId}-${i}`} style={styles.sumRow}>
                <Text style={styles.sumSets}>{plural(e.sets.length, 'set')}</Text>
                <Text style={styles.sumName} numberOfLines={1}>
                  {meta.get(e.exerciseId)?.name}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <View>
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
        )}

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
    </SafeAreaView>
  );
}

/** Stable colour per superset letter (A, B, …). */
function groupColor(letter: string) {
  return logColors.superset[(letter.charCodeAt(0) - 65) % logColors.superset.length];
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: logColors.canvas },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl * 2, gap: spacing.lg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  hero: { alignItems: 'center', gap: 6, paddingTop: spacing.xl },
  heroIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: logColors.surface2, ...outline, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  kicker: { color: colors.textDim, fontSize: 14, fontFamily },
  h1: { color: colors.text, fontSize: 26, fontWeight: font.bold, fontFamily },
  sub: { color: colors.textDim, fontSize: 14, fontFamily },
  stats: { flexDirection: 'row', paddingVertical: spacing.md, borderTopWidth: hairline, borderBottomWidth: hairline, borderColor: logColors.hairline },
  statLabel: { color: colors.textDim, fontSize: 12, fontFamily },
  statValue: { color: colors.text, fontSize: 17, fontWeight: font.bold, fontFamily, fontVariant: ['tabular-nums'] },
  notes: { color: colors.text, fontSize: 15, lineHeight: 21, fontFamily },
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: font.semibold, fontFamily, marginBottom: spacing.sm },
  prBox: { backgroundColor: logColors.surface, borderRadius: radius.md, padding: spacing.lg, borderWidth: hairline, borderColor: logColors.prSoft },
  prRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingVertical: 6 },
  prName: { flex: 1, color: colors.text, fontSize: 15, fontFamily },
  prLabel: { color: logColors.pr, fontSize: 14, fontWeight: font.semibold, fontFamily },
  sumRow: { flexDirection: 'row', gap: spacing.md, paddingVertical: 10, borderBottomWidth: hairline, borderBottomColor: logColors.hairline },
  sumSets: { width: 60, color: colors.textDim, fontSize: 15, fontFamily },
  sumName: { flex: 1, color: colors.text, fontSize: 15, fontFamily },
  sep: { borderTopWidth: hairline, borderTopColor: logColors.hairline },
});
