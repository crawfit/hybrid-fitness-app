import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Exercise, WorkoutTemplate } from '@/data/types';
import { colors, font, fontFamily, logColors, radius, spacing, F } from '@/theme';
import { routineSummary } from '@/lib/routines';
import { Icon } from '../ui';
import { ExerciseThumb } from './ExerciseThumb';

/**
 * Hevy routine card: title + ⋯, exercise list, full-width primary Start Routine.
 * Status (done this week, day) is a small badge — it never replaces Start.
 */
export function RoutineCard({
  tpl,
  exercises,
  badge,
  onStart,
  onMore,
  onOpen,
}: {
  tpl: WorkoutTemplate;
  exercises: Exercise[];
  badge?: { label: string; done?: boolean; muted?: boolean };
  onStart: () => void;
  onMore: () => void;
  /** Tap on the card body (opens the workout overview). */
  onOpen?: () => void;
}) {
  const names = tpl.exercises.map((e) => exercises.find((x) => x.id === e.exerciseId)?.name ?? e.exerciseId).join(', ');
  const summary = routineSummary(tpl);
  const shown = tpl.exercises.slice(0, 4);
  const extra = tpl.exercises.length - shown.length;
  return (
    <Pressable onPress={onOpen} disabled={!onOpen} style={({ pressed }) => [styles.card, pressed && onOpen && { opacity: 0.85 }]} accessibilityLabel={onOpen ? `${tpl.name} overview` : undefined}>
      <View style={styles.head}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.title} numberOfLines={2}>
            {tpl.name}
          </Text>
          <View style={styles.badge}>
            {badge?.done ? <Icon name="checkmark-circle" size={14} color={colors.green} /> : null}
            <Text style={[styles.badgeText, badge?.done && { color: colors.green }, badge?.muted && { color: colors.textMuted }]}>
              {badge ? `${badge.label} · ` : ''}
              {summary.exercises} exercises · {summary.sets} sets · {tpl.estMinutes} min
            </Text>
          </View>
        </View>
        <Pressable onPress={onMore} hitSlop={4} style={styles.more} accessibilityLabel={`${tpl.name} options`}>
          <Icon name="ellipsis-horizontal" size={22} color={colors.textDim} />
        </Pressable>
      </View>
      {shown.length ? (
        <View style={styles.thumbs}>
          {shown.map((e, i) => (
            <ExerciseThumb key={`${e.exerciseId}-${i}`} muscle={exercises.find((x) => x.id === e.exerciseId)?.muscle} size={48} />
          ))}
          {extra > 0 ? (
            <View style={styles.moreTile}>
              <Text style={styles.moreText}>+{extra}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
      <Text style={styles.exercises} numberOfLines={2}>
        {names || 'No exercises yet'}
      </Text>
      <Pressable onPress={onStart} style={({ pressed }) => [styles.start, pressed && { backgroundColor: logColors.accentPressed }]} accessibilityRole="button">
        <Icon name="play" size={16} color={colors.text} />
        <Text style={styles.startText}>Start routine</Text>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, backgroundColor: logColors.surface, padding: 18, gap: spacing.md },
  thumbs: { flexDirection: 'row', gap: 8 },
  moreTile: { width: 48, height: 48, borderRadius: 12, backgroundColor: logColors.surface2, alignItems: 'center', justifyContent: 'center' },
  moreText: { color: colors.textDim, fontSize: 13, ...F.semibold },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  title: { color: colors.text, fontSize: 17, ...F.semibold },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  badgeText: { color: colors.textDim, fontSize: 13, ...F.medium },
  more: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginTop: -10, marginRight: -10 },
  exercises: { color: colors.textDim, fontSize: 13, lineHeight: 20, ...F.regular },
  start: { flexDirection: 'row', gap: 8, height: 50, borderRadius: radius.pill, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
  startText: { color: colors.text, fontSize: 16, ...F.semibold },
});
