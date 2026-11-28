import { router } from 'expo-router';

import { Avatar, Button, Card, ListGroup, Loading, Row, Screen, Section, Segmented, ToggleRow, Txt } from '@/components/ui';
import { backend, type Settings } from '@/data';
import { COACH_ID, DEFAULT_CLIENT_ID } from '@/data/mock/catalog';
import { invalidate, mutate, useQuery, useSession, useUserId } from '@/state';
import { colors, spacing } from '@/theme';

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
          <Avatar id={user.id} name={user.name} color={user.avatarColor} size={56} ring={colors.red} />
          <Row style={{ flex: 1, flexDirection: 'column', alignItems: 'flex-start' }} gap={2}>
            <Txt v="h2">{user.name}</Txt>
            <Txt v="small">{isCoach ? 'Coach' : `Client · ${user.goal ?? ''}`}</Txt>
          </Row>
        </Row>
      </Card>

      <Section title="Notifications">
        <ListGroup>
          <ToggleRow icon="barbell-outline" label="Workout reminders" hint="Morning nudge on training days" value={s.workoutReminders} onChange={(v) => set({ workoutReminders: v })} />
          <ToggleRow icon="checkbox-outline" label="Non-negotiable reminders" hint="8 pm if habits are unticked" value={s.habitReminders} onChange={(v) => set({ habitReminders: v })} />
          <ToggleRow icon="clipboard-outline" label="Check-in reminders" hint="Sundays" value={s.checkInReminders} onChange={(v) => set({ checkInReminders: v })} />
          <ToggleRow icon="chatbubble-outline" label="Coach messages" value={s.coachMessages} onChange={(v) => set({ coachMessages: v })} />
          <ToggleRow icon="trophy-outline" label="Leaderboard updates" value={s.leaderboardUpdates} onChange={(v) => set({ leaderboardUpdates: v })} />
        </ListGroup>
      </Section>

      <Section title="Privacy">
        <ListGroup>
          <ToggleRow icon="eye-off-outline" label="Hide me from leaderboard" value={s.leaderboardOptOut} onChange={(v) => set({ leaderboardOptOut: v })} />
        </ListGroup>
      </Section>

      <Section title="Units">
        <Segmented value={s.units} onChange={(v) => set({ units: v })} options={[{ value: 'metric', label: 'kg / km' }, { value: 'imperial', label: 'lb / mi (soon)' }]} />
      </Section>

      <Section title="Demo">
        <Button variant="secondary" label={isCoach ? 'Switch to client view' : 'Switch to coach mode'} onPress={switchRole} />
        <Button
          variant="secondary"
          label="Reset demo data"
          onPress={async () => {
            await mutate((r) => r.resetDemoData());
            invalidate();
          }}
        />
        <Txt v="caption">Data backend: {backend}. Demo data lives on this device only.</Txt>
      </Section>

      <Button
        variant="danger"
        label="Sign out"
        onPress={async () => {
          await signOut();
          router.replace('/sign-in');
        }}
      />
    </Screen>
  );
}
