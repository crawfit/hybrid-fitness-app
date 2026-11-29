/**
 * Design tokens — the single source of truth for the look.
 *
 * Direction: black + white, iOS-style neutrals, ONE red accent used sparingly
 * (primary CTA, active states, PR/streak highlights). No glows, no gradients,
 * no all-caps. Type uses the platform system font (SF Pro on iOS / Safari,
 * Roboto on Android) with a tight weight range: 400 / 500 / 600 / 700.
 *
 * Never hard-code hex values or font sizes in screens — pull them from here.
 */
import { StyleSheet } from 'react-native';

/**
 * Dark mode, Everfit-style layout (see docs in CLAUDE.md):
 *  - cards #161616 with a subtle 1px #262626 border, radius 18, padding 16-20
 *  - canvas pure black, cards a visible grey step (#161616), elevated/pill #212120
 *  - near-white text (#F7F7F7) with grey secondary text
 *  - ONE brand accent, true red #E10600 (never orange) — active tab, primary CTAs,
 *    selected chips, streak flame, current-period chart series
 *  - semantic colours give the UI life: performance teal, effort purple, gold PRs,
 *    success green
 * Legacy token names are kept so components stay stable.
 */
const RED = '#E10600';

export const palette = {
  bg: '#000000',
  surface: '#161616', // cards
  surface2: '#212120', // tab pill, chips, inputs, pressed rows
  surface3: '#2A2A2A', // sheets, selected chip fill
  divider: '#2E2E2C',
  cardBorder: '#262626', // 1px card outline (Everfit-style)
  border: '#3A3A37',
  textPrimary: '#F7F7F7',
  textSecondary: '#A0A0A0',
  textTertiary: '#8A8A88',
  accent: RED,
  accentPressed: '#B80500',
  accentSoft: 'rgba(225,6,0,0.16)',
  accentHalo: 'rgba(225,6,0,0.30)',
  performance: '#48C0C8',
  effort: '#BB6DF7',
  effortDeep: '#710AB1',
  gold: '#F5C04A',
  success: '#3DDC84',
  warning: '#F5A623',
  heart: '#FF4D4D',
  rank2: '#C6C6C6',
  rank3: '#CD7F32',
} as const;

export const colors = {
  // surfaces
  bg: palette.bg,
  surface: palette.surface2,
  card: palette.surface,
  cardBorder: palette.cardBorder,
  /** text/icons on top of photos (under the dark gradient) */
  onPhoto: 'rgba(255,255,255,0.85)',
  onPhotoDim: 'rgba(255,255,255,0.72)',
  scrim: 'rgba(0,0,0,0.55)',
  cardHigh: palette.surface2,
  fill: palette.surface2,
  fillHigh: palette.border,
  sheet: palette.surface3,
  border: palette.divider,
  hairline: palette.divider,
  /** outline for chips / inputs */
  line: palette.border,
  /** outline for secondary buttons */
  outline: palette.border,

  // text
  text: palette.textPrimary,
  textDim: palette.textSecondary,
  textMuted: palette.textTertiary,

  // brand
  red: RED,
  redPressed: palette.accentPressed,
  redSoft: palette.accentSoft,

  // semantic
  green: palette.success,
  amber: palette.warning,
  blue: palette.performance,
  performance: palette.performance,
  effort: palette.effort,
  gold: palette.gold,
  heart: palette.heart,
  rank2: palette.rank2,
  rank3: palette.rank3,

  // data viz
  kcal: palette.textPrimary,
  protein: palette.performance,
  carbs: palette.gold,
  fat: palette.effort,
  chart: RED,
} as const;

/** Workout-logging tokens (Train tab + live Hevy-style log). */
export const logColors = {
  canvas: palette.bg,
  surface: palette.surface,
  surface2: palette.surface2,
  hairline: palette.divider,
  accent: RED,
  accentPressed: palette.accentPressed,
  accentSoft: palette.accentSoft,
  done: palette.success, // checked sets (Hevy green)
  doneWash: 'rgba(61,220,132,0.14)',
  pr: palette.gold,
  prSoft: 'rgba(245,192,74,0.16)',
  prLine: 'rgba(245,192,74,0.45)',
  warm: palette.warning, // W
  drop: palette.performance, // D
  fail: RED, // F + destructive
  superset: [palette.effort, palette.performance, palette.gold, palette.success, palette.heart, RED],
} as const;

