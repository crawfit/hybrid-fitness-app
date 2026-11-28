import { router } from 'expo-router';
import { View } from 'react-native';

import { Avatar, Card, Pill, Row, Screen, Txt } from '@/components/ui';
import { backend } from '@/data';
import { useQuery, useSession } from '@/state';
import { colors, spacing } from '@/theme';

/**
 * Mock sign-in: pick a demo account. With the Supabase backend this screen
 * becomes an email magic-link form (see SupabaseRepository.signIn).
 */
export default function SignIn() {
  const { signIn } = useSession();
  const { data: users } = useQuery((r) => r.listDemoUsers());

  const go = async (id: string) => {
    await signIn(id);
    router.replace('/');
  };

  return (
    <Screen>
      <View style={{ gap: spacing.sm, marginTop: spacing.xxl, marginBottom: spacing.lg }}>
        <Txt v="label" color={colors.red}>AJ Craw Coaching</Txt>
        <Txt v="display">HYBRID{'\n'}FITNESS</Txt>
        <Txt v="small">Run. Lift. No days off from the non-negotiables.</Txt>
      </View>
      <Txt v="label">Choose a demo account</Txt>
      {users?.map((u) => (
        <Card key={u.id} onPress={() => go(u.id)} accent={u.role === 'coach'}>
          <Row gap={spacing.md}>
            <Avatar name={u.name} color={u.avatarColor} />
            <View style={{ flex: 1 }}>
              <Txt v="h3">{u.name}</Txt>
              <Txt v="small">{u.role === 'coach' ? 'Coach dashboard' : u.goal}</Txt>
            </View>
            <Pill label={u.role} filled={u.role === 'coach'} />
          </Row>
        </Card>
      ))}
      <Txt v="small" style={{ textAlign: 'center' }}>Backend: {backend} · data is stored on this device</Txt>
    </Screen>
  );
}
