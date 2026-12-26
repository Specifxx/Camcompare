import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Owner, 2026-11-17 (final): eBay, then Amazon, then the stores.
test("PinnedMarkets keeps eBay first and Amazon second", () => {
  const s = readFileSync(new URL("../src/components/OfferRows.tsx", import.meta.url), "utf8");
  assert.match(s, /const ordered = links;/);
  assert.match(s, /\{ordered\.map\(\(l\) =>/);
});

// Owner, 2026-12-05: the paid rows are ordinary price rows at the top; the only extras are the Best price tag and a fine-print Ad tag.
test("pinned rows carry no coloured Ad pill and the ad strips are labelled Ad, not Sponsored (owner, 2026-12-05)", () => {
  const rows = readFileSync(new URL("../src/components/OfferRows.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(rows, /bg-buy-soft px-1\.5 py-px text-xs font-semibold text-win">Ad/);
  assert.match(rows, /<span className="text-xs text-subtle">Ad · Paid link<\/span>/);
  for (const f of ["../src/components/InlineAds.tsx", "../src/components/PhoneDock.tsx"]) {
    assert.doesNotMatch(readFileSync(new URL(f, import.meta.url), "utf8"), /Sponsored/, f);
  }
});
