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

/** Hevy-style elapsed time: "4s", "1min 6s", "13min 14s", "1h 15min". */
export function formatElapsed(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}h ${m}min`;
  if (m > 0) return `${m}min ${r}s`;
  return `${r}s`;
}

/** Compact duration for stat tiles: "45s", "54m", "1h 12m". */
export function formatDurationCompact(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s}s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/** Compact training volume: "850 kg", "5,193 kg", "12.3k kg" (≥ 10,000). */
export function formatVolume(kg: number): string {
  const v = Math.round(kg);
  if (v >= 10000) return `${(Math.round(v / 100) / 10).toFixed(v >= 100000 ? 0 : 1)}k kg`;
  return `${v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')} kg`;
}

/** Rest-timer label: "Off", "45s", "2min 0s". */
export function formatRest(sec: number | null | undefined): string {
  if (!sec) return 'Off';
  const m = Math.floor(sec / 60);
  const r = sec % 60;
  return m > 0 ? `${m}min ${r}s` : `${r}s`;
}

/** Countdown / TIME cell: "02:11" (or "1:02:11" past an hour). */
export function formatClock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(r).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Trims trailing zeros: 87.5 -> "87.5", 80 -> "80". */
export function formatNum(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/** "1 set", "3 sets"; pass `many` for irregular plurals. */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
