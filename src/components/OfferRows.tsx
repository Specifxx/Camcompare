// The pieces of "where to buy" that the product page and the quick view
// share, so a row looks the same in both: a priced offer row, eBay's live
// listings, and the "Also check" box. Rows arrive built (lib/offer-rows.ts):
// sorted by price, links wrapped, `paid` decided. No server imports.
import { price } from "@/lib/format";
import type { CheckLink, OfferRow } from "@/lib/quickview";
import { retailer } from "@/lib/retailers";
import { rowWarning } from "@/lib/rrp";
import { isPlainBest } from "@/lib/best-tag";
import OutboundLink from "./OutboundLink";
import { StoreVote } from "./StoreVote";
import AccessoryThumb from "./AccessoryThumb";
import { CartAddButton } from "./cart/CartAddButton";
import { BestTag } from "./BestTag";
import SeenAgo, { LastCheckedAgo } from "./SeenAgo";

/** Filled button for a link that earns, outlined for the rest. eBay wears the same button as every store (owner, 2026-11-01:
 *  "blend in"); Amazon's is the site's own buy button too (mobile fixes 2026-12-02, DexCompare BUG-02: the amber Amazon button is gone). */
export function retailerButtonClass(key: string, paid: boolean): string {
  if (!paid) return "btn-ghost";
  return "btn-buy";
}

const PaidNote = ({ paid }: { paid: boolean }) => (paid ? <p className="mt-0.5 text-xs leading-none text-subtle">Paid link</p> : null);

const AVAIL: Record<NonNullable<OfferRow["avail"]>, { text: string; cls: string }> = {
  low_stock: { text: "Low stock", cls: "text-warn" },
  preorder: { text: "Preorder", cls: "text-accent" },
  backorder: { text: "Backorder", cls: "text-warn" },
};

/** "In stock" (green), "Low stock" / "Backorder" (amber), "Preorder" (blue), "Out of stock" (grey). */
export function Availability({ row }: { row: Pick<OfferRow, "inStock" | "avail"> }) {
  const a = row.inStock ? (row.avail ? AVAIL[row.avail] : { text: "In stock", cls: "text-win" }) : { text: "Out of stock", cls: "text-subtle" };
  return (
    <span className={`inline-flex items-center gap-1 font-medium ${a.cls}`}>
      <span aria-hidden className="inline-block h-1.5 w-1.5 rounded-full bg-current" />
      {a.text}
    </span>
  );
}

const TAG: Record<NonNullable<OfferRow["tag"]>, string> = { best: "Best price", used: "Lowest used", kit: "Lowest kit price" };

/** "N% off" from the store's own was-price, only when it is above today's price. Client-safe twin of percentOff. */
export const pctOff = (p: number, was?: number) => (was && was > p ? Math.floor(((was - p) / was) * 100) : 0);

/**
 * One offer. `rrp` (this market's launch RRP) and `usedTypical` (the typical
 * used price), both in minor units, add a warning badge to a row priced above
 * them. The badge flags the price, never the seller. `className` carries the
 * tab filter classes (OffersTable).
 */
