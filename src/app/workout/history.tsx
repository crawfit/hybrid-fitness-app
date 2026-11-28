import { router } from 'expo-router';
import { View } from 'react-native';

import { Card, Empty, Icon, Loading, Row, Screen, Section, Txt } from '@/components/ui';
import { formatDay } from '@/lib/dates';
import { formatDuration } from '@/lib/format';
import { e1rm, workoutVolume } from '@/lib/scoring';
import { useQuery, useUserId } from '@/state';
import { colors, spacing } from '@/theme';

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
              <Card key={id} style={{ flexBasis: '47%', flexGrow: 1, gap: 2 }}>
                <Txt v="label">{data.exercises.find((e) => e.id === id)?.name}</Txt>
                <Txt v="h1">{Math.round(bests.get(id)!)} <Txt v="small">kg</Txt></Txt>
              </Card>
            ))}
          </Row>
        </Section>
      ) : null}
      <Section title={`${data.logs.length} sessions`}>
        {data.logs.length === 0 ? <Empty icon="barbell" title="No sessions yet" /> : null}
        {data.logs.map((l) => (
          <Card key={l.id} onPress={() => router.push(`/workout/complete?log=${l.id}`)}>
            <Row>
              <View style={{ flex: 1 }}>
                <Txt v="h3">{l.name}</Txt>
                <Txt v="small">
                  {formatDay(l.date)} · {formatDuration(l.durationSec)} · {Math.round(workoutVolume(l)).toLocaleString()} kg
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
