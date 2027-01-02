// Owner, 2026-11-12: only eBay and TCGplayer are paid rows at the top; replaced 2027-01-02: Amazon is always the second row, and without a price it says so
// on its button and claims none. Source guard.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("an unpriced Amazon row is a tagged link with no number, and never an Also-check link", () => {
  const rows = readFileSync(new URL("../src/lib/offer-rows.ts", import.meta.url), "utf8");
  assert.doesNotMatch(rows, /See it on Amazon/);
  const table = readFileSync(new URL("../src/components/OffersTable.tsx", import.meta.url), "utf8");
  assert.match(table, /const amazonLink = amazonRow \? null : amazonCheck\(/);
  assert.doesNotMatch(table, /Check Amazon|Also check on Amazon/);
});

// Owner, 2026-12-05: paid rows at the top of the quick view, not below the stores. Source guard.
test("quick view: the Also-check eBay row sits above the store rows, not below them", () => {
  const qv = readFileSync(new URL("../src/components/QuickView.tsx", import.meta.url), "utf8");
  const check = qv.indexOf("<AlsoCheck");
  const stores = qv.indexOf("{data.rows.map((r0)");
  assert.ok(check > 0 && stores > 0, "both blocks are drawn");
  assert.ok(check < stores, "Also check comes before the store rows");
});
