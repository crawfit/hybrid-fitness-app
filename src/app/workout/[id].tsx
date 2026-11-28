import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RestTimer, type RestState } from '@/components/RestTimer';
import { Button, Icon, Loading, Row, Thumb, Txt } from '@/components/ui';
import type { Exercise, SetLog, SetType, WorkoutLog, WorkoutTemplate } from '@/data';
import { today } from '@/lib/dates';
import { formatDuration, uid as makeId } from '@/lib/format';
import { useTicker } from '@/lib/useTicker';
import { mutate, useQuery, useUserId } from '@/state';
import { colors, font, fontFamily, hairline, radius, spacing } from '@/theme';

interface DraftExercise {
  exerciseId: string;
  supersetGroup?: string;
  restSec: number;
  targetReps: string;
  targetRpe?: number;
  notes?: string;
  sets: SetLog[];
}

/**
 * Workout logger (Hevy-style set table). Route param `id` is an AssignedWorkout id,
 * or "new" with `?template=<templateId>` for an unscheduled session.
 */
export default function WorkoutLogger() {
  const { id, template } = useLocalSearchParams<{ id: string; template?: string }>();
  const uid = useUserId();
  const { data } = useQuery(
    async (r) => {
      const assigned = id !== 'new' ? await r.getAssignedWorkout(id) : null;
      const tpl = await r.getTemplate(assigned?.templateId ?? template ?? '');
      const [exercises, history] = await Promise.all([r.listExercises(), r.listWorkoutLogs(uid)]);
      return { assigned, tpl, exercises, history };
    },
    [id, template, uid],
  );
  if (!data) return <Loading />;
  if (!data.tpl) return <Txt>Workout not found.</Txt>;
  return <Logger key={`${data.tpl.id}-${uid}`} {...data} tpl={data.tpl} uid={uid} />;
}

/** Most recent logged sets per exercise (history is newest-first). */
function previousSets(history: WorkoutLog[]): Map<string, SetLog[]> {
  const m = new Map<string, SetLog[]>();
  for (const h of history) for (const e of h.exercises) if (!m.has(e.exerciseId)) m.set(e.exerciseId, e.sets);
  return m;
}

function buildDraft(tpl: WorkoutTemplate, prev: Map<string, SetLog[]>): DraftExercise[] {
  return tpl.exercises.map((te) => {
    const p = prev.get(te.exerciseId)?.filter((s) => s.type === 'normal');
    const w = p?.[p.length - 1]?.weightKg ?? 0;
    const reps = parseInt(te.reps, 10) || 0;
    const sets: SetLog[] = Array.from({ length: te.sets }, () => ({ id: makeId('set'), type: 'normal', weightKg: w, reps, rpe: undefined, done: false }));
    if (te.dropSet) sets.push({ id: makeId('set'), type: 'drop', weightKg: Math.round((w * 0.7) / 2.5) * 2.5, reps: reps + 4, done: false });
    return { exerciseId: te.exerciseId, supersetGroup: te.supersetGroup, restSec: te.restSec, targetReps: te.reps, targetRpe: te.targetRpe, notes: te.notes, sets };
  });
}

