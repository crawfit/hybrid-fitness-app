import { router } from 'expo-router';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Dialog, Sheet, SheetAccessory, type DialogButton } from '@/components/sheets';
import { Button, Field, Icon, Loading, Segmented, ToggleRow } from '@/components/ui';
import { ExerciseBlock } from '@/components/workout/ExerciseBlock';
import { ExerciseListSheets, cleanSupersets, supersetColorMap, type ListSheet } from '@/components/workout/ExerciseSheets';
import { ElapsedText, PRBanner, RestBar } from '@/components/workout/LiveBars';
import type { Exercise, SetLog } from '@/data';
import { formatNum, formatRest } from '@/lib/format';
import { useQuery, useUserId } from '@/state';
import {
  discardWorkout,
  previousSets,
  setPrefs,
  toggleSetDone,
  updateWorkout,
  useActiveWorkout,
  usePrefs,
  workoutOps,
  workoutStats,
  type LiveExercise,
} from '@/state/workout';
import { colors, font, fontFamily, hairline, logColors, radius, spacing, outline } from '@/theme';

type LogSheet = null | 'settings' | 'timer' | 'rename';

/**
 * The live workout log (Hevy-style). Full screen, no tab bar.
 * Chevron-down minimises (the session keeps running; a Resume bar shows above the tabs).
 *
 * Performance note: nothing here ticks. Elapsed time (ElapsedText) and the rest
 * bar (RestBar) own their timers, and ExerciseBlock is memoised with stable
 * callbacks, so typing in notes/cells is never interrupted by a re-render.
 */
