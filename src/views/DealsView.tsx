import { PremiumLine } from "@/components/plans/PremiumLine";
import DealVotes from "@/components/community/DealVotes";
import type { Metadata } from "next";
import { Fragment } from "react";
import Link from "next/link";
import AdOrPromo from "@/components/ebay/AdOrPromo";
import AnswerLine from "@/components/AnswerLine";
import { AD_SLOTS } from "@/lib/ads";
import ProductThumb from "@/components/ProductThumb";
import QuickViewHost from "@/components/QuickView";
import { quickViewAttrs } from "@/lib/quickview";
import { displayName, historyAll, historyFor, launchPrice, offersGeneratedAt, offersFor, product, publishedCameras, publishedLenses } from "@/lib/catalog";
import { dealsLine, mostWanted } from "@/lib/answer-lines";
import { price } from "@/lib/format";
import { priceDrops, storeGaps, topBargains, usedSaving, type Bargain } from "@/lib/insights";
import { MARKETS, marketPath, type MarketCode } from "@/lib/markets";
import { lowest } from "@/lib/offers";
import { retailer } from "@/lib/retailers";
import EbayText from "@/components/ebay/EbayText";
import { ebayLink } from "@/lib/ebay-links";
import { retailerQuery } from "@/lib/offer-rows";
import { pageMeta } from "@/lib/seo";
import PriceTraps from "@/components/PriceTraps";
import { usedValue } from "@/lib/value";
import { blackFriday, cyberMonday, holidayFaq, longDate, seasonYear } from "@/lib/black-friday";
import { FamilyCluster } from "@/components/FamilyCluster";
import { CORE_SALES, saleIntro, salesInSeason, saleYear, SALE_SEASONS, type SaleSlug, saleIndexable } from "@/lib/sale-seasons";
import { RegionLine } from "@/components/RegionLine";

/**
 * Today's top bargains in a market: new under its launch RRP, used under the
 * typical used price (lib/insights.ts topBargains). Shared with the home page.
 */
export function bargains(m: MarketCode, max = 12) {
  const cur = MARKETS[m].currency;
  const items = [...publishedCameras(), ...publishedLenses()].map((p) => {
    const l = launchPrice(p, m);
    return { slug: p.slug, offers: offersFor(p.slug, m), rrpMinor: l && l.currency === cur ? Math.round(l.amount * 100) : null, usedTypicalMinor: usedValue(historyFor(p.slug, m))?.value ?? null };
  });
  return { newBargains: topBargains(items, "new", 5, max), usedBargains: topBargains(items, "used", 5, max) };
}

/** A market's deals. `empty` until it has a week of history, a used saving or one store clearly under the rest. */
export function deals(m: MarketCode) {
  const history = historyAll(m);
  const newDrops = priceDrops(history, "new").slice(0, 24);
  const usedDrops = priceDrops(history, "used").slice(0, 12);
  const savings = [...publishedCameras(), ...publishedLenses()]
    .map((p) => {
      const o = offersFor(p.slug, m);
      const n = lowest(o, "new");
      const u = lowest(o, "used");
      return { slug: p.slug, n, u, pct: usedSaving(n?.price ?? null, u?.price ?? null) };
    })
    .filter((x) => x.pct !== null && x.pct >= 15)
    .sort((a, b) => b.pct! - a.pct!)
    .slice(0, 12);
  const { newBargains, usedBargains } = bargains(m);
  const gaps = storeGaps([...publishedCameras(), ...publishedLenses()].map((p) => ({ slug: p.slug, offers: offersFor(p.slug, m) })));
  return { newDrops, usedDrops, savings, gaps, newBargains, usedBargains, empty: !newDrops.length && !usedDrops.length && !savings.length && !gaps.length && !newBargains.length && !usedBargains.length };
}

// An empty deals page is one line of "nothing yet": noindex, out of the
// sitemap and hreflang, and without the ad slot (an ad on a page with no
// content is an AdSense violation) until the market has some.
export const dealsIndexable = (m: MarketCode) => !deals(m).empty;

