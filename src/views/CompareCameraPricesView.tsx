// "Compare Camera Prices" landing pages: the head page (one per market,
// US at the site root) and the two brand pages with real depth in the US
// (Canon and Sony). Every number on the page is computed at build time
// from this site's own catalog and offers; nothing is hardcoded, and no
// search volume, popularity claim or testimonial is invented. There is no
// most-viewed/most-searched source on this site, so the lists are
// cheapest-new, cheapest-used and highest-priced, all from live offers.
import type { Metadata } from "next";
import Link from "next/link";
import AnswerLine from "@/components/AnswerLine";
import ProductCard from "@/components/ProductCard";
import { mostWanted, wantedLine } from "@/lib/answer-lines";
import { brandName, offersFor, offersGeneratedAt, publishedCameras } from "@/lib/catalog";
import { price } from "@/lib/format";
import { TYPE_HUBS, hubPath } from "@/lib/hubs";
import { breadcrumb, itemListLd, ldJson } from "@/lib/jsonld";
import { MARKETS, MARKET_CODES, marketPath, type MarketCode } from "@/lib/markets";
import { pageMeta } from "@/lib/seo";
import { summarizeCamera, type CameraSummary } from "@/lib/summary";
import { priceOf } from "@/lib/summary-types";
import { liveBrands } from "@/views/BrandView";
import { RegionLine } from "@/components/RegionLine";

const PLACE: Record<MarketCode, string> = {
  us: "the US",
  uk: "the UK",
  eu: "Europe",
  au: "Australia",
  sg: "Singapore",
};

/** Brand pages exist only where the brand has real depth in the US. */
export const COMPARE_BRANDS = [
  { slug: "canon", name: "Canon" },
  { slug: "sony", name: "Sony" },
] as const;
export type CompareBrandSlug = (typeof COMPARE_BRANDS)[number]["slug"];
export const isCompareBrand = (s: string): s is CompareBrandSlug => COMPARE_BRANDS.some((b) => b.slug === s);

export type CompareCameraData = {
  market: MarketCode;
  brandSlug?: CompareBrandSlug;
  brand?: string;
  priced: CameraSummary[];
  pricedCount: number;
  retailerCount: number;
  cheapestNew: CameraSummary[];
  cheapestUsed: CameraSummary[];
  priciestNew: CameraSummary[];
  byBrand: { slug: string; name: string; count: number }[];
  byType: { key: string; label: string; count: number; path: string }[];
  generatedAt: string | null;
};

/** Cameras with a price in the market (new or used), cheapest first. */
export function compareCameraPricesData(m: MarketCode, brandSlug?: CompareBrandSlug): CompareCameraData {
  const priced = publishedCameras()
    .filter((c) => !brandSlug || c.brand === brandSlug)
    .map((c) => summarizeCamera(c, m))
    .filter((s) => s.lowestNew !== null || s.lowestUsed !== null)
    .sort((a, b) => (priceOf(a) ?? Infinity) - (priceOf(b) ?? Infinity) || b.announced.localeCompare(a.announced));
  const retailers = new Set<string>();
  for (const s of priced) for (const o of offersFor(s.slug, m)) retailers.add(o.retailer);
  const byPrice = (xs: CameraSummary[], key: "lowestNew" | "lowestUsed", dir: 1 | -1) =>
    xs
      .filter((s) => s[key] !== null)
      .sort((a, b) => dir * ((a[key] as number) - (b[key] as number)));
  return {
    market: m,
    brandSlug,
    brand: brandSlug ? brandName(brandSlug) : undefined,
    priced,
    pricedCount: priced.length,
    retailerCount: retailers.size,
    cheapestNew: byPrice(priced, "lowestNew", 1).slice(0, 12),
    cheapestUsed: byPrice(priced, "lowestUsed", 1).slice(0, 12),
    priciestNew: byPrice(priced, "lowestNew", -1).slice(0, 6),
    byBrand: liveBrands()
      .map((b) => ({ slug: b.slug, name: b.name, count: priced.filter((s) => s.brand === b.slug).length }))
      .filter((b) => b.count > 0)
      .sort((a, b) => b.count - a.count),
    byType: TYPE_HUBS.map((h) => ({ key: h.key, label: h.label, count: priced.filter((s) => s.type === h.key).length, path: hubPath(h) })).filter((t) => t.count > 0),
    generatedAt: offersGeneratedAt(m),
  };
}

