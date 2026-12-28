import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// TRAFFIC GATE (owner, 19 Dec 2026): ordinary ads only at consistently 100 visitors a day, pop-ups only at 200. Every ad or
// pop-up switch in src/ must carry the gate (src/lib/traffic-gate.ts), and the build must read the daily file.
const ADS = ["AD_BANNERS_ON", "DEAL_STRIP_ON", "DEAL_STRIP_PHONE_ON", "DOCK_ADS_ON", "GUTTER_ADS_ON", "INLINE_ADS_ON", "PHONE_DOCK_ADS_ON", "PHONE_DOCK_ON", "PHONE_TCG_ON", "PHONE_TOP_ON", "PROMO_CARD_ON", "RAIL_DOCK_ON", "SIDE_RAILS_ON", "SITE_BANNER_ON", "TOP_SHELF_ON"];
const POPUPS = ["CORNER_CARD_ON", "DEALS_POPUP_ON", "PROMO_POP_ON", "SITE_TAKEOVER_ON", "SUGGEST_ON", "TAKEOVER_ON"];
const files = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : /\.tsx?$/.test(f) ? [join(d, f)] : []));

test("every ad switch carries ADS_ON and every pop-up switch POPUPS_ON", () => {
  let seen = 0;
  for (const f of files("src")) {
    for (const line of readFileSync(f, "utf8").split("\n")) {
      const m = /^export const ([A-Z_]+) = /.exec(line);
      if (!m) continue;
      if (ADS.includes(m[1])) { seen++; assert.match(line, /&& ADS_ON/, `${f}: ${m[1]}`); }
      if (POPUPS.includes(m[1])) { seen++; assert.match(line, /&& POPUPS_ON/, `${f}: ${m[1]}`); }
    }
  }
  assert.ok(seen > 0);
});

test("the build reads the daily gate file, and pop-ups never run without ads", () => {
  const cfg = readdirSync(".").find((f) => f.startsWith("next.config."))!;
  assert.match(readFileSync(cfg, "utf8"), /trafficGateEnv\("cam"\)/);
  assert.match(readFileSync("src/lib/traffic-gate.ts", "utf8"), /export const POPUPS_ON = ADS_ON && /);
});

test("not a trading-card site: ads and pop-ups run whatever the traffic (owner, 2026-12-28)", async () => {
  const g = await import("../src/lib/traffic-gate");
  assert.equal(g.ADS_ON, true);
  assert.equal(g.POPUPS_ON, true);
});
