/**
 * Design tokens. Black background, red accents, bold type.
 * Always pull colors/spacing from here — never hard-code hex values in screens.
 */
export const colors = {
  bg: '#000000',
  surface: '#0E0E0E',
  surfaceHigh: '#171717',
  border: '#262626',
  text: '#FFFFFF',
  textDim: '#A3A3A3',
  textMuted: '#6B6B6B',
  red: '#E10600',
  redBright: '#FF2D20',
  redDim: '#3A0A08',
  green: '#22C55E',
  amber: '#F59E0B',
  blue: '#3B82F6',
  // macro colors
  protein: '#E10600',
  carbs: '#F59E0B',
  fat: '#3B82F6',
  kcal: '#FFFFFF',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;

export const font = {
  // System fonts keep Expo Go startup instant; weights carry the "bold" look.
  black: '900' as const,
  heavy: '800' as const,
  bold: '700' as const,
  semibold: '600' as const,
  regular: '400' as const,
};

export const type = {
  display: { fontSize: 44, fontWeight: font.black, letterSpacing: -1, color: colors.text },
  h1: { fontSize: 28, fontWeight: font.black, letterSpacing: -0.5, color: colors.text },
  h2: { fontSize: 20, fontWeight: font.heavy, color: colors.text },
  h3: { fontSize: 16, fontWeight: font.bold, color: colors.text },
  body: { fontSize: 15, fontWeight: font.regular, color: colors.text },
  small: { fontSize: 13, fontWeight: font.regular, color: colors.textDim },
  label: {
    fontSize: 11,
    fontWeight: font.heavy,
    letterSpacing: 1.5,
    textTransform: 'uppercase' as const,
    color: colors.textDim,
  },
};
