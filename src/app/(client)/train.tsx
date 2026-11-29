import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionSheet, Dialog, Sheet, type DialogButton, type SheetAction } from '@/components/sheets';
import { Button, Field, Icon, IconButton, Loading, TAB_BAR_SPACE, TopBar, type IconName } from '@/components/ui';
import { RoutineCard } from '@/components/workout/RoutineCard';
import type { AssignedWorkout, RoutineFolder, WorkoutTemplate } from '@/data';
import { addDays, relativeDay, startOfWeek, today } from '@/lib/dates';
import { uid as makeId } from '@/lib/format';
import { mutate, useQuery, useUserId } from '@/state';
import { useActiveWorkout } from '@/state/workout';
import { colors, font, fontFamily, hairline, logColors, radius, spacing, outline, F } from '@/theme';

type Menu = { title: string; actions: SheetAction[] } | null;

/**
 * Train tab (Hevy "Workout" tab).
 *  - Quick Start: Start Empty Workout
 *  - Routines: New Routine / Explore, new-folder icon
 *  - Folders: coach assignments (this / next week), the client's own folders, "My Routines"
 * Every routine card has a primary Start Routine; ⋯ holds the rest.
 */
export default function Train() {
  const uid = useUserId();
  const t = today();
  const wk = startOfWeek(t);
  const { workout: active } = useActiveWorkout(uid);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({ next: true });
  const [menu, setMenu] = useState<Menu>(null);
  const [dialog, setDialog] = useState<{ title: string; message?: string; buttons: DialogButton[] } | null>(null);
  const [folderEdit, setFolderEdit] = useState<{ id?: string; name: string } | null>(null);

  const { data } = useQuery(
    async (r) => {
      const [assigned, templates, exercises, routines, folders] = await Promise.all([
        r.listAssignedWorkouts(uid, wk, addDays(wk, 13)),
        r.listTemplates(),
        r.listExercises(),
        r.listRoutines(uid),
        r.listRoutineFolders(uid),
      ]);
      return { assigned, templates, exercises, routines, folders };
    },
    [uid, wk],
  );
  if (!data) return <Loading />;

  const tpl = (id: string) => data.templates.find((x) => x.id === id);
  const thisWeek = data.assigned.filter((a) => a.date <= addDays(wk, 6));
  const nextWeek = data.assigned.filter((a) => a.date > addDays(wk, 6));
  const toggle = (k: string) => setCollapsed((o) => ({ ...o, [k]: !o[k] }));
  const unfiled = data.routines.filter((r) => !r.folderId || !data.folders.some((f) => f.id === r.folderId));

  const duplicate = (r: WorkoutTemplate, folderId: string | null) =>
    mutate((repo) => repo.saveRoutine({ ...r, id: makeId('rt'), name: `${r.name} (Copy)`, ownerId: uid, folderId }));

  const assignedMenu = (a: AssignedWorkout, r: WorkoutTemplate) =>
    setMenu({
      title: r.name,
      actions: [
        ...(a.completedLogId ? [{ label: 'View Last Workout', icon: 'time-outline' as const, onPress: () => router.push(`/workout/complete?log=${a.completedLogId}`) }] : []),
        { label: 'Save to My Routines', icon: 'copy-outline', onPress: () => duplicate(r, null) },
      ],
    });

  const ownMenu = (r: WorkoutTemplate) =>
    setMenu({
      title: r.name,
      actions: [
        { label: 'Duplicate', icon: 'copy-outline', onPress: () => duplicate(r, r.folderId ?? null) },
        { label: 'Edit Routine', icon: 'create-outline', onPress: () => router.push(`/routine/${r.id}`) },
        {
          label: 'Delete Routine',
          icon: 'trash-outline',
          destructive: true,
          onPress: () =>
            setTimeout(
              () =>
                setDialog({
                  title: `Delete “${r.name}”?`,
                  message: 'This routine will be deleted. Your workout history is kept.',
                  buttons: [
                    { label: 'Delete Routine', style: 'destructive', onPress: () => mutate((repo) => repo.deleteRoutine(r.id)) },
                    { label: 'Cancel', style: 'cancel' },
                  ],
                }),
              50,
            ),
        },
      ],
    });

  const folderMenu = (f: RoutineFolder) =>
    setMenu({
      title: f.name,
      actions: [
        { label: 'Add New Routine', icon: 'add', onPress: () => router.push(`/routine/new?folder=${f.id}`) },
        { label: 'Rename Folder', icon: 'pencil-outline', onPress: () => setTimeout(() => setFolderEdit({ id: f.id, name: f.name }), 50) },
        {
          label: 'Delete Folder',
          icon: 'trash-outline',
          destructive: true,
          onPress: () =>
            setTimeout(
              () =>
                setDialog({
                  title: `Delete “${f.name}”?`,
                  message: 'Its routines move to My Routines.',
                  buttons: [
                    { label: 'Delete Folder', style: 'destructive', onPress: () => mutate((repo) => repo.deleteRoutineFolder(f.id)) },
                    { label: 'Cancel', style: 'cancel' },
                  ],
                }),
              50,
            ),
        },
      ],
    });

  const ownCard = (r: WorkoutTemplate) => (
    <RoutineCard key={r.id} tpl={r} exercises={data.exercises} onOpen={() => router.push(`/workout/overview?template=${r.id}`)} onStart={() => router.push(`/workout/new?template=${r.id}`)} onMore={() => ownMenu(r)} />
  );

  const assignedCard = (a: AssignedWorkout) => {
    const r = tpl(a.templateId);
    if (!r) return null;
    const done = !!a.completedLogId;
    const missed = !done && a.date < t;
    return (
      <RoutineCard
        key={a.id}
        tpl={r}
        exercises={data.exercises}
        badge={{ label: done ? `Done · ${relativeDay(a.date, t)}` : missed ? `Missed · ${relativeDay(a.date, t)}` : relativeDay(a.date, t), done, muted: missed }}
        onOpen={() => router.push(`/workout/overview?assigned=${a.id}`)}
        onStart={() => router.push(done ? `/workout/new?template=${a.templateId}` : `/workout/${a.id}`)}
        onMore={() => assignedMenu(a, r)}
      />
    );
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <TopBar
        title="Train"
        large
        kicker="Workouts"
        right={
          <>
            <IconButton circle name="time-outline" label="Workout history" onPress={() => router.push('/workout/history')} />
            <IconButton circle name="stopwatch-outline" label="Interval timer" onPress={() => router.push('/timer')} />
          </>
        }
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: TAB_BAR_SPACE + (active ? 70 : 0) }]}>
        <Text style={styles.h2}>Quick Start</Text>
        <Tonal icon="add" label="Start Empty Workout" onPress={() => router.push('/workout/new?empty=1')} big />

        <View style={styles.routinesHead}>
          <Text style={styles.h2}>Routines</Text>
          <Pressable onPress={() => setFolderEdit({ name: '' })} hitSlop={4} style={styles.iconBtn} accessibilityLabel="New folder">
            <Icon name="folder-open-outline" size={24} color={colors.text} />
            <View style={styles.folderPlus}>
              <Icon name="add" size={12} color={colors.text} />
            </View>
          </Pressable>
        </View>
        <View style={styles.pair}>
          <Tonal icon="clipboard-outline" label="New Routine" onPress={() => router.push('/routine/new')} />
          <Tonal icon="search" label="Explore" onPress={() => router.push('/routine/explore')} />
        </View>

        <Folder label="Assigned by AJ · This week" count={thisWeek.length} open={!collapsed.week} onToggle={() => toggle('week')}>
          {thisWeek.length === 0 ? <Text style={styles.folderEmpty}>Nothing assigned this week.</Text> : null}
          {thisWeek.map(assignedCard)}
        </Folder>

        {nextWeek.length ? (
          <Folder label="Assigned by AJ · Next week" count={nextWeek.length} open={!collapsed.next} onToggle={() => toggle('next')}>
            {nextWeek.map(assignedCard)}
          </Folder>
        ) : null}

        {data.folders.map((f) => {
          const list = data.routines.filter((r) => r.folderId === f.id);
          return (
            <Folder key={f.id} label={f.name} count={list.length} open={!collapsed[f.id]} onToggle={() => toggle(f.id)} onMore={() => folderMenu(f)}>
              {list.length === 0 ? <Text style={styles.folderEmpty}>No routines in this folder yet.</Text> : null}
              {list.map(ownCard)}
            </Folder>
          );
        })}

        <Folder label="My Routines" count={unfiled.length} open={!collapsed.mine} onToggle={() => toggle('mine')}>
          {unfiled.length === 0 ? <Text style={styles.folderEmpty}>Tap New Routine to build your own.</Text> : null}
          {unfiled.map(ownCard)}
        </Folder>
      </ScrollView>

      <ActionSheet visible={!!menu} onClose={() => setMenu(null)} title={menu?.title} actions={menu?.actions ?? []} />
      {dialog ? <Dialog visible onClose={() => setDialog(null)} title={dialog.title} message={dialog.message} buttons={dialog.buttons} /> : null}
      <Sheet
        visible={!!folderEdit}
        onClose={() => setFolderEdit(null)}
        title={folderEdit?.id ? 'Rename Folder' : 'New Folder'}
        footer={
          <Button
            label={folderEdit?.id ? 'Save' : 'Create Folder'}
            disabled={!folderEdit?.name.trim()}
            onPress={async () => {
              if (!folderEdit) return;
              const existing = data.folders.find((f) => f.id === folderEdit.id);
              await mutate((repo) =>
                repo.saveRoutineFolder(existing ? { ...existing, name: folderEdit.name.trim() } : { id: makeId('fld'), ownerId: uid, name: folderEdit.name.trim(), createdAt: new Date().toISOString() }),
              );
              setFolderEdit(null);
            }}
          />
        }>
        <Field value={folderEdit?.name ?? ''} onChangeText={(v) => setFolderEdit((f) => (f ? { ...f, name: v } : f))} placeholder="Folder name" autoFocus />
      </Sheet>
    </SafeAreaView>
  );
}

