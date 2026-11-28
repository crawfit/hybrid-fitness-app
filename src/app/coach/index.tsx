import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ProgressBar } from '@/components/charts';
import { Avatar, Card, Icon, IconButton, Loading, Pill, Row, Screen, Segmented, Stat, Txt } from '@/components/ui';
import type { ClientFlagKind } from '@/data';
import { useQuery, useSession } from '@/state';
import { colors, spacing } from '@/theme';

const FLAG_ICON: Record<ClientFlagKind, React.ComponentProps<typeof Icon>['name']> = {
  missed_workouts: 'barbell',
  no_food_logs: 'restaurant',
  low_steps: 'footsteps',
};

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
      title="CLIENTS"
      subtitle={`Coach · ${user?.name ?? ''}`}
      right={
        <Row gap={2}>
          <IconButton name="notifications-outline" badge={data.unread} onPress={() => router.push('/notifications')} />
          <IconButton name="settings-outline" onPress={() => router.push('/settings')} />
        </Row>
      }>
      <Card>
        <Row>
          <Stat label="Clients" value={data.clients.length} />
          <Stat label="Need attention" value={flagged.length} color={flagged.length ? colors.red : colors.green} />
          <Stat label="7d compliance" value={`${Math.round(avgCompliance * 100)}%`} />
        </Row>
      </Card>

      <Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'flagged', label: `Flagged (${flagged.length})` }]} />

      {list.map((c) => (
        <Card key={c.user.id} accent={c.flags.length > 0} onPress={() => router.push(`/coach/client/${c.user.id}`)}>
          <Row gap={spacing.md}>
            <Avatar name={c.user.name} color={c.user.avatarColor} size={44} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt v="h3">{c.user.name}</Txt>
              <Txt v="small">
                Day {c.challengeDay}/{c.challengeLength} · <Icon name="flame" size={12} color={colors.red} /> {c.streak} streak
              </Txt>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Txt v="h3" color={c.compliance7d >= 0.8 ? colors.green : c.compliance7d >= 0.5 ? colors.amber : colors.redBright}>
                {Math.round(c.compliance7d * 100)}%
              </Txt>
              <Txt v="small">7d</Txt>
            </View>
          </Row>
          <ProgressBar progress={c.compliance7d} height={4} color={c.compliance7d >= 0.8 ? colors.green : c.compliance7d >= 0.5 ? colors.amber : colors.red} />
          {c.flags.length ? (
            <Row gap={6} style={{ flexWrap: 'wrap' }}>
              {c.flags.map((f) => (
                <Row key={f.kind} gap={4} style={{ backgroundColor: colors.redDim, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
                  <Icon name={FLAG_ICON[f.kind]} size={12} color={colors.redBright} />
                  <Txt v="small" color={colors.text} style={{ fontSize: 12, fontWeight: '700' }}>{f.label}</Txt>
                </Row>
              ))}
            </Row>
          ) : (
            <Pill label="On track" color={colors.green} />
          )}
        </Card>
      ))}
    </Screen>
  );
}
