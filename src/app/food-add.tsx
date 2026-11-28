import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Field, Icon, Row, Screen, Segmented, Txt } from '@/components/ui';
import type { Food, Meal } from '@/data';
import { foodProvider } from '@/data/food';
import { today } from '@/lib/dates';
import { uid as makeId } from '@/lib/format';
import { mutate, useUserId } from '@/state';
import { colors, font, fontFamily, radius, spacing, outline } from '@/theme';

/** Add food: search via FoodProvider, or quick-add raw macros. */
export default function FoodAdd() {
  const params = useLocalSearchParams<{ meal?: Meal; date?: string }>();
  const uid = useUserId();
  const [meal, setMeal] = useState<Meal>(params.meal ?? 'snacks');
  const date = params.date ?? today();
  const [tab, setTab] = useState<'search' | 'quick'>('search');

  const add = async (f: { name: string; kcal: number; proteinG: number; carbsG: number; fatG: number; foodId?: string }, servings = 1) => {
    await mutate((r) => r.addFoodEntry({ id: makeId('fe'), clientId: uid, date, meal, servings, ...f }));
    router.back();
  };

  return (
    <Screen stackTitle="Add food">
      <Segmented
        value={meal}
        onChange={setMeal}
        options={[
          { value: 'breakfast', label: 'Bfast' },
          { value: 'lunch', label: 'Lunch' },
          { value: 'dinner', label: 'Dinner' },
          { value: 'snacks', label: 'Snack' },
        ]}
      />
      <Segmented value={tab} onChange={setTab} options={[{ value: 'search', label: 'Search' }, { value: 'quick', label: 'Quick add' }]} />
      {tab === 'search' ? <Search onAdd={add} /> : <QuickAdd onAdd={add} />}
    </Screen>
  );
}

function Search({ onAdd }: { onAdd: (f: Food & { foodId?: string }, servings: number) => void }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Food[]>([]);
  const [selected, setSelected] = useState<Food | null>(null);
  const [servings, setServings] = useState(1);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    const h = setTimeout(() => {
      foodProvider
        .search(q)
        .then((r) => alive && (setResults(r), setError('')))
        .catch((e: Error) => alive && setError(e.message));
    }, 200);
    return () => {
      alive = false;
      clearTimeout(h);
    };
  }, [q]);

  return (
    <View style={{ gap: spacing.md }}>
      <Field value={q} onChangeText={setQ} placeholder="Search foods (e.g. chicken, oats)" autoFocus />
      <Txt v="caption">Source: {foodProvider.id === 'mock' ? 'built-in food list (FatSecret / Edamam coming)' : foodProvider.id}</Txt>
      {error ? <Txt v="small" color={colors.red}>{error}</Txt> : null}
      {results.map((f) => {
        const on = selected?.id === f.id;
        return (
          <Card key={f.id} onPress={() => (setSelected(on ? null : f), setServings(1))} accent={on} style={{ gap: spacing.sm }}>
            <Row>
              <View style={{ flex: 1 }}>
                <Txt v="h3">{f.name}</Txt>
                <Txt v="small">
                  {f.servingLabel} · {f.proteinG}P {f.carbsG}C {f.fatG}F
                </Txt>
              </View>
              <Txt v="h3">{f.kcal}</Txt>
              <Icon name={on ? 'chevron-up' : 'add-circle-outline'} size={22} color={on ? colors.textDim : colors.text} />
            </Row>
            {on ? (
              <Row style={{ justifyContent: 'space-between' }}>
                <Row gap={spacing.sm}>
                  {[0.5, 1, 1.5, 2, 3].map((s) => (
                    <Pressable key={s} onPress={() => setServings(s)} style={[styles.chip, servings === s && styles.chipOn]}>
                      <Text style={[styles.chipText, servings === s && styles.chipTextOn]}>×{s}</Text>
                    </Pressable>
                  ))}
                </Row>
                <Button small label={`Add ${Math.round(f.kcal * servings)}`} onPress={() => onAdd({ ...f, foodId: f.id }, servings)} />
              </Row>
            ) : null}
          </Card>
        );
      })}
    </View>
  );
}

function QuickAdd({ onAdd }: { onAdd: (f: { name: string; kcal: number; proteinG: number; carbsG: number; fatG: number }) => void }) {
  const [name, setName] = useState('');
  const [p, setP] = useState('');
  const [c, setC] = useState('');
  const [f, setF] = useState('');
  const [kcal, setKcal] = useState('');
  const n = (s: string) => parseFloat(s.replace(',', '.')) || 0;
  const calc = Math.round(n(p) * 4 + n(c) * 4 + n(f) * 9);
  const finalKcal = kcal ? n(kcal) : calc;

  return (
    <View style={{ gap: spacing.md }}>
      <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Post-run smoothie" />
      <Row gap={spacing.sm}>
        <Field label="Protein g" value={p} onChangeText={setP} keyboardType="decimal-pad" style={{ flex: 1 }} />
        <Field label="Carbs g" value={c} onChangeText={setC} keyboardType="decimal-pad" style={{ flex: 1 }} />
        <Field label="Fat g" value={f} onChangeText={setF} keyboardType="decimal-pad" style={{ flex: 1 }} />
      </Row>
      <Field label={`Calories (auto: ${calc})`} value={kcal} onChangeText={setKcal} keyboardType="number-pad" placeholder={String(calc)} />
      <Button label={`Quick add ${finalKcal} kcal`} disabled={finalKcal <= 0} onPress={() => onAdd({ name: name || 'Quick add', kcal: finalKcal, proteinG: n(p), carbsG: n(c), fatG: n(f) })} />
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { paddingVertical: 6, paddingHorizontal: 11, borderRadius: radius.pill, backgroundColor: colors.fill, ...outline },
  chipOn: { backgroundColor: colors.text },
  chipText: { color: colors.text, fontWeight: font.medium, fontSize: 13, fontFamily },
  chipTextOn: { color: colors.bg },
});
