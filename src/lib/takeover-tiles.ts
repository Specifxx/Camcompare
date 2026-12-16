// The takeover pop-up's tiles (components/SiteTakeover.tsx; owner, 2026-12-16: "All sites should have popups", by the programmes
// each site has: here eBay, never Amazon in a pop-up). Computed once per market at build and served as one static file per market
// (/takeover-tiles/<market>, force-static), like the deals card (lib/deal-picks.ts). The most-listed products first, our own photo;
// the import's own new eBay listing where there is one (its price), else a tagged eBay search for the product (no price claimed).
// EPN customid cc-<market>-<slug>_takeover-ebay. Server-only: reads data/ at build.
import { affiliateUrl, subId } from "./affiliate";
import { displayName, offersFor } from "./catalog";
import { ebayLink } from "./ebay-links";
import { MARKETS, money, type MarketCode } from "./markets";
import { lowest } from "./offers";
import { ebayFor } from "./retailers";
import { popular } from "./side-rails";
import { thumbSrc } from "./thumb";

export interface TakeoverTile {
  key: string;
  href: string;
  image: string;
  name: string;
  price: string | null;
}

export function takeoverTilesFor(m: MarketCode, max = 8): TakeoverTile[] {
  const ebay = ebayFor(m);
  if (!ebay) return [];
  const cur = MARKETS[m].currency;
  const out: TakeoverTile[] = [];
  for (const p of popular(m)) {
    if (out.length >= max) break;
    const name = displayName(p, m);
    const o = lowest(offersFor(p.slug, m).filter((x) => x.retailer === ebay.key), "new");
    const href = o ? affiliateUrl(ebay.key, o.url, subId(`${m}-${p.slug}`, "takeover-ebay")) : ebayLink(m, { query: name, condition: "new" }, `${m}-${p.slug}`, "takeover-ebay", "")?.href;
    if (!href) continue;
    out.push({ key: p.slug, href, image: thumbSrc(p.slug), name, price: o ? money(o.price, cur, true) : null });
  }
  return out;
}
