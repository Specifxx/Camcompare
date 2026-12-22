"use client";
// The rows of the used price guide (views/UsedView.tsx). A client component on purpose: a server component's markup is sent
// twice, once as HTML and once in React's own data, which put /used at 2.9 MB when Google reads only the first 2 MB of a page
// (DECISIONS.md, "Long lists are sent once"). Here the second copy is only these short fields; every row and link is still in the HTML.
import Link from "next/link";
import ProductThumb from "@/components/ProductThumb";
import EbayText, { type EbayTextLinkData } from "@/components/ebay/EbayText";
import { price } from "@/lib/format";
import { MARKETS, marketPath, type MarketCode } from "@/lib/markets";
import { quickViewAttrs } from "@/lib/quickview";

export type UsedTableRow = {
  slug: string;
  path: string;
  name: string;
  brand: string;
  typical: number;
  low: number;
  high: number;
  cheapest: { price: number; store: string } | null;
  ebay: EbayTextLinkData | null;
};

export default function UsedTableRows({ market: m, rows }: { market: MarketCode; rows: UsedTableRow[] }) {
  const cur = MARKETS[m].currency;
  return (
    <>
      {rows.map((r) => (
        <tr key={r.slug} className="border-t border-line align-middle">
          <td className="py-2 pr-3">
            <Link href={marketPath(m, r.path)} prefetch={false} {...quickViewAttrs(r.slug, m, r.name)} className="flex items-center gap-3 font-semibold">
              <ProductThumb slug={r.slug} alt={r.name} className="w-14 shrink-0" />
              <span>
                {r.name}
                <span className="block text-xs font-normal text-subtle">{r.brand}</span>
              </span>
            </Link>
          </td>
          <td className="price py-2 pr-3 text-right font-bold">{price(r.typical, cur)}</td>
          <td className="price py-2 pr-3 text-right text-muted">
            {price(r.low, cur)} to {price(r.high, cur)}
          </td>
          <td className="py-2 pr-3 text-right">
            {r.cheapest ? (
              <>
                <span className={`price font-semibold ${r.cheapest.price < r.typical ? "text-buy" : ""}`}>{price(r.cheapest.price, cur)}</span>
                <span className="block text-xs text-subtle">{r.cheapest.store}</span>
              </>
            ) : (
              <span className="text-subtle">None in stock</span>
            )}
          </td>
          <td className="py-2 text-xs">{r.ebay && <EbayText link={r.ebay} product={r.slug} placement="used-ebay">Used on eBay</EbayText>}</td>
        </tr>
      ))}
    </>
  );
}
