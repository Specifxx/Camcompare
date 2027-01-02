import type { Metadata } from "next";
import Link from "next/link";
import AnswerLine from "@/components/AnswerLine";
import ListHead from "@/components/list/ListHead";
import ProductCard from "@/components/ProductCard";
import ProductThumb from "@/components/ProductThumb";
import { mostWanted, wantedLine } from "@/lib/answer-lines";
import { brandName, mount as getMount, mounts, offersGeneratedAt, publishedCameras, publishedLenses } from "@/lib/catalog";
import { fanOf } from "@/lib/list-fan";
import { MARKETS, marketPath, type MarketCode } from "@/lib/markets";
import { pageMeta } from "@/lib/seo";
import { sensorLabel } from "@/lib/specs/definitions";
import { summarizeCamera, summarizeLens } from "@/lib/summary";
import { breadcrumb, ldJson } from "@/lib/jsonld";
import { RegionLine } from "@/components/RegionLine";

export const liveMounts = () => mounts().filter((mt) => publishedCameras().some((c) => c.mount === mt.slug) || publishedLenses().some((l) => l.mounts.includes(mt.slug)));

export function mountMetadata(slug: string, m: MarketCode): Metadata {
  const mt = getMount(slug);
  if (!mt) return {};
  return pageMeta({
    title: `${mt.name} cameras and lenses`,
    description: `The ${mt.name} system: every camera body and lens we track for it, native and third-party, with prices in ${MARKETS[m].name}.`,
    path: `/mounts/${mt.slug}`,
    market: m,
  });
}

export default function MountView({ slug, market: m }: { slug: string; market: MarketCode }) {
  const mt = getMount(slug)!;
  const bodies = publishedCameras().filter((c) => c.mount === mt.slug);
  const lenses = publishedLenses().filter((l) => l.mounts.includes(mt.slug));
  const makers = [...new Set(lenses.map((l) => l.brand))].sort((a, b) => Number(b === mt.brand) - Number(a === mt.brand) || a.localeCompare(b));
  return (
    <div className="flex flex-col gap-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(breadcrumb([{ name: "Lens mounts", path: marketPath(m, "/mounts") }, { name: mt.name, path: marketPath(m, `/mounts/${slug}`) }]))} />
      <ListHead fan={fanOf(bodies.length ? bodies : lenses, m)}>
        <nav className="mb-2 text-xs text-subtle" aria-label="Breadcrumb">
          <Link href={marketPath(m, "/mounts")}>Lens mounts</Link> / <span>{mt.name}</span>
        </nav>
        <h1>{mt.name}</h1>
        <AnswerLine text={wantedLine(mostWanted(bodies.length ? bodies : lenses, m), m, offersGeneratedAt(m))} />
        <p className="mt-1 max-w-2xl text-sm text-muted">
          {mt.brand ? `${brandName(mt.brand)}'s` : "An alliance"} mount, introduced in {mt.introduced}, flange distance {mt.flangeMm} mm, for {mt.formats.map((f) => sensorLabel(f)).join(" and ")} sensors{mt.status === "legacy" ? "; no longer developed" : ""}. {bodies.length} bodies and {lenses.length} lenses here.
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          <Link href={marketPath(m, `/cameras?mount=${mt.slug}`)} rel="nofollow" className="btn-ghost">Filter cameras</Link>
          <Link href={marketPath(m, `/lenses?mount=${mt.slug}`)} rel="nofollow" className="btn-ghost">Filter lenses</Link>
          {makers.length > 0 && <span className="ml-1 text-subtle">Makers:</span>}
          {makers.map((b) => (
            <Link key={b} href={marketPath(m, `/brands/${b}`)} className="chip-link">{brandName(b)}</Link>
          ))}
        </div>
        <RegionLine />
      </ListHead>
      {bodies.length > 0 && (
        <section>
          <h2 className="h-section mb-3">Camera bodies</h2>
          <div className="cam-wall">
            {bodies.map((c) => (
              <ProductCard key={c.slug} p={summarizeCamera(c, m)} market={m} />
            ))}
          </div>
        </section>
      )}
      {makers.map((b) => (
        <section key={b}>
          <h2 className="h-section mb-3">{brandName(b)} lenses</h2>
          <div className="cam-wall">
            {lenses.filter((l) => l.brand === b).map((l) => (
              <ProductCard key={l.slug} p={summarizeLens(l, m)} market={m} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function mountsMetadata(m: MarketCode): Metadata {
  return pageMeta({ title: "Camera systems and lens mounts", description: `Every lens mount we track, with its bodies and lenses and prices in ${MARKETS[m].name}.`, path: "/mounts", market: m });
}

export function MountsIndex({ market: m }: { market: MarketCode }) {
  const list = liveMounts().map((mt) => ({ mt, face: fanOf(publishedCameras().some((c) => c.mount === mt.slug) ? publishedCameras().filter((c) => c.mount === mt.slug) : publishedLenses().filter((l) => l.mounts.includes(mt.slug)), m)[0], bodies: publishedCameras().filter((c) => c.mount === mt.slug).length, lenses: publishedLenses().filter((l) => l.mounts.includes(mt.slug)).length }));
  return (
    <div>
      <h1 className="list-h1">Camera systems</h1>
      <RegionLine className="mb-4" />
      <ul className="line-up">
        {list.map(({ mt, face, bodies, lenses }) => (
          <li key={mt.slug}>
            <Link href={marketPath(m, `/mounts/${mt.slug}`)} className="line-card" data-k="mirrorless">
              {face && <ProductThumb slug={face.slug} alt={face.name} />}
              <span className="line-words">
              <b>{mt.name}</b>
              <span>
                {mt.formats.map((f) => sensorLabel(f)).join(" / ")} · {bodies} bodies · {lenses} lenses{mt.status === "legacy" ? " · legacy" : ""}
              </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
