// "SUGGESTED FOR YOU" AND THE TOP SHELF ON THE SITES THAT ARE NOT ABOUT TRADING CARDS (owner, 2026-12-28: "For our non-TCG websites, I
// think we need to go hard on the ads. Go much, much harder ... So much more pop-ups, much more everything", with his limits of the same
// day: "we don't want to hurt the Google ranking ... lighter ... not as intrusive ... shouldn't have a timer ... look much nicer").
// The same file on Compare Empire, ScentCompare, BrickCompare, FigureCompare, CamCompare and WargameCompare.
//
//   • The panel (components/SuggestPanel.tsx) is on every page as a small tab on the right edge. It opens itself on pages 2, 5, 9 and 14
//     of a visit, and on a computer also on the first page once the visitor has scrolled a whole screen. On a phone it never opens itself
//     on the first page: that is where Google marks a page down for a pop-up over the content.
//   • Minimised or closed by the visitor: it stays that way for the visit. "Don't show again": for good.
//   • No timer, no lock, no backdrop, no scroll lock, no focus taken. It gives way to buy buttons, open dialogs and typing. Drawn only in
//     the browser, so no crawler reads it. Never for Premium members. eBay only: Amazon's terms forbid its links in a pop-up.
//   • The top shelf (components/TopShelf.tsx) is one slim eBay row under the header, on phones and computers, its height reserved.
//   • Both put products like the ones this browser opened first. What was opened stays in this browser (localStorage) and is never sent.
// Pure apart from the small storage helpers.

export const SUGGEST = {
  /** On every event, so a later change of settings reads apart. */
  VERSION: "n1",
  /** The pages of a visit it opens itself on (1 = landing, where it needs a computer and a screen of scrolling). */
  OPEN_ON: [1, 2, 5, 9, 14] as readonly number[],
  /** From this width it may open itself on the landing page. */
  LANDING_MIN_W: 1024,
  /** Wait after a page draws before the tab slides in: the page itself comes first. */
  APPEAR_MS: 1200,
  MAX: 8,
  /** Fewer products than this and nothing shows. */
  MIN: 3,
  PHONE_MAX_W: 767,
  /** From this width the card sits beside the page, not over it. */
  CLEAR_W: 1840,
  /** It opens only with no buy button this many px below the screen either. */
  CLEAR_BELOW: 240,
} as const;

/** Products in the top shelf. */
export const SHELF_MAX = 10;

export type SuggestMode = "off" | "tab" | "card";

export interface AdItem {
  key: string;
  href: string;
  image: string | null;
  name: string;
  /** Already formatted, in the seller's own currency; null: the link is a search. */
  price?: string | null;
  /** The site's own category or brand word as it stands in its addresses ("headphones"). */
  group?: string | null;
}

/** Whether it may open itself now. Pure. */
export function mayOpen(s: { view: number; width: number; scrolled: number; height: number; quiet: boolean; openedOn: readonly number[] }): boolean {
  if (s.quiet || !SUGGEST.OPEN_ON.includes(s.view) || s.openedOn.includes(s.view)) return false;
  return s.view > 1 || (s.width >= SUGGEST.LANDING_MIN_W && s.scrolled > s.height);
}

