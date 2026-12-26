// The first line under a page's heading (AI answers, 2026-12-22): one real price, the store, the country and the day of our last
// check. Free ChatGPT answers from a page's title and about its first 200 characters, which held no price here. Store prices only:
// eBay and Amazon are never "the store", a kit is never the body's price, and nothing is converted. A list page names the most
// WANTED product, never the lowest number on it (that is a lens cap or the likeliest wrong listing). DECISIONS.md, 2026-12-22.
// Server-only (reads the catalog).
import { camera, displayName, historyFor, launchPrice, offersFor } from "./catalog";
import type { Camera, Lens } from "./catalog/schema";
import { viralCameras } from "./curated";
import { price } from "./format";
import { MARKETS, type MarketCode } from "./markets";
import { launchIn } from "./matching";
import { isAmazonOffer, lowest, type Offer } from "./offers";
import { retailer } from "./retailers";
import { usedValue } from "./value";

type Product = Camera | Lens;

/** The next store asks at most a fifth more; a price far under every other store's is the likeliest to be wrong. */
const BACKED_UP = 1.2;
/** With no second store, the maker's launch price backs it: this share of it at least and at most. */
const NEAR_LAUNCH = [0.7, 1.15] as const;
/** A used unit under this share of the typical used price is broken, a part or misread. */
const USED_FLOOR = 0.75;
/** A typical used price this far over the launch price is one shop's odd listing or a whole kit (a Pentax K-70 at $999.95, launched at $649.95). */
const USED_CEILING = 1.35;
const MIN_DEAL_PCT = 10;

const PLACE: Record<MarketCode, string> = { us: "in the US", uk: "in the UK", eu: "in Europe", au: "in Australia", sg: "in Singapore" };
const storeName = (o: Offer) => retailer(o.retailer)?.name ?? o.retailer;

