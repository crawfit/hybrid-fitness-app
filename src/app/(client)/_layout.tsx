import { Redirect } from 'expo-router';
import { BottomTabBar, Tabs } from 'expo-router/tabs';
import { StyleSheet } from 'react-native';

import { Icon, Loading, type IconName } from '@/components/ui';
import { ResumeBar } from '@/components/workout/LiveBars';
import { useSession } from '@/state';
import { colors, font, fontFamily } from '@/theme';

// [inactive outline, active filled]
const TABS: { name: string; title: string; icon: [IconName, IconName] }[] = [
  { name: 'today', title: 'Today', icon: ['home-outline', 'home'] },
  { name: 'train', title: 'Train', icon: ['barbell-outline', 'barbell'] },
  { name: 'run', title: 'Run', icon: ['walk-outline', 'walk'] },
  { name: 'food', title: 'Food', icon: ['nutrition-outline', 'nutrition'] },
  { name: 'ranks', title: 'Ranks', icon: ['trophy-outline', 'trophy'] },
];

export default function ClientTabs() {
  const { ready, session } = useSession();
  if (!ready) return <Loading />;
  if (!session) return <Redirect href="/sign-in" />;
  if (session.role === 'coach') return <Redirect href="/coach" />;

  return (
    <Tabs
      // Resume bar floats above the tab bar while a workout is minimised.
      tabBar={(props) => (
        <>
          <ResumeBar />
          <BottomTabBar {...props} />
        </>
      )}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.hairline, borderTopWidth: StyleSheet.hairlineWidth },
        tabBarLabelStyle: { fontWeight: font.medium, fontSize: 10, fontFamily },
        sceneStyle: { backgroundColor: colors.bg },
      }}>
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color, focused }) => <Icon name={t.icon[focused ? 1 : 0]} color={color as string} size={24} />,
          }}
        />
      ))}
    </Tabs>
  );
}
