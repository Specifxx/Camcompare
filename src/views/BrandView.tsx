import { headline } from "@/lib/price-rules";
import { brandPrices } from "@/lib/brand-prices";
import { price } from "@/lib/format";
import type { Metadata } from "next";
import Link from "next/link";
import AnswerLine from "@/components/AnswerLine";
import ListHead from "@/components/list/ListHead";
import ProductCard from "@/components/ProductCard";
import ProductThumb from "@/components/ProductThumb";
import { mostWanted, wantedLine } from "@/lib/answer-lines";
import { brand as getBrand, displayName, offersFor, offersGeneratedAt, brands, mounts, publishedCameras, publishedLenses } from "@/lib/catalog";
import { fanOf } from "@/lib/list-fan";
import { MARKETS, marketPath, type MarketCode } from "@/lib/markets";
import { pageMeta, titleRoom } from "@/lib/seo";
import { summarizeCamera, summarizeLens } from "@/lib/summary";
import { typeLabel } from "@/lib/specs/definitions";
import { breadcrumb, ldJson } from "@/lib/jsonld";
import { RegionLine } from "@/components/RegionLine";

export const liveBrands = () => brands().filter((b) => publishedCameras().some((c) => c.brand === b.slug) || publishedLenses().some((l) => l.brand === b.slug));

export function brandsMetadata(m: MarketCode): Metadata {
  return pageMeta({ title: "Camera and lens brands", description: `Every camera and lens maker we track, with prices in ${MARKETS[m].name}.`, path: "/brands", market: m });
}

/** The product a brand is shown by: the camera (else the lens) most stores have here. */
const face = (slug: string, m: MarketCode) => {
  const cams = publishedCameras().filter((c) => c.brand === slug);
  const list = cams.length ? cams : publishedLenses().filter((l) => l.brand === slug);
  const first = fanOf(list, m)[0]?.slug;
  return list.find((p) => p.slug === first);
};

