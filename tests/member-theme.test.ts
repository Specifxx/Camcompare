import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The member's banner on /premium reads its text colour from plans.css, so its light ground must follow the same switch. On 25 Dec 2026
// it did not here, and a member saw dark words on a dark banner.
test("the member banner turns light with the same rule as the plan page", () => {
  const css = (name: string) => readFileSync(`src/components/plans/${name}.css`, "utf8");
  const banner = css("member");
  const light = css("plans").match(/^(@media \(prefers-color-scheme: light\)|:root\S*) (?:\.pl )?\{/m);
  assert.ok(light, "plans.css has a light theme");
  const want = light[1].startsWith("@media") ? `${light[1]} {\n  .pl-you {` : `${light[1]} .pl-you {`;
  assert.ok(banner.includes(want), `member.css follows ${light[1]}`);
});
