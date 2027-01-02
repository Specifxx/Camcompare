"use client";
// The quick view (lib/quickview.ts). Every ProductCard renders a
// QuickViewHost; the first one mounted leads: it listens (capture phase, so
// next/link sees the click as handled) for plain left clicks on a[data-qv]
// and opens the dialog. Modified clicks, middle clicks and new tabs follow
// the link. Order (owner, 2026-12-28): photo, name and cheapest price on the left;
// eBay's listings, the price history, then the store rows on the right; a phone
// stacks them in that order. The open product is in the URL (?view=<slug>, a pushed history
// entry), so Back closes it and a shared link opens it.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { price } from "@/lib/format";
import { marketFromPath, rememberMarket, switchMarketPath } from "@/lib/market-client";
import { isMarket, MARKETS, type MarketCode } from "@/lib/markets";
import { quickViewFile, viewParam, withView, type QuickViewData } from "@/lib/quickview";
import { AlsoCheck, EbayListingTiles, OfferRowItem, PinnedMarkets, ebayBeatsBest, ebayPin, type PinnedLink } from "./OfferRows";
import { retailer } from "@/lib/retailers";
import { buyButtonClass, checkButtonLabel } from "@/lib/buy-button";
import { bestPriceHint } from "@/lib/best-tag";
import EbayText from "./ebay/EbayText";
import ProductThumb from "./ProductThumb";
import SpecHighlights from "./SpecHighlights";
import OutboundLink from "./OutboundLink";
import QuickHistory from "./QuickHistory";
import PriceAlert from "./PriceAlert";
import ShareButton from "./ShareButton";
import { RegionSelect } from "./RegionLine";

/** eBay then Amazon pinned above the rows (owner, 2026-10-30). Amazon is the product page's tagged link (its ASIN page or
 *  search, from the quick view file's alsoCheck), never its price (owner, 2026-11-06: a visitor-opened view of this one
 *  product is the Associates policy's "pop-up windows in conjunction with your Site promoting Products closely associated
 *  with the materials on your Site"); the price stays on the product page (24-hour licence). */
const qvPins = (d: QuickViewData, cheapest = false): PinnedLink[] => {
  const ebay = d.ebay ? ebayPin(d.ebay.name, d.ebay.listings[0], d.ebay.all ?? d.ebay.search ?? null, d.name, { currency: d.currency, image: `/products/${d.slug}.webp` }) : null;
  const a = d.alsoCheck.find((l) => retailer(l.retailer)?.amazon);
  const amazon: PinnedLink | null = a ? { ...a, vote: a.href, cart: { href: a.href, productUrl: a.href, storeName: a.name, title: d.name, detail: "Search results", priceCents: 0, currency: d.currency, image: `/products/${d.slug}.webp` } } : null;
  if (ebay && cheapest) ebay.cheapest = true;
  return [ebay, amazon].filter(Boolean) as PinnedLink[];
};

/** The cheapest in-stock, body-only row, new or not: the price the alert check reads (Amazon and eBay are not in rows). */
const lowRow = (rows: QuickViewData["rows"], isNew: boolean) => rows.filter((r) => r.inStock && !r.kit && !r.amazon && (r.condition === "New") === isNew).reduce<number | null>((b, r) => (b === null || r.price < b ? r.price : b), null);

type Target = { slug: string; market: MarketCode; name?: string; href?: string };

// ---- one store for every host: what is open, and who leads
let current: Target | null = null;
let trigger: HTMLElement | null = null;
const hosts: object[] = [];
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
const setCurrent = (t: Target | null) => {
  current = t;
  emit();
};

const cache = new Map<string, Promise<QuickViewData>>();
function load(m: MarketCode, slug: string): Promise<QuickViewData> {
  const url = quickViewFile(m, slug);
  let p = cache.get(url);
  if (!p) {
    p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<QuickViewData>;
    });
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

const pushedFor = (slug: string) => (window.history.state as { qv?: string } | null)?.qv === slug;

export function openQuickView(t: Target, from?: HTMLElement | null) {
  trigger = from ?? null;
  const { pathname, search, hash } = window.location;
  window.history.pushState({ qv: t.slug }, "", withView(pathname, search, hash, t.slug));
  setCurrent(t);
}