function Logger({ tpl, assigned, exercises, history, uid }: { tpl: WorkoutTemplate; assigned: { id: string } | null; exercises: Exercise[]; history: WorkoutLog[]; uid: string }) {
  const prev = useMemo(() => previousSets(history), [history]);
  const [draft, setDraft] = useState(() => buildDraft(tpl, prev));
  const [rest, setRest] = useState<RestState | null>(null);
  const [saving, setSaving] = useState(false);
  const startedAt = useRef(new Date().toISOString()).current;
  const startMs = useRef(Date.now()).current;
  const now = useTicker(true, 1000);
  const name = (exId: string) => exercises.find((e) => e.id === exId)?.name ?? exId;

  const doneSets = draft.reduce((s, e) => s + e.sets.filter((x) => x.done).length, 0);
  const volume = draft.reduce((s, e) => s + e.sets.filter((x) => x.done && x.type !== 'warmup').reduce((a, x) => a + x.weightKg * x.reps, 0), 0);

  const update = (ei: number, si: number, patch: Partial<SetLog>) =>
    setDraft((d) => d.map((e, i) => (i !== ei ? e : { ...e, sets: e.sets.map((s, j) => (j === si ? { ...s, ...patch } : s)) })));

  const addSet = (ei: number, type: SetType) =>
    setDraft((d) =>
      d.map((e, i) => {
        if (i !== ei) return e;
        const last = [...e.sets].reverse().find((s) => s.type === 'normal') ?? e.sets[e.sets.length - 1];
        const weight = type === 'drop' ? Math.round(((last?.weightKg ?? 0) * 0.75) / 2.5) * 2.5 : last?.weightKg ?? 0;
        const set: SetLog = { id: makeId('set'), type, weightKg: weight, reps: last?.reps ?? 8, done: false };
        // warm-ups go first, everything else at the end
        return { ...e, sets: type === 'warmup' ? [set, ...e.sets] : [...e.sets, set] };
      }),
    );

  const removeSet = (ei: number, si: number) => setDraft((d) => d.map((e, i) => (i !== ei ? e : { ...e, sets: e.sets.filter((_, j) => j !== si) })));

  const toggleDone = (ei: number, si: number) => {
    const ex = draft[ei];
    const set = ex.sets[si];
    update(ei, si, { done: !set.done });
    if (set.done) return;
    // Superset: no rest until the last exercise in the group; drop sets flow straight on.
    const nextInGroup = ex.supersetGroup && draft[ei + 1]?.supersetGroup === ex.supersetGroup;
    const nextIsDrop = ex.sets[si + 1]?.type === 'drop';
    if (nextInGroup || nextIsDrop || set.type === 'warmup') {
      setRest(null);
      return;
    }
    setRest({ endsAt: Date.now() + ex.restSec * 1000, totalSec: ex.restSec, label: name(ex.exerciseId) });
  };

  const finish = async () => {
    if (doneSets === 0 || saving) return;
    setSaving(true);
    const log: WorkoutLog = {
      id: makeId('wl'),
      clientId: uid,
      assignedId: assigned?.id,
      templateId: tpl.id,
      name: tpl.name,
      date: today(),
      startedAt,
      durationSec: Math.round((Date.now() - startMs) / 1000),
      exercises: draft
        .map((e) => ({ exerciseId: e.exerciseId, supersetGroup: e.supersetGroup, sets: e.sets.filter((s) => s.done) }))
        .filter((e) => e.sets.length > 0),
    };
    await mutate((r) => r.saveWorkoutLog(log));
    router.replace(`/workout/complete?log=${log.id}&fresh=1`);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['bottom']}>
      <Stack.Screen
        options={{
          title: tpl.name,
          headerRight: () => (
            <Pressable onPress={finish} disabled={doneSets === 0} style={[styles.finish, doneSets === 0 && { opacity: 0.4 }]}>
              <Text style={styles.finishText}>Finish</Text>
            </Pressable>
          ),
        }}
      />
      {/* Summary strip */}
      <View style={styles.summary}>
        <SummaryStat label="Duration" value={formatDuration((now - startMs) / 1000)} accent />
        <SummaryStat label="Volume" value={`${Math.round(volume).toLocaleString()} kg`} />
        <SummaryStat label="Sets" value={String(doneSets)} />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {draft.map((e, ei) => {
          const inGroup = !!e.supersetGroup;
          const groupIdx = inGroup ? draft.filter((x, j) => j <= ei && x.supersetGroup === e.supersetGroup).length : 0;
          const prevSets = prev.get(e.exerciseId) ?? [];
          let workingN = 0;
          let prevN = 0;
          return (
            <View key={ei} style={[styles.exercise, inGroup && styles.superset]}>
              <Row gap={spacing.md}>
                <Thumb size={40} />
                <View style={{ flex: 1, gap: 1 }}>
                  <Txt v="h3" style={{ fontSize: 17 }}>{name(e.exerciseId)}</Txt>
                  {inGroup ? (
                    <Txt v="caption">
                      Superset {e.supersetGroup} · {groupIdx === 1 ? 'no rest, go to next' : 'then rest'}
                    </Txt>
                  ) : null}
                </View>
              </Row>
              <Row gap={6}>
                <Icon name="timer-outline" size={14} color={colors.textDim} />
                <Txt v="caption">
                  Rest {formatDuration(e.restSec)} · target {e.targetReps} reps{e.targetRpe ? ` @ RPE ${e.targetRpe}` : ''}
                </Txt>
              </Row>

              <View>
                <Row style={styles.tableHead} gap={COL_GAP}>
                  <Text style={[styles.th, { width: W.set }]}>Set</Text>
                  <Text style={[styles.th, { flex: 1.4, textAlign: 'left' }]}>Previous</Text>
                  <Text style={[styles.th, { flex: 1 }]}>kg</Text>
                  <Text style={[styles.th, { flex: 1 }]}>Reps</Text>
                  <Text style={[styles.th, { width: W.rpe }]}>RPE</Text>
                  <View style={{ width: W.check, alignItems: 'center' }}>
                    <Icon name="checkmark" size={14} color={colors.textDim} />
                  </View>
                </Row>
                {e.sets.map((s, si) => {
                  if (s.type === 'normal') workingN++;
                  const label = s.type === 'drop' ? 'D' : s.type === 'warmup' ? 'W' : String(workingN);
                  const p = s.type === 'normal' ? prevSets.filter((x) => x.type === 'normal')[prevN++] : prevSets.find((x) => x.type === s.type);
                  return (
                    <Row key={s.id} gap={COL_GAP} style={[styles.setRow, s.done && styles.setRowDone]}>
                      <Pressable onLongPress={() => removeSet(ei, si)} style={{ width: W.set }} accessibilityHint="Long-press to remove set">
                        <Text style={[styles.setLabel, s.type === 'warmup' && { color: colors.amber }, s.type === 'drop' && { color: colors.fat }]}>{label}</Text>
                      </Pressable>
                      <Pressable style={{ flex: 1.4 }} disabled={!p} onPress={() => p && update(ei, si, { weightKg: p.weightKg, reps: p.reps })}>
                        <Text style={styles.prev} numberOfLines={1}>
                          {p ? `${p.weightKg} kg × ${p.reps}` : '—'}
                        </Text>
                      </Pressable>
                      <NumInput value={s.weightKg} onChange={(v) => update(ei, si, { weightKg: v })} decimal done={s.done} />
                      <NumInput value={s.reps} onChange={(v) => update(ei, si, { reps: v })} done={s.done} />
                      <NumInput value={s.rpe} onChange={(v) => update(ei, si, { rpe: v ? Math.min(10, v) : undefined })} decimal width={W.rpe} placeholder="–" done={s.done} />
                      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: s.done }} onPress={() => toggleDone(ei, si)} style={[styles.check, s.done && styles.checkOn]} hitSlop={6}>
                        <Icon name="checkmark" size={18} color={s.done ? colors.text : colors.textDim} />
                      </Pressable>
                    </Row>
                  );
                })}
              </View>

              <Pressable onPress={() => addSet(ei, 'normal')} style={({ pressed }) => [styles.addSet, pressed && { opacity: 0.7 }]}>
                <Icon name="add" size={18} color={colors.text} />
                <Text style={styles.addSetText}>Add set</Text>
              </Pressable>
              <Row gap={spacing.lg} style={{ justifyContent: 'center' }}>
                <TextLink label="Add warm-up" onPress={() => addSet(ei, 'warmup')} />
                <TextLink label="Add drop set" onPress={() => addSet(ei, 'drop')} />
              </Row>
            </View>
          );
        })}
        <Txt v="caption" style={{ textAlign: 'center' }}>
          Tap a previous value to copy it. Long-press a set number to remove it.
        </Txt>
        <Button label={saving ? 'Saving…' : 'Finish workout'} disabled={saving || doneSets === 0} onPress={finish} />
        <View style={{ height: rest ? 96 : 0 }} />
      </ScrollView>
      <RestTimer rest={rest} onChange={setRest} />
    </SafeAreaView>
  );
}

