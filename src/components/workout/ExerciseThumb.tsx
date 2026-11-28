import { StyleSheet, Text, View } from 'react-native';

import { colors, font, fontFamily } from '@/theme';

const MUSCLE_ABBR: Record<string, string> = {
  Chest: 'CH',
  'Upper Back': 'UB',
  Lats: 'LA',
  Shoulders: 'SH',
  Biceps: 'BI',
  Triceps: 'TR',
  Quadriceps: 'QD',
  Hamstrings: 'HS',
  Glutes: 'GL',
  Calves: 'CA',
  Abdominals: 'AB',
  'Full Body': 'FB',
};

/** Circular exercise thumbnail: muscle-group initials (no third-party artwork). */
export function ExerciseThumb({ muscle, size = 36 }: { muscle?: string; size?: number }) {
  const abbr = (muscle && MUSCLE_ABBR[muscle]) ?? (muscle ?? '?').slice(0, 2).toUpperCase();
  return (
    <View
      accessibilityLabel={muscle}
      style={[styles.wrap, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.text, { fontSize: size * 0.34 }]}>{abbr}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line },
  text: { color: colors.text, fontWeight: font.bold, fontFamily, letterSpacing: 0.3 },
});
