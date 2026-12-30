// The camera and lens pages in the quick view's order (owner, 2026-12-30: "I want that structure for our item pages as well.
// Right now we have the best price on the item page. I don't like that").
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const read = (f: string) => readFileSync(f, "utf8");
const inOrder = (s: string, parts: string[]) => parts.reduce((at, p) => { const i = s.indexOf(p, at); assert.ok(i >= 0, `${p} in its place`); return i; }, 0);

test("left: photo, name, alert; right: eBay, price history, then the price rows", () => {
  const top = read("src/components/ItemTop.tsx");
  inOrder(top, ['data-item="photo"', 'data-item="head"', 'data-item="alert"', "{ebay}", 'data-item="history"', 'data-item="rows"']);
  for (const [at, n] of [["head", 1], ["ebay", 2], ["history", 3], ["alert", 4], ["rows", 5]] as const) assert.match(top, new RegExp(`data-item="${at}"[^>]*order-${n} `), `a phone reads ${at} as block ${n}`);
});

test("both pages use it, with no best-price box and one copy of each block", () => {
  assert.ok(!existsSync("src/components/PriceBox.tsx"));
  for (const v of ["CameraView", "LensView"]) {
    const s = read(`src/views/${v}.tsx`);
    assert.equal(s.split("<ItemTop").length, 2, v);
    assert.equal(s.split("<OffersTable").length, 2, v);
    assert.doesNotMatch(s, /PriceBox|<PriceHistory/, v);
  }
  assert.doesNotMatch(read("src/components/OffersTable.tsx"), /<EbayPanel|<ItemEbay/, "eBay's listings show once");
});
