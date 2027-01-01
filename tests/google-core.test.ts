import "./helpers/no-css";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import React from "react";
import { publishedCameras, publishedLenses } from "../src/lib/catalog";
import { addressInGoogleCore, googleRobots, inGoogleCore, NOT_FOR_GOOGLE } from "../src/lib/google-core";
import { EARNED } from "../src/lib/google-earned";
import { alternates, pageMeta } from "../src/lib/seo";

// The owner, 31 December 2026: "lets cut down on stuff to make our SEO better - less is more".
// The full list imports components with JSX at module level (as in seo.test.ts).
(globalThis as { React?: unknown }).React = React;
const pages = async () => ({ all: (await import("../src/lib/all-pages")).allPages(), google: (await import("../src/app/sitemap")).default() });

test("Google's list is short and part of the full list, which IndexNow keeps", async () => {
  const { all, google } = await pages();
  const full = new Set(all.map((e) => e.url));
  assert.ok(google.length > 200 && google.length < 1100, `${google.length} addresses for Google`);
  assert.ok(google.length < full.size / 2, "less than half of what we list");
  for (const e of google) assert.ok(full.has(e.url), e.url);
  assert.match(readFileSync("scripts/indexnow-submit.ts", "utf8"), /all-pages\.xml/);
  assert.match(readFileSync("src/app/all-pages.xml/route.ts", "utf8"), /"X-Robots-Tag": "noindex"/);
});

test("a market other than the US keeps its home and its price comparison only", () => {
  for (const p of ["/uk", "/sg/compare-camera-prices"]) assert.equal(addressInGoogleCore(p), true, p);
  for (const p of ["/uk/deals", "/eu/brands/sony", "/au/cameras/sony-a7-iv", "/sg/accessories/storage"]) assert.equal(addressInGoogleCore(p), false, p);
});

test("a product is in by the year it was announced, or because somebody reached it from Google; never by stock or price", () => {
  const newLens = publishedLenses().find((l) => l.announced >= "2024")!;
  const oldLens = publishedLenses().find((l) => l.announced < "2024" && !EARNED.has(`/lenses/${l.slug}`))!;
  const newCam = publishedCameras().find((c) => c.announced >= "2020")!;
  assert.equal(inGoogleCore(`/lenses/${newLens.slug}`), true);
  assert.equal(inGoogleCore(`/lenses/${oldLens.slug}`), false);
  assert.equal(inGoogleCore(`/cameras/${newCam.slug}`), true);
  assert.equal(inGoogleCore(`/compare/${newCam.slug}-vs-${oldLens.slug}`), false);
  for (const p of EARNED) assert.equal(inGoogleCore(p), true, p);
  assert.doesNotMatch(readFileSync("src/lib/google-core.ts", "utf8"), /offersFor|inStock/);
});

test("a page kept from Google stays open to every other engine, and a kept page says nothing of its own", () => {
  assert.deepEqual(googleRobots("/cameras"), {});
  assert.deepEqual(googleRobots("/community"), { robots: NOT_FOR_GOOGLE });
  assert.deepEqual(NOT_FOR_GOOGLE, { index: true, follow: true, googleBot: "none" });
  const meta = (market: "us" | "uk", index?: boolean) => pageMeta({ title: "t", description: "d", path: "/deals", market, index });
  assert.equal(meta("us").robots, undefined);
  assert.deepEqual(meta("uk").robots, NOT_FOR_GOOGLE);
  assert.deepEqual(meta("uk", false).robots, { index: false, follow: true });
});

test("hreflang names only copies Google may read", () => {
  assert.deepEqual(Object.keys(alternates("/deals").languages!).sort(), ["en-US", "x-default"]);
  assert.ok(Object.keys(alternates("/").languages!).includes("en-GB"));
});

test("the Google-only tag never spells out noindex: Brave (Claude's search) drops a page whose <head> holds the word", () => {
  const files = ["src/lib/google-core.ts"];
  for (const f of files) {
    const code = readFileSync(f, "utf8").split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join("\n");
    assert.match(code, /googleBot: "none"/, f);
    assert.doesNotMatch(code, /googleBot: \{ index: false|name="googlebot" content="noindex/, f);
  }
});
