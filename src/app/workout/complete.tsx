import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';

import { Button, Card, Icon, Loading, Row, Screen, Section, Stat, Txt } from '@/components/ui';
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
  if (!log) return <Screen title="Not found"><Button label="Back" onPress={() => router.replace('/train')} /></Screen>;

  const name = (id: string) => exercises.find((e) => e.id === id)?.name ?? id;
  const prs = detectPRs(log, history, name).filter((p) => p.previous != null || history.length <= 1);
  const sets = log.exercises.reduce((s, e) => s + e.sets.length, 0);
  const isFresh = fresh === '1';

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ alignItems: 'center', gap: spacing.sm, marginTop: spacing.xl }}>
        <Icon name={prs.length ? 'trophy' : 'checkmark-circle'} size={56} color={prs.length ? colors.amber : colors.red} />
        <Txt v="label" color={colors.red}>{isFresh ? 'Workout complete' : formatDay(log.date)}</Txt>
        <Txt v="display" style={{ textAlign: 'center', fontSize: 34 }}>{log.name.toUpperCase()}</Txt>
        {isFresh ? <Txt v="h3" color={colors.green}>+{POINTS.workout} pts · non-negotiable ticked</Txt> : null}
      </View>

      <Card>
        <Row>
          <Stat label="Time" value={formatDuration(log.durationSec)} />
          <Stat label="Volume" value={Math.round(workoutVolume(log)).toLocaleString()} unit="kg" />
          <Stat label="Sets" value={sets} />
        </Row>
      </Card>

      <Section title={prs.length ? `Personal records · ${prs.length}` : 'Personal records'}>
        {prs.length === 0 ? (
          <Card>
            <Txt v="small">No PRs this time — consistency is the PR. Keep stacking sessions.</Txt>
          </Card>
        ) : (
          prs.map((p) => (
            <Card key={p.exerciseId} accent>
              <Row>
                <Icon name="medal" color={colors.amber} />
                <View style={{ flex: 1 }}>
                  <Txt v="h3">{name(p.exerciseId)}</Txt>
                  <Txt v="small">{p.detail.split(': ')[1]}</Txt>
                </View>
                <Text style={{ color: colors.amber, fontWeight: '900', fontSize: 18 }}>{p.value} kg</Text>
              </Row>
            </Card>
          ))
        )}
      </Section>

      <Section title="Exercises">
        <Card style={{ gap: spacing.md }}>
          {log.exercises.map((e) => {
            const best = Math.max(...e.sets.map((s) => e1rm(s.weightKg, s.reps)));
            return (
              <View key={e.exerciseId} style={{ gap: 2 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt v="h3">{name(e.exerciseId)}</Txt>
                  <Txt v="small">e1RM {Math.round(best)} kg</Txt>
                </Row>
                <Txt v="small">
                  {e.sets.map((s) => `${s.type === 'drop' ? 'D ' : s.type === 'warmup' ? 'W ' : ''}${s.weightKg}×${s.reps}${s.rpe ? ` @${s.rpe}` : ''}`).join('  ·  ')}
                </Txt>
              </View>
            );
          })}
        </Card>
      </Section>

      <Row gap={spacing.sm}>
        <Button style={{ flex: 1 }} variant="secondary" icon="share-social" label="Share" onPress={() => router.push(`/share?workout=${log.id}`)} />
        <Button style={{ flex: 1 }} label="Done" onPress={() => (router.canGoBack() && !isFresh ? router.back() : router.replace('/train'))} />
      </Row>
    </Screen>
  );
}
