import assert from "node:assert/strict";
import { test } from "node:test";
import type { Offer } from "../src/lib/offers";
import { retailer } from "../src/lib/retailers";
import { addOnce } from "../src/lib/sources/structured";

// Ace Photo's page for this lens, 2 Jan 2027: the same Product in three JSON-LD blocks.
const row = { product: "canon-rf-16mm-f2-8-stm", retailer: "ace-photo", url: "https://acephoto.net/holding/canon-rf16mm-f2-8-stm-lens/", title: "Canon RF - 16mm f/2.8 STM Lens", condition: "new", price: 25900, inStock: true } as Offer;

test("a product a page states three times is one row", () => {
  const offers: Offer[] = [];
  for (let i = 0; i < 3; i++) addOnce(offers, { ...row });
  assert.equal(offers.length, 1);
});

test("another price, condition or page is still its own row", () => {
  const offers: Offer[] = [];
  addOnce(offers, row);
  addOnce(offers, { ...row, condition: "used", price: 22499 });
  addOnce(offers, { ...row, price: 27900 });
  addOnce(offers, { ...row, url: "https://acephoto.net/other/" });
  assert.equal(offers.length, 4);
});

test("Ace Photo sells in the US, new and used", () => {
  const r = retailer("ace-photo");
  assert.equal(r?.market, "us");
  assert.deepEqual(r?.conditions, ["new", "used"]);
});
