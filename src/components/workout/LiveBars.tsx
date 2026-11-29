import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { formatClock, formatElapsed } from '@/lib/format';
import { useTicker } from '@/lib/useTicker';
import { elapsedSec, updateWorkout, useActiveWorkout, type ActiveWorkout } from '@/state/workout';
import { useUserId } from '@/state';
import { colors, font, fontFamily, hairline, logColors, radius, spacing, outline, F } from '@/theme';
import { Icon } from '../ui';

/**
 * Rest timer, shown after checking a set.
 *  - default: full-width panel with a large circular countdown ring, -15s / Skip / +15s,
 *    and a Hide control that collapses it to the compact bar for this rest.
 *  - `compact` (inside sheets, or after Hide): one-line bar  -15 | 02:11 | +15 | Skip.
 * Subscribes to the workout store itself, so its 250 ms tick re-renders only this component.
 */
export function RestBar({ compact }: { compact?: boolean }) {
  const uid = useUserId();
  const { workout: w } = useActiveWorkout(uid);
  const rest = w?.rest ?? null;
  const now = useTicker(!!rest, 250);
  const insets = useSafeAreaInsets();
  const [hiddenFor, setHiddenFor] = useState<string | null>(null);
  const left = rest ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0;
  const over = !!rest && left === 0;

  useEffect(() => {
    if (!over || compact) return;
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const h = setTimeout(() => updateWorkout((x) => ({ ...x, rest: null })), 2500);
    return () => clearTimeout(h);
  }, [over, compact]);

  if (!rest) return null;
  const adjust = (d: number) => updateWorkout((x) => (x.rest ? { ...x, rest: { ...x.rest, endsAt: Math.max(Date.now(), x.rest.endsAt + d * 1000), totalSec: Math.max(1, x.rest.totalSec + d) } } : x));
  const skip = () => updateWorkout((x) => ({ ...x, rest: null }));
  const remaining = Math.max(0, (rest.endsAt - now) / 1000);
  const progress = Math.min(1, Math.max(0, remaining / rest.totalSec));
  const restKey = `${rest.setId}:${rest.endsAt - rest.totalSec * 1000}`;

  if (compact || hiddenFor === restKey)
    return (
      <View style={[styles.restWrap, { paddingBottom: compact ? spacing.sm : Math.max(insets.bottom, spacing.sm) }]}>
        <View style={styles.track}>
          <View style={[styles.trackFill, { width: `${(1 - progress) * 100}%` }]} />
        </View>
        <View style={styles.restInner}>
          <Pressable onPress={() => adjust(-15)} style={styles.adj} accessibilityLabel="Subtract 15 seconds">
            <Text style={styles.adjText}>-15</Text>
          </Pressable>
          <Pressable onPress={() => setHiddenFor(null)} disabled={compact} style={{ flex: 1, alignItems: 'center' }} accessibilityLabel="Show rest timer">
            <Text style={[styles.clock, over && { color: logColors.done }]}>{formatClock(left)}</Text>
          </Pressable>
          <Pressable onPress={() => adjust(15)} style={styles.adj} accessibilityLabel="Add 15 seconds">
            <Text style={styles.adjText}>+15</Text>
          </Pressable>
          <Pressable onPress={skip} style={styles.skip}>
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>
        </View>
      </View>
    );

  const SIZE = 232;
  const STROKE = 12;
  const r = (SIZE - STROKE) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View style={[styles.panel, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]} accessibilityLabel="Rest timer">
      <View style={styles.panelHead}>
        <Text style={styles.panelTitle}>{over ? 'Rest complete' : 'Rest'}</Text>
        <Pressable onPress={() => setHiddenFor(restKey)} style={styles.hide} accessibilityLabel="Hide rest timer">
          <Text style={styles.hideText}>Hide</Text>
          <Icon name="chevron-down" size={16} color={colors.textDim} />
        </Pressable>
      </View>
      <View style={{ width: SIZE, height: SIZE, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={SIZE} height={SIZE} style={{ position: 'absolute' }}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={r} stroke={logColors.surface2} strokeWidth={STROKE} fill="none" />
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={r}
            stroke={over ? logColors.done : logColors.accent}
            strokeWidth={STROKE}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={c * (1 - progress)}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        </Svg>
        <Text style={[styles.ringClock, over && { color: logColors.done }]}>{formatClock(left)}</Text>
        <Text style={styles.ringSub}>of {formatClock(rest.totalSec)}</Text>
      </View>
      <View style={styles.panelBtns}>
        <Pressable onPress={() => adjust(-15)} style={({ pressed }) => [styles.bigAdj, pressed && { opacity: 0.7 }]} accessibilityLabel="Subtract 15 seconds">
          <Text style={styles.bigAdjText}>-15s</Text>
        </Pressable>
        <Pressable onPress={skip} style={({ pressed }) => [styles.bigSkip, pressed && { backgroundColor: logColors.accentPressed }]}>
          <Text style={styles.bigSkipText}>Skip</Text>
        </Pressable>
        <Pressable onPress={() => adjust(15)} style={({ pressed }) => [styles.bigAdj, pressed && { opacity: 0.7 }]} accessibilityLabel="Add 15 seconds">
          <Text style={styles.bigAdjText}>+15s</Text>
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
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 30, backgroundColor: logColors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderColor: colors.cardBorder, paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.lg },
  panelHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', maxWidth: 640, alignSelf: 'center' },
  panelTitle: { color: colors.text, fontSize: 20, ...F.semibold },
  hide: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 44, paddingHorizontal: 8 },
  hideText: { color: colors.textDim, fontSize: 15, ...F.semibold },
  ringClock: { color: colors.text, fontSize: 56, ...F.bold, letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
  ringSub: { color: colors.textDim, fontSize: 14, ...F.medium, fontVariant: ['tabular-nums'] },
  panelBtns: { flexDirection: 'row', gap: spacing.md, width: '100%', maxWidth: 640, alignSelf: 'center' },
  bigAdj: { flex: 1, height: 56, borderRadius: 999, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  bigAdjText: { color: colors.text, fontSize: 17, ...F.semibold, fontVariant: ['tabular-nums'] },
  bigSkip: { flex: 1.3, height: 56, borderRadius: 999, backgroundColor: logColors.accent, alignItems: 'center', justifyContent: 'center' },
  bigSkipText: { color: colors.text, fontSize: 17, ...F.bold },
  restWrap: { backgroundColor: logColors.surface, borderTopWidth: hairline, borderTopColor: logColors.hairline },
  track: { height: 2, backgroundColor: logColors.hairline },
  trackFill: { height: 2, backgroundColor: logColors.accent },
  restInner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.sm, height: 56, width: '100%', maxWidth: 640, alignSelf: 'center' },
  adj: { height: 44, paddingHorizontal: 14, borderRadius: radius.sm, backgroundColor: logColors.surface2, ...outline, alignItems: 'center', justifyContent: 'center' },
  adjText: { color: colors.text, fontSize: 15, ...F.semibold, fontVariant: ['tabular-nums'] },
  clock: { flex: 1, textAlign: 'center', color: colors.text, fontSize: 26, ...F.bold, fontVariant: ['tabular-nums'] },
  skip: { height: 44, paddingHorizontal: 18, borderRadius: radius.sm, backgroundColor: logColors.accent, alignItems: 'center', justifyContent: 'center' },
  skipText: { color: colors.text, fontSize: 15, ...F.bold },
  banner: { position: 'absolute', top: 8, left: spacing.lg, right: spacing.lg, zIndex: 20, flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: logColors.surface2, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: logColors.pr, maxWidth: 608, alignSelf: 'center' },
  bannerIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: logColors.prSoft, alignItems: 'center', justifyContent: 'center' },
  bannerTitle: { color: colors.text, fontSize: 15, ...F.semibold },
  bannerLabel: { color: logColors.pr, fontSize: 14, ...F.semibold },
  resume: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginHorizontal: spacing.md, marginBottom: spacing.sm, paddingHorizontal: spacing.lg, height: 54, borderRadius: radius.md, backgroundColor: logColors.surface2, borderWidth: 1, borderColor: colors.line },
  resumeDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: logColors.accent },
  resumeName: { color: colors.text, fontSize: 15, ...F.semibold },
  resumeTime: { color: logColors.accent, fontSize: 13, ...F.medium, fontVariant: ['tabular-nums'] },
  resumeCta: { color: logColors.accent, fontSize: 15, ...F.semibold },
});
