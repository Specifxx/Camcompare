// The Amazon row's button is green like eBay's (owner, 2027-01-02; tests/three-rows.test.ts): the amber
// .btn-amazon is gone. The quick view still carries a real "See full page" button.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

test("no .btn-amazon class is left in the stylesheet", () => {
  assert.doesNotMatch(read("src/app/globals.css"), /\.btn-amazon\s*\{/);
});

test("the pinned rows take their button from lib/buy-button.ts", () => {
  const src = read("src/components/OfferRows.tsx");
  assert.match(src, /placement=\{`\$\{placement\}-\$\{kind\}`\} className=\{`\$\{buyButtonClass\(l\.retailer\)\}/);
});

test("the quick view has a prominent See full page button", () => {
  const src = read("src/components/QuickView.tsx");
  assert.match(src, /data-quickview-fullpage className="btn-primary min-h-12 w-full"/);
  assert.match(src, /See full page: price history and details/);
});
