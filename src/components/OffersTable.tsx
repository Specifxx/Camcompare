import { historyFor, launchPrice, product as getProduct } from "@/lib/catalog";
import { MARKETS, type MarketCode } from "@/lib/markets";
import { AMAZON_MAX_AGE_H, type Offer } from "@/lib/offers";
import { DEAL_LABEL } from "@/lib/buy-button";
import { alsoCheckLinks, amazonCheck, ebayRows, ebaySearch, offerRows, packKind } from "@/lib/offer-rows";
import { price } from "@/lib/format";
import type { OfferRow } from "@/lib/quickview";
import { usedValue } from "@/lib/value";
import EbayText from "./ebay/EbayText";
import { ebayLink } from "@/lib/ebay-links";
import { ebayFor, retailer } from "@/lib/retailers";
import { bestPriceHint } from "@/lib/best-tag";
import { OFFER_TABS, rowInTab, tabHideClass, type OfferTab } from "@/lib/offer-tabs";
import OfferTabs from "./MoreOffers";
import { AlsoCheck, OfferRowItem, PinnedMarkets, ebayBeatsBest, ebayPin, type PinnedLink } from "./OfferRows";
import TimedPrice from "./TimedPrice";
import { ReportPrice } from "./ReportForms";

/**
 * Where to buy, in one market, like a shopping panel: filters for New, Used &
 * second-hand, Refurbished and Kits over one list. Rows hold real prices only:
 * every priced offer except eBay's, identical listings merged ("×2 listings"),
 * body-only first (in stock cheapest first, then out of stock), then kits,
 * each labelled with its lens and never counted as the body price. Never
 * ordered by commission. eBay's live listings and searches sit
 * above the price history (ItemTop.tsx ItemEbay), and the
 * Used filter ends with a tagged "More used … on eBay" search;
 * stores we may not price yet are tagged links in "Also check", never rows.
 * eBay and Amazon are also pinned above every filter, eBay first (PinnedMarkets,
 * owner 2026-10-30): labelled ads, outside the price sort.
 *
 * Payload: each row is rendered once and the filters only hide rows (CSS on
 * the wrapper's data-tab), so the HTML carries the first few rows of every
 * filter and no more. The rest come from the product's static quick-view
 * file (public/offers/<market>/<slug>.json) when asked (MoreOffers.tsx).
 */
const FIRST_BODY = 5;
const FIRST_KITS = 3;

