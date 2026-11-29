import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { Exercise, SetLog, SetType } from '@/data/types';
import { formatClock, formatNum, formatRest, uid } from '@/lib/format';
import { opsUpdateExercise, opsUpdateSet, previousFor, setValues, type ExerciseOps, type LiveExercise, type LiveSet } from '@/state/workout';
import { colors, font, fontFamily, logColors, radius, spacing, outline, F } from '@/theme';
import { ActionSheet, Sheet } from '../sheets';
import { Button, Icon } from '../ui';
import { ExerciseThumb } from './ExerciseThumb';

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

// Column widths (fixed so tabular numbers never jitter). Check column = 44pt hit area.
export const COL = { set: 34, kg: 66, reps: 62, rpe: 44, check: 48, gap: 6 };

export type BlockMode = 'live' | 'edit';

// ---------------------------------------------------------------- block

interface BlockProps {
  ex: LiveExercise;
  meta: Exercise;
  prev: SetLog[];
  rpeOn: boolean;
  supersetColor?: string;
  mode?: BlockMode;
  ops: ExerciseOps;
  /** stable callbacks (keyed by exercise) so the block can be memoised */
  onToggle?: (exKey: string, setId: string) => void;
  onMenu: (exKey: string) => void;
  onOpenHistory: (exerciseId: string) => void;
}

