type Row = {
  kind: string; product: string; retailer: string; kit: boolean;
  seenAt: string; inStock: boolean; stale?: boolean;
};

// Recheck cameras whose only body price is nearing expiry or just expired.
// Displace at most 10% of the normal queue, rotating the displaced positions.
// Only actual new API results can restore stock. Never carry a price forward.
export function refreshExpiring<T extends { item: { slug: string } }>(
  scheduled: T[], eligible: T[], rows: Row[], retailer: string, now: string, maxHours: number, slot: number,
): T[] {
  const limit = Math.floor(scheduled.length / 10);
  if (!limit || scheduled.length >= eligible.length) return scheduled;
  const other = new Set<string>();
  const last = new Map<string, number>();
  const time = Date.parse(now);
  for (const row of rows) {
    if (row.kind !== "camera" || row.kit) continue;
    if (row.retailer !== retailer) {
      if (row.inStock && !row.stale) other.add(row.product);
      continue;
    }
    if (!row.inStock && !row.stale) continue;
    const seen = Date.parse(row.seenAt);
    if (Number.isFinite(seen)) last.set(row.product, Math.max(seen, last.get(row.product) ?? 0));
  }
  const due = (slug: string) => {
    const age = (time - (last.get(slug) ?? 0)) / 3600000;
    return !other.has(slug) && age >= maxHours - 24 && age <= maxHours + 24;
  };
  const planned = new Set(scheduled.map(x => x.item.slug));
  const pool = eligible.filter(x => !planned.has(x.item.slug) && due(x.item.slug))
    .sort((a, b) => a.item.slug.localeCompare(b.item.slug));
  if (!pool.length) return scheduled;
  const result = [...scheduled];
  let added = 0;
  for (let i = 0; i < result.length && added < Math.min(pool.length, limit); i++) {
    const at = (slot * limit + i) % result.length;
    if (due(result[at].item.slug)) continue;
    result[at] = pool[(slot * limit + added) % pool.length];
    added++;
  }
  return result;
}
