// Every outbound retailer link goes through `affiliateUrl`. Lessons carried
// over from RiftCompare (src/lib/affiliate.ts there):
//  - a sub-id on every link from day one, so a sale can be traced to the page
//    and placement that earned it;
//  - read ids with `||` so an empty variable never emits `tag=` / `campid=`;
//  - rel="sponsored nofollow" on every paid link, and a "Paid link" note next
//    to the link, not only in the footer (the EPN quality team checks).
//
// Amazon: one Associates tag per marketplace, hard-coded on its retailer
// (lib/retailers.ts). eBay: one EPN campaign
// (hard-coded below) with each site's rotation id. Every other
// retailer: AFFILIATE_DEEPLINK_<KEY> (key upper-cased, "-" → "_"), a template
// containing {url} and optionally {subid}. That covers Impact
// (`https://x.sjv.io/c/1/2/3?u={url}&subId1={subid}`), CJ
// (`https://www.anrdoezrs.net/click-PID-AID?url={url}&sid={subid}`), Awin
// (`https://www.awin1.com/cread.php?awinmid=M&awinaffid=A&clickref={subid}&ued={url}`),
// Involve Asia, AccessTrade and FlexOffers without a code change per network.
import { retailer } from "./retailers";
import { awinProgrammeFor, awinUrl } from "./awin";

export const OUTBOUND_REL = "sponsored nofollow noopener noreferrer";

const env = (k: string) => (process.env[k] || "").trim();
const deeplinkEnv = (key: string) => `AFFILIATE_DEEPLINK_${key.toUpperCase().replace(/-/g, "_")}`;

// Each Amazon marketplace's Associates tag is hard-coded on its retailer (lib/retailers.ts; owner,
// 2026-11-02: no Vercel variable decides a tag): riftcompare-20 (US), compareempi03-21 (UK),
// compareempire-21 (Germany), camcompare-22 (Australia). Singapore has none, so its Amazon
// links stay untagged and its "Also check" row hidden.
export function amazonTag(retailerKey: string): string {
  return retailer(retailerKey)?.amazon?.tag ?? "";
}

// The owner's eBay Partner Network campaign, one for every Compare site and
// hard-coded (owner, 2026-10-30): no variable overrides it. The `cc-` customid
// prefix tells CamCompare's clicks apart in EPN's report.
export const EBAY_CAMPAIGN_ID = "5339155912";
export const ebayCampaign = () => EBAY_CAMPAIGN_ID;

const slugPart = (s: string) => s.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");

/** EPN takes up to 256 characters in a customid; ours stay well inside it. */
export const SUBID_MAX = 150;
/** Amazon's ascsubtag is kept short, as it always was: the end (the page) is cut, never the placement. */
export const AMAZON_SUBTAG_MAX = 60;

/**
 * "cc-<placement>_<page>", lower-case letters, digits and dashes, the two
 * fields split by the one underscore (owner, 2026-12-13: "better tracking ids":
 * EPN's Transaction Detail report shows which item sold and this id, so the
 * id must name the placement AND the page or product that sent the click).
 * Placement first, so the Custom ID report sorts by placement; the page names
 * the market and the product where there is one: `cc-product-ebay-used_cam-us-sony-a7-iv`,
 * `cc-inline-ebay_au-fujifilm-x100vi`, `cc-acc-ebay_acc-uk-tripods`. Whole
 * product slugs fit (SUBID_MAX); a longer page is cut at its end.
 */
export function subId(page: string, placement: string): string {
  const pl = slugPart(placement).slice(0, 40).replace(/-+$/, "");
  const pg = slugPart(page).slice(0, Math.max(0, SUBID_MAX - 4 - pl.length)).replace(/-+$/, "");
  return `cc-${pl}${pg ? `_${pg}` : ""}`;
}

/** The two fields of a customid subId wrote (old "cc-<page>-<placement>" ids have no page field). */
export function parseSubId(id: string): { placement: string; page: string | null } | null {
  const m = /^cc-([a-z0-9-]+)(?:_([a-z0-9-]+))?$/.exec(id);
  return m ? { placement: m[1], page: m[2] ?? null } : null;
}

