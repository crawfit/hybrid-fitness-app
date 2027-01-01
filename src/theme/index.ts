/**
 * Design tokens — the single source of truth for the look. Never hard-code a colour,
 * font or size in a screen; pull it from here.
 *
 * Direction: MacroFactor-style dark UI.
 *  - Surfaces step up in lightness instead of using borders or shadows:
 *    page #141414 → card #1F1F1F → raised #2A2A2A → chips / inputs #383838.
 *  - Dividers are 0.5 px hairlines (#2C2C2C on the page, #333333 inside cards).
 *  - Text #F2F2F2 / #A3A3A3 / #6B6B6B. Sentence case everywhere, no letter-spaced caps.
 *  - ONE accent, red #E8202A: the main CTA (one per screen) and the game layer (XP, checks, streak).
 *    Active tabs, selections and progress are white / neutral.
 *  - Data colours: protein #6E9BF5, carbs #5FC48A, fat #E3B95A, calories #E6E6E6;
 *    success green #4CC38A (checked sets, done tasks).
 */
import { StyleSheet } from 'react-native';

const RED = '#E8202A';

export const palette = {
  bg: '#141414', // page
  surface: '#1F1F1F', // cards
  surface2: '#2A2A2A', // raised: sheets, pressed rows, secondary buttons, tab bar
  surface3: '#383838', // chips, inputs, toggles
  divider: '#2C2C2C', // hairline on the page
  dividerOnCard: '#333333', // hairline inside cards
  textPrimary: '#F2F2F2',
  textSecondary: '#A3A3A3',
  textTertiary: '#6B6B6B',
  accent: RED,
  accentPressed: '#C41A23',
  protein: '#6E9BF5',
  carbs: '#5FC48A',
  fat: '#E3B95A',
  calories: '#E6E6E6',
  success: '#4CC38A',
  gold: '#E3B95A', // PRs, #1 — shares the warm macro hue, used sparingly
  warning: '#E0A24E',
  heart: '#E5484D',
  rank2: '#BDBDBD',
  rank3: '#B8865B',
  black: '#000000',
} as const;

export const colors = {
  // surfaces
  bg: palette.bg,
  card: palette.surface,
  /** raised surface (sheets, pressed rows, secondary buttons) */
  surface: palette.surface2,
  cardHigh: palette.surface2,
  sheet: palette.surface2,
  /** chips, inputs, toggles, progress tracks */
  fill: palette.surface3,
  fillHigh: palette.surface3,
  /** cards have no borders; kept so older styles resolve to nothing visible */
  cardBorder: 'transparent',
  border: palette.divider,
  hairline: palette.dividerOnCard,
  pageHairline: palette.divider,
  line: palette.surface3,
  outline: palette.surface3,
  /** text / icons over photos (flat scrim, no gradients) */
  onPhoto: 'rgba(242,242,242,0.9)',
  onPhotoDim: 'rgba(242,242,242,0.72)',
  scrim: 'rgba(0,0,0,0.5)',
  photoShade: 'rgba(0,0,0,0.45)',
  modalBackdrop: 'rgba(0,0,0,0.6)',
  tabBarGlass: 'rgba(31,31,31,0.92)',
  shadow: palette.black,
  white: '#FFFFFF',

  // text
  text: palette.textPrimary,
  textDim: palette.textSecondary,
  textMuted: palette.textTertiary,
  /** text on the red CTA */
  onAccent: '#FFFFFF',

  // brand — the main CTA only
  red: RED,
  redPressed: palette.accentPressed,
  redSoft: 'rgba(232,32,42,0.14)',
  /** neutral "selected" state for chips, segments, tabs */
  selected: palette.textPrimary,
  selectedFill: palette.surface3,

  // semantic
  green: palette.success,
  amber: palette.warning,
  blue: palette.protein,
  performance: palette.protein,
  effort: '#A48BE0',
  gold: palette.gold,
  heart: palette.heart,
  rank2: palette.rank2,
  rank3: palette.rank3,

  // data viz
  kcal: palette.calories,
  protein: palette.protein,
  carbs: palette.carbs,
  fat: palette.fat,
  chart: palette.calories,
  chartCompare: palette.textTertiary,

  // generated imagery (maps, body figures)
  mapBg: '#1A1A1A',
  mapStreet: '#262626',
  mapStreetMajor: '#303030',
  mapPark: 'rgba(76,195,138,0.06)',
  mapWater: 'rgba(110,155,245,0.12)',
  mapRoute: palette.textPrimary,
  figureBase: palette.surface3,
  figureHot: palette.calories,

  // run step intensity (Runna-style step bars); never the CTA red
  intensityRecovery: '#5A5A5A',
  intensityEasy: palette.protein,
  intensitySteady: palette.carbs,
  intensityTempo: palette.fat,
  intensityThreshold: '#E08A55',
  intensityInterval: '#A48BE0',
  /** split verdicts */
  onTarget: palette.success,
  offTarget: palette.warning,

  // gamification (Aura-style): red-to-dark gradients on XP / pillar bars and the done check
  gradFrom: '#FF3B3B',
  gradMid: RED,
  gradTo: '#5C0B10',
  xpTrack: palette.surface2,
  /** done-check ring before it's ticked */
  checkRing: palette.surface3,
  laurel: palette.gold,
  /** subtle film grain over hero areas */
  grainOpacity: 0.07,
} as const;

