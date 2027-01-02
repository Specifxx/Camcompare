// Where CamCompare prices cameras and lenses, per market. Camera gear is not
// a Shopify market like trading cards: the volume sits with a handful of big
// dealers per country, each in an affiliate network that publishes a product
// feed (price, GTIN, MPN, condition, stock). So the default way in is that
// FEED; Amazon and eBay have official APIs; a Shopify store's public
// products.json is used only where the store runs Shopify and robots.txt
// allows it (RiftCompare's method). Never a scraper against a bot wall.
// See docs/retailers.md for each retailer's programme and how to switch it on.
//
// `authorized`: an authorized dealer in that market (local warranty). Grey
// imports on marketplaces are not, and the offers list says so.
// Client-safe: no Node imports.
import type { MarketCode } from "./markets";
import type { StructuredConfig } from "./sources/structured";

export type Condition = "new" | "open-box" | "refurbished" | "used";
export const CONDITIONS: Condition[] = ["new", "open-box", "refurbished", "used"];
export const CONDITION_LABEL: Record<Condition, string> = { new: "New", "open-box": "Open box", refurbished: "Refurbished", used: "Used" };

/**
 * Read a Shopify store through its product sitemaps and /products/<handle>.js
 * instead of the paged products.json (sources/shopify.ts): `window` product
 * sitemaps per run (rotating; default all), `budget` products per run
 * (default 300), `accessories` of them for accessory handles (default 60).
 */
export type ShopifySitemap = { window?: number; budget?: number; accessories?: number; delayMs?: number };

export type RetailerSource = "amazon-creators" | "ebay-browse" | "bestbuy-api" | "feed" | "shopify" | "structured" | "link-only";
export type Network =
  | "amazon"
  | "epn"
  | "impact"
  | "cj"
  | "awin"
  | "rakuten"
  | "partnerize"
  | "webgains"
  | "commission-factory"
  | "lazada"
  | "shopee"
  | "involve-asia"
  | "direct"
  | null;

export type Retailer = {
  key: string;
  name: string;
  market: MarketCode;
  country: string; // ISO 3166 of the shop
  site: string;
  source: RetailerSource;
  conditions: Condition[];
  authorized: boolean | null; // null = marketplace, depends on the seller
  network: Network;
  /** Product search on the retailer's own site, used when there is no priced offer yet. */
  searchUrl?: (q: string) => string;
  /**
   * Show a "Check price" row for this retailer on every product page that
   * has no price from it. Amazon always; otherwise the market's main camera
   * dealers. A row earns only once its affiliate link is configured.
   */
  checkRow?: boolean;
  /** The marketplace and its Associates tag, hard-coded (owner, 2026-11-02); "" where we have no account (Singapore). */
  amazon?: { marketplace: string; tag: string };
  ebay?: { marketplaceId: string; rotationId: string; siteId: string };
  /** Public Shopify catalogue; `collections` limits the crawl to camera/lens collections. */
  /**
   * `currency`: the store's known currency, used only when /meta.json can't be
   * read (a meta.json naming another currency still refuses the store).
   * `disabled`: why this store's catalogue can't price anything; the source
   * reports "skip" with it instead of running.
   * `brand`: a maker's own store, whose titles leave the maker out ("EOS R8
   * Body only"); the brand is put in front before matching.
   */
  shopify?: { base: string; collections?: string[]; currency?: string; disabled?: string; brand?: string; sitemap?: ShopifySitemap };
  /**
   * Why this retailer's own pages can't be read (bot wall, robots.txt), so
   * its prices wait for its affiliate feed; the feed source reports it.
   */
  disabled?: string;
  /** schema.org data on the shop's own product pages (sources/structured.ts); a feed retailer's fallback until its feed exists. */
  structured?: StructuredConfig;
  /** How this shop writes its second-hand stock when neither a tag nor a word says so: a title that matches is not new (condition.ts). */
  usedTitle?: RegExp;
};

