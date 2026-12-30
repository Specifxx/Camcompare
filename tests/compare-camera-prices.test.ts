import "./helpers/no-css";
import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import type { Metadata } from "next";
import { MARKET_CODES, type MarketCode } from "../src/lib/markets";
import { abs } from "../src/lib/site";

// The view and the sitemap import components with JSX at module level, and
// SpecHighlights evaluates JSX when its module loads (via ProductCard ->
// QuickView), so React must be on globalThis before either module is
// imported. Static imports run before this assignment, so both modules are
// loaded dynamically in load() below instead.
(globalThis as { React?: unknown }).React = React;
const load = async () => ({
  sitemap: (await import("../src/app/sitemap")).default,
  view: await import("../src/views/CompareCameraPricesView"),
});

test("compare camera prices: head page in every market, Canon and Sony brand pages in the US", async () => {
  const { sitemap, view } = await load();
  const { compareCameraPricesMetadata, compareIndexable, COMPARE_BRANDS } = view;
  const urls = new Set(sitemap().map((e) => e.url));
  for (const m of MARKET_CODES) {
    assert.ok(compareIndexable(m), `${m} has enough priced cameras for a compare page`);
    const path = m === "us" ? "/compare-camera-prices" : `/${m}/compare-camera-prices`;
    assert.ok(urls.has(abs(path)), `${path} is in the sitemap`);
    const md = compareCameraPricesMetadata(m);
    assert.equal(md.alternates?.canonical, path, `canonical of ${path}`);
    assert.ok(typeof md.title === "string" && md.title.length <= 40, `title fits with the site suffix: ${md.title}`);
    assert.ok(typeof md.description === "string" && md.description.length <= 160, "description fits");
    for (const href of Object.values(md.alternates?.languages ?? {})) assert.ok(urls.has(abs(String(href))), `hreflang ${href} is in the sitemap`);
  }
  for (const b of COMPARE_BRANDS) {
    const path = `/compare-${b.slug}-camera-prices`;
    assert.ok(urls.has(abs(path)), `${path} is in the sitemap`);
    const md = compareCameraPricesMetadata("us", b.slug);
    assert.equal(md.alternates?.canonical, path);
    // US-only: the hreflang set names only the US page (en-US and x-default both point at it).
    assert.deepEqual(Object.values(md.alternates?.languages ?? {}).sort(), [path, path], "brand hreflang is the US page only");
  }
});

test("compare camera prices: counts come from the site's own offers, lists are cheapest first", async () => {
  const { view } = await load();
  const { compareCameraPricesData, compareFaq, COMPARE_BRANDS } = view;
  const us = compareCameraPricesData("us");
  assert.ok(us.pricedCount >= 250, `US priced cameras: ${us.pricedCount}`);
  assert.ok(us.retailerCount >= 10, `US retailers with a camera price: ${us.retailerCount}`);
  const news = us.cheapestNew.map((c) => c.lowestNew as number);
  assert.deepEqual([...news].sort((a, b) => a - b), news, "cheapest new is cheapest first");
  const used = us.cheapestUsed.map((c) => c.lowestUsed as number);
  assert.deepEqual([...used].sort((a, b) => a - b), used, "cheapest used is cheapest first");
  const priciest = us.priciestNew.map((c) => c.lowestNew as number);
  assert.deepEqual([...priciest].sort((a, b) => b - a), priciest, "highest-priced is dearest first");
  // By-brand counts add up to the priced total: every camera has exactly one brand.
  assert.equal(us.byBrand.reduce((n, b) => n + b.count, 0), us.pricedCount);
  // By type covers only the types with a hub page: drone, compact and
  // smart-glasses cameras are priced but have no /cameras/type/<type> hub,
  // so the section sums to the priced total only once those are counted too.
  const byTypeSum = us.byType.reduce((n, t) => n + t.count, 0);
  const noHubType = us.priced.filter((s) => !us.byType.some((t) => t.key === s.type));
  assert.equal(byTypeSum + noHubType.length, us.pricedCount);
  for (const t of us.byType) assert.equal(t.count, us.priced.filter((s) => s.type === t.key).length, `${t.key} count is exact`);
  for (const b of COMPARE_BRANDS) {
    const d = compareCameraPricesData("us", b.slug);
    assert.ok(d.pricedCount >= 40, `${b.name} priced cameras in the US: ${d.pricedCount}`);
    assert.ok(d.priced.every((c) => c.brand === b.slug), "brand page lists only that brand");
  }
  for (const m of MARKET_CODES) {
    const faq = compareFaq(m, compareCameraPricesData(m));
    assert.ok(faq.length >= 3);
    for (const [q, a] of faq) {
      assert.ok(q.length > 10 && a.length > 20, "FAQ entries are real text");
      assert.ok(!/most popular|most searched|best-selling/i.test(`${q} ${a}`), "no invented popularity claim");
    }
  }
});
