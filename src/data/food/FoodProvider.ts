import type { Food } from '../types';

/**
 * Food search abstraction. The Food tab only talks to this interface.
 *
 * Planned implementations:
 *   - MockFoodProvider      (now)   — local catalog in src/data/mock/catalog.ts
 *   - FatSecretFoodProvider (later) — https://platform.fatsecret.com (OAuth2 client credentials;
 *                                     call via a Supabase edge function so the secret never ships in the app)
 *   - EdamamFoodProvider    (later) — https://developer.edamam.com food-database v2
 */
export interface FoodProvider {
  readonly id: Food['source'];
  search(query: string, opts?: { limit?: number }): Promise<Food[]>;
  getById(id: string): Promise<Food | null>;
  /** Barcode lookup — optional, not all providers support it. */
  lookupBarcode?(barcode: string): Promise<Food | null>;
}
