import test from "node:test";
import assert from "node:assert/strict";
import { brandPrices } from "../src/lib/brand-prices";

test("new and used link to their own exact model and retain minor units", () => {
  const a = { slug: "a", name: "A", lowestNew: 44852, lowestUsed: null };
  const b = { slug: "b", name: "B", lowestNew: 50900, lowestUsed: 37999 };
  assert.deepEqual(brandPrices([b, a]), [
    { condition: "New", model: a, cents: 44852 },
    { condition: "Used", model: b, cents: 37999 },
  ]);
});
test("no kit, missing price or zero placeholder becomes a body offer", () => {
  const a = { slug: "a", name: "A", lowestNew: null, lowestUsed: 0, kitFrom: 12000 };
  assert.deepEqual(brandPrices([a]), []);
  assert.deepEqual(brandPrices([]), []);
  assert.equal(brandPrices([{ ...a, lowestUsed: 500 }])[0].condition, "Used");
});
