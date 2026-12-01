import { router, Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarcodeCamera, CAMERA_SCANNING } from '@/components/food/BarcodeCamera';
import { FoodDetailSheet } from '@/components/food/FoodDetailSheet';
import { FoodRow, SectionLabel } from '@/components/food/FoodBits';
import { MealPicker, PlateSheet } from '@/components/food/PlateSheet';
import { Dialog, Sheet } from '@/components/sheets';
import { Button, Field, Icon, Loading, Row, Segmented } from '@/components/ui';
import type { FoodEntry, FoodItem, FoodPortion, Meal } from '@/data';
import {
  addNutrients,
  entryFrom,
  foodFromEntry,
  lookupBarcode,
  matchScore,
  nutrientsFor,
  OffError,
  searchBranded,
  searchCommonFoods,
  ZERO,
} from '@/data/food';
import { addDays, today } from '@/lib/dates';
import { uid as makeId } from '@/lib/format';
import { sumMacros } from '@/lib/scoring';
import { mutate, useQuery, useUserId } from '@/state';
import { addToPlate, clearPlate, usePlate } from '@/state/plate';
import { colors, F, hairline, radius, spacing } from '@/theme';

type Tab = 'search' | 'scan' | 'quick' | 'mine';
const MEAL_LABEL: Record<Meal, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snacks: 'Snacks' };
type Detail = { food: FoodItem; initial?: { portion: FoodPortion; qty: number }; entry?: FoodEntry };

/**
 * Add food (MacroFactor-style logger).
 *  Search   — History → Favorites / My Foods → Common foods (offline bundle) → Branded (Open Food Facts)
 *  Scan     — expo-camera barcode scan on iOS/Android; manual barcode entry on the web
 *  Quick Add — calories and/or P/C/F with a name
 *  My Foods — custom foods + saved meals
 * Everything lands on "Your Plate" first, then one "Log foods" writes it to the chosen meal.
 * The plate tray stays pinned with a direct Log button; leaving with an unlogged plate asks
 * to log or discard it, so nothing lingers silently (and nothing gets added twice).
 * /food-add?meal=&date=   ·   /food-add?entry=<id>  (edit a logged entry)
 */
