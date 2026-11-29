import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar, Card, Icon, ListGroup, Loading, Row, Screen, Section, Segmented, ToggleRow, Txt } from '@/components/ui';
import type { LeaderboardPeriod } from '@/data';
import { POINTS } from '@/lib/scoring';
import { mutate, useQuery, useUserId } from '@/state';
import { colors, font, fontFamily, hairline, spacing, F } from '@/theme';

const BREAKDOWN_LABEL: Record<string, string> = { workouts: 'Lifts', runs: 'Runs', habits: 'Habits', logging: 'Food', streak: 'Streak' };
/** Colour per points source: lifting effort purple, running performance teal, habits green, food gold, streak red. */
const BREAKDOWN_COLOR: Record<string, string> = { workouts: colors.effort, runs: colors.performance, habits: colors.green, logging: colors.gold, streak: colors.red };
const MEDAL: Record<number, string> = { 1: colors.gold, 2: colors.rank2, 3: colors.rank3 };

export default function Ranks() {
  const uid = useUserId();
  const [period, setPeriod] = useState<LeaderboardPeriod>('week');
  const { data } = useQuery(async (r) => ({ board: await r.getLeaderboard(uid, period), settings: await r.getSettings(uid) }), [uid, period]);
  if (!data) return <Loading />;
  const { board, settings } = data;
  const me = board.find((b) => b.isMe);

  return (
    <Screen title="Ranks" large kicker="Team leaderboard">
      <Segmented value={period} onChange={setPeriod} options={[{ value: 'week', label: 'This week' }, { value: 'all', label: 'All time' }]} />

      {/* hero: #1 with gold crown */}
      {board[0] ? (
        <Card style={{ alignItems: 'center', gap: 6, paddingVertical: spacing.xl }}>
          <View>
            <Avatar id={board[0].userId} name={board[0].name} color={board[0].avatarColor} size={84} ring={colors.gold} />
            <View style={styles.crown}>
              <Icon name="trophy" size={16} color="#000000" />
            </View>
          </View>
          <Text style={styles.heroNum}>{board[0].points.toLocaleString()}</Text>
          <Txt v="statLabel">points · {period === 'week' ? 'this week' : 'all time'}</Txt>
          <Row gap={6}>
            <Icon name="trophy" size={16} color={colors.gold} />
            <Txt v="h2">{board[0].name}</Txt>
          </Row>
        </Card>
      ) : null}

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
        <Card>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <View style={{ gap: 2 }}>
              <Txt v="statLabel">Your rank</Txt>
              <Row gap={8} style={{ alignItems: 'baseline' }}>
                <Txt v="display">#{me.rank}</Txt>
                <Txt v="small">of {board.length}</Txt>
              </Row>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 2 }}>
              <Txt v="statLabel">Points</Txt>
              <Txt v="stat">{me.points.toLocaleString()}</Txt>
            </View>
          </Row>
          <View style={styles.breakdown}>
            {Object.entries(me.breakdown).map(([k, v]) => (
              <View key={k} style={{ alignItems: 'center', flex: 1, gap: 3 }}>
                <Txt v="h3" color={BREAKDOWN_COLOR[k]} style={{ fontVariant: ['tabular-nums'] }}>
                  {v}
                </Txt>
                <Txt v="caption">{BREAKDOWN_LABEL[k] ?? k}</Txt>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      <Section title="Standings">
        <ListGroup style={{ paddingHorizontal: 0 }}>
          {board.map((b) => {
            const medal = MEDAL[b.rank];
            return (
              <Row key={b.userId} style={[styles.row, b.isMe && styles.rowMe]} gap={spacing.md}>
                {b.rank === 1 ? (
                  <View style={styles.rankCell}>
                    <Icon name="trophy" size={20} color={colors.gold} />
                  </View>
                ) : (
                  <Text style={[styles.rank, medal ? { color: medal } : null]}>{b.rank}</Text>
                )}
                <Avatar id={b.userId} name={b.name} color={b.avatarColor} size={42} ring={medal} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt v="h3">
                    {b.name}
                    {b.isMe ? <Txt v="small"> · you</Txt> : null}
                  </Txt>
                  <Txt v="small">
                    Lifts {b.breakdown.workouts} · Runs {b.breakdown.runs} · Habits {b.breakdown.habits}
                  </Txt>
                </View>
                <Txt v="stat" style={{ fontSize: 18 }}>
                  {b.points.toLocaleString()}
                </Txt>
              </Row>
            );
          })}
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
  crown: { position: 'absolute', top: -6, right: -6, width: 30, height: 30, borderRadius: 15, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.card },
  heroNum: { color: colors.text, fontSize: 42, ...F.extrabold, letterSpacing: -1, fontVariant: ['tabular-nums'], marginTop: 8 },
  rankCell: { width: 22, alignItems: 'center' },
  breakdown: { flexDirection: 'row', borderTopWidth: hairline, borderTopColor: colors.hairline, paddingTop: spacing.md },
  row: { paddingVertical: 11, paddingHorizontal: spacing.lg },
  rowMe: { backgroundColor: colors.redSoft },
  rank: { width: 22, color: colors.textDim, ...F.semibold, fontSize: 15, textAlign: 'center', fontVariant: ['tabular-nums'] },
});

