import { test } from "node:test";
import assert from "node:assert/strict";
import { newestDate, offeredToGoogle, saleWeekInSeason } from "../src/lib/sitemap-rules";

test("pages for shops, partners and legal words are not offered to Google", () => {
  for (const p of ["/advertise", "/contact", "/widgets", "/embed", "/list-your-store", "/creators", "/terms"]) assert.equal(offeredToGoogle(p, "2026-12-25"), false, p);
  for (const p of ["/", "", "/about", "/methodology", "/sets/x", "/stores", "/stores/some-shop"]) assert.equal(offeredToGoogle(p, "2026-12-25"), true, p);
});

test("the Black Friday and Cyber Monday pages are offered from October to a week after the sales, in every country", () => {
  assert.equal(offeredToGoogle("/black-friday", "2026-12-25"), false);
  assert.equal(offeredToGoogle("/uk/cyber-monday", "2026-12-08"), false);
  assert.equal(offeredToGoogle("/uk/cyber-monday", "2027-11-20"), true);
  assert.equal(saleWeekInSeason("2027-10-01"), true);
  assert.equal(saleWeekInSeason("2027-09-30"), false);
});

test("the newest known date wins, and no date is invented", () => {
  assert.equal(newestDate([undefined, new Date("2026-12-01"), new Date("2026-12-20")])?.toISOString().slice(0, 10), "2026-12-20");
  assert.equal(newestDate([undefined]), undefined);
});

test("camera lists by type, sensor and use ask for a place in Google for the US copy only (2026-12-25)", async () => {
  (globalThis as { React?: unknown }).React = (await import("react")).default;
  const { hubIndexable, hubLive, LIST_MARKET, TYPE_HUBS } = await import("../src/lib/hubs");
  assert.equal(LIST_MARKET, "us");
  assert.ok(TYPE_HUBS.some((h) => hubLive(h, "uk")), "the UK's copies stay live and linked");
  assert.ok(TYPE_HUBS.every((h) => !hubIndexable(h, "uk")));
  assert.ok(TYPE_HUBS.some((h) => hubIndexable(h, "us")));
});
