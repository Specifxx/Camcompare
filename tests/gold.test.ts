// Bronze, Silver, Gold, Diamond (owner, 2026-12-25; DECISIONS.md): what the plan page says and what the tools are built on.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { DIAMOND_PRICE, GOLD_PRICE, GOLD_TOOLS, SILVER_NEXT, SILVER_NOW, perMonth, usd, RISE_AT, RISE_DAY, RISE_HEADLINE, RISE_LINE, RISE_NOTE_FROM, passLine, riseNoteOn, silverPrice } from "../src/lib/plans";
import { PREVIEW_ROWS, previewOf, viewOf, type GoldFile, type GoldRow } from "../src/lib/gold-tools";
import { buildGold, foldDay, NOT_A_STORE, readGold, storePrices, type GoldProduct } from "../src/lib/gold-file";
import { PLAN_SITE } from "../src/lib/plan-config";
import type { GoldOffer as Offer } from "../src/lib/gold-source";

const read = (p: string) => readFileSync(p, "utf8");

test("the page shows what the shared service bills", () => {
  assert.deepEqual([SILVER_NOW, SILVER_NEXT, GOLD_PRICE, DIAMOND_PRICE].map((p) => [usd(p.month), usd(p.year)]), [["$5.99", "$49.99"], ["$7.79", "$64.99"], ["$9.99", "$79.99"], ["$79.99", "$799.99"]]);
  for (const p of [SILVER_NOW, SILVER_NEXT, GOLD_PRICE, DIAMOND_PRICE]) assert.ok(Math.abs(perMonth(p) * 12 - p.year) < 0.13, "a yearly price never reads cheaper than it is");
});

test("Silver's next rise (owner, 2027-01-01): 30% to $7.79 and $64.99 from 1 March 2027 in Sydney, said on the page until then", () => {
  assert.equal(RISE_AT, Date.parse("2027-03-01T00:00:00+11:00"));
  assert.equal(RISE_DAY, "1 March 2027");
  assert.deepEqual([silverPrice(RISE_AT - 1), silverPrice(RISE_AT)], [SILVER_NOW, SILVER_NEXT]);
  assert.deepEqual([RISE_NOTE_FROM - 1, RISE_NOTE_FROM, RISE_AT - 1, RISE_AT].map(riseNoteOn), [false, true, true, false]);
  assert.deepEqual([RISE_AT - 1, RISE_AT].map((t) => passLine(t).find((p) => p.id === "month")?.price), [6.99, 8.99], "a month's pass always costs more than a month of the plan");
  // What waiting costs, in figures that add up, and the promise to members (owner: "a cost for the delay", "every 3 months").
  assert.equal(RISE_HEADLINE, "Silver goes up 30% on 1 March 2027.");
  for (const w of ["US$5.99 to US$7.79 a month", "US$49.99 to US$64.99 a year", "waiting costs you US$21.60 more a year", "every three months, but never for members who stay"]) assert.ok(RISE_LINE.includes(w), w);
});

const row = (i: number, o: Partial<GoldRow> = {}): GoldRow => ({
  id: String(i), name: `Box ${i}`, href: `/card/${i}`, img: null, set: "Set", kind: "sealed", now: 3000, p1: 2, p7: 5 + i, p30: 9, stores: 4, s14: 8, lo: 2950, hi: 6000, up: 4, score: 80, med: 3900, spark: [1, 2, 3], ...o,
});
const file: GoldFile = {
  v: 1, market: "US", currency: "USD", through: "2026-12-25", days: 60, rows: Array.from({ length: 12 }, (_, i) => row(i)),
  stores: ["A", "B", "C", "D"].map((name, k) => ({ name, p: Object.fromEntries(Array.from({ length: k ? 12 : 10 }, (_, i) => [i, 3000 + k * 50])) })),
};

test("every tool draws rows, and the free page never carries more than the first few", () => {
  for (const t of GOLD_TOOLS) {
    const all = viewOf(t.id, file);
    assert.ok(all.rows.length > 0, t.id);
    assert.ok(previewOf(t.id, file).rows.length <= PREVIEW_ROWS, t.id);
    for (const r of all.rows) assert.equal(r.cells.length, all.cols.length, t.id);
  }
});

const offer = (source: string, cents: number, o: Partial<Offer> = {}): Offer => ({ source, market: "US", cents, inStock: true, ...o });
const product = (offers: Offer[], id = "1"): GoldProduct => ({ id, name: `Box ${id}`, image: null, set: null, offers });

test("the tools are built on stores' own prices only: no TCGplayer, eBay, Amazon or Cardmarket row gets in", () => {
  for (const k of ["tcgplayer", "ebay", "ebay_us", "amazon", "cardmarket"]) assert.match(k, NOT_A_STORE);
  const by = storePrices([offer("tcgplayer", 100), offer("ebay", 200), offer("shop", 900), offer("other", 800, { inStock: false }), offer("abroad", 100, { market: "UK" })], "US");
  assert.deepEqual([...by], [["shop", 900]]);
});

test("the history keeps a point per change, counts the stores, and writes a sold-out product as sold out", () => {
  let h = foldDay(null, 100, [product([offer("a", 900), offer("b", 950)])]);
  h = foldDay(h, 101, [product([offer("a", 900), offer("b", 950)])]);
  h = foldDay(h, 102, [product([offer("a", 890)])]);
  h = foldDay(h, 102, [product([offer("a", 880)])]);
  h = foldDay(h, 103, [product([])]);
  assert.deepEqual(h.series.US["1"], [[100, 900, 2], [102, 880, 1], [103, null, 0]]);
  assert.deepEqual([h.since, h.through], [100, 103]);
  assert.deepEqual(buildGold(h, [product([])], (k) => k), [], "a market with almost nothing gets no file");
});

test("the prepared files read back, every product link and every link the plans list is a page", () => {
  const us = readGold("US");
  assert.ok(us && us.rows.length >= 5);
  for (const r of us.rows) assert.match(r.href, /^\/(cameras|lenses)\/[a-z0-9-]+$/);
  assert.equal(readGold("../x"), null);
  assert.deepEqual([PLAN_SITE.itemHref("/cameras/a", "uk"), PLAN_SITE.itemHref("/cameras/a", "us"), PLAN_SITE.itemHref("/account", "uk")], ["/uk/cameras/a", "/cameras/a", "/account"]);
  assert.equal(PLAN_SITE.toolHref("movers"), "/premium/movers");
  for (const f of PLAN_SITE.silver) assert.ok(existsSync(`src/app${f.href}/page.tsx`), f.href);
});

test("the Premium drop-down is in the header and in the phone menu, and the tools are noindex, static pages", () => {
  assert.match(read("src/components/Header.tsx"), /<PremiumMenu /);
  assert.match(read("src/components/Header.tsx"), /<PremiumMenuList /);
  assert.match(read("src/app/premium/[tool]/page.tsx"), /robots: \{ index: false/);
  assert.match(read("src/app/premium/[tool]/page.tsx"), /export const dynamicParams = false/);
  // A member's list is read from the day's own file on main.
  assert.match(read("next.config.js"), /source: "\/api\/gold\/:market\(US\|UK\|AU\|SG\)"/);
  assert.match(read(".github/workflows/refresh-prices.yml"), /npx tsx scripts\/gold\.ts[\s\S]*for f in data\/gold /);
});
