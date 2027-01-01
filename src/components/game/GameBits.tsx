import { useId } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type DimensionValue, type ImageSourcePropType } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { Icon, Txt } from '@/components/ui';
import type { GameSummary, LevelInfo, PillarDayItem, PillarStat } from '@/data';
import { dowShort } from '@/lib/dates';
import { PILLAR_META } from '@/lib/xp';
import { colors, F, radius, spacing, type } from '@/theme';

const fmt = (n: number) => n.toLocaleString('en-US');
/** svg ids must be unique per instance: a hidden tab's gradient can't be referenced on the web. */
const useGradId = () => `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

/** Dark-to-bright red progress bar (XP, pillar scores). */
export function GradientBar({ progress, height = 10, label }: { progress: number; height?: number; label?: string }) {
  const id = useGradId();
  const pct = Math.max(0, Math.min(1, progress)) * 100;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
      style={{ height, borderRadius: height, backgroundColor: colors.xpTrack, overflow: 'hidden' }}>
      <View style={{ width: `${pct}%` as DimensionValue, height, borderRadius: height, overflow: 'hidden' }}>
        <Svg width="100%" height={height}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={colors.gradTo} />
              <Stop offset="0.65" stopColor={colors.gradMid} />
              <Stop offset="1" stopColor={colors.gradFrom} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height={height} fill={`url(#${id})`} />
        </Svg>
      </View>
    </View>
  );
}

/** Checklist circle: an empty ring, or a red gradient disc with a white tick. */
export function GradientCheck({ on, size = 28 }: { on: boolean; size?: number }) {
  const id = useGradId();
  if (!on) return <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: colors.textMuted }} />;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.gradFrom} />
            <Stop offset="0.45" stopColor={colors.gradMid} />
            <Stop offset="1" stopColor={colors.gradTo} />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
      </Svg>
      {/* positioned, or the web paints the absolute svg over it */}
      <View style={{ position: 'relative', zIndex: 1 }}>
        <Icon name="checkmark" size={size * 0.58} color={colors.white} />
      </View>
    </View>
  );
}

/** Level / profile hero: dark gym photo (placeholder art), flat shade and film grain. */
export function HeroCover({ source, height, children }: { source: ImageSourcePropType; height: number; children: React.ReactNode }) {
  return (
    <View style={{ height, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.card }}>
      <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
        {/* explicit size: the web otherwise draws a bundled image at its natural size */}
        <Image source={source} resizeMode="cover" style={{ width: '100%', height: '100%' }} accessibilityIgnoresInvertColors />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.photoShade }]} />
      </View>
      <Grain />
      {children}
    </View>
  );
}

/** Film grain (assets/images/grain.png, tiled). */
function Grain() {
  return (
    <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
      <Image source={require('../../../assets/images/grain.png')} resizeMode="repeat" style={{ width: '100%', height: '100%', opacity: colors.grainOpacity }} accessibilityIgnoresInvertColors />
    </View>
  );
}

const LEAVES = [0, 1, 2, 3, 4, 5, 6];

/** Gold laurel wreath, open at the top; children sit in the middle. */
export function Laurel({ size = 168, children }: { size?: number; children?: React.ReactNode }) {
  // one branch on a 100 × 100 grid, mirrored for the other side
  const branch = (
    <>
      <Path d="M50 93 A43 43 0 0 1 14 27" stroke={colors.laurel} strokeWidth={1.1} fill="none" strokeLinecap="round" />
      {LEAVES.map((i) => {
        const deg = 108 + i * 15.5; // from the bottom, up the left side
        const a = (deg * Math.PI) / 180;
        const at = (r: number) => ({ x: 50 + r * Math.cos(a), y: 50 + r * Math.sin(a) });
        const out = at(46.5);
        const inn = at(39.5);
        const len = 5.6 - i * 0.28;
        return (
          <G key={i}>
            <Ellipse cx={out.x} cy={out.y} rx={len} ry={2} fill={colors.laurel} transform={`rotate(${deg + 62} ${out.x} ${out.y})`} />
            <Ellipse cx={inn.x} cy={inn.y} rx={len * 0.85} ry={1.7} fill={colors.laurel} opacity={0.75} transform={`rotate(${deg + 118} ${inn.x} ${inn.y})`} />
          </G>
        );
      })}
    </>
  );
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        {branch}
        <G transform="translate(100 0) scale(-1 1)">{branch}</G>
      </Svg>
      {children}
    </View>
  );
}