export default function FoodAdd() {
  const params = useLocalSearchParams<{ meal?: Meal; date?: string; entry?: string }>();
  const uid = useUserId();
  const insets = useSafeAreaInsets();
  const date = params.date ?? today();
  const [meal, setMeal] = useState<Meal>(params.meal ?? 'snacks');
  const [tab, setTab] = useState<Tab>('search');
  const [detail, setDetail] = useState<Detail | null>(null);
  const [plateOpen, setPlateOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [saveMealOpen, setSaveMealOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState<{ barcode?: string; name?: string } | null>(null);
  const plate = usePlate();
  const [leaveAsk, setLeaveAsk] = useState<{ repeat: () => void } | null>(null);
  // Back / close with an unlogged plate → ask to log or discard it
  const allowLeave = usePreventRemove(plate.length > 0, ({ repeat }) => setLeaveAsk({ repeat }));
  const leave = () => {
    allowLeave();
    router.back();
  };

  const { data } = useQuery(
    async (r) => {
      const [targets, recent, favorites, custom, meals] = await Promise.all([
        r.getMacroTargets(uid),
        r.listFoodEntries(uid, addDays(today(), -45), addDays(today(), 7)),
        r.listFavoriteFoods(uid),
        r.listCustomFoods(uid),
        r.listSavedMeals(uid),
      ]);
      return { targets, recent, favorites, custom, meals };
    },
    [uid],
  );

  // edit mode: open the logged entry straight away
  const openedEntry = useRef(false);
  useEffect(() => {
    if (!data || !params.entry || openedEntry.current) return;
    const e = data.recent.find((x) => x.id === params.entry);
    if (!e) return;
    openedEntry.current = true;
    const { food, portion } = foodFromEntry(e);
    setMeal(e.meal);
    setDetail({ food, initial: { portion, qty: e.servings }, entry: e });
  }, [data, params.entry]);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 1600);
  };

  if (!data) return <Loading />;
  const favIds = new Set(data.favorites.map((f) => f.id));
  const targets = data.targets ?? { kcal: 2500, proteinG: 180, carbsG: 250, fatG: 80 };
  const dayTotals = { ...sumMacros(data.recent.filter((e) => e.date === date)), fiberG: 0 };

  // History: newest entry per food
  const history = (() => {
    const seen = new Set<string>();
    const out: { food: FoodItem; portion: FoodPortion; qty: number }[] = [];
    for (const e of [...data.recent].sort((a, b) => b.date.localeCompare(a.date))) {
      const key = e.foodId ?? e.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const { food, portion } = foodFromEntry(e);
      out.push({ food, portion, qty: e.servings });
    }
    return out;
  })();

  const quickAdd = (food: FoodItem, portion: FoodPortion = food.portions[0] ?? { label: '100 g', grams: 100 }, qty = 1) => {
    addToPlate(food, portion, qty);
    flash(`Added to plate · ${food.name}`);
  };

  const logPlate = async () => {
    const items = plate;
    await mutate(async (r) => {
      for (const i of items) await r.addFoodEntry(entryFrom({ id: makeId('fe'), clientId: uid, date, meal }, i.food, i.portion, i.qty));
    });
    clearPlate();
    setPlateOpen(false);
    setLeaveAsk(null);
    leave();
  };

  const toggleFavorite = (food: FoodItem) => mutate((r) => r.setFavoriteFood(uid, food, !favIds.has(food.id)));
  const plateTotals = plate.reduce((t, i) => addNutrients(t, nutrientsFor(i.food, i.portion, i.qty)), ZERO);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: params.entry ? 'Edit food' : 'Add food' }} />
      <View style={styles.top}>
        <MealPicker value={meal} onChange={setMeal} />
        <Segmented
          underline
          value={tab}
          onChange={setTab}
          options={[
            { value: 'search', label: 'Search' },
            { value: 'scan', label: 'Scan' },
            { value: 'quick', label: 'Quick add' },
            { value: 'mine', label: 'My foods' },
          ]}
        />
      </View>

      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: (plate.length ? 110 : 40) + insets.bottom }]} keyboardShouldPersistTaps="handled">
        {tab === 'search' ? (
          <SearchTab history={history} favorites={data.favorites} custom={data.custom} onOpen={(food, initial) => setDetail({ food, initial })} onAdd={quickAdd} />
        ) : tab === 'scan' ? (
          <ScanTab
            onFound={(food) => setDetail({ food })}
            onQuickAdd={() => setTab('quick')}
            onCreate={(barcode) => {
              setTab('mine');
              setCustomOpen({ barcode });
            }}
          />
        ) : tab === 'quick' ? (
          <QuickAddTab
            onAdd={(food) => {
              quickAdd(food);
              setTab('search');
            }}
          />
        ) : (
          <MyFoodsTab
            custom={data.custom}
            meals={data.meals}
            onOpen={(food) => setDetail({ food })}
            onAdd={quickAdd}
            onCreate={() => setCustomOpen({})}
            onAddMeal={(m) => {
              m.items.forEach((i) => addToPlate(i.food, i.portion, i.qty));
              flash(`Added ${m.name}`);
            }}
            onDeleteFood={(f) => mutate((r) => r.deleteCustomFood(f.id))}
            onDeleteMeal={(m) => mutate((r) => r.deleteSavedMeal(m.id))}
          />
        )}
      </ScrollView>

      {toast ? (
        <View style={[styles.toast, { bottom: (plate.length ? 96 : 24) + insets.bottom, pointerEvents: 'none' }]}>
          <Icon name="checkmark-circle" size={18} color={colors.green} />
          <Text style={styles.toastText} numberOfLines={1}>
            {toast}
          </Text>
        </View>
      ) : null}

      {plate.length && !plateOpen ? (
        <View style={[styles.tray, { paddingBottom: insets.bottom + spacing.md }]}>
          <View style={styles.trayBtn}>
            <Pressable onPress={() => setPlateOpen(true)} style={({ pressed }) => [styles.trayMain, pressed && { opacity: 0.8 }]} accessibilityRole="button" accessibilityLabel={`Your plate, ${plate.length} items`}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{plate.length}</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Row gap={4}>
                  <Text style={styles.trayTitle}>Your plate</Text>
                  <Icon name="chevron-up" size={14} color={colors.textDim} />
                </Row>
                <Text style={styles.traySub} numberOfLines={1}>
                  {Math.round(plateTotals.kcal)} Cal · {Math.round(plateTotals.proteinG)}P · {Math.round(plateTotals.fatG)}F · {Math.round(plateTotals.carbsG)}C
                </Text>
              </View>
            </Pressable>
            <Pressable onPress={logPlate} style={({ pressed }) => [styles.logBtn, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityLabel={`Log ${plate.length} foods to ${MEAL_LABEL[meal]}`}>
              <Icon name="checkmark" size={18} color={colors.text} />
              <Text style={styles.logText}>Log</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <Dialog
        visible={!!leaveAsk}
        onClose={() => setLeaveAsk(null)}
        title={`Log ${plate.length} food${plate.length === 1 ? '' : 's'} to ${MEAL_LABEL[meal]}?`}
        message="Your plate hasn’t been logged yet."
        buttons={[
          { label: `Log to ${MEAL_LABEL[meal]}`, style: 'primary', onPress: logPlate },
          {
            label: 'Discard plate',
            style: 'destructive',
            onPress: () => {
              const repeat = leaveAsk?.repeat;
              clearPlate();
              allowLeave();
              setLeaveAsk(null);
              if (repeat) repeat();
              else router.back();
            },
          },
          { label: 'Keep adding', style: 'cancel' },
        ]}
      />

      <FoodDetailSheet
        food={detail?.food ?? null}
        initial={detail?.initial}
        mode={detail?.entry ? 'edit' : 'add'}
        favorite={!!detail && favIds.has(detail.food.id)}
        onToggleFavorite={() => detail && toggleFavorite(detail.food)}
        onClose={() => {
          const wasEdit = !!detail?.entry;
          setDetail(null);
          if (wasEdit) leave();
        }}
        onDelete={
          detail?.entry
            ? async () => {
                await mutate((r) => r.removeFoodEntry(detail.entry!.id));
                setDetail(null);
                leave();
              }
            : undefined
        }
        onAdd={async (portion, qty) => {
          if (!detail) return;
          if (detail.entry) {
            const e = detail.entry;
            await mutate((r) => r.updateFoodEntry(entryFrom({ id: e.id, clientId: e.clientId, date: e.date, meal }, detail.food, portion, qty)));
            setDetail(null);
            leave();
            return;
          }
          addToPlate(detail.food, portion, qty);
          setDetail(null);
          flash(`Added to plate · ${detail.food.name}`);
        }}
      />

      <PlateSheet
        visible={plateOpen}
        items={plate}
        meal={meal}
        onMeal={setMeal}
        dayTotals={dayTotals}
        targets={targets}
        onLog={logPlate}
        onSaveMeal={() => {
          setPlateOpen(false);
          setTimeout(() => setSaveMealOpen(true), 50);
        }}
        onClose={() => setPlateOpen(false)}
      />

      <SaveMealSheet
        visible={saveMealOpen}
        onClose={() => setSaveMealOpen(false)}
        onSave={async (name) => {
          await mutate((r) => r.saveSavedMeal({ id: makeId('meal'), ownerId: uid, name, createdAt: new Date().toISOString(), items: plate.map(({ food, portion, qty }) => ({ food, portion, qty })) }));
          setSaveMealOpen(false);
          flash(`Saved meal “${name}”`);
        }}
      />

      <CustomFoodSheet
        initial={customOpen}
        onClose={() => setCustomOpen(null)}
        onSave={async (food) => {
          const saved = await mutate((r) => r.saveCustomFood(uid, food));
          setCustomOpen(null);
          setDetail({ food: saved });
        }}
      />
    </View>
  );
}

/** Rows grouped in one card, separated by hairlines (no per-row boxes). */
function RowGroup({ children }: { children: React.ReactNode }) {
  return <View style={styles.group}>{children}</View>;
}

// ---------------------------------------------------------------- search

function SearchTab({
  history,
  favorites,
  custom,
  onOpen,
  onAdd,
}: {
  history: { food: FoodItem; portion: FoodPortion; qty: number }[];
  favorites: FoodItem[];
  custom: FoodItem[];
  onOpen: (food: FoodItem, initial?: { portion: FoodPortion; qty: number }) => void;
  onAdd: (food: FoodItem, portion?: FoodPortion, qty?: number) => void;
}) {
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [branded, setBranded] = useState<{ status: 'idle' | 'loading' | 'done' | 'error'; items: FoodItem[]; message?: string }>({ status: 'idle', items: [] });

  useEffect(() => {
    const h = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(h);
  }, [q]);

  useEffect(() => {
    if (debounced.length < 2) return setBranded({ status: 'idle', items: [] });
    let alive = true;
    setBranded((b) => ({ ...b, status: 'loading' }));
    searchBranded(debounced)
      .then((items) => alive && setBranded({ status: 'done', items }))
      .catch((e: unknown) => alive && setBranded({ status: 'error', items: [], message: e instanceof OffError && e.kind === 'offline' ? 'Offline: branded foods need a connection. Common foods still work.' : 'Branded search is unavailable right now. Common foods still work.' }));
    return () => {
      alive = false;
    };
  }, [debounced]);

  const query = q.trim();
  const sections = useMemo(() => {
    if (!query) return null;
    const byScore = <T,>(list: T[], name: (x: T) => string) =>
      list
        .map((x) => ({ x, s: matchScore(query, name(x)) }))
        .filter((r) => r.s > 0)
        .sort((a, b) => b.s - a.s)
        .map((r) => r.x);
    const hist = byScore(history, (h) => `${h.food.name} ${h.food.brand ?? ''}`).slice(0, 5);
    const used = new Set(hist.map((h) => h.food.id));
    const mineAll = [...favorites, ...custom.filter((c) => !favorites.some((f) => f.id === c.id))];
    const mine = byScore(mineAll, (f) => `${f.name} ${f.brand ?? ''}`).filter((f) => !used.has(f.id)).slice(0, 5);
    mine.forEach((f) => used.add(f.id));
    const common = searchCommonFoods(query, 20).filter((f) => !used.has(f.id));
    return { hist, mine, common };
  }, [query, history, favorites, custom]);

  return (
    <View>
      <View style={styles.searchBox}>
        <Icon name="search" size={18} color={colors.textDim} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search foods or brands"
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Search foods"
        />
        {q ? (
          <Pressable onPress={() => setQ('')} style={styles.clear} accessibilityLabel="Clear search">
            <Icon name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {!sections ? (
        <>
          {favorites.length ? (
            <>
              <SectionLabel title="Favorites" />
              <View style={styles.chips}>
                {favorites.map((f) => (
                  <Pressable key={f.id} onPress={() => onOpen(f)} style={({ pressed }) => [styles.favChip, pressed && { opacity: 0.7 }]} accessibilityRole="button">
                    <Icon name="star-outline" size={14} color={colors.textDim} />
                    <Text style={styles.favText} numberOfLines={1}>
                      {f.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}
          <SectionLabel title="Recent" />
          {history.length === 0 ? <Text style={styles.muted}>Foods you log show up here.</Text> : null}
          {history.length ? <RowGroup>{history.slice(0, 15).map((h, i) => (
            <FoodRow divider={i > 0} key={h.food.id} food={h.food} portion={h.portion} qty={h.qty} onPress={() => onOpen(h.food, { portion: h.portion, qty: h.qty })} onAdd={() => onAdd(h.food, h.portion, h.qty)} />
          ))}</RowGroup> : null}
        </>
      ) : (
        <>
          {sections.hist.length ? (
            <>
              <SectionLabel title="History" />
              <RowGroup>{sections.hist.map((h, i) => (
                <FoodRow divider={i > 0} key={`h-${h.food.id}`} food={h.food} portion={h.portion} qty={h.qty} onPress={() => onOpen(h.food, { portion: h.portion, qty: h.qty })} onAdd={() => onAdd(h.food, h.portion, h.qty)} />
              ))}</RowGroup>
            </>
          ) : null}
          {sections.mine.length ? (
            <>
              <SectionLabel title="Favorites & my foods" />
              <RowGroup>{sections.mine.map((f, i) => (
                <FoodRow divider={i > 0} key={`m-${f.id}`} food={f} portion={f.portions[0] ?? { label: '100 g', grams: 100 }} onPress={() => onOpen(f)} onAdd={() => onAdd(f)} />
              ))}</RowGroup>
            </>
          ) : null}
          <SectionLabel title="Common foods" right={<Text style={styles.sourceTag}>USDA</Text>} />
          {sections.common.length === 0 ? <Text style={styles.muted}>No common foods match “{query}”.</Text> : null}
          {sections.common.length ? (
            <RowGroup>
              {sections.common.map((f, i) => (
                <FoodRow divider={i > 0} key={`c-${f.id}`} food={f} portion={f.portions[0] ?? { label: '100 g', grams: 100 }} onPress={() => onOpen(f)} onAdd={() => onAdd(f)} />
              ))}
            </RowGroup>
          ) : null}
          <SectionLabel title="Branded" right={<Text style={styles.sourceTag}>Open Food Facts</Text>} />
          {branded.status === 'loading' || (query.length >= 2 && debounced !== query) ? (
            <Row gap={spacing.sm} style={{ paddingVertical: spacing.md }}>
              <ActivityIndicator color={colors.textDim} />
              <Text style={styles.muted}>Searching branded foods…</Text>
            </Row>
          ) : branded.status === 'error' ? (
            <View style={styles.notice}>
              <Icon name="cloud-offline-outline" size={18} color={colors.textDim} />
              <Text style={[styles.muted, { flex: 1 }]}>{branded.message}</Text>
            </View>
          ) : branded.status === 'done' && branded.items.length === 0 ? (
            <Text style={styles.muted}>No branded results.</Text>
          ) : (
            <RowGroup>
              {branded.items.map((f, i) => (
                <FoodRow divider={i > 0} key={`b-${f.id}`} food={f} portion={f.portions[0] ?? { label: '100 g', grams: 100 }} onPress={() => onOpen(f)} onAdd={() => onAdd(f)} />
              ))}
            </RowGroup>
          )}
        </>
      )}
    </View>
  );
}

// ---------------------------------------------------------------- scan

function ScanTab({ onFound, onQuickAdd, onCreate }: { onFound: (f: FoodItem) => void; onQuickAdd: () => void; onCreate: (barcode: string) => void }) {
  const [code, setCode] = useState('');
  const [state, setState] = useState<{ status: 'idle' | 'loading' | 'notfound' | 'error'; code?: string; message?: string }>({ status: 'idle' });

  const look = async (raw: string) => {
    const c = raw.replace(/\D/g, '');
    if (c.length < 6) return setState({ status: 'error', message: 'Enter the 8–14 digit number under the barcode.' });
    setState({ status: 'loading', code: c });
    try {
      const food = await lookupBarcode(c);
      if (food) {
        setState({ status: 'idle' });
        onFound(food);
      } else setState({ status: 'notfound', code: c });
    } catch (e) {
      setState({ status: 'error', code: c, message: e instanceof OffError && e.kind === 'offline' ? 'You appear to be offline. Try again when connected.' : 'Barcode lookup is unavailable right now.' });
    }
  };

  return (
    <View style={{ gap: spacing.md, paddingTop: spacing.md }}>
      {CAMERA_SCANNING ? <BarcodeCamera paused={state.status === 'loading'} onScanned={look} /> : null}
      <Text style={styles.muted}>{CAMERA_SCANNING ? 'Point the camera at a barcode, or type the number.' : 'Type the number printed under the barcode (camera scanning is in the phone app).'}</Text>
      <View style={styles.searchBox}>
        <Icon name="barcode-outline" size={20} color={colors.textDim} />
        <TextInput
          value={code}
          onChangeText={setCode}
          placeholder="e.g. 3017624010701"
          placeholderTextColor={colors.textMuted}
          keyboardType="number-pad"
          style={styles.searchInput}
          onSubmitEditing={() => look(code)}
          accessibilityLabel="Barcode number"
        />
      </View>
      <Button variant="inverse" label="Look up barcode" icon="search" onPress={() => look(code)} disabled={state.status === 'loading'} />
      {state.status === 'loading' ? (
        <Row gap={spacing.sm}>
          <ActivityIndicator color={colors.textDim} />
          <Text style={styles.muted}>Looking up {state.code}…</Text>
        </Row>
      ) : null}
      {state.status === 'error' ? (
        <View style={styles.notice}>
          <Icon name="alert-circle-outline" size={18} color={colors.textDim} />
          <Text style={[styles.muted, { flex: 1 }]}>{state.message}</Text>
        </View>
      ) : null}
      {state.status === 'notfound' ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Not found</Text>
          <Text style={styles.muted}>Open Food Facts doesn’t know barcode {state.code} yet.</Text>
          <Row gap={spacing.sm}>
            <Button variant="secondary" label="Quick add" onPress={onQuickAdd} style={{ flex: 1 }} />
            <Button label="Create food" onPress={() => onCreate(state.code!)} style={{ flex: 1 }} />
          </Row>
        </View>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------- quick add

function QuickAddTab({ onAdd }: { onAdd: (f: FoodItem) => void }) {
  const [name, setName] = useState('');
  const [kcal, setKcal] = useState('');
  const [p, setP] = useState('');
  const [c, setC] = useState('');
  const [f, setF] = useState('');
  const n = (s: string) => parseFloat(s.replace(',', '.')) || 0;
  const calc = Math.round(n(p) * 4 + n(c) * 4 + n(f) * 9);
  const total = kcal ? n(kcal) : calc;
  return (
    <View style={{ gap: spacing.md, paddingTop: spacing.md }}>
      <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Restaurant burrito" />
      <Field label={`Calories${!kcal && calc ? ` (from macros: ${calc})` : ''}`} value={kcal} onChangeText={setKcal} keyboardType="number-pad" placeholder={calc ? String(calc) : '0'} />
      <Row gap={spacing.sm}>
        <Field label="Protein g" value={p} onChangeText={setP} keyboardType="decimal-pad" style={{ flex: 1 }} />
        <Field label="Carbs g" value={c} onChangeText={setC} keyboardType="decimal-pad" style={{ flex: 1 }} />
        <Field label="Fat g" value={f} onChangeText={setF} keyboardType="decimal-pad" style={{ flex: 1 }} />
      </Row>
      <Button
        variant="inverse"
        label={`Add ${total} Cal to plate`}
        icon="add"
        disabled={total <= 0}
        onPress={() =>
          onAdd({
            id: makeId('quick'),
            name: name.trim() || 'Quick add',
            source: 'quick',
            per100: { kcal: total, proteinG: n(p), carbsG: n(c), fatG: n(f), fiberG: 0 },
            portions: [{ label: '1 serving', grams: 100 }],
          })
        }
      />
    </View>
  );
}

// ---------------------------------------------------------------- my foods

function MyFoodsTab({
  custom,
  meals,
  onOpen,
  onAdd,
  onCreate,
  onAddMeal,
  onDeleteFood,
  onDeleteMeal,
}: {
  custom: FoodItem[];
  meals: import('@/data').SavedMeal[];
  onOpen: (f: FoodItem) => void;
  onAdd: (f: FoodItem) => void;
  onCreate: () => void;
  onAddMeal: (m: import('@/data').SavedMeal) => void;
  onDeleteFood: (f: FoodItem) => void;
  onDeleteMeal: (m: import('@/data').SavedMeal) => void;
}) {
  return (
    <View>
      <SectionLabel title="My foods" />
      {custom.length === 0 ? <Text style={styles.muted}>Create foods you eat often, like a home recipe.</Text> : null}
      {custom.length ? <RowGroup>{custom.map((f, i) => (
        <FoodRow
          divider={i > 0}
          key={f.id}
          food={f}
          portion={f.portions[0] ?? { label: '100 g', grams: 100 }}
          onPress={() => onOpen(f)}
          onAdd={() => onAdd(f)}
          right={
            <Pressable onPress={() => onDeleteFood(f)} style={styles.trash} accessibilityLabel={`Delete ${f.name}`}>
              <Icon name="trash-outline" size={18} color={colors.textMuted} />
            </Pressable>
          }
        />
      ))}</RowGroup> : null}
      <Button variant="secondary" label="Create food" icon="add" onPress={onCreate} style={{ marginTop: spacing.sm }} />

      <SectionLabel title="Saved meals" />
      {meals.length === 0 ? <Text style={styles.muted}>Put foods on your plate, then “Save plate as a meal”.</Text> : null}
      {meals.length ? <RowGroup>{meals.map((m, idx) => {
        const n = m.items.reduce((t, i) => addNutrients(t, nutrientsFor(i.food, i.portion, i.qty)), ZERO);
        return (
          <View key={m.id} style={[styles.mealRow, idx > 0 && styles.rowDivider]}>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={styles.cardTitle}>{m.name}</Text>
              <Text style={styles.muted} numberOfLines={1}>
                {m.items.map((i) => i.food.name).join(', ')}
              </Text>
              <Text style={styles.macroLine}>
                {Math.round(n.kcal)} Cal · {Math.round(n.proteinG)}P · {Math.round(n.fatG)}F · {Math.round(n.carbsG)}C
              </Text>
            </View>
            <Pressable onPress={() => onDeleteMeal(m)} style={styles.trash} accessibilityLabel={`Delete ${m.name}`}>
              <Icon name="trash-outline" size={18} color={colors.textMuted} />
            </Pressable>
            <Pressable onPress={() => onAddMeal(m)} style={styles.plus} accessibilityLabel={`Add ${m.name} to plate`}>
              <Icon name="add" size={22} color={colors.text} />
            </Pressable>
          </View>
        );
      })}</RowGroup> : null}
    </View>
  );
}

function CustomFoodSheet({ initial, onClose, onSave }: { initial: { barcode?: string; name?: string } | null; onClose: () => void; onSave: (f: FoodItem) => void }) {
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [serving, setServing] = useState('1 serving');
  const [grams, setGrams] = useState('100');
  const [kcal, setKcal] = useState('');
  const [p, setP] = useState('');
  const [c, setC] = useState('');
  const [f, setF] = useState('');
  useEffect(() => {
    if (initial) setName(initial.name ?? '');
  }, [initial]);
  const n = (s: string) => parseFloat(s.replace(',', '.')) || 0;
  const g = n(grams) || 100;
  const k = 100 / g;
  const total = kcal ? n(kcal) : Math.round(n(p) * 4 + n(c) * 4 + n(f) * 9);
  return (
    <Sheet
      visible={!!initial}
      onClose={onClose}
      title="Create food"
      subtitle={initial?.barcode ? `Barcode ${initial.barcode}` : 'Values per serving'}
      maxHeight="92%"
      footer={
        <Button
          label="Save food"
          disabled={!name.trim() || total <= 0}
          onPress={() =>
            onSave({
              id: makeId('custom'),
              name: name.trim(),
              brand: brand.trim() || undefined,
              source: 'custom',
              barcode: initial?.barcode,
              per100: { kcal: total * k, proteinG: n(p) * k, carbsG: n(c) * k, fatG: n(f) * k, fiberG: 0 },
              portions: [{ label: serving.trim() || '1 serving', grams: g }],
            })
          }
        />
      }>
      <View style={{ gap: spacing.md }}>
        <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Mum's lasagne" />
        <Field label="Brand (optional)" value={brand} onChangeText={setBrand} />
        <Row gap={spacing.sm}>
          <Field label="Serving" value={serving} onChangeText={setServing} style={{ flex: 2 }} />
          <Field label="Grams" value={grams} onChangeText={setGrams} keyboardType="decimal-pad" style={{ flex: 1 }} />
        </Row>
        <Field label="Calories per serving" value={kcal} onChangeText={setKcal} keyboardType="number-pad" placeholder={String(Math.round(n(p) * 4 + n(c) * 4 + n(f) * 9))} />
        <Row gap={spacing.sm}>
          <Field label="Protein g" value={p} onChangeText={setP} keyboardType="decimal-pad" style={{ flex: 1 }} />
          <Field label="Carbs g" value={c} onChangeText={setC} keyboardType="decimal-pad" style={{ flex: 1 }} />
          <Field label="Fat g" value={f} onChangeText={setF} keyboardType="decimal-pad" style={{ flex: 1 }} />
        </Row>
      </View>
    </Sheet>
  );
}

function SaveMealSheet({ visible, onClose, onSave }: { visible: boolean; onClose: () => void; onSave: (name: string) => void }) {
  const [name, setName] = useState('');
  return (
    <Sheet visible={visible} onClose={onClose} title="Save as meal" footer={<Button label="Save meal" disabled={!name.trim()} onPress={() => onSave(name.trim())} />}>
      <Field value={name} onChangeText={setName} placeholder="e.g. Usual breakfast" autoFocus />
    </Sheet>
  );
}

/** react-native-web draws a focus ring on inputs; the field's own box is the affordance here. */
const noOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {};

const styles = StyleSheet.create({
  group: { backgroundColor: colors.card, borderRadius: radius.lg, paddingHorizontal: spacing.lg, marginTop: 4 },
  rowDivider: { borderTopWidth: hairline, borderTopColor: colors.hairline },
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.md, width: '100%', maxWidth: 640, alignSelf: 'center' },
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, width: '100%', maxWidth: 640, alignSelf: 'center' },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, height: 50, borderRadius: radius.md, backgroundColor: colors.fill, paddingLeft: spacing.md, marginTop: spacing.md },
  searchInput: { flex: 1, minWidth: 0, color: colors.text, fontSize: 16, ...F.medium, height: 50, ...noOutline },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingTop: 4 },
  favChip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, maxWidth: '100%', paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.card },
  favText: { flexShrink: 1, color: colors.text, fontSize: 13, ...F.semibold },
  muted: { color: colors.textDim, fontSize: 13, ...F.regular, lineHeight: 20 },
  sourceTag: { color: colors.textMuted, fontSize: 12, ...F.semibold },
  notice: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.card, marginTop: 4 },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 18, gap: spacing.md },
  cardTitle: { color: colors.text, fontSize: 16, ...F.semibold },
  mealRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 12 },
  macroLine: { color: colors.textDim, fontSize: 12, ...F.semibold, fontVariant: ['tabular-nums'] },
  trash: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  plus: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
  tray: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.lg, paddingTop: spacing.md, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.cardBorder },
  trayBtn: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, height: 64, borderRadius: 16, paddingLeft: spacing.md, paddingRight: 8, backgroundColor: colors.surface, width: '100%', maxWidth: 640, alignSelf: 'center' },
  trayMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.md, height: 62 },
  logBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 48, paddingHorizontal: 18, borderRadius: 999, backgroundColor: colors.red },
  logText: { color: colors.text, fontSize: 16, ...F.semibold },
  badge: { minWidth: 28, height: 28, borderRadius: 14, paddingHorizontal: 6, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: colors.bg, fontSize: 13, ...F.semibold, fontVariant: ['tabular-nums'] },
  trayTitle: { color: colors.text, fontSize: 16, ...F.semibold },
  traySub: { color: colors.textDim, fontSize: 12, ...F.semibold, fontVariant: ['tabular-nums'] },
  toast: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '90%', paddingHorizontal: 16, height: 40, borderRadius: 20, backgroundColor: colors.fill },
  toastText: { color: colors.text, fontSize: 13, ...F.semibold },
});
