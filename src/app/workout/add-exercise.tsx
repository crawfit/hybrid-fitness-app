import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionSheet, Sheet } from '@/components/sheets';
import { Button, Field, Icon, Loading, Segmented } from '@/components/ui';
import type { Exercise, ExerciseKind } from '@/data';
import { EQUIPMENT, MUSCLES } from '@/data/mock/catalog';
import { uid as makeId } from '@/lib/format';
import { mutate, useQuery, useUserId } from '@/state';
import { getActiveWorkout, liveExercise, previousFor, previousSets, updateWorkout, usePrefs, type LiveSet } from '@/state/workout';
import { colors, font, fontFamily, hairline, logColors, radius, spacing } from '@/theme';

/**
 * Add Exercise picker. Multi-select, then "Add (N)". With `?replace=<exerciseKey>`
 * it swaps that exercise instead (single tap), keeping its set structure.
 */
export default function AddExercise() {
  const { replace } = useLocalSearchParams<{ replace?: string }>();
  const uid = useUserId();
  const prefs = usePrefs();
  const [q, setQ] = useState('');
  const [equipment, setEquipment] = useState<string | null>(null);
  const [muscle, setMuscle] = useState<string | null>(null);
  const [filterSheet, setFilterSheet] = useState<'equipment' | 'muscle' | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [createOpen, setCreateOpen] = useState(false);

  const { data } = useQuery(async (r) => ({ exercises: await r.listExercises(), history: await r.listWorkoutLogs(uid) }), [uid]);

  const recentIds = useMemo(() => {
    const ids: string[] = [];
    for (const l of data?.history ?? []) for (const e of l.exercises) if (!ids.includes(e.exerciseId)) ids.push(e.exerciseId);
    return ids.slice(0, 6);
  }, [data?.history]);

  if (!data) return <Loading />;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/workout/log'));

  const matches = (e: Exercise) => {
    const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const hay = `${e.name} ${e.muscle} ${e.equipment}`.toLowerCase();
    return terms.every((t) => hay.includes(t)) && (!equipment || e.equipment === equipment) && (!muscle || e.muscle === muscle);
  };
  const filtered = data.exercises.filter(matches).sort((a, b) => a.name.localeCompare(b.name));
  const showRecents = !q && !equipment && !muscle;
  const recents = recentIds.map((id) => data.exercises.find((e) => e.id === id)).filter((e): e is Exercise => !!e);

  const commit = (ids: string[]) => {
    const w = getActiveWorkout();
    if (!w) return close();
    if (replace) {
      const ex = data.exercises.find((e) => e.id === ids[0]);
      if (!ex) return;
      const prev = previousSets(data.history, ex.id, prefs, w.templateId);
      updateWorkout((x) => ({
        ...x,
        exercises: x.exercises.map((e) => {
          if (e.key !== replace) return e;
          const sets: LiveSet[] = e.sets.map((s) => ({ ...s, weight: '', reps: '', time: '', done: false, pr: undefined }));
          sets.forEach((s, i) => {
            const p = previousFor(prev, sets, i);
            s.targetWeight = p?.weightKg || undefined;
            s.targetReps = p?.reps ? String(p.reps) : s.targetReps;
            s.targetTime = p?.durationSec;
          });
          return { ...e, exerciseId: ex.id, sets };
        }),
        rest: x.rest?.exerciseKey === replace ? null : x.rest,
      }));
    } else {
      const add = ids.map((id) => data.exercises.find((e) => e.id === id)).filter((e): e is Exercise => !!e).map((e) => liveExercise(e, data.history, prefs, w.templateId));
      updateWorkout((x) => ({ ...x, exercises: [...x.exercises, ...add] }));
    }
    close();
  };

  const toggle = (id: string) => {
    if (replace) return commit([id]);
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  const Row = ({ e }: { e: Exercise }) => {
    const on = selected.includes(e.id);
    return (
      <Pressable onPress={() => toggle(e.id)} style={({ pressed }) => [styles.row, on && styles.rowOn, pressed && !on && { backgroundColor: logColors.surface }]}>
        <View style={[styles.selBar, on && { backgroundColor: logColors.accent }]} />
        <View style={styles.thumb}>
          <Icon name={e.kind === 'duration' ? 'stopwatch-outline' : e.kind === 'reps_only' ? 'body-outline' : 'barbell-outline'} size={18} color={colors.textDim} />
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={styles.name} numberOfLines={1}>
            {e.name}
          </Text>
          <Text style={styles.muscle}>
            {e.muscle}
            {e.custom ? ' · Custom' : ''}
          </Text>
        </View>
        <Pressable onPress={() => router.push(`/exercise/${e.id}`)} hitSlop={10} style={styles.chartBtn} accessibilityLabel={`${e.name} history`}>
          <Icon name="analytics-outline" size={20} color={colors.textDim} />
        </Pressable>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen
        options={{
          title: replace ? 'Replace Exercise' : 'Add Exercise',
          headerLeft: () => (
            <Pressable onPress={close} hitSlop={10}>
              <Text style={styles.navText}>Cancel</Text>
            </Pressable>
          ),
          headerRight: () => (
            <Pressable onPress={() => setCreateOpen(true)} hitSlop={10}>
              <Text style={styles.navText}>Create</Text>
            </Pressable>
          ),
        }}
      />
      <View style={styles.top}>
        <View style={styles.search}>
          <Icon name="search" size={18} color={colors.textDim} />
          <TextInput value={q} onChangeText={setQ} placeholder="Search exercise" placeholderTextColor={colors.textMuted} style={styles.searchInput} autoCorrect={false} />
          {q ? (
            <Pressable onPress={() => setQ('')} hitSlop={8}>
              <Icon name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
        <View style={styles.chips}>
          <Chip label={equipment ?? 'All Equipment'} active={!!equipment} onPress={() => setFilterSheet('equipment')} grow />
          <Chip label={muscle ?? 'All Muscles'} active={!!muscle} onPress={() => setFilterSheet('muscle')} grow />
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 120, width: '100%', maxWidth: 640, alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        {showRecents && recents.length ? (
          <>
            <Text style={styles.section}>Recent Exercises</Text>
            {recents.map((e) => (
              <Row key={`r-${e.id}`} e={e} />
            ))}
          </>
        ) : null}
        <Text style={styles.section}>{showRecents ? 'All Exercises' : `${filtered.length} results`}</Text>
        {filtered.map((e) => (
          <Row key={e.id} e={e} />
        ))}
        {filtered.length === 0 ? <Text style={styles.none}>No exercises found. Tap Create to add your own.</Text> : null}
      </ScrollView>

      {!replace && selected.length ? (
        <View style={styles.bottom}>
          <Button label={`Add ${selected.length} exercise${selected.length > 1 ? 's' : ''}`} onPress={() => commit(selected)} />
        </View>
      ) : null}

      <ActionSheet
        visible={!!filterSheet}
        onClose={() => setFilterSheet(null)}
        title={filterSheet === 'equipment' ? 'Equipment' : 'Muscle Group'}
        actions={[
          {
            label: filterSheet === 'equipment' ? 'All Equipment' : 'All Muscles',
            selected: filterSheet === 'equipment' ? !equipment : !muscle,
            onPress: () => (filterSheet === 'equipment' ? setEquipment(null) : setMuscle(null)),
          },
          ...(filterSheet === 'equipment' ? EQUIPMENT : MUSCLES).map((v) => ({
            label: v,
            selected: (filterSheet === 'equipment' ? equipment : muscle) === v,
            onPress: () => (filterSheet === 'equipment' ? setEquipment(v) : setMuscle(v)),
          })),
        ]}
      />

      <CreateExercise
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(e) => {
          if (replace) commit([e.id]);
          else setSelected((s) => [...s, e.id]);
        }}
      />
    </SafeAreaView>
  );
}

function Chip({ label, active, onPress, grow }: { label: string; active: boolean; onPress: () => void; grow?: boolean }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, grow && styles.chipGrow, active && { backgroundColor: logColors.accent }]}>
      <Text style={[styles.chipText, active && { color: '#fff' }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function CreateExercise({ visible, onClose, onCreated }: { visible: boolean; onClose: () => void; onCreated: (e: Exercise) => void }) {
  const [name, setName] = useState('');
  const [equipment, setEquipment] = useState('Dumbbell');
  const [muscle, setMuscle] = useState('Chest');
  const [kind, setKind] = useState<ExerciseKind>('weight_reps');
  const save = async () => {
    if (!name.trim()) return;
    const e = await mutate((r) => r.createExercise({ id: makeId('cx'), name: name.trim(), equipment, muscle, kind, custom: true }));
    setName('');
    onClose();
    onCreated(e);
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="Create Exercise" maxHeight="90%" footer={<Button label="Save" disabled={!name.trim()} onPress={save} />}>
      <View style={{ gap: spacing.md }}>
        <Field label="Exercise name" value={name} onChangeText={setName} placeholder="e.g. Sandbag Lunge" />
        <Text style={styles.formLabel}>Type</Text>
        <Segmented value={kind} onChange={setKind} options={[{ value: 'weight_reps', label: 'Weight & Reps' }, { value: 'reps_only', label: 'Bodyweight' }, { value: 'duration', label: 'Duration' }]} />
        <Text style={styles.formLabel}>Equipment</Text>
        <View style={styles.wrap}>
          {EQUIPMENT.map((v) => (
            <Chip key={v} label={v} active={equipment === v} onPress={() => setEquipment(v)} />
          ))}
        </View>
        <Text style={styles.formLabel}>Primary muscle</Text>
        <View style={styles.wrap}>
          {MUSCLES.map((v) => (
            <Chip key={v} label={v} active={muscle === v} onPress={() => setMuscle(v)} />
          ))}
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: logColors.canvas },
  navText: { color: logColors.accent, fontSize: 17, fontFamily, paddingHorizontal: spacing.sm },
  top: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.sm, width: '100%', maxWidth: 640, alignSelf: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, height: 40, borderRadius: radius.md, backgroundColor: logColors.surface2, paddingHorizontal: spacing.md },
  searchInput: { flex: 1, color: colors.text, fontSize: 16, fontFamily, height: 40 },
  chips: { flexDirection: 'row', gap: spacing.sm },
  chip: { height: 36, borderRadius: 10, backgroundColor: logColors.surface2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md },
  chipGrow: { flexGrow: 1, flexBasis: 0 },
  chipText: { color: colors.text, fontSize: 14, fontWeight: font.semibold, fontFamily },
  section: { color: colors.textDim, fontSize: 14, fontFamily, paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingRight: spacing.lg, height: 60, borderBottomWidth: hairline, borderBottomColor: logColors.hairline },
  rowOn: { backgroundColor: logColors.accentSoft },
  selBar: { width: 4, alignSelf: 'stretch', backgroundColor: 'transparent', marginRight: spacing.md - 4 },
  thumb: { width: 40, height: 40, borderRadius: 20, backgroundColor: logColors.surface2, alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.text, fontSize: 16, fontWeight: font.semibold, fontFamily },
  muscle: { color: colors.textDim, fontSize: 13, fontFamily },
  chartBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  none: { color: colors.textDim, fontSize: 15, fontFamily, textAlign: 'center', padding: spacing.xl },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: spacing.lg, paddingBottom: spacing.xl, backgroundColor: logColors.canvas, borderTopWidth: hairline, borderTopColor: logColors.hairline },
  formLabel: { color: colors.textDim, fontSize: 13, fontFamily },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
