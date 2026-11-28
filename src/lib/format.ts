export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  return `${m}:${String(r).padStart(2, '0')}`;
}

/** Seconds per km -> "5:12". */
export function formatPace(secPerKm: number | undefined): string {
  if (!secPerKm || !isFinite(secPerKm)) return '--:--';
  return formatDuration(secPerKm);
}

export function paceFrom(distanceKm: number, durationSec: number): number {
  return distanceKm > 0 ? durationSec / distanceKm : 0;
}

/** Parses "mm:ss" or "h:mm:ss" -> seconds. Returns NaN on bad input. */
export function parseDuration(s: string): number {
  const parts = s.trim().split(':').map((p) => Number(p));
  if (parts.some((p) => isNaN(p))) return NaN;
  return parts.reduce((acc, p) => acc * 60 + p, 0);
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function kgToLb(kg: number): number {
  return kg * 2.20462;
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
