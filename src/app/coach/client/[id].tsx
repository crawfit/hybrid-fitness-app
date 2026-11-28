import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { ProgressView } from '@/components/ProgressView';
import { Avatar, Badge, Button, Card, Icon, Loading, Row, Screen, Section, Stat, Txt, type IconName } from '@/components/ui';
import { addDays, relativeDay, startOfWeek, today } from '@/lib/dates';
import { formatPace } from '@/lib/format';
import { RUN_TYPE_META } from '@/lib/runs';
import { sumMacros } from '@/lib/scoring';
import { useQuery, useSession } from '@/state';
import { colors, spacing } from '@/theme';

const FLAG_STYLE: Record<string, { color: string; icon: IconName }> = {
  missed_workouts: { color: colors.heart, icon: 'barbell-outline' },
  no_food_logs: { color: colors.amber, icon: 'nutrition-outline' },
  low_steps: { color: colors.performance, icon: 'footsteps-outline' },
};
export default function ClientDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const t = today();
  const wk = startOfWeek(t);
  const { data } = useQuery(
    async (r) => {
      const [summaries, workouts, runs, templates, targets, food, checkIns] = await Promise.all([
        r.listClientSummaries(session?.userId ?? ''),
        r.listAssignedWorkouts(id, wk, addDays(wk, 6)),
        r.listAssignedRuns(id, wk, addDays(wk, 6)),
        r.listTemplates(),
        r.getMacroTargets(id),
        r.listFoodEntries(id, addDays(t, -6), t),
        r.listCheckIns(id),
      ]);
      return { summary: summaries.find((s) => s.user.id === id), workouts, runs, templates, targets, food, checkIns };
    },
    [id, session?.userId, wk],
  );
  if (!data) return <Loading />;
  const s = data.summary;
  if (!s) return <Screen stackTitle="Client"><Txt>Client not found.</Txt></Screen>;

  const loggedDays = new Set(data.food.map((f) => f.date));
  const avg = sumMacros(data.food);
  const n = Math.max(1, loggedDays.size);
  const sessions = [
    ...data.workouts.map((w) => ({ id: w.id, date: w.date, label: data.templates.find((x) => x.id === w.templateId)?.name ?? 'Workout', done: !!w.completedLogId, kind: 'lift' as const })),
    ...data.runs.map((r) => ({ id: r.id, date: r.date, label: `${RUN_TYPE_META[r.type].label} run · ${r.targetKm} km @ ${formatPace(r.targetPaceSec)}`, done: !!r.completedRunId, kind: 'run' as const })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const lastCi = data.checkIns[0];

  return (
    <Screen stackTitle={s.user.name}>
      <Card>
        <Row gap={spacing.md}>
          <Avatar id={s.user.id} name={s.user.name} color={s.user.avatarColor} size={60} ring={colors.red} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt v="h2">{s.user.name}</Txt>
            <Txt v="small">{s.user.goal}</Txt>
          </View>
        </Row>
        <Row>
          <Stat label="Day" value={`${s.challengeDay}/${s.challengeLength}`} />
          <Stat label="Streak" value={s.streak} />
          <Stat label="7-day" value={`${Math.round(s.compliance7d * 100)}%`} />
        </Row>
        {s.flags.length ? (
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {s.flags.map((f) => (
              <Badge key={f.kind} label={f.label} color={FLAG_STYLE[f.kind].color} icon={FLAG_STYLE[f.kind].icon} />
            ))}
          </Row>
        ) : null}
      </Card>

      <Row gap={spacing.sm}>
        <Button style={{ flex: 1 }} label="Assign program" onPress={() => router.push(`/coach/assign/${id}?tab=program`)} />
        <Button style={{ flex: 1 }} variant="secondary" label="Assign runs" onPress={() => router.push(`/coach/assign/${id}?tab=runs`)} />
      </Row>

      <Section title="This week">
        <Card style={{ gap: spacing.md }}>
          {sessions.map((x) => (
            <Row key={x.id}>
              <Icon name={x.done ? 'checkmark-circle' : x.date < t ? 'close-circle-outline' : 'ellipse-outline'} color={x.done ? colors.green : x.date < t ? colors.red : colors.textMuted} size={18} />
              <Txt v="body" style={{ flex: 1 }} numberOfLines={1}>{x.label}</Txt>
              <Txt v="caption">{relativeDay(x.date, t)}</Txt>
            </Row>
          ))}
        </Card>
      </Section>

      <Section title="Nutrition" action="Edit macros" onAction={() => router.push(`/coach/assign/${id}?tab=macros`)}>
        <Card>
          {data.targets ? (
            <Row>
              <Stat label="Target" value={data.targets.kcal} unit="kcal" />
              <Stat label="P / C / F" value={`${data.targets.proteinG}/${data.targets.carbsG}/${data.targets.fatG}`} />
            </Row>
          ) : (
            <Txt v="small">No targets set.</Txt>
          )}
          <Row>
            <Stat label="Logged" value={`${loggedDays.size}/7`} unit="days" color={loggedDays.size < 4 ? colors.red : undefined} />
            <Stat label="Avg kcal" value={Math.round(avg.kcal / n)} />
            <Stat label="Avg protein" value={Math.round(avg.proteinG / n)} unit="g" />
          </Row>
          <Button variant="secondary" label="Edit macros" onPress={() => router.push(`/coach/assign/${id}?tab=macros`)} />
        </Card>
      </Section>

      {lastCi ? (
        <Section title={`Latest check-in · ${relativeDay(lastCi.date, t)}`}>
          <Card style={{ gap: spacing.sm }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="h3">{lastCi.weightKg} kg</Txt>
              <Txt v="small">{lastCi.photoCount} photos</Txt>
            </Row>
            {lastCi.answers.map((a) => (
              <View key={a.question}>
                <Txt v="caption">{a.question}</Txt>
                <Txt v="body">{a.answer || '—'}</Txt>
              </View>
            ))}
          </Card>
        </Section>
      ) : null}

      <ProgressView clientId={id} />
    </Screen>
  );
}
