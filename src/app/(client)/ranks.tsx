import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar, Card, Icon, Loading, Row, Screen, Section, Segmented, ToggleRow, Txt } from '@/components/ui';
import type { LeaderboardPeriod } from '@/data';
import { POINTS } from '@/lib/scoring';
import { mutate, useQuery, useUserId } from '@/state';
import { colors, radius, spacing } from '@/theme';

const MEDAL = [colors.amber, '#C0C0C0', '#CD7F32'];

export default function Ranks() {
  const uid = useUserId();
  const [period, setPeriod] = useState<LeaderboardPeriod>('week');
  const { data } = useQuery(async (r) => ({ board: await r.getLeaderboard(uid, period), settings: await r.getSettings(uid) }), [uid, period]);
  if (!data) return <Loading />;
  const { board, settings } = data;
  const me = board.find((b) => b.isMe);
  const podium = board.slice(0, 3);

  return (
    <Screen title="RANKS" subtitle="Team leaderboard">
      <Segmented value={period} onChange={setPeriod} options={[{ value: 'week', label: 'This week' }, { value: 'all', label: 'All-time' }]} />

      {podium.length === 3 ? (
        <View style={styles.podium}>
          {[1, 0, 2].map((i) => {
            const p = podium[i];
            return (
              <View key={p.userId} style={[styles.podiumCol, { marginTop: i === 0 ? 0 : i === 1 ? 18 : 30 }]}>
                <Avatar name={p.name} color={p.avatarColor} size={i === 0 ? 64 : 52} />
                <Txt v="h3" numberOfLines={1}>{p.name.split(' ')[0]}</Txt>
                <Text style={[styles.podiumPts, { color: MEDAL[i] }]}>{p.points.toLocaleString()}</Text>
                <View style={[styles.podiumBase, { height: i === 0 ? 70 : i === 1 ? 52 : 40, borderColor: MEDAL[i] }]}>
                  <Text style={[styles.podiumRank, { color: MEDAL[i] }]}>{i + 1}</Text>
                </View>
              </View>
            );
          })}
        </View>
      ) : null}

      {settings.leaderboardOptOut ? (
        <Card>
          <Row>
            <Icon name="eye-off" color={colors.textDim} />
            <Txt v="small" style={{ flex: 1 }}>You're hidden from the leaderboard. Your points still count for your own progress.</Txt>
          </Row>
        </Card>
      ) : me ? (
        <Card accent>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt v="h2">You're #{me.rank}</Txt>
            <Txt v="h2" color={colors.red}>{me.points.toLocaleString()} pts</Txt>
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            {Object.entries(me.breakdown).map(([k, v]) => (
              <View key={k} style={{ alignItems: 'center' }}>
                <Txt v="h3">{v}</Txt>
                <Txt v="label" style={{ fontSize: 9 }}>{k}</Txt>
              </View>
            ))}
          </Row>
        </Card>
      ) : null}

      <Section title="Standings">
        <Card style={{ gap: 0, paddingVertical: spacing.xs }}>
          {board.map((b, i) => (
            <Row key={b.userId} style={[styles.row, i < board.length - 1 && styles.rowBorder, b.isMe && { backgroundColor: colors.redDim }]} gap={spacing.md}>
              <Text style={[styles.rank, i < 3 && { color: MEDAL[i] }]}>{b.rank}</Text>
              <Avatar name={b.name} color={b.avatarColor} size={34} />
              <Txt v="h3" style={{ flex: 1 }}>
                {b.name}
                {b.isMe ? ' (you)' : ''}
              </Txt>
              <Txt v="h3">{b.points.toLocaleString()}</Txt>
            </Row>
          ))}
        </Card>
      </Section>

      <Section title="How points work">
        <Card style={{ gap: 6 }}>
          <Txt v="small">Workout logged · {POINTS.workout} pts</Txt>
          <Txt v="small">Run logged · {POINTS.run} pts + {POINTS.runPerKm}/km</Txt>
          <Txt v="small">Each non-negotiable · {POINTS.habit} pts (+{POINTS.allHabitsBonus} for all 5)</Txt>
          <Txt v="small">Food logged for the day · {POINTS.foodLoggedDay} pts</Txt>
          <Txt v="small">Streak bonus · {POINTS.streakPerDay} pts × current streak (max {POINTS.streakCap})</Txt>
        </Card>
      </Section>

      <Card>
        <ToggleRow
          icon="eye-off-outline"
          label="Hide me from the leaderboard"
          hint="Opt out at any time — you can still see the board."
          value={settings.leaderboardOptOut}
          onChange={(v) => mutate((r) => r.updateSettings(uid, { leaderboardOptOut: v }))}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  podium: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: spacing.md, paddingTop: spacing.sm },
  podiumCol: { flex: 1, alignItems: 'center', gap: 4 },
  podiumPts: { fontWeight: '900', fontSize: 16 },
  podiumBase: { width: '100%', borderTopWidth: 3, backgroundColor: colors.surface, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  podiumRank: { fontSize: 28, fontWeight: '900' },
  row: { paddingVertical: 10, paddingHorizontal: spacing.sm, borderRadius: radius.sm },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  rank: { width: 22, color: colors.textDim, fontWeight: '900', fontSize: 16, textAlign: 'center' },
});
