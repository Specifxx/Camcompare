// No ads on account, sign-in, collection, watches or giveaway pages (lib/ad-free-paths.ts, 2026-11-19). Premium is NOT
// ad-free (owner, 2026-12-02): premium members see every ad, so /premium is not in the list.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { adFreePath } from "../src/lib/ad-free-paths";

test("the utility and conversion pages are ad-free", () => {
  for (const p of ["/account", "/account/verify?t=1", "/collection", "/watching", "/giveaway", "/login"]) assert.equal(adFreePath(p), true, p);
  for (const p of ["/", "/card/x", "/sealed", "/premiums", "/sets/premium-pack", "/premium", "/premium/return", null]) assert.equal(adFreePath(p), false, String(p));
});

test("the layout's ad units sit inside the gate", () => {
  const src = readFileSync(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
  for (const unit of ["<PhoneDock"]) {
    const at = src.indexOf(unit);
    assert.ok(at > 0, unit);
    assert.ok(src.lastIndexOf("<AdRouteGate>", at) > src.lastIndexOf("</AdRouteGate>", at), `${unit} is gated`);
  }
});
