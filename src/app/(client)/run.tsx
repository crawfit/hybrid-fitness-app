import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { BarChart, ProgressBar } from '@/components/charts';
import { MapThumb } from '@/components/covers';
import { Button, Card, IconButton, Empty, Icon, ListGroup, Loading, Row, Screen, Section, Stat, Txt } from '@/components/ui';
import type { AssignedRun } from '@/data';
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
    label: dowShort(d)[0],
    value: round1(data.logs.filter((l) => l.date === d).reduce((s, l) => s + l.distanceKm, 0)),
  }));
  const avgPace = weekLogs.length ? paceFrom(weekKm, weekLogs.reduce((s, l) => s + l.durationSec, 0)) : 0;
  const thisWeek = data.assigned.filter((a) => a.date <= addDays(wk, 6));
  const nextWeek = data.assigned.filter((a) => a.date > addDays(wk, 6));

  return (
    <Screen title="Run" subtitle={`${weekKm} of ${plannedKm} km this week`} right={<IconButton circle name="add" label="Log run" onPress={() => router.push('/run-log')} />}>
      <Card>
        <Row>
          <Stat label="This week" value={weekKm} unit="km" />
          <Stat label="Runs" value={weekLogs.length} />
          <Stat label="Avg pace" value={formatPace(avgPace)} unit="/km" />
        </Row>
        <ProgressBar progress={plannedKm ? weekKm / plannedKm : 0} height={4} />
      </Card>

      <Section title="Last 14 days">
        <Card>
          <BarChart data={last14} />
        </Card>
      </Section>

      <Section title="This week">
        {thisWeek.length === 0 ? <Empty icon="walk-outline" title="No runs assigned" /> : null}
        {thisWeek.length ? (
          <ListGroup>
            {thisWeek.map((a) => (
              <PlannedRun key={a.id} a={a} t={t} />
            ))}
          </ListGroup>
        ) : null}
      </Section>

      {nextWeek.length ? (
        <Section title="Next week">
          <ListGroup>
            {nextWeek.map((a) => (
              <PlannedRun key={a.id} a={a} t={t} />
            ))}
          </ListGroup>
        </Section>
      ) : null}

      <Section title="Recent runs">
        <ListGroup>
          {data.logs.slice(0, 6).map((l) => (
            <Row key={l.id} gap={spacing.md} style={{ paddingVertical: 12 }}>
              <MapThumb seed={l.id} width={64} height={52} rounded={10} />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt v="h3">
                  {l.distanceKm} km <Txt v="small">· {RUN_TYPE_META[l.type].label}</Txt>
                </Txt>
                <Txt v="caption">
                  {relativeDay(l.date, t)} · {formatDuration(l.durationSec)}
                  {l.avgHr ? ` · ${l.avgHr} bpm` : ''}
                </Txt>
              </View>
              <Txt v="h3">
                {formatPace(paceFrom(l.distanceKm, l.durationSec))} <Txt v="caption">/km</Txt>
              </Txt>
            </Row>
          ))}
        </ListGroup>
      </Section>
    </Screen>
  );
}

function PlannedRun({ a, t }: { a: AssignedRun; t: string }) {
  const meta = RUN_TYPE_META[a.type];
  const missed = a.date < t && !a.completedRunId;
  return (
    <Pressable
      disabled={!!a.completedRunId}
      onPress={() => router.push(`/run-log?assigned=${a.id}`)}
      style={({ pressed }) => [{ paddingVertical: 13, gap: 4 }, pressed && { opacity: 0.6 }]}>
      <Row gap={spacing.md}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: meta.color }} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt v="h3">
            {meta.label} · {a.targetKm} km
          </Txt>
          <Txt v="caption">
            {relativeDay(a.date, t)}
            {a.targetPaceSec ? ` · ${formatPace(a.targetPaceSec)} /km target` : ''}
          </Txt>
        </View>
        {a.completedRunId ? (
          <Icon name="checkmark-circle" size={20} color={colors.green} />
        ) : missed ? (
          <Txt v="caption" color={colors.textMuted}>Missed</Txt>
        ) : (
          <Icon name="chevron-forward" size={18} color={colors.textMuted} />
        )}
      </Row>
    </Pressable>
  );
}
