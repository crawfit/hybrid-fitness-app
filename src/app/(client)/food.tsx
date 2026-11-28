import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { MacroRings } from '@/components/charts';
import { Card, Divider, Icon, IconButton, Loading, Row, Screen, Section, Txt } from '@/components/ui';
import type { Meal } from '@/data';
import { addDays, relativeDay, today } from '@/lib/dates';
import { sumMacros } from '@/lib/scoring';
import { mutate, useQuery, useUserId } from '@/state';
import { colors, spacing } from '@/theme';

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
      title="FOOD"
      subtitle="Macro targets set by your coach"
      right={
        <Row gap={0}>
          <IconButton name="chevron-back" onPress={() => setDate(addDays(date, -1))} />
          <Txt v="h3" style={{ minWidth: 84, textAlign: 'center' }}>{relativeDay(date, t)}</Txt>
          <IconButton name="chevron-forward" onPress={() => date < t && setDate(addDays(date, 1))} color={date < t ? colors.text : colors.textMuted} />
        </Row>
      }>
      <Card>
        <MacroRings totals={totals} targets={targets} />
        <Divider />
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="small">Daily totals</Txt>
          <Txt v="h3" color={remaining >= 0 ? colors.text : colors.amber}>
            {remaining >= 0 ? `${remaining} kcal left` : `${-remaining} kcal over`}
          </Txt>
        </Row>
      </Card>

      {MEALS.map((m) => {
        const items = data.entries.filter((e) => e.meal === m.id);
        const mt = sumMacros(items);
        return (
          <Section key={m.id} title={`${m.label} · ${Math.round(mt.kcal)} kcal`} action="+ Add" onAction={() => router.push(`/food-add?meal=${m.id}&date=${date}`)}>
            <Card style={{ gap: spacing.sm }}>
              {items.length === 0 ? (
                <Pressable onPress={() => router.push(`/food-add?meal=${m.id}&date=${date}`)}>
                  <Row>
                    <Icon name="add-circle" color={colors.red} />
                    <Txt v="small">Nothing logged yet</Txt>
                  </Row>
                </Pressable>
              ) : (
                items.map((e) => (
                  <Row key={e.id}>
                    <View style={{ flex: 1 }}>
                      <Txt v="h3">
                        {e.name}
                        {e.servings !== 1 ? ` ×${e.servings}` : ''}
                      </Txt>
                      <Txt v="small">
                        {Math.round(e.proteinG * e.servings)}P · {Math.round(e.carbsG * e.servings)}C · {Math.round(e.fatG * e.servings)}F
                      </Txt>
                    </View>
                    <Txt v="h3">{Math.round(e.kcal * e.servings)}</Txt>
                    <IconButton name="close" size={18} color={colors.textMuted} onPress={() => mutate((r) => r.removeFoodEntry(e.id))} />
                  </Row>
                ))
              )}
            </Card>
          </Section>
        );
      })}
    </Screen>
  );
}