/** The open quick view's product in another market, in place: the page under it and its address stay as they are. */
function moveQuickView(t: Target, to: MarketCode) {
  rememberMarket(to);
  const href = t.href ? switchMarketPath(t.href.split(/[?#]/)[0], to) : undefined;
  setCurrent({ ...t, market: to, href });
}

export function closeQuickView() {
  const t = current;
  if (!t) return;
  setCurrent(null);
  if (pushedFor(t.slug)) window.history.back();
  else {
    const { pathname, search, hash } = window.location;
    window.history.replaceState(null, "", withView(pathname, search, hash, null));
  }
}

// Every link to a product page opens it (owner, 2026-10-31: "whenever I click on any item … a quick view open like
// K Young"): a card's data-qv attributes when it has them, else the market and slug read from the href
// ([/uk|/eu|/au|/sg]/cameras|lenses/<slug>). Links in the quick view, and on the product's own page, navigate as usual.
const PRODUCT_PATH = /^(?:\/(?:uk|eu|au|sg))?\/(?:cameras|lenses)\/([^/?#]+)\/?$/;
function targetOf(e: Event): (Target & { a: HTMLAnchorElement }) | null {
  const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download") || a.closest("[role=dialog]")) return null;
  const href = a.getAttribute("href") ?? "";
  const m = a.dataset.qvMarket;
  if (a.dataset.qv) return m && isMarket(m) ? { a, slug: a.dataset.qv, market: m, name: a.dataset.qvName, href } : null;
  const hit = PRODUCT_PATH.exec(href);
  if (!hit || window.location.pathname.replace(/\/$/, "") === href.replace(/\/$/, "")) return null;
  return { a, slug: decodeURIComponent(hit[1]), market: marketFromPath(href), href };
}

function Controller() {
  const open = useSyncExternalStore(subscribe, () => current, () => null);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const t = targetOf(e);
      if (!t) return;
      e.preventDefault();
      const { a, ...target } = t;
      openQuickView(target, a);
    };
    const warm = (e: Event) => {
      const t = targetOf(e);
      if (t) load(t.market, t.slug).catch(() => {});
    };
    // A mouse resting on a card fetches its file early, so most opens are instant (K Young).
    const hover = (e: PointerEvent) => e.pointerType === "mouse" && warm(e);
    const onPop = () => {
      const v = viewParam(window.location.search);
      if (!v && current) setCurrent(null);
      else if (v && current?.slug !== v) setCurrent({ slug: v, market: marketFromPath(window.location.pathname) });
    };
    window.addEventListener("click", onClick, true);
    window.addEventListener("pointerdown", warm, true);
    window.addEventListener("focusin", warm, true);
    window.addEventListener("pointerover", hover, { passive: true });
    window.addEventListener("popstate", onPop);
    const v = viewParam(window.location.search);
    if (v && !current) setCurrent({ slug: v, market: marketFromPath(window.location.pathname) });
    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("pointerdown", warm, true);
      window.removeEventListener("focusin", warm, true);
      window.removeEventListener("pointerover", hover);
      window.removeEventListener("popstate", onPop);
    };
  }, []);
  return open ? createPortal(<Dialog key={`${open.market}/${open.slug}`} target={open} />, document.body) : null;
}

/** The headline price, never who asks it (owner, 2026-12-30): eBay's when its new listing wears the table's "Best price", else the row the product page's headline
 *  reads (lib/price-rules.ts: body-only new, else used, else a kit, labelled). */
function CheapestLine({ data, market }: { data: QuickViewData; market: MarketCode }) {
  const from = data.from;
  if (!from) return <p className="mt-1 text-xs text-subtle">No live price in {MARKETS[market].name} yet</p>;
  const eb = from.what === "new" && ebayBeatsBest(data.ebay?.listings[0], data.rows) ? data.ebay!.listings[0] : null;
  return (
    <p className="mt-1 text-sm">
      <span className="text-xs text-subtle">{from.what === "new" ? "New from " : from.what === "used" ? "Used from " : "With a kit lens from "}</span>
      <span className={`price text-xl font-bold ${from.what === "new" ? "text-buy" : ""}`}>{price(eb ? eb.price : from.price, data.currency)}</span>
      {from.label && <span className="block text-xs text-subtle">{from.label}; no body-only price today</span>}
    </p>
  );
}

const FOCUSABLE = 'a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])';

function Dialog({ target }: { target: Target }) {
  const router = useRouter();
  const panel = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const downOnBackdrop = useRef(false);
  const [data, setData] = useState<QuickViewData | null>(null);
  const [failed, setFailed] = useState(false);
  // The tab's title and description follow the product while its quick view is open (Fiverr review F8, 2026-11-17: the tab kept the list's
  // title); both go back on close. Only the browser's document is touched, never the server's HTML.
  const titleName = data?.name || "";
  useEffect(() => {
    if (!titleName) return;
    const prevTitle = document.title;
    const suffix = prevTitle.includes(" | ") ? prevTitle.slice(prevTitle.lastIndexOf(" | ")) : "";
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const prevDesc = meta?.content;
    document.title = `${titleName} prices${suffix}`;
    if (meta) meta.content = `Compare every store's price for ${titleName}, cheapest first.`;
    return () => {
      document.title = prevTitle;
      if (meta && prevDesc != null) meta.content = prevDesc;
    };
  }, [titleName]);

  useEffect(() => {
    let live = true;
    load(target.market, target.slug)
      .then((d) => live && setData(d))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [target.market, target.slug]);

  // Scroll lock, first focus, focus back to the card on close.
  useEffect(() => {
    const html = document.documentElement;
    const gap = window.innerWidth - html.clientWidth;
    const prev = [html.style.overflow, document.body.style.paddingRight];
    html.style.overflow = "hidden";
    if (gap > 0) document.body.style.paddingRight = `${gap}px`;
    closeBtn.current?.focus({ preventScroll: true });
    const keepIn = (e: FocusEvent) => {
      if (panel.current && e.target instanceof Node && !panel.current.contains(e.target)) closeBtn.current?.focus({ preventScroll: true });
    };
    document.addEventListener("focusin", keepIn);
    return () => {
      html.style.overflow = prev[0];
      document.body.style.paddingRight = prev[1];
      document.removeEventListener("focusin", keepIn);
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      closeQuickView();
      return;
    }
    if (e.key !== "Tab" || !panel.current) return;
    const els = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
    if (!els.length) return;
    const [first, last] = [els[0], els[els.length - 1]];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const m = target.market;
  const href = data?.href ?? target.href;
  const name = data?.name ?? target.name ?? "";
  const search = data?.ebay?.all ?? data?.ebay?.search ?? null;
  const goFull = (e: React.MouseEvent) => {
    if (!href || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const pushed = pushedFor(target.slug);
    setCurrent(null);
    if (pushed) router.replace(href);
    else router.push(href);
  };

  return (
    <div
      className="qv-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onPointerDown={(e) => (downOnBackdrop.current = e.target === e.currentTarget)}
      onClick={(e) => {
        if (e.target === e.currentTarget && downOnBackdrop.current) closeQuickView();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="qv-title"
        onKeyDown={onKey}
        className="qv-panel relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-line bg-surface shadow-2xl sm:max-h-[88vh] sm:max-w-5xl sm:rounded-2xl"
      >
        <div aria-hidden className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line sm:hidden" />
        <button ref={closeBtn} type="button" onClick={closeQuickView} aria-label="Close" className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full border border-line bg-surface text-muted hover:bg-raised hover:text-fg">
          <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain lg:grid lg:grid-cols-[280px_minmax(0,1fr)]">
          <header className="flex items-start gap-3 border-b border-line px-4 pb-4 pr-14 pt-3 sm:gap-4 sm:px-6 sm:pr-16 sm:pt-6 lg:block lg:border-b-0 lg:border-r lg:pr-6">
            <ProductThumb slug={target.slug} alt="" className="w-28 shrink-0 border border-line lg:w-full" />
            <div className="min-w-0 lg:mt-4">
              {data && <p className="text-xs font-medium text-subtle">{data.brandName}</p>}
              <h2 id="qv-title" className="break-words text-lg font-extrabold leading-tight tracking-tight lg:text-xl">
                {name || <span className="inline-block h-5 w-40 animate-pulse rounded bg-raised" />}
              </h2>
              {data ? <CheapestLine data={data} market={m} /> : !failed && <span aria-hidden className="mt-1.5 block h-7 w-36 animate-pulse rounded bg-raised" />}
              {data && <p className="mt-1 text-xs text-muted">{data.subline}</p>}
              {data && (data.rrp || data.usedTypical || data.lowestUsed) ? (
                <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted">
                  {data.rrp ? (
                    <span>
                      Launch RRP <span className="price font-semibold text-fg">{price(data.rrp, data.currency)}</span>
                    </span>
                  ) : null}
                  {data.usedTypical ? (
                    <span>
                      Used, typically <span className="price font-semibold text-fg">{price(data.usedTypical, data.currency)}</span>
                    </span>
                  ) : data.lowestUsed ? (
                    <span>
                      Used from <span className="price font-semibold text-fg">{price(data.lowestUsed, data.currency)}</span>
                    </span>
                  ) : null}
                </p>
              ) : null}
            </div>
          </header>

          <div className="flex min-w-0 flex-col gap-5 px-4 py-5 sm:px-6">
          {failed ? (
            <p className="card p-4 text-sm text-muted lg:mr-10">
              Couldn&apos;t load the prices. {href ? <Link href={href} onClick={goFull}>Open the product page</Link> : null}
            </p>
          ) : !data ? (
            <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading prices">
              <div className="grid grid-cols-2 gap-2 pt-9 sm:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-28 animate-pulse rounded-lg bg-raised max-sm:[&:nth-child(n+3)]:hidden" />
                ))}
              </div>
              <div className="h-[150px] animate-pulse rounded-lg bg-raised" />
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-xl bg-raised" />
              ))}
            </div>
          ) : (
            <>
              {/* eBay first (owner, 2026-12-28: "at the very, very top of the quick view"): the stored listings, or the slim tagged search. */}
              {data.ebay && (data.ebay.listings.length > 0 || search) && (
                <section aria-label={`On ${data.ebay.name}`} className="flex flex-col gap-2">
                  <div className="flex min-h-8 items-center gap-2 lg:pr-10">
                    <h3 className="font-bold">{data.ebay.name}</h3>
                    <span className="text-xs text-muted">{data.ebay.listings.length > 0 ? "Ad · live listings" : "Ad"}</span>
                    {search && (
                      <OutboundLink href={search.href} retailer={search.retailer} product={data.slug} placement="qv-ebay-all" className={`${buyButtonClass("ebay")} ml-auto whitespace-nowrap`}>
                        {checkButtonLabel("ebay")}
                      </OutboundLink>
                    )}
                  </div>
                  {data.ebay.listings.length > 0 && <EbayListingTiles listings={data.ebay.listings} product={data.slug} placement="quickview-ebay" />}
                  {(data.ebay.used || data.ebay.sold) && (
                    <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                      {data.ebay.used && <EbayText link={data.ebay.used} product={data.slug} placement="qv-ebay-used">{data.ebay.used.label}</EbayText>}
                      {data.ebay.sold && <EbayText link={data.ebay.sold} product={data.slug} placement="qv-ebay-sold">{data.ebay.sold.label}</EbayText>}
                    </p>
                  )}
                </section>
              )}
              <QuickHistory slug={data.slug} market={m} />
              <section aria-labelledby="qv-prices">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                  <h3 id="qv-prices" className="font-bold">
                    Prices in {MARKETS[m].name}
                  </h3>
                  <RegionSelect current={m} place="quickview" onPick={(to) => moveQuickView(target, to)} />
                  {data.updated && <span className="text-[11px] text-subtle">Checked {new Date(data.updated).toUTCString().slice(5, 16)}</span>}
                </div>
                <PinnedMarkets links={qvPins(data, !!ebayBeatsBest(data.ebay?.listings[0], data.rows))} product={data.slug} placement="qv-pinned" className="mb-2" />
                <AlsoCheck links={data.alsoCheck.filter((l) => !retailer(l.retailer)?.amazon)} product={data.slug} placement="quickview-check" className="mb-2" cart={{ title: data.name, currency: data.currency }} />
                {data.rows.length ? (
                  <ul className="card divide-y divide-line">
                    {data.rows.map((r0) => {
                      // eBay's new listing is the cheapest: the store row drops its "Best price" tag (owner, 2026-11-18).
                      const r = ebayBeatsBest(data.ebay?.listings[0], data.rows)?.id === r0.id ? { ...r0, tag: undefined } : r0;
                      return (
                      <OfferRowItem key={r.id} row={r} product={data.slug} title={data.name} placement="quickview" rrp={data.rrp} usedTypical={data.usedTypical} ebayHint={bestPriceHint(qvPins(data).filter((x) => retailer(x.retailer)?.ebay).map(() => ({ brand: "ebay" })))} />
                      );
                    })}
                  </ul>
                ) : (
                  <div className="card p-4">
                    <p className="text-sm font-semibold">No live prices here yet</p>
                    <p className="mt-1 text-xs text-muted">We list a price only when a retailer&apos;s feed or API sends one, checked every day.</p>
                  </div>
                )}
                {data.mounts > 1 && <p className="mt-2 text-[11px] text-subtle">Made in {data.mounts} mount versions: check the version before you buy.</p>}
              </section>
              <div className="flex flex-wrap items-start gap-2">
                <PriceAlert slug={data.slug} kind={data.kind} market={m} newPrice={lowRow(data.rows, true)} usedPrice={lowRow(data.rows, false)} />
                <ShareButton title={data.name} path={data.href} text={data.share} />
              </div>
              <SpecHighlights items={data.highlights} compact />
              <p className="text-xs text-subtle">eBay links are ads. The stores are sorted by price, cheapest in-stock first; commission never changes the store order.</p>
            </>
          )}
          </div>
        </div>
        {href && (
          <div className="shrink-0 border-t border-line bg-surface px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-6">
            <Link href={href} prefetch={false} onClick={goFull} data-quickview-fullpage className="btn-primary min-h-12 w-full">
              See full page: price history and details →
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

/** Rendered by every card; only the first mounted renders the controller. */
export default function QuickViewHost() {
  const [me] = useState(() => ({}));
  useEffect(() => {
    hosts.push(me);
    emit();
    return () => {
      hosts.splice(hosts.indexOf(me), 1);
      emit();
    };
  }, [me]);
  const leader = useSyncExternalStore(subscribe, () => hosts[0] === me, () => false);
  return leader ? <Controller /> : null;
}