/** A head page earns its place in Google with at least this many priced cameras. */
export const COMPARE_INDEX_MIN = 10;
export const compareIndexable = (m: MarketCode, brandSlug?: CompareBrandSlug) => compareCameraPricesData(m, brandSlug).pricedCount >= COMPARE_INDEX_MIN;

export function compareCameraPricesMetadata(m: MarketCode, brandSlug?: CompareBrandSlug): Metadata {
  const d = compareCameraPricesData(m, brandSlug);
  const path = brandSlug ? `/compare-${brandSlug}-camera-prices` : "/compare-camera-prices";
  const title = brandSlug ? `Compare ${d.brand} Camera Prices` : "Compare Camera Prices";
  const retailers = d.retailerCount === 1 ? "1 retailer" : `${d.retailerCount} retailers`;
  const description = brandSlug
    ? `Compare ${d.brand} camera prices in the US: ${d.pricedCount} ${d.brand} cameras priced today across ${retailers}, cheapest new and used first.`
    : `Compare camera prices in ${PLACE[m]}: ${d.pricedCount} cameras priced today across ${retailers}, cheapest new and used first, by brand and type.`;
  return pageMeta({
    title,
    description,
    path,
    // Brand pages are US-only: their canonical is the root page and no
    // other market is in their hreflang set.
    market: brandSlug ? "us" : m,
    index: compareIndexable(m, brandSlug) ? undefined : false,
    indexable: brandSlug ? (mm) => mm === "us" : (mm) => compareIndexable(mm),
  });
}

/** The FAQ printed on the page (FAQPage JSON-LD only ever repeats this text). */
export function compareFaq(m: MarketCode, d: CompareCameraData): [string, string][] {
  const cur = MARKETS[m].currency;
  const retailers = d.retailerCount === 1 ? "1 camera retailer" : `${d.retailerCount} camera retailers`;
  const faq: [string, string][] = [
    [
      `Where is the cheapest place to buy a camera in ${PLACE[m]}?`,
      `It changes from model to model. We check ${retailers} in ${PLACE[m]} every day and sort each camera's prices cheapest first, new, open-box, refurbished and used side by side, so the cheapest in-stock store is at the top of its page.`,
    ],
  ];
  if (d.cheapestNew[0]?.lowestNew !== null && d.cheapestNew[0]?.lowestNew !== undefined) {
    const cheapest = d.cheapestNew[0];
    const used = d.cheapestUsed[0];
    faq.push([
      "How much does a camera cost?",
      `Across the ${d.pricedCount} cameras priced in ${PLACE[m]} today, new prices start at ${price(cheapest.lowestNew as number, cur)} for the ${cheapest.name}${
        used?.lowestUsed !== null && used?.lowestUsed !== undefined ? `, and used prices start at ${price(used.lowestUsed as number, cur)} for the ${used.name}` : ""
      }.`,
    ]);
  }
  faq.push(
    [
      "Do stores pay to be ranked higher?",
      "No. Store rows are always sorted by price. Some links earn us a commission, and they are labelled; eBay and Amazon rows are labelled as ads; Amazon is never counted as the best price, and eBay only when a new, in-stock listing is truly the cheapest.",
    ],
    [
      "Do you convert prices between currencies?",
      "No. Every market shows only stores that charge in its own currency.",
    ],
  );
  return faq;
}

function productGrid(cams: CameraSummary[], m: MarketCode) {
  return (
    <div className="cam-wall">
      {cams.map((c) => (
        <ProductCard key={c.slug} p={c} market={m} />
      ))}
    </div>
  );
}

