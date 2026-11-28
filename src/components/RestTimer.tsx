import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatDuration } from '@/lib/format';
import { useTicker } from '@/lib/useTicker';
import { colors, font, fontFamily, hairline, radius, spacing } from '@/theme';
import { Txt } from './ui';

export interface RestState {
  endsAt: number;
  totalSec: number;
  label: string;
}

/** Docked rest-timer bar at the bottom of the workout logger. */
export function RestTimer({ rest, onChange }: { rest: RestState | null; onChange: (r: RestState | null) => void }) {
  const now = useTicker(!!rest);
  const insets = useSafeAreaInsets();
  if (!rest) return null;
  const left = Math.max(0, Math.ceil((rest.endsAt - now) / 1000));
  const over = left === 0;
  const progress = Math.min(1, 1 - left / rest.totalSec);
  const adjust = (d: number) => onChange({ ...rest, endsAt: rest.endsAt + d * 1000, totalSec: Math.max(1, rest.totalSec + d) });

  return (
    <View style={[styles.wrap, { paddingBottom: spacing.md + insets.bottom }]}>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${progress * 100}%` }]} />
      </View>
      <View style={styles.inner}>
        <View style={{ flex: 1 }}>
          <Txt v="caption">{over ? 'Rest complete' : 'Rest timer'}</Txt>
          <Txt v="small" numberOfLines={1} color={colors.text}>
            {rest.label}
          </Txt>
        </View>
        <Pressable onPress={() => adjust(-15)} style={styles.btn} hitSlop={6}>
          <Text style={styles.btnText}>−15</Text>
        </Pressable>
        <Text style={[styles.time, over && { color: colors.textDim }]}>{formatDuration(left)}</Text>
        <Pressable onPress={() => adjust(15)} style={styles.btn} hitSlop={6}>
          <Text style={styles.btnText}>+15</Text>
        </Pressable>
        <Pressable onPress={() => onChange(null)} style={[styles.btn, styles.skip]} hitSlop={6} accessibilityLabel="Skip rest">
          <Text style={[styles.btnText, { color: colors.text }]}>{over ? 'Done' : 'Skip'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.surface, borderTopWidth: hairline, borderTopColor: colors.hairline },
  track: { height: 3, backgroundColor: colors.fill },
  fill: { height: 3, backgroundColor: colors.red },
  inner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.md, width: '100%', maxWidth: 640, alignSelf: 'center' },
  time: { color: colors.text, fontSize: 24, fontWeight: font.semibold, minWidth: 62, textAlign: 'center', fontVariant: ['tabular-nums'], fontFamily },
  btn: { backgroundColor: colors.fill, borderRadius: radius.sm, paddingHorizontal: 10, height: 32, justifyContent: 'center' },
  skip: { backgroundColor: colors.fillHigh },
  btnText: { color: colors.textDim, fontWeight: font.semibold, fontSize: 13, fontFamily },
});