export default function OffersTable({ product, title, query, offers, market, page, amazonAsin }: { product: string; /** The product's display name, for the cart list. */ title?: string; query: string; offers: Offer[]; market: MarketCode; page: string; amazonAsin?: string }) {
  const p = getProduct(product);
  const pack = p ? packKind(p) : "lens";
  const rows = offerRows(offers, { page, placement: "offers", pack, withAmazon: true });
  const listings = ebayRows(offers, market, { page, placement: "ebay", pack });
  // eBay has its own card (ItemTop.tsx) with used, new and sold searches, so it is not in "Also check".
  // Amazon is pinned above the rows instead (PinnedMarkets): with its live price when it has one.
  const allChecks = alsoCheckLinks({ product, query, offers, market, page, amazonAsin, placement: "pinned", amazonShown: false, ebay: false });
  const checks = allChecks;
  // With no Amazon price, its row is a tagged link with a "Check on Amazon" button (owner, 2027-01-02).
  const amazonRow = rows.find((r) => r.amazon && r.inStock && !r.kit) ?? rows.find((r) => r.amazon);
  const amazonLink = amazonRow ? null : amazonCheck(product, query, market, page, "product-amazon-pinned", amazonAsin);
  // eBay first, Amazon second, always (owner, 2026-10-30, 2027-01-02).
  const pins = [
    ebayPin(ebayFor(market)?.name ?? "eBay", listings[0], ebaySearch(query, market, page, "product-ebay-pinned"), title, { currency: MARKETS[market].currency, image: `/products/${product}.webp` }),
    amazonRow
      ? {
          retailer: amazonRow.retailer,
          name: amazonRow.name,
          href: amazonRow.href,
          paid: amazonRow.paid,
          note: [amazonRow.condition, amazonRow.kit ? amazonRow.pack : null].filter(Boolean).join(" · "),
          cta: DEAL_LABEL,
          price: amazonRow.seenAt ? <TimedPrice text={price(amazonRow.price, amazonRow.currency)} seenAt={amazonRow.seenAt} maxAgeH={AMAZON_MAX_AGE_H} /> : price(amazonRow.price, amazonRow.currency),
          inStock: amazonRow.inStock,
          seenAt: amazonRow.seenAt,
          vote: amazonRow.href,
          // The cart list keeps Amazon's price 24 hours at most (lib/cart-list.ts), as the row does.
          cart: title && amazonRow.inStock ? { href: amazonRow.href, productUrl: amazonRow.href, storeName: amazonRow.name, title, detail: amazonRow.condition || null, priceCents: amazonRow.price, currency: amazonRow.currency, image: `/products/${product}.webp` } : null,
        }
      : amazonLink
        ? { ...amazonLink, vote: amazonLink.href, cart: title ? { href: amazonLink.href, productUrl: amazonLink.href, storeName: amazonLink.name, title, detail: "Search results", priceCents: 0, currency: MARKETS[market].currency, image: `/products/${product}.webp` } : null }
        : null,
  ].filter(Boolean) as PinnedLink[];
  // The plain best price's "i" hint names the eBay row, only when the pinned list has one (lib/best-tag.ts).
  const ebayHint = bestPriceHint(pins.filter((x) => retailer(x.retailer)?.ebay).map(() => ({ brand: "ebay" })));
  const ebayBest = ebayBeatsBest(listings[0], rows);
  if (ebayBest) {
    const pin = pins.find((x) => x.retailer === listings[0].retailer);
    if (pin) pin.cheapest = true;
    for (const r of rows) if (r.id === ebayBest.id) r.tag = undefined;
  }
  const ebayUsed = ebayLink(market, { query, condition: "used" }, page, "product-ebay-tab-used", `More used ${query} on eBay`);
  // Warnings on rows above this market's RRP or the typical used price (OfferRows).
  const launch = p ? launchPrice(p.item, market) : null;
  const rrp = launch && launch.currency === MARKETS[market].currency ? Math.round(launch.amount * 100) : null;
  const usedTypical = usedValue(historyFor(product, market))?.value ?? null;

  // Which rows the HTML carries: the first few body-only rows and kits of
  // every filter, plus Amazon's (never in the public file).
  const shown = new Set<string>();
  for (const t of OFFER_TABS) {
    const inTab = rows.filter((r) => rowInTab(r, t.key));
    for (const r of inTab.filter((r) => !r.kit).slice(0, FIRST_BODY)) shown.add(r.id);
    for (const r of inTab.filter((r) => r.kit).slice(0, FIRST_KITS)) shown.add(r.id);
  }
  for (const r of rows) if (r.amazon) shown.add(r.id);
  const tabs = OFFER_TABS.map((t) => {
    const inTab = rows.filter((r) => rowInTab(r, t.key));
    return { key: t.key, label: t.label, count: inTab.length, more: inTab.filter((r) => !shown.has(r.id)).length, body: inTab.filter((r) => !r.kit).length, kits: inTab.filter((r) => r.kit).length };
  }).filter((t) => t.key === "all" || t.count > 0);
  // Open on what a buyer came for: new body prices, else used, else kits.
  const has = (k: OfferTab) => rows.some((r) => rowInTab(r, k) && !r.kit && r.inStock);
  const initial: OfferTab = has("new") ? "new" : has("used") ? "used" : has("refurb") ? "refurb" : rows.some((r) => r.kit) ? "kit" : "all";
  // A group's heading hides in the filters where the group is empty.
  const noBody = tabHideClass(tabs.filter((t) => t.body === 0).map((t) => t.key));
  const noKits = tabHideClass(tabs.filter((t) => t.kits === 0).map((t) => t.key));

  const item = (r: OfferRow) => (
    <OfferRowItem
      key={r.id}
      row={r}
      product={product}
      title={title}
      placement="offers"
      rrp={rrp}
      usedTypical={usedTypical}
      ebayHint={ebayHint}
      className={tabHideClass(OFFER_TABS.filter((t) => !rowInTab(r, t.key)).map((t) => t.key))}
      priceNode={r.amazon && r.seenAt ? <TimedPrice text={price(r.price, r.currency)} seenAt={r.seenAt} maxAgeH={AMAZON_MAX_AGE_H} /> : undefined}
    />
  );
  const body = rows.filter((r) => !r.kit && shown.has(r.id));
  const kits = rows.filter((r) => r.kit && shown.has(r.id));
  const kitWord = pack === "body" ? "Kits: the body with a lens" : "Kits and bundles";
  return (
    <div className="flex flex-col gap-4">
      <div className="min-w-0">
        <PinnedMarkets links={pins} product={product} placement="pinned" className="mb-3" />
        {rows.length ? (
          <OfferTabs
            tabs={tabs}
            initial={initial}
            slug={product}
            market={market}
            shown={[...shown]}
            rrp={rrp}
            usedTypical={usedTypical}
            kitWord={kitWord}
            footer={
              ebayUsed && (
                <p className={`text-sm ${tabHideClass(OFFER_TABS.filter((t) => t.key !== "used").map((t) => t.key))}`}>
                  <EbayText link={ebayUsed} product={product} placement="product-ebay-tab-used">{ebayUsed.label}</EbayText>
                  <span className="block text-xs text-subtle">Single sellers, auctions included: check the listing&apos;s condition and returns.</span>
                </p>
              )
            }
            body={body.length > 0 && <ul className={`card divide-y divide-line overflow-hidden ${noBody}`}>{body.map(item)}</ul>}
            kits={
              kits.length > 0 && (
                <div className={noKits}>
                  <h3 className="mb-1.5 text-sm font-bold text-muted">{kitWord}</h3>
                  <ul className="card divide-y divide-line overflow-hidden">{kits.map(item)}</ul>
                </div>
              )
            }
          />
        ) : (
          <div className="card p-5">
            <p className="font-semibold">No live prices in {MARKETS[market].name} yet</p>
            <p className="mt-1 text-sm text-muted">We list a price only when a retailer&apos;s own feed or API sends one, checked every day. None has for this product here yet.</p>
          </div>
        )}
        {rows.length > 0 && (
          <p className="mt-2 text-xs text-subtle">
            Sorted by price, body only first, cheapest in stock first. Kits are listed apart and never counted as the body price. Some links earn us a commission. The Amazon and eBay rows above are ads; the store rows keep their price order.
          </p>
        )}
        {rows.some((r) => r.amazon) && (
          <p className="mt-1 text-xs text-subtle">
            Amazon prices and availability are accurate as of the time shown and are subject to change. The price and availability shown on Amazon at the time of purchase will apply.
          </p>
        )}
        <ReportPrice
          product={`${query} (${product})`}
          region={market}
          stores={rows.filter((r) => !r.amazon).map((r) => ({ name: `${r.name}${r.condition && r.condition !== "New" ? ` (${r.condition})` : ""}`, price: price(r.price, r.currency) }))}
        />
      </div>
      <AlsoCheck links={checks} product={product} placement="check" cart={title ? { title, currency: MARKETS[market].currency } : undefined} />
    </div>
  );
}
