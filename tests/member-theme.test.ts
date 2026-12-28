import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The member's page on /premium takes every colour from plans.css, so it can never be on another theme than the plans. On 25 Dec 2026 it
// had a ground of its own, and a member saw dark words on a dark banner.
test("the member's page has no colours or theme rule of its own", () => {
  const css = readFileSync("src/components/plans/member.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(css, /data-theme|prefers-color-scheme|:root|\.dark/);
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(/i);
});
