/**
 * Strava-style pieces for finished workouts: the summary hero (post-save + detail),
 * the history feed card, PR badge chips and the muscle-group breakdown bar.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar, Icon } from '@/components/ui';
import type { Exercise, ExerciseLog, PersonalRecord, User, WorkoutLog } from '@/data';
import { formatDay } from '@/lib/dates';
import { formatClock, formatDurationCompact, formatNum, formatVolume, plural } from '@/lib/format';
import { workoutVolume } from '@/lib/scoring';
import { colors, F, logColors, palette, radius, spacing } from '@/theme';

export type ExerciseMeta = Map<string, Exercise>;

/** Working sets only (warm-ups excluded), matching the live log + Save screen. */
export function workingSets(log: WorkoutLog): number {
  return log.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done !== false && s.type !== 'warmup').length, 0);
}

export function startTime(log: WorkoutLog): string {
  return new Date(log.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

/** Best working set of an exercise, formatted for its kind ("100 kg × 8", "1:15", "15 reps"). */
export function bestSet(e: ExerciseLog, kind: Exercise['kind'] = 'weight_reps'): string | null {
  const sets = e.sets.filter((s) => s.type !== 'warmup');
  if (!sets.length) return null;
  if (kind === 'duration') {
    const top = sets.reduce((a, b) => ((b.durationSec ?? 0) > (a.durationSec ?? 0) ? b : a));
    return `${formatClock(top.durationSec ?? 0)}${top.weightKg ? ` @ ${formatNum(top.weightKg)} kg` : ''}`;
  }
  if (kind === 'reps_only' || sets.every((s) => !s.weightKg)) {
    const top = sets.reduce((a, b) => (b.reps > a.reps ? b : a));
    return plural(top.reps, 'rep');
  }
  const top = sets.reduce((a, b) => (b.weightKg * b.reps > a.weightKg * a.reps ? b : a));
  return `${formatNum(top.weightKg)} kg × ${top.reps}`;
}

/** Top exercises by working volume (falls back to set count for bodyweight / timed work). */
export function topExercises(log: WorkoutLog, n = 3): ExerciseLog[] {
  const score = (e: ExerciseLog) => e.sets.filter((s) => s.type !== 'warmup').reduce((v, s) => v + (s.weightKg || 1) * (s.reps || 1), 0);
  return [...log.exercises].sort((a, b) => score(b) - score(a)).slice(0, n);
}

// ---------------------------------------------------------------- muscle breakdown

const MUSCLE_GROUP: Record<string, string> = {
  Quadriceps: 'Legs',
  Hamstrings: 'Legs',
  Glutes: 'Legs',
  Calves: 'Legs',
  Chest: 'Push',
  Shoulders: 'Push',
  Triceps: 'Push',
  'Upper Back': 'Pull',
  Lats: 'Pull',
  Biceps: 'Pull',
  Abdominals: 'Core',
  'Full Body': 'Full body',
};
const GROUP_COLOR: Record<string, string> = {
  Legs: palette.accent,
  Push: palette.effort,
  Pull: palette.performance,
  Core: palette.gold,
  'Full body': palette.success,
};

export function muscleSplit(log: WorkoutLog, meta: ExerciseMeta): { group: string; sets: number; color: string }[] {
  const counts = new Map<string, number>();
  for (const e of log.exercises) {
    const g = MUSCLE_GROUP[meta.get(e.exerciseId)?.muscle ?? ''] ?? 'Full body';
    counts.set(g, (counts.get(g) ?? 0) + e.sets.filter((s) => s.type !== 'warmup').length);
  }
  return [...counts.entries()]
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([group, sets]) => ({ group, sets, color: GROUP_COLOR[group] }));
}

export function MuscleBar({ log, meta }: { log: WorkoutLog; meta: ExerciseMeta }) {
  const split = muscleSplit(log, meta);
  const total = split.reduce((n, s) => n + s.sets, 0) || 1;
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={styles.bar} accessibilityLabel={`Muscle split: ${split.map((s) => `${s.group} ${s.sets} sets`).join(', ')}`}>
        {split.map((s, i) => (
          <View key={s.group} style={{ flex: s.sets, backgroundColor: s.color, marginLeft: i ? 2 : 0 }} />
        ))}
      </View>
      <View style={styles.legend}>
        {split.map((s) => (
          <View key={s.group} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: s.color }]} />
            <Text style={styles.legendText}>
              {s.group} <Text style={styles.legendPct}>{Math.round((s.sets / total) * 100)}%</Text>
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- PR badges

/** One gold chip per exercise that set a PR; shows the strongest record (weight > 1RM > reps > …). */
export function PRBadges({ prs, meta, compact }: { prs: PersonalRecord[]; meta: ExerciseMeta; compact?: boolean }) {
  const rank = { weight: 0, e1rm: 1, reps: 2, duration: 3, volume: 4 } as const;
  const byEx = new Map<string, PersonalRecord>();
  for (const p of prs) {
    const cur = byEx.get(p.exerciseId);
    if (!cur || rank[p.kind] < rank[cur.kind] || (p.kind === cur.kind && p.value > cur.value)) byEx.set(p.exerciseId, p);
  }
  if (!byEx.size) return null;
  return (
    <View style={styles.chips}>
      {[...byEx.values()].map((p) => (
        <View key={p.exerciseId} style={[styles.prChip, compact && styles.prChipCompact]}>
          <Icon name="trophy" size={compact ? 12 : 14} color={logColors.pr} />
          <Text style={[styles.prChipText, compact && { fontSize: 12 }]} numberOfLines={compact ? 1 : 2}>
            {compact ? shortName(meta.get(p.exerciseId)?.name) : meta.get(p.exerciseId)?.name}
            {compact ? null : <Text style={styles.prChipLabel}>{`  ${p.label.replace(' - ', ' ')}`}</Text>}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** "Bench Press (Barbell)" → "Bench Press" for compact chips. */
function shortName(name?: string) {
  return (name ?? '').replace(/\s*\(.*\)\s*$/, '');
}

// ---------------------------------------------------------------- stat row

/**
 * Stat tiles that never ellipsize: values use compact formats, the font steps down (20 → 16) until all
 * tiles fit on one row, and below that the row wraps to a 2-column grid. Width is measured, because
 * react-native-web ignores adjustsFontSizeToFit.
 */
export function StatRow({ items }: { items: { label: string; value: string; color?: string }[] }) {
  const [width, setWidth] = useState(0);
  const GAP = spacing.md;
  // rough Plus Jakarta Sans bold advance per char (tabular digits ≈ 0.64em) + small safety margin
  const need = (fs: number) => Math.max(...items.map((s) => s.value.length)) * fs * 0.64 + 4;
  const perTile = (cols: number) => (width - GAP * (cols - 1)) / cols;
  let cols = items.length;
  let fontSize = 20;
  if (width > 0) {
    fontSize = [20, 19, 18, 17, 16].find((fs) => need(fs) <= perTile(items.length)) ?? 0;
    if (!fontSize) {
      cols = Math.min(2, items.length);
      fontSize = [20, 19, 18, 17, 16].find((fs) => need(fs) <= perTile(cols)) ?? 16;
    }
  }
  const basis = width > 0 ? Math.floor(perTile(cols)) : undefined;
  return (
    <View style={styles.statRow} onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}>
      {items.map((s) => (
        <View key={s.label} style={[styles.statTile, basis ? { width: basis } : { flex: 1 }]}>
          <Text style={styles.statLabel} numberOfLines={1}>
            {s.label}
          </Text>
          <Text style={[styles.statValue, { fontSize, lineHeight: Math.round(fontSize * 1.2) }, s.color ? { color: s.color } : null]}>{s.value}</Text>
        </View>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------- feed card

export function WorkoutFeedCard({
  log,
  user,
  prs,
  meta,
  onPress,
}: {
  log: WorkoutLog;
  user: User | null;
  prs: PersonalRecord[];
  meta: ExerciseMeta;
  onPress: () => void;
}) {
  const tops = topExercises(log, 3);
  const more = log.exercises.length - tops.length;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${log.name}, ${formatDay(log.date)}`} style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
      <View style={styles.feedHead}>
        <Avatar id={user?.id} name={user?.name ?? 'You'} color={user?.avatarColor} size={40} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.feedName} numberOfLines={1}>
            {user?.name ?? 'You'}
          </Text>
          <Text style={styles.feedMeta}>
            {formatDay(log.date)} at {startTime(log)} · {/hyrox/i.test(log.name) ? 'Hyrox' : 'Strength'}
          </Text>
        </View>
        {prs.length ? (
          <View style={styles.prCount}>
            <Icon name="trophy" size={13} color={logColors.pr} />
            <Text style={styles.prCountText}>{prs.length}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.feedTitle} numberOfLines={2}>
        {log.name}
      </Text>
      <StatRow
        items={[
          { label: 'Time', value: formatDurationCompact(log.durationSec) },
          { label: 'Volume', value: formatVolume(workoutVolume(log)) },
          { label: 'Sets', value: String(workingSets(log)) },
        ]}
      />
      <View style={styles.topList}>
        {tops.map((e, i) => {
          const m = meta.get(e.exerciseId);
          const best = bestSet(e, m?.kind);
          return (
            <View key={`${e.exerciseId}-${i}`} style={styles.topRow}>
              <View style={[styles.topDot, { backgroundColor: GROUP_COLOR[MUSCLE_GROUP[m?.muscle ?? ''] ?? 'Full body'] }]} />
              <Text style={styles.topName} numberOfLines={1}>
                {m?.name ?? 'Exercise'}
              </Text>
              {best ? <Text style={styles.topBest}>{best}</Text> : null}
            </View>
          );
        })}
        {more > 0 ? <Text style={styles.more}>+ {plural(more, 'more exercise', 'more exercises')}</Text> : null}
      </View>
      <PRBadges prs={prs} meta={meta} compact />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: palette.surface, borderRadius: 18, padding: spacing.lg, gap: spacing.md },
  bar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: palette.surface2 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { color: colors.text, fontSize: 13, ...F.medium },
  legendPct: { color: colors.textDim, ...F.regular, fontVariant: ['tabular-nums'] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  prChip: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%', backgroundColor: logColors.prSoft, borderWidth: 1, borderColor: logColors.prLine, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 6 },
  prChipCompact: { paddingHorizontal: 8, paddingVertical: 4, gap: 4 },
  prChipText: { flexShrink: 1, color: logColors.pr, fontSize: 13, ...F.semibold },
  prChipLabel: { color: colors.text, ...F.medium, fontVariant: ['tabular-nums'] },
  statRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md, rowGap: spacing.md },
  statTile: { gap: 2, minWidth: 0 },
  statLabel: { color: colors.textDim, fontSize: 12, ...F.medium },
  statValue: { color: colors.text, fontSize: 20, ...F.bold, fontVariant: ['tabular-nums'] },
  feedHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  feedName: { color: colors.text, fontSize: 15, ...F.semibold },
  feedMeta: { color: colors.textDim, fontSize: 13, ...F.regular },
  feedTitle: { color: colors.text, fontSize: 20, ...F.bold },
  prCount: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: logColors.prSoft, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 4 },
  prCountText: { color: logColors.pr, fontSize: 13, ...F.bold, fontVariant: ['tabular-nums'] },
  topList: { gap: 8, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.divider },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  topDot: { width: 8, height: 8, borderRadius: 4 },
  topName: { flex: 1, minWidth: 0, color: colors.text, fontSize: 14, ...F.regular },
  topBest: { color: colors.textDim, fontSize: 14, ...F.medium, fontVariant: ['tabular-nums'] },
  more: { color: colors.textDim, fontSize: 13, ...F.regular },
});
