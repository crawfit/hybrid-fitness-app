import { router } from 'expo-router';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Dialog, Sheet, SheetAccessory, type DialogButton } from '@/components/sheets';
import { ExerciseMedia } from '@/components/covers';
import { Button, Field, Icon, Loading, Segmented, ToggleRow } from '@/components/ui';
import { ExerciseBlock } from '@/components/workout/ExerciseBlock';
import { ExerciseListSheets, cleanSupersets, supersetColorMap, type ListSheet } from '@/components/workout/ExerciseSheets';
import { ElapsedText, PRBanner, RestBar } from '@/components/workout/LiveBars';
import type { Exercise, SetLog } from '@/data';
import { formatDurationCompact, formatRest, formatVolume } from '@/lib/format';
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
import { colors, font, fontFamily, hairline, logColors, radius, spacing, outline, F } from '@/theme';

type LogSheet = null | 'settings' | 'timer' | 'rename';

/**
 * The live workout log. Full screen, no tab bar.
 * Everfit-style paging: one exercise (or one superset) per page, swipe or Previous/Next
 * between them, a segmented progress indicator on top, and a last "Finish" page with the
 * stats, Add Exercise, settings and a big Finish Workout button.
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
  const [page, setPage] = useState(0);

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

  // pages: consecutive exercises sharing a superset form one page; the last page is "Finish"
  const pages = useMemo(() => {
    const out: LiveExercise[][] = [];
    for (const ex of w?.exercises ?? []) {
      const last = out[out.length - 1];
      if (last && ex.supersetId && last[0].supersetId === ex.supersetId) last.push(ex);
      else out.push([ex]);
    }
    return out;
  }, [w?.exercises]);
  const finishPage = pages.length;
  const pageRef = useRef(page);
  pageRef.current = Math.min(page, finishPage);
  const finishPageRef = useRef(finishPage);
  finishPageRef.current = finishPage;
  const go = useCallback((p: number) => setPage(Math.max(0, Math.min(p, finishPageRef.current))), []);

  // jump to newly added exercises (picker returns here)
  const prevCount = useRef<number | null>(null);
  useEffect(() => {
    const n = w?.exercises.length ?? 0;
    if (prevCount.current != null && n > prevCount.current) setPage(Math.max(0, pages.length - 1));
    prevCount.current = n;
  }, [w?.exercises.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const swipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
      onPanResponderRelease: (_, g) => {
        if (g.dx < -60) go(pageRef.current + 1);
        else if (g.dx > 60) go(pageRef.current - 1);
      },
    }),
  ).current;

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
  const current = Math.min(page, finishPage);
  const group = pages[current] ?? [];
  // header counts exercises (same total as the routine card / overview), not pages
  const firstIdx = pages.slice(0, current).reduce((n, g) => n + g.length, 0) + 1;
  const exerciseLabel =
    group.length > 1 ? `Exercises ${firstIdx}–${firstIdx + group.length - 1} of ${w.exercises.length}` : `Exercise ${firstIdx} of ${w.exercises.length}`;
  const title = w.name === 'Workout' ? 'Workout' : w.name;
  const minimise = () => (router.canGoBack() ? router.back() : router.replace('/train'));

  function confirmDiscard() {
    setDialog({
      title: 'Discard workout?',
      message: 'This workout will be deleted. This cannot be undone.',
      buttons: [
        { label: 'Discard workout', style: 'destructive', onPress: () => (discardWorkout(), router.replace('/train')) },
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
          { label: 'Continue workout', style: 'primary' },
          { label: 'Discard workout', style: 'destructive', onPress: () => setTimeout(confirmDiscard, 50) },
        ],
      });
      return;
    }
    if (stats.done < stats.total) {
      setDialog({
        title: 'You have unfinished sets',
        message: 'Unchecked sets won’t be saved.',
        buttons: [
          { label: 'Continue workout', style: 'default' },
          { label: 'End workout', style: 'primary', onPress: () => router.push('/workout/save') },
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
          { label: 'Remove exercise', style: 'destructive', onPress: doIt },
          { label: 'Cancel', style: 'cancel' },
        ],
      });
    else doIt();
  };

  return (
    <SheetAccessory.Provider value={w.rest ? <RestBar compact /> : null}>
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
        {/* progress: one segment per page (green = all sets done, red = current) */}
        <View style={styles.progressWrap}>
          <View style={styles.segments}>
            {pages.map((g, i) => {
              const allDone = g.every((e) => e.sets.length > 0 && e.sets.every((x) => x.done));
              return (
                <Pressable key={g[0].key} onPress={() => go(i)} style={styles.segHit} accessibilityLabel={`Go to exercise ${i + 1}`}>
                  <View style={[styles.seg, allDone && { backgroundColor: logColors.done }, i === current && { backgroundColor: logColors.current }]} />
                </Pressable>
              );
            })}
            <Pressable onPress={() => go(finishPage)} style={styles.flagHit} accessibilityLabel="Finish page">
              <Icon name="flag" size={14} color={current === finishPage ? logColors.current : colors.textMuted} />
            </Pressable>
          </View>
          <Text style={styles.pageLabel}>
            {current === finishPage ? 'Finish' : exerciseLabel} · {stats.done}/{stats.total} sets
          </Text>
        </View>

        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={{ flex: 1 }} {...swipe.panHandlers}>
            <PRBanner w={w} exerciseName={nameOf} />
            <ScrollView key={current} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
              {current < finishPage ? (
                <>
                  {group.length > 1 ? (
                    <Text style={[styles.supersetLabel, { color: supersetColors.get(group[0].supersetId ?? '') ?? colors.textDim }]}>Superset · {group.length} exercises</Text>
                  ) : null}
                  {group.map((ex) => {
                    const m = meta.get(ex.exerciseId);
                    if (!m) return null;
                    return (
                      <View key={ex.key}>
                        <View style={styles.media}>
                          <ExerciseMedia muscle={m.muscle} height={group.length > 1 ? 130 : 190} />
                        </View>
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
                  })}
                  <View style={styles.pager}>
                    <Pressable onPress={() => go(current - 1)} disabled={current === 0} style={({ pressed }) => [styles.pagerBtn, current === 0 && { opacity: 0.35 }, pressed && { opacity: 0.7 }]} accessibilityLabel="Previous exercise">
                      <Icon name="chevron-back" size={18} color={colors.text} />
                      <Text style={styles.pagerText}>Previous</Text>
                    </Pressable>
                    <Pressable onPress={() => go(current + 1)} style={({ pressed }) => [styles.pagerBtn, styles.pagerNext, pressed && { opacity: 0.85 }]} accessibilityLabel={current === finishPage - 1 ? 'Go to finish' : 'Next exercise'}>
                      <Text style={[styles.pagerText, { color: colors.bg }]}>{current === finishPage - 1 ? 'Finish' : 'Next'}</Text>
                      <Icon name={current === finishPage - 1 ? 'flag' : 'chevron-forward'} size={18} color={colors.bg} />
                    </Pressable>
                  </View>
                  <Pressable onPress={() => router.push('/workout/add-exercise')} style={styles.addLink}>
                    <Icon name="add" size={18} color={colors.text} />
                    <Text style={styles.addLinkText}>Add exercise</Text>
                  </Pressable>
                </>
              ) : (
                <View style={styles.finishPage}>
                  {w.exercises.length === 0 ? (
                    <View style={styles.empty}>
                      <Icon name="barbell-outline" size={44} color={colors.textMuted} />
                      <Text style={styles.emptyTitle}>Get started</Text>
                      <Text style={styles.emptyBody}>Add an exercise to start your workout</Text>
                    </View>
                  ) : (
                    <>
                      <Text style={styles.finishTitle}>{stats.done === stats.total ? 'All sets done' : 'Almost there'}</Text>
                      <View style={styles.finishStats}>
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={styles.statLabel}>Duration</Text>
                          <ElapsedText w={w} style={styles.statValue} />
                        </View>
                        <Stat label="Volume" value={formatVolume(stats.volume)} />
                        <Stat label="Sets" value={`${stats.done}/${stats.total}`} />
                      </View>
                      <View style={styles.finishList}>
                        {pages.map((g, i) => (
                          <Pressable key={g[0].key} onPress={() => go(i)} style={({ pressed }) => [styles.finishRow, i > 0 && styles.finishDivider, pressed && { opacity: 0.7 }]}>
                            <Text style={styles.finishName} numberOfLines={2}>
                              {g.map((e) => nameOf(e.exerciseId)).join(' + ')}
                            </Text>
                            <Text style={styles.finishCount}>
                              {g.reduce((n, e) => n + e.sets.filter((x) => x.done).length, 0)}/{g.reduce((n, e) => n + e.sets.length, 0)}
                            </Text>
                            {g.every((e) => e.sets.length > 0 && e.sets.every((x) => x.done)) ? <Icon name="checkmark-circle" size={20} color={logColors.done} /> : <Icon name="ellipse-outline" size={20} color={colors.textMuted} />}
                          </Pressable>
                        ))}
                      </View>
                      <Pressable onPress={finish} style={({ pressed }) => [styles.bigFinish, pressed && { backgroundColor: logColors.accentPressed }]} accessibilityRole="button" accessibilityLabel="Finish workout">
                        <Icon name="flag" size={20} color={colors.text} />
                        <Text style={styles.bigFinishText}>Finish workout</Text>
                      </Pressable>
                    </>
                  )}
                  <Button label="Add exercise" icon="add" variant={w.exercises.length ? 'secondary' : 'primary'} onPress={() => router.push('/workout/add-exercise')} />
                  <View style={styles.footerRow}>
                    <Pressable onPress={() => setSheet('settings')} style={({ pressed }) => [styles.tonal, pressed && { opacity: 0.7 }]}>
                      <Text style={styles.tonalText}>Settings</Text>
                    </Pressable>
                    <Pressable onPress={confirmDiscard} style={({ pressed }) => [styles.tonal, pressed && { opacity: 0.7 }]}>
                      <Text style={[styles.tonalText, { color: logColors.fail }]}>Discard workout</Text>
                    </Pressable>
                  </View>
                </View>
              )}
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
          title="Workout name"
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
          title="Workout timer"
          footer={
            <View style={{ gap: spacing.sm }}>
              <Button
                label={w.pausedAt ? 'Resume timer' : 'Pause timer'}
                onPress={() => updateWorkout((x) => (x.pausedAt ? { ...x, pausedMs: x.pausedMs + (Date.now() - x.pausedAt), pausedAt: null } : { ...x, pausedAt: Date.now() }))}
              />
              <Button variant="secondary" label="Restart timer" onPress={() => updateWorkout((x) => ({ ...x, startedAt: Date.now(), pausedMs: 0, pausedAt: x.pausedAt ? Date.now() : null }))} />
            </View>
          }>
          <ElapsedText w={w} style={styles.timerBig} />
          <Text style={styles.sheetHint}>
            Started {new Date(w.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            {w.pausedAt ? ' · paused' : ''}
          </Text>
        </Sheet>

        <Sheet visible={sheet === 'settings'} onClose={() => setSheet(null)} title="Workout settings" footer={<Button label="Done" onPress={() => setSheet(null)} />}>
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
  navTitle: { color: colors.text, fontSize: 16, ...F.semibold },
  navTime: { color: colors.textDim, fontSize: 13, ...F.semibold, fontVariant: ['tabular-nums'] },
  finish: { backgroundColor: colors.fill, height: 36, paddingHorizontal: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginLeft: spacing.xs, marginRight: spacing.sm },
  finishText: { color: colors.text, fontSize: 16, ...F.semibold },
  progressWrap: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: 6, width: '100%', maxWidth: 640, alignSelf: 'center' },
  segments: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  segHit: { flex: 1, height: 24, justifyContent: 'center', alignItems: 'center' },
  flagHit: { width: 44, height: 44, marginVertical: -10, alignItems: 'center', justifyContent: 'center' },
  seg: { alignSelf: 'stretch', height: 4, borderRadius: 2, backgroundColor: logColors.surface2 },
  pageLabel: { color: colors.textDim, fontSize: 12, ...F.semibold, fontVariant: ['tabular-nums'] },
  supersetLabel: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, fontSize: 12, ...F.semibold },
  media: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  pager: { flexDirection: 'row', gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  pagerBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 52, borderRadius: 999, borderWidth: 1, borderColor: colors.line },
  pagerNext: { backgroundColor: colors.text, borderColor: colors.text },
  pagerText: { color: colors.text, fontSize: 16, ...F.semibold },
  addLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 48, marginTop: spacing.sm },
  addLinkText: { color: colors.text, fontSize: 16, ...F.semibold },
  finishPage: { padding: spacing.lg, gap: spacing.md },
  finishTitle: { color: colors.text, fontSize: 28, lineHeight: 36, ...F.semibold, marginTop: spacing.sm },
  finishStats: { flexDirection: 'row', backgroundColor: logColors.surface, borderRadius: 16, padding: 18 },
  finishList: { backgroundColor: logColors.surface, borderRadius: 16, paddingHorizontal: 18 },
  finishRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52 },
  finishDivider: { borderTopWidth: hairline, borderTopColor: logColors.hairline },
  finishName: { flex: 1, color: colors.text, fontSize: 16, ...F.medium },
  finishCount: { color: colors.textDim, fontSize: 13, ...F.semibold, fontVariant: ['tabular-nums'] },
  bigFinish: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, height: 60, borderRadius: 999, backgroundColor: logColors.accent, marginTop: spacing.sm },
  bigFinishText: { color: colors.text, fontSize: 17, ...F.semibold },
  scroll: { paddingBottom: 140, width: '100%', maxWidth: 640, alignSelf: 'center' },
  stats: { flexDirection: 'row', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: hairline, borderBottomColor: logColors.hairline },
  statLabel: { color: colors.textDim, fontSize: 12, ...F.regular },
  statValue: { color: colors.text, fontSize: 17, ...F.semibold, fontVariant: ['tabular-nums'] },
  blockSep: { borderBottomWidth: hairline, borderBottomColor: logColors.hairline, paddingBottom: spacing.sm },
  empty: { alignItems: 'center', gap: spacing.sm, paddingTop: 56, paddingBottom: spacing.xl },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl },
  emptyTitle: { color: colors.text, fontSize: 17, ...F.semibold, marginTop: spacing.sm },
  emptyBody: { color: colors.textDim, fontSize: 16, ...F.regular },
  footer: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl, gap: spacing.md },
  footerRow: { flexDirection: 'row', gap: spacing.md },
  tonal: { flex: 1, height: 44, borderRadius: radius.md, backgroundColor: logColors.surface2, borderWidth: 1, borderColor: colors.outline, alignItems: 'center', justifyContent: 'center' },
  tonalText: { color: colors.text, fontSize: 16, ...F.semibold },
  sheetHint: { color: colors.textDim, fontSize: 13, ...F.regular, textAlign: 'center', marginBottom: spacing.md },
  timerBig: { color: colors.text, fontSize: 34, ...F.semibold, textAlign: 'center', fontVariant: ['tabular-nums'], marginVertical: spacing.md },
  settingsGroup: { backgroundColor: logColors.surface2, borderRadius: radius.md, paddingHorizontal: spacing.lg, marginBottom: spacing.md },
  settingsLabel: { color: colors.textDim, fontSize: 13, ...F.regular, marginTop: spacing.md, marginBottom: spacing.sm },
});
