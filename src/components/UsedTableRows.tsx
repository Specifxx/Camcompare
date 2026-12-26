"use client";
// The rows of the used price guide (views/UsedView.tsx). A client component on purpose: a server component's markup is sent
// twice, once as HTML and once in React's own data, which put /used at 2.9 MB when Google reads only the first 2 MB of a page
// (DECISIONS.md, "Long lists are sent once"). Here the second copy is only these short fields; every row and link is still in the HTML.
import Link from "next/link";
import EbayText from "@/components/ebay/EbayText";
import { fillEbay, type EbayTemplate } from "@/lib/ebay-template";
import { price } from "@/lib/format";
import { MARKETS, marketPath, type MarketCode } from "@/lib/markets";
import { quickViewAttrs } from "@/lib/quickview";
import { thumbSrc } from "@/lib/thumb";

export type UsedTableRow = {
  slug: string;
  path: string;
  name: string;
  brand: string;
  typical: number;
  low: number;
  high: number;
  cheapest: { price: number; store: string } | null;
};

export default function UsedTableRows({ market: m, rows, ebay }: { market: MarketCode; rows: UsedTableRow[]; /** The tagged search once, its words filled per row (none in Singapore). */ ebay: EbayTemplate | null }) {
  const cur = MARKETS[m].currency;
  return (
    <>
      {rows.map((r) => (
        <tr key={r.slug}>
          <td className="ut-name">
            <Link href={marketPath(m, r.path)} prefetch={false} {...quickViewAttrs(r.slug, m, r.name)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumbSrc(r.slug)} alt={r.name} width={64} height={48} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
              <span>
                {r.name}
                <small>{r.brand}</small>
              </span>
            </Link>
          </td>
          <td className="ut-typical price">{price(r.typical, cur)}</td>
          <td className="ut-range price">
            {price(r.low, cur)} to {price(r.high, cur)}
          </td>
          <td className="ut-low">
            {r.cheapest ? (
              <>
                <b className={r.cheapest.price < r.typical ? "price text-buy" : "price"}>{price(r.cheapest.price, cur)}</b>
                <small>{r.cheapest.store}</small>
              </>
            ) : (
              <small>None in stock</small>
            )}
          </td>
          <td className="ut-ebay">{ebay && <EbayText link={{ href: fillEbay(ebay.href, r.name), paid: ebay.paid, retailer: ebay.retailer }} product={r.slug} placement="used-ebay">Used on eBay</EbayText>}</td>
        </tr>
      ))}
    </>
  );
}
