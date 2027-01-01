import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { StepBar, StepList, kmText, paceText } from '@/components/run/RunBits';
import { Button, Empty, Icon, Loading, Row, Screen } from '@/components/ui';
import { diffDays, formatShort, relativeDay, today } from '@/lib/dates';
import { formatDurationCompact } from '@/lib/format';
import { INTENSITY_META, RUN_TYPE_META, flattenSteps, sessionItems, sessionPaceRange, sessionStatus, workoutTotals } from '@/lib/runs';
import { useQuery } from '@/state';
import { colors, F, spacing } from '@/theme';

/**
 * Run workout detail (Runna-style): type, distance / time / pace, the step-structure bar
 * coloured by intensity, every step with its distance or time and target pace, coach notes.
 * The one red CTA is "Log this run" (or "View summary" once done).
 */
export default function RunSession() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = today();
  const { data } = useQuery(
    async (r) => {
      const a = await r.getAssignedRun(id);
      const plan = a?.planId ? await r.getRunPlan(a.clientId) : null;
      return { a, plan };
    },
    [id],
  );
  if (!data) return <Loading />;
  const { a, plan } = data;
  if (!a)
    return (
      <Screen stackTitle="Run">
        <Empty icon="walk-outline" title="Session not found" />
      </Screen>
    );

  const items = sessionItems(a);
  const tot = workoutTotals(items);
  const meta = RUN_TYPE_META[a.type];
  const status = sessionStatus(a, t);
  const used = [...new Set(flattenSteps(items).map((s) => s.intensity))].sort((x, y) => INTENSITY_META[x].level - INTENSITY_META[y].level);

  return (
    <Screen stackTitle={meta.label}>
      <View style={{ gap: 6 }}>
        <Text style={styles.kicker}>
          {Math.abs(diffDays(a.date, t)) <= 1 ? `${relativeDay(a.date, t)} · ${formatShort(a.date)}` : relativeDay(a.date, t)}
          {a.week && plan ? ` · Week ${a.week} of ${plan.weeks}` : ''}
        </Text>
        <Text style={styles.title}>{a.title ?? `${meta.label} run`}</Text>
        <Row gap={8}>
          <View style={[styles.dot, { backgroundColor: meta.color }]} />
          <Text style={styles.type}>{meta.label}</Text>
          <Text style={styles.hint}>· {meta.hint}</Text>
        </Row>
      </View>

      <View style={styles.stats}>
        <Stat value={kmText(tot.distanceM)} label="Distance" />
        <View style={styles.vr} />
        <Stat value={`~${formatDurationCompact(tot.durationSec)}`} label="Est. time" />
        <View style={styles.vr} />
        <Stat value={paceText(sessionPaceRange(items), false)} label="Target /km" />
      </View>

      <View style={styles.card}>
        <StepBar items={items} height={64} />
        <View style={styles.legend}>
          {used.map((k) => (
            <Row key={k} gap={6}>
              <View style={[styles.legendDot, { backgroundColor: INTENSITY_META[k].color }]} />
              <Text style={styles.legendText}>{INTENSITY_META[k].label}</Text>
            </Row>
          ))}
        </View>
      </View>

      <View style={{ gap: spacing.sm + 2 }}>
        <Text style={styles.section}>Workout</Text>
        <StepList items={items} />
      </View>

      {a.notes ? (
        <View style={styles.card}>
          <Text style={styles.notesHead}>From Coach AJ</Text>
          <Text style={styles.notes}>{a.notes}</Text>
        </View>
      ) : null}

      <View style={{ gap: spacing.md }}>
        {status === 'done' && a.completedRunId ? (
          <>
            <Row gap={8} style={{ justifyContent: 'center' }}>
              <Icon name="checkmark-circle" size={18} color={colors.green} />
              <Text style={styles.done}>Completed</Text>
            </Row>
            <Button label="View summary" icon="stats-chart-outline" onPress={() => router.push(`/run-summary?log=${a.completedRunId}`)} />
          </>
        ) : (
          <>
            {status === 'missed' ? <Text style={styles.missed}>Missed. Ran it after all? Log it below.</Text> : null}
            <Button label="Log this run" icon="add" onPress={() => router.push(`/run-log?assigned=${a.id}`)} style={{ minHeight: 54 }} />
            <Row gap={8} style={{ justifyContent: 'center', paddingHorizontal: spacing.md }}>
              <Icon name="stopwatch-outline" size={16} color={colors.textMuted} />
              <Text style={styles.watch}>Record it on your Apple Watch, then add the time and splits here.</Text>
            </Row>
          </>
        )}
      </View>
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  kicker: { color: colors.textDim, fontSize: 13, ...F.medium },
  title: { color: colors.text, fontSize: 28, lineHeight: 34, ...F.semibold },
  dot: { width: 8, height: 8, borderRadius: 4 },
  type: { color: colors.text, fontSize: 13, ...F.semibold },
  hint: { flex: 1, color: colors.textDim, fontSize: 13, ...F.regular },
  stats: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 16, paddingVertical: 16 },
  vr: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: colors.hairline },
  statValue: { color: colors.text, fontSize: 17, ...F.semibold, fontVariant: ['tabular-nums'] },
  statLabel: { color: colors.textDim, fontSize: 12, ...F.medium },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, gap: 14 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  legendDot: { width: 8, height: 8, borderRadius: 2 },
  legendText: { color: colors.textDim, fontSize: 12, ...F.medium },
  section: { color: colors.text, fontSize: 17, ...F.semibold, paddingHorizontal: 2 },
  notesHead: { color: colors.textDim, fontSize: 13, ...F.semibold },
  notes: { color: colors.text, fontSize: 16, lineHeight: 22, ...F.regular, marginTop: -6 },
  done: { color: colors.green, fontSize: 16, ...F.semibold },
  missed: { color: colors.textDim, fontSize: 13, ...F.regular, textAlign: 'center' },
  watch: { color: colors.textMuted, fontSize: 12, ...F.regular, textAlign: 'center', flexShrink: 1 },
});
