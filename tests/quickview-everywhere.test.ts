// Bill, 2026-12-16: "camcompare has a lot of glitches … everything should be a quickview open". Source guards for the fixes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("the quick view is mounted on every page, not only where a product card is", () => {
  const layout = read("src/app/layout.tsx");
  assert.match(layout, /import QuickViewHost from "@\/components\/QuickView"/);
  assert.match(layout, /<QuickViewHost \/>/);
});

test("a header search result opens its quick view instead of navigating", () => {
  const box = read("src/components/SearchBox.tsx");
  assert.match(box, /openQuickView\(\{ slug: r\.s, market/);
  assert.doesNotMatch(box, /router\.push\(marketPath\(market, `\/\$\{r\.k/);
});

test("nav dropdown columns size to their text (the Systems hints overlapped in fixed-width columns) and stay in the window", () => {
  const header = read("src/components/Header.tsx");
  assert.doesNotMatch(header, /w-\[22rem\] grid-cols-2|w-\[34rem\] grid-cols-3|w-\[46rem\] grid-cols-4/);
  assert.match(header, /grid-cols-\[repeat\(2,max-content\)\]/);
  assert.match(header, /max-w-\[calc\(100vw-1\.5rem\)\]/);
  assert.match(header, /onMouseEnter=\{fit\}/);
});

test("the cart drawer never passes inert={true} (React 18 logs an error on every page)", () => {
  const drawer = read("src/components/cart/CartDrawer.tsx");
  assert.doesNotMatch(drawer, /inert: true/);
  assert.match(drawer, /const INERT = "" as unknown as boolean/);
});

test("a deal row's price column cannot push the row past a phone's width", () => {
  assert.match(read("src/views/DealsView.tsx"), /className="max-w-\[46%\] shrink-0 text-right text-sm">\{right\}/);
});

test("the phone home leads with search and departments: the market chips are one line under it, the long note sits with the deals", () => {
  const home = read("src/views/HomeView.tsx");
  assert.ok(home.indexOf("<MakersNote") > home.indexOf("</Hero>"));
  assert.match(home, /className="region-strip sm:mt-5">\s*<MarketChips/);
});
