// The quick view's order (owner, 2026-12-28: the listings "should be at the very, very top of the quick view").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const qv = readFileSync("src/components/QuickView.tsx", "utf8");

test("the quick view: cheapest price by the name, then eBay's listings, the price history, the rows, and the rest", () => {
  const at = ["<CheapestLine", "<EbayListingTiles", "<QuickHistory", "<PinnedMarkets", "{data.rows.map((r0)", "<PriceAlert", "<SpecHighlights"].map((x) => qv.indexOf(x));
  assert.ok(at.every((n, i) => n > 0 && (i === 0 || n > at[i - 1])), at.join());
});

test("an eBay tile says how old a stale price is and claims no photo", () => {
  const rows = readFileSync("src/components/OfferRows.tsx", "utf8");
  const tile = rows.slice(rows.indexOf("export function EbayListingTiles"), rows.indexOf("export function AlsoCheck"));
  assert.match(tile, /o\.stale \?[\s\S]*Last known price/);
  assert.match(tile, /<OutboundLink /);
  assert.doesNotMatch(tile, /<img|amazon until/);
});
