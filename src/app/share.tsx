import * as Sharing from 'expo-sharing';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, Share, StyleSheet, Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { ProgressBar } from '@/components/charts';
import { Button, Icon, Loading, Row, Screen, Txt } from '@/components/ui';
import { formatDuration } from '@/lib/format';
import { workoutVolume } from '@/lib/scoring';
import { useQuery, useUserId } from '@/state';
import { useDashboard, useWeekStats } from '@/state/hooks';
import { colors, radius, spacing } from '@/theme';

/**
 * 9:16 "story" card. Native: captures the card as PNG and opens the share
 * sheet (Instagram Stories etc.). Web: Web Share API text fallback — users can
 * also screenshot the card.
 */
export default function ShareScreen() {
  const { workout } = useLocalSearchParams<{ workout?: string }>();
  const uid = useUserId();
  const { data: d } = useDashboard(uid);
  const { data: wk } = useWeekStats(uid);
  const { data: log } = useQuery((r) => (workout ? r.getWorkoutLog(workout) : Promise.resolve(null)), [workout]);
  const cardRef = useRef<any>(null); // native view handle for captureRef
  const [msg, setMsg] = useState('');

  if (!d || !wk || (workout && log === undefined)) return <Loading />;
  const len = d.challenge?.lengthDays ?? 75;
  const text = `Day ${d.day} of ${len} — ${d.challenge?.name ?? 'ALL-IN'} 🔥 ${d.streak} day streak. ${wk.workouts} lifts, ${wk.km} km this week. #HybridFitness`;

  const share = async () => {
    setMsg('');
    try {
      if (Platform.OS !== 'web' && cardRef.current) {
        const uri = await captureRef(cardRef, { format: 'png', quality: 1, result: 'tmpfile' });
        if (await Sharing.isAvailableAsync()) return await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share to story' });
      }
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && 'share' in navigator) {
        await (navigator as Navigator).share({ text });
        return;
      }
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        setMsg('Caption copied — screenshot the card to post it.');
        return;
      }
      await Share.share({ message: text });
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  return (
    <Screen stackTitle="Share to story">
      <View ref={cardRef} collapsable={false} style={styles.card}>
        <View style={styles.stripe} />
        <Txt v="label" color={colors.red}>Hybrid Fitness · AJ Craw</Txt>
        <View style={{ flex: 1, justifyContent: 'center', gap: spacing.sm }}>
          <Text style={styles.allIn}>{d.challenge?.name ?? 'ALL-IN'}</Text>
          <Text style={styles.day}>DAY</Text>
          <Text style={styles.num}>{d.day}</Text>
          <Text style={styles.of}>OF {len}</Text>
          <ProgressBar progress={d.day / len} height={10} />
        </View>
        {log ? (
          <View style={styles.statBox}>
            <Txt v="label">Today's session</Txt>
            <Txt v="h2">{log.name}</Txt>
            <Txt v="small">{formatDuration(log.durationSec)} · {Math.round(workoutVolume(log)).toLocaleString()} kg moved</Txt>
          </View>
        ) : null}
        <Row style={{ justifyContent: 'space-between' }}>
          <CardStat icon="flame" value={d.streak} label="streak" />
          <CardStat icon="barbell" value={wk.workouts} label="lifts/wk" />
          <CardStat icon="walk" value={wk.km} label="km/wk" />
          <CardStat icon="checkmark-done" value={`${d.completed.length}/5`} label="today" />
        </Row>
      </View>
      <Button label="Share" icon="share-social" onPress={share} />
      {msg ? <Txt v="small" style={{ textAlign: 'center' }}>{msg}</Txt> : null}
    </Screen>
  );
}

function CardStat({ icon, value, label }: { icon: React.ComponentProps<typeof Icon>['name']; value: string | number; label: string }) {
  return (
    <View style={{ alignItems: 'center', gap: 2 }}>
      <Icon name={icon} color={colors.red} size={18} />
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: '900' }}>{value}</Text>
      <Txt v="label" style={{ fontSize: 9 }}>{label}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { aspectRatio: 9 / 16, width: '100%', maxWidth: 380, alignSelf: 'center', backgroundColor: colors.bg, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, padding: spacing.xl, overflow: 'hidden', gap: spacing.lg },
  stripe: { position: 'absolute', top: -60, right: -80, width: 220, height: 220, borderRadius: 110, backgroundColor: colors.red, opacity: 0.25 },
  allIn: { color: colors.red, fontSize: 18, fontWeight: '900', letterSpacing: 6 },
  day: { color: colors.text, fontSize: 28, fontWeight: '900', letterSpacing: 2 },
  num: { color: colors.text, fontSize: 140, fontWeight: '900', letterSpacing: -6, lineHeight: 140 },
  of: { color: colors.textDim, fontSize: 24, fontWeight: '900', letterSpacing: 4 },
  statBox: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, gap: 2, borderLeftWidth: 3, borderLeftColor: colors.red },
});