/** Spread into a style to give a control its outline. */
export const outline = { borderWidth: 1, borderColor: palette.border } as const;

/** 4-pt grid; 16 is the default gutter. */
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 14, xl: 20, pill: 999 } as const;
export const hairline = StyleSheet.hairlineWidth;

/** Legacy weight strings (still used by react-native-svg text). Prefer `F`. */
export const font = {
  regular: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
  extrabold: '800' as const,
};

/**
 * Plus Jakarta Sans, one family per weight (loaded in app/_layout.tsx).
 * Custom fonts don't synthesise weights reliably on iOS/Android/web, so styles
 * pick a weight by spreading `...F.bold` instead of setting `fontWeight`.
 */
export const FONT_FILES = {
  PlusJakartaSans_400Regular: require('@expo-google-fonts/plus-jakarta-sans/400Regular/PlusJakartaSans_400Regular.ttf'),
  PlusJakartaSans_500Medium: require('@expo-google-fonts/plus-jakarta-sans/500Medium/PlusJakartaSans_500Medium.ttf'),
  PlusJakartaSans_600SemiBold: require('@expo-google-fonts/plus-jakarta-sans/600SemiBold/PlusJakartaSans_600SemiBold.ttf'),
  PlusJakartaSans_700Bold: require('@expo-google-fonts/plus-jakarta-sans/700Bold/PlusJakartaSans_700Bold.ttf'),
  PlusJakartaSans_800ExtraBold: require('@expo-google-fonts/plus-jakarta-sans/800ExtraBold/PlusJakartaSans_800ExtraBold.ttf'),
};

export const F = {
  regular: { fontFamily: 'PlusJakartaSans_400Regular' },
  medium: { fontFamily: 'PlusJakartaSans_500Medium' },
  semibold: { fontFamily: 'PlusJakartaSans_600SemiBold' },
  bold: { fontFamily: 'PlusJakartaSans_700Bold' },
  extrabold: { fontFamily: 'PlusJakartaSans_800ExtraBold' },
} as const;

/** Body family name (for places that only take a family, e.g. SVG text). */
export const fontFamily = F.regular.fontFamily;
const TAB = { fontVariant: ['tabular-nums' as const] };

/**
 * Type scale (Everfit-style). Variant names are what <Txt v="…"> accepts.
 *  page     — page titles ("Hello Jordan!", "Train") 30/700
 *  kicker   — 12/600 UPPERCASE, letter-spaced ("TODAY, NOV 29")
 *  title    — section titles 20/600
 *  hero / display — big numbers (tabular)
 *  h1/h2/h3 — card headings
 *  stat     — stat values 22/700 tabular · statLabel 12/500 secondary (label ABOVE value)
 *  body 15 / small (meta) / label / caption
 */
export const type = {
  page: { ...F.bold, fontSize: 30, lineHeight: 36, letterSpacing: -0.6, color: colors.text },
  kicker: { ...F.semibold, fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase' as const, color: colors.textDim },
  hero: { ...F.extrabold, fontSize: 42, letterSpacing: -1, lineHeight: 48, color: colors.text, ...TAB },
  display: { ...F.extrabold, fontSize: 40, letterSpacing: -1, color: colors.text, ...TAB },
  title: { ...F.semibold, fontSize: 20, letterSpacing: -0.3, color: colors.text },
  h1: { ...F.bold, fontSize: 24, letterSpacing: -0.4, color: colors.text },
  h2: { ...F.bold, fontSize: 19, letterSpacing: -0.2, color: colors.text },
  h3: { ...F.semibold, fontSize: 16, color: colors.text },
  stat: { ...F.bold, fontSize: 22, letterSpacing: -0.4, color: colors.text, ...TAB },
  statLabel: { ...F.medium, fontSize: 12, letterSpacing: 0.2, color: colors.textDim },
  body: { ...F.regular, fontSize: 15, lineHeight: 21, color: colors.text },
  small: { ...F.regular, fontSize: 13, lineHeight: 18, color: colors.textDim },
  /** section headers & field labels — sentence case */
  label: { ...F.semibold, fontSize: 13, color: colors.textDim },
  caption: { ...F.medium, fontSize: 12, color: colors.textDim },
};