export function OfferRowItem({ row, product, title, placement, priceNode, dense = false, rrp, usedTypical, ebayHint = null, className = "" }: { row: OfferRow; product: string; /** The product's name: with it, in-stock store rows get the cart list's add button. */ title?: string; placement: string; priceNode?: React.ReactNode; dense?: boolean; rrp?: number | null; usedTypical?: number | null; /** The "i" hint of a plain best price (lib/best-tag.ts): set only when the list has an eBay row. */ ebayHint?: string | null; className?: string }) {
  const warn = rowWarning(row, rrp, usedTypical);
  // The cart list (components/cart, owner 2026-11-06): in-stock store rows, never Amazon or eBay. A Shopify row
  // with no programme adds its cart permalink (checkout at the store); the rest keep their own, tagged link.
  const cart =
    title && row.inStock && row.store && !row.amazon && !row.seller
      ? { href: row.cartHref ?? row.href, productUrl: row.store, storeName: row.name, title, detail: [row.condition, row.kit ? row.pack : null].filter(Boolean).join(" · ") || null, priceCents: row.price, currency: row.currency, image: row.image ?? `/products/${product}.webp` }
      : null;
  const who = row.seller ? `Seller: ${row.seller}` : row.authorized ? "Authorized dealer" : null;
  const details = [row.detail, who, row.variant ? `${row.variant} version` : null].filter(Boolean).join(" · ");
  const off = pctOff(row.price, row.was);
  // The "Best price" row of a store that pays us nothing: a small neutral tag, no tint (owner, 2026-11-18, DECISIONS.md).
  const plainBest = row.tag === "best" && isPlainBest(row);
  return (
    <li className={`flex items-center gap-3 ${dense ? "px-3 py-2.5 sm:px-4" : "px-3 py-3 sm:px-4"} ${row.tag === "best" && !plainBest ? `bg-buy-soft/40 ${PIN_OUTLINE.cheapest}` : ""} ${className}`}>
      {row.image && <AccessoryThumb src={row.image} alt={`${row.condition} listing at ${row.name}`} group="camera" store={row.name} size="sm" />}
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-tight">
          <span className="font-semibold">{row.name}</span>
          <StoreVote url={row.store} name={row.name} className="text-muted" />
          {plainBest && <BestTag hint={ebayHint} />}
          {/* The big Best price badge when this row is the cheapest (mobile fixes 2026-12-02, DexCompare BUG-02): eBay's included when it genuinely beats the stores (ebayBeatsBest). */}
          {row.tag === "best" && !plainBest && <span className="rounded-full bg-buy px-2.5 py-0.5 text-xs font-black uppercase tracking-wide text-buy-fg">{TAG[row.tag]}</span>}
          {row.tag && row.tag !== "best" && !plainBest && <span className="rounded bg-buy-soft px-1.5 py-px text-xs font-semibold text-win">{TAG[row.tag]}</span>}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
          <span>{row.condition}</span>
          {row.pack && !row.kit && <span>· {row.pack}</span>}
          <span aria-hidden>·</span>
          <Availability row={row} />
          {row.count && row.count > 1 ? <span className="text-subtle">· ×{row.count} listings</span> : null}
        </p>
        {/* Phones: when the price was last read, not a bare "In stock" (BUG-08). */}
        {row.inStock && <p className="mt-0.5 text-xs text-muted sm:hidden"><SeenAgo at={row.seenAt} /></p>}
        {row.kit && row.pack && <p className="mt-0.5 text-xs font-medium text-fg">{row.pack}</p>}
        {details && <p className="text-xs text-subtle">{details}</p>}
        {/* Phones: the cart list's add button as a line under the store, where the row has no width to spare. */}
        {cart && <CartAddButton inline {...cart} className="text-xs sm:hidden" />}
        {(row.promo || warn) && (
          <p className="mt-1 flex flex-wrap gap-1">
            {row.promo && (
              <span className="inline-flex min-w-0 max-w-full items-center gap-1 rounded-full border border-accent/30 bg-accent-soft px-2 py-0.5 text-xs font-medium text-fg" title={row.promo}>
                <span aria-hidden className="text-accent">+</span>
                <span className="min-w-0 truncate">{row.promo}</span>
              </span>
            )}
            {warn && (
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-warn/50 bg-warn/10 px-2 py-0.5 text-xs font-semibold text-warn" title={warn.kind === "rrp" ? "Priced above the maker's launch RRP in this market" : "Priced above the typical used asking price we've recorded"}>
                <span aria-hidden>▲</span>
                {warn.text}
              </span>
            )}
          </p>
        )}
      </div>
      <div className="shrink-0 text-right">
        <p className={`price font-bold ${dense ? "text-[15px]" : "text-base"} ${row.inStock ? "" : "text-muted"}`}>{priceNode ?? price(row.price, row.currency)}</p>
        {off > 0 && row.was && (
          <p className="text-[11px] leading-tight">
            <span className="rounded bg-buy-soft px-1 font-semibold text-win">{off}% off</span> <s className="price text-subtle">{price(row.was, row.currency)}</s>
          </p>
        )}
      </div>
      {cart && <CartAddButton {...cart} className="hidden shrink-0 text-muted sm:inline-flex" />}
      <div className={`${dense ? "w-[4.5rem]" : "w-20 sm:w-24"} shrink-0 text-right`}>
        <OutboundLink href={row.href} retailer={row.retailer} product={product} placement={placement} className={`${retailerButtonClass(row.retailer, row.paid)} w-full ${dense ? "px-2" : ""}`}>
          View<span className="sr-only"> at {row.name}</span>
        </OutboundLink>
        <PaidNote paid={row.paid} />
      </div>
    </li>
  );
}

