/**
 * Exercise-level sheets shared by the live log and the routine editor:
 * ⋯ menu, superset picker (explicit confirm) and drag-to-reorder.
 *
 * All three live in ONE Sheet whose content switches, so going from the ⋯ menu
 * to "Reorder" never opens a second modal while the first is still closing
 * (that race is what made taps close the sheet instead of reordering).
 */
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import type { ExerciseKind } from '@/data/types';
import { uid } from '@/lib/format';
import { setValues, type ExerciseOps, type LiveExercise } from '@/state/workout';
import { colors, fontFamily, hairline, logColors, radius, spacing } from '@/theme';
import { ActionList, Sheet, type SheetAction } from '../sheets';
import { Button, Icon } from '../ui';

export type ListSheet = null | { kind: 'menu'; key: string } | { kind: 'superset'; key: string } | { kind: 'reorder' };

/** Drop superset groups that have fewer than two members left. */
export function cleanSupersets(list: LiveExercise[]): LiveExercise[] {
  const counts = new Map<string, number>();
  list.forEach((e) => e.supersetId && counts.set(e.supersetId, (counts.get(e.supersetId) ?? 0) + 1));
  return list.map((e) => (e.supersetId && (counts.get(e.supersetId) ?? 0) < 2 ? { ...e, supersetId: undefined } : e));
}

export function supersetColorMap(list: LiveExercise[]): Map<string, string> {
  const m = new Map<string, string>();
  list.forEach((e) => {
    if (e.supersetId && !m.has(e.supersetId)) m.set(e.supersetId, logColors.superset[m.size % logColors.superset.length]);
  });
  return m;
}