const enc = encodeURIComponent;
const amazon = (market: MarketCode, country: string, host: string, tag: string): Retailer => ({
  key: market === "us" ? "amazon" : `amazon-${country.toLowerCase()}`,
  name: host.replace(/^www\./, "").replace(/^amazon/, "Amazon"),
  market,
  country,
  site: `https://${host}`,
  source: "amazon-creators",
  conditions: ["new", "used", "refurbished"],
  authorized: null,
  network: "amazon",
  searchUrl: (q) => `https://${host}/s?k=${enc(q)}`,
  amazon: { marketplace: host, tag },
});
// eBay rotation ids per site (EPN), as RiftCompare's affiliate.ts uses them.
const ebay = (market: MarketCode, country: string, host: string, marketplaceId: string, rotationId: string, siteId: string): Retailer => ({
  key: market === "us" ? "ebay" : `ebay-${country.toLowerCase()}`,
  name: host.replace(/^www\./, "").replace(/^ebay/, "eBay"),
  market,
  country,
  site: `https://${host}`,
  source: "ebay-browse",
  conditions: ["new", "open-box", "refurbished", "used"],
  authorized: null,
  network: "epn",
  // 625 = Cameras & Photo: lenses and bodies, with the matcher refusing accessories.
  searchUrl: (q) => `https://${host}/sch/i.html?_nkw=${enc(q)}&_sacat=625`,
  ebay: { marketplaceId, rotationId, siteId },
});

