import { brandName, displayName, offersFor, type AnyProduct } from "./catalog";
import type { MarketCode } from "./markets";

/** Three products for a list page's head: the ones most stores have in stock here, one per maker while the list has three makers. */
export function fanOf(items: AnyProduct["item"][], m: MarketCode): { slug: string; name: string }[] {
  const ranked = items
    .map((p) => ({ p, stores: new Set(offersFor(p.slug, m).filter((o) => o.inStock).map((o) => o.retailer)).size }))
    .sort((a, b) => b.stores - a.stores || b.p.announced.localeCompare(a.p.announced));
  const seen = new Set<string>();
  const first = ranked.filter(({ p }) => !seen.has(p.brand) && seen.add(p.brand));
  const rest = ranked.filter((r) => !first.includes(r));
  return [...first, ...rest].slice(0, 3).map(({ p }) => ({ slug: p.slug, name: `${brandName(p.brand)} ${displayName(p, m)}` }));
}
