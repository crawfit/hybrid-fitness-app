import AsyncStorage from '@react-native-async-storage/async-storage';

import type { FoodItem, FoodPortion } from '../types';

/**
 * Open Food Facts (branded foods + barcodes). Public, no API key, CORS-enabled.
 *  - search:  GET https://search.openfoodfacts.org/search?q=…&page_size=25   (search-a-licious;
 *             world.openfoodfacts.org's search endpoint returns 503 under load)
 *  - barcode: GET https://world.openfoodfacts.org/api/v2/product/<code>.json
 * Results are cached in memory and AsyncStorage, so repeat searches, scanned barcodes and
 * anything already seen keep working offline. Failures throw OffError; callers show a
 * soft message and keep the offline sections.
 */
const SEARCH_URL = 'https://search.openfoodfacts.org/search';
const PRODUCT_URL = 'https://world.openfoodfacts.org/api/v2/product';
const FIELDS = 'code,product_name,product_name_en,generic_name,brands,nutriments,serving_size,serving_quantity,quantity';
const CACHE_KEY = 'hybrid-fitness/off-cache-v1';
const SEARCH_TTL = 7 * 24 * 3600 * 1000;
const TIMEOUT = 8000;

export class OffError extends Error {
  constructor(readonly kind: 'offline' | 'unavailable' | 'timeout', message: string) {
    super(message);
  }
}

type Cache = { q: Record<string, { at: number; items: FoodItem[] }>; b: Record<string, FoodItem | null> };
let cache: Cache | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

async function loadCache(): Promise<Cache> {
  if (cache) return cache;
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    cache = raw ? (JSON.parse(raw) as Cache) : { q: {}, b: {} };
  } catch {
    cache = { q: {}, b: {} };
  }
  return cache;
}

function persist() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    if (!cache) return;
    // keep the cache small: newest 60 searches, 300 barcodes
    const q = Object.entries(cache.q).sort((a, b) => b[1].at - a[1].at).slice(0, 60);
    const b = Object.entries(cache.b).slice(-300);
    cache = { q: Object.fromEntries(q), b: Object.fromEntries(b) };
    AsyncStorage.setItem(CACHE_KEY, JSON.stringify(cache)).catch(() => {});
  }, 400);
}

async function getJson(url: string): Promise<any> {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(() => ctrl?.abort(), TIMEOUT);
  try {
    const res = await fetch(url, { signal: ctrl?.signal, headers: { Accept: 'application/json' } });
    if (res.status === 404) return null;
    if (!res.ok) throw new OffError('unavailable', `Open Food Facts is unavailable (${res.status})`);
    return await res.json();
  } catch (e) {
    if (e instanceof OffError) throw e;
    if ((e as Error)?.name === 'AbortError') throw new OffError('timeout', 'Open Food Facts took too long to respond');
    throw new OffError('offline', 'You appear to be offline');
  } finally {
    clearTimeout(timer);
  }
}

const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? n : undefined;
};

/**
 * Display brand from OFF's `brands`: first brand only, without the "xx:" language prefix
 * that tag-style values carry ("xx:nguyen-s" → "Nguyen S", "Vinamilk, Foo" → "Vinamilk").
 */
export function cleanBrand(raw?: string | string[] | null): string | undefined {
  const first = (Array.isArray(raw) ? raw[0] : String(raw ?? '').split(',')[0])?.trim();
  if (!first || /^[a-z]{2,3}:$/i.test(first)) return undefined;
  const m = first.match(/^[a-z]{2,3}:(.+)$/i);
  if (!m) return first;
  const words = m[1].replace(/[-_]+/g, ' ').trim();
  return words ? words.replace(/\b\p{L}/gu, (c) => c.toUpperCase()) : undefined;
}

/** Maps an OFF product to a FoodItem (null when it has no usable nutrition). */
export function mapProduct(p: any): FoodItem | null {
  if (!p) return null;
  const n = p.nutriments ?? {};
  const kcal = num(n['energy-kcal_100g']) ?? (num(n['energy-kj_100g']) ?? num(n.energy_100g) ?? NaN) / 4.184;
  const protein = num(n.proteins_100g);
  const carbs = num(n.carbohydrates_100g);
  const fat = num(n.fat_100g);
  if (!Number.isFinite(kcal) && protein == null && carbs == null && fat == null) return null;
  const name = String(p.product_name || p.product_name_en || p.generic_name || '').trim();
  if (!name) return null;
  const brand = cleanBrand(p.brands);
  const portions: FoodPortion[] = [];
  const sq = num(p.serving_quantity);
  if (sq && sq > 0) portions.push({ label: p.serving_size ? `1 serving (${String(p.serving_size).trim()})` : '1 serving', grams: sq });
  const code = String(p.code ?? '');
  return {
    id: `off-${code || name}`,
    name,
    brand,
    source: 'off',
    barcode: code || undefined,
    per100: {
      kcal: Math.round((Number.isFinite(kcal) ? kcal : (protein ?? 0) * 4 + (carbs ?? 0) * 4 + (fat ?? 0) * 9) * 10) / 10,
      proteinG: protein ?? 0,
      carbsG: carbs ?? 0,
      fatG: fat ?? 0,
      fiberG: num(n.fiber_100g) ?? 0,
    },
    portions,
  };
}

export async function searchBranded(query: string, limit = 25): Promise<FoodItem[]> {
  const key = query.trim().toLowerCase();
  if (key.length < 2) return [];
  const c = await loadCache();
  const hit = c.q[key];
  if (hit && Date.now() - hit.at < SEARCH_TTL) return hit.items;
  try {
    const json = await getJson(`${SEARCH_URL}?q=${encodeURIComponent(key)}&page_size=${limit}&fields=${FIELDS}`);
    const items = ((json?.hits ?? json?.products ?? []) as any[]).map(mapProduct).filter((x): x is FoodItem => !!x);
    c.q[key] = { at: Date.now(), items };
    persist();
    return items;
  } catch (e) {
    if (hit) return hit.items; // stale cache beats nothing when offline
    throw e;
  }
}

/** Barcode lookup: FoodItem, or null when OFF doesn't know the product. */
export async function lookupBarcode(code: string): Promise<FoodItem | null> {
  const clean = code.replace(/\D/g, '');
  if (!clean) return null;
  const c = await loadCache();
  if (clean in c.b) return c.b[clean];
  const json = await getJson(`${PRODUCT_URL}/${clean}.json?fields=${FIELDS}`);
  const item = json && (json.status === 1 || json.product) ? mapProduct({ code: clean, ...json.product }) : null;
  c.b[clean] = item;
  persist();
  return item;
}
