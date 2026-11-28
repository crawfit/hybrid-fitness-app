import { router } from 'expo-router';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionSheet, Dialog, Sheet, type DialogButton } from '@/components/sheets';
import { Button, Icon, Loading, Segmented, ToggleRow } from '@/components/ui';
import { ExerciseBlock } from '@/components/workout/ExerciseBlock';
import { PRBanner, RestBar } from '@/components/workout/LiveBars';
import type { Exercise } from '@/data';
import { formatElapsed, formatNum, formatRest, uid as makeId } from '@/lib/format';
import { useTicker } from '@/lib/useTicker';
import { useQuery, useUserId } from '@/state';
import {
  discardWorkout,
  elapsedSec,
  previousSets,
  setPrefs,
  setValues,
  toggleSetDone,
  updateExercise,
  updateWorkout,
  useActiveWorkout,
  usePrefs,
  workoutStats,
  type LiveExercise,
} from '@/state/workout';
import { colors, font, fontFamily, hairline, logColors, radius, spacing } from '@/theme';

/**
 * The live workout log (Hevy-style). Full screen, no tab bar.
 * Chevron-down minimises (the session keeps running; a Resume bar shows above the tabs).
 */
export default function WorkoutLog() {
  const uid = useUserId();
  const { ready, workout: w } = useActiveWorkout(uid);
  const prefs = usePrefs();
  const now = useTicker(!!w && !w.pausedAt, 1000);
  const [scrolled, setScrolled] = useState(false);
  const [menuFor, setMenuFor] = useState<LiveExercise | null>(null);
  const [supersetFor, setSupersetFor] = useState<LiveExercise | null>(null);
  const [reorderOpen, setReorderOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);
  const [dialog, setDialog] = useState<{ title: string; message?: string; buttons: DialogButton[] } | null>(null);

  const { data } = useQuery(async (r) => ({ exercises: await r.listExercises(), history: await r.listWorkoutLogs(uid) }), [uid]);

  useEffect(() => {
    if (!w || !prefs.keepAwake) return;
    activateKeepAwakeAsync('workout').catch(() => {});
    return () => {
      deactivateKeepAwake('workout').catch(() => {});
    };
  }, [!!w, prefs.keepAwake]); // eslint-disable-line react-hooks/exhaustive-deps

  const meta = useMemo(() => new Map((data?.exercises ?? []).map((e) => [e.id, e])), [data?.exercises]);
  const supersetColors = useMemo(() => {
    const m = new Map<string, string>();
    w?.exercises.forEach((e) => {
      if (e.supersetId && !m.has(e.supersetId)) m.set(e.supersetId, logColors.superset[m.size % logColors.superset.length]);
    });
    return m;
  }, [w?.exercises]);

  if (!ready || !data) return <Loading />;
  if (!w)
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyTitle}>No workout in progress</Text>
          <Button label="Go to Train" onPress={() => router.replace('/train')} style={{ alignSelf: 'stretch' }} />
        </View>
      </SafeAreaView>
    );

  const kindOf = (id: string): Exercise['kind'] => meta.get(id)?.kind ?? 'weight_reps';
  const nameOf = (id: string) => meta.get(id)?.name ?? id;
  const stats = workoutStats(w, prefs.includeWarmups);
  const elapsed = elapsedSec(w, now);
  const minimise = () => (router.canGoBack() ? router.back() : router.replace('/train'));

  const finish = () => {
    if (stats.done === 0) {
      setDialog({
        title: 'No completed sets',
        message: 'Check off at least one set to save this workout.',
        buttons: [
          { label: 'Continue Workout', style: 'primary' },
          { label: 'Discard Workout', style: 'destructive', onPress: confirmDiscard },
        ],
      });
      return;
    }
    if (stats.done < stats.total) {
      setDialog({
        title: 'You have unfinished sets',
        message: 'Unchecked sets won’t be saved.',
        buttons: [
          { label: 'Continue Workout', style: 'default' },
          { label: 'End Workout', style: 'primary', onPress: () => router.push('/workout/save') },
        ],
      });
      return;
    }
    router.push('/workout/save');
  };

  function confirmDiscard() {
    setTimeout(
      () =>
        setDialog({
          title: 'Discard workout?',
          message: 'This workout will be deleted. This cannot be undone.',
          buttons: [
            { label: 'Discard Workout', style: 'destructive', onPress: () => (discardWorkout(), router.replace('/train')) },
            { label: 'Cancel', style: 'cancel' },
          ],
        }),
      50,
    );
  }

  const removeExercise = (ex: LiveExercise) => {
    const doIt = () =>
      updateWorkout((x) => {
        const exercises = x.exercises.filter((e) => e.key !== ex.key);
        return { ...x, exercises: cleanSupersets(exercises), rest: x.rest?.exerciseKey === ex.key ? null : x.rest };
      });
    if (ex.sets.some((s) => s.done))
      setTimeout(
        () =>
          setDialog({
            title: `Remove ${nameOf(ex.exerciseId)}?`,
            message: 'Its completed sets will be removed from this workout.',
            buttons: [
              { label: 'Remove Exercise', style: 'destructive', onPress: doIt },
              { label: 'Cancel', style: 'cancel' },
            ],
          }),
        50,
      );
    else doIt();
  };

  const addWarmups = (ex: LiveExercise) =>
    updateExercise(ex.key, (e) => {
      const work = e.sets.find((s) => s.type === 'normal');
      const base = work ? setValues(work).weightKg : 0;
      const mk = (pct: number, reps: string) => ({
        id: makeId('set'),
        type: 'warmup' as const,
        weight: '',
        reps: '',
        time: '',
        done: false,
        targetWeight: base ? Math.round((base * pct) / 2.5) * 2.5 : undefined,
        targetReps: reps,
      });
      return { ...e, sets: [mk(0.5, '8'), mk(0.7, '4'), ...e.sets] };
    });

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      {/* nav */}
      <View style={styles.nav}>
        <Pressable onPress={minimise} hitSlop={12} style={styles.navBtn} accessibilityLabel="Minimise workout">
          <Icon name="chevron-down" size={26} color={colors.text} />
        </Pressable>
        <Text style={[styles.navTitle, scrolled && { color: logColors.accent }]} numberOfLines={1}>
          {scrolled ? formatElapsed(elapsed) : 'Log Workout'}
        </Text>
        <Pressable onPress={() => setTimerOpen(true)} hitSlop={10} style={styles.navBtn} accessibilityLabel="Workout timer">
          <Icon name="alarm-outline" size={24} color={colors.textDim} />
        </Pressable>
        <Pressable onPress={finish} style={({ pressed }) => [styles.finish, pressed && { backgroundColor: logColors.accentPressed }]}>
          <Text style={styles.finishText}>Finish</Text>
        </Pressable>
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${stats.total ? (stats.done / stats.total) * 100 : 0}%` }]} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ flex: 1 }}>
          <PRBanner w={w} exerciseName={nameOf} />
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={32}
            onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > 48)}>
            <View style={styles.stats}>
              <Stat label="Duration" value={formatElapsed(elapsed)} accent />
              <Stat label="Volume" value={`${formatNum(Math.round(stats.volume))} kg`} />
              <Stat label="Sets" value={String(stats.sets)} />
            </View>

            {w.exercises.length === 0 ? (
              <View style={styles.empty}>
                <Icon name="barbell-outline" size={44} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>Get started</Text>
                <Text style={styles.emptyBody}>Add an exercise to start your workout</Text>
              </View>
            ) : (
              w.exercises.map((ex) => {
                const m = meta.get(ex.exerciseId);
                if (!m) return null;
                return (
                  <View key={ex.key} style={styles.blockSep}>
                    <ExerciseBlock
                      ex={ex}
                      meta={m}
                      prev={previousSets(data.history, ex.exerciseId, prefs, w.templateId)}
                      rpeOn={prefs.rpe}
                      supersetColor={ex.supersetId ? supersetColors.get(ex.supersetId) : undefined}
                      onToggle={(setId) => toggleSetDone(ex.key, setId, { history: data.history, kindOf, prefs })}
                      onMenu={() => setMenuFor(ex)}
                      onOpenHistory={() => router.push(`/exercise/${ex.exerciseId}`)}
                    />
                  </View>
                );
              })
            )}

            <View style={styles.footer}>
              <Button label="Add Exercise" icon="add" onPress={() => router.push('/workout/add-exercise')} />
              <View style={styles.footerRow}>
                <Pressable onPress={() => setSettingsOpen(true)} style={({ pressed }) => [styles.tonal, pressed && { opacity: 0.7 }]}>
                  <Text style={styles.tonalText}>Settings</Text>
                </Pressable>
                <Pressable onPress={confirmDiscard} style={({ pressed }) => [styles.tonal, pressed && { opacity: 0.7 }]}>
                  <Text style={[styles.tonalText, { color: logColors.fail }]}>Discard Workout</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </View>
        <RestBar w={w} />
      </KeyboardAvoidingView>

      {/* exercise ⋯ menu */}
      <ActionSheet
        visible={!!menuFor}
        onClose={() => setMenuFor(null)}
        title={menuFor ? nameOf(menuFor.exerciseId) : undefined}
        actions={
          menuFor
            ? [
                { label: 'Reorder Exercises', icon: 'swap-vertical-outline', onPress: () => setReorderOpen(true) },
                { label: 'Replace Exercise', icon: 'repeat-outline', onPress: () => router.push(`/workout/add-exercise?replace=${menuFor.key}`) },
                menuFor.supersetId
                  ? { label: 'Remove From Superset', icon: 'remove-circle-outline', onPress: () => updateWorkout((x) => ({ ...x, exercises: cleanSupersets(x.exercises.map((e) => (e.key === menuFor.key ? { ...e, supersetId: undefined } : e))) })) }
                  : { label: 'Add To Superset', icon: 'add-outline', onPress: () => setSupersetFor(menuFor) },
                ...(kindOf(menuFor.exerciseId) === 'weight_reps' ? [{ label: 'Add Warm Up Sets', icon: 'flame-outline' as const, onPress: () => addWarmups(menuFor) }] : []),
                { label: 'Remove Exercise', icon: 'close', destructive: true, onPress: () => removeExercise(menuFor) },
              ]
            : []
        }
      />

      {/* superset picker */}
      <Sheet visible={!!supersetFor} onClose={() => setSupersetFor(null)} title="Superset" subtitle={supersetFor ? `Superset ${nameOf(supersetFor.exerciseId)} with…` : undefined}>
        {w.exercises.length < 2 ? <Text style={styles.sheetHint}>Add at least two exercises to create a superset.</Text> : null}
        {w.exercises.map((e) => {
          const self = e.key === supersetFor?.key;
          const color = e.supersetId ? supersetColors.get(e.supersetId) : undefined;
          return (
            <Pressable
              key={e.key}
              disabled={self}
              onPress={() => {
                if (!supersetFor) return;
                const gid = e.supersetId ?? makeId('ss');
                updateWorkout((x) => ({ ...x, exercises: x.exercises.map((y) => (y.key === supersetFor.key || y.key === e.key ? { ...y, supersetId: gid } : y)) }));
                setSupersetFor(null);
              }}
              style={({ pressed }) => [styles.pickRow, pressed && { backgroundColor: logColors.surface2 }]}>
              <View style={[styles.pickBar, { backgroundColor: color ?? 'transparent' }]} />
              <Text style={[styles.pickText, self && { color: colors.textDim }]}>{nameOf(e.exerciseId)}</Text>
              {self ? <Icon name="checkmark" size={18} color={logColors.accent} /> : null}
            </Pressable>
          );
        })}
      </Sheet>

      {/* reorder */}
      <Sheet visible={reorderOpen} onClose={() => setReorderOpen(false)} title="Reorder Exercises" footer={<Button label="Done" onPress={() => setReorderOpen(false)} />}>
        {w.exercises.map((e, i) => (
          <View key={e.key} style={styles.pickRow}>
            <Icon name="reorder-three-outline" size={20} color={colors.textMuted} />
            <Text style={styles.pickText} numberOfLines={1}>
              {nameOf(e.exerciseId)}
            </Text>
            <Pressable disabled={i === 0} onPress={() => move(i, -1)} hitSlop={8} style={styles.moveBtn}>
              <Icon name="chevron-up" size={20} color={i === 0 ? colors.fillHigh : colors.text} />
            </Pressable>
            <Pressable disabled={i === w.exercises.length - 1} onPress={() => move(i, 1)} hitSlop={8} style={styles.moveBtn}>
              <Icon name="chevron-down" size={20} color={i === w.exercises.length - 1 ? colors.fillHigh : colors.text} />
            </Pressable>
          </View>
        ))}
      </Sheet>

      {/* workout timer */}
      <Sheet
        visible={timerOpen}
        onClose={() => setTimerOpen(false)}
        title="Workout Timer"
        footer={
          <View style={{ gap: spacing.sm }}>
            <Button
              label={w.pausedAt ? 'Resume Timer' : 'Pause Timer'}
              onPress={() =>
                updateWorkout((x) => (x.pausedAt ? { ...x, pausedMs: x.pausedMs + (Date.now() - x.pausedAt), pausedAt: null } : { ...x, pausedAt: Date.now() }))
              }
            />
            <Button variant="secondary" label="Restart Timer" onPress={() => updateWorkout((x) => ({ ...x, startedAt: Date.now(), pausedMs: 0, pausedAt: x.pausedAt ? Date.now() : null }))} />
          </View>
        }>
        <Text style={styles.timerBig}>{formatElapsed(elapsed)}</Text>
        <Text style={styles.sheetHint}>
          Started {new Date(w.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          {w.pausedAt ? ' · paused' : ''}
        </Text>
      </Sheet>

      {/* settings */}
      <Sheet visible={settingsOpen} onClose={() => setSettingsOpen(false)} title="Workout Settings" footer={<Button label="Done" onPress={() => setSettingsOpen(false)} />}>
        <View style={styles.settingsGroup}>
          <ToggleRow label="RPE tracking" hint="Show the RPE column on sets" value={prefs.rpe} onChange={(v) => setPrefs({ rpe: v })} />
          <ToggleRow label="Include warm-ups in stats" hint="Volume and set count" value={prefs.includeWarmups} onChange={(v) => setPrefs({ includeWarmups: v })} />
          <ToggleRow label="Keep screen awake" value={prefs.keepAwake} onChange={(v) => setPrefs({ keepAwake: v })} />
        </View>
        <Text style={styles.settingsLabel}>Default rest timer (new exercises): {formatRest(prefs.defaultRestSec)}</Text>
        <Segmented
          value={String(prefs.defaultRestSec)}
          onChange={(v) => setPrefs({ defaultRestSec: Number(v) })}
          options={[0, 60, 90, 120, 180].map((s) => ({ value: String(s), label: s ? formatRest(s).replace(' 0s', '') : 'Off' }))}
        />
        <Text style={styles.settingsLabel}>Previous values</Text>
        <Segmented
          value={prefs.previousSource}
          onChange={(v) => setPrefs({ previousSource: v })}
          options={[
            { value: 'any', label: 'Any workout' },
            { value: 'routine', label: 'Same routine' },
          ]}
        />
      </Sheet>

      {dialog ? <Dialog visible onClose={() => setDialog(null)} title={dialog.title} message={dialog.message} buttons={dialog.buttons} /> : null}
    </SafeAreaView>
  );

  function move(i: number, d: number) {
    updateWorkout((x) => {
      const arr = [...x.exercises];
      const [it] = arr.splice(i, 1);
      arr.splice(i + d, 0, it);
      return { ...x, exercises: arr };
    });
  }
}

/** Drop superset groups that have fewer than two members left. */
function cleanSupersets(list: LiveExercise[]): LiveExercise[] {
  const counts = new Map<string, number>();
  list.forEach((e) => e.supersetId && counts.set(e.supersetId, (counts.get(e.supersetId) ?? 0) + 1));
  return list.map((e) => (e.supersetId && (counts.get(e.supersetId) ?? 0) < 2 ? { ...e, supersetId: undefined } : e));
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, accent && { color: logColors.accent }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: logColors.canvas },
  nav: { flexDirection: 'row', alignItems: 'center', height: 48, paddingHorizontal: spacing.sm, gap: spacing.xs, width: '100%', maxWidth: 640, alignSelf: 'center' },
  navBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  navTitle: { flex: 1, color: colors.text, fontSize: 17, fontWeight: font.semibold, fontFamily, fontVariant: ['tabular-nums'], marginLeft: 4 },
  finish: { backgroundColor: logColors.accent, height: 34, paddingHorizontal: 16, borderRadius: 9, alignItems: 'center', justifyContent: 'center', marginLeft: spacing.xs, marginRight: spacing.xs },
  finishText: { color: '#fff', fontSize: 15, fontWeight: font.bold, fontFamily },
  progressTrack: { height: 3, backgroundColor: logColors.surface2 },
  progressFill: { height: 3, backgroundColor: logColors.done },
  scroll: { paddingBottom: 120, width: '100%', maxWidth: 640, alignSelf: 'center' },
  stats: { flexDirection: 'row', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: hairline, borderBottomColor: logColors.hairline },
  statLabel: { color: colors.textDim, fontSize: 12, fontFamily },
  statValue: { color: colors.text, fontSize: 18, fontWeight: font.bold, fontFamily, fontVariant: ['tabular-nums'] },
  blockSep: { borderBottomWidth: hairline, borderBottomColor: logColors.hairline, paddingBottom: spacing.sm },
  empty: { alignItems: 'center', gap: spacing.sm, paddingTop: 56, paddingBottom: spacing.xl },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl },
  emptyTitle: { color: colors.text, fontSize: 20, fontWeight: font.bold, fontFamily, marginTop: spacing.sm },
  emptyBody: { color: colors.textDim, fontSize: 15, fontFamily },
  footer: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl, gap: spacing.md },
  footerRow: { flexDirection: 'row', gap: spacing.md },
  tonal: { flex: 1, height: 44, borderRadius: radius.md, backgroundColor: logColors.surface2, alignItems: 'center', justifyContent: 'center' },
  tonalText: { color: colors.text, fontSize: 15, fontWeight: font.semibold, fontFamily },
  sheetHint: { color: colors.textDim, fontSize: 14, fontFamily, textAlign: 'center', marginBottom: spacing.md },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, height: 48, paddingHorizontal: spacing.sm, borderRadius: radius.sm },
  pickBar: { width: 4, height: 28, borderRadius: 2 },
  pickText: { flex: 1, color: colors.text, fontSize: 16, fontFamily },
  moveBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: logColors.surface2 },
  timerBig: { color: logColors.accent, fontSize: 40, fontWeight: font.bold, fontFamily, textAlign: 'center', fontVariant: ['tabular-nums'], marginVertical: spacing.md },
  settingsGroup: { backgroundColor: logColors.surface2, borderRadius: radius.md, paddingHorizontal: spacing.lg, marginBottom: spacing.md },
  settingsLabel: { color: colors.textDim, fontSize: 13, fontFamily, marginTop: spacing.md, marginBottom: spacing.sm },
});
