import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RestTimer, type RestState } from '@/components/RestTimer';
import { Button, Card, Icon, Loading, Pill, Row, Txt } from '@/components/ui';
import type { Exercise, SetLog, SetType, WorkoutLog, WorkoutTemplate } from '@/data';
import { today } from '@/lib/dates';
import { formatDuration, uid as makeId } from '@/lib/format';
import { useTicker } from '@/lib/useTicker';
import { mutate, useQuery, useUserId } from '@/state';
import { colors, radius, spacing } from '@/theme';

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
 * Workout logger. Route param `id` is an AssignedWorkout id, or "new" with
 * `?template=<templateId>` for an unscheduled session.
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

function buildDraft(tpl: WorkoutTemplate, history: WorkoutLog[]): DraftExercise[] {
  const lastWeight = (exId: string) => {
    for (const h of history) {
      const ex = h.exercises.find((e) => e.exerciseId === exId);
      const s = ex?.sets.filter((x) => x.type === 'normal' && x.done).pop();
      if (s) return s.weightKg;
    }
    return 0;
  };
  return tpl.exercises.map((te) => {
    const w = lastWeight(te.exerciseId);
    const reps = parseInt(te.reps, 10) || 0;
    const sets: SetLog[] = Array.from({ length: te.sets }, () => ({ id: makeId('set'), type: 'normal', weightKg: w, reps, rpe: undefined, done: false }));
    if (te.dropSet) sets.push({ id: makeId('set'), type: 'drop', weightKg: Math.round((w * 0.7) / 2.5) * 2.5, reps: reps + 4, done: false });
    return { exerciseId: te.exerciseId, supersetGroup: te.supersetGroup, restSec: te.restSec, targetReps: te.reps, targetRpe: te.targetRpe, notes: te.notes, sets };
  });
}