const amazonSubtag = (sub: string) => sub.slice(0, AMAZON_SUBTAG_MAX).replace(/[-_]+$/, "");

const bareHost = (h: string) => h.replace(/^www\./, "");
const sameSite = (a: string, b: string) => bareHost(a) === bareHost(b) || a.endsWith(`.${bareHost(b)}`);

export function affiliateUrl(retailerKey: string, url: string, sub: string): string {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return url;
  }
  const r = retailer(retailerKey);
  if (r?.amazon) {
    const tag = amazonTag(retailerKey);
    if (!tag || !sameSite(u.hostname, r.amazon.marketplace)) return url;
    u.searchParams.set("tag", tag);
    u.searchParams.set("ascsubtag", amazonSubtag(sub));
    return u.toString();
  }
  if (r?.ebay) {
    const campid = ebayCampaign();
    if (!campid || !sameSite(u.hostname, new URL(r.site).hostname)) return url;
    // eBay's own affiliate URLs (itemAffiliateWebUrl) are already tagged.
    if (!u.searchParams.has("campid")) {
      u.searchParams.set("mkevt", "1");
      u.searchParams.set("mkcid", "1");
      u.searchParams.set("mkrid", r.ebay.rotationId);
      u.searchParams.set("siteid", r.ebay.siteId);
      u.searchParams.set("campid", campid);
      u.searchParams.set("toolid", "10001");
    }
    u.searchParams.set("customid", sub);
    return u.toString();
  }
  const template = env(deeplinkEnv(retailerKey));
  // No template of its own: a retailer that accepted the family on Awin (src/lib/awin.ts) gets its tracked deep link.
  if (!isTemplate(template)) return awinUrl(url, sub) ?? url;
  // Some feeds (CJ, Awin) already hand out tracking links: wrap only links to
  // the retailer's own site.
  if (r && !sameSite(u.hostname, new URL(r.site).hostname)) return url;
  if (/^[?&]/.test(template)) {
    for (const [k, v] of new URLSearchParams(template.slice(1))) u.searchParams.set(k, v.replaceAll("{subid}", sub));
    return u.toString();
  }
  return template.replaceAll("{url}", encodeURIComponent(url)).replaceAll("{subid}", encodeURIComponent(sub));
}

/**
 * True when a link to this retailer earns: decides the "Paid link" note.
 * Pass the link itself where there is one: an offer's URL can already be
 * tagged when it is stored (eBay's itemAffiliateWebUrl carries the campaign
 * the import ran with; network feeds hand out tracking links), and it earns
 * even when this build's environment lacks the id.
 */
export function isPaid(retailerKey: string, href?: string): boolean {
  const r = retailer(retailerKey);
  if (href && isTagged(href)) return true;
  if (r?.amazon) return Boolean(amazonTag(retailerKey));
  if (r?.ebay) return Boolean(ebayCampaign());
  return isTemplate(env(deeplinkEnv(retailerKey))) || Boolean(r && awinProgrammeFor(r.site));
}

// Click hosts of the affiliate networks: Awin, CJ, Impact, Rakuten, FlexOffers, Involve Asia.
const NETWORK_HOST = /(^|\.)(awin1\.com|anrdoezrs\.net|dpbolvw\.net|jdoqocy\.com|kqzyfj\.com|tkqlhce\.com|sjv\.io|pxf\.io|7eer\.net|evyy\.net|ojrq\.net|linksynergy\.com|flexlinkspro\.com|invol\.co)$/;

/** Does this URL already carry an affiliate id: an Amazon tag, an EPN campaign, or a network click host? */
function isTagged(href: string): boolean {
  try {
    const u = new URL(href);
    if (NETWORK_HOST.test(u.hostname)) return true;
    if (/(^|\.)amazon\./.test(u.hostname)) return Boolean(u.searchParams.get("tag"));
    if (/(^|\.)ebay\./.test(u.hostname)) return Boolean(u.searchParams.get("campid"));
    return false;
  } catch {
    return false;
  }
}

/** A usable deep-link template: wraps {url}, or appends "&k=v" parameters. */
const isTemplate = (t: string) => t.includes("{url}") || /^[?&][^=&]+=[^&]/.test(t);
