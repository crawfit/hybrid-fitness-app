import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Exercise, PersonalRecord } from '@/data';
import { colors, F, logColors, palette, spacing } from '@/theme';
import { Button, Icon } from '../ui';

const NATIVE = Platform.OS !== 'web';
const CONFETTI = [palette.accent, palette.gold, palette.success, palette.performance, palette.effort, palette.textPrimary];

/**
 * Full-screen celebration shown right after saving a workout, before the summary:
 * falling confetti, a trophy that pops in, headline stats and the PR list in gold.
 * Pure RN Animated (works in Expo Go and on the web).
 */
export function Celebration({
  title,
  stats,
  prs,
  meta,
  onContinue,
}: {
  title: string;
  stats: { label: string; value: string }[];
  prs: PersonalRecord[];
  meta: Map<string, Exercise>;
  onContinue: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pop = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(0)).current;

  const pieces = useMemo(
    () =>
      Array.from({ length: 46 }, (_, i) => ({
        x: ((i * 97) % 100) / 100,
        delay: (i % 12) * 90,
        dur: 2200 + ((i * 53) % 1400),
        size: 6 + (i % 4) * 2,
        color: CONFETTI[i % CONFETTI.length],
        spin: i % 2 ? 1 : -1,
        round: i % 3 === 0,
        v: new Animated.Value(0),
      })),
    [],
  );

  useEffect(() => {
    Animated.sequence([
      Animated.delay(120),
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 90, useNativeDriver: NATIVE }),
    ]).start();
    Animated.timing(fade, { toValue: 1, duration: 500, delay: 250, useNativeDriver: NATIVE }).start();
    const anims = pieces.map((p) =>
      Animated.loop(Animated.timing(p.v, { toValue: 1, duration: p.dur, delay: p.delay, easing: Easing.linear, useNativeDriver: NATIVE }), { iterations: 2 }),
    );
    anims.forEach((a) => a.start());
    return () => anims.forEach((a) => a.stop());
  }, [pieces, pop, fade]);

  // one gold row per exercise, strongest record first
  const rows = useMemo(() => {
    const rank = { weight: 0, e1rm: 1, reps: 2, duration: 3, volume: 4 } as const;
    const best = new Map<string, PersonalRecord>();
    for (const p of prs) {
      const cur = best.get(p.exerciseId);
      if (!cur || rank[p.kind] < rank[cur.kind]) best.set(p.exerciseId, p);
    }
    return [...best.values()];
  }, [prs]);

  return (
    <View style={[StyleSheet.absoluteFill, styles.wrap]} accessibilityViewIsModal>
      <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none', overflow: 'hidden' }]}>
        {pieces.map((p, i) => (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: p.x * width,
              top: -20,
              width: p.size,
              height: p.round ? p.size : p.size * 1.8,
              borderRadius: p.round ? p.size / 2 : 2,
              backgroundColor: p.color,
              opacity: p.v.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateY: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, height + 40] }) },
                { translateX: p.v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 18 * p.spin, -10 * p.spin] }) },
                { rotate: p.v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin * 540}deg`] }) },
              ],
            }}
          />
        ))}
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24 }]}>
        <Animated.View style={[styles.trophy, { transform: [{ scale: pop }] }]}>
          <Icon name="trophy" size={64} color={logColors.pr} />
        </Animated.View>
        <Animated.View style={{ opacity: fade, gap: spacing.lg, alignSelf: 'stretch' }}>
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Text style={styles.kicker}>{rows.length ? `${rows.length} new personal record${rows.length > 1 ? 's' : ''}` : 'Workout complete'}</Text>
            <Text style={styles.title}>{rows.length ? 'You just got stronger!' : 'Great work!'}</Text>
            <Text style={styles.sub} numberOfLines={2}>
              {title}
            </Text>
          </View>

          <View style={styles.stats}>
            {stats.map((s, i) => (
              <View key={s.label} style={[styles.stat, i > 0 && styles.statDivider]}>
                <Text style={styles.statValue}>{s.value}</Text>
                <Text style={styles.statLabel}>{s.label}</Text>
              </View>
            ))}
          </View>

          {rows.length ? (
            <View style={styles.prCard}>
              {rows.map((p, i) => (
                <View key={p.exerciseId} style={[styles.prRow, i > 0 && styles.prDivider]}>
                  <View style={styles.prIcon}>
                    <Icon name="medal" size={18} color={logColors.pr} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.prName} numberOfLines={2}>
                      {meta.get(p.exerciseId)?.name ?? 'Exercise'}
                    </Text>
                    <Text style={styles.prLabel}>{p.label.replace(' - ', ' · ')}</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          <Button label="View summary" icon="arrow-forward" onPress={onContinue} style={{ minHeight: 56, marginTop: spacing.sm }} />
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.bg, zIndex: 50 },
  content: { alignItems: 'center', paddingHorizontal: spacing.lg, gap: spacing.xl, width: '100%', maxWidth: 520, alignSelf: 'center' },
  trophy: { width: 128, height: 128, borderRadius: 64, backgroundColor: logColors.prSoft, borderWidth: 1, borderColor: logColors.prLine, alignItems: 'center', justifyContent: 'center' },
  kicker: { color: logColors.pr, fontSize: 12, ...F.bold, letterSpacing: 1.4, textTransform: 'uppercase' },
  title: { color: colors.text, fontSize: 30, lineHeight: 36, ...F.bold, letterSpacing: -0.6, textAlign: 'center' },
  sub: { color: colors.textDim, fontSize: 15, ...F.medium, textAlign: 'center' },
  stats: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: colors.cardBorder, paddingVertical: 18 },
  stat: { flex: 1, alignItems: 'center', gap: 4, paddingHorizontal: 4 },
  statDivider: { borderLeftWidth: 1, borderLeftColor: colors.cardBorder },
  statValue: { color: colors.text, fontSize: 20, ...F.bold, fontVariant: ['tabular-nums'] },
  statLabel: { color: colors.textDim, fontSize: 12, ...F.medium },
  prCard: { backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: logColors.prLine, paddingHorizontal: 18 },
  prRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 14 },
  prDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  prIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: logColors.prSoft, alignItems: 'center', justifyContent: 'center' },
  prName: { color: colors.text, fontSize: 15, ...F.semibold },
  prLabel: { color: logColors.pr, fontSize: 14, ...F.semibold, fontVariant: ['tabular-nums'] },
});