function Logger({ tpl, assigned, exercises, history, uid }: { tpl: WorkoutTemplate; assigned: { id: string } | null; exercises: Exercise[]; history: WorkoutLog[]; uid: string }) {
  const [draft, setDraft] = useState(() => buildDraft(tpl, history));
  const [rest, setRest] = useState<RestState | null>(null);
  const [saving, setSaving] = useState(false);
  const startedAt = useRef(new Date().toISOString()).current;
  const startMs = useRef(Date.now()).current;
  const now = useTicker(true, 1000);
  const name = (exId: string) => exercises.find((e) => e.id === exId)?.name ?? exId;

  const doneSets = draft.reduce((s, e) => s + e.sets.filter((x) => x.done).length, 0);
  const totalSets = draft.reduce((s, e) => s + e.sets.length, 0);

  const update = (ei: number, si: number, patch: Partial<SetLog>) =>
    setDraft((d) => d.map((e, i) => (i !== ei ? e : { ...e, sets: e.sets.map((s, j) => (j === si ? { ...s, ...patch } : s)) })));

  const addSet = (ei: number, type: SetType) =>
    setDraft((d) =>
      d.map((e, i) => {
        if (i !== ei) return e;
        const last = [...e.sets].reverse().find((s) => s.type === 'normal') ?? e.sets[e.sets.length - 1];
        const weight = type === 'drop' ? Math.round(((last?.weightKg ?? 0) * 0.75) / 2.5) * 2.5 : last?.weightKg ?? 0;
        return { ...e, sets: [...e.sets, { id: makeId('set'), type, weightKg: weight, reps: last?.reps ?? 8, done: false }] };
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
    if (nextInGroup || nextIsDrop) {
      setRest(null);
      return;
    }
    setRest({ endsAt: Date.now() + ex.restSec * 1000, totalSec: ex.restSec, label: name(ex.exerciseId) });
  };

  const finish = async () => {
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

  // Group consecutive exercises sharing a superset letter.
  const blocks = useMemo(() => {
    const out: { group?: string; idx: number[] }[] = [];
    draft.forEach((e, i) => {
      const prev = out[out.length - 1];
      if (e.supersetGroup && prev?.group === e.supersetGroup) prev.idx.push(i);
      else out.push({ group: e.supersetGroup, idx: [i] });
    });
    return out;
  }, [draft]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['bottom']}>
      <Stack.Screen options={{ title: tpl.name, headerRight: () => <Text style={styles.clock}>{formatDuration((now - startMs) / 1000)}</Text> }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="label">{doneSets}/{totalSets} sets</Txt>
          <Txt v="label" color={colors.red}>{tpl.focus}</Txt>
        </Row>
        {blocks.map((b, bi) => (
          <View key={bi} style={b.group ? styles.superset : undefined}>
            {b.group ? <Txt v="label" color={colors.red} style={{ marginBottom: 6 }}>Superset {b.group} · no rest between</Txt> : null}
            <View style={{ gap: spacing.md }}>
              {b.idx.map((ei) => {
                const e = draft[ei];
                let workingN = 0;
                return (
                  <Card key={ei} style={{ gap: spacing.sm }}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <Txt v="h2" style={{ flex: 1 }}>{name(e.exerciseId)}</Txt>
                      {b.group ? <Pill label={`${b.group}${b.idx.indexOf(ei) + 1}`} /> : null}
                    </Row>
                    <Txt v="small">
                      Target {e.targetReps} reps{e.targetRpe ? ` @ RPE ${e.targetRpe}` : ''} · rest {e.restSec}s
                    </Txt>
                    <Row style={styles.headRow}>
                      <Text style={[styles.head, { width: 34 }]}>SET</Text>
                      <Text style={[styles.head, { flex: 1 }]}>KG</Text>
                      <Text style={[styles.head, { flex: 1 }]}>REPS</Text>
                      <Text style={[styles.head, { width: 52 }]}>RPE</Text>
                      <View style={{ width: 40 }} />
                    </Row>
                    {e.sets.map((s, si) => {
                      if (s.type === 'normal') workingN++;
                      const label = s.type === 'drop' ? 'D' : s.type === 'warmup' ? 'W' : String(workingN);
                      return (
                        <Row key={s.id} style={[styles.setRow, s.done && styles.setDone]}>
                          <Pressable onLongPress={() => removeSet(ei, si)} style={{ width: 34 }}>
                            <Text style={[styles.setLabel, s.type === 'drop' && { color: colors.amber }, s.type === 'warmup' && { color: colors.textMuted }]}>{label}</Text>
                          </Pressable>
                          <NumInput value={s.weightKg} onChange={(v) => update(ei, si, { weightKg: v })} decimal />
                          <NumInput value={s.reps} onChange={(v) => update(ei, si, { reps: v })} />
                          <NumInput value={s.rpe} onChange={(v) => update(ei, si, { rpe: v ? Math.min(10, v) : undefined })} decimal width={52} placeholder="–" />
                          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: s.done }} onPress={() => toggleDone(ei, si)} style={[styles.doneBtn, s.done && styles.doneBtnOn]}>
                            <Icon name="checkmark" size={20} color={s.done ? '#fff' : colors.textMuted} />
                          </Pressable>
                        </Row>
                      );
                    })}
                    <Row gap={spacing.sm}>
                      <Button small variant="secondary" icon="add" label="Set" onPress={() => addSet(ei, 'normal')} />
                      <Button small variant="secondary" icon="trending-down" label="Drop set" onPress={() => addSet(ei, 'drop')} />
                      <Button small variant="ghost" label="Warm-up" onPress={() => addSet(ei, 'warmup')} />
                    </Row>
                  </Card>
                );
              })}
            </View>
          </View>
        ))}
        <Txt v="small" style={{ textAlign: 'center' }}>Long-press a set number to remove it.</Txt>
        <Button label={saving ? 'Saving…' : 'Finish workout'} icon="flag" disabled={saving || doneSets === 0} onPress={finish} />
        <View style={{ height: rest ? 90 : 0 }} />
      </ScrollView>
      <RestTimer rest={rest} onChange={setRest} />
    </SafeAreaView>
  );
}

function NumInput({ value, onChange, decimal, width, placeholder }: { value: number | undefined; onChange: (v: number) => void; decimal?: boolean; width?: number; placeholder?: string }) {
  const [text, setText] = useState(value != null && value !== 0 ? String(value) : value === 0 ? '0' : '');
  useEffect(() => {
    // keep in sync when parent changes the value (e.g. add set copies weight)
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
      style={[styles.num, width ? { width, flex: undefined } : { flex: 1 }]}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 120, width: '100%', maxWidth: 640, alignSelf: 'center' },
  clock: { color: colors.red, fontWeight: '900', fontSize: 16, marginRight: spacing.md, fontVariant: ['tabular-nums'] },
  superset: { borderLeftWidth: 3, borderLeftColor: colors.red, paddingLeft: spacing.sm },
  headRow: { gap: spacing.sm },
  head: { color: colors.textMuted, fontSize: 10, fontWeight: '900', letterSpacing: 1, textAlign: 'center' },
  setRow: { gap: spacing.sm, paddingVertical: 4, borderRadius: radius.sm },
  setDone: { backgroundColor: '#0F1F14' },
  setLabel: { color: colors.text, fontWeight: '900', fontSize: 16, textAlign: 'center' },
  num: { backgroundColor: colors.surfaceHigh, color: colors.text, borderRadius: radius.sm, paddingVertical: 10, textAlign: 'center', fontWeight: '800', fontSize: 16, borderWidth: 1, borderColor: colors.border, minWidth: 0 },
  doneBtn: { width: 40, height: 40, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  doneBtnOn: { backgroundColor: colors.green, borderColor: colors.green },
});