const dealer = (r: Omit<Retailer, "source" | "conditions" | "authorized"> & Partial<Pick<Retailer, "source" | "conditions" | "authorized">>): Retailer => ({
  source: "feed",
  conditions: ["new"],
  authorized: true,
  ...r,
});
const used = (r: Omit<Retailer, "source" | "conditions" | "authorized"> & Partial<Pick<Retailer, "source" | "conditions" | "authorized">>): Retailer => ({
  source: "feed",
  conditions: ["used"],
  authorized: false,
  ...r,
});
const shop = (base: string, extra: { collections?: string[]; currency?: string; disabled?: string; brand?: string; sitemap?: ShopifySitemap } = {}) => ({ source: "shopify" as const, shopify: { base, ...extra } });
const pages = (structured: StructuredConfig = {}) => ({ source: "structured" as const, structured });
// Cash Converters AU/UK product pages for lenses and digital bodies (the UK
// site doubles the dashes: "lenses--filters", "dslr--slr-…").
const CASH_CONVERTERS_CAMERAS = /\/cameras\/(lenses-+filters\/camera-lens|dslr-+slr-detachable-lens-cameras\/[^/]+|compact-cameras\/digital-camera|other\/camera---other)\/\d+$/;
// The branch holding the item, on every Cash Converters product page
// ("<p class="store-details__title store-name"><i …></i>Osborne Park Buys & Loans Centre</p>").
const CASH_CONVERTERS_BRANCH = /class="[^"]*\bstore-name\b[^"]*"[^>]*>\s*(?:<i[^>]*>\s*<\/i>)?\s*([^<]{2,80}?)\s*</;

// Sources and programmes from the 2026-10-17 retailer research (docs/retailers.md).
export const RETAILERS: Retailer[] = [
  // ---- United States
  { ...amazon("us", "US", "www.amazon.com", "riftcompare-20"), checkRow: true },
  dealer({ key: "bh", name: "B&H Photo", market: "us", country: "US", site: "https://www.bhphotovideo.com", network: "direct", conditions: ["new", "used", "open-box", "refurbished"], checkRow: true, searchUrl: (q) => `https://www.bhphotovideo.com/c/search?q=${enc(q)}` }),
  dealer({ key: "adorama", name: "Adorama", market: "us", country: "US", site: "https://www.adorama.com", network: "impact", conditions: ["new", "used", "open-box", "refurbished"], checkRow: true, searchUrl: (q) => `https://www.adorama.com/l/?searchinfo=${enc(q)}` }),
  dealer({ key: "bestbuy", name: "Best Buy", market: "us", country: "US", site: "https://www.bestbuy.com", network: "impact", source: "bestbuy-api", conditions: ["new", "open-box", "refurbished"], searchUrl: (q) => `https://www.bestbuy.com/site/searchpage.jsp?st=${enc(q)}` }),
  dealer({ key: "walmart", name: "Walmart", market: "us", country: "US", site: "https://www.walmart.com", network: "impact", searchUrl: (q) => `https://www.walmart.com/search?q=${enc(q)}` }),
  dealer({ key: "abt", name: "Abt", market: "us", country: "US", site: "https://www.abt.com", network: "cj", structured: { sitemapFilter: /sitemap-product/i }, searchUrl: (q) => `https://www.abt.com/resources/pages/search.php?keywords=${enc(q)}` }),
  dealer({ key: "moment", name: "Moment", market: "us", country: "US", site: "https://www.shopmoment.com", network: "impact", ...shop("https://www.shopmoment.com", { disabled: "products.json lists only Moment's own mobile lenses and bags, no catalog cameras or lenses (checked 2026-10-17)" }), searchUrl: (q) => `https://www.shopmoment.com/search?q=${enc(q)}` }),
  dealer({ key: "focus-camera", name: "Focus Camera", market: "us", country: "US", site: "https://focuscamera.com", network: null, ...shop("https://focuscamera.com") }),
  dealer({ key: "beach-camera", name: "Beach Camera", market: "us", country: "US", site: "https://www.beachcamera.com", network: null, ...shop("https://www.beachcamera.com") }),
  // Its second-hand gear is untagged and carries the serial number at the end, a shutter count or "Boxed": "Leica Q2 5385060",
  // "Canon EOS RP 3k Act 022021001125" (2026-12-23: 125 of its 422 titles filed as new).
  dealer({ key: "camera-west", name: "Camera West", market: "us", country: "US", site: "https://camerawest.com", network: "direct", ...shop("https://camerawest.com"), conditions: ["new", "used"], usedTitle: /(?:^|[\s,#(])(?=(?:[A-Z0-9]*\d){5})[A-Z0-9]{7,13}\)?\s*$|\b\d+(?:\.\d+)?k? ?act\b|\bactuations\b|\bboxed\b/i }),
  // Added 2026-10-17 after checking products.json, /meta.json (USD) and robots.txt.
  dealer({ key: "pictureline", name: "Pictureline", market: "us", country: "US", site: "https://www.pictureline.com", network: null, ...shop("https://www.pictureline.com"), conditions: ["new", "used", "open-box", "refurbished"] }),
  dealer({ key: "camera-wholesalers", name: "Camera Wholesalers", market: "us", country: "US", site: "https://www.camerawholesalers.com", network: null, ...shop("https://www.camerawholesalers.com"), conditions: ["new", "used"] }),
  dealer({ key: "helix-camera", name: "Helix Camera", market: "us", country: "US", site: "https://helixcamera.com", network: null, ...shop("https://helixcamera.com"), conditions: ["new", "used"] }),
  dealer({ key: "panasonic-store-us", name: "Shop Panasonic", market: "us", country: "US", site: "https://shop.panasonic.com", network: null, ...shop("https://shop.panasonic.com"), conditions: ["new", "refurbished"] }),
  dealer({ key: "leica-store-miami", name: "Leica Store Miami", market: "us", country: "US", site: "https://leicastoremiami.com", network: null, ...shop("https://leicastoremiami.com"), conditions: ["new", "used"] }),
  // Structured data (JSON-LD) on their product pages; robots.txt allows them.
  dealer({ key: "precision-camera", name: "Precision Camera", market: "us", country: "US", site: "https://www.precision-camera.com", network: null, ...pages({ sitemaps: ["https://www.precision-camera.com/xmlsitemap.php?type=products&page=1", "https://www.precision-camera.com/xmlsitemap.php?type=products&page=2"] }), conditions: ["new", "used"] }),
  dealer({ key: "dodd-camera", name: "Dodd Camera", market: "us", country: "US", site: "https://doddcamera.com", network: null, ...pages(), conditions: ["new", "used"] }),
  // Asked to be listed 2026-11-30: a shop in Ashburn, Virginia, on BigCommerce. Its robots.txt asks for 10 s between
  // pages and the reader keeps to it: 130 pages is about 22 minutes, and all its products come round inside 72 hours.
  dealer({ key: "ace-photo", name: "Ace Photo", market: "us", country: "US", site: "https://acephoto.net", network: null, ...pages({ sitemaps: [1, 2, 3, 4].map((n) => `https://acephoto.net/xmlsitemap.php?type=products&page=${n}`), budget: 130 }), conditions: ["new", "used"] }),
  // Big-store gap research 2026-11-04 (DECISIONS.md): Shopify feeds read on a runner, robots.txt allows products.json.
  dealer({ key: "glazers-camera", name: "Glazer's Camera", market: "us", country: "US", site: "https://www.glazerscamera.com", network: null, ...shop("https://www.glazerscamera.com"), conditions: ["new", "used"], searchUrl: (q) => `https://www.glazerscamera.com/search?q=${enc(q)}` }),
  dealer({ key: "ritz-camera", name: "Ritz Camera", market: "us", country: "US", site: "https://ritzcamera.com", network: null, ...shop("https://ritzcamera.com"), searchUrl: (q) => `https://ritzcamera.com/search?q=${enc(q)}` }),
  used({ key: "mpb", name: "MPB", market: "us", country: "US", site: "https://www.mpb.com/en-us", network: "partnerize", checkRow: true, searchUrl: (q) => `https://www.mpb.com/en-us/search?q=${enc(q)}` }),
  used({ key: "keh", name: "KEH", market: "us", country: "US", site: "https://www.keh.com", network: "awin" }),
  ebay("us", "US", "www.ebay.com", "EBAY_US", "711-53200-19255-0", "0"),

  // ---- United Kingdom
  { ...amazon("uk", "GB", "www.amazon.co.uk", "compareempi03-21"), checkRow: true },
  dealer({ key: "wex", name: "Wex Photo Video", market: "uk", country: "GB", site: "https://www.wexphotovideo.com", network: "impact", conditions: ["new", "used", "open-box"] }),
  dealer({ key: "park-cameras", name: "Park Cameras", market: "uk", country: "GB", site: "https://www.parkcameras.com", network: "rakuten", conditions: ["new", "used"] }),
  dealer({ key: "jessops", name: "Jessops", market: "uk", country: "GB", site: "https://www.jessops.com", network: "partnerize", checkRow: true, conditions: ["new", "used"], searchUrl: (q) => `https://www.jessops.com/search?q=${enc(q)}` }),
  dealer({ key: "clifton-cameras", name: "Clifton Cameras", market: "uk", country: "GB", site: "https://www.cliftoncameras.co.uk", network: "awin" }),
  dealer({ key: "cameraworld", name: "CameraWorld", market: "uk", country: "GB", site: "https://www.cameraworld.co.uk", network: "rakuten", conditions: ["new", "used"] }),
  dealer({ key: "lce", name: "London Camera Exchange", market: "uk", country: "GB", site: "https://www.lcegroup.co.uk", network: "webgains", conditions: ["new", "used"] }),
  dealer({ key: "currys", name: "Currys", market: "uk", country: "GB", site: "https://www.currys.co.uk", network: "awin" }),
  used({ key: "mpb-uk", name: "MPB", market: "uk", country: "GB", site: "https://www.mpb.com/en-uk", network: "partnerize", checkRow: true, searchUrl: (q) => `https://www.mpb.com/en-uk/search?q=${enc(q)}` }),
  used({ key: "harrison-cameras", name: "Harrison Cameras", market: "uk", country: "GB", site: "https://www.harrisoncameras.co.uk", network: null, ...shop("https://www.harrisoncameras.co.uk"), conditions: ["used", "new"] }),
  // Big-store gap research 2026-11-04 (DECISIONS.md): Shopify feeds read on a runner, robots.txt allows products.json.
  dealer({ key: "cambrian-photography", name: "Cambrian Photography", market: "uk", country: "GB", site: "https://www.cambrianphoto.co.uk", network: null, ...shop("https://www.cambrianphoto.co.uk"), conditions: ["new", "used"], searchUrl: (q) => `https://www.cambrianphoto.co.uk/search?q=${enc(q)}` }),
  // A grey importer (stock sourced outside the UK, its own warranty): listed because buyers cross-shop it, named plainly.
  dealer({ key: "hdew-cameras", name: "HDEW Cameras", market: "uk", country: "GB", site: "https://hdewcameras.co.uk", network: null, ...shop("https://hdewcameras.co.uk"), searchUrl: (q) => `https://hdewcameras.co.uk/search?q=${enc(q)}` }),
  // Same platform as cash-converters-au (checked 2026-10-17).
  used({ key: "cash-converters-uk", name: "Cash Converters", market: "uk", country: "GB", site: "https://www.cashconverters.co.uk", network: null, ...pages({ slugless: true, sitemapWindow: 36, budget: 200, urlFilter: CASH_CONVERTERS_CAMERAS, branch: CASH_CONVERTERS_BRANCH }) }),
  ebay("uk", "GB", "www.ebay.co.uk", "EBAY_GB", "710-53481-19255-0", "3"),

  // ---- Europe (euro)
  { ...amazon("eu", "DE", "www.amazon.de", "compareempire-21"), checkRow: true },
  dealer({ key: "calumet-de", name: "Calumet", market: "eu", country: "DE", site: "https://www.calumet.de", network: "awin", checkRow: true, searchUrl: (q) => `https://www.calumet.de/search?search=${enc(q)}` }),
  dealer({ key: "foto-erhardt", name: "Foto Erhardt", market: "eu", country: "DE", site: "https://www.foto-erhardt.de", network: "webgains", searchUrl: (q) => `https://www.foto-erhardt.de/advanced_search_result.php?keywords=${enc(q)}` }),
  dealer({ key: "cyberport", name: "Cyberport", market: "eu", country: "DE", site: "https://www.cyberport.de", network: "direct", searchUrl: (q) => `https://www.cyberport.de/tools/search?query=${enc(q)}` }),
  dealer({ key: "mediamarkt-de", name: "MediaMarkt", market: "eu", country: "DE", site: "https://www.mediamarkt.de", network: "direct", searchUrl: (q) => `https://www.mediamarkt.de/de/search.html?query=${enc(q)}` }),
  dealer({ key: "coolblue", name: "Coolblue", market: "eu", country: "NL", site: "https://www.coolblue.nl", network: "awin", searchUrl: (q) => `https://www.coolblue.nl/zoeken?query=${enc(q)}` }),
  // Big-store gap research 2026-11-04 (DECISIONS.md): the Benelux chain's Shopify feed (EUR) read on a runner; its homepage
  // sits behind a bot wall but robots.txt allows products.json and the feed answers. New and "tweedehands" (used) listings.
  dealer({ key: "kamera-express", name: "Kamera Express", market: "eu", country: "NL", site: "https://www.kamera-express.nl", network: null, ...shop("https://www.kamera-express.nl", { currency: "EUR", disabled: "bot wall: products.json answers one page, then 403 (2026-11-05); never worked around" }), conditions: ["new", "used"], searchUrl: (q) => `https://www.kamera-express.nl/search?q=${enc(q)}` }),
  used({ key: "mpb-eu", name: "MPB", market: "eu", country: "DE", site: "https://www.mpb.com/de-de", network: "partnerize", checkRow: true, searchUrl: (q) => `https://www.mpb.com/de-de/suche?q=${enc(q)}` }),
  ebay("eu", "DE", "www.ebay.de", "EBAY_DE", "707-53477-19255-0", "77"),

  // ---- Australia
  { ...amazon("au", "AU", "www.amazon.com.au", "camcompare-22"), checkRow: true },
  // Ted's robots.txt has `Disallow: /*?limit=` (products.json?limit=250 is out)
  // but allows its sitemaps and /products/<handle>.js (checked 2026-10-22),
  // so it is read through those. Its second-hand stock ("…-secondhand"
  // handles, vendor USED) comes in as used.
  dealer({ key: "teds", name: "Ted's Cameras", market: "au", country: "AU", site: "https://www.teds.com.au", network: null, ...shop("https://www.teds.com.au", { sitemap: { budget: 150 } }), conditions: ["new", "used"], searchUrl: (q) => `https://www.teds.com.au/search?q=${enc(q)}` }),
  dealer({ key: "digidirect", name: "Digidirect", market: "au", country: "AU", site: "https://www.digidirect.com.au", network: null, ...shop("https://www.digidirect.com.au"), searchUrl: (q) => `https://www.digidirect.com.au/search?q=${enc(q)}` }),
  dealer({ key: "georges", name: "Georges Cameras", market: "au", country: "AU", site: "https://www.georges.com.au", network: null, ...shop("https://www.georges.com.au") }),
  dealer({ key: "camera-electronic", name: "Camera Electronic", market: "au", country: "AU", site: "https://www.cameraelectronic.com.au", network: null, ...shop("https://www.cameraelectronic.com.au"), conditions: ["new", "used"] }),
  // Magento; robots.txt allows product pages, which carry a JSON-LD Product/Offer
  // (checked 2026-10-22). Read until its Commission Factory feed exists.
  dealer({ key: "camera-house", name: "Camera House", market: "au", country: "AU", site: "https://www.camerahouse.com.au", network: "commission-factory", checkRow: true, structured: { sitemaps: ["https://www.camerahouse.com.au/media/sitemaps/sitemap.xml"], sitemapFilter: /sitemap-\d+-\d+\.xml/, budget: 250 }, searchUrl: (q) => `https://www.camerahouse.com.au/catalogsearch/result/?q=${enc(q)}` }),
  dealer({ key: "camerapro", name: "CameraPro", market: "au", country: "AU", site: "https://www.camerapro.com.au", network: "commission-factory", checkRow: true, searchUrl: (q) => `https://www.camerapro.com.au/catalogsearch/result/?q=${enc(q)}` }),
  // Shopify: its camera collections' products.json come back empty and the
  // whole catalogue is ~100k products (music, TVs), so until its feed exists
  // it is read through its 108 product sitemaps (36 a run) and
  // /products/<handle>.js, which robots.txt allows (checked 2026-10-22).
  dealer({ key: "jbhifi", name: "JB Hi-Fi", market: "au", country: "AU", site: "https://www.jbhifi.com.au", network: "partnerize", checkRow: true, ...shop("https://www.jbhifi.com.au", { sitemap: { window: 36, budget: 250 } }), source: "feed", searchUrl: (q) => `https://www.jbhifi.com.au/search?page=1&query=${enc(q)}` }),
  // Big chains whose own pages can't be read (2026-10-22): prices wait for
  // each one's affiliate product feed (docs/retailers.md).
  dealer({ key: "the-good-guys", name: "The Good Guys", market: "au", country: "AU", site: "https://www.thegoodguys.com.au", network: "partnerize", disabled: "robots.txt disallows /products/ (Shopify Hydrogen, no products.json)", searchUrl: (q) => `https://www.thegoodguys.com.au/search?q=${enc(q)}` }),
  dealer({ key: "harvey-norman", name: "Harvey Norman", market: "au", country: "AU", site: "https://www.harveynorman.com.au", network: null, disabled: "Imperva bot protection on every page, and product JSON-LD carries price 0 (prices load in the browser)", searchUrl: (q) => `https://www.harveynorman.com.au/search?q=${enc(q)}` }),
  dealer({ key: "bigw", name: "BIG W", market: "au", country: "AU", site: "https://www.bigw.com.au", network: "impact", disabled: "drops plain requests (no answer, even to robots.txt)", searchUrl: (q) => `https://www.bigw.com.au/search?text=${enc(q)}` }),
  dealer({ key: "bunnings", name: "Bunnings", market: "au", country: "AU", site: "https://www.bunnings.com.au", network: null, disabled: "Cloudflare challenge on every page, robots.txt included", searchUrl: (q) => `https://www.bunnings.com.au/search/products?q=${enc(q)}` }),
  // Pawn-shop chain, one site for every store (checked 2026-10-17: robots.txt
  // allows /shop, JSON-LD Product/Offer with itemCondition Used, no bot wall).
  // Its URLs don't name the item and it has ~230 product sitemaps, so it is
  // read slugless over a rotating window of them (sources/structured.ts).
  used({ key: "cash-converters-au", name: "Cash Converters", market: "au", country: "AU", site: "https://www.cashconverters.com.au", network: null, ...pages({ slugless: true, sitemapWindow: 36, budget: 200, urlFilter: CASH_CONVERTERS_CAMERAS, branch: CASH_CONVERTERS_BRANCH }) }),
  ebay("au", "AU", "www.ebay.com.au", "EBAY_AU", "705-53470-19255-0", "15"),

  // ---- Singapore (eBay Partner Network has no ebay.com.sg programme)
  { ...amazon("sg", "SG", "www.amazon.sg", ""), checkRow: true },
  { key: "lazada-sg", name: "Lazada", market: "sg", country: "SG", site: "https://www.lazada.sg", source: "link-only", conditions: ["new"], authorized: null, network: "lazada", checkRow: true, searchUrl: (q) => `https://www.lazada.sg/catalog/?q=${enc(q)}` },
  { key: "shopee-sg", name: "Shopee", market: "sg", country: "SG", site: "https://shopee.sg", source: "link-only", conditions: ["new"], authorized: null, network: "shopee", checkRow: true, searchUrl: (q) => `https://shopee.sg/search?keyword=${enc(q)}` },
  dealer({ key: "challenger-sg", name: "Challenger", market: "sg", country: "SG", site: "https://online.challenger.sg", network: null, ...shop("https://online.challenger.sg", { currency: "SGD" }), searchUrl: (q) => `https://online.challenger.sg/search?q=${enc(q)}` }),
  dealer({ key: "cathay-photo", name: "Cathay Photo", market: "sg", country: "SG", site: "https://www.cathayphoto.com.sg", network: null, source: "link-only", checkRow: true, searchUrl: (q) => `https://www.cathayphoto.com.sg/catalogsearch/results?q=${enc(q)}` }),
  dealer({ key: "canon-store-sg", name: "Canon Store", market: "sg", country: "SG", site: "https://shop.sg.canon", network: null, ...shop("https://shop.sg.canon", { currency: "SGD", brand: "Canon" }) }),
  // Online it sells Cinema Line and pro units, not consumer Alpha bodies
  // (checked 2026-10-17), so it only ever prices the few it lists.
  dealer({ key: "sony-store-sg", name: "Sony Store", market: "sg", country: "SG", site: "https://store.sony.com.sg", network: null, ...shop("https://store.sony.com.sg", { currency: "SGD", brand: "Sony" }) }),
  dealer({ key: "leica-store-sg", name: "Leica Store", market: "sg", country: "SG", site: "https://leica-store.sg", network: null, ...shop("https://leica-store.sg") }),
  dealer({ key: "tk-foto", name: "TK Foto", market: "sg", country: "SG", site: "https://tkfoto.com.sg", network: null, ...shop("https://tkfoto.com.sg"), authorized: null }),
  used({ key: "cash-converters-sg", name: "Cash Converters", market: "sg", country: "SG", site: "https://cashconverters.sg", network: null, ...shop("https://cashconverters.sg") }),
];

const BY_KEY = new Map(RETAILERS.map((r) => [r.key, r]));
export const retailer = (key: string) => BY_KEY.get(key);
export const retailersFor = (m: MarketCode) => RETAILERS.filter((r) => r.market === m);
export const ebayFor = (m: MarketCode) => RETAILERS.find((r) => r.market === m && r.ebay) ?? null;
