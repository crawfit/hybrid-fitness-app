import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Ring } from '@/components/charts';
import { MapThumb } from '@/components/covers';
import { StepBar } from '@/components/run/RunBits';
import { Empty, Icon, Loading, Row, Screen } from '@/components/ui';
import { formatDay } from '@/lib/dates';
import { formatDuration, formatPace, paceFrom } from '@/lib/format';
import { RUN_TYPE_META, reviewRun, sessionItems, stepLabel, type LapReview, type SplitVerdict } from '@/lib/runs';
import { stepAmount } from '@/components/run/RunBits';
import { useQuery } from '@/state';
import { colors, F, spacing } from '@/theme';

const SOURCE: Record<string, string> = { manual: 'Logged manually', apple_health: 'Apple Health', strava: 'Strava', garmin: 'Garmin' };
const VERDICT: Record<SplitVerdict, { color: string; label: string }> = {
  on: { color: colors.onTarget, label: 'On target' },
  fast: { color: colors.offTarget, label: 'Too fast' },
  slow: { color: colors.offTarget, label: 'Too slow' },
  none: { color: colors.textDim, label: '' },
};

/**
 * Post-run summary: distance / time / avg pace / avg HR, workout score, a route-map
 * placeholder (filled by the Apple Health import later) and per-km splits against each
 * step's target pace (green on target, amber too fast or too slow).
 *  /run-summary?log=<runLogId>
 */
