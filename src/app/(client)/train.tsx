import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Card, Empty, Icon, Loading, Pill, Row, Screen, Section, Txt } from '@/components/ui';
import { addDays, dowShort, formatShort, relativeDay, startOfWeek, today } from '@/lib/dates';
import { formatDuration } from '@/lib/format';
import { workoutVolume } from '@/lib/scoring';
import { useQuery, useUserId } from '@/state';
import { colors, spacing } from '@/theme';

export default function Train() {
  const uid = useUserId();
  const t = today();
  const from = startOfWeek(t);
  const { data } = useQuery(
    async (r) => {
      const [assigned, templates, logs, upcoming] = await Promise.all([
        r.listAssignedWorkouts(uid, from, addDays(from, 6)),
        r.listTemplates(),
        r.listWorkoutLogs(uid),
        r.listAssignedWorkouts(uid, addDays(from, 7), addDays(from, 13)),
      ]);
      return { assigned, templates, logs, upcoming };
    },
    [uid, from],
  );
  if (!data) return <Loading />;
  const tpl = (id: string) => data.templates.find((x) => x.id === id);
  const done = data.assigned.filter((a) => a.completedLogId).length;

  return (
    <Screen title="TRAIN" subtitle={`This week · ${done}/${data.assigned.length} done`} right={<Button small variant="secondary" icon="timer-outline" label="Timer" onPress={() => router.push('/timer')} />}>
      <Section title="Assigned this week">
        {data.assigned.length === 0 ? <Empty icon="barbell" title="No lifts assigned" body="Your coach hasn't scheduled any lifting this week." /> : null}
        {data.assigned.map((a) => {
          const w = tpl(a.templateId);
          const isToday = a.date === t;
          const missed = a.date < t && !a.completedLogId;
          return (
            <Card key={a.id} accent={isToday && !a.completedLogId} onPress={() => router.push(a.completedLogId ? `/workout/complete?log=${a.completedLogId}` : `/workout/${a.id}`)}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt v="label" color={isToday ? colors.red : colors.textDim}>{relativeDay(a.date, t)}</Txt>
                {a.completedLogId ? <Pill label="Done" color={colors.green} filled /> : missed ? <Pill label="Missed" color={colors.textMuted} /> : isToday ? <Pill label="Today" filled /> : null}
              </Row>
              <Txt v="h2">{w?.name}</Txt>
              <Txt v="small">
                {w?.exercises.length} exercises · ~{w?.estMinutes} min · {w?.focus}
              </Txt>
              {isToday && !a.completedLogId ? <Button label="Start workout" icon="play" onPress={() => router.push(`/workout/${a.id}`)} /> : null}
            </Card>
          );
        })}
      </Section>

      {data.upcoming.length ? (
        <Section title="Next week">
          <Card style={{ gap: spacing.sm }}>
            {data.upcoming.map((a) => (
              <Row key={a.id} style={{ justifyContent: 'space-between' }}>
                <Txt v="h3">{tpl(a.templateId)?.name}</Txt>
                <Txt v="small">{dowShort(a.date)} {formatShort(a.date)}</Txt>
              </Row>
            ))}
          </Card>
        </Section>
      ) : null}

      <Section title="Free session">
        <Row gap={spacing.sm} style={{ flexWrap: 'wrap' }}>
          {data.templates.map((x) => (
            <Button key={x.id} small variant="secondary" label={x.name.split(' — ')[0]} onPress={() => router.push(`/workout/new?template=${x.id}`)} />
          ))}
        </Row>
      </Section>

      <Section title="History" action="See all" onAction={() => router.push('/workout/history')}>
        {data.logs.slice(0, 4).map((l) => (
          <Card key={l.id} onPress={() => router.push(`/workout/complete?log=${l.id}`)}>
            <Row>
              <Icon name="checkmark-circle" color={colors.green} />
              <View style={{ flex: 1 }}>
                <Txt v="h3">{l.name}</Txt>
                <Txt v="small">
                  {relativeDay(l.date, t)} · {formatDuration(l.durationSec)} · {Math.round(workoutVolume(l)).toLocaleString()} kg volume
                </Txt>
              </View>
              <Icon name="chevron-forward" color={colors.textMuted} size={18} />
            </Row>
          </Card>
        ))}
      </Section>
    </Screen>
  );
}
