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
import { Platform, StyleSheet } from 'react-native';

export const colors = {
  // surfaces
  bg: '#000000',
  surface: '#111111', // grouped sections, tab bar, inputs
  card: '#1A1A1A', // cards & list groups
  cardHigh: '#242424', // pressed / raised / completed rows
  fill: '#2C2C2E', // secondary buttons, tracks, chips
  fillHigh: '#3A3A3C',
  border: '#262626', // subtle card borders
  hairline: '#2C2C2E', // dividers

  // text
  text: '#FFFFFF',
  textDim: '#8E8E93', // secondary
  textMuted: '#636366', // tertiary / placeholders

  // the accent
  red: '#FF3B30',
  redSoft: 'rgba(255,59,48,0.14)',

  // semantic (status only — keep small: dots, icons, short text)
  green: '#30D158',
  amber: '#FF9F0A',
  blue: '#0A84FF',

  // data viz
  kcal: '#FFFFFF',
  protein: '#0A84FF',
  carbs: '#FF9F0A',
  fat: '#BF5AF2',
  chart: '#8E8E93',
} as const;

/**
 * Workout-logging tokens (Train tab + live log), per the Hevy-style spec.
 * Red stays the only brand accent; green (done) and gold (PR) are semantic.
 */
export const logColors = {
  canvas: '#000000',
  surface: '#111111', // tonal buttons (Add Set, Start Empty Workout), sheets
  surface2: '#1C1C1C', // input wells, raised rows, selected picker row
  hairline: '#2A2A2A',
  accent: '#FF3B30',
  accentPressed: '#D92C24',
  accentSoft: 'rgba(255,59,48,0.14)',
  done: '#30D158',
  doneWash: 'rgba(48,209,88,0.18)',
  pr: '#FFD60A',
  prSoft: 'rgba(255,214,10,0.18)',
  warm: '#FF9F0A', // W
  drop: '#0A84FF', // D
  fail: '#FF3B30', // F + destructive
  superset: ['#BF5AF2', '#0A84FF', '#FF9F0A', '#30D158', '#FF375F', '#64D2FF'],
} as const;

/** 4-pt grid; 16 is the default gutter. */
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 14, xl: 20, pill: 999 } as const;
export const hairline = StyleSheet.hairlineWidth;

export const font = {
  regular: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
};

const family = Platform.select({
  web: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  default: undefined,
});

/**
 * Type scale (iOS-like). Variant names are what <Txt v="…"> accepts.
 *  display  — hero numbers (Day counter, timer)
 *  title    — large screen titles (Hevy-style, left aligned)
 *  h1/h2/h3 — section & card headings
 *  body / small / label / caption
 */
export const type = {
  display: { fontFamily: family, fontSize: 40, fontWeight: font.bold, letterSpacing: -0.8, color: colors.text },
  title: { fontFamily: family, fontSize: 32, fontWeight: font.bold, letterSpacing: -0.6, color: colors.text },
  h1: { fontFamily: family, fontSize: 24, fontWeight: font.bold, letterSpacing: -0.4, color: colors.text },
  h2: { fontFamily: family, fontSize: 19, fontWeight: font.semibold, letterSpacing: -0.2, color: colors.text },
  h3: { fontFamily: family, fontSize: 16, fontWeight: font.semibold, color: colors.text },
  body: { fontFamily: family, fontSize: 16, fontWeight: font.regular, color: colors.text },
  small: { fontFamily: family, fontSize: 14, fontWeight: font.regular, color: colors.textDim },
  /** section headers & field labels — sentence case, grey, never uppercase */
  label: { fontFamily: family, fontSize: 14, fontWeight: font.semibold, color: colors.textDim },
  caption: { fontFamily: family, fontSize: 12, fontWeight: font.medium, color: colors.textDim },
};

export const fontFamily = family;
