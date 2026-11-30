import type { FoodEntry, FoodItem, FoodPortion, Meal, Nutrients } from '../types';

export const GRAM: FoodPortion = { label: 'g', grams: 1 };
export const ZERO: Nutrients = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 };

/** Nutrients for `qty` × `portion` of `food`. */
export function nutrientsFor(food: FoodItem, portion: FoodPortion, qty = 1): Nutrients {
  const k = (portion.grams * qty) / 100;
  const p = food.per100;
  return { kcal: p.kcal * k, proteinG: p.proteinG * k, carbsG: p.carbsG * k, fatG: p.fatG * k, fiberG: (p.fiberG ?? 0) * k };
}

export function addNutrients(a: Nutrients, b: Nutrients): Nutrients {
  return { kcal: a.kcal + b.kcal, proteinG: a.proteinG + b.proteinG, carbsG: a.carbsG + b.carbsG, fatG: a.fatG + b.fatG, fiberG: (a.fiberG ?? 0) + (b.fiberG ?? 0) };
}

/** MacroFactor-style shorthand: "204 Cal · 33P · 7F · 0C". */
export function macroShort(n: Nutrients): string {
  return `${Math.round(n.kcal)} Cal · ${Math.round(n.proteinG)}P · ${Math.round(n.fatG)}F · ${Math.round(n.carbsG)}C`;
}

/** "1 large egg (50 g)", "150 g", "1.5 × 1 cup (158 g)". */
export function portionText(portion: FoodPortion, qty = 1): string {
  if (portion.label === 'g') return `${fmtQty(qty)} g`;
  const g = Math.round(portion.grams * qty);
  // labels that already state their weight ("100 g", "1 scoop (30 g)") don't repeat it
  const label = /\d\s*(g|ml)\)?$/i.test(portion.label) ? portion.label : `${portion.label} (${qty === 1 ? g : Math.round(portion.grams)} g)`;
  return qty === 1 ? label : `${fmtQty(qty)} × ${label}`;
}

/** Grams stated in a label: "50 g" → 50, "1 scoop (30 g)" → 30. */
export function gramsInLabel(label?: string): number | undefined {
  const m = label?.match(/(\d+(?:\.\d+)?)\s*g\)?$/i);
  return m ? Number(m[1]) : undefined;
}

export function fmtQty(q: number): string {
  return String(Math.round(q * 100) / 100);
}

/** Portions offered in the picker: the food's own units, then 100 g and grams. */
export function portionsFor(food: FoodItem): FoodPortion[] {
  const own = food.portions.filter((p) => p.grams > 0);
  const hasHundred = own.some((p) => /^100 ?g$/i.test(p.label));
  return [...own, ...(hasHundred ? [] : [{ label: '100 g', grams: 100 }]), GRAM];
}

/** A food entry for `qty` × `portion` of `food` (macros stored per unit). */
export function entryFrom(
  base: { id: string; clientId: string; date: string; meal: Meal },
  food: FoodItem,
  portion: FoodPortion,
  qty: number,
): FoodEntry {
  const n = nutrientsFor(food, portion, 1);
  const r1 = (x: number) => Math.round(x * 100) / 100;
  return {
    ...base,
    name: food.name,
    brand: food.brand,
    servings: qty,
    kcal: r1(n.kcal),
    proteinG: r1(n.proteinG),
    carbsG: r1(n.carbsG),
    fatG: r1(n.fatG),
    fiberG: r1(n.fiberG ?? 0),
    foodId: food.id,
    portion: portion.label,
    grams: portion.grams,
    food,
  };
}

/** Rebuilds a food from an entry (for old entries without a snapshot). */
export function foodFromEntry(e: FoodEntry): { food: FoodItem; portion: FoodPortion } {
  if (e.food) {
    const portion = portionsFor(e.food).find((p) => p.label === e.portion) ?? (e.portion === 'g' ? GRAM : e.food.portions[0] ?? GRAM);
    return { food: e.food, portion: e.grams && e.portion ? { label: e.portion, grams: e.grams } : portion };
  }
  const grams = e.grams && e.grams > 0 ? e.grams : gramsInLabel(e.portion) ?? 100;
  const k = 100 / grams;
  const food: FoodItem = {
    id: e.foodId ?? `entry-${e.name}`,
    name: e.name,
    brand: e.brand,
    source: 'quick',
    per100: { kcal: e.kcal * k, proteinG: e.proteinG * k, carbsG: e.carbsG * k, fatG: e.fatG * k, fiberG: (e.fiberG ?? 0) * k },
    portions: [{ label: e.portion && e.portion !== 'g' ? e.portion : '1 serving', grams }],
  };
  return { food, portion: food.portions[0] };
}