/** eBay's live listings: one seller each, so apart from the dealers' rows. A stale listing (owner, 2026-12-02) shows its last-known price with its last-checked time, never the best price. */
export function EbayListings({ listings, product, placement }: { listings: OfferRow[]; product: string; placement: string }) {
  return (
    <ul className="flex flex-col gap-2">
      {listings.map((o) => (
        <li key={o.id}>
          <OutboundLink href={o.href} retailer={o.retailer} product={product} placement={placement} className="flex items-center justify-between gap-2 rounded-lg border border-line px-3 py-2 text-sm text-fg no-underline hover:border-accent hover:no-underline">
            <span className="min-w-0 truncate text-xs text-muted">
              {o.condition}
              {o.seller ? ` · ${o.seller}` : ""}
              {o.tag && <span className={o.tag === "best" ? "ml-1 rounded-full bg-buy px-2 py-0.5 text-xs font-black uppercase tracking-wide text-buy-fg" : "ml-1 rounded bg-buy-soft px-1 text-xs font-semibold text-win"}>{TAG[o.tag]}</span>}
              {o.stale && <span className="ml-1 rounded bg-line px-1 text-xs font-semibold text-muted">Stale price</span>}
            </span>
            {/* eBay's price is the delivered price (item + postage, lib/sources/ebay.ts): say so (mobile fixes 2026-12-02, DexCompare BUG-05). */}
            <span className="shrink-0 text-right">
              <span className="price block font-bold">{price(o.price, o.currency)}</span>
              <span className="block text-[10px] font-normal text-subtle">incl. postage</span>
              {o.stale && o.seenAt ? <span className="block text-[10px] font-normal text-subtle"><LastCheckedAgo at={o.seenAt} /></span> : null}
            </span>
          </OutboundLink>
        </li>
      ))}
    </ul>
  );
}

/** The quick view's eBay block (owner, 2026-12-28): the same stored listings as EbayListings, cheapest first, as one sideways row of
 *  tiles, up to eight. eBay's listings carry no photo in our data, so a tile claims none. */
export function EbayListingTiles({ listings, product, placement }: { listings: OfferRow[]; product: string; placement: string }) {
  return (
    <ul className="flex gap-2 overflow-x-auto pb-1">
      {listings.slice(0, 8).map((o) => (
        <li key={o.id} className="w-[150px] shrink-0 lg:w-[calc((100%-1.5rem)/4)]">
          <OutboundLink href={o.href} retailer={o.retailer} product={product} placement={placement} className="flex h-full min-h-[104px] flex-col rounded-lg border border-line p-3 text-fg no-underline hover:border-accent hover:no-underline">
            <span className="text-xs font-semibold">{o.condition}{o.kit ? " · with lens" : ""}</span>
            <span className="price mt-1 text-lg font-bold leading-6">{price(o.price, o.currency)}</span>
            <span className="text-xs text-muted">incl. postage</span>
            {o.stale ? <span className="text-xs text-muted">Last known price{o.seenAt ? <> · <LastCheckedAgo at={o.seenAt} /></> : null}</span> : null}
            {o.seller && <span className="mt-auto truncate pt-1.5 text-xs text-muted">{o.seller}</span>}
          </OutboundLink>
        </li>
      ))}
    </ul>
  );
}

/**
 * Stores whose price we can't show yet (Amazon until its API opens, eBay
 * until its keys are set): a tagged link each, apart from the priced rows,
 * so a link never looks like a price.
 */
export function AlsoCheck({ links, product, placement, className = "", cart }: { links: CheckLink[]; product: string; placement: string; className?: string; /** With it, every check row gets the cart list's add button (owner, 2026-11-17: every price row). */ cart?: { title: string; currency: string } }) {
  if (!links.length) return null;
  return (
    <aside className={`card p-4 ${className}`} aria-label="Also check">
      <h3 className="text-sm font-bold">Also check</h3>
      <p className="mt-0.5 text-xs text-subtle">Their prices can&apos;t be listed here yet, so see them on their site.</p>
      <ul className="mt-3 flex flex-col gap-3">
        {links.map((l) => (
          <li key={l.retailer} className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-tight">{l.name}</p>
              <p className="text-xs text-subtle">{l.note}</p>
            </div>
            <div className="shrink-0 text-right">
              <OutboundLink href={l.href} retailer={l.retailer} product={product} placement={placement} className={`${retailerButtonClass(l.retailer, l.paid)} whitespace-nowrap`}>
                {l.cta}
              </OutboundLink>
              <PaidNote paid={l.paid} />
            </div>
            {cart && <CartAddButton href={l.href} productUrl={l.href} storeName={l.name} title={cart.title} detail="Search results" priceCents={0} currency={cart.currency} image={`/products/${product}.webp`} className="shrink-0 text-muted" />}
          </li>
        ))}
      </ul>
    </aside>
  );
}

