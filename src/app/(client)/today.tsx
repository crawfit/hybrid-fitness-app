import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ProgressBar, Ring } from '@/components/charts';
import { PhotoCover, gymPhotoFor } from '@/components/covers';
import { Button, Card, Icon, IconButton, ListGroup, ListRow, Loading, Row, Screen, Txt, type IconName } from '@/components/ui';
import { addDays, parseISODate, relativeDay } from '@/lib/dates';
import { formatPace } from '@/lib/format';
import { routineSummary } from '@/lib/routines';
import { RUN_TYPE_META } from '@/lib/runs';
import { mutate, useQuery, useSession, useUserId } from '@/state';
import { useDashboard } from '@/state/hooks';
import { colors, F, palette, spacing } from '@/theme';

const KICKER_DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const STEP_GOAL = 10000;

/**
 * Today (Everfit-style home): kicker + big greeting, ONE hero card for today's workout
 * (photo, name, duration/exercises, big red Start), then compact cards for tasks,
 * macros and steps/weight. Lots of space, one focal action.
 */
export default function Today() {
  const uid = useUserId();
  const { user } = useSession();
  const { data } = useDashboard(uid);
  const { data: extra } = useQuery(
    async (r) => {
      const t = data?.today ?? '';
      const [upcoming, templates, metrics] = await Promise.all([
        r.listAssignedWorkouts(uid, t, addDays(t, 7)),
        r.listTemplates(),
        r.listDailyMetrics(uid, addDays(t, -30), t),
      ]);
      return { upcoming, templates, metrics };
    },
    [uid, data?.today],
  );
  if (!data || !extra) return <Loading />;

  const { challenge, day, habits, completed, streak, workout, run, targets, totals } = data;
  const t = data.today;
  const first = user?.name.split(' ')[0] ?? '';

  // hero: today's workout, else the next assigned one this week
  const next = workout ?? extra.upcoming.find((a) => a.date > t && !a.completedLogId);
  const tpl = next ? (workout?.template ?? extra.templates.find((x) => x.id === next.templateId)) : undefined;
  const isToday = !!next && next.date === t;
  const doneToday = isToday && !!next?.completedLogId;
  const sets = tpl ? routineSummary(tpl).sets : 0;

  const todayMetrics = extra.metrics.find((m) => m.date === t);
  const steps = todayMetrics?.steps ?? 0;
  const lastWeight = [...extra.metrics].reverse().find((m) => m.weightKg)?.weightKg;
  const prevWeight = [...extra.metrics].reverse().filter((m) => m.weightKg)[7]?.weightKg;
  const weightDelta = lastWeight && prevWeight ? Math.round((lastWeight - prevWeight) * 10) / 10 : null;

  return (
    <Screen
      title={`Hello ${first}!`}
      large
      kicker={`Today, ${KICKER_DATE.format(parseISODate(t))}${challenge ? ` · Day ${day} of ${challenge.lengthDays}` : ''}`}
      right={<IconButton circle name="notifications-outline" label="Notifications" badge={data.unread} onPress={() => router.push('/notifications')} />}
      contentStyle={{ gap: spacing.xl }}>
      {/* Hero: the one focal action */}
      {next && tpl ? (
        <Pressable
          onPress={() => router.push(doneToday ? `/workout/complete?log=${next.completedLogId}` : `/workout/overview?assigned=${next.id}`)}
          accessibilityRole="button"
          accessibilityLabel={`${tpl.name} overview`}>
          <PhotoCover source={gymPhotoFor(tpl.name)} height={380} rounded={16}>
            <View style={styles.heroBottom}>
              <Text style={styles.heroCoach}>{isToday ? "Today's workout" : `Up next · ${relativeDay(next.date, t)}`} · From Coach AJ</Text>
              <Text style={styles.heroTitle} numberOfLines={2}>
                {tpl.name}
              </Text>
              <Row gap={spacing.md}>
                <HeroMeta icon="time-outline" label={`${tpl.estMinutes} min`} />
                <HeroMeta icon="barbell-outline" label={`${tpl.exercises.length} exercises`} />
                <HeroMeta icon="layers-outline" label={`${sets} sets`} />
              </Row>
              {doneToday ? (
                <Button label="Completed · View summary" icon="checkmark-circle" variant="secondary" onPress={() => router.push(`/workout/complete?log=${next.completedLogId}`)} />
              ) : (
                <Button label={isToday ? 'Start' : 'Start early'} icon="play" onPress={() => router.push(`/workout/${next.id}`)} style={styles.heroBtn} />
              )}
            </View>
          </PhotoCover>
        </Pressable>
      ) : (
        <Card>
          <Row gap={spacing.md}>
            <Icon name="bed-outline" size={22} color={colors.textDim} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt v="h3">Rest day</Txt>
              <Txt v="small">Walk, mobility, sleep. Your tasks still count.</Txt>
            </View>
          </Row>
        </Card>
      )}

      {/* Tasks */}
      <View style={{ gap: spacing.md }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="title">Today's tasks</Txt>
          <Text style={styles.count}>
            {completed.length}/{habits.length}
          </Text>
        </Row>
        <Card style={{ paddingVertical: 6, gap: 0 }}>
          {habits.map((h, i) => {
            const on = completed.includes(h.id);
            return (
              <Pressable
                key={h.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={h.label}
                onPress={() => mutate((r) => r.toggleHabit(uid, t, h.id))}
                style={({ pressed }) => [styles.task, i > 0 && styles.taskDivider, pressed && { opacity: 0.6 }]}>
                <View style={[styles.circle, on && styles.circleOn]}>{on ? <Icon name="checkmark" size={16} color={colors.bg} /> : null}</View>
                <Text style={[styles.taskText, on && styles.taskDone]}>{h.label}</Text>
                <Icon name={`${h.icon}-outline` as IconName} size={18} color={on ? colors.green : colors.textMuted} />
              </Pressable>
            );
          })}
        </Card>
      </View>

      {/* Macros + steps / weight */}
      <View style={styles.pair}>
        {targets ? (
          <Card onPress={() => router.push('/food')} style={styles.half}>
            <Txt v="kicker">Macros</Txt>
            <View>
              <Text style={styles.big}>{Math.max(0, Math.round(targets.kcal - totals.kcal))}</Text>
              <Txt v="small">kcal left</Txt>
            </View>
            <Row style={{ justifyContent: 'space-between' }}>
              <MiniRing letter="P" value={totals.proteinG} target={targets.proteinG} color={colors.protein} />
              <MiniRing letter="C" value={totals.carbsG} target={targets.carbsG} color={colors.carbs} />
              <MiniRing letter="F" value={totals.fatG} target={targets.fatG} color={colors.fat} />
            </Row>
          </Card>
        ) : null}
        <Card onPress={() => router.push('/progress')} style={styles.half}>
          <Txt v="kicker">Steps</Txt>
          <View>
            <Text style={styles.big}>{steps.toLocaleString('en-US')}</Text>
            <Txt v="small">of {STEP_GOAL.toLocaleString('en-US')}</Txt>
          </View>
          <ProgressBar progress={steps / STEP_GOAL} height={6} color={colors.kcal} />
          <View style={styles.weightRow}>
            <Icon name="scale-outline" size={15} color={colors.textDim} />
            <Text style={styles.weight}>{lastWeight ? `${lastWeight} kg` : '—'}</Text>
            {weightDelta != null ? (
              <Text style={[styles.delta, { color: weightDelta <= 0 ? colors.green : colors.textDim }]}>
                {weightDelta > 0 ? '+' : ''}
                {weightDelta}
              </Text>
            ) : null}
          </View>
        </Card>
      </View>

      {run ? (
        <Card onPress={() => router.push(`/run-log?assigned=${run.id}`)}>
          <Row gap={spacing.md}>
            <Icon name="walk-outline" size={22} color={colors.textDim} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt v="h3">{RUN_TYPE_META[run.type].label} run</Txt>
              <Txt v="small">
                {run.targetKm} km @ {formatPace(run.targetPaceSec)}/km
              </Txt>
            </View>
            {run.completedRunId ? <Icon name="checkmark-circle" size={22} color={colors.green} /> : <Icon name="chevron-forward" size={18} color={colors.textMuted} />}
          </Row>
        </Card>
      ) : null}

      <ListGroup>
        <ListRow icon="clipboard-outline" label="Weekly check-in" onPress={() => router.push('/checkin')} />
        <ListRow icon="stats-chart-outline" label="Progress" onPress={() => router.push('/progress')} />
        <ListRow icon="share-outline" label="Share your day" onPress={() => router.push('/share')} />
      </ListGroup>
    </Screen>
  );
}

function HeroMeta({ icon, label }: { icon: IconName; label: string }) {
  return (
    <Row gap={5}>
      <Icon name={icon} size={15} color={colors.onPhoto} />
      <Text style={styles.heroMeta}>{label}</Text>
    </Row>
  );
}

function MiniRing({ letter, value, target, color }: { letter: string; value: number; target: number; color: string }) {
  return (
    <View style={{ alignItems: 'center', gap: 4 }}>
      <Ring progress={target ? value / target : 0} size={42} stroke={5} color={color}>
        <Text style={[styles.ringLetter, { color }]}>{letter}</Text>
      </Ring>
      <Text style={styles.ringVal}>{Math.round(value)}g</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  heroBottom: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 20, gap: 10 },
  heroCoach: { color: colors.onPhotoDim, fontSize: 13, ...F.medium },
  heroTitle: { color: colors.text, fontSize: 28, lineHeight: 34, ...F.semibold },
  heroMeta: { color: colors.onPhoto, fontSize: 13, ...F.medium, fontVariant: ['tabular-nums'] },
  heroBtn: { marginTop: 6, minHeight: 54 },
  count: { color: colors.textDim, fontSize: 16, ...F.semibold, fontVariant: ['tabular-nums'] },
  task: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 },
  taskDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  circle: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.fillHigh, alignItems: 'center', justifyContent: 'center' },
  circleOn: { backgroundColor: colors.green, borderColor: colors.green },
  taskText: { flex: 1, color: colors.text, fontSize: 16, ...F.medium },
  taskDone: { color: colors.textDim, textDecorationLine: 'line-through' },
  pair: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1, minWidth: 0, gap: 14 },
  big: { color: colors.text, fontSize: 28, ...F.semibold, fontVariant: ['tabular-nums'] },
  ringLetter: { fontSize: 12, ...F.semibold },
  ringVal: { color: colors.textDim, fontSize: 12, ...F.semibold, fontVariant: ['tabular-nums'] },
  weightRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  weight: { color: colors.text, fontSize: 13, ...F.semibold, fontVariant: ['tabular-nums'] },
  delta: { fontSize: 12, ...F.semibold, fontVariant: ['tabular-nums'] },
});
