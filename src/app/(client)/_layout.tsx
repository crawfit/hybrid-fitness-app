import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/tabs';

import { Icon, Loading, type IconName } from '@/components/ui';
import { useSession } from '@/state';
import { colors } from '@/theme';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'today', title: 'Today', icon: 'flame' },
  { name: 'train', title: 'Train', icon: 'barbell' },
  { name: 'run', title: 'Run', icon: 'walk' },
  { name: 'food', title: 'Food', icon: 'restaurant' },
  { name: 'ranks', title: 'Ranks', icon: 'trophy' },
];

export default function ClientTabs() {
  const { ready, session } = useSession();
  if (!ready) return <Loading />;
  if (!session) return <Redirect href="/sign-in" />;
  if (session.role === 'coach') return <Redirect href="/coach" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.red,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.border },
        tabBarLabelStyle: { fontWeight: '800', fontSize: 11 },
        sceneStyle: { backgroundColor: colors.bg },
      }}>
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{ title: t.title, tabBarIcon: ({ color, size }) => <Icon name={t.icon} color={color as string} size={size} /> }}
        />
      ))}
    </Tabs>
  );
}
