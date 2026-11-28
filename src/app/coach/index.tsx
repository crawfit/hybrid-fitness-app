import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar, Card, Icon, IconButton, Loading, Pill, Row, Screen, Segmented, Stat, Txt } from '@/components/ui';
import type { ClientSummary } from '@/data';
import { useQuery, useSession } from '@/state';
import { colors, hairline, radius, spacing } from '@/theme';

export default function CoachHome() {
  const { ready, session, user } = useSession();
  const [filter, setFilter] = useState<'all' | 'flagged'>('all');
  const coachId = session?.userId ?? '';
  const { data } = useQuery(
    async (r) => ({ clients: await r.listClientSummaries(coachId), unread: (await r.listNotifications(coachId)).filter((n) => !n.read).length }),
    [coachId],
  );
  if (!ready) return <Loading />;
  if (!session) return <Redirect href="/sign-in" />;
  if (session.role !== 'coach') return <Redirect href="/today" />;
  if (!data) return <Loading />;

  const flagged = data.clients.filter((c) => c.flags.length > 0);
  const list = (filter === 'all' ? data.clients : flagged).slice().sort((a, b) => b.flags.length - a.flags.length);
  const avgCompliance = data.clients.reduce((s, c) => s + c.compliance7d, 0) / Math.max(1, data.clients.length);

  return (
    <Screen
      title="Clients"
      subtitle={user?.name}
      right={
        <>
          <IconButton name="notifications-outline" badge={data.unread} onPress={() => router.push('/notifications')} />
          <IconButton name="settings-outline" onPress={() => router.push('/settings')} />
        </>
      }>
      <Card>
        <Row>
          <Stat label="Clients" value={data.clients.length} />
          <Stat label="Need attention" value={flagged.length} color={flagged.length ? colors.red : undefined} />
          <Stat label="7-day compliance" value={`${Math.round(avgCompliance * 100)}%`} />
        </Row>
      </Card>

      <Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'flagged', label: `Needs attention (${flagged.length})` }]} />

      <View style={styles.group}>
        {list.map((c, i) => (
          <ClientRow key={c.user.id} c={c} last={i === list.length - 1} />
        ))}
      </View>
    </Screen>
  );
}

function ClientRow({ c, last }: { c: ClientSummary; last: boolean }) {
  const pct = Math.round(c.compliance7d * 100);
  return (
    <Pressable onPress={() => router.push(`/coach/client/${c.user.id}`)} style={({ pressed }) => [styles.row, !last && styles.rowDivider, pressed && { backgroundColor: colors.cardHigh }]}>
      <Row gap={spacing.md} style={{ alignItems: 'flex-start' }}>
        <Avatar name={c.user.name} color={c.user.avatarColor} size={42} />
        <View style={{ flex: 1, gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt v="h3">{c.user.name}</Txt>
            <Txt v="h3" color={pct < 50 ? colors.red : colors.text}>
              {pct}%
            </Txt>
          </Row>
          <Txt v="caption">
            Day {c.challengeDay} of {c.challengeLength} · {c.streak}-day streak
          </Txt>
          {c.flags.length ? (
            <Row gap={6} style={{ flexWrap: 'wrap', marginTop: 4 }}>
              {c.flags.map((f) => (
                <Pill key={f.kind} label={f.label} color={colors.red} />
              ))}
            </Row>
          ) : null}
        </View>
        <Icon name="chevron-forward" size={18} color={colors.textMuted} />
      </Row>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: hairline, borderColor: colors.border, overflow: 'hidden' },
  row: { paddingHorizontal: spacing.lg, paddingVertical: 14 },
  rowDivider: { borderBottomWidth: hairline, borderBottomColor: colors.hairline },
});
