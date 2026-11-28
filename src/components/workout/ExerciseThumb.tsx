import { StyleSheet, Text, View } from 'react-native';

import { font, fontFamily, logColors } from '@/theme';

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

// Subtle per-muscle tints (low-saturation so the red accent stays the only brand colour)
const MUSCLE_TINT: Record<string, string> = {
  Chest: '#3A2A2A',
  'Upper Back': '#2A2F3A',
  Lats: '#2A2F3A',
  Shoulders: '#33302A',
  Biceps: '#2F2A38',
  Triceps: '#2F2A38',
  Quadriceps: '#2A3530',
  Hamstrings: '#2A3530',
  Glutes: '#2A3530',
  Calves: '#2A3530',
  Abdominals: '#352F2A',
  'Full Body': '#2C2C2E',
};

/** Circular exercise thumbnail: muscle-group initials (no third-party artwork). */
export function ExerciseThumb({ muscle, size = 36 }: { muscle?: string; size?: number }) {
  const abbr = (muscle && MUSCLE_ABBR[muscle]) ?? (muscle ?? '?').slice(0, 2).toUpperCase();
  return (
    <View
      accessibilityLabel={muscle}
      style={[styles.wrap, { width: size, height: size, borderRadius: size / 2, backgroundColor: (muscle && MUSCLE_TINT[muscle]) ?? logColors.surface2 }]}>
      <Text style={[styles.text, { fontSize: size * 0.34 }]}>{abbr}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  text: { color: '#D1D1D6', fontWeight: font.bold, fontFamily, letterSpacing: 0.3 },
});
