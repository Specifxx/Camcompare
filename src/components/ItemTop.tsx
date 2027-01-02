import { buyButtonClass, checkButtonLabel } from "@/lib/buy-button";
import { PremiumLine } from "@/components/plans/PremiumLine";
import { historyFor, product as getProduct } from "@/lib/catalog";
import { productEbayCategory, productEbayLinks } from "@/lib/ebay-links";
import { MARKETS, type MarketCode } from "@/lib/markets";
import { mergeArchivedHistory, readArchivedHistory, type Offer } from "@/lib/offers";
import { ebayRows, ebaySearch, packKind } from "@/lib/offer-rows";
import { ebayFor } from "@/lib/retailers";
import { EbayListingTiles } from "./OfferRows";
import OutboundLink from "./OutboundLink";
import PriceHistory from "./PriceHistory";
import EbayText from "./ebay/EbayText";
import { RegionLine } from "@/components/RegionLine";

/**
 * The top of a camera or lens page, in the quick view's order (owner, 2026-12-30: "I want that structure for our item pages as
 * well"): the photo, the name and the price alert on the left; eBay, the price history and then the price rows on the right. No
 * best-price box. A phone reads one column: name with its photo, eBay, price history, alert, rows, then the gallery.
 */
export default function ItemTop({ gallery, head, actions, ebay, slug, market, rows }: { gallery: React.ReactNode; head: React.ReactNode; actions: React.ReactNode; ebay: React.ReactNode; slug: string; market: MarketCode; rows: React.ReactNode }) {
  // Two priced days make a chart (PriceHistory.tsx); with fewer the block is not drawn at all.
  const charted = mergeArchivedHistory(historyFor(slug, market), readArchivedHistory(market, slug)).filter((d) => d.new !== undefined || d.used !== undefined).length > 1;
  return (
    <div data-item-page className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start lg:gap-8">
      <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
        <div data-item="photo" className="order-6 lg:order-none">{gallery}</div>
        <div data-item="head" className="order-1 min-w-0 lg:order-none">{head}</div>
        <div data-item="alert" className="order-4 flex min-w-0 flex-col gap-4 lg:order-none">{actions}</div>
      </div>
      <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-8">
        {ebay}
        {charted && (
          <section id="history" data-item="history" className="order-3 min-w-0 scroll-mt-28 lg:order-none">
            <h2 className="h-section mb-3">Price history</h2>
            <div className="card p-3">
              <PriceHistory slug={slug} market={market} currency={MARKETS[market].currency} />
            </div>
          </section>
        )}
        <section id="prices" data-item="rows" className="order-5 min-w-0 scroll-mt-28 lg:order-none"><RegionLine place="prices" className="mb-3" />{rows}<PremiumLine at="item" /></section>
      </div>
    </div>
  );
}

/**
 * eBay, first on the right: today's stored listings (single sellers, used and new, so never among the stores' rows) and three
 * tagged searches: used, new, and recently sold (what it actually went for). With no listing, the searches alone, no price
 * claimed. Nothing in Singapore, where eBay Partner Network has no programme.
 */
export function ItemEbay({ product, query, name, offers, market, page }: { product: string; query: string; name: string; offers: Offer[]; market: MarketCode; page: string }) {
  const r = ebayFor(market);
  const p = getProduct(product);
  const links = productEbayLinks(query, name, market, page, "product", productEbayCategory(p?.kind === "camera" ? p.item.type : null));
  if (!r || !links) return null;
  const listings = ebayRows(offers, market, { page, placement: "ebay", pack: p ? packKind(p) : "lens" });
  const all = ebaySearch(query, market, page, "product-ebay-all", listings);
  return (
    <section data-item="ebay" aria-label={`Ad: ${r.name}`} className="order-2 flex min-w-0 flex-col gap-2 lg:order-none">
      <div className="flex min-h-10 flex-wrap items-center gap-x-2">
        <h2 className="h-section">{listings.length > 0 ? `Live listings on ${r.name}` : r.name}</h2>
        <span className="text-xs text-muted">Ad</span>
        {all && (
          <OutboundLink href={all.href} retailer={r.key} product={product} placement="product-ebay-all" className={`${buyButtonClass("ebay")} ml-auto whitespace-nowrap`}>
            {checkButtonLabel("ebay")}
          </OutboundLink>
        )}
      </div>
      {listings.length > 0 && <EbayListingTiles listings={listings} product={product} placement="ebay-listing" />}
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <EbayText link={links.used} product={product} placement="product-ebay-used">{links.used.label}</EbayText>
        <EbayText link={links.new} product={product} placement="product-ebay-new">{links.new.label}</EbayText>
        <EbayText link={links.sold} product={product} placement="product-ebay-sold">{links.sold.label}</EbayText>
      </p>
    </section>
  );
}