export function BrandsIndex({ market: m }: { market: MarketCode }) {
  const list = liveBrands().map((b) => ({ ...b, cams: publishedCameras().filter((c) => c.brand === b.slug).length, lenses: publishedLenses().filter((l) => l.brand === b.slug).length, face: face(b.slug, m) }));
  return (
    <div>
      <h1 className="list-h1">Brands</h1>
      <RegionLine className="mb-4" />
      <ul className="line-up">
        {list.map((b) => (
          <li key={b.slug}>
            <Link href={marketPath(m, `/brands/${b.slug}`)} className="line-card" data-k={b.face && "type" in b.face ? b.face.type : "standard"}>
              {b.face && <ProductThumb slug={b.face.slug} alt={`${b.name} ${displayName(b.face, m)}`} />}
              <span className="line-words">
                <b>{b.name}</b>
              <span>{[b.cams ? `${b.cams} cameras` : null, b.lenses ? `${b.lenses} lenses` : null].filter(Boolean).join(" · ")}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Only read the existing market offers for the title. Kits and Amazon
// placements are excluded by the same headline rules as the product tiles.
function startingPrices(models: (ReturnType<typeof publishedCameras>[number] | ReturnType<typeof publishedLenses>[number])[], m: MarketCode) {
  return brandPrices(models.map(model => {
    const { slug } = model;
    const h = headline(offersFor(slug, m));
    return { slug, name: displayName(model, m), lowestNew: h.new?.price ?? null, lowestUsed: h.used?.price ?? null };
  }));
}

export function brandMetadata(slug: string, m: MarketCode): Metadata {
  const b = getBrand(slug);
  if (!b) return {};
  const cams = publishedCameras().filter(c => c.brand === slug);
  const lenses = publishedLenses().filter(l => l.brand === slug);
  const nc = cams.length;
  const nl = lenses.length;
  const picks = startingPrices(cams.length ? cams : lenses, m);
  const what = [nc ? `${nc} camera${nc === 1 ? "" : "s"}` : "", nl ? `${nl} lens${nl === 1 ? "" : "es"}` : ""].filter(Boolean).join(" & ");
  const noun = nc ? "camera" : "lens";
  const { short, currency } = MARKETS[m];
  const first = picks[0];
  const base = `${b.name} ${noun} prices`;
  const priced = first && `${base} ${short} – ${first.condition.toLowerCase()} from ${price(first.cents, currency)}`;
  const titled = !!priced && priced.length <= titleRoom("us");
  const title = titled ? priced : base;
  const prices = picks.map(p => `${p.condition} from ${price(p.cents, currency)} (${p.model.name})`).join(". ");
  const intro = `Compare ${what} from ${b.name} (${short}).`;
  const description = prices && intro.length + prices.length < 158
    ? `${intro} ${prices}.`
    : `${intro} Check local offers, specifications and price history by model.`;
  return pageMeta({ title, titleNamesMarket: titled, description, path: `/brands/${b.slug}`, market: m });
}

export default function BrandView({ slug, market: m }: { slug: string; market: MarketCode }) {
  const b = getBrand(slug)!;
  const cams = publishedCameras().filter((c) => c.brand === b.slug);
  const lenses = publishedLenses().filter((l) => l.brand === b.slug);
  const picks = startingPrices(cams.length ? cams : lenses, m);
  const camGroups = [
    ...mounts().map((mt) => ({ title: mt.name, list: cams.filter((c) => c.mount === mt.slug) })),
    ...(["compact", "action", "360", "drone", "smart-glasses"] as const).map((t) => ({ title: t === "smart-glasses" ? typeLabel(t) : `${typeLabel(t)}s`, list: cams.filter((c) => !c.mount && c.type === t) })),
    { title: "Other fixed-lens cameras", list: cams.filter((c) => !c.mount && !["compact", "action", "360", "drone", "smart-glasses"].includes(c.type)) },
  ].filter((g) => g.list.length);
  const lensGroups = mounts().map((mt) => ({ title: `Lenses for ${mt.name}`, list: lenses.filter((l) => l.mounts.includes(mt.slug)) })).filter((g) => g.list.length);
  // Orientation (navigation audit, 2026-11-09): the systems this brand's products fit, and the way back to the finder with the brand preset.
  const systems = mounts().filter((mt) => cams.some((c) => c.mount === mt.slug) || lenses.some((l) => l.mounts.includes(mt.slug)));
  return (
    <div className="flex flex-col gap-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(breadcrumb([{ name: "Brands", path: marketPath(m, "/brands") }, { name: b.name, path: marketPath(m, `/brands/${slug}`) }]))} />
      <ListHead fan={fanOf(cams.length ? cams : lenses, m)}>
        <nav className="mb-2 text-xs text-subtle" aria-label="Breadcrumb">
          <Link href={marketPath(m, "/brands")}>Brands</Link> / <span>{b.name}</span>
        </nav>
        <h1>{b.name}</h1>
        <AnswerLine text={wantedLine(mostWanted(cams.length ? cams : lenses, m), m, offersGeneratedAt(m))} />
        <p className="mt-1 text-sm text-muted">
          {[cams.length ? `${cams.length} cameras` : null, lenses.length ? `${lenses.length} lenses` : null].filter(Boolean).join(" and ")} · prices for {MARKETS[m].name}
          {b.sublines?.length ? ` · includes ${b.sublines.join(", ")}` : ""}
        </p>
        {picks.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {picks.map(({ condition, model, cents }) => (
              <Link key={condition} prefetch={false}
                href={marketPath(m, `/${cams.length ? "cameras" : "lenses"}/${model.slug}`)}
                className="card flex min-h-12 flex-wrap items-center gap-x-3 px-4 py-2 text-sm no-underline hover:border-accent">
                <span className="font-semibold text-fg">{condition} from {price(cents, MARKETS[m].currency)}</span>
                <span>{model.name} →</span>
              </Link>
            ))}
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          {cams.length > 0 && <Link href={marketPath(m, `/cameras?brand=${b.slug}`)} rel="nofollow" className="btn-ghost">Filter {b.name} cameras</Link>}
          {lenses.length > 0 && <Link href={marketPath(m, `/lenses?brand=${b.slug}`)} rel="nofollow" className="btn-ghost">Filter {b.name} lenses</Link>}
          {systems.length > 0 && <span className="ml-1 text-subtle">Systems:</span>}
          {systems.map((mt) => (
            <Link key={mt.slug} href={marketPath(m, `/mounts/${mt.slug}`)} className="chip-link">{mt.name}</Link>
          ))}
        </div>
        <RegionLine />
      </ListHead>
      {camGroups.map((g) => (
        <section key={g.title}>
          <h2 className="h-section mb-3">{g.title}</h2>
          <div className="cam-wall">
            {g.list.map((c) => (
              <ProductCard key={c.slug} p={summarizeCamera(c, m)} market={m} />
            ))}
          </div>
        </section>
      ))}
      {lensGroups.map((g) => (
        <section key={g.title}>
          <h2 className="h-section mb-3">{g.title}</h2>
          <div className="cam-wall">
            {g.list.map((l) => (
              <ProductCard key={l.slug} p={summarizeLens(l, m)} market={m} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