export default function CompareCameraPricesView({ market: m, brandSlug }: { market: MarketCode; brandSlug?: CompareBrandSlug }) {
  const d = compareCameraPricesData(m, brandSlug);
  const path = brandSlug ? `/compare-${brandSlug}-camera-prices` : "/compare-camera-prices";
  const heading = brandSlug ? `Compare ${d.brand} Camera Prices` : "Compare Camera Prices";
  const faq = compareFaq(m, d);
  const retailers = d.retailerCount === 1 ? "1 retailer" : `${d.retailerCount} retailers`;
  const updated = d.generatedAt ? new Date(d.generatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : null;
  return (
    <div className="flex flex-col gap-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(breadcrumb([{ name: "Home", path: marketPath(m, "/") }, { name: heading, path: marketPath(m, path) }]))} />
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) })} />
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(itemListLd(d.cheapestNew.map((c) => ({ name: c.name, path: marketPath(m, `/cameras/${c.slug}`) }))))} />
      <div>
        <nav className="mb-2 text-xs text-subtle" aria-label="Breadcrumb">
          <Link href={marketPath(m, "/")}>Home</Link> / <span>{heading}</span>
        </nav>
        <h1 className="text-2xl font-extrabold tracking-tight">{heading}</h1>
        <AnswerLine text={wantedLine(mostWanted(publishedCameras().filter((c) => !brandSlug || c.brand === brandSlug), m), m, d.generatedAt)} />
        <p className="mt-1 text-sm text-muted">
          {d.pricedCount} cameras with a price today in {PLACE[m]}
          {brandSlug ? ` from ${d.brand}` : ""}, across {retailers}. Every camera below is listed cheapest first, new, open-box,
          refurbished and used side by side, with each store&apos;s own price and no converted prices.
          {updated ? ` Prices updated ${updated}.` : ""}
        </p>
        <RegionLine />
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <Link href={marketPath(m, "/cameras")} className="btn-ghost">Browse all cameras</Link>
          <Link href={marketPath(m, "/finder")} className="btn-ghost">Camera finder</Link>
          {!brandSlug && (
            <>
              <span className="ml-1 text-subtle">Compare by brand:</span>
              {COMPARE_BRANDS.map((b) => (
                <Link key={b.slug} href={`/compare-${b.slug}-camera-prices`} className="chip-link">{b.name}</Link>
              ))}
            </>
          )}
        </div>
      </div>
      {d.cheapestNew.length > 0 && (
        <section>
          <h2 className="h-section mb-3">Cheapest new cameras today</h2>
          {productGrid(d.cheapestNew, m)}
        </section>
      )}
      {d.cheapestUsed.length > 0 && (
        <section>
          <h2 className="h-section mb-3">Cheapest used cameras today</h2>
          {productGrid(d.cheapestUsed, m)}
        </section>
      )}
      {d.priciestNew.length > 0 && (
        <section>
          <h2 className="h-section mb-3">Highest-priced new cameras today</h2>
          {productGrid(d.priciestNew, m)}
        </section>
      )}
      <section>
        <h2 className="h-section mb-3">Compare by brand</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {d.byBrand.map((b) => (
            <li key={b.slug}>
              <Link href={marketPath(m, `/brands/${b.slug}`)} className="card flex items-center justify-between p-4 text-fg no-underline hover:border-accent hover:no-underline">
                <span className="font-semibold">{b.name}</span>
                <span className="text-sm text-subtle">{b.count} cameras priced</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="h-section mb-3">Compare by type</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {d.byType.map((t) => (
            <li key={t.key}>
              <Link href={marketPath(m, t.path)} className="card flex items-center justify-between p-4 text-fg no-underline hover:border-accent hover:no-underline">
                <span className="font-semibold">{t.label}</span>
                <span className="text-sm text-subtle">{t.count} cameras priced</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="h-section mb-3">Compare camera prices in other markets</h2>
        <ul className="flex flex-wrap gap-2">
          {MARKET_CODES.map((code) => (
            <li key={code}>
              {code === m ? (
                <span className="chip-link">{MARKETS[code].name}</span>
              ) : (
                <Link href={marketPath(code, "/compare-camera-prices")} className="chip-link">{MARKETS[code].name}</Link>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="h-section mb-3">Camera prices, asked and answered</h2>
        <dl className="flex flex-col gap-4">
          {faq.map(([q, a]) => (
            <div key={q}>
              <dt className="font-semibold">{q}</dt>
              <dd className="mt-1 text-sm text-muted">{a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
