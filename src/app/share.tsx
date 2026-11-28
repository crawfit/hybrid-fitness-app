import * as Sharing from 'expo-sharing';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, Share, StyleSheet, Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { ProgressBar } from '@/components/charts';
import { Button, Loading, Row, Screen, Txt } from '@/components/ui';
import { formatDuration } from '@/lib/format';
import { workoutVolume } from '@/lib/scoring';
import { useQuery, useUserId } from '@/state';
import { useDashboard, useWeekStats } from '@/state/hooks';
import { colors, font, fontFamily, hairline, radius, spacing, outline } from '@/theme';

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
  const text = `Day ${d.day} of ${len} — ${d.challenge?.name ?? 'ALL-IN'}. ${d.streak}-day streak. ${wk.workouts} lifts, ${wk.km} km this week. #HybridFitness`;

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
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="caption" color={colors.text}>Hybrid Fitness</Txt>
          <Txt v="caption">Coached by AJ Craw</Txt>
        </Row>
        <View style={{ flex: 1, justifyContent: 'center', gap: spacing.md }}>
          <Txt v="small">{d.challenge?.name ?? 'ALL-IN'} challenge</Txt>
          <View>
            <Text style={styles.day}>Day</Text>
            <Text style={styles.num}>{d.day}</Text>
            <Text style={styles.of}>of {len}</Text>
          </View>
          <ProgressBar progress={d.day / len} height={4} />
        </View>
        {log ? (
          <View style={styles.statBox}>
            <Txt v="caption">Today's session</Txt>
            <Txt v="h3">{log.name}</Txt>
            <Txt v="caption">
              {formatDuration(log.durationSec)} · {Math.round(workoutVolume(log)).toLocaleString()} kg moved
            </Txt>
          </View>
        ) : null}
        <Row style={styles.stats}>
          <CardStat value={d.streak} label="Day streak" accent />
          <CardStat value={wk.workouts} label="Lifts this week" />
          <CardStat value={wk.km} label="Km this week" />
        </Row>
      </View>
      <Button label="Share" icon="share-outline" onPress={share} />
      {msg ? (
        <Txt v="small" style={{ textAlign: 'center' }}>
          {msg}
        </Txt>
      ) : null}
    </Screen>
  );
}

function CardStat({ value, label, accent }: { value: string | number; label: string; accent?: boolean }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={[styles.statNum, accent && { color: colors.red }]}>{value}</Text>
      <Txt v="caption">{label}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { aspectRatio: 9 / 16, width: '100%', maxWidth: 360, alignSelf: 'center', backgroundColor: colors.bg, borderRadius: radius.xl, borderWidth: hairline, borderColor: colors.fillHigh, padding: spacing.xl, overflow: 'hidden', gap: spacing.lg },
  day: { color: colors.textDim, fontSize: 22, fontWeight: font.semibold, fontFamily },
  num: { color: colors.text, fontSize: 128, fontWeight: font.bold, letterSpacing: -5, lineHeight: 132, fontFamily, fontVariant: ['tabular-nums'] },
  of: { color: colors.textDim, fontSize: 22, fontWeight: font.semibold, fontFamily },
  statBox: { backgroundColor: colors.card, ...outline, borderRadius: radius.md, padding: spacing.md, gap: 2 },
  stats: { borderTopWidth: hairline, borderTopColor: colors.hairline, paddingTop: spacing.lg },
  statNum: { color: colors.text, fontSize: 24, fontWeight: font.bold, fontFamily },
});
