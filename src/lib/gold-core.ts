// The two readings the Gold tools (lib/gold-tools.ts) take from a store-only price series: a series as one value a day, and its
// 7-day middle price. The same functions as RiftCompare's and MTG Compare's lib/gold-core.ts.
export type Point = [day: number, cents: number | null, stores: number];

const SMOOTH_DAYS = 7;

/** One series as day-indexed arrays from h.since to h.through (cents null when no store had it in stock). */
export function expand(pts: readonly Point[], since: number, through: number): { cents: (number | null)[]; stores: number[] } {
  const n = through - since + 1;
  const cents: (number | null)[] = new Array(n).fill(null);
  const stores: number[] = new Array(n).fill(0);
  let have = false;
  for (let i = 0, d = since; d <= through; d++) {
    while (i < pts.length && pts[i][0] <= d) {
      i++;
      have = true;
    }
    if (!have) continue;
    const p = pts[i - 1];
    cents[d - since] = p[1];
    stores[d - since] = p[2];
  }
  return { cents, stores };
}

/** Median of the known values in the SMOOTH_DAYS ending at t; null unless at least 4 of them are known. */
export function med7(cents: readonly (number | null)[], t: number): number | null {
  if (t < 0 || t >= cents.length) return null;
  const v: number[] = [];
  for (let i = Math.max(0, t - SMOOTH_DAYS + 1); i <= t; i++) if (cents[i] != null) v.push(cents[i] as number);
  if (v.length < 4) return null;
  v.sort((a, b) => a - b);
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : Math.round((v[m - 1] + v[m]) / 2);
}