const COL_GAP = 8;
const W = { set: 28, rpe: 44, check: 34 };

function SummaryStat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Txt v="caption">{label}</Txt>
      <Text style={[styles.summaryVal, accent && { color: colors.red }]}>{value}</Text>
    </View>
  );
}

function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8}>
      <Txt v="caption" style={{ fontSize: 13 }}>
        {label}
      </Txt>
    </Pressable>
  );
}

function NumInput({ value, onChange, decimal, width, placeholder, done }: { value: number | undefined; onChange: (v: number) => void; decimal?: boolean; width?: number; placeholder?: string; done?: boolean }) {
  const [text, setText] = useState(value != null ? String(value) : '');
  useEffect(() => {
    // keep in sync when the parent changes the value (e.g. copy from previous)
    const n = parseFloat(text);
    if ((value ?? NaN) !== n && !(value == null && text === '')) setText(value != null ? String(value) : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <TextInput
      value={text}
      placeholder={placeholder}
      placeholderTextColor={colors.textMuted}
      keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
      selectTextOnFocus
      onChangeText={(t) => {
        const clean = t.replace(',', '.').replace(decimal ? /[^0-9.]/g : /[^0-9]/g, '');
        setText(clean);
        const n = parseFloat(clean);
        onChange(isNaN(n) ? 0 : n);
      }}
      style={[styles.num, done && styles.numDone, width ? { width, flex: undefined } : { flex: 1 }]}
    />
  );
}

const styles = StyleSheet.create({
  finish: { backgroundColor: colors.red, borderRadius: radius.sm, paddingHorizontal: 14, paddingVertical: 7, marginRight: spacing.sm },
  finishText: { color: colors.text, fontWeight: font.semibold, fontSize: 15, fontFamily },
  summary: { flexDirection: 'row', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: hairline, borderBottomColor: colors.hairline, width: '100%', maxWidth: 640, alignSelf: 'center' },
  summaryVal: { color: colors.text, fontWeight: font.semibold, fontSize: 17, fontFamily, fontVariant: ['tabular-nums'] },
  content: { paddingTop: spacing.sm, paddingBottom: 120, gap: spacing.lg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  exercise: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.md, borderBottomWidth: hairline, borderBottomColor: colors.hairline },
  superset: { borderLeftWidth: 3, borderLeftColor: colors.fillHigh, paddingLeft: spacing.lg - 3 },
  tableHead: { paddingVertical: 6 },
  th: { color: colors.textDim, fontSize: 12, fontWeight: font.medium, textAlign: 'center', fontFamily },
  setRow: { paddingVertical: 6, borderRadius: radius.sm, marginHorizontal: -6, paddingHorizontal: 6 },
  setRowDone: { backgroundColor: colors.cardHigh },
  setLabel: { color: colors.text, fontWeight: font.semibold, fontSize: 15, textAlign: 'center', fontFamily },
  prev: { color: colors.textDim, fontSize: 14, fontFamily, fontVariant: ['tabular-nums'] },
  num: { backgroundColor: colors.fill, color: colors.text, borderRadius: radius.sm, height: 34, paddingVertical: 0, textAlign: 'center', fontWeight: font.semibold, fontSize: 16, minWidth: 0, fontFamily },
  numDone: { backgroundColor: 'transparent' },
  check: { width: W.check, height: 34, borderRadius: radius.sm, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.red },
  addSet: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.fill, borderRadius: radius.sm, height: 38 },
  addSetText: { color: colors.text, fontWeight: font.semibold, fontSize: 15, fontFamily },
});
