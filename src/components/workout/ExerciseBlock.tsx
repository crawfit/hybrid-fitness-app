import React, { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { Exercise, SetLog, SetType } from '@/data/types';
import { formatClock, formatNum, formatRest } from '@/lib/format';
import { previousFor, setValues, updateExercise, updateSet, type LiveExercise, type LiveSet } from '@/state/workout';
import { colors, font, fontFamily, logColors, radius, spacing } from '@/theme';
import { ActionSheet, Sheet } from '../sheets';
import { Button, Icon } from '../ui';

// ---------------------------------------------------------------- set glyphs

export const SET_TYPE_META: Record<SetType, { glyph: string; color: string; label: string }> = {
  warmup: { glyph: 'W', color: logColors.warm, label: 'Warm Up Set' },
  normal: { glyph: '1', color: colors.text, label: 'Normal Set' },
  failure: { glyph: 'F', color: logColors.fail, label: 'Failure Set' },
  drop: { glyph: 'D', color: logColors.drop, label: 'Drop Set' },
};

/** Working sets are numbered 1..n; W / D / F don't take a number. */
export function setGlyph(sets: { type: SetType }[], idx: number): string {
  const t = sets[idx].type;
  if (t !== 'normal') return SET_TYPE_META[t].glyph;
  return String(sets.slice(0, idx + 1).filter((s) => s.type === 'normal').length);
}

export function formatPrevious(p: SetLog | undefined, kind: Exercise['kind']): string {
  if (!p) return '—';
  if (kind === 'duration') return formatClock(p.durationSec ?? 0);
  if (kind === 'reps_only' || !p.weightKg) return `× ${p.reps}`;
  return `${formatNum(p.weightKg)}kg × ${p.reps}`;
}

const REST_OPTIONS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 75, 90, 105, 120, 135, 150, 165, 180, 210, 240, 270, 300];
const RPE_OPTIONS: [number, string][] = [
  [6, '4+ reps in reserve'],
  [7, '3 reps in reserve'],
  [7.5, '2–3 reps in reserve'],
  [8, '2 reps in reserve'],
  [8.5, '1–2 reps in reserve'],
  [9, '1 rep in reserve'],
  [9.5, 'Maybe 1 rep in reserve'],
  [10, 'No more reps with good form'],
];

// Column widths (fixed so tabular numbers never jitter)
export const COL = { set: 34, kg: 62, reps: 62, rpe: 46, check: 36, gap: 6 };

// ---------------------------------------------------------------- block