function Folder({ label, count, open, onToggle, onMore, children }: { label: string; count: number; open: boolean; onToggle: () => void; onMore?: () => void; children: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.md }}>
      <View style={styles.folder}>
        <Pressable onPress={onToggle} style={styles.folderToggle} accessibilityRole="button" accessibilityState={{ expanded: open }}>
          <Icon name={open ? 'caret-down' : 'caret-forward'} size={14} color={colors.textDim} />
          <Text style={styles.folderText} numberOfLines={1}>
            {label} ({count})
          </Text>
        </Pressable>
        {onMore ? (
          <Pressable onPress={onMore} hitSlop={4} style={styles.iconBtn} accessibilityLabel={`${label} folder options`}>
            <Icon name="ellipsis-horizontal" size={20} color={colors.textDim} />
          </Pressable>
        ) : null}
      </View>
      {open ? children : null}
    </View>
  );
}

function HeaderIcon({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.iconBtn} accessibilityLabel={label}>
      <Icon name={icon} size={24} color={colors.text} />
    </Pressable>
  );
}

function Tonal({ icon, label, onPress, big }: { icon: IconName; label: string; onPress: () => void; big?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.tonal, big ? styles.tonalBig : { flex: 1 }, pressed && { opacity: 0.7 }]}>
      <Icon name={icon} size={big ? 22 : 19} color={colors.text} />
      <Text style={[styles.tonalText, big && { fontSize: 17 }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: logColors.canvas },
  nav: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xs, borderBottomWidth: hairline, borderBottomColor: logColors.hairline },
  navTitle: { color: colors.text, fontSize: 17, ...F.semibold },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  folderPlus: { position: 'absolute', right: 8, bottom: 9, width: 14, height: 14, borderRadius: 7, backgroundColor: logColors.canvas, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.lg, gap: spacing.md, width: '100%', maxWidth: 640, alignSelf: 'center' },
  h2: { color: colors.text, fontSize: 20, ...F.semibold },
  routinesHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md, marginRight: -10 },
  pair: { flexDirection: 'row', gap: spacing.md },
  tonal: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, height: 52, borderRadius: 16, backgroundColor: logColors.surface, borderWidth: 1, borderColor: colors.cardBorder, paddingHorizontal: spacing.lg },
  tonalBig: { height: 56 },
  tonalText: { color: colors.text, fontSize: 16, ...F.semibold },
  folder: { flexDirection: 'row', alignItems: 'center', marginRight: -10, paddingTop: spacing.xs },
  folderToggle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  folderText: { flex: 1, color: colors.textDim, fontSize: 12, ...F.semibold, letterSpacing: 1.2, textTransform: 'uppercase' },
  folderEmpty: { color: colors.textMuted, fontSize: 14, ...F.regular },
});