export default function RunSummary() {
  const { log: id } = useLocalSearchParams<{ log: string }>();
  const { data } = useQuery(
    async (r) => {
      const log = await r.getRunLog(id);
      const a = log?.assignedId ? await r.getAssignedRun(log.assignedId) : null;
      return { log, a };
    },
    [id],
  );
  if (!data) return <Loading />;
  const { log, a } = data;
  if (!log)
    return (
      <Screen stackTitle="Run">
        <Empty icon="walk-outline" title="Run not found" />
      </Screen>
    );

  const items = a ? sessionItems(a) : null;
  const rr = reviewRun(log, items);
  const review = rr.rows;
  const score = rr.score;
  const reps = rr.mode === 'reps';
  const pace = paceFrom(log.distanceKm, log.durationSec);
  const judged = rr.judged;
  const km1 = (n: number) => (Math.round(n * 10) / 10).toString();
  const meta = RUN_TYPE_META[log.type];
  const fastest = review.length ? Math.min(...review.map((r) => r.paceSec)) : 0;
  const slowest = review.length ? Math.max(...review.map((r) => r.paceSec)) : 0;

  return (
    <Screen stackTitle="Run summary">
      <View style={{ gap: 6 }}>
        <Text style={styles.kicker}>
          {formatDay(log.date)}
          {log.startedAt ? ` · ${log.startedAt.slice(11, 16)}` : ''}
        </Text>
        <Text style={styles.title}>{a?.title ?? `${meta.label} run`}</Text>
        <Row gap={8}>
          <View style={[styles.dot, { backgroundColor: meta.color }]} />
          <Text style={styles.sub}>
            {meta.label} · {SOURCE[log.source ?? 'manual']}
          </Text>
        </Row>
      </View>

      {/* Route map placeholder: the Apple Health / Strava import will draw the real route */}
      <View style={styles.map}>
        <MapThumb seed={log.id} height={168} rounded={16} />
        <View style={styles.mapTag}>
          <Icon name="flag" size={14} color={colors.onPhoto} />
          <Text style={styles.mapText}>{log.routePolyline ? 'Route' : 'Route map arrives with Apple Health sync'}</Text>
        </View>
      </View>

      <View style={styles.grid}>
        <Big value={`${log.distanceKm}`} unit="km" label="Distance" />
        <Big value={formatDuration(log.durationSec)} label="Time" />
        <Big value={formatPace(pace)} unit="/km" label="Avg pace" />
        <Big value={log.avgHr ? `${log.avgHr}` : '—'} unit={log.avgHr ? 'bpm' : undefined} label="Avg heart rate" />
      </View>

      {score != null ? (
        <View style={styles.scoreCard}>
          <Ring progress={score / 100} size={76} stroke={7} color={score >= 80 ? colors.onTarget : score >= 60 ? colors.chart : colors.offTarget}>
            <Text style={styles.scoreNum}>{score}%</Text>
          </Ring>
          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <Text style={styles.scoreTitle}>Workout score</Text>
            <Text style={styles.scoreBody}>
              {!judged
                ? 'Add splits when you log a run to score pace'
                : reps
                  ? `${rr.onTarget} of ${judged} reps on target pace`
                  : `${km1(rr.onTarget)} of ${km1(judged)} km on target pace`}
              {a ? ` · ${Math.round(Math.min(1, log.distanceKm / Math.max(0.1, a.targetKm)) * 100)}% of planned distance` : ''}
            </Text>
          </View>
        </View>
      ) : null}

      {items ? (
        <View style={styles.card}>
          <Text style={styles.cardHead}>Planned</Text>
          <StepBar items={items} height={36} />
        </View>
      ) : null}

      <View style={{ gap: spacing.sm + 2 }}>
        <Row style={{ justifyContent: 'space-between', paddingHorizontal: 2 }}>
          <Text style={styles.section}>{reps ? 'Laps' : 'Splits'}</Text>
          {judged ? (
            <Row gap={12}>
              <Legend color={colors.onTarget} label="On target" />
              <Legend color={colors.offTarget} label="Off target" />
            </Row>
          ) : null}
        </Row>
        {review.length ? (
          <View style={styles.group}>
            <View style={styles.splitHead}>
              <Text style={[styles.th, { width: reps ? 76 : 30 }]}>{reps ? 'Lap' : 'Km'}</Text>
              <Text style={[styles.th, { flex: 1 }]}>Pace</Text>
              <Text style={[styles.th, { width: reps ? 80 : 92, textAlign: 'right' }]}>Target</Text>
              <Text style={[styles.th, { width: 44, textAlign: 'right' }]}>HR</Text>
            </View>
            {review.map((r) => {
              const v = VERDICT[r.verdict];
              const span = slowest - fastest || 1;
              const w = 0.35 + 0.65 * (1 - (r.paceSec - fastest) / span);
              const partial = r.split.distanceM < 950;
              const rec = reps && (r as LapReview).step?.kind === 'recovery';
              return (
                <View key={r.split.index} style={[styles.splitRow, rec && { opacity: 0.6 }]}>
                  {reps ? (
                    <LapName r={r as LapReview} />
                  ) : (
                    <Text style={[styles.td, { width: 30, color: colors.textDim }]}>{partial ? (r.split.distanceM / 1000).toFixed(1) : r.split.index}</Text>
                  )}
                  <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
                    <Row gap={6}>
                      <Text style={[styles.pace, { color: v.color }]}>{formatPace(r.paceSec)}</Text>
                      {r.verdict === 'fast' || r.verdict === 'slow' ? <Text style={[styles.flag, { color: v.color }]} numberOfLines={1}>
                          {v.label}
                        </Text> : null}
                    </Row>
                    <View style={styles.track}>
                      <View style={[styles.fillBar, { width: `${w * 100}%`, backgroundColor: v.color }]} />
                    </View>
                  </View>
                  <View style={{ width: reps ? 80 : 92, alignItems: 'flex-end', gap: 2 }}>
                    <Text style={styles.target}>{r.target.minSec != null && r.target.maxSec != null ? `${formatPace(r.target.minSec)}–${formatPace(r.target.maxSec)}` : '—'}</Text>
                    {reps ? null : (
                      <Text style={styles.targetLabel} numberOfLines={1}>
                        {r.target.label}
                      </Text>
                    )}
                  </View>
                  <Text style={[styles.td, { width: 44, textAlign: 'right', color: colors.textDim }]}>{r.split.avgHr ?? '—'}</Text>
                </View>
              );
            })}
          </View>
        ) : (
          <View style={[styles.card, { alignItems: 'center' }]}>
            <Text style={styles.scoreBody}>No splits for this run. Add per-km splits (or rep times for interval sessions) when you log a run to see each against its target.</Text>
          </View>
        )}
      </View>

      {log.notes ? (
        <View style={styles.card}>
          <Text style={styles.cardHead}>Notes</Text>
          <Text style={styles.notes}>{log.notes}</Text>
        </View>
      ) : null}

      {a ? (
        <Pressable onPress={() => router.push(`/run-session/${a.id}`)} style={({ pressed }) => [styles.link, pressed && { opacity: 0.7 }]} accessibilityRole="button">
          <Text style={styles.linkText}>View planned workout</Text>
          <Icon name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </Screen>
  );
}

function Big({ value, unit, label }: { value: string; unit?: string; label: string }) {
  return (
    <View style={styles.cell}>
      <Text style={styles.bigVal} numberOfLines={1} adjustsFontSizeToFit>
        {value}
        {unit ? <Text style={styles.unit}> {unit}</Text> : null}
      </Text>
      <Text style={styles.bigLabel}>{label}</Text>
    </View>
  );
}

/** "Rep 3" + "800 m" (recoveries: "Jog" + "90 s"). */
function LapName({ r }: { r: LapReview }) {
  const st = r.step;
  return (
    <View style={{ width: 76, gap: 2 }}>
      <Text style={[styles.td, { color: colors.text }]} numberOfLines={1}>
        {st ? `${stepLabel(st)}${st.rep && st.kind !== 'recovery' ? ` ${st.rep}` : ''}` : `Lap ${r.lap.index}`}
      </Text>
      <Text style={styles.targetLabel}>{st ? stepAmount(st) : `${r.lap.distanceM} m`}</Text>
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <Row gap={5}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
      <Text style={styles.legend}>{label}</Text>
    </Row>
  );
}

const styles = StyleSheet.create({
  kicker: { color: colors.textDim, fontSize: 13, ...F.medium },
  title: { color: colors.text, fontSize: 28, lineHeight: 34, ...F.semibold },
  dot: { width: 8, height: 8, borderRadius: 4 },
  sub: { color: colors.textDim, fontSize: 13, ...F.medium },
  map: { borderRadius: 16, overflow: 'hidden' },
  mapTag: { position: 'absolute', left: 12, bottom: 12, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, height: 28, borderRadius: 14, backgroundColor: colors.scrim },
  mapText: { color: colors.onPhoto, fontSize: 12, ...F.medium },
  grid: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: colors.card, borderRadius: 16, paddingVertical: 4 },
  cell: { width: '50%', paddingHorizontal: 16, paddingVertical: 12, gap: 2 },
  bigVal: { color: colors.text, fontSize: 28, ...F.semibold, fontVariant: ['tabular-nums'] },
  unit: { color: colors.textDim, fontSize: 16, ...F.medium },
  bigLabel: { color: colors.textDim, fontSize: 13, ...F.regular },
  scoreCard: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: colors.card, borderRadius: 16, padding: 16 },
  scoreNum: { color: colors.text, fontSize: 17, ...F.semibold, fontVariant: ['tabular-nums'] },
  scoreTitle: { color: colors.text, fontSize: 17, ...F.semibold },
  scoreBody: { color: colors.textDim, fontSize: 13, lineHeight: 18, ...F.regular },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, gap: 12 },
  cardHead: { color: colors.textDim, fontSize: 13, ...F.semibold },
  section: { color: colors.text, fontSize: 17, ...F.semibold },
  legend: { color: colors.textDim, fontSize: 12, ...F.medium },
  group: { backgroundColor: colors.card, borderRadius: 16, paddingHorizontal: 16 },
  splitHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 12, paddingBottom: 8 },
  th: { color: colors.textMuted, fontSize: 12, ...F.medium },
  splitRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  td: { color: colors.text, fontSize: 13, ...F.semibold, fontVariant: ['tabular-nums'] },
  pace: { fontSize: 16, ...F.semibold, fontVariant: ['tabular-nums'] },
  flag: { fontSize: 12, ...F.medium },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.fill, overflow: 'hidden' },
  fillBar: { height: 4, borderRadius: 2 },
  target: { color: colors.text, fontSize: 13, ...F.medium, fontVariant: ['tabular-nums'] },
  targetLabel: { color: colors.textMuted, fontSize: 12, ...F.regular },
  notes: { color: colors.text, fontSize: 16, lineHeight: 22, ...F.regular, marginTop: -4 },
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52, paddingHorizontal: 16, backgroundColor: colors.card, borderRadius: 16 },
  linkText: { color: colors.text, fontSize: 16, ...F.medium },
});
