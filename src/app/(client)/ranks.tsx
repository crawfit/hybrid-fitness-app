import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar, Card, Icon, ListGroup, Loading, Row, Screen, Section, Segmented, ToggleRow, Txt } from '@/components/ui';
import type { LeaderboardPeriod } from '@/data';
import { POINTS } from '@/lib/scoring';
import { mutate, useQuery, useUserId } from '@/state';
import { colors, font, fontFamily, hairline, spacing } from '@/theme';

const BREAKDOWN_LABEL: Record<string, string> = { workouts: 'Lifts', runs: 'Runs', habits: 'Habits', logging: 'Food', streak: 'Streak' };

export default function Ranks() {
  const uid = useUserId();
  const [period, setPeriod] = useState<LeaderboardPeriod>('week');
  const { data } = useQuery(async (r) => ({ board: await r.getLeaderboard(uid, period), settings: await r.getSettings(uid) }), [uid, period]);
  if (!data) return <Loading />;
  const { board, settings } = data;
  const me = board.find((b) => b.isMe);

  return (
    <Screen title="Ranks" subtitle="Team leaderboard">
      <Segmented value={period} onChange={setPeriod} options={[{ value: 'week', label: 'This week' }, { value: 'all', label: 'All time' }]} />

      {settings.leaderboardOptOut ? (
        <Card>
          <Row gap={spacing.md}>
            <Icon name="eye-off-outline" color={colors.textDim} />
            <Txt v="small" style={{ flex: 1 }}>
              You're hidden from the leaderboard. Your points still count for your own progress.
            </Txt>
          </Row>
        </Card>
      ) : me ? (
        <Card style={{ gap: spacing.lg }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <View style={{ gap: 2 }}>
              <Txt v="caption">Your rank</Txt>
              <Row gap={8} style={{ alignItems: 'baseline' }}>
                <Txt v="display">#{me.rank}</Txt>
                <Txt v="small">of {board.length}</Txt>
              </Row>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 2 }}>
              <Txt v="caption">Points</Txt>
              <Txt v="h1">{me.points.toLocaleString()}</Txt>
            </View>
          </Row>
          <View style={styles.breakdown}>
            {Object.entries(me.breakdown).map(([k, v]) => (
              <View key={k} style={{ alignItems: 'center', flex: 1, gap: 2 }}>
                <Txt v="h3">{v}</Txt>
                <Txt v="caption">{BREAKDOWN_LABEL[k] ?? k}</Txt>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      <Section title="Standings">
        <ListGroup style={{ paddingHorizontal: 0 }}>
          {board.map((b) => (
            <Row key={b.userId} style={[styles.row, b.isMe && styles.rowMe]} gap={spacing.md}>
              <Text style={[styles.rank, b.rank === 1 && { color: colors.red }]}>{b.rank}</Text>
              <Avatar name={b.name} color={b.avatarColor} size={34} />
              <Txt v="body" style={{ flex: 1, fontWeight: b.isMe ? font.semibold : font.regular }}>
                {b.name}
                {b.isMe ? <Txt v="small"> · you</Txt> : null}
              </Txt>
              <Txt v="h3">{b.points.toLocaleString()}</Txt>
            </Row>
          ))}
        </ListGroup>
      </Section>

      <Section title="How points work">
        <ListGroup>
          <Rule label="Workout logged" pts={`${POINTS.workout}`} />
          <Rule label="Run logged" pts={`${POINTS.run} + ${POINTS.runPerKm}/km`} />
          <Rule label="Each non-negotiable" pts={`${POINTS.habit} (+${POINTS.allHabitsBonus} for all 5)`} />
          <Rule label="Food logged for the day" pts={`${POINTS.foodLoggedDay}`} />
          <Rule label="Streak bonus" pts={`${POINTS.streakPerDay} × streak (max ${POINTS.streakCap})`} />
        </ListGroup>
      </Section>

      <ListGroup>
        <ToggleRow
          label="Hide me from the leaderboard"
          hint="You can still see the board."
          value={settings.leaderboardOptOut}
          onChange={(v) => mutate((r) => r.updateSettings(uid, { leaderboardOptOut: v }))}
        />
      </ListGroup>
    </Screen>
  );
}

function Rule({ label, pts }: { label: string; pts: string }) {
  return (
    <Row style={{ justifyContent: 'space-between', paddingVertical: 12 }} gap={spacing.md}>
      <Txt v="body" style={{ flex: 1 }}>{label}</Txt>
      <Txt v="small">{pts}</Txt>
    </Row>
  );
}

const styles = StyleSheet.create({
  breakdown: { flexDirection: 'row', borderTopWidth: hairline, borderTopColor: colors.hairline, paddingTop: spacing.md },
  row: { paddingVertical: 11, paddingHorizontal: spacing.lg },
  rowMe: { backgroundColor: colors.cardHigh },
  rank: { width: 22, color: colors.textDim, fontWeight: font.semibold, fontSize: 15, textAlign: 'center', fontFamily, fontVariant: ['tabular-nums'] },
});

