import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { FoodItem, FoodPortion, Nutrients } from '@/data';
import { cleanBrand, fmtQty, macroShort, nutrientsFor, portionText } from '@/data/food';
import { colors, F, hairline, radius, spacing } from '@/theme';
import { Icon } from '../ui';

const MACROS = [
  { key: 'kcal', label: 'Calories', color: colors.kcal, unit: '' },
  { key: 'proteinG', label: 'Protein', color: colors.protein, unit: 'g' },
  { key: 'carbsG', label: 'Carbs', color: colors.carbs, unit: 'g' },
  { key: 'fatG', label: 'Fat', color: colors.fat, unit: 'g' },
] as const;

/** Live 4-up day bar: eaten / target with a progress bar each, plus calories remaining. */
export function TotalsBar({ totals, targets }: { totals: Nutrients; targets: Nutrients }) {
  const left = Math.round(targets.kcal - totals.kcal);
  return (
    <View style={styles.totals} accessibilityLabel="Daily totals">
      <View style={styles.totalsRow}>
        {MACROS.map((m) => {
          const eaten = totals[m.key];
          const target = targets[m.key];
          const over = eaten > target * 1.02;
          return (
            <View key={m.key} style={styles.totalCol}>
              <Text style={styles.totalLabel}>{m.label}</Text>
              <Text style={styles.totalValue} numberOfLines={1} adjustsFontSizeToFit>
                {Math.round(eaten).toLocaleString('en-US')}
                <Text style={styles.totalTarget}>
                  /{Math.round(target).toLocaleString('en-US')}
                  {m.unit}
                </Text>
              </Text>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${Math.min(1, target ? eaten / target : 0) * 100}%`, backgroundColor: over ? colors.amber : m.color }]} />
              </View>
            </View>
          );
        })}
      </View>
      <Text style={styles.remaining}>
        <Text style={[styles.remainingNum, left < 0 && { color: colors.amber }]}>{Math.abs(left).toLocaleString('en-US')}</Text> Cal {left >= 0 ? 'remaining' : 'over'}
      </Text>
    </View>
  );
}

/** Search / list row: name, brand · portion, "204 Cal · 33P · 7F · 0C" and a + button. */
export function FoodRow({
  food,
  portion,
  qty = 1,
  onPress,
  onAdd,
  right,
  meta,
  divider,
}: {
  divider?: boolean;
  food: FoodItem;
  portion: FoodPortion;
  qty?: number;
  onPress: () => void;
  onAdd?: () => void;
  right?: React.ReactNode;
  meta?: string;
}) {
  const n = nutrientsFor(food, portion, qty);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, divider && styles.rowDivider, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityLabel={`${food.name} details`}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={styles.rowName} numberOfLines={2}>
          {food.name}
        </Text>
        <Text style={styles.rowMeta} numberOfLines={1}>
          {[meta, cleanBrand(food.brand), portionText(portion, qty)].filter(Boolean).join(' · ')}
        </Text>
        <Text style={styles.rowMacros}>{macroShort(n)}</Text>
      </View>
      {right}
      {onAdd ? (
        <Pressable onPress={onAdd} style={({ pressed }) => [styles.plus, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityLabel={`Add ${food.name} to plate`}>
          <Icon name="add" size={22} color={colors.text} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

export function SectionLabel({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {right}
    </View>
  );
}

/** − [value] + stepper with a numeric keypad field in the middle. */
export function QtyStepper({ value, onChange, step, unit }: { value: number; onChange: (v: number) => void; step: number; unit?: string }) {
  return (
    <View style={styles.stepper}>
      <Pressable onPress={() => onChange(Math.max(step, +(value - step).toFixed(2)))} style={styles.stepBtn} accessibilityLabel="Decrease quantity">
        <Icon name="remove" size={22} color={colors.text} />
      </Pressable>
      <View style={styles.stepMid}>
        <TextInput
          value={fmtQty(value)}
          onChangeText={(t) => {
            const v = parseFloat(t.replace(',', '.'));
            onChange(Number.isFinite(v) && v > 0 ? v : 0);
          }}
          keyboardType="decimal-pad"
          selectTextOnFocus
          style={styles.stepInput}
          accessibilityLabel="Quantity"
        />
        {unit ? <Text style={styles.stepUnit}>{unit}</Text> : null}
      </View>
      <Pressable onPress={() => onChange(+(value + step).toFixed(2))} style={styles.stepBtn} accessibilityLabel="Increase quantity">
        <Icon name="add" size={22} color={colors.text} />
      </Pressable>
    </View>
  );
}

/** react-native-web draws a focus ring on inputs; the field's own box is the affordance here. */
const noOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {};

const styles = StyleSheet.create({
  rowDivider: { borderTopWidth: hairline, borderTopColor: colors.hairline },
  totals: { backgroundColor: colors.card, borderRadius: 16, padding: 16, gap: 12 },
  totalsRow: { flexDirection: 'row', gap: 12 },
  totalCol: { flex: 1, minWidth: 0, gap: 5 },
  totalLabel: { color: colors.textDim, fontSize: 12, ...F.semibold },
  totalValue: { color: colors.text, fontSize: 17, ...F.semibold, fontVariant: ['tabular-nums'] },
  totalTarget: { color: colors.textMuted, fontSize: 12, ...F.medium },
  track: { height: 5, borderRadius: 3, backgroundColor: colors.fill, overflow: 'hidden' },
  fill: { height: 5, borderRadius: 3 },
  remaining: { color: colors.textDim, fontSize: 13, ...F.medium },
  remainingNum: { color: colors.text, ...F.semibold, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 12, minHeight: 64 },
  rowName: { color: colors.text, fontSize: 16, ...F.semibold },
  rowMeta: { color: colors.textDim, fontSize: 13, ...F.regular },
  rowMacros: { color: colors.textDim, fontSize: 12, ...F.semibold, fontVariant: ['tabular-nums'] },
  plus: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: spacing.lg, paddingBottom: 4 },
  sectionTitle: { color: colors.textDim, fontSize: 12, ...F.semibold },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepBtn: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  stepMid: { flex: 1, height: 52, borderRadius: radius.md, backgroundColor: colors.fill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  stepInput: { minWidth: 60, color: colors.text, fontSize: 17, ...F.semibold, textAlign: 'center', fontVariant: ['tabular-nums'], padding: 0, ...noOutline },
  stepUnit: { color: colors.textDim, fontSize: 16, ...F.medium },
});
