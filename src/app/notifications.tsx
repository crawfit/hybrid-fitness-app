import { useEffect } from 'react';
import { View } from 'react-native';

import { Card, Empty, Icon, Loading, Row, Screen, Txt, type IconName } from '@/components/ui';
import type { AppNotification } from '@/data';
import { mutate, useQuery, useUserId } from '@/state';
import { colors } from '@/theme';

const ICON: Record<AppNotification['kind'], IconName> = {
  coach: 'chatbubble-ellipses',
  workout: 'barbell',
  habit: 'checkbox',
  checkin: 'clipboard',
  rank: 'trophy',
};

function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return `${Math.max(1, m)}m`;
  if (m < 1440) return `${Math.round(m / 60)}h`;
  return `${Math.round(m / 1440)}d`;
}

export default function Notifications() {
  const uid = useUserId();
  const { data } = useQuery((r) => r.listNotifications(uid), [uid]);

  // Mark as read shortly after opening so unread styling is visible first.
  useEffect(() => {
    const h = setTimeout(() => mutate((r) => r.markNotificationsRead(uid)), 1500);
    return () => clearTimeout(h);
  }, [uid]);

  if (!data) return <Loading />;
  return (
    <Screen stackTitle="Notifications">
      {data.length === 0 ? <Empty icon="notifications-off" title="All caught up" /> : null}
      {data.map((n) => (
        <Card key={n.id} accent={!n.read}>
          <Row style={{ alignItems: 'flex-start' }}>
            <Icon name={ICON[n.kind]} color={n.read ? colors.textDim : colors.red} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt v="h3">{n.title}</Txt>
              <Txt v="small">{n.body}</Txt>
            </View>
            <Txt v="small">{ago(n.createdAt)}</Txt>
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
