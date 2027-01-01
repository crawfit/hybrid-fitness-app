import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ProgressBar } from '@/components/charts';
import { MapThumb } from '@/components/covers';
import { NoRunRow, SessionRow } from '@/components/run/RunBits';
import { Icon, IconButton, Loading, Row, Screen, Section } from '@/components/ui';
import type { AssignedRun } from '@/data';
import { addDays, diffDays, dowShort, parseISODate, relativeDay, startOfWeek, today, weekday } from '@/lib/dates';
import { formatDuration, formatPace, paceFrom, round1 } from '@/lib/format';
import { RUN_TYPE_META, sessionItems, sessionStatus, workoutTotals } from '@/lib/runs';
import { useQuery, useUserId } from '@/state';
import { colors, F, spacing } from '@/theme';

const RANGE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

/**
 * Run (Runna-style plan): plan progress header (week X of N, km done vs planned), a Mon–Sun
 * strip, then the week's sessions with type, distance, pace, time and status. Recording happens
 * on the Apple Watch; runs are logged from the session (manual now, Apple Health import later).
 */
export default function Run() {
  const uid = useUserId();
  const t = today();
  const thisWk = startOfWeek(t);
  const [wk, setWk] = useState(thisWk);
  const { data } = useQuery(
    async (r) => {
      const plan = await r.getRunPlan(uid);
      const from = plan ? plan.startDate : addDays(thisWk, -21);
      const [assigned, logs] = await Promise.all([r.listAssignedRuns(uid, from, addDays(thisWk, 13)), r.listRunLogs(uid)]);
      return { plan, assigned, logs };
    },
    [uid, thisWk],
  );
  if (!data) return <Loading />;
  const { plan, assigned, logs } = data;

  const weekEnd = addDays(wk, 6);
  const sessions = assigned.filter((a) => a.date >= wk && a.date <= weekEnd);
  const plannedKm = round1(sessions.reduce((n, a) => n + workoutTotals(sessionItems(a)).distanceM, 0) / 1000);
  const weekLogs = logs.filter((l) => l.date >= wk && l.date <= weekEnd);
  const doneKm = round1(weekLogs.reduce((n, l) => n + l.distanceKm, 0));
  const weekNo = plan ? Math.floor(diffDays(wk, plan.startDate) / 7) + 1 : 0;
  const lastWk = assigned.length ? startOfWeek(assigned[assigned.length - 1].date) : thisWk;
  const firstWk = plan ? plan.startDate : assigned.length ? startOfWeek(assigned[0].date) : thisWk;
  const days = Array.from({ length: 7 }, (_, i) => addDays(wk, i));
  const byDate = new Map<string, AssignedRun>(sessions.map((a) => [a.date, a]));
  const completedRuns = sessions.filter((a) => a.completedRunId).length;

  return (
    <Screen
      title="Run"
      large
      kicker={plan ? `${plan.name} · Week ${Math.min(plan.weeks, Math.floor(diffDays(thisWk, plan.startDate) / 7) + 1)} of ${plan.weeks}` : 'Training'}
      right={<IconButton circle name="add" label="Log a run" onPress={() => router.push('/run-log')} />}
      contentStyle={{ gap: spacing.xl }}>
      {/* Plan progress */}
      <View style={styles.card}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Pressable onPress={() => wk > firstWk && setWk(addDays(wk, -7))} disabled={wk <= firstWk} style={[styles.weekNav, wk <= firstWk && { opacity: 0.3 }]} accessibilityLabel="Previous week">
            <Icon name="chevron-back" size={20} color={colors.text} />
          </Pressable>
          <View style={{ alignItems: 'center', gap: 2 }}>
            <Text style={styles.weekTitle}>{plan ? `Week ${weekNo} of ${plan.weeks}` : 'This week'}</Text>
            <Text style={styles.weekRange}>
              {wk === thisWk ? 'This week' : wk > thisWk ? 'Next week' : `${RANGE.format(parseISODate(wk))} – ${RANGE.format(parseISODate(weekEnd))}`}
            </Text>
          </View>
          <Pressable onPress={() => wk < lastWk && setWk(addDays(wk, 7))} disabled={wk >= lastWk} style={[styles.weekNav, wk >= lastWk && { opacity: 0.3 }]} accessibilityLabel="Next week">
            <Icon name="chevron-forward" size={20} color={colors.text} />
          </Pressable>
        </Row>

        <View style={{ gap: 8 }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <Text style={styles.km}>
              {doneKm}
              <Text style={styles.kmOf}> / {plannedKm} km</Text>
            </Text>
            <Text style={styles.kmMeta}>
              {completedRuns} of {sessions.length} runs
            </Text>
          </Row>
          <ProgressBar progress={plannedKm ? doneKm / plannedKm : 0} height={6} color={colors.chart} />
        </View>

        {plan ? (
          <View style={styles.planBar} accessibilityLabel={`Plan progress: week ${weekNo} of ${plan.weeks}`}>
            {Array.from({ length: plan.weeks }, (_, i) => {
              const n = i + 1;
              const cur = Math.floor(diffDays(thisWk, plan.startDate) / 7) + 1;
              return <View key={i} style={[styles.planSeg, { backgroundColor: n < cur ? colors.text : n === cur ? colors.chart : colors.textMuted }, n === weekNo && styles.planSegSel]} />;
            })}
          </View>
        ) : null}

        {/* Mon–Sun strip */}
        <View style={styles.strip}>
          {days.map((d) => {
            const a = byDate.get(d);
            const st = a ? sessionStatus(a, t) : null;
            const isToday = d === t;
            return (
              <Pressable
                key={d}
                onPress={() => a && router.push(`/run-session/${a.id}`)}
                disabled={!a}
                style={[styles.dayCell, isToday && styles.dayToday]}
                accessibilityLabel={`${dowShort(d)} ${a ? (a.title ?? RUN_TYPE_META[a.type].label) : (plan?.otherDays?.[weekday(d)] ?? 'rest day')}`}>
                <Text style={[styles.dayLetter, isToday && { color: colors.text }]}>{dowShort(d)[0]}</Text>
                <Text style={[styles.dayNum, isToday && { color: colors.text }]}>{parseISODate(d).getDate()}</Text>
                <View style={styles.dayMark}>
                  {st === 'done' ? (
                    <Icon name="checkmark-circle" size={16} color={colors.green} />
                  ) : a ? (
                    <View style={[styles.dayDot, { backgroundColor: st === 'missed' ? 'transparent' : RUN_TYPE_META[a.type].color, borderColor: RUN_TYPE_META[a.type].color }]} />
                  ) : plan?.otherDays?.[weekday(d)] ? (
                    <Icon name="barbell-outline" size={14} color={colors.textDim} />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Sessions */}
      <View style={styles.group}>
        {days.map((d, i) => {
          const a = byDate.get(d);
          const day = dowShort(d);
          const other = plan?.otherDays?.[weekday(d)];
          return (
            <View key={d} style={i > 0 && styles.divider}>
              {a ? (
                <SessionRow a={a} todayISO={t} day={day} />
              ) : other ? (
                <NoRunRow day={day} title={other} hint="On the Train tab" icon="barbell-outline" />
              ) : (
                <NoRunRow day={day} title="Rest day" hint="Walk, mobility, sleep" icon="bed-outline" />
              )}
            </View>
          );
        })}
      </View>

      <Row gap={10} style={styles.watch}>
        <Icon name="stopwatch-outline" size={18} color={colors.textDim} />
        <Text style={styles.watchText}>Record on your Apple Watch, then open the session and tap Log this run.</Text>
      </Row>

      {logs.length ? (
        <Section title="Recent runs">
          <View style={styles.group}>
            {logs.slice(0, 5).map((l, i) => (
              <Pressable
                key={l.id}
                onPress={() => router.push(`/run-summary?log=${l.id}`)}
                style={({ pressed }) => [styles.recent, i > 0 && styles.divider, pressed && { opacity: 0.7 }]}
                accessibilityRole="button"
                accessibilityLabel={`${RUN_TYPE_META[l.type].label} run ${l.distanceKm} km, ${relativeDay(l.date, t)}`}>
                <MapThumb seed={l.id} width={56} height={56} rounded={8} />
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text style={styles.recentTitle}>
                    {l.distanceKm} km · {RUN_TYPE_META[l.type].label}
                  </Text>
                  <Text style={styles.recentMeta}>
                    {relativeDay(l.date, t)} · {formatDuration(l.durationSec)}
                    {l.avgHr ? ` · ${l.avgHr} bpm` : ''}
                  </Text>
                </View>
                <Text style={styles.recentPace}>{formatPace(paceFrom(l.distanceKm, l.durationSec))} /km</Text>
              </Pressable>
            ))}
          </View>
        </Section>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, gap: 18 },
  weekNav: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.cardHigh, alignItems: 'center', justifyContent: 'center' },
  weekTitle: { color: colors.text, fontSize: 17, ...F.semibold },
  weekRange: { color: colors.textDim, fontSize: 13, ...F.regular },
  km: { color: colors.text, fontSize: 34, ...F.semibold, fontVariant: ['tabular-nums'] },
  kmOf: { color: colors.textDim, fontSize: 17, ...F.medium },
  kmMeta: { color: colors.textDim, fontSize: 13, ...F.medium, paddingBottom: 6, fontVariant: ['tabular-nums'] },
  planBar: { flexDirection: 'row', gap: 3 },
  planSeg: { flex: 1, height: 6, borderRadius: 3 },
  planSegSel: { height: 10, marginTop: -2, borderRadius: 4 },
  strip: { flexDirection: 'row', justifyContent: 'space-between' },
  dayCell: { width: 44, alignItems: 'center', gap: 4, paddingVertical: 8, borderRadius: 12 },
  dayToday: { backgroundColor: colors.selectedFill },
  dayLetter: { color: colors.textMuted, fontSize: 12, ...F.medium },
  dayNum: { color: colors.textDim, fontSize: 16, ...F.semibold, fontVariant: ['tabular-nums'] },
  dayMark: { height: 16, alignItems: 'center', justifyContent: 'center' },
  dayDot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1.5 },
  group: { backgroundColor: colors.card, borderRadius: 16, paddingHorizontal: 16 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  watch: { paddingHorizontal: 4, marginTop: -spacing.sm },
  watchText: { flex: 1, color: colors.textDim, fontSize: 13, ...F.regular, lineHeight: 18 },
  recent: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 12 },
  recentTitle: { color: colors.text, fontSize: 16, ...F.semibold, fontVariant: ['tabular-nums'] },
  recentMeta: { color: colors.textDim, fontSize: 13, ...F.regular, fontVariant: ['tabular-nums'] },
  recentPace: { color: colors.text, fontSize: 13, ...F.semibold, fontVariant: ['tabular-nums'] },
});
