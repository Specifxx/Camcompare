// "Accessories for the <camera>" on a camera page: per category (cages,
// batteries, grips, L-brackets, screen protectors first), the cheapest
// in-stock listing that names this camera, across shops and brands; flashes
// and triggers by the camera maker's system. Nothing when there is none.
import { buyButtonClass, DEAL_LABEL } from "@/lib/buy-button";
import Link from "next/link";
import { accessoriesForCamera } from "@/lib/accessory-rows";
import { brandName, camera, displayShortName } from "@/lib/catalog";
import { EBAY_CAMERAS_PHOTO, EBAY_US_CATEGORY, ebayLink } from "@/lib/ebay-links";
import { price } from "@/lib/format";
import { marketPath, type MarketCode } from "@/lib/markets";
import AccessoryThumb from "./AccessoryThumb";
import OutboundLink from "./OutboundLink";
import EbayText from "./ebay/EbayText";

export default function CameraAccessories({ slug, market: m }: { slug: string; market: MarketCode }) {
  const c = camera(slug);
  const items = accessoriesForCamera(slug, m);
  if (!c || !items.length) return null;
  const short = displayShortName(c, m);
  const name = `${brandName(c.brand)} ${short}`;
  // Camera & Photo Accessories on eBay US; Cameras & Photo elsewhere (lib/ebay-links.ts).
  const ebay = ebayLink(m, { query: `${name} accessories`, category: m === "us" ? EBAY_US_CATEGORY.accessories : EBAY_CAMERAS_PHOTO }, `cam-${m}-${slug}`, "camera-acc-ebay", `More accessories for the ${short} on eBay`);
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 className="h-section">Accessories for the {short}</h2>
        <Link href={marketPath(m, "/accessories")} prefetch={false} className="shrink-0 text-sm">All accessories →</Link>
      </div>
      <ul className="card divide-y divide-line">
        {items.map(({ category, label, one, row, count, forModel }) => (
          <li key={category} className="flex items-center gap-3 px-3 py-3 sm:px-4">
            <AccessoryThumb src={row.image} alt={row.title} group={row.group} store={row.retailerName} />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted">{label}</p>
              <p className="truncate font-semibold leading-tight">{row.title}</p>
              <p className="mt-0.5 text-xs text-subtle">
                {one.charAt(0).toUpperCase() + one.slice(1)} {forModel ? `for the ${short}` : "for this system"} · {row.condition}
                {count > 1 ? ` · ${count} options` : null}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-3">
              <p className="price font-bold">{count > 1 && <span className="text-xs font-normal text-subtle">From </span>}{price(row.price, row.currency)}</p>
              {/* More than one shop's listing: the button opens them all, never the cheapest one's shop (owner, 2026-12-30). */}
              {count > 1 ? (
                <Link href={marketPath(m, `/accessories/${category}?${forModel ? `camera=${slug}` : `cb=${c.brand}`}`)} prefetch={false} rel="nofollow" className="btn-ghost w-24 px-2">
                  Compare
                </Link>
              ) : (
              <div className="w-[5.5rem] text-right">
                <OutboundLink href={row.href} retailer={row.retailer} product={slug} placement="camera-accessories" className={`${buyButtonClass(row.retailer)} w-full whitespace-nowrap px-2`}>
                  {DEAL_LABEL}<span className="sr-only"> at {row.retailerName}</span>
                </OutboundLink>
                {row.paid && <p className="mt-0.5 text-[10px] leading-none text-subtle">Paid link</p>}
              </div>
              )}
            </div>
          </li>
        ))}
      </ul>
      {ebay && (
        <p className="mt-2 text-sm">
          <EbayText link={ebay} product={slug} placement="camera-acc-ebay">{ebay.label}</EbayText>
        </p>
      )}
    </section>
  );
}
