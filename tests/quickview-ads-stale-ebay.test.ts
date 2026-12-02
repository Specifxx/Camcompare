// Owner, 2026-12-02: premium users see every ad (no ad-free anywhere); a carried eBay listing keeps its last price with its
// last-checked time; the quick view draws its eBay and Amazon ad rows larger, with the best-price row still most prominent.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { EBAY_STALE_H, isSeenStale } from "../src/lib/offers";
import { toRow } from "../src/lib/offer-rows";
import type { Offer } from "../src/lib/offers";

const src = (p: string) => readFileSync(p, "utf8");
const HOUR = 3600_000;

test("a carried eBay listing keeps its last price with its last-checked time", () => {
  // The import already keeps an eBay offer a failed run did not re-see, up to OFFER_MAX_AGE_H (lib/import.ts); the row must
  // carry that time through to the page and the quick view, not drop to a bare search link.
  assert.match(src("src/lib/offer-rows.ts"), /\.\.\.\(ebay && o\.seenAt \? \{ seenAt: o\.seenAt \} : \{\}\),/);
  const rows = src("src/components/OfferRows.tsx");
  assert.match(rows, /isSeenStale\(o\.seenAt, EBAY_STALE_H\) && <span className="block text-\[10px\] font-normal text-subtle">as of \{asOf\(o\.seenAt!\)\}<\/span>/);
  assert.match(rows, /isSeenStale\(listing\.seenAt, EBAY_STALE_H\) \? \(/);
  // A stale listing is one the last daily import did not re-see.
  assert.equal(EBAY_STALE_H, 26);
  const old = new Date(Date.now() - 30 * HOUR).toISOString();
  const fresh = new Date(Date.now() - 2 * HOUR).toISOString();
  assert.equal(isSeenStale(old, EBAY_STALE_H), true);
  assert.equal(isSeenStale(fresh, EBAY_STALE_H), false);
  assert.equal(isSeenStale(undefined, EBAY_STALE_H), false);
  // toRow itself carries seenAt onto the eBay row (and keeps Amazon's behaviour untouched).
  const ebay: Offer = { product: "canon-eos-r5", kind: "camera", retailer: "ebay", sourceId: "1", condition: "new", price: 100000, currency: "USD", url: "https://www.ebay.com/itm/1", title: "Canon EOS R5", seller: null, inStock: true, kit: false, mount: null, seenAt: old };
  const row = toRow(ebay, { page: "test", placement: "test", pack: "body" });
  assert.equal(row.seenAt, old);
  assert.equal(row.amazon, undefined);
});

test("the quick view draws its pinned eBay and Amazon rows and its eBay listings larger", () => {
  const rows = src("src/components/OfferRows.tsx");
  assert.match(rows, /large = false, className = "" \}: \{ links: PinnedLink\[\]; product: string; placement: string; dense\?: boolean;/);
  assert.match(rows, /const pad = large \? "px-4 py-4 sm:px-5" : dense \? "px-3 py-2\.5 sm:px-4" : "px-3 py-3 sm:px-4";/);
  assert.match(rows, /const priceCls = large \? "text-lg" : dense \? "text-\[15px\]" : "text-base";/);
  assert.match(rows, /const ctaW = large \? "w-24 sm:w-28" : dense \? "w-\[4\.5rem\]" : "w-20 sm:w-24";/);
  assert.match(rows, /large = false \}: \{ listings: OfferRow\[\]; product: string; placement: string;/);
  assert.match(rows, /className=\{`flex items-center justify-between gap-2 rounded-lg border border-line text-sm text-fg no-underline hover:border-accent hover:no-underline \$\{large \? "px-4 py-3" : "px-3 py-2"\}`\}/);
  const qv = src("src/components/QuickView.tsx");
  assert.match(qv, /<PinnedMarkets links=\{qvPins\(data, !!ebayBeatsBest\(data\.ebay\?\.listings\[0\], data\.rows\)\)\} product=\{data\.slug\} placement="qv-pinned" large className="mb-2" \/>/);
  assert.doesNotMatch(qv, /<PinnedMarkets[^>]*dense/);
  assert.match(qv, /<EbayListings listings=\{data\.ebay\.listings\} product=\{data\.slug\} placement="quickview-ebay" large \/>/);
  // The store rows stay dense: only the ad rows get bigger, and the best-price row keeps its tag.
  assert.match(qv, /<OfferRowItem[^>]*placement="quickview" dense/);
  assert.match(rows, /l\.cheapest && <span className="rounded bg-buy px-1\.5 py-px text-\[11px\] font-semibold text-buy-fg">Best price<\/span>/);
});

test("positioning: the pinned eBay and Amazon rows sit at the very top, on the page and in the quick view", () => {
  // Already the case (owner, 2026-10-30): pinned above every filter and every store row, cheapest store row first after
  // them; eBay alone may carry "Best price" when a new listing really is the cheapest. Pinned here, not re-decided.
  const table = src("src/components/OffersTable.tsx");
  assert.match(table, /<PinnedMarkets links=\{pins\} product=\{product\} placement="pinned" className="mb-3" \/>/);
  assert.match(table, /eBay and Amazon are also pinned above every filter, eBay first/);
  const qv = src("src/components/QuickView.tsx");
  assert.match(qv, /<PinnedMarkets links=\{qvPins\(data/);
  // No display ads anywhere: affiliate positioning only (owner, 2026-11-26).
  assert.doesNotMatch(src("src/components/OfferRows.tsx"), /Mediavine|AdSense/);
});

test("premium members see every ad: /premium is not an ad-free page", () => {
  assert.doesNotMatch(src("src/lib/ad-free-paths.ts"), /"\/premium"/);
  assert.match(src("src/lib/ad-free-paths.ts"), /Premium is NOT ad-free/);
});