export function ExerciseListSheets({
  sheet,
  setSheet,
  exercises,
  ops,
  nameOf,
  kindOf,
  onReplace,
  onRemove,
  warmups = true,
}: {
  sheet: ListSheet;
  setSheet: (s: ListSheet) => void;
  exercises: LiveExercise[];
  ops: ExerciseOps;
  nameOf: (exerciseId: string) => string;
  kindOf: (exerciseId: string) => ExerciseKind;
  onReplace: (key: string) => void;
  /** parent shows a confirm dialog if needed */
  onRemove: (ex: LiveExercise) => void;
  warmups?: boolean;
}) {
  const [pick, setPick] = useState<string | null>(null);
  useEffect(() => setPick(null), [sheet?.kind]);
  const current = sheet && 'key' in sheet ? exercises.find((e) => e.key === sheet.key) : undefined;
  const colorsBySet = supersetColorMap(exercises);
  const close = () => setSheet(null);

  const addWarmups = (ex: LiveExercise) =>
    ops.setExercises((list) =>
      list.map((e) => {
        if (e.key !== ex.key) return e;
        const work = e.sets.find((s) => s.type === 'normal');
        const base = work ? setValues(work).weightKg : 0;
        const mk = (pct: number, reps: string) => ({
          id: uid('set'),
          type: 'warmup' as const,
          weight: '',
          reps: '',
          time: '',
          done: false,
          targetWeight: base ? Math.round((base * pct) / 2.5) * 2.5 : undefined,
          targetReps: reps,
        });
        return { ...e, sets: [mk(0.5, '8'), mk(0.7, '4'), ...e.sets] };
      }),
    );

  let title: string | undefined;
  let subtitle: string | undefined;
  let body: ReactNode = null;
  let footer: ReactNode = null;
  let scroll = true;

  if (sheet?.kind === 'menu' && current) {
    title = nameOf(current.exerciseId);
    const actions: SheetAction[] = [
      { label: 'Reorder Exercises', icon: 'swap-vertical-outline', onPress: () => setSheet({ kind: 'reorder' }) },
      { label: 'Replace Exercise', icon: 'repeat-outline', onPress: () => (close(), onReplace(current.key)) },
      current.supersetId
        ? {
            label: 'Remove From Superset',
            icon: 'remove-circle-outline',
            onPress: () => (ops.setExercises((list) => cleanSupersets(list.map((e) => (e.key === current.key ? { ...e, supersetId: undefined } : e)))), close()),
          }
        : { label: 'Add To Superset', icon: 'add-outline', onPress: () => setSheet({ kind: 'superset', key: current.key }) },
      ...(warmups && kindOf(current.exerciseId) === 'weight_reps' ? [{ label: 'Add Warm Up Sets', icon: 'flame-outline' as const, onPress: () => (addWarmups(current), close()) }] : []),
      { label: 'Remove Exercise', icon: 'close', destructive: true, onPress: () => (close(), onRemove(current)) },
    ];
    body = <ActionList actions={actions} />;
  } else if (sheet?.kind === 'superset' && current) {
    title = 'Superset';
    subtitle = `Superset ${nameOf(current.exerciseId)} with…`;
    const others = exercises.filter((e) => e.key !== current.key);
    body =
      others.length === 0 ? (
        <Text style={styles.hint}>Add at least two exercises to create a superset.</Text>
      ) : (
        <View style={{ paddingBottom: spacing.sm }}>
          {others.map((e) => {
            const color = e.supersetId ? colorsBySet.get(e.supersetId) : undefined;
            const on = pick === e.key;
            return (
              <Pressable key={e.key} onPress={() => setPick(e.key)} style={({ pressed }) => [styles.pickRow, (on || pressed) && { backgroundColor: logColors.surface2 }]} accessibilityRole="radio" accessibilityState={{ checked: on }}>
                <View style={[styles.pickBar, { backgroundColor: color ?? 'transparent' }]} />
                <Text style={styles.pickText} numberOfLines={1}>
                  {nameOf(e.exerciseId)}
                </Text>
                <Icon name={on ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={on ? logColors.accent : colors.fillHigh} />
              </Pressable>
            );
          })}
        </View>
      );
    footer = (
      <Button
        label="Add To Superset"
        disabled={!pick}
        onPress={() => {
          const partner = exercises.find((e) => e.key === pick);
          if (!partner) return;
          const gid = partner.supersetId ?? uid('ss');
          ops.setExercises((list) => list.map((y) => (y.key === current.key || y.key === partner.key ? { ...y, supersetId: gid } : y)));
          close();
        }}
      />
    );
  } else if (sheet?.kind === 'reorder') {
    title = 'Reorder Exercises';
    subtitle = 'Drag the handle, or long-press a row';
    scroll = false;
    body = (
      <ReorderList
        items={exercises.map((e) => ({ key: e.key, label: nameOf(e.exerciseId), color: e.supersetId ? colorsBySet.get(e.supersetId) : undefined }))}
        onMove={(from, to) =>
          ops.setExercises((list) => {
            const arr = [...list];
            const [it] = arr.splice(from, 1);
            arr.splice(to, 0, it);
            return arr;
          })
        }
      />
    );
    footer = <Button label="Done" onPress={close} />;
  }

  return (
    <Sheet visible={!!sheet && (sheet.kind === 'reorder' || !!current)} onClose={close} title={title} subtitle={subtitle} footer={footer} scroll={scroll} maxHeight="85%">
      {body}
    </Sheet>
  );
}

// ---------------------------------------------------------------- drag-to-reorder

const ROW = 56;

function ReorderList({ items, onMove }: { items: { key: string; label: string; color?: string }[]; onMove: (from: number, to: number) => void }) {
  const [drag, setDrag] = useState<{ from: number; dy: number } | null>(null);
  const clamp = (n: number) => Math.max(0, Math.min(items.length - 1, n));
  const to = drag ? clamp(drag.from + Math.round(drag.dy / ROW)) : -1;

  return (
    <View style={{ height: items.length * ROW, marginBottom: spacing.sm }}>
      {items.map((it, i) => {
        let offset = 0;
        if (drag) {
          if (i === drag.from) offset = drag.dy;
          else if (drag.from < i && i <= to) offset = -ROW;
          else if (to <= i && i < drag.from) offset = ROW;
        }
        return (
          <ReorderRow
            key={it.key}
            label={it.label}
            color={it.color}
            top={i * ROW + offset}
            active={drag?.from === i}
            first={i === 0}
            last={i === items.length - 1}
            onStart={() => setDrag({ from: i, dy: 0 })}
            onDrag={(dy) => setDrag({ from: i, dy })}
            onDrop={(dy) => {
              const t = clamp(i + Math.round(dy / ROW));
              setDrag(null);
              if (t !== i) onMove(i, t);
            }}
            onUp={() => onMove(i, i - 1)}
            onDown={() => onMove(i, i + 1)}
          />
        );
      })}
    </View>
  );
}

function buzz() {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
}

function ReorderRow({
  label,
  color,
  top,
  active,
  first,
  last,
  onStart,
  onDrag,
  onDrop,
  onUp,
  onDown,
}: {
  label: string;
  color?: string;
  top: number;
  active: boolean;
  first: boolean;
  last: boolean;
  onStart: () => void;
  onDrag: (dy: number) => void;
  onDrop: (dy: number) => void;
  onUp: () => void;
  onDown: () => void;
}) {
  // latest callbacks for the long-lived responders
  const cb = useRef({ onStart, onDrag, onDrop });
  cb.current = { onStart, onDrag, onDrop };
  const armed = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Handle: drag immediately.
  const handle = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        buzz();
        cb.current.onStart();
      },
      onPanResponderMove: (_, g) => cb.current.onDrag(g.dy),
      onPanResponderRelease: (_, g) => cb.current.onDrop(g.dy),
      onPanResponderTerminate: (_, g) => cb.current.onDrop(g.dy),
    }),
  ).current;

  // Row body: long-press (300 ms) then drag.
  const body = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => armed.current,
      onPanResponderTerminationRequest: () => !armed.current,
      onPanResponderGrant: () => {
        armed.current = false;
        timer.current = setTimeout(() => {
          armed.current = true;
          buzz();
          cb.current.onStart();
        }, 300);
      },
      onPanResponderMove: (_, g) => {
        if (armed.current) cb.current.onDrag(g.dy);
        else if (Math.abs(g.dy) > 8 && timer.current) clearTimeout(timer.current);
      },
      onPanResponderRelease: (_, g) => {
        if (timer.current) clearTimeout(timer.current);
        if (armed.current) cb.current.onDrop(g.dy);
        armed.current = false;
      },
      onPanResponderTerminate: (_, g) => {
        if (timer.current) clearTimeout(timer.current);
        if (armed.current) cb.current.onDrop(g.dy);
        armed.current = false;
      },
    }),
  ).current;

  return (
    <View style={[styles.reRow, { top }, active && styles.reRowActive]}>
      <View {...handle.panHandlers} style={styles.handle} accessibilityLabel={`Drag ${label}`}>
        <Icon name="reorder-three" size={24} color={active ? colors.text : colors.textDim} />
      </View>
      <View {...body.panHandlers} style={styles.reBody}>
        {color ? <View style={[styles.pickBar, { backgroundColor: color }]} /> : null}
        <Text style={styles.pickText} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Pressable disabled={first} onPress={onUp} hitSlop={4} style={styles.moveBtn} accessibilityLabel={`Move ${label} up`}>
        <Icon name="chevron-up" size={20} color={first ? colors.fillHigh : colors.text} />
      </Pressable>
      <Pressable disabled={last} onPress={onDown} hitSlop={4} style={styles.moveBtn} accessibilityLabel={`Move ${label} down`}>
        <Icon name="chevron-down" size={20} color={last ? colors.fillHigh : colors.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  hint: { color: colors.textDim, fontSize: 14, fontFamily, textAlign: 'center', marginBottom: spacing.md },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52, paddingHorizontal: spacing.sm, borderRadius: radius.sm },
  pickBar: { width: 4, height: 28, borderRadius: 2 },
  pickText: { flex: 1, color: colors.text, fontSize: 16, fontFamily },
  reRow: { position: 'absolute', left: 0, right: 0, height: ROW - 4, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, backgroundColor: logColors.surface2, borderRadius: radius.md, borderWidth: hairline, borderColor: logColors.hairline },
  reRowActive: { zIndex: 10, backgroundColor: colors.fill, borderColor: colors.fillHigh },
  handle: { width: 48, height: '100%', alignItems: 'center', justifyContent: 'center', cursor: 'grab' } as object,
  reBody: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  moveBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
});

