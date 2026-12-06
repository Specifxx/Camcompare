// The gutter ad cards (owner, 2026-12-06): fixed beside the page from 1600px, eBay right, Amazon left, no Amazon price,
// every link sponsored, a tiny "Ad" line, the click tag reads "side-" and the cards sit inside the ad-free gate.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p: string) => fs.readFileSync(p, "utf8");

test("side rails: fixed in the gutters from 1600px, inside the ad gate", () => {
  const src = read("src/components/SideRails.tsx");
  assert.match(src, /^"use client";/);
  assert.match(src, /min-\[1600px\]:block/, "hidden below 1600px, where there is no gutter");
  assert.match(src, /fixed top-32/, "fixed, so the page never moves (CLS 0)");
  assert.match(src, /rel="sponsored nofollow noopener"/);
  assert.match(src, /Ad · /, "labelled Ad");
  assert.match(src, /side-\$\{kind\}/, "click tag reads side-");
  assert.doesNotMatch(src, /Sponsored/);
  const layout = read("src/app/layout.tsx");
  const at = layout.indexOf("<SideRails />");
  assert.ok(at > 0 && layout.lastIndexOf("<AdRouteGate>", at) > layout.lastIndexOf("</AdRouteGate>", at), "gated");
});
