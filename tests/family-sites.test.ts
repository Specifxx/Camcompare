import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { footerSisters } from "../src/lib/family-network";

// The footer (owner, 2026-11-03: no sister list; 2026-11-08: no link to another of our domains on every page): one
// internal link to /our-sites, which lists every other family site once (DECISIONS.md).
test("footer: no sister list, one internal link to /our-sites", () => {
  assert.deepEqual(footerSisters("cam"), []);
  const footer = readFileSync("src/components/Footer.tsx", "utf8");
  assert.doesNotMatch(footer, /footerSisters|Sister site|NETWORK_PAGE/);
  assert.match(footer, /href="\/our-sites"/);
  const page = readFileSync("src/app/our-sites/page.tsx", "utf8");
  assert.match(page, /FAMILY_SITES\.filter\(\(s\) => s\.id !== "cam" && sameSide\("cam", s\.id\)\)/);
  // Paused sites (owner, 2026-12-09) are not linked: their Vercel project answers 503.
  assert.match(page, /const PAUSED: readonly string\[\] = \["wax"\]/);
  assert.match(page, /\.filter\(\(s\) => !PAUSED\.includes\(s\.id\)\)/);
  // One site per game (owner, 2026-12-28): links between our own sites are for people; Google does not count them.
  assert.match(page, /href=\{s\.url\} rel="noopener nofollow"/);
  assert.doesNotMatch(page, /sponsored|affiliateUrl|revalidate/);
});
