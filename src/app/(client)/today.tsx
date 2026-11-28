import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MacroRings, ProgressBar } from '@/components/charts';
import { Button, Card, Icon, IconButton, ListGroup, ListRow, Loading, Row, Screen, Section, Thumb, Txt, type IconName } from '@/components/ui';
import { parseISODate } from '@/lib/dates';
import { formatPace } from '@/lib/format';
import { RUN_TYPE_META } from '@/lib/runs';
import { mutate, useUserId } from '@/state';
import { useDashboard } from '@/state/hooks';
import { colors, font, fontFamily, spacing, outline } from '@/theme';

const LONG_DATE = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

export default function Today() {
  const uid = useUserId();
  const { data } = useDashboard(uid);
  if (!data) return <Loading />;

  const { challenge, day, habits, completed, streak, workout, run, targets, totals } = data;
  const done = completed.length;
  const allDone = done === habits.length && habits.length > 0;

  return (
    <Screen
      title="Today"
      subtitle={LONG_DATE.format(parseISODate(data.today))}
      right={
        <>
          <IconButton name="notifications-outline" badge={data.unread} onPress={() => router.push('/notifications')} />
          <IconButton name="settings-outline" onPress={() => router.push('/settings')} />
        </>
      }>
      {/* Day X of N */}
      {challenge ? (
        <Card style={{ gap: spacing.lg }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ gap: 2 }}>
              <Txt v="caption">{challenge.name} challenge</Txt>
              <Row gap={6} style={{ alignItems: 'baseline' }}>
                <Text style={styles.day}>Day {day}</Text>
                <Text style={styles.dayOf}>of {challenge.lengthDays}</Text>
              </Row>
            </View>
            <View style={styles.streak}>
              <Icon name="flame" size={16} color={colors.red} />
              <Text style={styles.streakNum}>{streak}</Text>
            </View>
          </Row>
          <ProgressBar progress={day / challenge.lengthDays} height={4} />
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt v="caption">
              {streak}-day streak · {challenge.lengthDays - day} days to go
            </Txt>
            <Pressable onPress={() => router.push('/share')} hitSlop={10}>
              <Row gap={4}>
                <Icon name="share-outline" size={15} color={colors.textDim} />
                <Txt v="caption">Share</Txt>
              </Row>
            </Pressable>
          </Row>
        </Card>
      ) : null}

      {/* Non-negotiables */}
      <Section title="Non-negotiables" action={`${done} of ${habits.length}`}>
        <ListGroup>
          {habits.map((h) => {
            const on = completed.includes(h.id);
            return (
              <Pressable
                key={h.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => mutate((r) => r.toggleHabit(uid, data.today, h.id))}
                style={({ pressed }) => [styles.habit, pressed && { opacity: 0.6 }]}>
                <View style={[styles.check, on && styles.checkOn]}>{on ? <Icon name="checkmark" size={16} color={colors.text} /> : null}</View>
                <Txt v="body" style={{ flex: 1 }} color={on ? colors.textDim : colors.text}>
                  {h.label}
                </Txt>
                <Icon name={`${h.icon}-outline` as IconName} size={18} color={colors.textMuted} />
              </Pressable>
            );
          })}
        </ListGroup>
        {allDone ? (
          <Card>
            <Row gap={spacing.md}>
              <Icon name="checkmark-circle" color={colors.red} size={22} />
              <Txt v="h3" style={{ flex: 1 }}>
                All five done. Day {day} locked in.
              </Txt>
              <Button small label="Share" variant="secondary" onPress={() => router.push('/share')} />
            </Row>
          </Card>
        ) : null}
      </Section>

      {/* Training */}
      <Section title="Training">
        {workout?.template ? (
          <Card onPress={() => router.push(workout.completedLogId ? `/workout/complete?log=${workout.completedLogId}` : `/workout/${workout.id}`)}>
            <Row gap={spacing.md}>
              <Thumb icon="barbell-outline" />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt v="h3">{workout.template.name}</Txt>
                <Txt v="small">
                  {workout.template.exercises.length} exercises · ~{workout.template.estMinutes} min
                </Txt>
              </View>
              {workout.completedLogId ? <Done /> : <Icon name="chevron-forward" size={18} color={colors.textMuted} />}
            </Row>
            {!workout.completedLogId ? <Button label="Start workout" onPress={() => router.push(`/workout/${workout.id}`)} /> : null}
          </Card>
        ) : null}
        {run ? (
          <Card onPress={() => router.push(`/run-log?assigned=${run.id}`)}>
            <Row gap={spacing.md}>
              <Thumb icon="walk-outline" />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt v="h3">{RUN_TYPE_META[run.type].label} run</Txt>
                <Txt v="small">
                  {run.targetKm} km · {formatPace(run.targetPaceSec)} /km target
                </Txt>
              </View>
              {run.completedRunId ? <Done /> : <Icon name="chevron-forward" size={18} color={colors.textMuted} />}
            </Row>
            {run.notes ? <Txt v="small">{run.notes}</Txt> : null}
          </Card>
        ) : null}
        {!workout && !run ? (
          <Card>
            <Row gap={spacing.md}>
              <Thumb icon="bed-outline" />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt v="h3">Rest day</Txt>
                <Txt v="small">Walk, mobility, sleep. Non-negotiables still count.</Txt>
              </View>
            </Row>
          </Card>
        ) : null}
      </Section>

      {targets ? (
        <Section title="Nutrition" action="Log food" onAction={() => router.push('/food')}>
          <Card onPress={() => router.push('/food')}>
            <MacroRings totals={totals} targets={targets} size={68} />
          </Card>
        </Section>
      ) : null}

      <ListGroup>
        <ListRow icon="clipboard-outline" label="Weekly check-in" onPress={() => router.push('/checkin')} />
        <ListRow icon="stats-chart-outline" label="Progress" onPress={() => router.push('/progress')} />
        <ListRow icon="timer-outline" label="Interval timer" onPress={() => router.push('/timer')} />
      </ListGroup>
    </Screen>
  );
}

function Done() {
  return (
    <Row gap={4}>
      <Icon name="checkmark-circle" size={18} color={colors.green} />
      <Txt v="caption" color={colors.textDim}>Done</Txt>
    </Row>
  );
}

const styles = StyleSheet.create({
  day: { color: colors.text, fontSize: 40, fontWeight: font.bold, letterSpacing: -1, fontFamily },
  dayOf: { color: colors.textDim, fontSize: 20, fontWeight: font.medium, fontFamily },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.fill, ...outline, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  streakNum: { color: colors.text, fontWeight: font.semibold, fontSize: 15, fontFamily },
  habit: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 14 },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: colors.fillHigh, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.red, borderColor: colors.red },
});
