import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { FoodItem, FoodPortion } from '@/data';
import { cleanBrand, fmtQty, nutrientsFor, portionsFor } from '@/data/food';
import { colors, F, logColors, radius, spacing } from '@/theme';
import { Sheet } from '../sheets';
import { Button, Icon } from '../ui';
import { QtyStepper } from './FoodBits';

/**
 * Food detail: serving picker (human units + 100 g + grams), quantity stepper / keypad,
 * live calories + macro preview and a favourite star. `mode="edit"` edits a logged entry.
 */
export function FoodDetailSheet({
  food,
  initial,
  mode = 'add',
  favorite,
  onToggleFavorite,
  onAdd,
  onDelete,
  onClose,
}: {
  food: FoodItem | null;
  initial?: { portion: FoodPortion; qty: number };
  mode?: 'add' | 'edit';
  favorite: boolean;
  onToggleFavorite: () => void;
  onAdd: (portion: FoodPortion, qty: number) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const options = food ? portionsFor(food) : [];
  const [portion, setPortion] = useState<FoodPortion | null>(null);
  const [qty, setQty] = useState(1);
  useEffect(() => {
    if (!food) return;
    const p = initial?.portion ?? options[0];
    setPortion(options.find((o) => o.label === p.label && o.grams === p.grams) ?? p);
    setQty(initial?.qty ?? (p.label === 'g' ? 100 : 1));
  }, [food?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!food || !portion) return <Sheet visible={false} onClose={onClose}>{null}</Sheet>;
  const n = nutrientsFor(food, portion, qty);
  const isGram = portion.label === 'g';
  const pick = (p: FoodPortion) => {
    // keep the same amount of food when switching between grams and a unit
    if (p.label === 'g' && !isGram) setQty(Math.round(portion.grams * qty));
    else if (p.label !== 'g' && isGram) setQty(1);
    setPortion(p);
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      maxHeight="92%"
      footer={
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          {mode === 'edit' && onDelete ? <Button variant="secondary" label="Delete" icon="trash-outline" onPress={onDelete} style={{ flex: 1 }} /> : null}
          <Button label={mode === 'edit' ? 'Save' : 'Add to plate'} icon={mode === 'edit' ? 'checkmark' : 'add'} disabled={qty <= 0} onPress={() => onAdd(portion, qty)} style={{ flex: 2 }} />
        </View>
      }>
      <View style={styles.head}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text style={styles.name}>{food.name}</Text>
          <Text style={styles.meta}>{[cleanBrand(food.brand), sourceLabel(food)].filter(Boolean).join(' · ')}</Text>
        </View>
        <Pressable onPress={onToggleFavorite} style={styles.star} accessibilityRole="button" accessibilityLabel={favorite ? 'Remove from favorites' : 'Add to favorites'} accessibilityState={{ selected: favorite }}>
          <Icon name={favorite ? 'star' : 'star-outline'} size={24} color={favorite ? logColors.pr : colors.textDim} />
        </Pressable>
      </View>

      <View style={styles.preview}>
        <View style={{ alignItems: 'center' }}>
          <Text style={styles.kcal}>{Math.round(n.kcal)}</Text>
          <Text style={styles.kcalLabel}>Calories</Text>
        </View>
        <View style={styles.macroGrid}>
          <Macro label="Protein" value={n.proteinG} color={colors.protein} />
          <Macro label="Fat" value={n.fatG} color={colors.fat} />
          <Macro label="Carbs" value={n.carbsG} color={colors.carbs} />
          <Macro label="Fiber" value={n.fiberG ?? 0} color={colors.textDim} />
        </View>
      </View>

      <Text style={styles.label}>Serving</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }} style={{ marginHorizontal: -4, paddingHorizontal: 4 }}>
        {options.map((o) => {
          const on = o.label === portion.label && o.grams === portion.grams;
          return (
            <Pressable key={`${o.label}-${o.grams}`} onPress={() => pick(o)} style={[styles.chip, on && styles.chipOn]} accessibilityRole="radio" accessibilityState={{ checked: on }}>
              <Text style={[styles.chipText, on && { color: colors.text }]}>{o.label === 'g' ? 'grams' : o.label}</Text>
              {o.label !== 'g' && o.label !== '100 g' ? <Text style={styles.chipSub}>{Math.round(o.grams)} g</Text> : null}
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={styles.label}>Quantity</Text>
      <QtyStepper value={qty} onChange={setQty} step={isGram ? 10 : 0.5} unit={isGram ? 'g' : 'servings'} />
      {!isGram ? (
        <Text style={styles.hint}>
          {fmtQty(qty)} × {portion.label} · {Math.round(portion.grams * qty)} g
        </Text>
      ) : null}
    </Sheet>
  );
}

function sourceLabel(f: FoodItem) {
  return f.source === 'usda' ? 'Common food · USDA' : f.source === 'off' ? 'Open Food Facts' : f.source === 'custom' ? 'My food' : 'Quick add';
}

function Macro({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={styles.macro}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={styles.macroLabel}>{label}</Text>
      <Text style={styles.macroValue}>{Math.round(value * 10) / 10}g</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  name: { color: colors.text, fontSize: 20, lineHeight: 26, ...F.bold },
  meta: { color: colors.textDim, fontSize: 13, ...F.medium },
  star: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginTop: -6, marginRight: -8 },
  preview: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, backgroundColor: colors.bg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.cardBorder, padding: spacing.lg, marginTop: spacing.md },
  kcal: { color: colors.text, fontSize: 36, ...F.extrabold, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  kcalLabel: { color: colors.textDim, fontSize: 12, ...F.medium },
  macroGrid: { flex: 1, gap: 6 },
  macro: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  macroLabel: { flex: 1, color: colors.textDim, fontSize: 14, ...F.medium },
  macroValue: { color: colors.text, fontSize: 15, ...F.bold, fontVariant: ['tabular-nums'] },
  label: { color: colors.textDim, fontSize: 12, ...F.semibold, letterSpacing: 1.2, textTransform: 'uppercase', marginTop: spacing.lg, marginBottom: spacing.sm },
  chip: { minHeight: 44, paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  chipOn: { borderColor: colors.red, borderWidth: 1.5, backgroundColor: colors.redSoft },
  chipText: { color: colors.textDim, fontSize: 14, ...F.semibold },
  chipSub: { color: colors.textMuted, fontSize: 11, ...F.medium, fontVariant: ['tabular-nums'] },
  hint: { color: colors.textMuted, fontSize: 13, ...F.medium, marginTop: 6, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
