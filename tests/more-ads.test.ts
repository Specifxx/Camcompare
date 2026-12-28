// The top shelf and "Suggested for you" (owner, 2026-12-28: louder ads on the sites that are not about trading cards, without hurting
// Google; lib/suggest-panel.ts has the rules).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SUGGEST, addSeen, adPathAllowed, isThisPage, mayOpen, retag, suggestOrder } from "../src/lib/suggest-panel";

const src = (f: string) => readFileSync(f, "utf8");
const at = (view: number, over: Partial<Parameters<typeof mayOpen>[0]> = {}) => mayOpen({ view, width: 390, scrolled: 0, height: 800, quiet: false, openedOn: [], ...over });

test("the panel opens itself on pages 2, 5, 9 and 14; on the first page only on a computer after a screen of scrolling", () => {
  assert.equal(at(1), false);
  assert.equal(at(1, { scrolled: 5000 }), false, "never on a phone's first page: Google marks that down");
  assert.equal(at(1, { width: 1440 }), false, "not before the visitor has read a screen");
  assert.equal(at(1, { width: 1440, scrolled: 900 }), true);
  assert.deepEqual([2, 3, 4, 5, 6, 9, 14, 15].filter((v) => at(v)), [2, 5, 9, 14]);
  assert.equal(at(5, { openedOn: [2] }), true);
  assert.equal(at(2, { openedOn: [2] }), false, "once a page");
  assert.equal(at(5, { quiet: true }), false, "minimised or closed by the visitor stays so for the visit");
});

test("products like the pages opened come first, the page's own product never, and no reason is claimed that is not there", () => {
  const item = (key: string, name: string, group?: string) => ({ key, name, group, href: "h", image: "i" });
  const pool = [item("1", "Lattafa Khamrah"), item("2", "Dior Sauvage Elixir"), item("3", "Dior Sauvage Parfum 100ml"), item("tvs/x", "Samsung Frame", "tvs")];
  const got = suggestOrder(pool, addSeen([], "/product/dior-sauvage-edt-60ml"), "/product/dior-sauvage-edt-60ml");
  assert.deepEqual(got.items.slice(0, 2).map((t) => t.key), ["2", "3"]);
  assert.equal(got.personal, true);
  assert.equal(suggestOrder(pool, ["/guides/how-to-store"], "/").personal, false);
  assert.equal(suggestOrder(pool, ["/au/tvs/lg-c5"], "/").items[0].key, "tvs/x");
  assert.equal(isThisPage(pool[1], "/product/dior-sauvage-elixir-60ml"), true);
  assert.ok(!suggestOrder(pool, [], "/product/dior-sauvage-elixir-60ml").items.some((t) => t.key === "2"));
});

test("no ads on money, account, legal and form pages; each ad has its own eBay tag", () => {
  for (const p of ["/premium", "/uk/premium", "/account/x", "/privacy", "/contact"]) assert.equal(adPathAllowed(p), false, p);
  for (const p of ["/", "/uk/deals", "/product/contact-lens-case"]) assert.equal(adPathAllowed(p), true, p);
  assert.equal(retag("https://x/?a=1&customid=ce-us-inline-ebay-tvs", "inline-ebay", "top-ebay"), "https://x/?a=1&customid=ce-us-top-ebay-tvs");
});

test("friendly: no timer, no lock, no backdrop, an Ad label, never Amazon, never Premium; gives way to buy buttons and typing", () => {
  const panel = src("src/components/SuggestPanel.tsx");
  assert.doesNotMatch(panel, /aria-modal|overflow = "hidden"|disabled=|countdown/);
  assert.match(panel, />Ad<\/span>/);
  assert.match(panel, /typing\(\) \|\| interrupted\(\) \|\| overBuyButton\(up\)/);
  assert.match(panel, /!byVisitor\.current && onBuy\) minimise\("buy"\)/);
  assert.ok(SUGGEST.MIN >= 3);
  const site = src("src/components/MoreAds.tsx");
  assert.match(site, /<NoPopupsForPremium>/);
  assert.doesNotMatch(site.replace(/^\/\/.*$/gm, ""), /amazon/i);
  const shelf = src("src/components/TopShelf.tsx");
  assert.match(shelf, /\.tsh\{[^}]*height:112px/, "height reserved: the page never moves");
  assert.doesNotMatch(shelf, /position:(?:fixed|sticky)/);
});
