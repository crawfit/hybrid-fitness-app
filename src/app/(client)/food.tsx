import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TotalsBar } from '@/components/food/FoodBits';
import { MealTile } from '@/components/covers';
import { ActionSheet, Dialog } from '@/components/sheets';
import { Icon, IconButton, Loading, Row, Screen, TAB_BAR_SPACE } from '@/components/ui';
import type { FoodEntry, Meal } from '@/data';
import { cleanBrand, fmtQty, foodFromEntry, macroShort } from '@/data/food';
import { addDays, relativeDay, today } from '@/lib/dates';
import { uid as makeId } from '@/lib/format';
import { sumMacros } from '@/lib/scoring';
import { mutate, useQuery, useUserId } from '@/state';
import { useActiveWorkout } from '@/state/workout';
import { colors, F, spacing } from '@/theme';

/** Height of the floating workout mini-player (ResumeBar) that sits above the tab bar. */
const RESUME_BAR_SPACE = 72;

const MEALS: { id: Meal; label: string }[] = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snacks', label: 'Snacks' },
];

/**
 * Food log (MacroFactor-style day view): live Calories / Protein / Carbs / Fat bar, then
 * Breakfast / Lunch / Dinner / Snacks with items and subtotals. Tap an item to edit it;
 * ⋯ or long-press a meal to copy it to Today / Tomorrow, save it as a meal, or delete it.
 */
export default function Food() {
  const uid = useUserId();
  const t = today();
  const [date, setDate] = useState(t);
  const [menu, setMenu] = useState<Meal | null>(null);
  const [confirm, setConfirm] = useState<Meal | null>(null);
  const [toast, setToast] = useState('');
  const { workout: active } = useActiveWorkout(uid);
  const { data } = useQuery(async (r) => ({ targets: await r.getMacroTargets(uid), entries: await r.listFoodEntries(uid, date, date) }), [uid, date]);
  if (!data) return <Loading />;
  const totals = { ...sumMacros(data.entries), fiberG: 0 };
  const targets = data.targets ?? { kcal: 2500, proteinG: 180, carbsG: 250, fatG: 80 };
  const itemsOf = (m: Meal) => data.entries.filter((e) => e.meal === m);
  const label = relativeDay(date, t);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 1800);
  };

  const copyTo = async (m: Meal, to: string) => {
    const items = itemsOf(m);
    await mutate(async (r) => {
      for (const e of items) await r.addFoodEntry({ ...e, id: makeId('fe'), date: to });
    });
    flash(`Copied ${MEALS.find((x) => x.id === m)?.label.toLowerCase()} to ${relativeDay(to, t).toLowerCase()}`);
  };

  const saveAsMeal = async (m: Meal) => {
    const items = itemsOf(m).map((e) => {
      const { food, portion } = foodFromEntry(e);
      return { food, portion, qty: e.servings };
    });
    const name = `${MEALS.find((x) => x.id === m)?.label} · ${label}`;
    await mutate((r) => r.saveSavedMeal({ id: makeId('meal'), ownerId: uid, name, items, createdAt: new Date().toISOString() }));
    flash(`Saved “${name}” to My Foods`);
  };

  return (
    <Screen
      title="Food"
      large
      contentStyle={active ? { paddingBottom: TAB_BAR_SPACE + RESUME_BAR_SPACE } : undefined}
      kicker={label === 'Today' ? 'Food log · Today' : `Food log · ${label}`}
      right={
        <Row gap={0}>
          <IconButton circle name="chevron-back" label="Previous day" onPress={() => setDate(addDays(date, -1))} />
          <IconButton circle name="chevron-forward" label="Next day" onPress={() => date < addDays(t, 7) && setDate(addDays(date, 1))} />
        </Row>
      }>
      <TotalsBar totals={totals} targets={targets} />
      {toast ? (
        <View style={styles.toast}>
          <Icon name="checkmark-circle" size={18} color={colors.green} />
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}

      {MEALS.map((m) => {
        const items = itemsOf(m.id);
        const mt = sumMacros(items);
        return (
          <View key={m.id} style={styles.group}>
            <Pressable onLongPress={() => items.length && setMenu(m.id)} delayLongPress={350} style={styles.mealHead} accessibilityHint="Long-press for meal options">
              <MealTile meal={m.id} size={44} />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text style={styles.mealName}>{m.label}</Text>
                <Text style={styles.mealMacros}>{items.length ? macroShort({ ...mt, fiberG: 0 }) : 'Nothing logged'}</Text>
              </View>
              {items.length ? (
                <Pressable onPress={() => setMenu(m.id)} style={styles.more} accessibilityLabel={`${m.label} options`}>
                  <Icon name="ellipsis-horizontal" size={20} color={colors.textDim} />
                </Pressable>
              ) : null}
            </Pressable>
            {items.map((e) => (
              <EntryRow key={e.id} e={e} onPress={() => router.push(`/food-add?entry=${e.id}`)} />
            ))}
            <Pressable onPress={() => router.push(`/food-add?meal=${m.id}&date=${date}`)} style={({ pressed }) => [styles.add, pressed && { opacity: 0.6 }]} accessibilityRole="button" accessibilityLabel={`Add food to ${m.label}`}>
              <Icon name="add-circle" size={20} color={colors.red} />
              <Text style={styles.addText}>Add food</Text>
            </Pressable>
          </View>
        );
      })}


      <ActionSheet
        visible={!!menu}
        onClose={() => setMenu(null)}
        title={MEALS.find((x) => x.id === menu)?.label}
        actions={
          menu
            ? [
                ...(date !== t ? [{ label: 'Copy to Today', icon: 'copy-outline' as const, onPress: () => copyTo(menu, t) }] : []),
                { label: 'Copy to Tomorrow', icon: 'arrow-redo-outline' as const, onPress: () => copyTo(menu, addDays(t, 1)) },
                { label: 'Save as meal', icon: 'bookmark-outline' as const, onPress: () => saveAsMeal(menu) },
                { label: 'Add food', icon: 'add' as const, onPress: () => router.push(`/food-add?meal=${menu}&date=${date}`) },
                { label: 'Delete meal', icon: 'trash-outline' as const, destructive: true, onPress: () => setTimeout(() => setConfirm(menu), 50) },
              ]
            : []
        }
      />
      <Dialog
        visible={!!confirm}
        onClose={() => setConfirm(null)}
        title={`Delete ${MEALS.find((x) => x.id === confirm)?.label.toLowerCase()}?`}
        message="All items in this meal are removed from the log."
        buttons={[
          {
            label: 'Delete',
            style: 'destructive',
            onPress: async () => {
              const ids = confirm ? itemsOf(confirm).map((e) => e.id) : [];
              await mutate(async (r) => {
                for (const id of ids) await r.removeFoodEntry(id);
              });
            },
          },
          { label: 'Cancel', style: 'cancel' },
        ]}
      />
    </Screen>
  );
}

