// The product page's history files (lib/history-chart.ts): what a visitor's file and a Premium member's file may hold.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fullHistoryPath, historyJsonPath, lastDays, storeDays } from "../src/lib/history-chart";

test("the shops' change-points become one row a day, and a day no shop had it is left out", () => {
  const d = storeDays([[20800, 10000, 2], [20802, null, 0], [20804, 9500, 1]], 20805);
  assert.deepEqual(d.map((x) => x.new), [10000, 10000, 9500, 9500]);
  assert.equal(d.length, 4);
  assert.ok(d.every((x) => !x.archived && x.used === undefined));
  assert.deepEqual(storeDays(undefined, 20805), []);
});

test("a range counts back from the newest day; All is everything; no days is no crash", () => {
  const d = storeDays([[20790, 10000, 2]], 20805);
  const last = d[d.length - 1].day;
  assert.equal(lastDays(d, 7, last).length, 8);
  assert.equal(lastDays(d, 1, last).length, 2);
  assert.equal(lastDays(d, Infinity, last).length, d.length);
  assert.deepEqual(lastDays([], 7, ""), []);
});

test("the two files live at different addresses", () => {
  assert.notEqual(historyJsonPath("us", "x"), fullHistoryPath("us", "x"));
});
