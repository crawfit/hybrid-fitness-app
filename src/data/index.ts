import { MockRepository } from './mock/mockRepository';
import type { Repository } from './repository';
import { getSupabase } from './supabase/client';
import { SupabaseRepository } from './supabase/supabaseRepository';

export type { Repository } from './repository';
export * from './types';

export type Backend = 'mock' | 'supabase';

/**
 * Picks the backend at startup.
 * EXPO_PUBLIC_DATA_BACKEND=supabase (plus URL + anon key) switches to Supabase;
 * anything else — including missing keys — uses the local mock.
 */
function createRepository(): { repo: Repository; backend: Backend } {
  if (process.env.EXPO_PUBLIC_DATA_BACKEND === 'supabase') {
    const sb = getSupabase();
    if (sb) return { repo: new SupabaseRepository(sb), backend: 'supabase' };
    console.warn('[data] EXPO_PUBLIC_DATA_BACKEND=supabase but Supabase keys are missing — using mock data.');
  }
  return { repo: new MockRepository(), backend: 'mock' };
}

const created = createRepository();
export const repo: Repository = created.repo;
export const backend: Backend = created.backend;
