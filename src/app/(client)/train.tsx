import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Card, Empty, Icon, IconButton, ListGroup, ListRow, Loading, Row, Screen, Section, Thumb, Txt } from '@/components/ui';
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
      const [assigned, templates, logs, upcoming, exercises] = await Promise.all([
        r.listAssignedWorkouts(uid, from, addDays(from, 6)),
        r.listTemplates(),
        r.listWorkoutLogs(uid),
        r.listAssignedWorkouts(uid, addDays(from, 7), addDays(from, 13)),
        r.listExercises(),
      ]);
      return { assigned, templates, logs, upcoming, exercises };
    },
    [uid, from],
  );
  if (!data) return <Loading />;
  const tpl = (id: string) => data.templates.find((x) => x.id === id);
  const exName = (id: string) => data.exercises.find((e) => e.id === id)?.name ?? id;
  const done = data.assigned.filter((a) => a.completedLogId).length;

  return (
    <Screen title="Train" subtitle={`This week · ${done} of ${data.assigned.length} done`} right={<IconButton name="timer-outline" onPress={() => router.push('/timer')} />}>
      <Section title="This week">
        {data.assigned.length === 0 ? <Empty icon="barbell-outline" title="No lifts assigned" body="Your coach hasn't scheduled any lifting this week." /> : null}
        {data.assigned.map((a) => {
          const w = tpl(a.templateId);
          const isToday = a.date === t;
          const missed = a.date < t && !a.completedLogId;
          const open = () => router.push(a.completedLogId ? `/workout/complete?log=${a.completedLogId}` : `/workout/${a.id}`);
          return (
            <Card key={a.id} onPress={open} accent={isToday && !a.completedLogId}>
              <Row gap={spacing.md}>
                <Thumb />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt v="h3">{w?.name}</Txt>
                  <Txt v="small">
                    {relativeDay(a.date, t)} · {w?.exercises.length} exercises · ~{w?.estMinutes} min
                  </Txt>
                </View>
                {a.completedLogId ? (
                  <Icon name="checkmark-circle" size={20} color={colors.green} />
                ) : missed ? (
                  <Txt v="caption" color={colors.textMuted}>Missed</Txt>
                ) : (
                  <Icon name="chevron-forward" size={18} color={colors.textMuted} />
                )}
              </Row>
              {isToday && !a.completedLogId ? (
                <>
                  <Txt v="small" numberOfLines={2}>
                    {w?.exercises.map((e) => exName(e.exerciseId)).join(', ')}
                  </Txt>
                  <Button label="Start workout" onPress={() => router.push(`/workout/${a.id}`)} />
                </>
              ) : null}
            </Card>
          );
        })}
      </Section>

      {data.upcoming.length ? (
        <Section title="Next week">
          <ListGroup>
            {data.upcoming.map((a) => (
              <ListRow key={a.id} label={tpl(a.templateId)?.name ?? ''} right={<Txt v="small">{dowShort(a.date)} {formatShort(a.date)}</Txt>} />
            ))}
          </ListGroup>
        </Section>
      ) : null}

      <Section title="Start a session">
        <ListGroup>
          {data.templates.map((x) => (
            <ListRow
              key={x.id}
              label={x.name}
              hint={`${x.exercises.length} exercises · ${x.focus}`}
              onPress={() => router.push(`/workout/new?template=${x.id}`)}
              right={<Icon name="play-circle-outline" size={22} color={colors.textDim} />}
            />
          ))}
        </ListGroup>
      </Section>

      <Section title="History" action="See all" onAction={() => router.push('/workout/history')}>
        <ListGroup>
          {data.logs.slice(0, 4).map((l) => (
            <ListRow
              key={l.id}
              label={l.name}
              hint={`${relativeDay(l.date, t)} · ${formatDuration(l.durationSec)} · ${Math.round(workoutVolume(l)).toLocaleString()} kg`}
              onPress={() => router.push(`/workout/complete?log=${l.id}`)}
            />
          ))}
        </ListGroup>
      </Section>
    </Screen>
  );
}
