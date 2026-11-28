import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Button, Card, Icon, ListGroup, Loading, Row, Screen, Section, Stat, Thumb, Txt } from '@/components/ui';
import { formatDay } from '@/lib/dates';
import { formatDuration } from '@/lib/format';
import { POINTS, detectPRs, e1rm, workoutVolume } from '@/lib/scoring';
import { useQuery, useUserId } from '@/state';
import { colors, spacing } from '@/theme';

/** Workout summary. `fresh=1` when arriving straight from the logger (celebration copy). */
export default function WorkoutComplete() {
  const { log: logId, fresh } = useLocalSearchParams<{ log: string; fresh?: string }>();
  const uid = useUserId();
  const { data } = useQuery(
    async (r) => {
      const [log, history, exercises] = await Promise.all([r.getWorkoutLog(logId), r.listWorkoutLogs(uid), r.listExercises()]);
      return { log, history, exercises };
    },
    [logId, uid],
  );
  if (!data) return <Loading />;
  const { log, history, exercises } = data;
  if (!log)
    return (
      <Screen title="Not found">
        <Button label="Back to Train" onPress={() => router.replace('/train')} />
      </Screen>
    );

  const name = (id: string) => exercises.find((e) => e.id === id)?.name ?? id;
  const prs = detectPRs(log, history, name).filter((p) => p.previous != null || history.length <= 1);
  const sets = log.exercises.reduce((s, e) => s + e.sets.length, 0);
  const isFresh = fresh === '1';

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ gap: spacing.sm, marginTop: spacing.xl }}>
        <Txt v="caption">{isFresh ? 'Workout complete' : formatDay(log.date)}</Txt>
        <Txt v="title">{log.name}</Txt>
        {isFresh ? <Txt v="small">+{POINTS.workout} points · “Train” non-negotiable ticked</Txt> : null}
      </View>

      <Card>
        <Row>
          <Stat label="Duration" value={formatDuration(log.durationSec)} />
          <Stat label="Volume" value={Math.round(workoutVolume(log)).toLocaleString()} unit="kg" />
          <Stat label="Sets" value={sets} />
        </Row>
      </Card>

      <Section title={prs.length ? `Personal records (${prs.length})` : 'Personal records'}>
        {prs.length === 0 ? (
          <Card>
            <Txt v="small">No PRs this time — consistency is the PR. Keep stacking sessions.</Txt>
          </Card>
        ) : (
          <ListGroup>
            {prs.map((p) => (
              <Row key={p.exerciseId} gap={spacing.md} style={{ paddingVertical: 13 }}>
                <Icon name="trophy" size={20} color={colors.red} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt v="h3">{name(p.exerciseId)}</Txt>
                  <Txt v="caption">
                    {p.kind === 'weight' ? 'Heaviest weight' : 'Best estimated 1RM'}
                    {p.previous ? ` · previous ${p.previous} kg` : ''}
                  </Txt>
                </View>
                <Txt v="h3">{p.value} kg</Txt>
              </Row>
            ))}
          </ListGroup>
        )}
      </Section>

      <Section title="Exercises">
        <ListGroup>
          {log.exercises.map((e) => {
            const best = Math.max(...e.sets.map((s) => e1rm(s.weightKg, s.reps)));
            return (
              <Row key={e.exerciseId} gap={spacing.md} style={{ paddingVertical: 13, alignItems: 'flex-start' }}>
                <Thumb size={36} />
                <View style={{ flex: 1, gap: 3 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Txt v="h3">{name(e.exerciseId)}</Txt>
                    <Txt v="caption">e1RM {Math.round(best)} kg</Txt>
                  </Row>
                  {e.sets.map((s, i) => (
                    <Txt key={i} v="small">
                      {s.type === 'drop' ? 'Drop' : s.type === 'warmup' ? 'Warm-up' : `Set ${e.sets.slice(0, i + 1).filter((x) => x.type === 'normal').length}`}
                      {'  '}
                      <Txt v="small" color={colors.text}>
                        {s.weightKg} kg × {s.reps}
                      </Txt>
                      {s.rpe ? `  @ ${s.rpe}` : ''}
                    </Txt>
                  ))}
                </View>
              </Row>
            );
          })}
        </ListGroup>
      </Section>

      <Row gap={spacing.sm}>
        <Button style={{ flex: 1 }} variant="secondary" icon="share-outline" label="Share" onPress={() => router.push(`/share?workout=${log.id}`)} />
        <Button style={{ flex: 1 }} label="Done" onPress={() => (router.canGoBack() && !isFresh ? router.back() : router.replace('/train'))} />
      </Row>
    </Screen>
  );
}
