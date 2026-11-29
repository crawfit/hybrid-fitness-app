/**
 * Generated imagery for mock data (no stock photos):
 *  - MapThumb: dark map + red route polyline, seeded per run
 *  - LiftCover: front/back body figure with worked muscle groups highlighted
 *  - MealTile: coloured plate tile per meal
 * All SVG (react-native-svg) so they work in Expo Go and on the web.
 */
import { useState } from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polyline, Rect, Stop } from 'react-native-svg';

import { colors, palette, radius } from '@/theme';
import { Icon, type IconName } from './ui';

function prng(seedStr: string) {
  let a = 0;
  for (let i = 0; i < seedStr.length; i++) a = (Math.imul(31, a) + seedStr.charCodeAt(i)) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function useWidth(initial: number) {
  const [w, setW] = useState(initial);
  return { w, onLayout: (e: LayoutChangeEvent) => setW(Math.round(e.nativeEvent.layout.width)) };
}

// ---------------------------------------------------------------- map

/** Dark street map with the run route in brand red (start dot white, finish red). */
export function MapThumb({ seed, height = 160, width, rounded = 12, loop = true }: { seed: string; height?: number; width?: number; rounded?: number; loop?: boolean }) {
  const auto = useWidth(width ?? 320);
  const w = width ?? auto.w;
  const h = height;
  const r = prng(seed);

  // streets: a jittered grid
  const streets: string[] = [];
  const cols = Math.max(4, Math.round(w / 42));
  const rows = Math.max(3, Math.round(h / 38));
  for (let i = 0; i <= cols; i++) {
    const x = (i / cols) * w + (r() - 0.5) * 14;
    streets.push(`M${x.toFixed(1)},0 L${(x + (r() - 0.5) * 30).toFixed(1)},${h}`);
  }
  for (let j = 0; j <= rows; j++) {
    const y = (j / rows) * h + (r() - 0.5) * 12;
    streets.push(`M0,${y.toFixed(1)} L${w},${(y + (r() - 0.5) * 26).toFixed(1)}`);
  }
  const parkX = r() * w * 0.6;
  const parkY = r() * h * 0.5;
  const riverY = h * (0.55 + r() * 0.35);

  // route: a smooth wandering loop around the centre
  const cx = w * (0.4 + r() * 0.2);
  const cy = h * (0.45 + r() * 0.1);
  const n = 28;
  const pts: string[] = [];
  const phase = r() * Math.PI * 2;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    const k = loop ? 1 : i / n;
    const rr = 0.28 + 0.1 * Math.sin(3 * t + phase) + 0.05 * Math.cos(5 * t);
    const x = cx + Math.cos(t + phase) * w * rr * k + (r() - 0.5) * 2;
    const y = cy + Math.sin(t + phase) * h * rr * 0.9 * k + (r() - 0.5) * 2;
    pts.push(`${Math.max(6, Math.min(w - 6, x)).toFixed(1)},${Math.max(6, Math.min(h - 6, y)).toFixed(1)}`);
  }
  const [sx, sy] = pts[0].split(',').map(Number);
  const [ex, ey] = pts[pts.length - 1].split(',').map(Number);

  return (
    <View onLayout={width ? undefined : auto.onLayout} style={{ height: h, width: width ?? '100%', borderRadius: rounded, overflow: 'hidden', backgroundColor: '#1B1B1A' }}>
      <Svg width={w} height={h}>
        <Rect x={parkX} y={parkY} width={w * 0.3} height={h * 0.35} rx={10} fill="rgba(61,220,132,0.07)" />
        <Path d={`M0,${riverY} C${w * 0.3},${riverY - 30} ${w * 0.6},${riverY + 30} ${w},${riverY - 10}`} stroke="rgba(72,192,200,0.16)" strokeWidth={14} fill="none" />
        {streets.map((d, i) => (
          <Path key={i} d={d} stroke={i % 3 === 0 ? '#34342F' : '#272725'} strokeWidth={i % 3 === 0 ? 3 : 1.5} fill="none" />
        ))}
        <Polyline points={pts.join(' ')} stroke={palette.accentHalo} strokeWidth={9} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        <Polyline points={pts.join(' ')} stroke={colors.red} strokeWidth={3.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        <Circle cx={sx} cy={sy} r={5} fill="#FFFFFF" stroke="#000" strokeWidth={1.5} />
        {!loop ? <Circle cx={ex} cy={ey} r={5} fill={colors.red} stroke="#000" strokeWidth={1.5} /> : null}
      </Svg>
    </View>
  );
}

// ---------------------------------------------------------------- body figure

type Region = 'chest' | 'shoulders' | 'arms' | 'abs' | 'quads' | 'calves' | 'back' | 'lats' | 'glutes' | 'hams';

/** Map exercise muscle groups (catalog) to figure regions. */
export function regionsFor(muscles: string[]): Set<Region> {
  const s = new Set<Region>();
  for (const m of muscles) {
    if (m === 'Chest') s.add('chest');
    if (m === 'Shoulders') s.add('shoulders');
    if (m === 'Biceps' || m === 'Triceps') s.add('arms');
    if (m === 'Abdominals') s.add('abs');
    if (m === 'Quadriceps') s.add('quads');
    if (m === 'Calves') s.add('calves');
    if (m === 'Upper Back') s.add('back');
    if (m === 'Lats') s.add('lats');
    if (m === 'Glutes') s.add('glutes');
    if (m === 'Hamstrings') s.add('hams');
    if (m === 'Full Body') ['chest', 'back', 'quads', 'glutes', 'hams', 'shoulders'].forEach((x) => s.add(x as Region));
  }
  return s;
}

export function Figure({ x, back, on }: { x: number; back: boolean; on: Set<Region> }) {
  const base = '#3A3A37';
  const hot = colors.red;
  const c = (r: Region) => (on.has(r) ? hot : base);
  return (
    <G x={x}>
      {/* head + neck */}
      <Circle cx={40} cy={14} r={11} fill={base} />
      <Rect x={35} y={24} width={10} height={8} rx={3} fill={base} />
      {/* shoulders */}
      <Ellipse cx={20} cy={40} rx={9} ry={8} fill={c('shoulders')} />
      <Ellipse cx={60} cy={40} rx={9} ry={8} fill={c('shoulders')} />
      {/* torso */}
      {back ? (
        <>
          <Path d="M28,34 L52,34 L50,50 L30,50 Z" fill={c('back')} />
          <Path d="M27,50 L39,50 L38,76 L31,72 Z" fill={c('lats')} />
          <Path d="M41,50 L53,50 L49,72 L42,76 Z" fill={c('lats')} />
          <Ellipse cx={33} cy={86} rx={8} ry={8} fill={c('glutes')} />
          <Ellipse cx={47} cy={86} rx={8} ry={8} fill={c('glutes')} />
        </>
      ) : (
        <>
          <Ellipse cx={33} cy={44} rx={8} ry={7} fill={c('chest')} />
          <Ellipse cx={47} cy={44} rx={8} ry={7} fill={c('chest')} />
          <Rect x={32} y={53} width={16} height={26} rx={5} fill={c('abs')} />
          <Path d="M30,80 L50,80 L46,90 L34,90 Z" fill={base} />
        </>
      )}
      {/* arms */}
      <Ellipse cx={15} cy={57} rx={5.5} ry={12} fill={c('arms')} />
      <Ellipse cx={65} cy={57} rx={5.5} ry={12} fill={c('arms')} />
      <Ellipse cx={12} cy={80} rx={4.5} ry={11} fill={base} />
      <Ellipse cx={68} cy={80} rx={4.5} ry={11} fill={base} />
      {/* legs */}
      <Ellipse cx={33} cy={110} rx={7.5} ry={18} fill={back ? c('hams') : c('quads')} />
      <Ellipse cx={47} cy={110} rx={7.5} ry={18} fill={back ? c('hams') : c('quads')} />
      <Ellipse cx={32} cy={142} rx={5.5} ry={12} fill={c('calves')} />
      <Ellipse cx={48} cy={142} rx={5.5} ry={12} fill={c('calves')} />
    </G>
  );
}

/** Strava-style lifting cover: front + back figure, worked muscles in red. */
export function LiftCover({ muscles, height = 170 }: { muscles: string[]; height?: number }) {
  const on = regionsFor(muscles);
  return (
    <View style={{ height, borderRadius: 12, backgroundColor: '#1B1B1A', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <Svg width={200} height={160} viewBox="0 0 200 160">
        <Figure x={10} back={false} on={on} />
        <Figure x={110} back on={on} />
      </Svg>
    </View>
  );
}

// ---------------------------------------------------------------- meal tile

export const MEAL_STYLE: Record<string, { icon: IconName; color: string }> = {
  breakfast: { icon: 'sunny', color: palette.gold },
  lunch: { icon: 'leaf', color: palette.success },
  dinner: { icon: 'restaurant', color: palette.effort },
  snacks: { icon: 'nutrition', color: palette.performance },
};

/** Coloured plate tile for a meal (stands in for a journal photo). */
export function MealTile({ meal, size = 44 }: { meal: string; size?: number }) {
  const m = MEAL_STYLE[meal] ?? MEAL_STYLE.snacks;
  return (
    <View style={{ width: size, height: size, borderRadius: radius.md, backgroundColor: `${m.color}26`, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size * 0.7, height: size * 0.7, borderRadius: size, borderWidth: 2, borderColor: `${m.color}66`, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={m.icon} size={size * 0.36} color={m.color} />
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- gym photo covers

/**
 * Cover images for workouts. PLACEHOLDERS generated by scripts/make-gym-images.js —
 * swap the JPGs in assets/images/gym/ for real photos (same names) without code changes.
 */
const GYM = {
  barbell: require('../../assets/images/gym/gym-barbell.jpg'),
  dumbbells: require('../../assets/images/gym/gym-dumbbells.jpg'),
  kettlebells: require('../../assets/images/gym/gym-kettlebells.jpg'),
};

export function gymPhotoFor(name = ''): ImageSourcePropType {
  const n = name.toLowerCase();
  if (/hyrox|full|power|engine|condition|simulation/.test(n)) return GYM.kettlebells;
  if (/upper|push|pull|arm|bench|chest|back|shoulder/.test(n)) return GYM.dumbbells;
  return GYM.barbell;
}

/** Full-bleed photo with a dark bottom gradient so white text on top stays readable. */
export function PhotoCover({ source, height, rounded = 0, children, style }: { source: ImageSourcePropType; height: number; rounded?: number; children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ height, borderRadius: rounded, overflow: 'hidden', backgroundColor: palette.surface2 }, style]}>
      <Image source={source} resizeMode="cover" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 10 10">
        <Defs>
          <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#000" stopOpacity="0.15" />
            <Stop offset="0.45" stopColor="#000" stopOpacity="0.25" />
            <Stop offset="1" stopColor="#000" stopOpacity="0.92" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="10" height="10" fill="url(#shade)" />
      </Svg>
      {children}
    </View>
  );
}

// ---------------------------------------------------------------- exercise media

const BACK_MUSCLES = new Set(['Upper Back', 'Lats', 'Glutes', 'Hamstrings']);

/** Rounded-square exercise image: body figure with the target muscle in red (generated, no stock art). */
export function MuscleFigureTile({ muscle, size = 44, rounded }: { muscle?: string; size?: number; rounded?: number }) {
  const on = regionsFor(muscle ? [muscle] : []);
  const back = muscle ? BACK_MUSCLES.has(muscle) : false;
  return (
    <View style={{ width: size, height: size, borderRadius: rounded ?? Math.max(8, size * 0.24), backgroundColor: palette.surface2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <Svg width={size * 0.86} height={size * 0.86} viewBox="-4 -2 88 162">
        <Figure x={0} back={back} on={on} />
      </Svg>
    </View>
  );
}

/** Large media frame for the logger: front + back figure on a dark stage with the muscle label. */
export function ExerciseMedia({ muscle, height = 180 }: { muscle?: string; height?: number }) {
  const on = regionsFor(muscle ? [muscle] : []);
  return (
    <View style={{ height, borderRadius: 18, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.cardBorder, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <Svg width={height * 1.25} height={height * 0.9} viewBox="0 0 200 160">
        <Figure x={10} back={false} on={on} />
        <Figure x={110} back on={on} />
      </Svg>
    </View>
  );
}