export default function WorkoutLog() {
  const uid = useUserId();
  const { ready, workout: w } = useActiveWorkout(uid);
  const prefs = usePrefs();
  const [listSheet, setListSheet] = useState<ListSheet>(null);
  const [sheet, setSheet] = useState<LogSheet>(null);
  const [nameDraft, setNameDraft] = useState('');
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
  const supersetColors = useMemo(() => supersetColorMap(w?.exercises ?? []), [w?.exercises]);

  // PREVIOUS lists per exercise, cached so memoised blocks keep stable props
  const prevCache = useMemo(() => new Map<string, SetLog[]>(), [data?.history, prefs.previousSource, w?.templateId]);
  const prevFor = (exerciseId: string) => {
    if (!data) return [];
    if (!prevCache.has(exerciseId)) prevCache.set(exerciseId, previousSets(data.history, exerciseId, prefs, w?.templateId));
    return prevCache.get(exerciseId)!;
  };

  // stable callbacks (read latest values through a ref)
  const live = useRef({ history: data?.history ?? [], meta, prefs });
  live.current = { history: data?.history ?? [], meta, prefs };
  const onToggle = useCallback(
    (exKey: string, setId: string) =>
      toggleSetDone(exKey, setId, {
        history: live.current.history,
        kindOf: (id) => live.current.meta.get(id)?.kind ?? 'weight_reps',
        prefs: live.current.prefs,
      }),
    [],
  );
  const onMenu = useCallback((key: string) => setListSheet({ kind: 'menu', key }), []);
  const onOpenHistory = useCallback((id: string) => router.push(`/exercise/${id}`), []);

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
  const title = w.name === 'Workout' ? 'Workout' : w.name;
  const minimise = () => (router.canGoBack() ? router.back() : router.replace('/train'));

  function confirmDiscard() {
    setDialog({
      title: 'Discard workout?',
      message: 'This workout will be deleted. This cannot be undone.',
      buttons: [
        { label: 'Discard Workout', style: 'destructive', onPress: () => (discardWorkout(), router.replace('/train')) },
        { label: 'Cancel', style: 'cancel' },
      ],
    });
  }

  const finish = () => {
    if (stats.done === 0) {
      setDialog({
        title: 'No completed sets',
        message: 'Check off at least one set to save this workout.',
        buttons: [
          { label: 'Continue Workout', style: 'primary' },
          { label: 'Discard Workout', style: 'destructive', onPress: () => setTimeout(confirmDiscard, 50) },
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

  const removeExercise = (ex: LiveExercise) => {
    const doIt = () => workoutOps.setExercises((list) => cleanSupersets(list.filter((e) => e.key !== ex.key)));
    if (ex.sets.some((s) => s.done))
      setDialog({
        title: `Remove ${nameOf(ex.exerciseId)}?`,
        message: 'Its completed sets will be removed from this workout.',
        buttons: [
          { label: 'Remove Exercise', style: 'destructive', onPress: doIt },
          { label: 'Cancel', style: 'cancel' },
        ],
      });
    else doIt();
  };

  return (
    <SheetAccessory.Provider value={w.rest ? <RestBar /> : null}>
      <SafeAreaView style={styles.screen} edges={['top']}>
        {/* nav: chevron | name + live duration | clock | Finish */}
        <View style={styles.nav}>
          <Pressable onPress={minimise} hitSlop={6} style={styles.navBtn} accessibilityLabel="Minimise workout">
            <Icon name="chevron-down" size={26} color={colors.text} />
          </Pressable>
          <Pressable
            onPress={() => {
              setNameDraft(title);
              setSheet('rename');
            }}
            style={styles.navTitleWrap}
            accessibilityLabel="Rename workout">
            <Text style={styles.navTitle} numberOfLines={1}>
              {title}
            </Text>
            <ElapsedText w={w} style={styles.navTime} />
          </Pressable>
          <Pressable onPress={() => setSheet('timer')} hitSlop={4} style={styles.navBtn} accessibilityLabel="Workout timer">
            <Icon name="alarm-outline" size={24} color={colors.textDim} />
          </Pressable>
          <Pressable onPress={finish} hitSlop={6} style={({ pressed }) => [styles.finish, pressed && { backgroundColor: logColors.accentPressed }]}>
            <Text style={styles.finishText}>Finish</Text>
          </Pressable>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${stats.total ? (stats.done / stats.total) * 100 : 0}%` }]} />
        </View>

        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={{ flex: 1 }}>
            <PRBanner w={w} exerciseName={nameOf} />
            <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
              <View style={styles.stats}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.statLabel}>Duration</Text>
                  <ElapsedText w={w} style={[styles.statValue, { color: logColors.accent }]} />
                </View>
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
                        prev={prevFor(ex.exerciseId)}
                        rpeOn={prefs.rpe}
                        supersetColor={ex.supersetId ? supersetColors.get(ex.supersetId) : undefined}
                        ops={workoutOps}
                        onToggle={onToggle}
                        onMenu={onMenu}
                        onOpenHistory={onOpenHistory}
                      />
                    </View>
                  );
                })
              )}

              <View style={styles.footer}>
                <Button label="Add Exercise" icon="add" onPress={() => router.push('/workout/add-exercise')} />
                <View style={styles.footerRow}>
                  <Pressable onPress={() => setSheet('settings')} style={({ pressed }) => [styles.tonal, pressed && { opacity: 0.7 }]}>
                    <Text style={styles.tonalText}>Settings</Text>
                  </Pressable>
                  <Pressable onPress={confirmDiscard} style={({ pressed }) => [styles.tonal, pressed && { opacity: 0.7 }]}>
                    <Text style={[styles.tonalText, { color: logColors.fail }]}>Discard Workout</Text>
                  </Pressable>
                </View>
              </View>
            </ScrollView>
          </View>
          <RestBar />
        </KeyboardAvoidingView>

        <ExerciseListSheets
          sheet={listSheet}
          setSheet={setListSheet}
          exercises={w.exercises}
          ops={workoutOps}
          nameOf={nameOf}
          kindOf={kindOf}
          onReplace={(key) => router.push(`/workout/add-exercise?replace=${key}`)}
          onRemove={removeExercise}
        />

        <Sheet
          visible={sheet === 'rename'}
          onClose={() => setSheet(null)}
          title="Workout Name"
          footer={
            <Button
              label="Save"
              onPress={() => {
                updateWorkout((x) => ({ ...x, name: nameDraft.trim() || 'Workout' }));
                setSheet(null);
              }}
            />
          }>
          <Field value={nameDraft} onChangeText={setNameDraft} placeholder="Workout" autoFocus selectTextOnFocus />
        </Sheet>

        <Sheet
          visible={sheet === 'timer'}
          onClose={() => setSheet(null)}
          title="Workout Timer"
          footer={
            <View style={{ gap: spacing.sm }}>
              <Button
                label={w.pausedAt ? 'Resume Timer' : 'Pause Timer'}
                onPress={() => updateWorkout((x) => (x.pausedAt ? { ...x, pausedMs: x.pausedMs + (Date.now() - x.pausedAt), pausedAt: null } : { ...x, pausedAt: Date.now() }))}
              />
              <Button variant="secondary" label="Restart Timer" onPress={() => updateWorkout((x) => ({ ...x, startedAt: Date.now(), pausedMs: 0, pausedAt: x.pausedAt ? Date.now() : null }))} />
            </View>
          }>
          <ElapsedText w={w} style={styles.timerBig} />
          <Text style={styles.sheetHint}>
            Started {new Date(w.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            {w.pausedAt ? ' · paused' : ''}
          </Text>
        </Sheet>

        <Sheet visible={sheet === 'settings'} onClose={() => setSheet(null)} title="Workout Settings" footer={<Button label="Done" onPress={() => setSheet(null)} />}>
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
    </SheetAccessory.Provider>
  );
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
  nav: { flexDirection: 'row', alignItems: 'center', height: 52, paddingHorizontal: spacing.xs, gap: 2, width: '100%', maxWidth: 640, alignSelf: 'center' },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  navTitleWrap: { flex: 1, justifyContent: 'center', minHeight: 44, paddingHorizontal: 4 },
  navTitle: { color: colors.text, fontSize: 16, fontWeight: font.semibold, fontFamily },
  navTime: { color: logColors.accent, fontSize: 13, fontWeight: font.semibold, fontFamily, fontVariant: ['tabular-nums'] },
  finish: { backgroundColor: logColors.accent, height: 36, paddingHorizontal: 16, borderRadius: 9, alignItems: 'center', justifyContent: 'center', marginLeft: spacing.xs, marginRight: spacing.sm },
  finishText: { color: colors.text, fontSize: 15, fontWeight: font.bold, fontFamily },
  progressTrack: { height: 3, backgroundColor: colors.border },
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
  tonal: { flex: 1, height: 44, borderRadius: radius.md, backgroundColor: logColors.surface2, borderWidth: 1, borderColor: colors.outline, alignItems: 'center', justifyContent: 'center' },
  tonalText: { color: colors.text, fontSize: 15, fontWeight: font.semibold, fontFamily },
  sheetHint: { color: colors.textDim, fontSize: 14, fontFamily, textAlign: 'center', marginBottom: spacing.md },
  timerBig: { color: logColors.accent, fontSize: 40, fontWeight: font.bold, fontFamily, textAlign: 'center', fontVariant: ['tabular-nums'], marginVertical: spacing.md },
  settingsGroup: { backgroundColor: logColors.surface2, ...outline, borderRadius: radius.md, paddingHorizontal: spacing.lg, marginBottom: spacing.md },
  settingsLabel: { color: colors.textDim, fontSize: 13, fontFamily, marginTop: spacing.md, marginBottom: spacing.sm },
});
