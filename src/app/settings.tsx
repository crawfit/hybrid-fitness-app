import { router } from 'expo-router';

import { Avatar, Button, Card, Divider, Loading, Row, Screen, Section, Segmented, ToggleRow, Txt } from '@/components/ui';
import { backend, type Settings } from '@/data';
import { COACH_ID, DEFAULT_CLIENT_ID } from '@/data/mock/catalog';
import { invalidate, mutate, useQuery, useSession, useUserId } from '@/state';
import { spacing } from '@/theme';

export default function SettingsScreen() {
  const uid = useUserId();
  const { user, session, signIn, signOut } = useSession();
  const { data: s } = useQuery((r) => r.getSettings(uid), [uid]);
  if (!s || !user) return <Loading />;
  const set = (patch: Partial<Settings>) => mutate((r) => r.updateSettings(uid, patch));
  const isCoach = session?.role === 'coach';

  const switchRole = async () => {
    await signIn(isCoach ? DEFAULT_CLIENT_ID : COACH_ID);
    router.dismissAll?.();
    router.replace('/');
  };

  return (
    <Screen stackTitle="Settings">
      <Card>
        <Row gap={spacing.md}>
          <Avatar name={user.name} color={user.avatarColor} size={52} />
          <Row style={{ flex: 1, flexDirection: 'column', alignItems: 'flex-start' }} gap={2}>
            <Txt v="h2">{user.name}</Txt>
            <Txt v="small">{isCoach ? 'Coach' : `Client · ${user.goal ?? ''}`}</Txt>
          </Row>
        </Row>
      </Card>

      <Section title="Notifications">
        <Card style={{ gap: 0, paddingVertical: spacing.xs }}>
          <ToggleRow icon="barbell-outline" label="Workout reminders" hint="Morning nudge on training days" value={s.workoutReminders} onChange={(v) => set({ workoutReminders: v })} />
          <Divider />
          <ToggleRow icon="checkbox-outline" label="Non-negotiable reminders" hint="8 pm if habits are unticked" value={s.habitReminders} onChange={(v) => set({ habitReminders: v })} />
          <Divider />
          <ToggleRow icon="clipboard-outline" label="Check-in reminders" hint="Sundays" value={s.checkInReminders} onChange={(v) => set({ checkInReminders: v })} />
          <Divider />
          <ToggleRow icon="chatbubble-outline" label="Coach messages" value={s.coachMessages} onChange={(v) => set({ coachMessages: v })} />
          <Divider />
          <ToggleRow icon="trophy-outline" label="Leaderboard updates" value={s.leaderboardUpdates} onChange={(v) => set({ leaderboardUpdates: v })} />
        </Card>
      </Section>

      <Section title="Privacy">
        <Card style={{ paddingVertical: spacing.xs }}>
          <ToggleRow icon="eye-off-outline" label="Hide me from leaderboard" value={s.leaderboardOptOut} onChange={(v) => set({ leaderboardOptOut: v })} />
        </Card>
      </Section>

      <Section title="Units">
        <Segmented value={s.units} onChange={(v) => set({ units: v })} options={[{ value: 'metric', label: 'kg / km' }, { value: 'imperial', label: 'lb / mi (soon)' }]} />
      </Section>

      <Section title="Demo">
        <Button variant="secondary" icon="swap-horizontal" label={isCoach ? 'Switch to client view' : 'Switch to coach mode'} onPress={switchRole} />
        <Button
          variant="secondary"
          icon="refresh"
          label="Reset demo data"
          onPress={async () => {
            await mutate((r) => r.resetDemoData());
            invalidate();
          }}
        />
        <Txt v="small">Data backend: {backend}. Demo data lives on this device only.</Txt>
      </Section>

      <Button
        variant="danger"
        icon="log-out-outline"
        label="Sign out"
        onPress={async () => {
          await signOut();
          router.replace('/sign-in');
        }}
      />
    </Screen>
  );
}