export function ExerciseBlock({
  ex,
  meta,
  prev,
  rpeOn,
  supersetColor,
  onToggle,
  onMenu,
  onOpenHistory,
}: {
  ex: LiveExercise;
  meta: Exercise;
  prev: SetLog[];
  rpeOn: boolean;
  supersetColor?: string;
  onToggle: (setId: string) => void;
  onMenu: () => void;
  onOpenHistory: () => void;
}) {
  const [typeFor, setTypeFor] = useState<string | null>(null);
  const [rpeFor, setRpeFor] = useState<string | null>(null);
  const [restOpen, setRestOpen] = useState(false);
  const kind = meta.kind;
  const showRpe = rpeOn && kind !== 'duration';

  const increased = useMemo(() => {
    if (kind !== 'weight_reps') return false;
    const prevMax = Math.max(0, ...prev.filter((p) => p.type === 'normal').map((p) => p.weightKg));
    const nowMax = Math.max(0, ...ex.sets.filter((s) => s.done && s.type === 'normal').map((s) => setValues(s).weightKg));
    return prevMax > 0 && nowMax > prevMax;
  }, [ex.sets, prev, kind]);

  const addSet = () =>
    updateExercise(ex.key, (e) => {
      const last = e.sets[e.sets.length - 1];
      const v = last ? setValues(last) : undefined;
      const set: LiveSet = {
        id: `set_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        type: 'normal',
        weight: '',
        reps: '',
        time: '',
        done: false,
        targetWeight: v?.weightKg || undefined,
        targetReps: v?.reps ? String(v.reps) : last?.targetReps,
        targetTime: v?.durationSec || undefined,
      };
      return { ...e, sets: [...e.sets, set] };
    });

  const removeSet = (id: string) => updateExercise(ex.key, (e) => ({ ...e, sets: e.sets.filter((s) => s.id !== id) }));
  const typeSet = typeFor ? ex.sets.find((s) => s.id === typeFor) : undefined;

  return (
    <View style={[styles.block, supersetColor ? { borderLeftColor: supersetColor, borderLeftWidth: 4, paddingLeft: spacing.lg - 4 } : null]}>
      {/* header */}
      <View style={styles.head}>
        <Pressable onPress={onOpenHistory} style={styles.headMain} accessibilityRole="link">
          <View style={styles.thumb}>
            <Icon name={kind === 'duration' ? 'stopwatch-outline' : kind === 'reps_only' ? 'body-outline' : 'barbell-outline'} size={18} color={colors.textDim} />
          </View>
          <Text style={styles.name}>{meta.name}</Text>
        </Pressable>
        <Pressable onPress={onMenu} hitSlop={12} style={styles.more} accessibilityLabel="Exercise options">
          <Icon name="ellipsis-vertical" size={18} color={colors.textDim} />
        </Pressable>
      </View>

      {/* notes */}
      {ex.pinnedNote ? <Text style={styles.pinned}>{ex.pinnedNote}</Text> : null}
      <TextInput
        value={ex.note}
        onChangeText={(t) => updateExercise(ex.key, (e) => ({ ...e, note: t }))}
        placeholder="Add notes here…"
        placeholderTextColor={colors.textMuted}
        multiline
        style={styles.note}
      />

      {/* rest timer */}
      <View style={styles.restRow}>
        <Pressable onPress={() => setRestOpen(true)} hitSlop={6} style={styles.restBtn}>
          <Icon name="timer-outline" size={16} color={ex.restSec ? logColors.accent : colors.textDim} />
          <Text style={[styles.restText, !ex.restSec && { color: colors.textDim }]}>Rest Timer: {formatRest(ex.restSec)}</Text>
        </Pressable>
        {increased ? (
          <View style={styles.increased}>
            <Icon name="arrow-up-circle" size={15} color={logColors.done} />
            <Text style={styles.increasedText}>Increased Weight</Text>
          </View>
        ) : null}
      </View>

      {/* table */}
      <View style={styles.thead}>
        <Text style={[styles.th, { width: COL.set }]}>SET</Text>
        <Text style={[styles.th, { flex: 1, textAlign: 'left', paddingLeft: 4 }]}>PREVIOUS</Text>
        {kind === 'duration' ? (
          <Text style={[styles.th, { width: COL.kg + COL.reps + COL.gap }]}>TIME</Text>
        ) : kind === 'reps_only' ? (
          <Text style={[styles.th, { width: COL.kg + COL.reps + COL.gap }]}>REPS</Text>
        ) : (
          <>
            <Text style={[styles.th, { width: COL.kg }]}>KG</Text>
            <Text style={[styles.th, { width: COL.reps }]}>REPS</Text>
          </>
        )}
        {showRpe ? <Text style={[styles.th, { width: COL.rpe }]}>RPE</Text> : null}
        <View style={{ width: COL.check, alignItems: 'center' }}>
          <Icon name="checkmark" size={15} color={colors.textDim} />
        </View>
      </View>

      {ex.sets.map((s, i) => (
        <SwipeRow key={s.id} done={s.done} onDelete={() => removeSet(s.id)}>
          <SetRow
            set={s}
            glyph={setGlyph(ex.sets, i)}
            prev={previousFor(prev, ex.sets, i)}
            kind={kind}
            showRpe={showRpe}
            onType={() => setTypeFor(s.id)}
            onRpe={() => setRpeFor(s.id)}
            onToggle={() => onToggle(s.id)}
            onChange={(patch) => updateSet(ex.key, s.id, patch)}
          />
        </SwipeRow>
      ))}

      <Pressable onPress={addSet} style={({ pressed }) => [styles.addSet, pressed && { backgroundColor: colors.fill }]}>
        <Icon name="add" size={18} color={colors.text} />
        <Text style={styles.addSetText}>Add Set</Text>
      </Pressable>

      {/* sheets */}
      <ActionSheet
        visible={!!typeFor}
        onClose={() => setTypeFor(null)}
        title="Select Set Type"
        actions={[
          ...(['warmup', 'normal', 'failure', 'drop'] as SetType[]).map((t) => ({
            label: SET_TYPE_META[t].label,
            glyph: SET_TYPE_META[t].glyph,
            glyphColor: SET_TYPE_META[t].color,
            selected: typeSet?.type === t,
            onPress: () => typeFor && updateSet(ex.key, typeFor, { type: t }),
          })),
          { label: 'Remove Set', icon: 'close' as const, destructive: true, onPress: () => typeFor && removeSet(typeFor) },
        ]}
      />

      <Sheet
        visible={restOpen}
        onClose={() => setRestOpen(false)}
        title="Rest Timer"
        subtitle={meta.name}
        maxHeight="70%"
        footer={<Button label="Done" onPress={() => setRestOpen(false)} />}>
        {REST_OPTIONS.map((sec) => {
          const on = ex.restSec === sec;
          return (
            <Pressable key={sec} onPress={() => updateExercise(ex.key, (e) => ({ ...e, restSec: sec }))} style={[styles.option, on && styles.optionOn]}>
              <Text style={[styles.optionText, on && { color: colors.text, fontWeight: font.semibold }]}>{formatRest(sec)}</Text>
            </Pressable>
          );
        })}
      </Sheet>

      <Sheet visible={!!rpeFor} onClose={() => setRpeFor(null)} title="Rate of Perceived Exertion" subtitle={meta.name}>
        {RPE_OPTIONS.map(([v, hint]) => {
          const on = ex.sets.find((s) => s.id === rpeFor)?.rpe === v;
          return (
            <Pressable
              key={v}
              onPress={() => {
                if (rpeFor) updateSet(ex.key, rpeFor, { rpe: v });
                setRpeFor(null);
              }}
              style={[styles.rpeRow, on && styles.optionOn]}>
              <Text style={styles.rpeVal}>{v}</Text>
              <Text style={styles.rpeHint}>{hint}</Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => {
            if (rpeFor) updateSet(ex.key, rpeFor, { rpe: undefined });
            setRpeFor(null);
          }}
          style={styles.rpeRow}>
          <Text style={[styles.rpeHint, { color: logColors.fail }]}>Clear RPE</Text>
        </Pressable>
      </Sheet>
    </View>
  );
}

// ---------------------------------------------------------------- row

function SetRow({
  set,
  glyph,
  prev,
  kind,
  showRpe,
  onType,
  onRpe,
  onToggle,
  onChange,
}: {
  set: LiveSet;
  glyph: string;
  prev: SetLog | undefined;
  kind: Exercise['kind'];
  showRpe: boolean;
  onType: () => void;
  onRpe: () => void;
  onToggle: () => void;
  onChange: (patch: Partial<LiveSet>) => void;
}) {
  const meta = SET_TYPE_META[set.type];
  const copyPrevious = () => {
    if (!prev) return;
    if (kind === 'duration') onChange({ time: formatClock(prev.durationSec ?? 0) });
    else onChange({ weight: kind === 'weight_reps' && prev.weightKg ? formatNum(prev.weightKg) : set.weight, reps: String(prev.reps) });
  };

  return (
    <View style={[styles.row, set.done && styles.rowDone]}>
      <Pressable onPress={onType} style={{ width: COL.set, alignItems: 'center' }} accessibilityLabel={`Set type ${meta.label}`}>
        {set.pr ? <Icon name="medal" size={20} color={logColors.pr} /> : <Text style={[styles.glyph, { color: set.type === 'normal' ? colors.text : meta.color }]}>{glyph}</Text>}
      </Pressable>
      <Pressable onPress={copyPrevious} disabled={!prev} style={{ flex: 1, paddingLeft: 4 }}>
        <Text style={styles.prev} numberOfLines={1}>
          {formatPrevious(prev, kind)}
        </Text>
      </Pressable>
      {kind === 'duration' ? (
        <Cell value={set.time} placeholder={set.targetTime ? formatClock(set.targetTime) : '00:00'} width={COL.kg + COL.reps + COL.gap} done={set.done} onChange={(t) => onChange({ time: t })} kb="numbers-and-punctuation" />
      ) : kind === 'reps_only' ? (
        <Cell value={set.reps} placeholder={set.targetReps ?? ''} width={COL.kg + COL.reps + COL.gap} done={set.done} onChange={(t) => onChange({ reps: t.replace(/[^0-9]/g, '') })} />
      ) : (
        <>
          <Cell value={set.weight} placeholder={set.targetWeight != null ? formatNum(set.targetWeight) : ''} width={COL.kg} done={set.done} onChange={(t) => onChange({ weight: t.replace(',', '.').replace(/[^0-9.]/g, '') })} kb="decimal-pad" />
          <Cell value={set.reps} placeholder={set.targetReps ?? ''} width={COL.reps} done={set.done} onChange={(t) => onChange({ reps: t.replace(/[^0-9]/g, '') })} />
        </>
      )}
      {showRpe ? (
        <Pressable onPress={onRpe} style={[styles.rpe, set.rpe != null && styles.rpeFilled]}>
          <Text style={[styles.rpeText, set.rpe != null && { color: colors.text }]}>{set.rpe ?? 'RPE'}</Text>
        </Pressable>
      ) : null}
      <Pressable onPress={onToggle} hitSlop={6} accessibilityRole="checkbox" accessibilityState={{ checked: set.done }} style={{ width: COL.check, alignItems: 'center' }}>
        <View style={[styles.check, set.done && styles.checkOn]}>
          <Icon name="checkmark" size={18} color={set.done ? '#fff' : logColors.hairline} />
        </View>
      </Pressable>
    </View>
  );
}

function Cell({ value, placeholder, width, done, onChange, kb = 'number-pad' }: { value: string; placeholder: string; width: number; done: boolean; onChange: (t: string) => void; kb?: 'number-pad' | 'decimal-pad' | 'numbers-and-punctuation' }) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      value={value}
      placeholder={placeholder}
      placeholderTextColor={colors.textMuted}
      onChangeText={onChange}
      keyboardType={kb}
      selectTextOnFocus
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[styles.cell, { width }, done && styles.cellDone, focused && styles.cellFocus]}
    />
  );
}

// ---------------------------------------------------------------- swipe to delete

function SwipeRow({ children, onDelete, done }: { children: React.ReactNode; onDelete: () => void; done: boolean }) {
  const x = useRef(new Animated.Value(0)).current;
  const open = useRef(false);
  const W = 84;
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderMove: (_, g) => x.setValue(Math.max(-W * 1.4, Math.min(0, (open.current ? -W : 0) + g.dx))),
      onPanResponderRelease: (_, g) => {
        const shouldOpen = (open.current ? -W : 0) + g.dx < -W / 2;
        open.current = shouldOpen;
        Animated.spring(x, { toValue: shouldOpen ? -W : 0, useNativeDriver: false, bounciness: 0 }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(x, { toValue: open.current ? -W : 0, useNativeDriver: false, bounciness: 0 }).start();
      },
    }),
  ).current;

  return (
    <View style={styles.swipeWrap}>
      <Pressable onPress={onDelete} style={[styles.deleteBtn, { width: W }]} accessibilityLabel="Delete set">
        <Text style={styles.deleteText}>Delete</Text>
      </Pressable>
      <Animated.View {...pan.panHandlers} style={{ transform: [{ translateX: x }], backgroundColor: done ? colors.bg : colors.bg }}>
        {children}
      </Animated.View>
    </View>
  );
}

// ---------------------------------------------------------------- styles

const styles = StyleSheet.create({
  block: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md, gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumb: { width: 36, height: 36, borderRadius: 18, backgroundColor: logColors.surface2, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1, color: logColors.accent, fontSize: 17, fontWeight: font.bold, fontFamily },
  more: { width: 32, height: 36, alignItems: 'center', justifyContent: 'center' },
  pinned: { color: colors.text, fontSize: 15, lineHeight: 21, fontFamily },
  note: { color: colors.text, fontSize: 15, fontFamily, paddingVertical: 2, minHeight: 22 },
  restRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 2 },
  restBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  restText: { color: logColors.accent, fontSize: 15, fontWeight: font.semibold, fontFamily },
  increased: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  increasedText: { color: logColors.done, fontSize: 13, fontWeight: font.semibold, fontFamily },
  thead: { flexDirection: 'row', alignItems: 'center', gap: COL.gap, paddingTop: spacing.sm, paddingBottom: 4 },
  th: { color: colors.textDim, fontSize: 11, fontWeight: font.semibold, letterSpacing: 0.4, textAlign: 'center', fontFamily },
  swipeWrap: { marginHorizontal: -spacing.lg, overflow: 'hidden' },
  deleteBtn: { position: 'absolute', right: 0, top: 0, bottom: 0, backgroundColor: logColors.fail, alignItems: 'center', justifyContent: 'center' },
  deleteText: { color: '#fff', fontWeight: font.semibold, fontSize: 15, fontFamily },
  row: { flexDirection: 'row', alignItems: 'center', gap: COL.gap, height: 44, paddingHorizontal: spacing.lg },
  rowDone: { backgroundColor: logColors.doneWash },
  glyph: { fontSize: 15, fontWeight: font.bold, fontFamily, fontVariant: ['tabular-nums'] },
  prev: { color: colors.textDim, fontSize: 13, fontFamily, fontVariant: ['tabular-nums'] },
  cell: { height: 34, borderRadius: radius.sm, backgroundColor: logColors.surface2, color: colors.text, textAlign: 'center', fontSize: 16, fontWeight: font.semibold, fontFamily, fontVariant: ['tabular-nums'], paddingVertical: 0, paddingHorizontal: 2, borderWidth: 1.5, borderColor: 'transparent' },
  cellDone: { backgroundColor: 'transparent' },
  cellFocus: { borderColor: logColors.accent },
  rpe: { width: COL.rpe, height: 28, borderRadius: 7, backgroundColor: logColors.surface2, alignItems: 'center', justifyContent: 'center' },
  rpeFilled: { backgroundColor: colors.fill },
  rpeText: { color: colors.textMuted, fontSize: 12, fontWeight: font.semibold, fontFamily, fontVariant: ['tabular-nums'] },
  check: { width: 28, height: 28, borderRadius: 7, borderWidth: 1.5, borderColor: logColors.hairline, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: logColors.done, borderColor: logColors.done },
  addSet: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 44, borderRadius: 10, backgroundColor: logColors.surface2, marginTop: spacing.sm },
  addSetText: { color: colors.text, fontSize: 15, fontWeight: font.semibold, fontFamily },
  option: { height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  optionOn: { backgroundColor: logColors.surface2 },
  optionText: { color: colors.textDim, fontSize: 18, fontFamily, fontVariant: ['tabular-nums'] },
  rpeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingHorizontal: spacing.md, height: 48, borderRadius: radius.sm },
  rpeVal: { width: 36, color: colors.text, fontSize: 18, fontWeight: font.bold, fontFamily, fontVariant: ['tabular-nums'] },
  rpeHint: { color: colors.textDim, fontSize: 15, fontFamily },
});