function EntryRow({ e, onPress }: { e: FoodEntry; onPress: () => void }) {
  const kcal = Math.round(e.kcal * e.servings);
  const amount = e.portion === 'g' ? `${fmtQty(e.servings)} g` : `${e.servings !== 1 ? `${fmtQty(e.servings)} × ` : ''}${e.portion ?? '1 serving'}`;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.item, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityLabel={`Edit ${e.name}`}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={styles.itemName} numberOfLines={2}>
          {e.name}
        </Text>
        <Text style={styles.itemMeta} numberOfLines={1}>
          {[cleanBrand(e.brand), amount].filter(Boolean).join(' · ')}
        </Text>
        <Text style={styles.itemMacros}>
          {Math.round(e.proteinG * e.servings)}P · {Math.round(e.fatG * e.servings)}F · {Math.round(e.carbsG * e.servings)}C
        </Text>
      </View>
      <Text style={styles.itemKcal}>{kcal}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: colors.cardBorder, paddingHorizontal: 16 },
  mealHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 14 },
  mealName: { color: colors.text, fontSize: 18, ...F.semibold },
  mealMacros: { color: colors.textDim, fontSize: 13, ...F.semibold, fontVariant: ['tabular-nums'] },
  more: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  itemName: { color: colors.text, fontSize: 15, ...F.medium },
  itemMeta: { color: colors.textDim, fontSize: 13, ...F.regular },
  itemMacros: { color: colors.textMuted, fontSize: 12, ...F.semibold, fontVariant: ['tabular-nums'] },
  itemKcal: { color: colors.text, fontSize: 16, ...F.bold, fontVariant: ['tabular-nums'] },
  add: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  addText: { color: colors.text, fontSize: 15, ...F.semibold },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'center', paddingHorizontal: 16, height: 40, borderRadius: 20, backgroundColor: colors.fill, borderWidth: 1, borderColor: colors.cardBorder },
  toastText: { color: colors.text, fontSize: 14, ...F.semibold },
});
