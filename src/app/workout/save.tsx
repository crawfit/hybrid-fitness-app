import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Field, Icon, Loading } from '@/components/ui';
import { formatDay, today } from '@/lib/dates';
import { formatClock, formatNum, parseDuration, plural } from '@/lib/format';
import { mutate, useQuery, useUserId } from '@/state';
import { discardWorkout, elapsedSec, toWorkoutLog, useActiveWorkout, usePrefs, workoutStats } from '@/state/workout';
import { colors, font, fontFamily, hairline, logColors, radius, spacing, outline } from '@/theme';

/** Save Workout review: title, duration, volume, sets, when, description. Back returns to the live log. */
export default function SaveWorkout() {
  const uid = useUserId();
  const prefs = usePrefs();
  const { ready, workout: w } = useActiveWorkout(uid);
  const [name, setName] = useState<string | null>(null);
  const [duration, setDuration] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const { data: assignedName } = useQuery(async (r) => (w?.assignedId ? (await r.getTemplate(w.templateId ?? ''))?.name ?? null : null), [w?.assignedId]);

  if (!ready) return <Loading />;
  if (!w)
    return (
      <SafeAreaView style={styles.screen}>
        <View style={{ padding: spacing.xl }}>
          <Button label="Back to Train" onPress={() => router.replace('/train')} />
        </View>
      </SafeAreaView>
    );

  const stats = workoutStats(w, prefs.includeWarmups);
  const title = name ?? (w.name === 'Workout' ? defaultName() : w.name);
  const durText = duration ?? formatClock(elapsedSec(w));
  const durSec = parseDuration(durText);
  const exerciseCount = w.exercises.filter((e) => e.sets.some((s) => s.done)).length;

  const save = async () => {
    if (saving) return;
    setSaving(true);
    const log = toWorkoutLog(w, { name: title, durationSec: isFinite(durSec) && durSec > 0 ? durSec : elapsedSec(w), notes });
    await mutate((r) => r.saveWorkoutLog(log));
    discardWorkout();
    router.dismissAll();
    router.push(`/workout/complete?log=${log.id}&fresh=1`);
  };

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen
        options={{
          title: 'Save Workout',
          headerRight: () => (
            <Pressable onPress={save} hitSlop={10} disabled={saving}>
              <Text style={styles.navSave}>Save</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 6 }}>
          <Text style={styles.label}>Workout title</Text>
          <View style={styles.titleWrap}>
            <TextInput value={title} onChangeText={setName} placeholder="Workout title" placeholderTextColor={colors.textMuted} style={styles.titleInput} accessibilityLabel="Workout title" />
            <Icon name="pencil" size={16} color={colors.textDim} />
          </View>
        </View>

        <View style={styles.stats}>
          <View style={{ flex: 1.2, gap: 4 }}>
            <Text style={styles.label}>Duration</Text>
            <Field value={durText} onChangeText={setDuration} keyboardType="numbers-and-punctuation" style={styles.durInput} />
          </View>
          <View style={styles.stat}>
            <Text style={styles.label}>Volume</Text>
            <Text style={styles.value}>{formatNum(Math.round(stats.volume))} kg</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.label}>Sets</Text>
            <Text style={styles.value}>{stats.sets}</Text>
          </View>
        </View>

        <View style={styles.whenRow}>
          <Text style={styles.label}>When</Text>
          <Text style={styles.whenValue}>
            {formatDay(today())}, {new Date(w.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>

        <Field value={notes} onChangeText={setNotes} placeholder="How did your workout go? Leave some notes here…" multiline style={styles.notes} />

        <Text style={styles.foot}>
          {plural(exerciseCount, 'exercise')} · only completed sets are saved.
          {assignedName ? ` Logged against your coach's routine “${assignedName}” — the routine itself won't change.` : ''}
        </Text>

        <Button label={saving ? 'Saving…' : 'Save Workout'} onPress={save} disabled={saving} />
      </ScrollView>
    </SafeAreaView>
  );
}

function defaultName() {
  const h = new Date().getHours();
  return h < 12 ? 'Morning Workout' : h < 17 ? 'Afternoon Workout' : 'Evening Workout';
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: logColors.canvas },
  navSave: { color: logColors.accent, fontSize: 17, fontWeight: font.semibold, fontFamily, paddingHorizontal: spacing.sm },
  content: { padding: spacing.lg, gap: spacing.lg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  titleWrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: logColors.surface2, borderRadius: radius.md, paddingHorizontal: spacing.md, borderWidth: 1, borderColor: logColors.hairline },
  titleInput: { flex: 1, color: colors.text, fontSize: 20, fontWeight: font.bold, fontFamily, paddingVertical: 12, outlineStyle: 'none' } as object,
  stats: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md, paddingBottom: spacing.lg, borderBottomWidth: hairline, borderBottomColor: logColors.hairline },
  stat: { flex: 1, gap: 4, paddingBottom: 10 },
  label: { color: colors.textDim, fontSize: 13, fontFamily },
  value: { color: colors.text, fontSize: 18, fontWeight: font.bold, fontFamily, fontVariant: ['tabular-nums'] },
  durInput: { color: logColors.accent, fontSize: 18, fontWeight: font.bold, paddingVertical: 8, backgroundColor: logColors.surface2, ...outline, fontVariant: ['tabular-nums'] },
  whenRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: spacing.lg, borderBottomWidth: hairline, borderBottomColor: logColors.hairline },
  whenValue: { color: colors.text, fontSize: 15, fontFamily },
  notes: { minHeight: 100, textAlignVertical: 'top', backgroundColor: logColors.surface2, ...outline, borderRadius: radius.md },
  foot: { color: colors.textDim, fontSize: 13, lineHeight: 18, fontFamily },
});