/**
 * A pinned Amazon or eBay row: a link, with a price only when we have a live one. Since 2026-11-06 (owner: they "function exactly
 * like a normal store price row … add to cart … if it's in stock") a priced one carries the store row's stock line and cart line
 * (a manual line on its tagged link, lib/cart-list.ts), and every one the thumbs (`vote`: its listing's or search's URL).
 */
export type PinnedLink = {
  retailer: string;
  name: string;
  href: string;
  paid: boolean;
  note: string;
  cta: string;
  price?: React.ReactNode;
  inStock?: boolean;
  vote?: string;
  cart?: React.ComponentProps<typeof CartAddButton> | null;
  /** The eBay row is the page's cheapest price (owner, 2026-11-18): a NEW listing genuinely under the best new store price. */
  cheapest?: boolean;
  /** A stale eBay row (owner, 2026-12-02): the last price with its last-checked time, never the best price. */
  stale?: boolean;
  /** When this price was last read (the listing's seenAt): the pinned row shows "In stock as of X hours ago" (mobile fixes 2026-12-02, BUG-08). */
  seenAt?: string;
};

/** The rows' marks. Since 2026-11-12 (owner: "too many colors … all the colored rows") no row carries a coloured outline: the
 *  pinned eBay and Amazon rows are told apart by their place and their "Ad" label, and the "Best price" row by its soft tint and tag. */
export const PIN_OUTLINE = {
  ebay: "",
  amazon: "",
  cheapest: "",
} as const;

/**
 * Amazon and eBay, pinned above the price-sorted rows on the product page and
 * in the quick view (owner, 2026-10-30: "the very, very top", always shown).
 * Drawn exactly like an offer row, no tint and the stores' own button (owner,
 * 2026-11-01: "blend in and look exactly the same as the other price rows"),
 * labelled "Ad". Never part of the sort; eBay alone may carry "Best price" when a new listing really is the cheapest (ebayBeatsBest).
 */
