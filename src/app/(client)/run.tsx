import { router } from 'expo-router';
import { View } from 'react-native';

import { BarChart, ProgressBar } from '@/components/charts';
import { Button, Card, Empty, Loading, Pill, Row, Screen, Section, Stat, Txt } from '@/components/ui';
import { addDays, dowShort, relativeDay, startOfWeek, today } from '@/lib/dates';
import { formatDuration, formatPace, paceFrom, round1 } from '@/lib/format';
import { RUN_TYPE_META } from '@/lib/runs';
import { useQuery, useUserId } from '@/state';
import { colors, spacing } from '@/theme';

export default function Run() {
  const uid = useUserId();
  const t = today();
  const wk = startOfWeek(t);
  const { data } = useQuery(
    async (r) => ({
      assigned: await r.listAssignedRuns(uid, wk, addDays(wk, 13)),
      logs: await r.listRunLogs(uid),
    }),
    [uid, wk],
  );
  if (!data) return <Loading />;

  const weekLogs = data.logs.filter((l) => l.date >= wk && l.date <= t);
  const weekKm = round1(weekLogs.reduce((s, l) => s + l.distanceKm, 0));
  const plannedKm = round1(data.assigned.filter((a) => a.date <= addDays(wk, 6)).reduce((s, a) => s + a.targetKm, 0));
  const last14 = Array.from({ length: 14 }, (_, i) => addDays(t, i - 13)).map((d) => ({
    label: i14label(d),
    value: round1(data.logs.filter((l) => l.date === d).reduce((s, l) => s + l.distanceKm, 0)),
  }));
  const avgPace = weekLogs.length ? paceFrom(weekKm, weekLogs.reduce((s, l) => s + l.durationSec, 0)) : 0;
  const thisWeek = data.assigned.filter((a) => a.date <= addDays(wk, 6));
  const nextWeek = data.assigned.filter((a) => a.date > addDays(wk, 6));

  return (
    <Screen title="RUN" subtitle="Weekly volume" right={<Button small icon="add" label="Log run" onPress={() => router.push('/run-log')} />}>
      <Card>
        <Row>
          <Stat label="This week" value={weekKm} unit={`/ ${plannedKm} km`} color={colors.red} />
          <Stat label="Runs" value={weekLogs.length} />
          <Stat label="Avg pace" value={formatPace(avgPace)} unit="/km" />
        </Row>
        <ProgressBar progress={plannedKm ? weekKm / plannedKm : 0} />
      </Card>

      <Section title="Last 14 days (km)">
        <Card>
          <BarChart data={last14} />
        </Card>
      </Section>

      <Section title="Assigned this week">
        {thisWeek.length === 0 ? <Empty icon="walk" title="No runs assigned" /> : null}
        {thisWeek.map((a) => {
          const meta = RUN_TYPE_META[a.type];
          const missed = a.date < t && !a.completedRunId;
          return (
            <Card key={a.id} accent={a.date === t && !a.completedRunId} onPress={() => (a.completedRunId ? undefined : router.push(`/run-log?assigned=${a.id}`))}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Row>
                  <Pill label={meta.label} color={meta.color} />
                  <Txt v="label">{relativeDay(a.date, t)}</Txt>
                </Row>
                {a.completedRunId ? <Pill label="Done" color={colors.green} filled /> : missed ? <Pill label="Missed" color={colors.textMuted} /> : null}
              </Row>
              <Txt v="h2">
                {a.targetKm} km{a.targetPaceSec ? ` @ ${formatPace(a.targetPaceSec)}/km` : ''}
              </Txt>
              <Txt v="small">{a.notes ?? meta.hint}</Txt>
            </Card>
          );
        })}
      </Section>

      {nextWeek.length ? (
        <Section title="Next week">
          <Card style={{ gap: spacing.sm }}>
            {nextWeek.map((a) => (
              <Row key={a.id} style={{ justifyContent: 'space-between' }}>
                <Row>
                  <Pill label={RUN_TYPE_META[a.type].label} color={RUN_TYPE_META[a.type].color} />
                  <Txt v="h3">{a.targetKm} km</Txt>
                </Row>
                <Txt v="small">{relativeDay(a.date, t)}</Txt>
              </Row>
            ))}
          </Card>
        </Section>
      ) : null}

      <Section title="Recent runs">
        {data.logs.slice(0, 6).map((l) => (
          <Card key={l.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ gap: 2 }}>
                <Row>
                  <Pill label={RUN_TYPE_META[l.type].label} color={RUN_TYPE_META[l.type].color} />
                  <Txt v="label">{relativeDay(l.date, t)}</Txt>
                </Row>
                <Txt v="h2">{l.distanceKm} km</Txt>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 2 }}>
                <Txt v="h3">{formatPace(paceFrom(l.distanceKm, l.durationSec))}/km</Txt>
                <Txt v="small">
                  {formatDuration(l.durationSec)}
                  {l.avgHr ? ` · ${l.avgHr} bpm` : ''}
                </Txt>
              </View>
            </Row>
          </Card>
        ))}
      </Section>
    </Screen>
  );
}

function i14label(d: string) {
  return dowShort(d)[0];
}