/** Pages with no ad of either kind: money, account, legal and form pages. */
const NEVER = /^\/(?:[a-z]{2}\/)?(?:premium|account|login|sign-?in|profile|collection|portfolio|dashboard|watch(?:es|ing|list)?|alerts?|saved|cart|giveaway|admin|contact|feedback|privacy|terms|disclosure|changelog|unsubscribe)(?:\/|$)/i;
export function adPathAllowed(path: string): boolean {
  return !NEVER.test((path || "/").split(/[?#]/)[0]);
}

/** Words that say nothing about which product it is. */
const COMMON = new Set(["the", "and", "for", "with", "set", "new", "pack", "box", "edition", "pro", "plus", "max", "mini", "spray", "eau", "parfum", "toilette", "cologne", "women", "men", "unisex", "price", "prices", "compare", "product", "figure", "vinyl", "pop", "lego", "warhammer", "camera", "lens", "black", "white", "best", "deals", "page", "brand", "brands", "category"]);
export function wordsOf(text: string): string[] {
  return [...new Set(text.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => (/^\d+$/.test(w) ? w.length >= 4 : w.length >= 3) && !COMMON.has(w)))];
}

/** The page this product is about: every word of its name stands in the address. Pure. */
export function isThisPage(item: Pick<AdItem, "key" | "name">, path: string): boolean {
  const p = path.toLowerCase().split(/[?#]/)[0];
  if (item.key && p.endsWith(`/${item.key.toLowerCase()}`)) return true;
  const here = new Set(wordsOf(p));
  const name = wordsOf(item.name);
  return name.length >= 2 && name.every((w) => here.has(w));
}

/** A product like the page at `path`: the same category word, or two words of its name. Pure. */
export function isLike(item: Pick<AdItem, "name" | "group">, path: string): boolean {
  const here = new Set(wordsOf(path));
  if (item.group && path.toLowerCase().split(/[/?#]/).includes(item.group.toLowerCase())) return true;
  return wordsOf(item.name).filter((w) => here.has(w)).length >= 2;
}

/**
 * Products like the pages this visitor opened come first, the newest page first; then the site's own order. Never the product whose page
 * this is. `personal` only when at least one product earned its place that way: the panel says "Like what you viewed" only then. Pure.
 */
export function suggestOrder<T extends AdItem>(pool: readonly T[], seen: readonly string[], path: string): { items: T[]; personal: boolean } {
  const rank = (t: T) => {
    const i = seen.findIndex((s) => isLike(t, s));
    return i < 0 ? seen.length : i;
  };
  const ranked = pool.filter((t) => t.href && t.image && t.name && !isThisPage(t, path)).map((t, i) => ({ t, i, r: rank(t) }));
  ranked.sort((a, b) => a.r - b.r || a.i - b.i);
  return { items: ranked.map((x) => x.t), personal: ranked.some((x) => x.r < seen.length) };
}

/** Pages opened, newest first, no repeats, twelve at most; the home page and the ad-free pages say nothing. Pure. */
export function addSeen(seen: readonly string[], path: string): string[] {
  const p = (path || "/").split(/[?#]/)[0].slice(0, 200);
  const keep = p.split("/").filter(Boolean).join("").length > 2 && adPathAllowed(p) ? [p] : [];
  return [...new Set([...keep, ...seen])].slice(0, 12);
}

/** The placement inside a tagged eBay link's customid, so each ad reads apart in eBay's report. Pure. */
export function retag(href: string, from: string, to: string): string {
  return href.replace(new RegExp(`(customid=[^&]*?)${from}`), `$1${to}`);
}

/** A small copy where the photo's own server cuts one (Shopify's `width`): these are drawn at about 50px. Pure. */
export function thumb(url: string): string {
  return /^https:\/\/cdn\.shopify\.com\//.test(url) ? url.replace(/([?&]width=)\d+/, "$1160") : url;
}

const OFF_KEY = "sfy-off"; // localStorage: "Don't show again" (the date)
const QUIET_KEY = "sfy-quiet"; // sessionStorage: minimised by the visitor this visit
const VISIT_OFF_KEY = "sfy-visit-off"; // sessionStorage: ✕ this visit
const OPENED_KEY = "sfy-opened"; // sessionStorage: the page numbers it opened itself on
const VIEWS_KEY = "sfy-views"; // sessionStorage: pages this visit
const SEEN_KEY = "sfy-seen"; // localStorage: the pages this browser opened here; never sent anywhere

type Which = "local" | "session";
function get(where: Which, key: string): string | null {
  try {
    return (where === "local" ? localStorage : sessionStorage).getItem(key);
  } catch {
    return null;
  }
}
function put(where: Which, key: string, value: string | null): void {
  try {
    const s = where === "local" ? localStorage : sessionStorage;
    if (value === null) s.removeItem(key);
    else s.setItem(key, value);
  } catch {
    /* storage refused: it is remembered for this page only */
  }
}

export const isOff = () => !!get("local", OFF_KEY) || !!get("session", VISIT_OFF_KEY);
export const isQuiet = () => !!get("session", QUIET_KEY);
export const openedOn = (): number[] => (get("session", OPENED_KEY) ?? "").split(",").map(Number).filter((n) => n > 0);
export const noteOpened = (view: number) => put("session", OPENED_KEY, [...new Set([...openedOn(), view])].join(","));
export const noteMinimised = (on: boolean) => put("session", QUIET_KEY, on ? "1" : null);
export function noteOff(forGood: boolean): void {
  if (forGood) put("local", OFF_KEY, new Date().toISOString().slice(0, 10));
  else put("session", VISIT_OFF_KEY, "1");
}

/** Counts this page in the visit; returns its number (1 = landing). Without storage every page is the landing. */
export function countView(): number {
  const n = (Number(get("session", VIEWS_KEY)) || 0) + 1;
  put("session", VIEWS_KEY, String(n));
  return Number(get("session", VIEWS_KEY)) || 1;
}

export function readSeen(): string[] {
  try {
    const v: unknown = JSON.parse(get("local", SEEN_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 12) : [];
  } catch {
    return [];
  }
}
/** Notes this page and returns what was opened, newest first. */
export function noteSeen(path: string): string[] {
  const seen = addSeen(readSeen(), path);
  put("local", SEEN_KEY, JSON.stringify(seen));
  return seen;
}
