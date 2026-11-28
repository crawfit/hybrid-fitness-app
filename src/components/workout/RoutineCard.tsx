import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Exercise, WorkoutTemplate } from '@/data/types';
import { colors, font, fontFamily, logColors, radius, spacing } from '@/theme';
import { Icon } from '../ui';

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
}: {
  tpl: WorkoutTemplate;
  exercises: Exercise[];
  badge?: { label: string; done?: boolean; muted?: boolean };
  onStart: () => void;
  onMore: () => void;
}) {
  const names = tpl.exercises.map((e) => exercises.find((x) => x.id === e.exerciseId)?.name ?? e.exerciseId).join(', ');
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.title} numberOfLines={2}>
            {tpl.name}
          </Text>
          {badge ? (
            <View style={styles.badge}>
              {badge.done ? <Icon name="checkmark-circle" size={14} color={logColors.done} /> : null}
              <Text style={[styles.badgeText, badge.done && { color: logColors.done }, badge.muted && { color: colors.textMuted }]}>{badge.label}</Text>
            </View>
          ) : null}
        </View>
        <Pressable onPress={onMore} hitSlop={4} style={styles.more} accessibilityLabel={`${tpl.name} options`}>
          <Icon name="ellipsis-horizontal" size={22} color={colors.textDim} />
        </Pressable>
      </View>
      <Text style={styles.exercises} numberOfLines={2}>
        {names || 'No exercises yet'}
      </Text>
      <Pressable onPress={onStart} style={({ pressed }) => [styles.start, pressed && { backgroundColor: logColors.accentPressed }]} accessibilityRole="button">
        <Text style={styles.startText}>Start Routine</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.md, borderWidth: 1, borderColor: logColors.hairline, padding: spacing.lg, gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  title: { color: colors.text, fontSize: 18, fontWeight: font.bold, fontFamily },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  badgeText: { color: colors.textDim, fontSize: 13, fontWeight: font.medium, fontFamily },
  more: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginTop: -10, marginRight: -10 },
  exercises: { color: colors.textDim, fontSize: 15, lineHeight: 21, fontFamily },
  start: { height: 46, borderRadius: radius.md, backgroundColor: logColors.accent, alignItems: 'center', justifyContent: 'center', marginTop: spacing.xs },
  startText: { color: colors.text, fontSize: 16, fontWeight: font.bold, fontFamily },
});
