import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { LineChart, MacroRings, ProgressBar } from '@/components/charts';
import { LiftCover, MapThumb } from '@/components/covers';
import { Avatar, Badge, Button, Card, Icon, IconButton, ListGroup, ListRow, Loading, Row, Screen, Section, Stat, Txt, type IconName } from '@/components/ui';
import { addDays, dowShort, parseISODate, startOfWeek } from '@/lib/dates';
import { formatPace, round1 } from '@/lib/format';
import { RUN_TYPE_META } from '@/lib/runs';
import { mutate, useQuery, useSession, useUserId } from '@/state';
import { useDashboard } from '@/state/hooks';
import { colors, F, palette, spacing } from '@/theme';

const LONG_DATE = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const LOGO = require('../../../assets/images/icon.png');

/** Rough per-run intensity used for the weekly "Effort" (relative-effort style) score. */
const RUN_EFFORT: Record<string, number> = { easy: 0.6, long: 0.7, threshold: 0.9, intervals: 1, race: 1 };

export default function Today() {
  const uid = useUserId();
  const { user } = useSession();
  const { data } = useDashboard(uid);
  const { data: week } = useQuery(
    async (r) => {
      const [logs, runs, exercises, board] = await Promise.all([r.listWorkoutLogs(uid), r.listRunLogs(uid), r.listExercises(), r.getLeaderboard(uid, 'week')]);
      return { logs, runs, exercises, board };
    },
    [uid],
  );
  if (!data || !week) return <Loading />;

  const { challenge, day, habits, completed, streak, workout, run, targets, totals } = data;
  const done = completed.length;
  const allDone = done === habits.length && habits.length > 0;

  // ---- this week (Mon–today) vs last week, all derived from real logs
  const t = data.today;
  const wk = startOfWeek(t);
  const lastWk = addDays(wk, -7);
  const inRange = (d: string, a: string, b: string) => d >= a && d <= b;
  const lifts = week.logs.filter((l) => inRange(l.date, wk, t));
  const runs = week.runs.filter((l) => inRange(l.date, wk, t));
  const km = round1(runs.reduce((s, r) => s + r.distanceKm, 0));
  const lastKm = round1(week.runs.filter((l) => inRange(l.date, lastWk, addDays(wk, -1))).reduce((s, r) => s + r.distanceKm, 0));
  const kmDelta = lastKm ? Math.round(((km - lastKm) / lastKm) * 100) : 0;
  const minutesOn = (d: string) =>
    Math.round((week.logs.filter((l) => l.date === d).reduce((s, l) => s + l.durationSec, 0) + week.runs.filter((l) => l.date === d).reduce((s, l) => s + l.durationSec, 0)) / 60);
  const days = Array.from({ length: 7 }, (_, i) => addDays(wk, i));
  const chart = days.filter((d) => d <= t).map((d) => ({ label: dowShort(d)[0], value: minutesOn(d) }));
  const prevChart = days.map((d) => ({ value: minutesOn(addDays(d, -7)) })).slice(0, Math.max(2, chart.length));
  const weekMinutes = chart.reduce((s, c) => s + c.value, 0);
  const avgRpe = (l: (typeof lifts)[number]) => {
    const r = l.exercises.flatMap((e) => e.sets.map((s) => s.rpe ?? 0)).filter(Boolean);
    return r.length ? r.reduce((a, b) => a + b, 0) / r.length / 10 : 0.75;
  };
  const effort = Math.round(lifts.reduce((s, l) => s + (l.durationSec / 60) * avgRpe(l), 0) + runs.reduce((s, r) => s + (r.durationSec / 60) * (RUN_EFFORT[r.type] ?? 0.7), 0));
  const me = week.board.find((b) => b.isMe);

  const workoutMuscles = workout?.template ? workout.template.exercises.map((e) => week.exercises.find((x) => x.id === e.exerciseId)?.muscle ?? '') : [];
  const workoutSets = workout?.template ? workout.template.exercises.reduce((s, e) => s + (e.setPlan?.length ?? e.sets), 0) : 0;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <Screen
      title="Today"
      subtitle={LONG_DATE.format(parseISODate(t))}
      right={
        <>
          <IconButton circle name="notifications-outline" label="Notifications" badge={data.unread} onPress={() => router.push('/notifications')} />
          <IconButton circle name="settings-outline" label="Settings" onPress={() => router.push('/settings')} />
        </>
      }>
      {/* greeting + earned badges */}
      <Row gap={spacing.md}>
        <Image source={LOGO} style={styles.logo} accessibilityLabel="Hybrid Fitness" />
        <View style={{ flex: 1, gap: 6 }}>
          <Txt v="h2">
            {greeting}, {user?.name.split(' ')[0]}
          </Txt>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {streak > 0 ? <Badge label={`${streak}-day streak`} color={colors.red} icon="flame" /> : null}
            {me && me.rank <= 3 ? <Badge label={`#${me.rank} this week`} color={colors.gold} icon="trophy" /> : null}
          </Row>
        </View>
      </Row>

      {/* Day X of N */}
      {challenge ? (
        <Card>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ gap: 2 }}>
              <Txt v="statLabel">{challenge.name} challenge</Txt>
              <Row gap={6} style={{ alignItems: 'baseline' }}>
                <Text style={styles.day}>Day {day}</Text>
                <Text style={styles.dayOf}>of {challenge.lengthDays}</Text>
              </Row>
            </View>
            <View style={styles.flame}>
              <Icon name="flame" size={30} color={colors.red} />
              <Text style={styles.flameNum}>{streak}</Text>
            </View>
          </Row>
          <ProgressBar progress={day / challenge.lengthDays} height={6} />
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt v="small">{challenge.lengthDays - day} days to go</Txt>
            <Pressable onPress={() => router.push('/share')} style={styles.inlineLink}>
              <Icon name="share-outline" size={15} color={colors.textDim} />
              <Txt v="small">Share</Txt>
            </Pressable>
          </Row>
        </Card>
      ) : null}

      {/* This week (Strava "You" card) */}
      <Card>
        <Txt v="title">This week</Txt>
        <Row>
          <Stat label="Lifts" value={lifts.length} />
          <Stat label="Distance" value={km} unit="km" />
          <Stat label="Time" value={`${Math.floor(weekMinutes / 60)}h ${weekMinutes % 60}m`} />
        </Row>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          <Badge label={`Effort ${effort}`} color={colors.effort} icon="pulse" />
          {lastKm ? (
            <Badge label={`${kmDelta >= 0 ? '▲' : '▼'} ${Math.abs(kmDelta)}% km vs last week`} color={colors.performance} icon={kmDelta >= 0 ? 'trending-up' : 'trending-down'} />
          ) : null}
        </Row>
        <Txt v="caption">Training minutes per day</Txt>
        <LineChart data={chart} compare={prevChart} height={120} legend={['This week', 'Last week']} />
      </Card>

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
                onPress={() => mutate((r) => r.toggleHabit(uid, t, h.id))}
                style={({ pressed }) => [styles.habit, pressed && { opacity: 0.6 }]}>
                <View style={[styles.check, on && styles.checkOn]}>{on ? <Icon name="checkmark" size={16} color="#FFFFFF" /> : null}</View>
                <Txt v="body" style={{ flex: 1, ...F.medium }} color={on ? colors.textDim : colors.text}>
                  {h.label}
                </Txt>
                <Icon name={`${h.icon}-outline` as IconName} size={18} color={on ? colors.green : colors.textMuted} />
              </Pressable>
            );
          })}
        </ListGroup>
        {allDone ? (
          <Card>
            <Row gap={spacing.md}>
              <Icon name="checkmark-circle" color={colors.green} size={22} />
              <Txt v="h3" style={{ flex: 1 }}>
                All five done. Day {day} locked in.
              </Txt>
              <Button small label="Share" variant="secondary" onPress={() => router.push('/share')} />
            </Row>
          </Card>
        ) : null}
      </Section>

      {/* Training — feed-style cards */}
      <Section title="Training">
        {workout?.template ? (
          <Card onPress={() => router.push(workout.completedLogId ? `/workout/complete?log=${workout.completedLogId}` : `/workout/${workout.id}`)}>
            <FeedHeader icon="barbell-outline" meta={workout.completedLogId ? 'Completed today' : 'Assigned by AJ · Today'} />
            <Txt v="title">{workout.template.name}</Txt>
            <Row>
              <Stat label="Exercises" value={workout.template.exercises.length} />
              <Stat label="Sets" value={workoutSets} />
              <Stat label="Est. time" value={`${workout.template.estMinutes}m`} />
            </Row>
            <LiftCover muscles={workoutMuscles} />
            {workout.completedLogId ? (
              <Badge label="Completed" color={colors.green} icon="checkmark-circle" />
            ) : (
              <Button label="Start workout" onPress={() => router.push(`/workout/${workout.id}`)} />
            )}
          </Card>
        ) : null}
        {run ? (
          <Card onPress={() => router.push(`/run-log?assigned=${run.id}`)}>
            <FeedHeader icon="walk-outline" meta={run.completedRunId ? 'Completed today' : 'Assigned by AJ · Today'} />
            <Txt v="title">{RUN_TYPE_META[run.type].label} run</Txt>
            <Row>
              <Stat label="Distance" value={run.targetKm} unit="km" />
              <Stat label="Target pace" value={formatPace(run.targetPaceSec)} unit="/km" />
              <Stat label="Type" value={RUN_TYPE_META[run.type].label} />
            </Row>
            <MapThumb seed={run.id} height={150} />
            {run.notes ? <Txt v="small">{run.notes}</Txt> : null}
            {run.completedRunId ? <Badge label="Completed" color={colors.green} icon="checkmark-circle" /> : null}
          </Card>
        ) : null}
        {!workout && !run ? (
          <Card>
            <Row gap={spacing.md}>
              <Icon name="bed-outline" size={24} />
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
        <ListRow icon="clipboard-outline" label="Weekly check-in" hint="Weight, photos and questions" onPress={() => router.push('/checkin')} />
        <ListRow icon="stats-chart-outline" label="Progress" hint="Body weight and habit calendar" onPress={() => router.push('/progress')} />
        <ListRow icon="timer-outline" label="Interval timer" onPress={() => router.push('/timer')} />
      </ListGroup>
    </Screen>
  );
}

/** Feed card header: coach avatar + name + activity meta. */
function FeedHeader({ icon, meta }: { icon: IconName; meta: string }) {
  return (
    <Row gap={spacing.md}>
      <Avatar id="coach-aj" name="AJ Craw" size={40} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt v="h3">AJ Craw</Txt>
        <Row gap={5}>
          <Icon name={icon} size={14} color={colors.textDim} />
          <Txt v="small">{meta}</Txt>
        </Row>
      </View>
    </Row>
  );
}

const styles = StyleSheet.create({
  logo: { width: 40, height: 40, borderRadius: 10 },
  day: { color: colors.text, fontSize: 44, ...F.extrabold, letterSpacing: -1.2, fontVariant: ['tabular-nums'] },
  dayOf: { color: colors.textDim, fontSize: 20, ...F.semibold },
  flame: { alignItems: 'center', justifyContent: 'center', width: 56, height: 56, borderRadius: 28, backgroundColor: palette.accentSoft },
  flameNum: { position: 'absolute', bottom: 4, color: '#FFFFFF', fontSize: 12, ...F.extrabold },
  inlineLink: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingLeft: 12 },
  habit: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52 },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: colors.fillHigh, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.red, borderColor: colors.red },
});
