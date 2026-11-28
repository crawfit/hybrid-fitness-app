import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { MacroRings } from '@/components/charts';
import { MealTile } from '@/components/covers';
import { Card, Divider, Icon, IconButton, Loading, Row, Screen, Txt } from '@/components/ui';
import type { Meal } from '@/data';
import { addDays, relativeDay, today } from '@/lib/dates';
import { sumMacros } from '@/lib/scoring';
import { mutate, useQuery, useUserId } from '@/state';
import { colors, font, hairline, radius, spacing, F } from '@/theme';

const MEALS: { id: Meal; label: string }[] = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snacks', label: 'Snacks' },
];

export default function Food() {
  const uid = useUserId();
  const t = today();
  const [date, setDate] = useState(t);
  const { data } = useQuery(async (r) => ({ targets: await r.getMacroTargets(uid), entries: await r.listFoodEntries(uid, date, date) }), [uid, date]);
  if (!data) return <Loading />;
  const totals = sumMacros(data.entries);
  const targets = data.targets ?? { kcal: 2500, proteinG: 180, carbsG: 250, fatG: 80 };
  const remaining = Math.round(targets.kcal - totals.kcal);

  return (
    <Screen
      title="Food"
      subtitle={relativeDay(date, t) === 'Today' ? 'Targets set by your coach' : relativeDay(date, t)}
      right={
        <Row gap={0}>
          <IconButton circle name="chevron-back" label="Previous day" onPress={() => setDate(addDays(date, -1))} />
          <IconButton circle name="chevron-forward" label="Next day" onPress={() => date < t && setDate(addDays(date, 1))} color={date < t ? colors.text : colors.textMuted} />
        </Row>
      }>
      <Card>
        <MacroRings totals={totals} targets={targets} />
        <Divider />
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="small">Remaining</Txt>
          <Txt v="stat" style={{ fontSize: 18 }} color={colors.red}>
            {remaining >= 0 ? `${remaining} kcal` : `${-remaining} kcal over`}
          </Txt>
        </Row>
      </Card>

      {MEALS.map((m) => {
        const items = data.entries.filter((e) => e.meal === m.id);
        const mt = sumMacros(items);
        return (
          <View key={m.id} style={styles.group}>
              <Row gap={spacing.md} style={styles.mealHead}>
                <MealTile meal={m.id} size={46} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt v="title" style={{ fontSize: 19 }}>
                    {m.label}
                  </Txt>
                  <Txt v="small">
                    {Math.round(mt.proteinG)}P · {Math.round(mt.carbsG)}C · {Math.round(mt.fatG)}F
                  </Txt>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Txt v="stat" style={{ fontSize: 20 }}>
                    {Math.round(mt.kcal)}
                  </Txt>
                  <Txt v="statLabel">kcal</Txt>
                </View>
              </Row>
              {items.map((e) => (
                  <Row key={e.id} style={styles.item}>
                    <View style={{ flex: 1 }}>
                      <Txt v="body">
                        {e.name}
                        {e.servings !== 1 ? ` ×${e.servings}` : ''}
                      </Txt>
                      <Txt v="caption">
                        {Math.round(e.proteinG * e.servings)}P · {Math.round(e.carbsG * e.servings)}C · {Math.round(e.fatG * e.servings)}F
                      </Txt>
                    </View>
                    <Txt v="body">{Math.round(e.kcal * e.servings)}</Txt>
                    <IconButton name="close" size={16} color={colors.textMuted} onPress={() => mutate((r) => r.removeFoodEntry(e.id))} />
                  </Row>
                ))}
              <Pressable onPress={() => router.push(`/food-add?meal=${m.id}&date=${date}`)} style={({ pressed }) => [styles.add, pressed && { opacity: 0.6 }]}>
                <Icon name="add" size={18} color={colors.text} />
                <Txt v="body" style={{ ...F.medium }}>Add food</Txt>
              </Pressable>
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  mealHead: { paddingVertical: 14, borderBottomWidth: hairline, borderBottomColor: colors.hairline },
  group: { backgroundColor: colors.card, borderRadius: 18, paddingHorizontal: spacing.lg },
  item: { paddingVertical: 11, borderBottomWidth: hairline, borderBottomColor: colors.hairline },
  add: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 13 },
});
