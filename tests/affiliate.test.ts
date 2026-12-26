import assert from "node:assert/strict";
import { test } from "node:test";
import { AMAZON_SUBTAG_MAX, SUBID_MAX, affiliateUrl, isPaid, parseSubId, subId } from "../src/lib/affiliate";

const withEnv = (vars: Record<string, string>, fn: () => void) => {
  const old = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  Object.assign(process.env, vars);
  try {
    fn();
  } finally {
    for (const [k, v] of Object.entries(old)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
};

test("unconfigured programmes leave links untouched and unmarked", () => {
  withEnv({ EBAY_AFFILIATE_CAMPAIGN: "", AFFILIATE_DEEPLINK_BH: "" }, () => {
    assert.equal(affiliateUrl("amazon-sg", "https://www.amazon.sg/dp/B000000000", "x"), "https://www.amazon.sg/dp/B000000000", "no Associates programme in Singapore");
    assert.equal(affiliateUrl("bh", "https://www.bhphotovideo.com/c/product/1", "x"), "https://www.bhphotovideo.com/c/product/1");
    assert.equal(isPaid("amazon-sg"), false);
  });
});

test("each Amazon marketplace gets the owner's hard-coded tag, and only on its own domain (2026-11-02)", () => {
  withEnv({ AMAZON_TAG_US: "ignored-20", AMAZON_ASSOCIATE_TAG: "ignored-20" }, () => {
    const tag = (key: string, url: string) => new URL(affiliateUrl(key, url, "cc-cam")).searchParams.get("tag");
    assert.equal(tag("amazon", "https://www.amazon.com/dp/B000000000"), "riftcompare-20", "no variable overrides a tag");
    assert.equal(tag("amazon-gb", "https://www.amazon.co.uk/dp/B000000000"), "compareempi03-21");
    assert.equal(tag("amazon-de", "https://www.amazon.de/dp/B000000000"), "compareempire-21");
    assert.equal(tag("amazon-au", "https://www.amazon.com.au/dp/B000000000"), "camcompare-22");
    assert.equal(new URL(affiliateUrl("amazon", "https://www.amazon.com/dp/B000000000", "cc-cam")).searchParams.get("ascsubtag"), "cc-cam");
    assert.equal(affiliateUrl("amazon-gb", "https://www.amazon.com/dp/B000000000", "x"), "https://www.amazon.com/dp/B000000000");
    assert.equal(isPaid("amazon"), true);
  });
});

test("eBay links get the EPN parameters with each site's rotation id", () => {
  withEnv({ EBAY_AFFILIATE_CAMPAIGN: "123" }, () => {
    const us = new URL(affiliateUrl("ebay", "https://www.ebay.com/itm/1", "cc-cam"));
    assert.equal(us.searchParams.get("campid"), "5339155912", "the campaign is hard-coded: a variable never overrides it");
    assert.equal(us.searchParams.get("mkrid"), "711-53200-19255-0");
    assert.equal(us.searchParams.get("customid"), "cc-cam");
    const uk = new URL(affiliateUrl("ebay-gb", "https://www.ebay.co.uk/itm/1", "cc-cam"));
    assert.equal(uk.searchParams.get("mkrid"), "710-53481-19255-0");
    assert.equal(uk.searchParams.get("siteid"), "3");
  });
});

test("network deep-link templates wrap the retailer's own links only", () => {
  withEnv({ AFFILIATE_DEEPLINK_ADORAMA: "https://adorama.example/c/1?u={url}&subId1={subid}" }, () => {
    assert.equal(
      affiliateUrl("adorama", "https://www.adorama.com/isca7m4.html", "cc-x"),
      `https://adorama.example/c/1?u=${encodeURIComponent("https://www.adorama.com/isca7m4.html")}&subId1=cc-x`,
    );
    assert.equal(affiliateUrl("adorama", "https://www.anrdoezrs.net/click-1-2", "cc-x"), "https://www.anrdoezrs.net/click-1-2");
    assert.equal(isPaid("adorama"), true);
  });
});

test("retailer keys with dashes map to underscore env names", () => {
  withEnv({ AFFILIATE_DEEPLINK_MPB_UK: "https://www.awin1.com/cread.php?awinmid=1&awinaffid=2&clickref={subid}&ued={url}" }, () => {
    assert.ok(affiliateUrl("mpb-uk", "https://www.mpb.com/en-uk/product/x", "cc").startsWith("https://www.awin1.com/"));
  });
});

test("append-style programmes add their parameters to the retailer's own URL", () => {
  withEnv({ AFFILIATE_DEEPLINK_BH: "&BI=1234&KBID=5678" }, () => {
    const u = new URL(affiliateUrl("bh", "https://www.bhphotovideo.com/c/product/1?sku=9", "cc-x"));
    assert.equal(u.searchParams.get("BI"), "1234");
    assert.equal(u.searchParams.get("KBID"), "5678");
    assert.equal(u.searchParams.get("sku"), "9");
    assert.equal(isPaid("bh"), true);
  });
  withEnv({ AFFILIATE_DEEPLINK_BH: "nonsense" }, () => assert.equal(isPaid("bh"), false));
});

test("a link tagged when it was stored is paid, whatever this build's environment holds", () => {
  withEnv({ EBAY_AFFILIATE_CAMPAIGN: "", AMAZON_TAG_US: "", AMAZON_ASSOCIATE_TAG: "", AFFILIATE_DEEPLINK_ADORAMA: "" }, () => {
    // The owner's EPN campaign is hard-coded (lib/affiliate.ts), so eBay always earns.
    assert.equal(isPaid("ebay"), true);
    assert.equal(isPaid("ebay", "https://www.ebay.com/itm/1?mkcid=1&campid=5338000000&toolid=10001"), true);
    // affiliateUrl tags any eBay link with the hard-coded campaign, so it earns too.
    assert.equal(isPaid("ebay", "https://www.ebay.com/itm/1"), true);
    assert.equal(isPaid("amazon", "https://www.amazon.com/dp/B000000000?tag=cc-20"), true);
    assert.equal(isPaid("adorama", "https://www.anrdoezrs.net/click-1-2?url=x"), true);
    assert.equal(isPaid("adorama", "https://www.adorama.com/isca7m4.html"), false);
    assert.equal(isPaid("adorama", "not a url"), false);
  });
});

test("sub-ids are short and safe", () => {
  assert.equal(subId("cam-sony-a7-iv", "offers"), "cc-offers_cam-sony-a7-iv");
  assert.equal(subId("x".repeat(300), "y").length, SUBID_MAX);
  assert.match(subId("Lens UK / Sigma 24-70mm F2.8 DG DN | Art II", "Product eBay used"), /^cc-[a-z0-9-]+_[a-z0-9-]+$/);
  assert.equal(subId("", "home-ebay"), "cc-home-ebay");
});

test("a customid names the placement and the whole product slug, and parses back (owner, 2026-12-13)", () => {
  // The longest lens slug in the catalogue fits whole: EPN's transaction report must name the product page that sent the click.
  const slug = "sigma-24-70mm-f2-8-dg-dn-art-ii-sony-e-and-leica-l-mount-full-frame-zoom";
  const id = subId(`lens-uk-${slug}`, "product-ebay-tab-used");
  assert.equal(id, `cc-product-ebay-tab-used_lens-uk-${slug}`);
  assert.deepEqual(parseSubId(id), { placement: "product-ebay-tab-used", page: `lens-uk-${slug}` });
  assert.deepEqual(parseSubId("cc-home-ebay"), { placement: "home-ebay", page: null });
  assert.equal(parseSubId("rc-us-ebay"), null);
});

test("Amazon's ascsubtag stays at 60 characters and keeps the placement", () => {
  const sub = subId(`cam-us-${"very-long-product-slug-".repeat(5)}`, "inline-amazon");
  const tag = new URL(affiliateUrl("amazon", "https://www.amazon.com/dp/B000000000", sub)).searchParams.get("ascsubtag")!;
  assert.ok(tag.length <= AMAZON_SUBTAG_MAX, tag);
  assert.ok(tag.startsWith("cc-inline-amazon_cam-us-very"), tag);
  assert.doesNotMatch(tag, /[-_]$/);
  // eBay gets the whole id.
  assert.equal(new URL(affiliateUrl("ebay", "https://www.ebay.com/sch/i.html?_nkw=x", sub)).searchParams.get("customid"), sub);
});

test("eBay links carry the owner's EPN campaign with no environment variable", () => {
  withEnv({ EBAY_AFFILIATE_CAMPAIGN: "" }, () => {
    const u = new URL(affiliateUrl("ebay", "https://www.ebay.com/sch/i.html?_nkw=sony+a7+iv", "cc-test"));
    assert.equal(u.searchParams.get("campid"), "5339155912");
    assert.equal(u.searchParams.get("mkrid"), "711-53200-19255-0");
    assert.equal(u.searchParams.get("customid"), "cc-test");
    const au = new URL(affiliateUrl("ebay-au", "https://www.ebay.com.au/sch/i.html?_nkw=x", "cc-test"));
    assert.equal(au.searchParams.get("campid"), "5339155912");
    assert.equal(au.searchParams.get("mkrid"), "705-53470-19255-0");
  });
});

test("the quick view pins the product page's tagged Amazon link second, never Amazon's price (owner, 2026-11-06)", async () => {
  const { readFileSync } = await import("node:fs");
  const qv = readFileSync("src/components/QuickView.tsx", "utf8");
  assert.match(qv, /const a = d\.alsoCheck\.find\(\(l\) => retailer\(l\.retailer\)\?\.amazon\);/);
  assert.match(qv, /return \[ebay, amazon\]\.filter\(Boolean\)/, "eBay first, Amazon second");
  assert.doesNotMatch(qv.slice(qv.indexOf("const qvPins"), qv.indexOf("const lowRow")), /price:/, "no Amazon price in the quick view");
});

test("a stored eBay listing link (itemAffiliateWebUrl, empty customid) gets CamCompare's customid at render", () => {
  // The Browse API returns links already carrying the campaign and `customid=` empty;
  // the import stores them as they are, so the render must fill in the cc- tag.
  const stored = "https://www.ebay.com.au/itm/287662573886?_skw=x&mkevt=1&mkcid=1&mkrid=705-53470-19255-0&campid=5339155912&customid=&toolid=10049";
  const u = new URL(affiliateUrl("ebay-au", stored, subId("cam-x", "offers")));
  assert.equal(u.searchParams.get("campid"), "5339155912");
  assert.equal(u.searchParams.get("toolid"), "10049");
  assert.equal(u.searchParams.get("customid"), "cc-offers_cam-x");
  assert.equal(u.searchParams.getAll("customid").length, 1);
});
