import { useState } from 'react';
import { StyleSheet, Switch, TextInput, View } from 'react-native';

import { Sheet } from '@/components/sheets';
import { Button, Field, IconButton, ListGroup, Segmented, Txt } from '@/components/ui';
import type { GameProfile, ISODate, Pillar, PillarHabit } from '@/data';
import { uid as makeId } from '@/lib/format';
import { customHabit, PILLAR_META, PILLARS } from '@/lib/xp';
import { mutate } from '@/state';
import { colors, F, spacing } from '@/theme';

/**
 * Edit the daily checklist: switch items off, rename or add habits. Items tied to the coach's
 * challenge stay on, because the challenge can't be completed without them.
 */
export function HabitEditor({ visible, onClose, profile, today }: { visible: boolean; onClose: () => void; profile: GameProfile; today: ISODate }) {
  const [pillar, setPillar] = useState<Pillar>('mind');
  const [label, setLabel] = useState('');
  const save = (habits: PillarHabit[]) => mutate((r) => r.saveGameProfile({ ...profile, habits }));
  const patch = (id: string, p: Partial<PillarHabit>) => save(profile.habits.map((h) => (h.id === id ? { ...h, ...p } : h)));
  const add = () => {
    if (!label.trim()) return;
    save([...profile.habits, customHabit(pillar, label, makeId('ph'), today)]);
    setLabel('');
  };
  // a removed custom habit is gone from here but stays in the profile, so its XP is kept
  const items = profile.habits.filter((h) => h.pillar === pillar && !(h.custom && h.removedOn));

  return (
    <Sheet visible={visible} onClose={onClose} title="Edit checklist" footer={<Button variant="inverse" label="Done" onPress={onClose} />}>
      <View style={{ gap: spacing.lg }}>
        <Segmented value={pillar} onChange={setPillar} options={PILLARS.map((p) => ({ value: p, label: PILLAR_META[p].label }))} />
        <ListGroup style={{ backgroundColor: colors.card }}>
          {items.map((h) => {
            const renames = !h.auto && !h.challengeHabitId;
            return (
              <View key={h.id} style={styles.row}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  {renames ? (
                    <RenameInput label={h.label} onSave={(label) => patch(h.id, { label })} />
                  ) : (
                    <Txt v="body">{h.label}</Txt>
                  )}
                  {h.challengeHabitId ? <Txt v="small">Part of your challenge</Txt> : null}
                </View>
                {h.custom ? (
                  <IconButton name="trash-outline" size={20} color={colors.textDim} label={`Remove ${h.label}`} onPress={() => patch(h.id, { removedOn: today })} />
                ) : h.challengeHabitId ? null : (
                  <Switch
                    accessibilityLabel={`Show ${h.label}`}
                    value={!h.removedOn}
                    onValueChange={(on) => void patch(h.id, { removedOn: on ? undefined : today })}
                    trackColor={{ true: colors.green, false: colors.fillHigh }}
                    thumbColor={colors.white}
                    {...({ activeThumbColor: colors.white } as object)}
                  />
                )}
              </View>
            );
          })}
        </ListGroup>
        <View style={styles.add}>
          <Field
            style={{ flex: 1 }}
            placeholder={`Add a ${PILLAR_META[pillar].label} habit`}
            accessibilityLabel="New habit"
            value={label}
            onChangeText={setLabel}
            onSubmitEditing={add}
            maxLength={60}
            returnKeyType="done"
          />
          <Button variant="secondary" label="Add" onPress={add} disabled={!label.trim()} />
        </View>
      </View>
    </Sheet>
  );
}

/** Saves on blur / return (react-native-web has no onEndEditing). */
function RenameInput({ label, onSave }: { label: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(label);
  const commit = () => {
    const next = v.trim();
    if (!next) setV(label);
    else if (next !== label) onSave(next);
  };
  return <TextInput value={v} onChangeText={setV} onBlur={commit} maxLength={60} returnKeyType="done" accessibilityLabel={`Rename ${label}`} style={styles.input} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56, paddingVertical: 4 },
  input: { color: colors.text, fontSize: 16, ...F.regular, minHeight: 44, padding: 0 },
  add: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
