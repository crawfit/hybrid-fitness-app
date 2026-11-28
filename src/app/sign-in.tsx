import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar, Icon, ListGroup, Row, Screen, Txt } from '@/components/ui';
import { backend } from '@/data';
import { useQuery, useSession } from '@/state';
import { colors, spacing, outline } from '@/theme';

/**
 * Mock sign-in: pick a demo account. With the Supabase backend this screen
 * becomes an email magic-link form (see SupabaseRepository.signIn).
 */
export default function SignIn() {
  const { signIn } = useSession();
  const { data: users } = useQuery((r) => r.listDemoUsers());
  const [busy, setBusy] = useState(false);

  const go = async (id: string) => {
    if (busy) return;
    setBusy(true);
    await signIn(id);
    router.replace('/');
  };
  const coach = users?.filter((u) => u.role === 'coach') ?? [];
  const clients = users?.filter((u) => u.role === 'client') ?? [];

  const row = (u: NonNullable<typeof users>[number]) => (
    <Pressable key={u.id} onPress={() => go(u.id)} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      <Row gap={spacing.md}>
        <Avatar id={u.id} name={u.name} color={u.avatarColor} size={42} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt v="h3">{u.name}</Txt>
          <Txt v="caption">{u.role === 'coach' ? 'Coach dashboard' : u.goal}</Txt>
        </View>
        <Icon name="chevron-forward" size={18} color={colors.textMuted} />
      </Row>
    </Pressable>
  );

  return (
    <Screen>
      <View style={{ gap: spacing.sm, marginTop: spacing.xxl * 1.5, marginBottom: spacing.sm }}>
        <View style={styles.mark}>
          <Icon name="pulse" size={26} color={colors.red} />
        </View>
        <Txt v="title">Hybrid Fitness</Txt>
        <Txt v="small">Run. Lift. Coached by AJ Craw.</Txt>
      </View>
      <View style={{ gap: spacing.sm }}>
        <Txt v="label">Coach</Txt>
        <ListGroup>{coach.map(row)}</ListGroup>
      </View>
      <View style={{ gap: spacing.sm }}>
        <Txt v="label">Clients</Txt>
        <ListGroup>{clients.map(row)}</ListGroup>
      </View>
      <Txt v="caption" style={{ textAlign: 'center' }}>
        Demo accounts · {backend} data stored on this device
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 60, justifyContent: 'center', paddingVertical: 10 },
  mark: { width: 52, height: 52, borderRadius: 14, backgroundColor: colors.card, ...outline, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
});