function ExerciseBlockImpl({ ex, meta, prev, rpeOn, supersetColor, mode = 'live', ops, onToggle, onMenu, onOpenHistory }: BlockProps) {
  const [typeFor, setTypeFor] = useState<string | null>(null);
  const [rpeFor, setRpeFor] = useState<string | null>(null);
  const [restOpen, setRestOpen] = useState(false);
  const kind = meta.kind;
  const live = mode === 'live';
  const showRpe = live && rpeOn && kind !== 'duration';

  const increased = useMemo(() => {
    if (!live || kind !== 'weight_reps') return false;
    const prevMax = Math.max(0, ...prev.filter((p) => p.type === 'normal').map((p) => p.weightKg));
    const nowMax = Math.max(0, ...ex.sets.filter((s) => s.done && s.type === 'normal').map((s) => setValues(s).weightKg));
    return prevMax > 0 && nowMax > prevMax;
  }, [ex.sets, prev, kind, live]);

  const addSet = () =>
    opsUpdateExercise(ops, ex.key, (e) => {
      const last = e.sets[e.sets.length - 1];
      const v = last ? setValues(last) : undefined;
      const set: LiveSet = live
        ? { id: uid('set'), type: 'normal', weight: '', reps: '', time: '', done: false, targetWeight: v?.weightKg || undefined, targetReps: v?.reps ? String(v.reps) : last?.targetReps, targetTime: v?.durationSec || undefined }
        : { id: uid('set'), type: 'normal', weight: last?.weight ?? '', reps: last?.reps ?? '', time: last?.time ?? '', done: false };
      return { ...e, sets: [...e.sets, set] };
    });

  const removeSet = (id: string) => opsUpdateExercise(ops, ex.key, (e) => ({ ...e, sets: e.sets.filter((s) => s.id !== id) }));
  const activeIdx = live ? ex.sets.findIndex((s) => !s.done) : -1;
  const markAll = () => ex.sets.filter((s) => !s.done).forEach((s) => onToggle?.(ex.key, s.id));
  const typeSet = typeFor ? ex.sets.find((s) => s.id === typeFor) : undefined;
  const wide = COL.kg + COL.reps + COL.gap;

  return (
    <View style={[styles.block, supersetColor ? { borderLeftColor: supersetColor, borderLeftWidth: 4, paddingLeft: spacing.lg - 4 } : null]}>
      {/* header */}
      <View style={styles.head}>
        <Pressable onPress={() => onOpenHistory(meta.id)} style={styles.headMain} accessibilityRole="link" hitSlop={4}>
          <ExerciseThumb muscle={meta.muscle} size={38} />
          <Text style={styles.name}>{meta.name}</Text>
        </Pressable>
        <Pressable onPress={() => onMenu(ex.key)} hitSlop={6} style={styles.more} accessibilityLabel="Exercise options">
          <Icon name="ellipsis-vertical" size={20} color={colors.textDim} />
        </Pressable>
      </View>

      {/* notes */}
      {live && ex.pinnedNote ? <Text style={styles.pinned}>{ex.pinnedNote}</Text> : null}
      <NoteInput
        value={live ? ex.note : ex.pinnedNote ?? ''}
        placeholder={live ? 'Add notes here…' : 'Add routine notes here…'}
        onChange={(t) => opsUpdateExercise(ops, ex.key, (e) => (live ? { ...e, note: t } : { ...e, pinnedNote: t }))}
      />

      {/* rest timer */}
      <View style={styles.restRow}>
        <Pressable onPress={() => setRestOpen(true)} hitSlop={10} style={styles.restBtn}>
          <Icon name="timer-outline" size={16} color={ex.restSec ? logColors.accent : colors.textDim} />
          <Text style={[styles.restText, !ex.restSec && { color: colors.textDim }]}>Rest Timer: {formatRest(ex.restSec)}</Text>
        </Pressable>
        {increased ? (
          <View style={styles.increased}>
            <Icon name="arrow-up-circle" size={15} color={logColors.done} />
            <Text style={styles.increasedText}>Increased Weight</Text>
          </View>
        ) : null}
        {live && activeIdx >= 0 && ex.sets.length > 1 ? (
          <Pressable onPress={markAll} style={({ pressed }) => [styles.markAll, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityLabel={`Mark all sets of ${meta.name} done`}>
            <Icon name="checkmark-done" size={16} color={logColors.done} />
            <Text style={styles.markAllText}>Mark all</Text>
          </Pressable>
        ) : null}
      </View>

      {/* table */}
      <View style={styles.thead}>
        <Text style={[styles.th, { width: COL.set }]}>SET</Text>
        {live ? <Text style={[styles.th, { flex: 1, textAlign: 'left', paddingLeft: 4 }]}>PREV</Text> : null}
        {kind === 'duration' ? (
          <Text style={[styles.th, live ? { width: wide } : { flex: 1 }]}>TIME</Text>
        ) : kind === 'reps_only' ? (
          <Text style={[styles.th, live ? { width: wide } : { flex: 1 }]}>REPS</Text>
        ) : (
          <>
            <Text style={[styles.th, live ? { width: COL.kg } : { flex: 1 }]}>KG</Text>
            <Text style={[styles.th, live ? { width: COL.reps } : { flex: 1 }]}>REPS</Text>
          </>
        )}
        {showRpe ? <Text style={[styles.th, { width: COL.rpe }]}>RPE</Text> : null}
        {live ? (
          <View style={{ width: COL.check, alignItems: 'center' }}>
            <Icon name="checkmark" size={15} color={colors.textDim} />
          </View>
        ) : null}
      </View>

      {ex.sets.map((s, i) => (
        <SwipeRow key={s.id} onDelete={() => removeSet(s.id)}>
          <SetRow
            set={s}
            glyph={setGlyph(ex.sets, i)}
            prev={previousFor(prev, ex.sets, i)}
            kind={kind}
            live={live}
            active={i === activeIdx}
            showRpe={showRpe}
            onType={() => setTypeFor(s.id)}
            onRpe={() => setRpeFor(s.id)}
            onToggle={() => onToggle?.(ex.key, s.id)}
            onChange={(patch) => opsUpdateSet(ops, ex.key, s.id, patch)}
          />
        </SwipeRow>
      ))}

      <Pressable onPress={addSet} style={({ pressed }) => [styles.addSet, pressed && { opacity: 0.7 }]}>
        <Icon name="add" size={18} color={colors.text} />
        <Text style={styles.addSetText}>Add Set</Text>
      </Pressable>

      {/* per-exercise sheets */}
      <ActionSheet
        visible={!!typeFor}
        onClose={() => setTypeFor(null)}
        title="Select Set Type"
        actions={[
          ...(['warmup', 'normal', 'failure', 'drop'] as SetType[]).map((t) => ({
            label: SET_TYPE_META[t].label,
            glyph: t === 'normal' ? setGlyph(ex.sets.map((x) => (x.id === typeFor ? { type: 'normal' as SetType } : x)), Math.max(0, ex.sets.findIndex((x) => x.id === typeFor))) : SET_TYPE_META[t].glyph,
            glyphColor: SET_TYPE_META[t].color,
            selected: typeSet?.type === t,
            onPress: () => typeFor && opsUpdateSet(ops, ex.key, typeFor, { type: t }),
          })),
          { label: 'Remove Set', icon: 'close' as const, destructive: true, onPress: () => typeFor && removeSet(typeFor) },
        ]}
      />

      <Sheet visible={restOpen} onClose={() => setRestOpen(false)} title="Rest Timer" subtitle={meta.name} maxHeight="70%" footer={<Button label="Done" onPress={() => setRestOpen(false)} />}>
        {REST_OPTIONS.map((sec) => {
          const on = ex.restSec === sec;
          return (
            <Pressable key={sec} onPress={() => opsUpdateExercise(ops, ex.key, (e) => ({ ...e, restSec: sec }))} style={[styles.option, on && styles.optionOn]}>
              <Text style={[styles.optionText, on && { color: colors.text, ...F.semibold }]}>{formatRest(sec)}</Text>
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
                if (rpeFor) opsUpdateSet(ops, ex.key, rpeFor, { rpe: v });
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
            if (rpeFor) opsUpdateSet(ops, ex.key, rpeFor, { rpe: undefined });
            setRpeFor(null);
          }}
          style={styles.rpeRow}>
          <Text style={[styles.rpeHint, { color: logColors.fail }]}>Clear RPE</Text>
        </Pressable>
      </Sheet>
    </View>
  );
}

/** Memoised: re-renders only when this exercise (or its inputs) change — never on timer ticks. */
export const ExerciseBlock = memo(ExerciseBlockImpl);

// ---------------------------------------------------------------- row

function SetRow({
  set,
  glyph,
  prev,
  kind,
  live,
  active,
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
  live: boolean;
  /** first unchecked set: gets the thin red accent bar */
  active?: boolean;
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
  const wide = COL.kg + COL.reps + COL.gap;
  const cellW = (w: number) => (live ? { width: w } : { flex: 1 });

  return (
    <View style={[styles.row, set.done && styles.rowDone]}>
      {active ? <View style={styles.activeBar} /> : null}
      <Pressable onPress={onType} hitSlop={{ top: 6, bottom: 6, left: 8, right: 4 }} style={styles.setCell} accessibilityLabel={`Set type ${meta.label}`}>
        <Text style={[styles.glyph, { color: set.type === 'normal' ? colors.text : meta.color }]}>{glyph}</Text>
      </Pressable>
      {live ? (
        <Pressable onPress={copyPrevious} disabled={!prev} style={styles.prevCell} hitSlop={{ top: 6, bottom: 6 }}>
          {set.pr ? <Icon name="medal" size={14} color={logColors.pr} /> : null}
          <Text style={styles.prev} numberOfLines={1}>
            {formatPrevious(prev, kind)}
          </Text>
        </Pressable>
      ) : null}
      {kind === 'duration' ? (
        <Cell value={set.time} placeholder={set.targetTime ? formatClock(set.targetTime) : '00:00'} style={cellW(wide)} done={set.done} onChange={(t) => onChange({ time: t })} kb="numbers-and-punctuation" />
      ) : kind === 'reps_only' ? (
        <Cell value={set.reps} placeholder={set.targetReps ?? (live ? '' : 'reps')} style={cellW(wide)} done={set.done} onChange={(t) => onChange({ reps: live ? t.replace(/[^0-9]/g, '') : t.replace(/[^0-9-]/g, '') })} />
      ) : (
        <>
          <Cell value={set.weight} placeholder={set.targetWeight != null ? formatNum(set.targetWeight) : live ? '' : 'kg'} style={cellW(COL.kg)} done={set.done} onChange={(t) => onChange({ weight: t.replace(',', '.').replace(/[^0-9.]/g, '') })} kb="decimal-pad" />
          <Cell value={set.reps} placeholder={set.targetReps ?? (live ? '' : 'reps')} style={cellW(COL.reps)} done={set.done} onChange={(t) => onChange({ reps: live ? t.replace(/[^0-9]/g, '') : t.replace(/[^0-9-]/g, '') })} />
        </>
      )}
      {showRpe ? (
        <Pressable onPress={onRpe} hitSlop={{ top: 8, bottom: 8 }} style={[styles.rpe, set.rpe != null && styles.rpeFilled]}>
          <Text style={[styles.rpeText, set.rpe != null && { color: colors.text }]}>{set.rpe ?? 'RPE'}</Text>
        </Pressable>
      ) : null}
      {live ? (
        <Pressable onPress={onToggle} accessibilityRole="checkbox" accessibilityState={{ checked: set.done }} style={styles.checkCell}>
          <View style={[styles.check, set.done && styles.checkOn]}>
            <Icon name="checkmark" size={20} color={set.done ? colors.bg : colors.textMuted} />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Numeric cell. Holds its own text while focused so store updates and
 * re-renders can never reset what the user is typing.
 */
function Cell({ value, placeholder, style, done, onChange, kb = 'number-pad' }: { value: string; placeholder: string; style: object; done: boolean; onChange: (t: string) => void; kb?: 'number-pad' | 'decimal-pad' | 'numbers-and-punctuation' }) {
  const [focused, setFocused] = useState(false);
  const [text, setText] = useState(value);
  useEffect(() => {
    if (!focused) setText(value);
  }, [value, focused]);
  return (
    <TextInput
      value={focused ? text : value}
      placeholder={placeholder}
      placeholderTextColor={colors.textMuted}
      onChangeText={(t) => {
        setText(t);
        onChange(t);
      }}
      keyboardType={kb}
      selectTextOnFocus
      onFocus={() => {
        setText(value);
        setFocused(true);
      }}
      onBlur={() => setFocused(false)}
      style={[styles.cell, style, done && styles.cellDone, focused && styles.cellFocus]}
    />
  );
}

/** Multiline note that keeps local text while focused (no lost keystrokes during timer ticks). */
function NoteInput({ value, placeholder, onChange }: { value: string; placeholder: string; onChange: (t: string) => void }) {
  const [focused, setFocused] = useState(false);
  const [text, setText] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!focused) setText(value);
  }, [value, focused]);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  return (
    <TextInput
      value={text}
      onChangeText={(t) => {
        setText(t);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => onChange(t), 250);
      }}
      onFocus={() => setFocused(true)}
      onBlur={() => {
        setFocused(false);
        if (timer.current) clearTimeout(timer.current);
        if (text !== value) onChange(text);
      }}
      placeholder={placeholder}
      placeholderTextColor={colors.textMuted}
      multiline
      style={styles.note}
    />
  );
}

// ---------------------------------------------------------------- swipe to delete

function SwipeRow({ children, onDelete }: { children: React.ReactNode; onDelete: () => void }) {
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
      <Animated.View {...pan.panHandlers} style={{ transform: [{ translateX: x }], backgroundColor: colors.bg }}>
        {children}
      </Animated.View>
    </View>
  );
}

// ---------------------------------------------------------------- styles

const styles = StyleSheet.create({
  block: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md, gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  headMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  name: { flex: 1, color: logColors.accent, fontSize: 17, ...F.bold },
  more: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  pinned: { color: colors.text, fontSize: 15, lineHeight: 21, ...F.regular },
  note: { color: colors.text, fontSize: 15, ...F.regular, paddingVertical: 4, minHeight: 26 },
  restRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  restBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  restText: { color: logColors.accent, fontSize: 15, ...F.semibold },
  increased: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  increasedText: { color: logColors.done, fontSize: 13, ...F.semibold },
  thead: { flexDirection: 'row', alignItems: 'center', gap: COL.gap, paddingTop: spacing.sm, paddingBottom: 4 },
  th: { color: colors.textDim, fontSize: 11, ...F.semibold, letterSpacing: 0.4, textAlign: 'center' },
  swipeWrap: { marginHorizontal: -spacing.lg, overflow: 'hidden' },
  deleteBtn: { position: 'absolute', right: 0, top: 0, bottom: 0, backgroundColor: logColors.fail, alignItems: 'center', justifyContent: 'center' },
  deleteText: { color: colors.text, ...F.semibold, fontSize: 15 },
  row: { flexDirection: 'row', alignItems: 'center', gap: COL.gap, height: 56, paddingHorizontal: spacing.lg },
  activeBar: { position: 'absolute', left: 0, top: 8, bottom: 8, width: 3, borderTopRightRadius: 3, borderBottomRightRadius: 3, backgroundColor: logColors.accent },
  rowDone: { backgroundColor: logColors.doneWash },
  setCell: { width: COL.set, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  glyph: { fontSize: 16, ...F.bold, fontVariant: ['tabular-nums'] },
  prevCell: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 3, paddingLeft: 2, height: 40 },
  prev: { flexShrink: 1, color: colors.textDim, fontSize: 13, ...F.regular, fontVariant: ['tabular-nums'] },
  cell: { height: 44, borderRadius: 10, backgroundColor: logColors.surface2, color: colors.text, textAlign: 'center', fontSize: 17, ...F.semibold, fontVariant: ['tabular-nums'], paddingVertical: 0, paddingHorizontal: 2, borderWidth: 1, borderColor: colors.line, minWidth: 0 },
  cellDone: { backgroundColor: 'transparent', borderColor: 'transparent' },
  cellFocus: { borderColor: logColors.accent, borderWidth: 1.5 },
  rpe: { width: COL.rpe, height: 30, borderRadius: 7, backgroundColor: logColors.surface2, ...outline, alignItems: 'center', justifyContent: 'center' },
  rpeFilled: { backgroundColor: colors.fill, ...outline },
  rpeText: { color: colors.textMuted, fontSize: 12, ...F.semibold, fontVariant: ['tabular-nums'] },
  checkCell: { width: COL.check, height: 48, alignItems: 'center', justifyContent: 'center' },
  check: { width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: colors.fillHigh, backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: logColors.done, borderColor: logColors.done },
  addSet: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 50, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line, marginTop: spacing.sm },
  markAll: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 44, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: colors.cardBorder, backgroundColor: logColors.surface },
  markAllText: { color: colors.text, fontSize: 13, ...F.semibold },
  addSetText: { color: colors.text, fontSize: 15, ...F.semibold },
  option: { height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  optionOn: { backgroundColor: logColors.surface2, ...outline },
  optionText: { color: colors.textDim, fontSize: 18, ...F.regular, fontVariant: ['tabular-nums'] },
  rpeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingHorizontal: spacing.md, height: 48, borderRadius: radius.sm },
  rpeVal: { width: 36, color: colors.text, fontSize: 18, ...F.bold, fontVariant: ['tabular-nums'] },
  rpeHint: { color: colors.textDim, fontSize: 15, ...F.regular },
});