export function dealsMetadata(m: MarketCode): Metadata {
  return pageMeta({
    title: "Camera and lens deals and price drops",
    description: `The cameras and lenses furthest under their launch RRP in ${MARKETS[m].name} today, the cheapest used against the typical used price, and this week's price drops. From our own price history.`,
    path: "/deals",
    market: m,
    index: dealsIndexable(m),
    indexable: dealsIndexable,
  });
}

/** One bargain as a card: photo, name, price, % under, store. */
export function BargainCard({ b, m }: { b: Bargain; m: MarketCode }) {
  const p = product(b.slug)!;
  const cur = MARKETS[m].currency;
  const name = displayName(p.item, m);
  return (
    <Link href={marketPath(m, `/${p.kind === "camera" ? "cameras" : "lenses"}/${b.slug}`)} prefetch={false} {...quickViewAttrs(b.slug, m, name)} className="card group flex h-full flex-col gap-2 p-3 text-fg no-underline hover:no-underline">
      <span className="relative block">
        <ProductThumb slug={b.slug} alt={name} className="rounded-md" />
        <span className="absolute left-1.5 top-1.5 rounded bg-buy px-2 py-0.5 text-xs font-bold text-buy-fg">−{b.pct}%</span>
      </span>
      <span className="text-[15px] font-semibold leading-snug group-hover:text-accent">{name}</span>
      <span className="mt-auto text-sm">
        <span className="price font-bold text-buy">{price(b.price, cur)}</span> <span className="text-xs text-subtle">{b.condition === "new" ? "new" : "used"}</span>
        <span className="block text-xs text-win">
          {b.pct}% under {b.condition === "new" ? "launch RRP" : "typical used"} {price(b.ref, cur)}
        </span>
        <span className="block truncate text-xs text-subtle">at {retailer(b.retailer)?.name ?? b.retailer}</span>
      </span>
    </Link>
  );
}

// Every deal row and card has votes, in every market (DealVotes keys are
// "<market>:<slug>:<list>", shared with the home page's lists of the same kind).
function Row({ slug, m, vote, right, ebay }: { slug: string; m: MarketCode; vote: string; right: React.ReactNode; ebay?: string }) {
  const p = product(slug)!;
  const link = ebay ? usedOnEbay(slug, m, ebay) : null;
  return (
    <li className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
      <DealVotes dealKey={`${m}:${slug}:${vote}`} layout="column" className="shrink-0" />
      <Link href={marketPath(m, `/${p.kind === "camera" ? "cameras" : "lenses"}/${slug}`)} prefetch={false} {...quickViewAttrs(slug, m, displayName(p.item, m))} className="card flex min-w-0 flex-1 items-center gap-3 p-3 text-fg no-underline hover:no-underline">
        <ProductThumb slug={slug} alt={displayName(p.item, m)} className="w-20 shrink-0" />
        <span className="min-w-0 flex-1 text-sm font-semibold">{displayName(p.item, m)}</span>
        <span className="max-w-[46%] shrink-0 text-right text-sm">{right}</span>
      </Link>
      </div>
      {link && (
        <p className="self-end text-xs">
          <EbayText link={link} product={slug} placement={ebay!}>{link.label}</EbayText>
        </p>
      )}
    </li>
  );
}

/** "Used on eBay" for a deal: a tagged used search, placement "deals-ebay-used" (none in Singapore). */
export function usedOnEbay(slug: string, m: MarketCode, placement = "deals-ebay-used") {
  const p = product(slug);
  return p ? ebayLink(m, { query: retailerQuery(p, m), condition: "used" }, `deals-${m}`, placement, "Used on eBay") : null;
}

/** The Black Friday page (DECISIONS.md, "Black Friday page", 2026-11-02): the same deals under a Black Friday heading. */
export function blackFridayMetadata(m: MarketCode): Metadata {
  const y = seasonYear(new Date().toISOString().slice(0, 10));
  return pageMeta({
    title: `Black Friday camera and lens deals ${y}`,
    description: `Black Friday and Cyber Monday ${y} camera and lens deals in ${MARKETS[m].name}: today's prices furthest under launch RRP, used under the typical used price, and this week's price drops, checked every day.`,
    path: "/black-friday",
    market: m,
    index: dealsIndexable(m),
    indexable: dealsIndexable,
  });
}

