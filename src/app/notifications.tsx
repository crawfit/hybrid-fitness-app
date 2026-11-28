import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Empty, Icon, ListGroup, Loading, Row, Screen, Txt, type IconName } from '@/components/ui';
import type { AppNotification } from '@/data';
import { mutate, useQuery, useUserId } from '@/state';
import { colors, spacing, outline } from '@/theme';

const ICON: Record<AppNotification['kind'], IconName> = {
  coach: 'chatbubble-ellipses-outline',
  workout: 'barbell-outline',
  habit: 'checkbox-outline',
  checkin: 'clipboard-outline',
  rank: 'trophy-outline',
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

  // Mark as read shortly after opening so unread state is visible first.
  useEffect(() => {
    const h = setTimeout(() => mutate((r) => r.markNotificationsRead(uid)), 1500);
    return () => clearTimeout(h);
  }, [uid]);

  if (!data) return <Loading />;
  return (
    <Screen stackTitle="Notifications">
      {data.length === 0 ? <Empty icon="notifications-off-outline" title="All caught up" /> : null}
      {data.length ? (
        <ListGroup>
          {data.map((n) => (
            <Row key={n.id} gap={spacing.md} style={styles.row}>
              <View style={styles.icon}>
                <Icon name={ICON[n.kind]} size={18} color={colors.text} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt v="h3">{n.title}</Txt>
                <Txt v="small">{n.body}</Txt>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <Txt v="caption">{ago(n.createdAt)}</Txt>
                {!n.read ? <View style={styles.dot} /> : null}
              </View>
            </Row>
          ))}
        </ListGroup>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: 14, alignItems: 'flex-start' },
  icon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.fill, ...outline, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.red },
});