/** Workout-logging tokens (Train tab + live log). */
export const logColors = {
  canvas: palette.bg,
  surface: palette.surface,
  surface2: palette.surface2,
  hairline: palette.dividerOnCard,
  accent: RED,
  accentPressed: palette.accentPressed,
  accentSoft: 'rgba(232,32,42,0.14)',
  /** current item (active set bar, current page) — neutral, not red */
  current: palette.textPrimary,
  done: palette.success, // checked sets stay green
  doneWash: 'rgba(76,195,138,0.12)',
  pr: palette.gold,
  prSoft: 'rgba(227,185,90,0.14)',
  prLine: 'rgba(227,185,90,0.4)',
  warm: palette.warning, // W
  drop: palette.protein, // D
  fail: palette.heart, // F
  superset: [palette.protein, palette.carbs, palette.fat, '#A48BE0', palette.textSecondary, palette.heart],
} as const;

/** Controls are separated by fill, not outlines. */
export const outline = {} as const;

/** 4-pt grid. `page` is the 20 px side padding of every screen. */
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, page: 20, xl: 24, xxl: 32 } as const;
/** Radii: 8 / 12 / 16, plus pills. */
export const radius = { sm: 8, md: 12, lg: 16, xl: 16, pill: 999 } as const;
/** 0.5 px dividers (hairline on high-density screens). */
export const hairline = Math.max(StyleSheet.hairlineWidth, 0.5);

/** Weight strings for react-native-svg text. Only 400 / 500 / 600 exist in the app. */
export const font = {
  regular: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
};

/**
 * DM Sans, one family per weight (loaded in app/_layout.tsx). Only 400 / 500 / 600 —
 * there is no bold. Spread `...F.medium` etc.; never set `fontWeight`.
 */
export const FONT_FILES = {
  DMSans_400Regular: require('@expo-google-fonts/dm-sans/400Regular/DMSans_400Regular.ttf'),
  DMSans_500Medium: require('@expo-google-fonts/dm-sans/500Medium/DMSans_500Medium.ttf'),
  DMSans_600SemiBold: require('@expo-google-fonts/dm-sans/600SemiBold/DMSans_600SemiBold.ttf'),
  InstrumentSerif_400Regular_Italic: require('@expo-google-fonts/instrument-serif/400Regular_Italic/InstrumentSerif_400Regular_Italic.ttf'),
};

export const F = {
  regular: { fontFamily: 'DMSans_400Regular' },
  medium: { fontFamily: 'DMSans_500Medium' },
  semibold: { fontFamily: 'DMSans_600SemiBold' },
  /** Aura-style display: Instrument Serif italic, for screen titles, pillar names, levels */
  serif: { fontFamily: 'InstrumentSerif_400Regular_Italic' },
} as const;

/** Body family name (for places that only take a family, e.g. SVG text). */
export const fontFamily = F.regular.fontFamily;
const TAB = { fontVariant: ['tabular-nums' as const] };

/** Allowed sizes: 34 (big numbers), 28 (screen titles), 17, 16 (body), 13, 12. */
export const fontSize = { big: 34, title: 28, lg: 17, body: 16, sm: 13, xs: 12 } as const;

/**
 * Type scale (DM Sans, sentence case, tabular numbers for stats).
 *  page    — screen titles 28/600
 *  kicker  — small line above a title 13/500 secondary (sentence case, no tracking)
 *  hero / display — big numbers 34/600
 *  title   — section titles 17/600
 *  h1/h2/h3, stat / statLabel, body 16, small 13, label, caption 12
 */
export const type = {
  page: { ...F.serif, fontSize: 34, lineHeight: 40, color: colors.text },
  /** "Lvl 31" on the level hero */
  level: { ...F.serif, fontSize: 56, lineHeight: 60, color: colors.text },
  /** serif italic section head (pillar names) */
  pillar: { ...F.serif, fontSize: 28, lineHeight: 32, color: colors.text },
  kicker: { ...F.medium, fontSize: 13, color: colors.textDim },
  hero: { ...F.semibold, fontSize: 34, lineHeight: 40, color: colors.text, ...TAB },
  display: { ...F.semibold, fontSize: 34, color: colors.text, ...TAB },
  title: { ...F.semibold, fontSize: 17, color: colors.text },
  h1: { ...F.semibold, fontSize: 28, lineHeight: 34, color: colors.text },
  h2: { ...F.semibold, fontSize: 17, color: colors.text },
  h3: { ...F.medium, fontSize: 16, color: colors.text },
  stat: { ...F.semibold, fontSize: 17, color: colors.text, ...TAB },
  statLabel: { ...F.regular, fontSize: 13, color: colors.textDim },
  body: { ...F.regular, fontSize: 16, lineHeight: 22, color: colors.text },
  small: { ...F.regular, fontSize: 13, lineHeight: 18, color: colors.textDim },
  label: { ...F.medium, fontSize: 13, color: colors.textDim },
  caption: { ...F.regular, fontSize: 12, color: colors.textDim },
};
