import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatDuration } from '@/lib/format';
import { useTicker } from '@/lib/useTicker';
import { colors, radius, spacing } from '@/theme';
import { ProgressBar } from './charts';
import { Icon, Txt } from './ui';

export interface RestState {
  endsAt: number;
  totalSec: number;
  label: string;
}

/** Floating rest-timer bar shown at the bottom of the workout logger. */
export function RestTimer({ rest, onChange }: { rest: RestState | null; onChange: (r: RestState | null) => void }) {
  const now = useTicker(!!rest);
  if (!rest) return null;
  const left = Math.max(0, Math.ceil((rest.endsAt - now) / 1000));
  const over = left === 0;
  const adjust = (d: number) => onChange({ ...rest, endsAt: rest.endsAt + d * 1000, totalSec: Math.max(1, rest.totalSec + d) });

  return (
    <View style={[styles.wrap, over && { borderColor: colors.green }]}>
      <View style={{ flex: 1, gap: 6 }}>
        <Txt v="label" color={over ? colors.green : colors.red}>{over ? 'Rest done — go!' : `Rest · ${rest.label}`}</Txt>
        <ProgressBar progress={1 - left / rest.totalSec} color={over ? colors.green : colors.red} height={6} />
      </View>
      <Text style={styles.time}>{formatDuration(left)}</Text>
      <Pressable onPress={() => adjust(-15)} style={styles.btn} hitSlop={6}>
        <Text style={styles.btnText}>-15</Text>
      </Pressable>
      <Pressable onPress={() => adjust(15)} style={styles.btn} hitSlop={6}>
        <Text style={styles.btnText}>+15</Text>
      </Pressable>
      <Pressable onPress={() => onChange(null)} style={styles.btn} hitSlop={6} accessibilityLabel="Skip rest">
        <Icon name="close" size={18} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    bottom: spacing.md,
    backgroundColor: colors.surfaceHigh,
    borderColor: colors.red,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    maxWidth: 620,
    alignSelf: 'center',
  },
  time: { color: colors.text, fontSize: 26, fontWeight: '900', minWidth: 64, textAlign: 'right', fontVariant: ['tabular-nums'] },
  btn: { backgroundColor: colors.surface, borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 8, borderWidth: 1, borderColor: colors.border },
  btnText: { color: colors.text, fontWeight: '800', fontSize: 12 },
});
