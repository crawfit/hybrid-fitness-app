import { router } from 'expo-router';

import { Card, Empty, ListGroup, ListRow, Loading, Row, Screen, Section, Stat } from '@/components/ui';
import { formatDay } from '@/lib/dates';
import { formatDuration } from '@/lib/format';
import { e1rm, workoutVolume } from '@/lib/scoring';
import { useQuery, useUserId } from '@/state';
import { spacing } from '@/theme';

export default function History() {
  const uid = useUserId();
  const { data } = useQuery(async (r) => ({ logs: await r.listWorkoutLogs(uid), exercises: await r.listExercises() }), [uid]);
  if (!data) return <Loading />;

  // Best e1RM per main lift across all history.
  const bests = new Map<string, number>();
  data.logs.forEach((l) => l.exercises.forEach((e) => e.sets.forEach((s) => bests.set(e.exerciseId, Math.max(bests.get(e.exerciseId) ?? 0, e1rm(s.weightKg, s.reps))))));
  const mainLifts = ['ex-squat', 'ex-bench', 'ex-deadlift', 'ex-ohp'].filter((id) => bests.has(id));

  return (
    <Screen stackTitle="History">
      {mainLifts.length ? (
        <Section title="Best estimated 1RM">
          <Row gap={spacing.sm} style={{ flexWrap: 'wrap' }}>
            {mainLifts.map((id) => (
              <Card key={id} style={{ flexBasis: '47%', flexGrow: 1 }}>
                <Stat label={data.exercises.find((e) => e.id === id)?.name ?? id} value={Math.round(bests.get(id)!)} unit="kg" />
              </Card>
            ))}
          </Row>
        </Section>
      ) : null}
      <Section title={`${data.logs.length} sessions`}>
        {data.logs.length === 0 ? <Empty icon="barbell-outline" title="No sessions yet" /> : null}
        <ListGroup>
          {data.logs.map((l) => (
            <ListRow
              key={l.id}
              label={l.name}
              hint={`${formatDay(l.date)} · ${formatDuration(l.durationSec)} · ${Math.round(workoutVolume(l)).toLocaleString()} kg`}
              onPress={() => router.push(`/workout/complete?log=${l.id}`)}
            />
          ))}
        </ListGroup>
      </Section>
    </Screen>
  );
}
