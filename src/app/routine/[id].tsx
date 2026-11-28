import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionSheet, Dialog, type DialogButton } from '@/components/sheets';
import { Button, Icon, Loading } from '@/components/ui';
import { ExerciseBlock } from '@/components/workout/ExerciseBlock';
import { ExerciseListSheets, cleanSupersets, supersetColorMap, type ListSheet } from '@/components/workout/ExerciseSheets';
import type { Exercise } from '@/data';
import { uid as makeId } from '@/lib/format';
import { mutate, useQuery, useUserId } from '@/state';
import { draftFromRoutine, draftOps, routineFromDraft, setRoutineDraft, updateRoutineDraft, useRoutineDraft, type LiveExercise } from '@/state/workout';
import { colors, font, fontFamily, hairline, logColors, radius, spacing, outline } from '@/theme';

const NO_PREV: never[] = [];

/**
 * Routine editor (Create Routine / Edit Routine). Same exercise blocks as the
 * live log, minus PREVIOUS, checks, RPE and the stopwatch. `?folder=<id>`
 * pre-selects a folder for new routines.
 */
export default function RoutineEditor() {
  const { id, folder } = useLocalSearchParams<{ id: string; folder?: string }>();
  const uid = useUserId();
  const draft = useRoutineDraft();
  const [listSheet, setListSheet] = useState<ListSheet>(null);
  const [folderSheet, setFolderSheet] = useState(false);
  const [dialog, setDialog] = useState<{ title: string; message?: string; buttons: DialogButton[] } | null>(null);
  const isNew = id === 'new';

  const { data } = useQuery(
    async (r) => ({ exercises: await r.listExercises(), folders: await r.listRoutineFolders(uid), routine: isNew ? null : await r.getTemplate(id) }),
    [id, uid],
  );

  // load the draft once per routine
  useEffect(() => {
    if (!data) return;
    if (draft && draft.id === (isNew ? draft.id : id) && (isNew ? draft.isNew : true)) return;
    if (isNew) setRoutineDraft({ id: makeId('rt'), isNew: true, name: '', folderId: folder ?? null, exercises: [] });
    else if (data.routine && data.routine.ownerId === uid) setRoutineDraft(draftFromRoutine(data.routine));
  }, [data, id]); // eslint-disable-line react-hooks/exhaustive-deps

  const meta = useMemo(() => new Map((data?.exercises ?? []).map((e) => [e.id, e])), [data?.exercises]);
  const onMenu = useCallback((key: string) => setListSheet({ kind: 'menu', key }), []);
  const onOpenHistory = useCallback((exId: string) => router.push(`/exercise/${exId}`), []);

  if (!data) return <Loading />;
  if (!isNew && (!data.routine || data.routine.ownerId !== uid))
    return (
      <SafeAreaView style={styles.screen}>
        <View style={{ padding: spacing.xl, gap: spacing.md }}>
          <Text style={styles.empty}>Only your own routines can be edited. Save a copy to My Routines first.</Text>
          <Button label="Back" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  if (!draft) return <Loading />;

  const kindOf = (exId: string): Exercise['kind'] => meta.get(exId)?.kind ?? 'weight_reps';
  const nameOf = (exId: string) => meta.get(exId)?.name ?? exId;
  const colorsBySet = supersetColorMap(draft.exercises);
  const folderName = draft.folderId ? data.folders.find((f) => f.id === draft.folderId)?.name ?? 'My Routines' : 'My Routines';

  const cancel = () => {
    setRoutineDraft(null);
    router.canGoBack() ? router.back() : router.replace('/train');
  };
  const save = async () => {
    if (!draft.name.trim()) return setDialog({ title: 'Add a routine title', message: 'Give your routine a name so you can find it later.', buttons: [{ label: 'OK', style: 'primary' }] });
    if (draft.exercises.length === 0) return setDialog({ title: 'Add an exercise', message: 'A routine needs at least one exercise.', buttons: [{ label: 'OK', style: 'primary' }] });
    await mutate((r) => r.saveRoutine(routineFromDraft(draft, uid, kindOf)));
    setRoutineDraft(null);
    router.canGoBack() ? router.back() : router.replace('/train');
  };
  const remove = (ex: LiveExercise) => draftOps.setExercises((list) => cleanSupersets(list.filter((e) => e.key !== ex.key)));

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen
        options={{
          title: isNew ? 'Create Routine' : 'Edit Routine',
          headerLeft: () => (
            <Pressable onPress={cancel} hitSlop={10} style={styles.navBtn}>
              <Text style={styles.navText}>Cancel</Text>
            </Pressable>
          ),
          headerRight: () => (
            <Pressable onPress={save} hitSlop={10} style={[styles.navBtn, styles.saveBtn]}>
              <Text style={styles.saveText}>Save</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.top}>
          <TextInput
            value={draft.name}
            onChangeText={(t) => updateRoutineDraft((d) => ({ ...d, name: t }))}
            placeholder="Routine title"
            placeholderTextColor={colors.textMuted}
            style={styles.title}
            accessibilityLabel="Routine title"
          />
          <Pressable onPress={() => setFolderSheet(true)} style={styles.folderBtn} hitSlop={6}>
            <Icon name="folder-outline" size={16} color={colors.textDim} />
            <Text style={styles.folderText}>{folderName}</Text>
            <Icon name="chevron-down" size={14} color={colors.textDim} />
          </Pressable>
        </View>

        {draft.exercises.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Icon name="barbell-outline" size={44} color={colors.textMuted} />
            <Text style={styles.empty}>Get started by adding an exercise to your routine.</Text>
          </View>
        ) : (
          draft.exercises.map((ex) => {
            const m = meta.get(ex.exerciseId);
            if (!m) return null;
            return (
              <View key={ex.key} style={styles.blockSep}>
                <ExerciseBlock
                  ex={ex}
                  meta={m}
                  prev={NO_PREV}
                  rpeOn={false}
                  mode="edit"
                  supersetColor={ex.supersetId ? colorsBySet.get(ex.supersetId) : undefined}
                  ops={draftOps}
                  onMenu={onMenu}
                  onOpenHistory={onOpenHistory}
                />
              </View>
            );
          })
        )}

        <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xl }}>
          <Button label="Add exercise" icon="add" onPress={() => router.push('/workout/add-exercise?target=routine')} />
        </View>
      </ScrollView>

      <ExerciseListSheets
        sheet={listSheet}
        setSheet={setListSheet}
        exercises={draft.exercises}
        ops={draftOps}
        nameOf={nameOf}
        kindOf={kindOf}
        onReplace={(key) => router.push(`/workout/add-exercise?target=routine&replace=${key}`)}
        onRemove={remove}
      />
      <ActionSheet
        visible={folderSheet}
        onClose={() => setFolderSheet(false)}
        title="Choose Folder"
        actions={[
          { label: 'My Routines', icon: 'folder-outline', selected: !draft.folderId, onPress: () => updateRoutineDraft((d) => ({ ...d, folderId: null })) },
          ...data.folders.map((f) => ({ label: f.name, icon: 'folder-outline' as const, selected: draft.folderId === f.id, onPress: () => updateRoutineDraft((d) => ({ ...d, folderId: f.id })) })),
        ]}
      />
      {dialog ? <Dialog visible onClose={() => setDialog(null)} title={dialog.title} message={dialog.message} buttons={dialog.buttons} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: logColors.canvas },
  navBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
  navText: { color: logColors.accent, fontSize: 17, fontFamily },
  saveBtn: { backgroundColor: logColors.accent, borderRadius: 9, minHeight: 34, paddingHorizontal: 16, marginRight: spacing.sm },
  saveText: { color: colors.text, fontSize: 15, fontWeight: font.bold, fontFamily },
  scroll: { paddingBottom: 120, width: '100%', maxWidth: 640, alignSelf: 'center' },
  top: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md, gap: spacing.sm, borderBottomWidth: hairline, borderBottomColor: logColors.hairline },
  title: { color: colors.text, fontSize: 24, fontWeight: font.bold, fontFamily, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: logColors.hairline, outlineStyle: 'none' } as object,
  folderBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 36, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: logColors.surface2, ...outline },
  folderText: { color: colors.textDim, fontSize: 14, fontFamily },
  emptyWrap: { alignItems: 'center', gap: spacing.md, paddingTop: 48, paddingHorizontal: spacing.xl },
  empty: { color: colors.textDim, fontSize: 15, fontFamily, textAlign: 'center' },
  blockSep: { borderBottomWidth: hairline, borderBottomColor: logColors.hairline, paddingBottom: spacing.sm },
});
