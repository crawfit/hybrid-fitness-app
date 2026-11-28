import { useEffect, useState } from 'react';

/** Re-renders every `ms` while `active`; returns Date.now(). Timers derive from wall-clock so they survive backgrounding. */
export function useTicker(active: boolean, ms = 250): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [active, ms]);
  return now;
}