/** "December 22, 2026" for the US, "22 December 2026" elsewhere. */
const dayOf = (m: MarketCode, checkedAt: string) => new Date(checkedAt).toLocaleDateString(m === "us" ? "en-US" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const whereAndWhen = (m: MarketCode, checkedAt: string) => `${PLACE[m]} on ${dayOf(m, checkedAt)}`;

/** A store's own stock: no eBay seller, no Amazon, no price past its age limit. */
export const storeOffers = (offers: readonly Offer[]): Offer[] => offers.filter((o) => !retailer(o.retailer)?.ebay && !isAmazonOffer(o) && !o.stale);

/** How many stores have it new today, body only. */
const newStores = (stores: readonly Offer[]) => new Set(stores.filter((o) => o.condition === "new" && o.inStock && !o.kit).map((o) => o.retailer)).size;

/** The cheapest new store price, when a second store or the launch price (minor units) is near it; null otherwise. */
export function backedNew(offers: readonly Offer[], launchMinor: number | null): Offer | null {
  const stores = storeOffers(offers);
  const best = lowest(stores, "new");
  if (!best) return null;
  const next = lowest(stores.filter((o) => o.retailer !== best.retailer), "new");
  if (next) return next.price <= best.price * BACKED_UP ? best : null;
  return launchMinor && best.price >= launchMinor * NEAR_LAUNCH[0] && best.price <= launchMinor * NEAR_LAUNCH[1] ? best : null;
}

const launchMinor = (p: Product, m: MarketCode): number | null => {
  const l = launchPrice(p, m);
  return l && l.currency === MARKETS[m].currency ? Math.round(l.amount * 100) : null;
};

/** The cheapest new store price of one product that something backs up (the home hero's cards). */
export const wantedPrice = (p: Product, m: MarketCode): Offer | null => backedNew(offersFor(p.slug, m), launchMinor(p, m));

/** The owner's viral list first (data/viral.json), then what most stores have new, newest first on a tie. */
export function mostWanted(list: readonly Product[], m: MarketCode): Product[] {
  const viral = new Map(viralCameras().map((v, i) => [v.camera.slug, i]));
  return list
    .map((p) => ({ p, v: viral.get(p.slug) ?? Infinity, n: newStores(storeOffers(offersFor(p.slug, m))) }))
    .sort((a, b) => (a.v === b.v ? 0 : a.v - b.v) || b.n - a.n || b.p.announced.localeCompare(a.p.announced))
    .map((x) => x.p);
}

const isBody = (p: Product) => "mount" in p && Boolean(p.mount);
const newSentence = (p: Product, m: MarketCode, best: Offer, stores: number, checkedAt: string) =>
  `Cheapest store price for a new ${displayName(p, m)}${isBody(p) ? " body" : ""} ${whereAndWhen(m, checkedAt)}: ${price(best.price, MARKETS[m].currency)} at ${storeName(best)}${stores > 1 ? `, in stock at ${stores} stores` : ""}.`;

const typicalUsed = (p: Product, m: MarketCode): number | null => {
  const v = usedValue(historyFor(p.slug, m))?.value ?? null;
  const launch = launchIn(p, MARKETS[m].currency);
  return v && launch && v <= launch * 100 * USED_CEILING ? v : null;
};
/** "A used Sony α7 III typically costs $899 in the US (asking prices, December 22, 2026)." */
const usedSentence = (p: Product, m: MarketCode, typical: number, checkedAt: string) =>
  `A used ${displayName(p, m)} typically costs ${price(typical, MARKETS[m].currency)} ${PLACE[m]} (asking prices, ${dayOf(m, checkedAt)}).`;

const usedAtStore = (p: Product, m: MarketCode, o: Offer, checkedAt: string) =>
  `Cheapest store price for a used ${displayName(p, m)}${isBody(p) ? " body" : ""} ${whereAndWhen(m, checkedAt)}: ${price(o.price, MARKETS[m].currency)} at ${storeName(o)}.`;

/** The used price guide's line: the first product of `list` with a typical used price, and today's cheapest store price where it is a sane one. */
export function usedLine(list: readonly Product[], m: MarketCode, checkedAt: string | null): string | null {
  if (!checkedAt) return null;
  const rows = list.flatMap((p) => {
    const typical = typicalUsed(p, m);
    if (!typical) return [];
    const o = lowest(storeOffers(offersFor(p.slug, m)), "used");
    return [{ p, typical, store: o && o.price >= typical * USED_FLOOR && o.price <= typical ? o : null }];
  });
  const row = rows.find((r) => r.store) ?? rows[0];
  if (!row) return null;
  if (row.store && row.store.price === row.typical) return usedAtStore(row.p, m, row.store, checkedAt);
  return `${usedSentence(row.p, m, row.typical, checkedAt)}${row.store ? ` The cheapest at a store today is ${price(row.store.price, MARKETS[m].currency)} at ${storeName(row.store)}.` : ""}`;
}

/** A list page's line: the first product of `list` (most wanted first) with a backed-up new price; with none in the market, a used one. */
export function wantedLine(list: readonly Product[], m: MarketCode, checkedAt: string | null): string | null {
  if (!checkedAt) return null;
  for (const p of list) {
    const offers = offersFor(p.slug, m);
    const best = backedNew(offers, launchMinor(p, m));
    if (best) return newSentence(p, m, best, newStores(storeOffers(offers)), checkedAt);
  }
  return usedLine(list, m, checkedAt);
}

/** A product page's line: the cheapest new store price, else the cheapest used one, else the typical used price. */
export function productLine(p: Product, m: MarketCode, checkedAt: string | null): string | null {
  if (!checkedAt) return null;
  const stores = storeOffers(offersFor(p.slug, m));
  const best = lowest(stores, "new");
  if (best) return newSentence(p, m, best, newStores(stores), checkedAt);
  const used = lowest(stores, "used");
  if (used) return usedAtStore(p, m, used, checkedAt);
  const typical = typicalUsed(p, m);
  return typical ? usedSentence(p, m, typical, checkedAt) : null;
}

/** "Top picks for vlogging in the US on December 22, 2026: Fujifilm X-T6, $2,099.95 at Camera West; Canon EOS R50 V, …" in the finder's own order. */
export function picksLine(use: string, list: readonly Product[], m: MarketCode, checkedAt: string | null, max = 2): string | null {
  if (!checkedAt) return null;
  const said = list
    .flatMap((p) => {
      const best = backedNew(offersFor(p.slug, m), launchMinor(p, m));
      return best ? [`${displayName(p, m)}, ${price(best.price, MARKETS[m].currency)} at ${storeName(best)}`] : [];
    })
    .slice(0, max);
  return said.length ? `Top pick${said.length > 1 ? "s" : ""} for ${use} ${whereAndWhen(m, checkedAt)}: ${said.join("; ")}.` : null;
}

/** The two most wanted products a backed-up store price puts clearly under their launch price, never the widest gap. */
export function dealsLine(list: readonly Product[], m: MarketCode, checkedAt: string | null, max = 2): string | null {
  if (!checkedAt) return null;
  const said: string[] = [];
  for (const p of list) {
    const launch = launchMinor(p, m);
    const best = launch ? backedNew(offersFor(p.slug, m), launch) : null;
    const pct = best && launch ? Math.round((1 - best.price / launch) * 100) : 0;
    if (!best || pct < MIN_DEAL_PCT) continue;
    said.push(`${displayName(p, m)}, ${price(best.price, MARKETS[m].currency)} at ${storeName(best)}, ${pct}% under its launch price`);
    if (said.length === max) break;
  }
  return said.length ? `Top camera deal${said.length > 1 ? "s" : ""} ${whereAndWhen(m, checkedAt)}: ${said.join("; ")}.` : null;
}

/** Cameras by slug, for pages that hold summaries. */
export const camerasOf = (rows: readonly { slug: string }[]): Camera[] => rows.map((r) => camera(r.slug)).filter((c): c is Camera => Boolean(c));