export function PinnedMarkets({ links, product, placement, dense = false, className = "" }: { links: PinnedLink[]; product: string; placement: string; dense?: boolean; className?: string }) {
  if (!links.length) return null;
  // Owner, 2026-11-17 (final): eBay, then Amazon, in the order given, above the stores.
  const ordered = links;
  return (
    <ul className={`card divide-y divide-line overflow-hidden ${className}`} aria-label="Amazon and eBay">
      {ordered.map((l) => {
        const kind = retailer(l.retailer)?.amazon ? "amazon" : "ebay";
        return (
          <li key={l.retailer} data-pin={kind} className={`flex items-center gap-3 ${dense ? "px-3 py-2.5 sm:px-4" : "px-3 py-3 sm:px-4"} ${PIN_OUTLINE[kind]}`}>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-tight">
                <span className="font-semibold">{l.name}</span>
                {l.vote && <StoreVote url={l.vote} name={l.name} className="text-muted" />}
                <span className="text-xs text-subtle">Ad · Paid link</span>
                {l.stale && <span className="rounded bg-line px-1.5 py-px text-xs font-semibold text-muted">Stale price</span>}
                {/* The big Best price badge when eBay genuinely beats the best store (mobile fixes 2026-12-02, DexCompare BUG-02). */}
                {l.cheapest && <span className="rounded-full bg-buy px-2.5 py-0.5 text-xs font-black uppercase tracking-wide text-buy-fg">Best price</span>}
              </p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
                {l.inStock != null && l.price && (
                  <>
                    <Availability row={{ inStock: l.inStock }} />
                    <span aria-hidden>·</span>
                  </>
                )}
                <span>{l.note}</span>
              </p>
              {/* Phones: when the price was last read, not a bare "In stock" (BUG-08). Amazon's TimedPrice already shows its time, so only eBay gets this line. */}
              {l.inStock && l.price && l.seenAt && !retailer(l.retailer)?.amazon && <p className="mt-0.5 text-xs text-muted sm:hidden"><SeenAgo at={l.seenAt} /></p>}
              {l.stale && l.price && l.seenAt && <p className="mt-0.5 text-xs text-muted sm:hidden"><LastCheckedAgo at={l.seenAt} /></p>}
              {l.cart && <CartAddButton inline {...l.cart} className="text-xs sm:hidden" />}
            </div>
            {l.price && <div className={`price shrink-0 text-right font-bold ${dense ? "text-[15px]" : "text-base"}`}>{l.price}</div>}
            {l.cart && <CartAddButton {...l.cart} className="hidden shrink-0 text-muted sm:inline-flex" />}
            <div className={`${l.price ? (dense ? "w-[4.5rem]" : "w-20 sm:w-24") : ""} shrink-0 text-right`}>
              <OutboundLink href={l.href} retailer={l.retailer} product={product} placement={`${placement}-${kind}`} className={`${retailerButtonClass(l.retailer, l.paid)} ${l.price ? "w-full" : "whitespace-nowrap"} ${dense ? "px-2" : ""}`}>
                {l.paid && l.price ? `Buy on ${kind === "ebay" ? "eBay" : "Amazon"}` : l.cta}
                {l.paid && l.price ? <span aria-hidden> →</span> : null}
                <span className="sr-only"> at {l.name}</span>
              </OutboundLink>
              <PaidNote paid={l.paid} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** An eBay price more than 25% under the best store is a wrong product, never the best price. */
export const EBAY_MAX_UNDER_STORES = 0.75;

/**
 * Does eBay's cheapest listing beat the page's "Best price" store row (owner, 2026-11-18, withdrawing "eBay is never the best price")?
 * Only a NEW, in-stock listing in the store's currency, strictly cheaper and not more than 25% under it. Then the pinned row carries the
 * tag and the store row drops it (one "Best price" per table). Used items never qualify; the headline, metadata and feeds are untouched.
 */
export function ebayBeatsBest(listing: OfferRow | undefined, rows: OfferRow[]): OfferRow | null {
  if (!listing || !listing.inStock || listing.kit || (listing.cond ?? "new") !== "new" || listing.condition !== "New") return null;
  const best = rows.find((r) => r.tag === "best");
  if (!best || best.currency !== listing.currency) return null;
  return listing.price < best.price && listing.price >= best.price * EBAY_MAX_UNDER_STORES ? best : null;
}

/** eBay's pinned row: today's cheapest live listing when there is one, its last-known price when there is only a stale one (owner, 2026-12-02), else the tagged search. */
export function ebayPin(name: string, listing: OfferRow | undefined, search: CheckLink | null, title?: string, ctx?: { currency: string; image: string | null }): PinnedLink | null {
  if (listing) {
    const who = [listing.condition, listing.seller].filter(Boolean).join(" · ");
    return {
      retailer: listing.retailer,
      name,
      href: listing.href,
      paid: listing.paid,
      note: listing.stale ? `Last known price${who ? `: ${who}` : ""}` : `Cheapest live listing today${who ? `: ${who}` : ""}`,
      cta: "View",
      price: price(listing.price, listing.currency),
      inStock: listing.inStock,
      seenAt: listing.seenAt,
      ...(listing.stale ? { stale: true } : {}),
      vote: listing.store ?? listing.href,
      cart: title && listing.inStock ? { href: listing.href, productUrl: listing.store ?? listing.href, storeName: name, title, detail: listing.condition || null, priceCents: listing.price, currency: listing.currency, image: listing.image ?? null } : null,
    };
  }
  return search ? { retailer: search.retailer, name, href: search.href, paid: search.paid, note: "New and used, from single sellers: check condition and returns", cta: "Search eBay", vote: search.href,
        // Every price row has an Add to cart (owner, 2026-11-17): the search line opens this tagged link and says "See today's price".
        cart: title && ctx ? { href: search.href, productUrl: search.href, storeName: name, title, detail: "Search results", priceCents: 0, currency: ctx.currency, image: ctx.image } : null }
    : null;
}
