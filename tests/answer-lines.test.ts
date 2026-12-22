import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { backedNew, mostWanted, productLine, storeOffers, wantedLine } from "../src/lib/answer-lines";
import { offersFor, offersGeneratedAt, publishedCameras, publishedLenses } from "../src/lib/catalog";
import { MARKET_CODES } from "../src/lib/markets";
import type { Offer } from "../src/lib/offers";

const offer = (o: Partial<Offer>): Offer => ({
  product: "sony-a7-iv", kind: "camera", retailer: "abt", condition: "new", price: 199_800, currency: "USD", url: "https://example.com/x", title: "x",
  seller: null, inStock: true, kit: false, mount: null, seenAt: "2026-12-22T00:00:00Z", sourceId: null, ...o,
});

test("a first line's price is a store's own, body only and backed by a second store or the launch price", () => {
  const abt = offer({});
  const near = offer({ retailer: "focus-camera", price: 229_800 });
  const far = offer({ retailer: "focus-camera", price: 254_900 });
  assert.equal(backedNew([near, abt], null), abt);
  // One shop far under every other, or a price nobody backs, says nothing.
  assert.equal(backedNew([abt, far], null), null);
  assert.equal(backedNew([abt], null), null);
  // Alone, it must sit near the maker's launch price: not a scalper's (X100VI, $2,549 against $1,599) and not half of it.
  assert.equal(backedNew([abt], 209_900), abt);
  assert.equal(backedNew([offer({ price: 254_900 })], 159_900), null);
  // Never eBay, Amazon, a kit, a sold-out row or a stale price.
  for (const x of [offer({ retailer: "ebay", price: 150_000 }), offer({ retailer: "amazon", price: 150_000 }), offer({ kit: true, price: 150_000 }), offer({ inStock: false, price: 150_000 }), offer({ stale: true, price: 150_000 })])
    assert.equal(backedNew([x, near, abt], null), abt);
});

test("every line has a price, a place and the day of the check, and its product page says the same price", () => {
  for (const m of MARKET_CODES) {
    const at = offersGeneratedAt(m);
    if (!at) continue;
    const year = at.slice(0, 4);
    for (const list of [publishedCameras(), publishedLenses()]) {
      const wanted = mostWanted(list, m);
      const line = wantedLine(wanted, m, at);
      if (!line) continue;
      assert.match(line, /[$£€]\d/);
      assert.ok(line.includes(year) && line.length < 190, line);
      if (!line.startsWith("Cheapest")) continue;
      const own = wanted.find((p) => line === productLine(p, m, at));
      assert.ok(own, `no product page says: ${line}`);
      assert.ok(storeOffers(offersFor(own.slug, m)).length > 0);
    }
  }
});

test("the line stands right under the heading, where a reader that keeps 200 characters finds it", () => {
  for (const f of ["src/views/HomeView.tsx", "src/views/BrowseView.tsx", "src/views/CameraView.tsx", "src/views/LensView.tsx", "src/views/UsedView.tsx", "src/views/BrandView.tsx", "src/views/MountView.tsx", "src/views/CompareCameraPricesView.tsx", "src/components/curated/DigicamsView.tsx", "src/components/curated/ViralView.tsx", "src/components/curated/GadgetView.tsx", "src/components/curated/HubView.tsx", "src/components/curated/UseView.tsx"])
    assert.match(readFileSync(f, "utf8"), /<\/h1>\s*<AnswerLine /, f);
  assert.equal([...readFileSync("src/views/DealsView.tsx", "utf8").matchAll(/<\/h1>\s*\{line\}/g)].length, 4);
});
