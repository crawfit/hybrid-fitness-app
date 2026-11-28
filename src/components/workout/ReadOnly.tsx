import { StyleSheet, Text, View } from 'react-native';

import type { Exercise, ExerciseLog } from '@/data/types';
import { formatClock, formatNum } from '@/lib/format';
import { colors, font, fontFamily, logColors, spacing } from '@/theme';
import { Icon } from '../ui';
import { ExerciseThumb } from './ExerciseThumb';
import { SET_TYPE_META, setGlyph } from './ExerciseBlock';

/** Read-only exercise + set table (history detail). `prSets` holds `${exerciseId}:${setId}` keys of PR sets. */
export function ReadOnlyExercise({ log, meta, prSets, onOpen, supersetColor }: { log: ExerciseLog; meta?: Exercise; prSets: Set<string>; onOpen?: () => void; supersetColor?: string }) {
  const kind = meta?.kind ?? 'weight_reps';
  return (
    <View style={[styles.block, supersetColor ? { borderLeftWidth: 4, borderLeftColor: supersetColor, paddingLeft: spacing.md } : null]}>
      {log.supersetGroup ? <Text style={[styles.superset, supersetColor ? { color: supersetColor } : null]}>Superset {log.supersetGroup}</Text> : null}
      <View style={styles.head}>
        <ExerciseThumb muscle={meta?.muscle} size={34} />
        <Text style={styles.name} onPress={onOpen}>
          {meta?.name ?? log.exerciseId}
        </Text>
      </View>
      {log.note ? <Text style={styles.note}>{log.note}</Text> : null}
      <View style={styles.thead}>
        <Text style={[styles.th, { width: 40 }]}>SET</Text>
        <Text style={[styles.th, { flex: 1, textAlign: 'left' }]}>{kind === 'duration' ? 'TIME' : 'WEIGHT & REPS'}</Text>
        <Text style={[styles.th, { width: 44 }]}>RPE</Text>
      </View>
      {log.sets.map((s, i) => {
        const pr = prSets.has(`${log.exerciseId}:${s.id}`);
        return (
          <View key={`${s.id}-${i}`} style={styles.row}>
            <View style={{ width: 40, alignItems: 'center' }}>
              <Text style={[styles.glyph, { color: s.type === 'normal' ? colors.text : SET_TYPE_META[s.type].color }]}>{setGlyph(log.sets, i)}</Text>
            </View>
            <Text style={styles.val}>
              {kind === 'duration' ? formatClock(s.durationSec ?? 0) : kind === 'reps_only' || !s.weightKg ? `${s.reps} reps` : `${formatNum(s.weightKg)} kg × ${s.reps}`}
            </Text>
            {pr ? <Icon name="medal" size={16} color={logColors.pr} /> : null}
            <Text style={[styles.rpe]}>{s.rpe ?? ''}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 6, paddingVertical: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  superset: { color: colors.textDim, fontSize: 12, fontWeight: font.semibold, fontFamily },
  name: { flex: 1, color: logColors.accent, fontSize: 16, fontWeight: font.bold, fontFamily },
  note: { color: colors.textDim, fontSize: 14, fontFamily },
  thead: { flexDirection: 'row', alignItems: 'center', paddingTop: 4 },
  th: { color: colors.textDim, fontSize: 11, fontWeight: font.semibold, letterSpacing: 0.4, textAlign: 'center', fontFamily },
  row: { flexDirection: 'row', alignItems: 'center', height: 34 },
  glyph: { fontSize: 15, fontWeight: font.bold, fontFamily, fontVariant: ['tabular-nums'] },
  val: { flex: 1, color: colors.text, fontSize: 15, fontWeight: font.medium, fontFamily, fontVariant: ['tabular-nums'] },
  rpe: { width: 44, textAlign: 'center', color: colors.textDim, fontSize: 14, fontFamily, fontVariant: ['tabular-nums'] },
});
