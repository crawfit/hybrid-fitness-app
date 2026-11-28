import React, { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { repo, type Repository, type Session, type User } from '@/data';

// ---------------------------------------------------------------------------
// Cache invalidation: every mutation calls `invalidate()`, which bumps a global
// version; all mounted `useQuery` hooks re-run. Cheap and good enough for a
// local mock; swap for TanStack Query when the Supabase backend lands.
// ---------------------------------------------------------------------------
let version = 0;
const listeners = new Set<() => void>();
export function invalidate() {
  version++;
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useQuery<T>(fn: (r: Repository) => Promise<T>, deps: unknown[] = []) {
  const v = useSyncExternalStore(subscribe, () => version, () => version);
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<Error | null>(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    let alive = true;
    fnRef
      .current(repo)
      .then((d) => alive && (setData(d), setError(null)))
      .catch((e: Error) => alive && setError(e));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v, ...deps]);

  return { data, error, loading: data === undefined && !error };
}

/** Run a mutation then refresh every query. */
export async function mutate<T>(fn: (r: Repository) => Promise<T>): Promise<T> {
  const out = await fn(repo);
  invalidate();
  return out;
}

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------
interface SessionCtx {
  ready: boolean;
  session: Session | null;
  user: User | null;
  signIn(userId: string): Promise<void>;
  signOut(): Promise<void>;
}

const Ctx = createContext<SessionCtx | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);

  const hydrate = useCallback(async (s: Session | null) => {
    setSession(s);
    setUser(s ? await repo.getUser(s.userId) : null);
  }, []);

  useEffect(() => {
    repo
      .getSession()
      .then(hydrate)
      .finally(() => setReady(true));
  }, [hydrate]);

  const value: SessionCtx = {
    ready,
    session,
    user,
    signIn: async (userId) => {
      await hydrate(await repo.signIn(userId));
      invalidate();
    },
    signOut: async () => {
      await repo.signOut();
      await hydrate(null);
      invalidate();
    },
  };
  // Hold rendering until the stored session is known, so screens never run queries for an empty user id.
  return <Ctx.Provider value={value}>{ready ? children : null}</Ctx.Provider>;
}

export function useSession() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useSession must be used inside SessionProvider');
  return c;
}

/** The signed-in user's id. Screens under (client)/(coach) can assume a session. */
export function useUserId(): string {
  return useSession().session?.userId ?? '';
}