/** The Cyber Monday page (DECISIONS.md, "Black Friday strip and Cyber Monday page", 2026-11-07): the same deals under its own heading and URL. */
export function cyberMondayMetadata(m: MarketCode): Metadata {
  const y = seasonYear(new Date().toISOString().slice(0, 10));
  return pageMeta({
    title: `Cyber Monday camera and lens deals ${y}`,
    description: `Cyber Monday ${y} camera and lens deals in ${MARKETS[m].name}: today's online prices furthest under launch RRP, used under the typical used price, and this week's price drops, checked every day.`,
    path: "/cyber-monday",
    market: m,
    index: dealsIndexable(m),
    indexable: dealsIndexable,
  });
}

/** The seasonal sale pages (DECISIONS.md, "Seasonal sale pages", 2026-11-02): the same deals under that event's heading, one URL each kept every year. */
export function saleMetadata(slug: SaleSlug, m: MarketCode): Metadata {
  const y = saleYear(slug, new Date().toISOString().slice(0, 10));
  const name = SALE_SEASONS[slug].name;
  return pageMeta({
    title: `${name} camera and lens deals ${y}`,
    description: `${name} ${y} camera and lens deals in ${MARKETS[m].name}: today's prices furthest under launch RRP, used under the typical used price, and this week's price drops, checked every day.`,
    path: `/${slug}`,
    market: m,
    index: dealsIndexable(m) && saleIndexable(slug, new Date().toISOString().slice(0, 10)),
    indexable: dealsIndexable,
  });
}