/** "3,860 / 5,100 xp" over the gradient bar. */
export function XpBar({ level, todayXp }: { level: LevelInfo; todayXp: number }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <GradientBar progress={level.into / level.need} height={12} label={`Level ${level.level} progress`} />
      <View style={styles.between}>
        <Text style={styles.xpText}>
          {fmt(level.into)} / {fmt(level.need)} xp
        </Text>
        <Text style={styles.xpDim}>{todayXp ? `+${fmt(todayXp)} today` : `${fmt(level.need - level.into)} to level ${level.level + 1}`}</Text>
      </View>
    </View>
  );
}

/** One checklist row: a rounded dark card with its check, struck through with its XP once done. */
export function ChecklistItem({ item, detail, onPress, tick }: { item: PillarDayItem; detail?: string; onPress?: () => void; tick: boolean }) {
  const done = item.state === 'done';
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={tick ? 'checkbox' : 'button'}
      aria-checked={tick ? done : undefined}
      accessibilityLabel={`${item.label}${done ? `, done, ${item.xp} xp earned` : ''}`}
      style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.surface }]}>
      <GradientCheck on={done} />
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <Text style={[styles.itemText, done && styles.itemDone]}>{item.label}</Text>
        {detail ? (
          <Text style={styles.itemDetail} numberOfLines={1}>
            {detail}
          </Text>
        ) : null}
      </View>
      {done ? <Text style={styles.itemXpDone}>+{item.xp} xp</Text> : tick ? null : <Icon name="chevron-forward" size={18} color={colors.textMuted} />}
    </Pressable>
  );
}

/** Pillar score card for the 2 × 2 grid. */
export function PillarCard({ stat }: { stat: PillarStat }) {
  return (
    <View style={styles.pillarCard} accessibilityLabel={`${PILLAR_META[stat.pillar].label} score ${stat.score}, level ${stat.level.level}`}>
      <View style={styles.between}>
        <Text style={type.pillar}>{PILLAR_META[stat.pillar].label}</Text>
        <Text style={styles.xpDim}>Lvl {stat.level.level}</Text>
      </View>
      <Text style={styles.score}>{stat.score}</Text>
      <GradientBar progress={stat.score / 100} height={8} label={`${PILLAR_META[stat.pillar].label} score`} />
    </View>
  );
}

/** Days in a row, with the last seven as dots. */
export function StreakCard({ summary }: { summary: GameSummary }) {
  const last = summary.week.length - 1;
  return (
    <View style={styles.streak}>
      <View style={{ gap: 2 }}>
        <Text style={styles.score}>{summary.streak}</Text>
        <Txt v="small">day streak</Txt>
      </View>
      <View style={styles.dots}>
        {summary.week.map((d, i) => (
          <View key={d.date} style={{ alignItems: 'center', gap: 6 }} accessibilityLabel={`${dowShort(d.date)}, ${d.hit ? 'counted' : i === last ? 'not yet' : 'missed'}`}>
            <View style={[styles.dot, d.hit ? { backgroundColor: colors.red } : i === last ? styles.dotToday : null]} />
            <Text style={[styles.dotLabel, i === last && { color: colors.text }]}>{dowShort(d.date).slice(0, 1)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.sm },
  xpText: { color: colors.text, fontSize: 13, ...F.medium, fontVariant: ['tabular-nums'] },
  xpDim: { color: colors.textDim, fontSize: 13, ...F.regular, fontVariant: ['tabular-nums'] },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingHorizontal: spacing.lg, paddingVertical: 10, borderRadius: radius.lg, backgroundColor: colors.card },
  itemText: { color: colors.text, fontSize: 16, ...F.medium },
  itemDone: { color: colors.textDim, textDecorationLine: 'line-through' },
  itemDetail: { color: colors.textDim, fontSize: 13, ...F.regular, fontVariant: ['tabular-nums'] },
  itemXpDone: { color: colors.text, fontSize: 13, ...F.semibold, fontVariant: ['tabular-nums'] },
  pillarCard: { flexGrow: 1, flexBasis: '45%', minWidth: 0, backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  score: { color: colors.text, fontSize: 34, lineHeight: 40, ...F.semibold, fontVariant: ['tabular-nums'] },
  streak: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.lg, backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg },
  dots: { flexDirection: 'row', gap: 12 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.checkRing },
  dotToday: { backgroundColor: 'transparent', borderWidth: 2, borderColor: colors.textDim },
  dotLabel: { color: colors.textDim, fontSize: 12, ...F.medium },
});
