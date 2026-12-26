import assert from "node:assert/strict";
import { test } from "node:test";
import { refreshExpiring } from "../src/lib/refresh-expiring";

const now = "2026-12-16T08:00:00Z";
const item = (slug: string) => ({ item: { slug } });
const scheduled = Array.from({ length: 20 }, (_, n) => item(String(n)));
const row = (product: string, hours: number) => ({
  product, retailer: "ebay", kind: "camera", kit: false, seenAt: new Date(Date.parse(now) - hours * 3600000).toISOString(),
  inStock: hours <= 72, stale: hours > 72,
});
test("recheck the only price without increasing budget, duplicating searches or reviving stock", () => {
  const rows = [row("0", 60), row("due", 51), row("expired", 74), row("unmatchable", 65)];
  const result = refreshExpiring(scheduled, [...scheduled, item("due"), item("expired")], rows, "ebay", now, 72, 0);
  const slugs = new Set(result.map(x => x.item.slug));
  assert.equal(slugs.size, 20);
  assert.ok(slugs.has("0") && slugs.has("due") && slugs.has("expired"));
  assert.equal(rows[2].inStock, false);
  assert.equal(scheduled[1].item.slug, "1");
});
test("fresh, long expired, covered, lens and kit offers leave the rotation alone", () => {
  const rows = [row("new", 12), row("old", 120), row("covered", 52), { ...row("covered", 2), retailer: "store" },
    { ...row("lens", 52), kind: "lens" }, { ...row("kit", 52), kit: true }];
  const eligible = [...scheduled, ...rows.map(x => item(x.product))];
  assert.deepEqual(refreshExpiring(scheduled, eligible, rows, "ebay", now, 72, 0), scheduled);
});
test("rotate the ten percent allowance and keep empty budgets empty", () => {
  const rows = ["a", "b", "c", "d"].map(x => row(x, 60));
  const eligible = [...scheduled, ...rows.map(x => item(x.product))];
  const runs = [0, 1].map(slot => refreshExpiring(scheduled, eligible, rows, "ebay", now, 72, slot));
  for (const run of runs) assert.equal(run.filter(x => !scheduled.includes(x)).length, 2);
  assert.equal(new Set(runs.flat()).size, 24);
  assert.deepEqual(refreshExpiring([], eligible, rows, "ebay", now, 72, 0), []);
});
