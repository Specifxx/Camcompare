import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { offerPhase } from "../src/lib/offer-calendar";

test("the named shopping days land on their own dates every year, and none is guessed (owner, 2026-11-30)", () => {
  const at = (iso: string) => offerPhase(Date.parse(iso));
  assert.equal(at("2026-12-14T17:00:00Z"), "greenMonday", "the second Monday of December");
  assert.equal(at("2026-12-15T17:00:00Z"), "lastOrders");
  assert.equal(at("2027-12-13T17:00:00Z"), "greenMonday");
  assert.equal(at("2026-12-26T17:00:00Z"), "boxingDay");
  assert.equal(at("2026-12-27T17:00:00Z"), "afterChristmas");
  assert.equal(at("2027-02-06T17:00:00Z"), "lunarNewYear");
  assert.equal(at("2027-02-08T17:00:00Z"), "lunarNewYear");
  assert.equal(at("2027-02-09T17:00:00Z"), "valentines");
  assert.equal(at("2027-02-15T17:00:00Z"), "everyday");
  assert.equal(at("2027-11-11T17:00:00Z"), "singlesDay");
  assert.equal(at("2027-11-25T17:00:00Z"), "everyday", "Thanksgiving itself");
  assert.equal(at("2027-11-26T17:00:00Z"), "blackFriday");
  assert.equal(at("2027-11-28T17:00:00Z"), "blackFriday");
  assert.equal(at("2027-11-29T17:00:00Z"), "cyberMonday");
  assert.equal(at("2027-11-30T17:00:00Z"), "christmas");
  assert.equal(at("2028-01-26T17:00:00Z"), "lunarNewYear");
  assert.equal(at("2028-11-24T17:00:00Z"), "blackFriday", "the day after the fourth Thursday");
  // The year BF_MODE ran TCGplayer's own sale, its end hands straight to Christmas.
  assert.equal(at("2026-11-30T23:30:00Z"), "christmas");
  const src = readFileSync("src/lib/offer-calendar.ts", "utf8");
  assert.doesNotMatch(src, /prime day"|click frenzy"|eofy"/i, "announced sales are site events, never guessed dates");
});
