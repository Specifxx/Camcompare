// Mobile bug fixes, 2026-12-02 (DexCompare BUG-01 to BUG-08, adapted to CamCompare): source guards so the fixes cannot silently regress.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("BUG-01: a row's buy link is the store's product page, never a checkout permalink; the cart permalink is cart-only", () => {
  const rows = read("src/lib/offer-rows.ts");
  assert.match(rows, /href = affiliateUrl\(o\.retailer, o\.url/);
  assert.doesNotMatch(read("src/lib/affiliate.ts"), /cart\//);
  const item = read("src/components/OfferRows.tsx");
  assert.match(item, /<OutboundLink href=\{row\.href\}/);
});

test("BUG-02: Amazon uses the buy button, and the cheapest row (incl. eBay's pinned row) gets the big Best price pill", () => {
  const rows = read("src/components/OfferRows.tsx");
  assert.match(rows, /return "btn-buy";/);
  assert.doesNotMatch(rows, /btn-amazon/);
  assert.match(rows, /rounded-full bg-buy px-2\.5 py-0\.5 text-xs font-black uppercase tracking-wide text-buy-fg/);
});

test("BUG-03: the search inputs are 16px, so iOS Safari does not zoom or clip the entered text", () => {
  const sb = read("src/components/SearchBox.tsx");
  assert.match(sb, /h-11 w-full rounded-xl border border-line bg-surface px-3 text-base/);
  const browser = read("src/components/Browser.tsx");
  assert.match(browser, /placeholder=\{`Search .*`\} aria-label="Search" className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-base"/);
});

test("BUG-04: the browse page's filters sit behind a Filters button on phones", () => {
  const browser = read("src/components/Browser.tsx");
  assert.match(browser, /Filters\{active > 0 \? ` \(\$\{active\}\)` : ""\}/);
  assert.match(browser, /btn-ghost lg:hidden/);
});

test("BUG-05: eBay's price is the delivered price (item + postage), labelled on the row; stores carry no shipping data", () => {
  assert.match(read("src/lib/sources/ebay.ts"), /the offer's price is\n \* the delivered price \(item \+ postage\)/);
  assert.match(read("src/components/OfferRows.tsx"), /incl\. postage/);
});

test("BUG-06: the inline ad block no longer reserves 384px of empty space", () => {
  const ads = read("src/components/InlineAds.tsx");
  assert.doesNotMatch(ads, /min-h-\[384px\]/);
  assert.match(ads, /min-h-\[340px\]/);
});

test("BUG-07: the shared buy button is 44px tall", () => {
  const css = read("src/app/globals.css");
  assert.match(css, /\.btn \{\n    @apply inline-flex items-center justify-center gap-1\.5 rounded-xl px-4 py-3/);
});

test("BUG-08: rows and the hero show 'In stock as of' from the offer's seenAt, never a bare 'In stock'", () => {
  const built = read("src/lib/offer-rows.ts");
  assert.match(built, /seenAt: o\.seenAt/);
  const rows = read("src/components/OfferRows.tsx");
  assert.match(rows, /<SeenAgo at=\{row\.seenAt\} \/>/);
  assert.match(rows, /<SeenAgo at=\{l\.seenAt\} \/>/);
  const hero = read("src/components/PriceBox.tsx");
  assert.match(hero, /<SeenAgo at=\{o\.seenAt\} \/>/);
});

test("Premium ad-free never existed here: no ad-free code to remove", () => {
  assert.doesNotMatch(read("src/app/layout.tsx"), /ADFREE|AdFreeSync|data-adfree/);
  assert.doesNotMatch(read("src/app/globals.css"), /data-adfree/);
});
