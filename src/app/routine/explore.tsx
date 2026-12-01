import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionSheet } from '@/components/sheets';
import { Loading } from '@/components/ui';
import { RoutineCard } from '@/components/workout/RoutineCard';
import type { WorkoutTemplate } from '@/data';
import { uid as makeId } from '@/lib/format';
import { mutate, useQuery, useUserId } from '@/state';
import { colors, fontFamily, logColors, spacing, F } from '@/theme';

/** Explore: Coach AJ's routine library. Start one, or save a copy to My Routines. */
export default function Explore() {
  const uid = useUserId();
  const [menuFor, setMenuFor] = useState<WorkoutTemplate | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const { data } = useQuery(async (r) => ({ templates: await r.listTemplates(), exercises: await r.listExercises() }), []);
  if (!data) return <Loading />;
  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen options={{ title: 'Explore' }} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sub}>Routines from Coach AJ. Start one as-is, or save a copy to My routines and make it yours.</Text>
        {saved ? <Text style={styles.saved}>Saved “{saved}” to My routines.</Text> : null}
        {data.templates.map((t) => (
          <RoutineCard key={t.id} tpl={t} exercises={data.exercises} badge={{ label: t.focus }} onOpen={() => router.push(`/workout/overview?template=${t.id}`)} onStart={() => router.push(`/workout/new?template=${t.id}`)} onMore={() => setMenuFor(t)} />
        ))}
      </ScrollView>
      <ActionSheet
        visible={!!menuFor}
        onClose={() => setMenuFor(null)}
        title={menuFor?.name}
        actions={[
          {
            label: 'Save to my routines',
            icon: 'copy-outline',
            onPress: async () => {
              if (!menuFor) return;
              await mutate((r) => r.saveRoutine({ ...menuFor, id: makeId('rt'), ownerId: uid, folderId: null }));
              setSaved(menuFor.name);
            },
          },
        ]}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: logColors.canvas },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl * 2, width: '100%', maxWidth: 640, alignSelf: 'center' },
  sub: { color: colors.textDim, fontSize: 16, lineHeight: 21, ...F.regular },
  saved: { color: logColors.done, fontSize: 13, ...F.regular },
});
