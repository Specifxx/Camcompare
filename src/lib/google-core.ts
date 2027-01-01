// THE GOOGLE CORE (owner, 2026-12-31: "lets cut down on stuff to make our SEO better - less is more"; DECISIONS.md). We listed 2,823 addresses;
// Google showed 90 of them in the last 28 days. More than half were the same camera, lens, brand or accessory page again for another country,
// which is what thin and repeated looks like. So Google is asked to read the US edition, of the cameras, lenses and comparisons people look up
// now, and one home page and one price comparison page for each other market. Every other page stays live, linked and open to every other
// engine: Bing, ChatGPT and the rest see no difference.
//
// ONE RULE, read by each page's robots tag, by hreflang (lib/seo.ts) and by /sitemap.xml, so they cannot disagree. IndexNow still sends the
// others the full list (/all-pages.xml). STABLE on purpose: a product is in by the year it was announced, never by today's stock or price. To
// undo everything at once: GOOGLE_CORE_ONLY = false. tests/google-core.test.ts.
import type { Metadata } from "next";
import { product } from "./catalog";
import { EARNED } from "./google-earned";
import { PREFIXED_MARKETS, type MarketCode } from "./markets";

export const GOOGLE_CORE_ONLY = true;

/** Announced this year or later. Cameras are looked up, and bought used, for longer than lenses. */
export const CORE_CAMERA_YEAR = 2020;
export const CORE_LENS_YEAR = 2024;

/** What stays for a market other than the US: a door in, and its price comparison. */
const EVERY_MARKET = new Set(["/", "/compare-camera-prices"]);
/** US pages about our own members or our accessories list: open to visitors, not what the site should be judged by. */
const CUT = /^\/(accessories|community|stories|requests|collection)(\/|$)/;

function productIn(slug: string): boolean {
  const p = product(slug);
  return !!p && Number(p.item.announced.slice(0, 4)) >= (p.kind === "camera" ? CORE_CAMERA_YEAR : CORE_LENS_YEAR);
}

/** Whether Google is asked to read this page: its path without the market ("/cameras/sony-a7-iv"), and the market it is for. */
export function inGoogleCore(path: string, market: MarketCode = "us"): boolean {
  if (!GOOGLE_CORE_ONLY) return true;
  if (market !== "us") return EVERY_MARKET.has(path);
  if (EARNED.has(path)) return true;
  if (CUT.test(path)) return false;
  const item = /^\/(?:cameras|lenses)\/([^/]+)$/.exec(path);
  if (item) return productIn(item[1]);
  const pair = /^\/compare\/(.+)$/.exec(path);
  if (pair) return pair[1].split("-vs-").every(productIn);
  return true;
}

/** Whether Google is asked to read an address as the visitor sees it ("/uk/deals"). */
export function addressInGoogleCore(pathname: string): boolean {
  const market = PREFIXED_MARKETS.find((m) => pathname === `/${m}` || pathname.startsWith(`/${m}/`));
  return market ? inGoogleCore(pathname.slice(market.length + 1) || "/", market) : inGoogleCore(pathname);
}

// "none" is Google's own word for noindex, nofollow, and it is written that way on purpose (2027-01-01): Brave, whose search answers for
// Claude, finds pages through its browser and drops any page whose <head> holds the letters "noindex", whoever they are addressed to
// (brave/web-discovery-project, "no-index check"). So never spell it out here. DECISIONS.md, 2027-01-01.
/** Hidden from Google by name, open to every other engine. */
export const NOT_FOR_GOOGLE: NonNullable<Metadata["robots"]> = { index: true, follow: true, googleBot: "none" };

/** A page's robots tag, to be spread into its metadata: nothing for a page Google is asked to read, so it keeps the layout's own. */
export function googleRobots(path: string, market: MarketCode = "us"): Pick<Metadata, "robots"> {
  return inGoogleCore(path, market) ? {} : { robots: NOT_FOR_GOOGLE };
}
