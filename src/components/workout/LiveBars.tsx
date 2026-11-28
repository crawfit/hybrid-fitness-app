import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatClock, formatElapsed } from '@/lib/format';
import { useTicker } from '@/lib/useTicker';
import { elapsedSec, updateWorkout, useActiveWorkout, type ActiveWorkout } from '@/state/workout';
import { useUserId } from '@/state';
import { colors, font, fontFamily, hairline, logColors, radius, spacing, outline } from '@/theme';
import { Icon } from '../ui';

/**
 * Bottom rest-timer bar: −15 | 02:11 | +15 | Skip. Adjusts only the current countdown.
 * Subscribes to the workout store itself, so its 250 ms tick re-renders only this bar.
 * Also rendered inside every sheet (SheetAccessory) so it stays visible above them.
 */
export function RestBar() {
  const uid = useUserId();
  const { workout: w } = useActiveWorkout(uid);
  const rest = w?.rest ?? null;
  const now = useTicker(!!rest, 250);
  const insets = useSafeAreaInsets();
  const left = rest ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0;
  const over = !!rest && left === 0;

  useEffect(() => {
    if (!over) return;
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const h = setTimeout(() => updateWorkout((x) => ({ ...x, rest: null })), 2500);
    return () => clearTimeout(h);
  }, [over]);

  if (!rest) return null;
  const adjust = (d: number) => updateWorkout((x) => (x.rest ? { ...x, rest: { ...x.rest, endsAt: Math.max(Date.now(), x.rest.endsAt + d * 1000), totalSec: Math.max(1, x.rest.totalSec + d) } } : x));
  const progress = 1 - left / rest.totalSec;

  return (
    <View style={[styles.restWrap, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
      <View style={styles.track}>
        <View style={[styles.trackFill, { width: `${Math.min(1, progress) * 100}%` }]} />
      </View>
      <View style={styles.restInner}>
        <Pressable onPress={() => adjust(-15)} style={styles.adj} hitSlop={6}>
          <Text style={styles.adjText}>-15</Text>
        </Pressable>
        <Text style={[styles.clock, over && { color: logColors.done }]}>{formatClock(left)}</Text>
        <Pressable onPress={() => adjust(15)} style={styles.adj} hitSlop={6}>
          <Text style={styles.adjText}>+15</Text>
        </Pressable>
        <Pressable onPress={() => updateWorkout((x) => ({ ...x, rest: null }))} style={styles.skip}>
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** Live elapsed duration ("13min 14s"). Ticks on its own so nothing else re-renders. */
export function ElapsedText({ w, style }: { w: ActiveWorkout; style?: object }) {
  const now = useTicker(!w.pausedAt, 1000);
  return <Text style={style}>{formatElapsed(elapsedSec(w, now))}</Text>;
}

/** Gold live-PR banner that drops in under the header for ~3s. */
export function PRBanner({ w, exerciseName }: { w: ActiveWorkout; exerciseName: (id: string) => string }) {
  const b = w.prBanner;
  const now = useTicker(!!b && Date.now() - b.at < 3200, 500);
  if (!b || now - b.at > 3000) return null;
  return (
    <View style={[styles.banner, { pointerEvents: 'none' }]}>
      <View style={styles.bannerIcon}>
        <Icon name="medal" size={20} color={logColors.pr} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.bannerTitle} numberOfLines={1}>
          {exerciseName(b.exerciseId)}
        </Text>
        <Text style={styles.bannerLabel}>{b.label}</Text>
      </View>
    </View>
  );
}

/** Floating "workout in progress" bar shown above the tab bar on every client tab. */
export function ResumeBar() {
  const uid = useUserId();
  const { workout } = useActiveWorkout(uid);
  const now = useTicker(!!workout, 1000);
  if (!workout) return null;
  return (
    <Pressable onPress={() => router.push('/workout/log')} style={({ pressed }) => [styles.resume, pressed && { opacity: 0.85 }]}>
      <View style={styles.resumeDot} />
      <View style={{ flex: 1 }}>
        <Text style={styles.resumeName} numberOfLines={1}>
          {workout.name === 'Workout' ? 'Log Workout' : workout.name}
        </Text>
        <Text style={styles.resumeTime}>{formatElapsed(elapsedSec(workout, now))}{workout.pausedAt ? ' · paused' : ''}</Text>
      </View>
      <Text style={styles.resumeCta}>Resume</Text>
      <Icon name="chevron-up" size={18} color={logColors.accent} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  restWrap: { backgroundColor: logColors.surface, borderTopWidth: hairline, borderTopColor: logColors.hairline },
  track: { height: 2, backgroundColor: logColors.hairline },
  trackFill: { height: 2, backgroundColor: logColors.accent },
  restInner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.sm, height: 56, width: '100%', maxWidth: 640, alignSelf: 'center' },
  adj: { height: 38, paddingHorizontal: 14, borderRadius: radius.sm, backgroundColor: logColors.surface2, ...outline, alignItems: 'center', justifyContent: 'center' },
  adjText: { color: colors.text, fontSize: 15, fontWeight: font.semibold, fontFamily, fontVariant: ['tabular-nums'] },
  clock: { flex: 1, textAlign: 'center', color: colors.text, fontSize: 26, fontWeight: font.bold, fontFamily, fontVariant: ['tabular-nums'] },
  skip: { height: 38, paddingHorizontal: 18, borderRadius: radius.sm, backgroundColor: logColors.accent, alignItems: 'center', justifyContent: 'center' },
  skipText: { color: colors.text, fontSize: 15, fontWeight: font.bold, fontFamily },
  banner: { position: 'absolute', top: 8, left: spacing.lg, right: spacing.lg, zIndex: 20, flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: logColors.surface2, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: logColors.pr, maxWidth: 608, alignSelf: 'center' },
  bannerIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: logColors.prSoft, alignItems: 'center', justifyContent: 'center' },
  bannerTitle: { color: colors.text, fontSize: 15, fontWeight: font.semibold, fontFamily },
  bannerLabel: { color: logColors.pr, fontSize: 14, fontWeight: font.semibold, fontFamily },
  resume: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginHorizontal: spacing.md, marginBottom: spacing.sm, paddingHorizontal: spacing.lg, height: 54, borderRadius: radius.md, backgroundColor: logColors.surface2, borderWidth: 1, borderColor: colors.line },
  resumeDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: logColors.done },
  resumeName: { color: colors.text, fontSize: 15, fontWeight: font.semibold, fontFamily },
  resumeTime: { color: logColors.accent, fontSize: 13, fontWeight: font.medium, fontFamily, fontVariant: ['tabular-nums'] },
  resumeCta: { color: logColors.accent, fontSize: 15, fontWeight: font.semibold, fontFamily },
});
