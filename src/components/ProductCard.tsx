import Link from "next/link";
import { price, listPrice } from "@/lib/format";
import { cardChips, cardSubline } from "@/lib/highlights";
import { marketPath, type MarketCode } from "@/lib/markets";
import { quickViewAttrs } from "@/lib/quickview";
import type { ProductSummary } from "@/lib/summary-types";
import ProductThumb from "./ProductThumb";
import QuickViewHost from "./QuickView";

export const subline = cardSubline;

// No prefetch: a grid holds up to 240 cards, and each prefetch is the whole
// product page's payload. Outside the US an unpriced product's page is
// rendered on its first request, so a prefetch would also be an ISR write
// for a noindex page nobody opened.
// A plain left click opens the quick view (QuickView.tsx); the href stays the
// product page for crawlers, middle-click and new tabs.
export default function ProductCard({ p, market }: { p: ProductSummary; market: MarketCode }) {
  const now = p.lowestNew ?? p.lowestUsed;
  const chips = cardChips(p);
  return (
    <>
      <Link
        href={marketPath(market, `/${p.kind === "camera" ? "cameras" : "lenses"}/${p.slug}`)}
        prefetch={false}
        // A market's page of a product it doesn't list is noindex and rendered
        // on demand: nofollow keeps crawlers from spending visits on it.
        rel={p.indexed ? undefined : "nofollow"}
        {...quickViewAttrs(p.slug, market, p.name)}
        className="cam-card group text-fg no-underline hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
        data-k={p.kind === "camera" ? p.type : p.categories[0] ?? "standard"}
      >
        <div className="cam-plate">
          <ProductThumb slug={p.slug} alt={p.name} />
          <span aria-hidden className="cam-hint">{now !== null || p.kitFrom ? "Compare prices" : "Quick view"}</span>
        </div>
        <div className="cam-words">
          <p className="cam-brand">{p.brandName}</p>
          <p className="cam-name font-display">{p.shortName}</p>
          <p className="cam-spec">{cardSubline(p)}</p>
          {/* Key specs on one line: "IBIS · 4K 60p · 658 g". */}
          {chips.length > 0 && (
            <ul className="cam-chips exif" aria-label="Key specs">
              {chips.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          )}
        </div>
        <div className="cam-price">
          {now !== null ? (
            <>
              <span className="cam-lead">
                <small>{p.lowestNew !== null ? "New from " : "Used from "}</small>
                <b className="price">{price(now, p.currency)}</b>
              </span>
              {p.lowestNew !== null && p.lowestUsed !== null && (
                <span>
                  Used from <b className="price">{price(p.lowestUsed, p.currency)}</b>
                </span>
              )}
              {p.stores > 0 && <span>at {p.stores} store{p.stores === 1 ? "" : "s"}</span>}
              {p.launch !== null && (
                <span className="cam-rrp">
                  Launch RRP <span className="price">{listPrice(p.launch, p.currency)}</span>
                </span>
              )}
            </>
          ) : p.kitFrom ? (
            <>
              {/* No body-only price here today: the cheapest kit, labelled (lib/price-rules.ts). */}
              <span className="cam-lead">
                <small>Kit from </small>
                <b className="price">{price(p.kitFrom, p.currency)}</b>
              </span>
              <span>no body-only price today</span>
            </>
          ) : p.launch ? (
            <span className="cam-lead cam-off">
              <small>Launch RRP </small>
              <b className="price">{listPrice(p.launch, p.currency)}</b>
            </span>
          ) : (
            <span>{p.status === "discontinued" ? "Discontinued" : "Not priced yet"}</span>
          )}
        </div>
      </Link>
      <QuickViewHost />
    </>
  );
}
