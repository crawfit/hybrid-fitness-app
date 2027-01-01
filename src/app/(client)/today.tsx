import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ProgressBar, Ring } from '@/components/charts';
import { gymPhotoFor } from '@/components/covers';
import { ChecklistItem, HeroCover, XpBar } from '@/components/game/GameBits';
import { HabitEditor } from '@/components/game/HabitEditor';
import { sessionSummaryText } from '@/components/run/RunBits';
import { Button, Card, Icon, IconButton, ListGroup, ListRow, Loading, Row, Screen, Txt } from '@/components/ui';
import type { PillarDayItem } from '@/data';
import { addDays, parseISODate } from '@/lib/dates';
import { RUN_TYPE_META } from '@/lib/runs';
import { PILLAR_META, PILLARS, pillarPercent, TRAIN_HABIT, XP } from '@/lib/xp';
import { mutate, useQuery, useSession, useUserId } from '@/state';
import { useDashboard } from '@/state/hooks';
import { colors, F, spacing, type } from '@/theme';

const KICKER_DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

/**
 * Today (Aura-style): the level hero with its XP bar, then the day's checklist grouped by pillar
 * (Run, Lift, Fuel, Mind), then macros, steps and weight.
 */
export default function Today() {
  const uid = useUserId();
  const { user } = useSession();
  const [editing, setEditing] = useState(false);
  const { data } = useDashboard(uid);
  const { data: extra } = useQuery(
    async (r) => {
      const t = data?.today ?? '';
      return { metrics: t ? await r.listDailyMetrics(uid, addDays(t, -30), t) : [] };
    },
    [uid, data?.today],
  );
  if (!data || !extra) return <Loading />;

  const { challenge, day, game, workout, run, targets, totals } = data;
  const { summary } = game;
  const t = data.today;
  const first = user?.name.split(' ')[0] ?? '';

  /** Data-driven items open the place that completes them; the rest tick in place. */
  const action = (i: PillarDayItem): { tick: boolean; onPress?: () => void } => {
    const { habit, ref } = i;
    if (ref?.kind === 'run') return { tick: false, onPress: () => router.push(ref.logId ? `/run-summary?log=${ref.logId}` : `/run-session/${ref.id}`) };
    if (ref?.kind === 'workout') return { tick: false, onPress: () => router.push(ref.logId ? `/workout/complete?log=${ref.logId}` : `/workout/overview?assigned=${ref.id}`) };
    if (habit.auto === 'protein' || habit.auto === 'meals') return { tick: false, onPress: () => router.push('/food') };
    // steps already at goal: done by the data, nothing to untick
    if (habit.auto === 'steps' && steps >= XP.STEP_GOAL) return { tick: true };
    const mirrored = habit.auto === 'workout' ? TRAIN_HABIT : habit.challengeHabitId;
    return { tick: true, onPress: () => mutate((r) => (mirrored ? r.toggleHabit(uid, t, mirrored) : r.togglePillarHabit(uid, t, habit.id)).then(() => undefined)) };
  };
  const detail = (i: PillarDayItem) => {
    if (i.ref?.kind === 'run' && run) return `${run.title ?? RUN_TYPE_META[run.type].label} · ${sessionSummaryText(run)}`;
    if (i.ref?.kind === 'workout' && workout?.template) return `${workout.template.name} · ${workout.template.estMinutes} min`;
    // ticked by hand before the step count caught up: don't show a number that disagrees
    if (i.habit.auto === 'steps' && i.state === 'done' && steps < XP.STEP_GOAL) return undefined;
    return i.detail;
  };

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
      {/* Level hero */}
      <Pressable onPress={() => router.push('/me')} accessibilityRole="button" accessibilityLabel={`Level ${summary.total.level}, ${summary.title.label}. Open profile`}>
        <HeroCover source={gymPhotoFor('engine')} height={208}>
          <View style={styles.hero}>
            <View style={styles.heroTop}>
              <View>
                <Text style={type.level}>Lvl {summary.total.level}</Text>
                <Text style={styles.heroTitle}>{summary.title.label}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.big}>{summary.streak}</Text>
                <Text style={styles.heroTitle}>day streak</Text>
              </View>
            </View>
            <XpBar level={summary.total} todayXp={summary.todayXp} />
          </View>
        </HeroCover>
      </Pressable>

      {/* Checklist by pillar */}
      {PILLARS.map((p) => {
        const items = game.items.filter((i) => i.habit.pillar === p && i.state !== 'na');
        if (!items.length) return null;
        return (
          <View key={p} style={{ gap: spacing.sm }}>
            <View style={styles.pillarHead}>
              <Text style={type.pillar} accessibilityRole="header">
                {PILLAR_META[p].label}
              </Text>
              <Text style={styles.pct}>{pillarPercent(game.items, p)}%</Text>
            </View>
            {items.map((i) => {
              const a = action(i);
              return <ChecklistItem key={i.habit.id} item={i} detail={detail(i)} onPress={a.onPress} tick={a.tick} />;
            })}
          </View>
        );
      })}
      <Button variant="secondary" icon="pencil-outline" label="Edit checklist" onPress={() => setEditing(true)} />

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
            <Txt v="small">of {XP.STEP_GOAL.toLocaleString('en-US')}</Txt>
          </View>
          <ProgressBar progress={steps / XP.STEP_GOAL} height={6} color={colors.kcal} />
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

      <ListGroup>
        <ListRow icon="clipboard-outline" label="Weekly check-in" onPress={() => router.push('/checkin')} />
        <ListRow icon="stats-chart-outline" label="Progress" onPress={() => router.push('/progress')} />
        <ListRow icon="share-outline" label="Share your day" onPress={() => router.push('/share')} />
      </ListGroup>
      <HabitEditor visible={editing} onClose={() => setEditing(false)} profile={game.profile} today={t} />
    </Screen>
  );
}

function MiniRing({ letter, value, target, color }: { letter: string; value: number; target: number; color: string }) {
  return (
    <View style={{ alignItems: 'center', gap: 4 }}>
      <Ring progress={target ? value / target : 0} size={38} stroke={5} color={color}>
        <Text style={[styles.ringLetter, { color }]}>{letter}</Text>
      </Ring>
      <Text style={styles.ringVal}>{Math.round(value)}g</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { flex: 1, padding: spacing.page, justifyContent: 'space-between' },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  heroTitle: { color: colors.onPhotoDim, fontSize: 13, ...F.medium },
  pillarHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 2 },
  pct: { color: colors.textDim, fontSize: 16, ...F.medium, fontVariant: ['tabular-nums'] },
  pair: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1, minWidth: 0, gap: 14 },
  big: { color: colors.text, fontSize: 28, ...F.semibold, fontVariant: ['tabular-nums'] },
  ringLetter: { fontSize: 12, ...F.semibold },
  ringVal: { color: colors.textDim, fontSize: 12, ...F.semibold, fontVariant: ['tabular-nums'] },
  weightRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  weight: { color: colors.text, fontSize: 13, ...F.semibold, fontVariant: ['tabular-nums'] },
  delta: { fontSize: 12, ...F.semibold, fontVariant: ['tabular-nums'] },
});
