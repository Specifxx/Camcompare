// The Amazon row's button is the site's own buy button, like every other row (mobile fixes 2026-12-02, DexCompare BUG-02): the amber
// .btn-amazon is gone. The quick view still carries a real "See full page" button.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { retailerButtonClass } from "../src/components/OfferRows";

const ROOT = path.resolve(__dirname, "..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

test("no .btn-amazon class is left in the stylesheet", () => {
  assert.doesNotMatch(read("src/app/globals.css"), /\.btn-amazon\s*\{/);
});

test("Amazon's earning button is the buy button, eBay and stores keep it, unpaid stays ghost", () => {
  assert.equal(retailerButtonClass("amazon", true), "btn-buy");
  assert.equal(retailerButtonClass("amazon-gb", true), "btn-buy");
  assert.equal(retailerButtonClass("ebay", true), "btn-buy");
  assert.equal(retailerButtonClass("bhphoto", true), "btn-buy");
  assert.equal(retailerButtonClass("amazon", false), "btn-ghost");
});

test("the pinned rows use retailerButtonClass for priced and unpriced Amazon links", () => {
  const src = read("src/components/OfferRows.tsx");
  assert.match(src, /placement=\{`\$\{placement\}-\$\{kind\}`\} className=\{`\$\{retailerButtonClass\(l\.retailer, l\.paid\)\}/);
});

test("the quick view has a prominent See full page button", () => {
  const src = read("src/components/QuickView.tsx");
  assert.match(src, /data-quickview-fullpage className="btn-primary min-h-12 w-full"/);
  assert.match(src, /See full page: price history and details/);
});
