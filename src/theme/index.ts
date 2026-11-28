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

/**
 * STRICT PALETTE: black, white, red. Nothing else.
 *  - Every surface is pure black (#000). Shape comes from spacing or a thin white
 *    hairline, never from grey fills.
 *  - Text is white; hierarchy uses white at reduced opacity (never a grey hex).
 *  - The one accent is true red #E10600: primary buttons, active tab, checked sets,
 *    PR badges, progress and timers. Secondary buttons are a white outline on black.
 * Legacy token names (card, fill, surface…) are kept so components stay stable,
 * but they all resolve to black.
 */
const RED = '#E10600';
const white = (a: number) => `rgba(255,255,255,${a})`;

export const colors = {
  // surfaces — all black
  bg: '#000000',
  surface: '#000000',
  card: '#000000',
  cardHigh: '#000000',
  fill: '#000000',
  /** thin strokes / disabled icons / switch-off track (white at low opacity) */
  fillHigh: white(0.28),
  border: white(0.16),
  hairline: white(0.14),
  /** outline for controls (inputs, chips, tonal buttons) */
  line: white(0.28),
  /** outline for secondary buttons ("white outline on black") */
  outline: white(0.85),

  // text
  text: '#FFFFFF',
  textDim: white(0.62),
  textMuted: white(0.4),

  // the accent
  red: RED,
  redPressed: '#B30500',
  redSoft: 'rgba(225,6,0,0.16)',

  // former status colours, folded into the palette
  green: RED, // done / success → red
  amber: '#FFFFFF',
  blue: '#FFFFFF',

  // data viz (red + white tones only)
  kcal: '#FFFFFF',
  protein: RED,
  carbs: white(0.75),
  fat: white(0.45),
  chart: '#FFFFFF',
} as const;

/**
 * Workout-logging tokens (Train tab + live log). Same strict palette:
 * checked sets, PRs and failure sets are red; warm-up / drop glyphs are white.
 */
export const logColors = {
  canvas: '#000000',
  surface: '#000000',
  surface2: '#000000',
  hairline: white(0.16),
  accent: RED,
  accentPressed: '#B30500',
  accentSoft: 'rgba(225,6,0,0.16)',
  done: RED,
  doneWash: 'rgba(225,6,0,0.14)',
  pr: RED,
  prSoft: 'rgba(225,6,0,0.16)',
  warm: white(0.6), // W
  drop: '#FFFFFF', // D
  fail: RED, // F + destructive
  superset: [RED, '#FFFFFF', white(0.55), 'rgba(225,6,0,0.55)', white(0.3), 'rgba(225,6,0,0.3)'],
} as const;

/** Spread into a style to give a black control its shape. */
export const outline = { borderWidth: 1, borderColor: white(0.28) } as const;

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
