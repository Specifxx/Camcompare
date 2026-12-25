// What the Gold tools read on THIS site (lib/gold-file.ts): the cameras and lenses, each camera shop's price today, and how a
// product is linked. New, body-only (or lens-only) and in stock, from the shops' own pages and feeds: eBay and Amazon are left out
// (their terms do not allow a paid tool built on their data), and so are kits, used and open-box units, which are not the same
// thing at two shops. Each market in its own currency. Server-only.
import { brandName, displayName, productPath, publishedCameras, publishedLenses, type AnyProduct } from "./catalog";
import type { GoldProduct } from "./gold-file";
import { MARKETS, type MarketCode } from "./markets";
import { readOffersFile, type Offer } from "./offers";
import { retailer } from "./retailers";
import { thumbSrc } from "./thumb";

/** The markets as the shared tools name them: "US" for "us". Europe has no independent shop yet, so it has no file. */
export type GoldMarket = Uppercase<MarketCode>;
export interface GoldOffer {
  source: string;
  market: GoldMarket;
  cents: number;
  inStock: boolean;
}
const CODES: MarketCode[] = ["us", "uk", "au", "sg"];
const up = (m: MarketCode) => m.toUpperCase() as GoldMarket;
export const GOLD_MARKETS: readonly GoldMarket[] = CODES.map(up);
export const GOLD_CURRENCY = Object.fromEntries(CODES.map((m) => [up(m), MARKETS[m].currency])) as Record<GoldMarket, string>;
/** A strap or a filter is not what the tools are for. */
export const GOLD_KIND_MIN = 5000;
const pathOf = new Map<string, string>();
export const GOLD_HREF = (slug: string) => pathOf.get(slug) ?? "/cameras";
export const goldStoreName = (key: string) => retailer(key)?.name ?? key;

export const goldOffer = (o: Offer, m: MarketCode): GoldOffer | null => {
  const r = retailer(o.retailer);
  if (!r || r.amazon || r.ebay || o.condition !== "new" || o.kit) return null;
  return { source: o.retailer, market: up(m), cents: o.price, inStock: o.inStock && !o.stale && o.availability !== "backorder" && o.availability !== "preorder" };
};

export function goldProducts(): GoldProduct[] {
  const by = new Map<string, GoldOffer[]>();
  for (const m of CODES) {
    for (const o of readOffersFile(m).offers) {
      const g = goldOffer(o, m);
      if (g) by.set(o.product, [...(by.get(o.product) ?? []), g]);
    }
  }
  const all: AnyProduct[] = [...publishedCameras().map((item) => ({ kind: "camera" as const, item })), ...publishedLenses().map((item) => ({ kind: "lens" as const, item }))];
  return all.map((p) => {
    pathOf.set(p.item.slug, productPath(p));
    return { id: p.item.slug, name: displayName(p.item, "us"), image: thumbSrc(p.item.slug), set: brandName(p.item.brand), offers: by.get(p.item.slug) ?? [] };
  });
}
