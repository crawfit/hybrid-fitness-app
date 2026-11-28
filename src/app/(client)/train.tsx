import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, Loading, type IconName } from '@/components/ui';
import type { AssignedWorkout, Exercise, WorkoutTemplate } from '@/data';
import { addDays, relativeDay, startOfWeek, today } from '@/lib/dates';
import { useQuery, useUserId } from '@/state';
import { colors, font, fontFamily, hairline, logColors, radius, spacing } from '@/theme';

/**
 * Train tab (Hevy "Workout" tab): Quick Start + routines.
 * Coach-assigned workouts appear as routines in the "Assigned by AJ" folders;
 * the coach's templates are browsable in "Library".
 */
export default function Train() {
  const uid = useUserId();
  const t = today();
  const wk = startOfWeek(t);
  const [open, setOpen] = useState<Record<string, boolean>>({ week: true, next: false, library: false });
  const { data } = useQuery(
    async (r) => {
      const [assigned, templates, exercises] = await Promise.all([r.listAssignedWorkouts(uid, wk, addDays(wk, 13)), r.listTemplates(), r.listExercises()]);
      return { assigned, templates, exercises };
    },
    [uid, wk],
  );
  if (!data) return <Loading />;

  const tpl = (id: string) => data.templates.find((x) => x.id === id);
  const thisWeek = data.assigned.filter((a) => a.date <= addDays(wk, 6));
  const nextWeek = data.assigned.filter((a) => a.date > addDays(wk, 6));
  const toggle = (k: string) => setOpen((o) => ({ ...o, [k]: !o[k] }));

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.nav}>
        <Text style={styles.navTitle}>Train</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.h2}>Quick Start</Text>
        <Tonal icon="add" label="Start Empty Workout" onPress={() => router.push('/workout/new?empty=1')} big />
        <View style={styles.pair}>
          <Tonal icon="time-outline" label="History" onPress={() => router.push('/workout/history')} />
          <Tonal icon="stopwatch-outline" label="Interval Timer" onPress={() => router.push('/timer')} />
        </View>

        <Text style={[styles.h2, { marginTop: spacing.md }]}>Routines</Text>

        <Folder label="Assigned by AJ · This week" count={thisWeek.length} open={open.week} onToggle={() => toggle('week')}>
          {thisWeek.length === 0 ? <Text style={styles.folderEmpty}>Nothing assigned this week.</Text> : null}
          {thisWeek.map((a) => (
            <AssignedCard key={a.id} a={a} tpl={tpl(a.templateId)} exercises={data.exercises} t={t} />
          ))}
        </Folder>

        {nextWeek.length ? (
          <Folder label="Assigned by AJ · Next week" count={nextWeek.length} open={open.next} onToggle={() => toggle('next')}>
            {nextWeek.map((a) => (
              <AssignedCard key={a.id} a={a} tpl={tpl(a.templateId)} exercises={data.exercises} t={t} />
            ))}
          </Folder>
        ) : null}

        <Folder label="Library" count={data.templates.length} open={open.library} onToggle={() => toggle('library')}>
          {data.templates.map((x) => (
            <RoutineCard key={x.id} title={x.name} tpl={x} exercises={data.exercises} cta="Start Routine" onStart={() => router.push(`/workout/new?template=${x.id}`)} />
          ))}
        </Folder>
      </ScrollView>
    </SafeAreaView>
  );
}

function AssignedCard({ a, tpl, exercises, t }: { a: AssignedWorkout; tpl?: WorkoutTemplate; exercises: Exercise[]; t: string }) {
  if (!tpl) return null;
  const done = !!a.completedLogId;
  const missed = !done && a.date < t;
  const upcoming = a.date > t;
  return (
    <RoutineCard
      title={tpl.name}
      tpl={tpl}
      exercises={exercises}
      badge={
        done ? (
          <View style={styles.badge}>
            <Icon name="checkmark-circle" size={14} color={logColors.done} />
            <Text style={[styles.badgeText, { color: logColors.done }]}>Done · {relativeDay(a.date, t)}</Text>
          </View>
        ) : (
          <Text style={[styles.badgeText, a.date === t && { color: colors.text }]}>
            {missed ? `Missed · ${relativeDay(a.date, t)}` : relativeDay(a.date, t)}
          </Text>
        )
      }
      cta={done ? 'View Workout' : 'Start Routine'}
      tonal={done || missed || upcoming}
      onStart={() => router.push(done ? `/workout/complete?log=${a.completedLogId}` : `/workout/${a.id}`)}
    />
  );
}

