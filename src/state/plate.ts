import { useSyncExternalStore } from 'react';

import type { FoodItem, FoodPortion } from '@/data';
import { uid } from '@/lib/format';
import { createStore } from './workout';

/**
 * "Your Plate": the multi-add tray in the add-food flow. Foods collect here (with their
 * portion and quantity) until "Log foods" writes them to a meal in one go.
 * Persisted, so closing the sheet or reloading keeps the plate.
 */
export interface PlateItem {
  key: string;
  food: FoodItem;
  portion: FoodPortion;
  qty: number;
}

const store = createStore<{ items: PlateItem[] }>('hybrid-fitness/plate-v1', { items: [] });

export function usePlate(): PlateItem[] {
  return useSyncExternalStore(store.subscribe, () => store.get().items, () => store.get().items);
}

export function addToPlate(food: FoodItem, portion: FoodPortion, qty = 1) {
  store.set({ items: [...store.get().items, { key: uid('pl'), food, portion, qty }] });
}

export function updatePlateItem(key: string, patch: Partial<Omit<PlateItem, 'key'>>) {
  store.set({ items: store.get().items.map((i) => (i.key === key ? { ...i, ...patch } : i)) });
}

export function removeFromPlate(key: string) {
  store.set({ items: store.get().items.filter((i) => i.key !== key) });
}

export function clearPlate() {
  store.set({ items: [] });
}
