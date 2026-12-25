// The Gold tools' prepared files (lib/gold-tools.ts): data/gold/gold-<MARKET>.json, one per market, written by scripts/gold.ts
// after every price update from two things only: today's in-stock rows of INDEPENDENT STORES, and data/gold/store-history.json,
// the same rows' cheapest price and store count day by day. TCGplayer, eBay, Amazon and Cardmarket are left out: their terms do
// not allow a paid tool built on their data (tests/gold.test.ts). Prices stay in the market's own currency. Server-only (fs).
import fs from "node:fs";
import path from "node:path";
import { GOLD_CURRENCY, GOLD_HREF, GOLD_KIND_MIN, GOLD_MARKETS, type GoldMarket, type GoldOffer } from "./gold-source";
import { goldFile, goldRows, isGoldFile, type GoldFile, type GoldMeta } from "./gold-tools";
import type { Point } from "./gold-core";

export const PUBLIC_DIR = path.join(process.cwd(), "data", "gold");
export const HISTORY_FILE = path.join(process.cwd(), "data", "gold", "store-history.json");
/** Marketplaces and partner APIs: never an independent store's own page. */
export const NOT_A_STORE = /^(?:tcgplayer|ebay|amazon|cardmarket|fetch(?:tcg)?)(?:[_-].*)?$/i;
/** The tools look back 60 days; the rest is kept for the lowest and highest price on record. */
const KEEP_DAYS = 400;
const MIN = { single: GOLD_KIND_MIN, sealed: GOLD_KIND_MIN };

export interface StoreHistory {
  v: 1;
  since: number;
  through: number;
  /** market, then product id: one point per change, oldest first. */
  series: Record<string, Record<string, Point[]>>;
}
export interface GoldProduct {
  id: string;
  name: string;
  image: string | null;
  set: string | null;
  offers: readonly GoldOffer[];
}

/** One market's price per store for a product: in stock today, out already, an independent store. */
export function storePrices(offers: readonly GoldOffer[], market: GoldMarket): Map<string, number> {
  const by = new Map<string, number>();
  for (const o of offers) {
    if (o.market !== market || !o.inStock || NOT_A_STORE.test(o.source) || !Number.isInteger(o.cents) || o.cents <= 0) continue;
    by.set(o.source, Math.min(by.get(o.source) ?? Infinity, o.cents));
  }
  return by;
}

/** Today folded into the history: a point only where something changed; a product no store has is written as sold out. */
export function foldDay(h: StoreHistory | null, day: number, products: readonly GoldProduct[]): StoreHistory {
  const next: StoreHistory = h ?? { v: 1, since: day, through: day, series: {} };
  if (day < next.through) return next;
  next.through = day;
  for (const m of GOLD_MARKETS) {
    const all = (next.series[m] ??= {});
    const seen = new Set<string>();
    const put = (id: string, cents: number | null, stores: number) => {
      const pts = (all[id] ??= []);
      if (pts.length && pts[pts.length - 1][0] === day) pts.pop();
      const last = pts[pts.length - 1];
      if (!last || last[1] !== cents || last[2] !== stores) pts.push([day, cents, stores]);
    };
    for (const p of products) {
      const by = storePrices(p.offers, m);
      if (!by.size) continue;
      seen.add(String(p.id));
      put(String(p.id), Math.min(...by.values()), by.size);
    }
    for (const [id, pts] of Object.entries(all)) {
      if (!seen.has(id)) put(id, null, 0);
      // Older points go, except the one that still says what the price was on the first day kept.
      while (pts.length > 1 && pts[1][0] <= day - KEEP_DAYS) pts.shift();
      if (pts.length === 1 && pts[0][1] == null && pts[0][0] < day - KEEP_DAYS) delete all[id];
    }
    if (!Object.keys(all).length) delete next.series[m];
  }
  next.since = Math.max(next.since, day - KEEP_DAYS);
  return next;
}

/** Every market's file from today's products. A market with almost nothing gets none. */
export function buildGold(h: StoreHistory, products: readonly GoldProduct[], storeName: (key: string, market: GoldMarket) => string): GoldFile[] {
  const meta = new Map<string, GoldMeta>(products.map((p) => [String(p.id), { name: p.name, href: GOLD_HREF(p.id), img: p.image, set: p.set, kind: "sealed" as const }]));
  return GOLD_MARKETS.flatMap((m) => {
    const today = new Map<string, Map<string, number>>();
    for (const p of products) {
      const by = storePrices(p.offers, m);
      if (by.size) today.set(String(p.id), new Map([...by].map(([k, c]) => [storeName(k, m), c])));
    }
    const rows = goldRows(h, m, (id) => meta.get(id) ?? null, today, MIN);
    if (rows.length < 5) return [];
    return [goldFile(m, GOLD_CURRENCY[m], new Date(h.through * 86_400_000).toISOString().slice(0, 10), h.through - h.since + 1, rows, today)];
  });
}

export function readStoreHistory(file = HISTORY_FILE): StoreHistory | null {
  try {
    const j = JSON.parse(fs.readFileSync(file, "utf8")) as StoreHistory;
    return j?.v === 1 && j.series && typeof j.since === "number" && typeof j.through === "number" ? j : null;
  } catch {
    return null;
  }
}

const memo = new Map<string, GoldFile | null>();
/** One market's file, or null when there is none (the page then says the history is still being built). */
export function readGold(market: string, dir = PUBLIC_DIR): GoldFile | null {
  if (!/^[A-Z]{2}$/.test(market)) return null;
  const file = path.join(dir, `gold-${market}.json`);
  if (memo.has(file)) return memo.get(file)!;
  let f: GoldFile | null = null;
  try {
    const j = JSON.parse(fs.readFileSync(file, "utf8")) as unknown;
    if (isGoldFile(j)) f = j;
  } catch {}
  memo.set(file, f);
  return f;
}
