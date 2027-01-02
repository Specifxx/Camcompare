import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { amazonCheck } from "../src/lib/offer-rows";
import { buyButtonClass, checkButtonLabel, DEAL_LABEL } from "../src/lib/buy-button";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// Owner, 2 January 2027: "ALL OTHER VIEW DEALS SHOULD BE GREY - BUT THE EBAY AND TCG PLAYER AND AMAZON ONES ARE GREEN ... EVEN IF THERE ISNT A PRICE
// - THE TOP THREE ROWS SHOULD BE 1. TCGPLAYER, 2. EBAY, 3. AMAZON - AND IF THERE IS NO PRICE JUST MAKE THE BUTTON SAY "CHECK ON XXX"".
// This site has no TCGplayer, so eBay and then Amazon open the rows.
test("two green buttons, every other store grey, and the no-price words", () => {
  for (const s of ["ebay", "ebay-gb", "amazon", "amazon-au"]) assert.equal(buyButtonClass(s), "btn-deal");
  assert.equal(buyButtonClass("some-store"), "btn-store");
  assert.equal(DEAL_LABEL, "View deal");
  assert.deepEqual(["ebay", "amazon"].map(checkButtonLabel), ["Check on eBay", "Check on Amazon"]);
  const css = read("src/app/globals.css");
  assert.match(css, /\.btn-deal \{[^}]*#15803d/);
  assert.match(css, /\.btn-store[^{]*\{/);
});

test("Amazon's row is there without a price wherever Amazon pays us, and nowhere else", () => {
  for (const m of ["us", "uk", "eu", "au"] as const) {
    const l = amazonCheck("no-such-camera", "Sony a7 IV", m, "p", "x");
    assert.ok(l && /[?&]tag=[a-z0-9-]+/.test(l.href) && l.paid, m);
    assert.equal(l.cta, "Check on Amazon");
  }
  assert.equal(amazonCheck("no-such-camera", "Sony a7 IV", "sg", "p", "x"), null);
});

test("the product page and the quick view pin eBay, then Amazon, priced or not", () => {
  const t = read("src/components/OffersTable.tsx");
  const pins = t.slice(t.indexOf("const pins = ["));
  assert.ok(pins.indexOf("ebayPin(") > 0 && pins.indexOf("ebayPin(") < pins.indexOf("amazonRow\n"));
  assert.match(pins, /: amazonLink\s+\?/);
  assert.match(read("src/components/QuickView.tsx"), /return \[ebay, amazon\]/);
  assert.match(read("src/components/OfferRows.tsx"), /\{l\.price \? DEAL_LABEL : checkButtonLabel\(kind\)\}/);
});
