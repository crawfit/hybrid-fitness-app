import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MacroRings, ProgressBar } from '@/components/charts';
import { Button, Card, Icon, IconButton, Loading, Pill, Row, Screen, Section, Txt, type IconName } from '@/components/ui';
import { formatDay } from '@/lib/dates';
import { formatPace } from '@/lib/format';
import { RUN_TYPE_META } from '@/lib/runs';
import { mutate, useUserId } from '@/state';
import { useDashboard } from '@/state/hooks';
import { colors, radius, spacing } from '@/theme';

export default function Today() {
  const uid = useUserId();
  const { data } = useDashboard(uid);
  if (!data) return <Loading />;

  const { challenge, day, habits, completed, streak, workout, run, targets, totals } = data;
  const done = completed.length;
  const allDone = done === habits.length && habits.length > 0;

  return (
    <Screen
      title={formatDay(data.today).toUpperCase()}
      subtitle={challenge?.name ?? 'Hybrid Fitness'}
      right={
        <Row gap={2}>
          <IconButton name="notifications-outline" badge={data.unread} onPress={() => router.push('/notifications')} />
          <IconButton name="settings-outline" onPress={() => router.push('/settings')} />
        </Row>
      }>
      {/* Day X of N counter */}
      {challenge ? (
        <Card accent style={{ gap: spacing.md }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View>
              <Txt v="label" color={colors.red}>{challenge.name} challenge</Txt>
              <Row gap={8} style={{ alignItems: 'baseline' }}>
                <Text style={styles.dayLabel}>DAY</Text>
                <Text style={styles.dayNum}>{day}</Text>
                <Text style={styles.dayOf}>/ {challenge.lengthDays}</Text>
              </Row>
            </View>
            <Pressable onPress={() => router.push('/share')} style={styles.shareBtn}>
              <Icon name="share-social" size={18} color={colors.text} />
            </Pressable>
          </Row>
          <ProgressBar progress={day / challenge.lengthDays} />
          <Row style={{ justifyContent: 'space-between' }}>
            <Row gap={6}>
              <Icon name="flame" color={colors.red} size={18} />
              <Txt v="h3">{streak} day streak</Txt>
            </Row>
            <Txt v="small">{challenge.lengthDays - day} days to go</Txt>
          </Row>
        </Card>
      ) : null}

      {/* Non-negotiables */}
      <Section title={`Daily non-negotiables · ${done}/${habits.length}`}>
        <Card style={{ gap: 0, paddingVertical: spacing.sm }}>
          {habits.map((h, i) => {
            const on = completed.includes(h.id);
            return (
              <Pressable
                key={h.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => mutate((r) => r.toggleHabit(uid, data.today, h.id))}
                style={[styles.habit, i < habits.length - 1 && styles.habitBorder]}>
                <View style={[styles.check, on && styles.checkOn]}>{on ? <Icon name="checkmark" size={18} color="#fff" /> : null}</View>
                <Icon name={h.icon as IconName} size={18} color={on ? colors.red : colors.textMuted} />
                <Txt v="h3" style={[{ flex: 1 }, on && { color: colors.textDim, textDecorationLine: 'line-through' }]}>{h.label}</Txt>
              </Pressable>
            );
          })}
        </Card>
        {allDone ? (
          <Card style={{ borderColor: colors.green }}>
            <Row>
              <Icon name="trophy" color={colors.green} />
              <Txt v="h3" style={{ flex: 1 }}>ALL-IN today. Day {day} locked.</Txt>
              <Button small label="Share" variant="secondary" onPress={() => router.push('/share')} />
            </Row>
          </Card>
        ) : null}
      </Section>

      {/* Training */}
      <Section title="Today's training">
        {workout?.template ? (
          <Card onPress={() => router.push(workout.completedLogId ? `/workout/complete?log=${workout.completedLogId}` : `/workout/${workout.id}`)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Pill label="Lift" />
              {workout.completedLogId ? <Pill label="Done" color={colors.green} filled /> : <Txt v="small">~{workout.template.estMinutes} min</Txt>}
            </Row>
            <Txt v="h2">{workout.template.name}</Txt>
            <Txt v="small">{workout.template.exercises.length} exercises · {workout.template.focus}</Txt>
            {!workout.completedLogId ? <Button label="Start workout" icon="play" onPress={() => router.push(`/workout/${workout.id}`)} /> : null}
          </Card>
        ) : null}
        {run ? (
          <Card onPress={() => router.push(`/run-log?assigned=${run.id}`)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Pill label={RUN_TYPE_META[run.type].label} color={RUN_TYPE_META[run.type].color} />
              {run.completedRunId ? <Pill label="Done" color={colors.green} filled /> : null}
            </Row>
            <Txt v="h2">{run.targetKm} km @ {formatPace(run.targetPaceSec)}/km</Txt>
            {run.notes ? <Txt v="small">{run.notes}</Txt> : null}
            {!run.completedRunId ? <Button label="Log run" variant="secondary" icon="add" onPress={() => router.push(`/run-log?assigned=${run.id}`)} /> : null}
          </Card>
        ) : null}
        {!workout && !run ? (
          <Card>
            <Row>
              <Icon name="bed" color={colors.textDim} />
              <View style={{ flex: 1 }}>
                <Txt v="h3">Rest day</Txt>
                <Txt v="small">Walk, mobility, sleep. Non-negotiables still count.</Txt>
              </View>
            </Row>
          </Card>
        ) : null}
      </Section>

      {/* Macros */}
      {targets ? (
        <Section title="Macros" action="Log food" onAction={() => router.push('/food')}>
          <Card onPress={() => router.push('/food')}>
            <MacroRings totals={totals} targets={targets} size={70} />
          </Card>
        </Section>
      ) : null}

      <Section title="Check-in & progress">
        <Row gap={spacing.sm}>
          <QuickTile icon="clipboard" label="Weekly check-in" onPress={() => router.push('/checkin')} />
          <QuickTile icon="trending-down" label="Progress" onPress={() => router.push('/progress')} />
          <QuickTile icon="timer" label="Timer" onPress={() => router.push('/timer')} />
        </Row>
      </Section>
    </Screen>
  );
}

function QuickTile({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.7 }]}>
      <Icon name={icon} color={colors.red} size={22} />
      <Txt v="label" style={{ textAlign: 'center', color: colors.text }}>{label}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dayLabel: { color: colors.text, fontSize: 22, fontWeight: '900' },
  dayNum: { color: colors.red, fontSize: 64, fontWeight: '900', letterSpacing: -2, lineHeight: 68 },
  dayOf: { color: colors.textDim, fontSize: 22, fontWeight: '900' },
  shareBtn: { backgroundColor: colors.surfaceHigh, borderRadius: radius.pill, padding: 10 },
  habit: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 14 },
  habitBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  check: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.red, borderColor: colors.red },
  tile: { flex: 1, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, alignItems: 'center', gap: spacing.sm, minHeight: 88, justifyContent: 'center' },
});