export default function DealsView({ market: m, blackFriday: bfPage = false, cyberMonday: cmPage = false, sale }: { market: MarketCode; blackFriday?: boolean; cyberMonday?: boolean; sale?: SaleSlug }) {
  const cur = MARKETS[m].currency;
  const { newDrops, usedDrops, savings, gaps, newBargains, usedBargains, empty } = deals(m);
  const updated = offersGeneratedAt(m);
  const line = <AnswerLine text={dealsLine(mostWanted([...publishedCameras(), ...publishedLenses()], m), m, updated)} />;
  // The seasonal sale pages in season: this page is their way in (crawl audit, 2026-12-22: only the sitemap led to them).
  const inSeason = salesInSeason(CORE_SALES, new Date().toISOString().slice(0, 10)).filter((s) => s.slug !== sale);
  return (
    <div className="flex flex-col gap-10">
      <div>
        {sale ? (
          <SaleHead m={m} slug={sale} line={line} />
        ) : bfPage ? (
          <BlackFridayHead m={m} line={line} />
        ) : cmPage ? (
          <CyberMondayHead m={m} line={line} />
        ) : (
          <>
            <h1 className="text-2xl font-extrabold tracking-tight">Camera deals in {MARKETS[m].name}</h1>
            {line}
          </>
        )}
        <p className="mt-1 max-w-2xl text-sm text-muted">
          From our own record of the lowest in-stock price at each retailer: today against the launch RRP, the typical used price and a week ago. No sponsored placements.
          {updated ? ` Prices checked ${new Date(updated).toUTCString().slice(5, 16)}.` : ""}
        </p>
            <RegionLine />
        <p className="mt-1 text-sm"><Link href={marketPath(m, "/board")} prefetch={false}>Deals board (plain HTML)</Link>{inSeason.map((s) => <Fragment key={s.slug}> · <Link href={marketPath(m, `/${s.slug}`)} prefetch={false}>{s.linkLabel}</Link></Fragment>)}</p>
      </div>
      {empty && (
        <p className="card p-6 text-sm text-muted">
          Nothing to show yet: bargains appear once {MARKETS[m].short} retailers send prices, and price drops after a week of price history. Until then, <Link href={marketPath(m, "/cameras")}>browse cameras</Link> or{" "}
          <Link href={marketPath(m, "/lenses")}>lenses</Link>.
        </p>
      )}
      {(newBargains.length > 0 || usedBargains.length > 0) && (
        <section aria-labelledby="bargains-title">
          <h2 id="bargains-title" className="h-section mb-1">Top bargains</h2>
          <p className="mb-3 text-sm text-muted">Today&apos;s lowest in-stock price against the maker&apos;s launch RRP in {MARKETS[m].name} (new), or against the typical used asking price we&apos;ve recorded (used). Body only; kits and Amazon left out.</p>
          {newBargains.length > 0 && (
            <>
              <h3 className="mb-2 text-sm font-bold text-muted">New, furthest under RRP</h3>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {newBargains.map((b) => (
                  <li key={b.slug} className="flex flex-col gap-1">
                    <BargainCard b={b} m={m} />
                    <DealVotes dealKey={`${m}:${b.slug}:bargain-new`} className="self-start pl-1" />
                  </li>
                ))}
              </ul>
            </>
          )}
          {usedBargains.length > 0 && (
            <>
              <h3 className="mb-2 mt-5 text-sm font-bold text-muted">Used, furthest under the typical used price</h3>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {usedBargains.map((b) => {
                  const e = usedOnEbay(b.slug, m);
                  return (
                    <li key={b.slug} className="flex flex-col gap-1">
                      <BargainCard b={b} m={m} />
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pl-1">
                        <DealVotes dealKey={`${m}:${b.slug}:bargain-used`} />
                        {e && <EbayText link={e} product={b.slug} placement="deals-ebay-used" className="text-xs">{e.label}</EbayText>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      )}
      {newDrops.length > 0 && (
        <section>
          <h2 className="h-section mb-3">New: biggest drops this week</h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {newDrops.map((d) => (
              <Row key={d.slug} slug={d.slug} m={m} vote="drop" right={<><span className="price font-bold text-buy">{price(d.to, cur)}</span><br /><span className="text-xs text-win">−{d.pct}% from {price(d.from, cur)}</span></>} />
            ))}
          </ul>
        </section>
      )}
      {usedDrops.length > 0 && (
        <section>
          <h2 className="h-section mb-3">Used: biggest drops this week</h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {usedDrops.map((d) => (
              <Row key={d.slug} slug={d.slug} m={m} vote="used-drop" ebay="deals-ebay-used" right={<><span className="price font-bold">{price(d.to, cur)}</span><br /><span className="text-xs text-win">−{d.pct}% from {price(d.from, cur)}</span></>} />
            ))}
          </ul>
        </section>
      )}
      {savings.length > 0 && (
        <section>
          <h2 className="h-section mb-3">Where buying used saves the most</h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {savings.map((x) => (
              <Row key={x.slug} slug={x.slug} m={m} vote="used-vs-new" ebay="deals-ebay-used" right={<><span className="price font-bold">{price(x.u!.price, cur)}</span> <span className="text-xs text-subtle">used</span><br /><span className="text-xs text-win">{x.pct}% under {price(x.n!.price, cur)} new</span></>} />
            ))}
          </ul>
        </section>
      )}
      {gaps.length > 0 && (
        <section>
          <h2 className="h-section mb-3">Widest gaps between stores</h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {gaps.map((g) => (
              <Row key={g.slug} slug={g.slug} m={m} vote="store-gap" right={<><span className="price font-bold text-buy">{price(g.best.price, cur)}</span><br /><span className="text-xs text-win">{g.pct}% under the next store ({price(g.next.price, cur)})</span></>} />
            ))}
          </ul>
        </section>
      )}
      <PremiumLine at="deals" />
      <PriceTraps market={m} />
      <FamilyCluster market={m} />
      {!empty && <AdOrPromo slot={AD_SLOTS.listing} />}
      {(bfPage || cmPage) && <HolidayFaq m={m} event={bfPage ? "black-friday" : "cyber-monday"} />}
      {!empty && <QuickViewHost />}
    </div>
  );
}

function HolidayFaq({ m, event }: { m: MarketCode; event: "black-friday" | "cyber-monday" }) {
  const y = seasonYear(new Date().toISOString().slice(0, 10));
  const where = /^United /.test(MARKETS[m].name) ? `the ${MARKETS[m].name}` : MARKETS[m].name;
  return (
    <section aria-labelledby="holiday-faq" className="max-w-3xl">
      <h2 id="holiday-faq" className="h-section mb-2">{event === "black-friday" ? "Black Friday" : "Cyber Monday"} {y}: questions</h2>
      {holidayFaq(event, y, where).map((f) => (
        <div key={f.q} className="mt-3 text-sm">
          <h3 className="font-semibold">{f.q}</h3>
          <p className="text-muted">{f.a}</p>
        </div>
      ))}
    </section>
  );
}

function CyberMondayHead({ m, line }: { m: MarketCode; line: React.ReactNode }) {
  const today = new Date().toISOString().slice(0, 10);
  const y = seasonYear(today);
  const cm = cyberMonday(y);
  return (
    <>
      <h1 className="text-2xl font-extrabold tracking-tight">Cyber Monday camera deals in {MARKETS[m].name}, {y}</h1>
      {line}
      <p className="mt-1 max-w-2xl text-sm text-muted">
        Cyber Monday is {longDate(cm)} {y}, the Monday after Black Friday ({longDate(blackFriday(y))}).{today < cm ? " Many retailers start their sales earlier." : ""} This page
        updates with every price check through the sales. We only see what a retailer asks when we read its prices, so check the price on its page before you buy.{" "}
        <Link href={marketPath(m, "/deals")} prefetch={false}>All deals</Link> · <Link href={marketPath(m, "/black-friday")} prefetch={false}>Black Friday deals</Link> · <Link href="/guides/camera-black-friday-deals-2026" prefetch={false}>What&apos;s really cheaper this Black Friday</Link>
      </p>
      <RegionLine />
    </>
  );
}

function BlackFridayHead({ m, line }: { m: MarketCode; line: React.ReactNode }) {
  const today = new Date().toISOString().slice(0, 10);
  const y = seasonYear(today);
  const bf = blackFriday(y);
  return (
    <>
      <h1 className="text-2xl font-extrabold tracking-tight">Black Friday camera deals in {MARKETS[m].name}, {y}</h1>
      {line}
      <p className="mt-1 max-w-2xl text-sm text-muted">
        Black Friday is {longDate(bf)} and Cyber Monday is {longDate(cyberMonday(y))} {y}.{today < bf ? " Many retailers start their sales earlier." : ""} This page
        updates with every price check through the sales. We only see what a retailer asks when we read its prices, so check the price on its page before you buy.{" "}
        <Link href={marketPath(m, "/deals")} prefetch={false}>All deals</Link> · <Link href={marketPath(m, "/cyber-monday")} prefetch={false}>Cyber Monday deals</Link> · <Link href="/guides/camera-black-friday-deals-2026" prefetch={false}>What&apos;s really cheaper this Black Friday</Link>
      </p>
      <RegionLine />
    </>
  );
}

function SaleHead({ m, slug, line }: { m: MarketCode; slug: SaleSlug; line: React.ReactNode }) {
  const y = saleYear(slug, new Date().toISOString().slice(0, 10));
  return (
    <>
      <h1 className="text-2xl font-extrabold tracking-tight">{SALE_SEASONS[slug].name} camera deals in {MARKETS[m].name}, {y}</h1>
      {line}
      <p className="mt-1 max-w-2xl text-sm text-muted">
        {saleIntro(slug, y, /^United /.test(MARKETS[m].name) ? `the ${MARKETS[m].name}` : MARKETS[m].name)} This page updates with every price check through the sales. We only see what a retailer asks when we read its
        prices, so check the price on its page before you buy.{" "}
        <Link href={marketPath(m, "/deals")} prefetch={false}>All deals</Link> · <Link href={marketPath(m, "/black-friday")} prefetch={false}>Black Friday deals</Link>
      </p>
      <RegionLine />
    </>
  );
}
