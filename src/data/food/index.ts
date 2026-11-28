import { FOODS } from '../mock/catalog';
import type { Food } from '../types';
import type { FoodProvider } from './FoodProvider';

export type { FoodProvider } from './FoodProvider';

export class MockFoodProvider implements FoodProvider {
  readonly id = 'mock' as const;

  async search(query: string, opts?: { limit?: number }): Promise<Food[]> {
    const q = query.trim().toLowerCase();
    const limit = opts?.limit ?? 25;
    if (!q) return FOODS.slice(0, limit);
    const terms = q.split(/\s+/);
    return FOODS.filter((f) => terms.every((t) => `${f.name} ${f.brand ?? ''}`.toLowerCase().includes(t))).slice(0, limit);
  }

  async getById(id: string) {
    return FOODS.find((f) => f.id === id) ?? null;
  }
}

/**
 * Stub for the FatSecret integration. Wire it to a Supabase edge function
 * (`food-search`) that holds the API credentials, then flip
 * EXPO_PUBLIC_FOOD_PROVIDER=fatsecret.
 */
export class RemoteFoodProvider implements FoodProvider {
  constructor(readonly id: 'fatsecret' | 'edamam', private endpoint: string) {}

  async search(query: string, opts?: { limit?: number }): Promise<Food[]> {
    const res = await fetch(`${this.endpoint}?provider=${this.id}&q=${encodeURIComponent(query)}&limit=${opts?.limit ?? 25}`);
    if (!res.ok) throw new Error(`Food search failed (${res.status})`);
    return (await res.json()) as Food[];
  }

  async getById(id: string) {
    const res = await fetch(`${this.endpoint}?provider=${this.id}&id=${encodeURIComponent(id)}`);
    return res.ok ? ((await res.json()) as Food) : null;
  }
}

function createFoodProvider(): FoodProvider {
  const which = process.env.EXPO_PUBLIC_FOOD_PROVIDER;
  const endpoint = process.env.EXPO_PUBLIC_FOOD_SEARCH_URL;
  if ((which === 'fatsecret' || which === 'edamam') && endpoint) return new RemoteFoodProvider(which, endpoint);
  return new MockFoodProvider();
}

export const foodProvider: FoodProvider = createFoodProvider();
