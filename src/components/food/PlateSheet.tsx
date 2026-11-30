import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Meal, Nutrients } from '@/data';
import { addNutrients, fmtQty, macroShort, nutrientsFor, portionText, ZERO } from '@/data/food';
import { removeFromPlate, updatePlateItem, type PlateItem } from '@/state/plate';
import { colors, F, spacing } from '@/theme';
import { Sheet } from '../sheets';
import { Button, Icon, Segmented } from '../ui';

export const MEAL_OPTIONS: { value: Meal; label: string }[] = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snacks', label: 'Snacks' },
];

/** Compact 4-up meal picker (fits "Breakfast" at 360 px, unlike the generic Segmented). */
export function MealPicker({ value, onChange }: { value: Meal; onChange: (m: Meal) => void }) {
  return (
    <View style={styles.meals} accessibilityRole="radiogroup">
      {MEAL_OPTIONS.map((m) => {
        const on = m.value === value;
        return (
          <Pressable key={m.value} onPress={() => onChange(m.value)} style={[styles.mealChip, on && styles.mealChipOn]} accessibilityRole="radio" accessibilityState={{ checked: on }}>
            <Text style={[styles.mealText, on && { color: colors.red }]} numberOfLines={1}>
              {m.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * "Your Plate" review tray: edit servings, remove items, Plate | Day totals toggle,
 * then one "Log foods" into the chosen meal.
 */
export function PlateSheet({
  visible,
  items,
  meal,
  onMeal,
  dayTotals,
  targets,
  onLog,
  onSaveMeal,
  onClose,
}: {
  visible: boolean;
  items: PlateItem[];
  meal: Meal;
  onMeal: (m: Meal) => void;
  dayTotals: Nutrients;
  targets: Nutrients;
  onLog: () => void;
  onSaveMeal: () => void;
  onClose: () => void;
}) {
  const [view, setView] = useState<'plate' | 'day'>('plate');
  const plate = items.reduce((t, i) => addNutrients(t, nutrientsFor(i.food, i.portion, i.qty)), ZERO);
  const shown = view === 'plate' ? plate : addNutrients(dayTotals, plate);
  const step = (i: PlateItem) => (i.portion.label === 'g' ? 10 : 0.5);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Your Plate"
      subtitle={`${items.length} item${items.length === 1 ? '' : 's'}`}
      maxHeight="90%"
      footer={
        <View style={{ gap: spacing.sm }}>
          <MealPicker value={meal} onChange={onMeal} />
          <Button label={`Log foods to ${MEAL_OPTIONS.find((m) => m.value === meal)?.label}`} icon="checkmark" disabled={!items.length} onPress={onLog} />
        </View>
      }>
      <Segmented underline value={view} onChange={setView} options={[{ value: 'plate', label: 'Plate' }, { value: 'day', label: 'Day totals' }]} />
      <View style={styles.totals}>
        {(
          [
            ['Calories', shown.kcal, targets.kcal, ''],
            ['Protein', shown.proteinG, targets.proteinG, 'g'],
            ['Carbs', shown.carbsG, targets.carbsG, 'g'],
            ['Fat', shown.fatG, targets.fatG, 'g'],
          ] as const
        ).map(([label, v, t, u]) => (
          <View key={label} style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.tLabel}>{label}</Text>
            <Text style={styles.tValue}>
              {Math.round(v)}
              {u}
            </Text>
            {view === 'day' ? <Text style={styles.tOf}>of {Math.round(t)}</Text> : null}
          </View>
        ))}
      </View>

      {items.map((i) => (
        <View key={i.key} style={styles.item}>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text style={styles.name} numberOfLines={2}>
              {i.food.name}
            </Text>
            <Text style={styles.meta} numberOfLines={1}>
              {portionText(i.portion, i.qty)}
            </Text>
            <Text style={styles.macros}>{macroShort(nutrientsFor(i.food, i.portion, i.qty))}</Text>
          </View>
          <View style={styles.mini}>
            <Pressable onPress={() => updatePlateItem(i.key, { qty: Math.max(step(i), +(i.qty - step(i)).toFixed(2)) })} style={styles.miniBtn} accessibilityLabel={`Less ${i.food.name}`}>
              <Icon name="remove" size={18} color={colors.text} />
            </Pressable>
            <Text style={styles.miniQty}>{fmtQty(i.qty)}</Text>
            <Pressable onPress={() => updatePlateItem(i.key, { qty: +(i.qty + step(i)).toFixed(2) })} style={styles.miniBtn} accessibilityLabel={`More ${i.food.name}`}>
              <Icon name="add" size={18} color={colors.text} />
            </Pressable>
          </View>
          <Pressable onPress={() => removeFromPlate(i.key)} style={styles.remove} accessibilityLabel={`Remove ${i.food.name}`}>
            <Icon name="close" size={18} color={colors.textMuted} />
          </Pressable>
        </View>
      ))}
      {items.length > 1 ? (
        <Pressable onPress={onSaveMeal} style={styles.saveMeal} accessibilityRole="button">
          <Icon name="bookmark-outline" size={16} color={colors.textDim} />
          <Text style={styles.saveMealText}>Save plate as a meal</Text>
        </Pressable>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  meals: { flexDirection: 'row', gap: 6 },
  mealChip: { flex: 1, minWidth: 0, height: 40, borderRadius: 999, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  mealChipOn: { borderColor: colors.red, borderWidth: 1.5, backgroundColor: colors.redSoft },
  mealText: { color: colors.textDim, fontSize: 13, ...F.semibold },
  totals: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.md },
  tLabel: { color: colors.textDim, fontSize: 11, ...F.semibold, letterSpacing: 0.8, textTransform: 'uppercase' },
  tValue: { color: colors.text, fontSize: 18, ...F.bold, fontVariant: ['tabular-nums'] },
  tOf: { color: colors.textMuted, fontSize: 12, ...F.medium, fontVariant: ['tabular-nums'] },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  name: { color: colors.text, fontSize: 15, ...F.semibold },
  meta: { color: colors.textDim, fontSize: 13, ...F.regular },
  macros: { color: colors.textDim, fontSize: 12, ...F.semibold, fontVariant: ['tabular-nums'] },
  mini: { flexDirection: 'row', alignItems: 'center' },
  miniBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  miniQty: { minWidth: 30, textAlign: 'center', color: colors.text, fontSize: 15, ...F.bold, fontVariant: ['tabular-nums'] },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  saveMeal: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 44, marginTop: spacing.sm },
  saveMealText: { color: colors.textDim, fontSize: 14, ...F.semibold },
});