function RoutineCard({
  title,
  tpl,
  exercises,
  badge,
  cta,
  tonal,
  onStart,
}: {
  title: string;
  tpl: WorkoutTemplate;
  exercises: Exercise[];
  badge?: React.ReactNode;
  cta: string;
  tonal?: boolean;
  onStart: () => void;
}) {
  const names = tpl.exercises.map((e) => exercises.find((x) => x.id === e.exerciseId)?.name ?? e.exerciseId).join(', ');
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {title}
        </Text>
        {badge}
      </View>
      <Text style={styles.cardExercises} numberOfLines={2}>
        {names}
      </Text>
      <Pressable onPress={onStart} style={({ pressed }) => [styles.start, tonal && styles.startTonal, pressed && { opacity: 0.8 }]}>
        <Text style={[styles.startText, tonal && { color: colors.text }]}>{cta}</Text>
      </Pressable>
    </View>
  );
}

function Folder({ label, count, open, onToggle, children }: { label: string; count: number; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.md }}>
      <Pressable onPress={onToggle} style={styles.folder} hitSlop={6}>
        <Icon name={open ? 'caret-down' : 'caret-forward'} size={14} color={colors.textDim} />
        <Text style={styles.folderText}>
          {label} ({count})
        </Text>
      </Pressable>
      {open ? children : null}
    </View>
  );
}

function Tonal({ icon, label, onPress, big }: { icon: IconName; label: string; onPress: () => void; big?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.tonal, big ? styles.tonalBig : { flex: 1 }, pressed && { backgroundColor: colors.fill }]}>
      <Icon name={icon} size={big ? 22 : 19} color={colors.text} />
      <Text style={[styles.tonalText, big && { fontSize: 17 }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: logColors.canvas },
  nav: { height: 44, alignItems: 'center', justifyContent: 'center', borderBottomWidth: hairline, borderBottomColor: logColors.hairline },
  navTitle: { color: colors.text, fontSize: 17, fontWeight: font.semibold, fontFamily },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl * 3, gap: spacing.md, width: '100%', maxWidth: 640, alignSelf: 'center' },
  h2: { color: colors.text, fontSize: 22, fontWeight: font.bold, fontFamily },
  pair: { flexDirection: 'row', gap: spacing.md },
  tonal: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, height: 48, borderRadius: radius.md, backgroundColor: logColors.surface2, paddingHorizontal: spacing.lg },
  tonalBig: { height: 52 },
  tonalText: { color: colors.text, fontSize: 16, fontWeight: font.semibold, fontFamily },
  folder: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.sm },
  folderText: { color: colors.textDim, fontSize: 15, fontFamily },
  folderEmpty: { color: colors.textMuted, fontSize: 14, fontFamily },
  card: { borderRadius: radius.md, borderWidth: 1, borderColor: logColors.hairline, padding: spacing.lg, gap: spacing.sm },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  cardTitle: { flex: 1, color: colors.text, fontSize: 18, fontWeight: font.bold, fontFamily },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  badgeText: { color: colors.textDim, fontSize: 13, fontWeight: font.medium, fontFamily },
  cardExercises: { color: colors.textDim, fontSize: 15, lineHeight: 21, fontFamily },
  start: { height: 46, borderRadius: radius.md, backgroundColor: logColors.accent, alignItems: 'center', justifyContent: 'center', marginTop: spacing.xs },
  startTonal: { backgroundColor: logColors.surface2 },
  startText: { color: '#fff', fontSize: 16, fontWeight: font.bold, fontFamily },
});
