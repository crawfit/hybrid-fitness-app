import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Loading } from '@/components/ui';
import { useQuery, useUserId } from '@/state';
import {
  discardWorkout,
  emptyWorkout,
  startWorkout,
  useActiveWorkout,
  usePrefs,
  workoutFromLog,
  workoutFromTemplate,
  type ActiveWorkout,
} from '@/state/workout';
import { colors, font, fontFamily, logColors, spacing } from '@/theme';

/**
 * Starts a live workout, then hands over to /workout/log.
 *  /workout/<assignedWorkoutId>        coach-assigned routine
 *  /workout/new?template=<templateId>  routine from the library
 *  /workout/new?empty=1                Start Empty Workout
 *  /workout/new?copy=<workoutLogId>    Copy a past workout
 * If another workout is already running, asks to resume it or discard it.
 */
export default function StartWorkout() {
  const { id, template, empty, copy } = useLocalSearchParams<{ id: string; template?: string; empty?: string; copy?: string }>();
  const uid = useUserId();
  const prefs = usePrefs();
  const { ready, workout: active } = useActiveWorkout(uid);
  const [conflict, setConflict] = useState(false);

  const { data } = useQuery(
    async (r) => {
      const assigned = id !== 'new' ? await r.getAssignedWorkout(id) : null;
      const tplId = assigned?.templateId ?? template;
      const [tpl, exercises, history, copyLog] = await Promise.all([
        tplId ? r.getTemplate(tplId) : Promise.resolve(null),
        r.listExercises(),
        r.listWorkoutLogs(uid),
        copy ? r.getWorkoutLog(copy) : Promise.resolve(null),
      ]);
      return { assigned, tpl, exercises, history, copyLog };
    },
    [id, template, copy, uid],
  );

  const build = (): ActiveWorkout | null => {
    if (!data) return null;
    if (data.copyLog) return workoutFromLog(uid, data.copyLog, prefs);
    if (data.tpl) return workoutFromTemplate(uid, data.tpl, data.exercises, data.history, prefs, data.assigned?.id);
    if (empty) return emptyWorkout(uid);
    return null;
  };

  const isSame = (a: ActiveWorkout) =>
    (id !== 'new' && a.assignedId === id) || (!!template && id === 'new' && a.templateId === template && !a.assignedId);

  useEffect(() => {
    if (!ready || !data) return;
    if (active) {
      if (isSame(active)) router.replace('/workout/log');
      else setConflict(true);
      return;
    }
    const w = build();
    if (w) {
      startWorkout(w);
      router.replace('/workout/log');
    }
  }, [ready, data]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!conflict) {
    if (data && !build() && !active)
      return (
        <SafeAreaView style={styles.screen}>
          <View style={styles.box}>
            <Text style={styles.title}>Workout not found</Text>
            <Button label="Back to Train" onPress={() => router.replace('/train')} />
          </View>
        </SafeAreaView>
      );
    return <Loading />;
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.box}>
        <Text style={styles.title}>Workout in progress</Text>
        <Text style={styles.body}>You already have “{active?.name === 'Workout' ? 'Log Workout' : active?.name}” running. Resume it, or discard it and start this one.</Text>
        <Button label="Resume Workout" onPress={() => router.replace('/workout/log')} />
        <Button
          variant="secondary"
          label="Discard and Start New"
          onPress={() => {
            discardWorkout();
            const w = build();
            if (w) startWorkout(w);
            router.replace('/workout/log');
          }}
        />
        <Button variant="ghost" label="Cancel" onPress={() => (router.canGoBack() ? router.back() : router.replace('/train'))} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: logColors.canvas },
  box: { flex: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.md, width: '100%', maxWidth: 480, alignSelf: 'center' },
  title: { color: colors.text, fontSize: 22, fontWeight: font.bold, fontFamily, textAlign: 'center' },
  body: { color: colors.textDim, fontSize: 15, lineHeight: 21, fontFamily, textAlign: 'center', marginBottom: spacing.md },
});
