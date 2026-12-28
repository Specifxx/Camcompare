"use client";
import { ADS_ON } from "@/lib/traffic-gate";

// Ad cards in the gutters beside the page (owner, 2026-12-06: "embedded eBay ad listings on the left and right … cards that
// blend into the background"). The same component as KaeYoung and Scent. It reads the visitor's market from /rails/<market>
// through useAdFeed (lib/side-rails.ts): eBay on the right, Amazon on the left, two rectangles each, no Amazon price
// (Associates' rule), every link rel sponsored, a tiny "Ad" line. Fixed in the viewport and shown only from 1600px, where there
// is a gutter, so the page never moves (CLS 0). Never in the phone dock, never counted as a store, browser only.
import type { RailTile } from "@/lib/side-rails";
import { useAdFeed } from "./useAdFeed";

/** A rail shows at most this many rectangles, one column each side. */
const PER_SIDE = 2;
/** A row with fewer live tiles than this is not drawn (lib/side-rails.ts MIN_TILES). */
const MIN_TILES = 2;
/** Side cards are a placement of their own: the tag says "side-", not "inline-", so clicks read apart in the reports. */
/** ON again since 2026-12-28 (owner: "For our non-TCG websites ... go much, much harder on all of the ads"); it was off from 21 to 28 Dec. */
export const SIDE_RAILS_ON = true && ADS_ON; // traffic gate (owner, 19 Dec 2026)

function sideHref(href: string, kind: "ebay" | "amazon"): string {
  return href.replace(`inline-${kind}`, `side-${kind}`);
}

function Rect({ tile, brand, kind }: { tile: RailTile; brand: string; kind: "ebay" | "amazon" }) {
  return (
    <a
      href={sideHref(tile.href, kind)}
      rel="sponsored nofollow noopener"
      target="_blank"
      className="block rounded-lg border border-line/60 bg-card/70 p-2 text-ink/80 transition hover:border-line hover:text-ink"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={tile.img} alt={tile.name} width={144} height={144} loading="lazy" decoding="async" className="mx-auto aspect-square w-full rounded object-contain" />
      <span className="mt-1.5 line-clamp-2 block text-[11px] leading-snug">{tile.name}</span>
      {tile.price && <span className="mt-0.5 block text-[11px] font-semibold tabular-nums">{tile.price}</span>}
      <span className="mt-1 block text-[9px] uppercase tracking-wide text-soft">Ad · {brand}</span>
    </a>
  );
}

function Column({ side, tiles, brand, kind }: { side: "left" | "right"; tiles: RailTile[]; brand: string; kind: "ebay" | "amazon" }) {
  if (tiles.length === 0) return null;
  return (
    <aside
      aria-label={`Ad: ${brand}`}
      className={`fixed top-32 z-10 hidden w-[152px] space-y-3 min-[1600px]:block ${side === "left" ? "left-3" : "right-3"}`}
    >
      {tiles.slice(0, PER_SIDE).map((t) => (
        <Rect key={`${side}-${t.id}`} tile={t} brand={brand} kind={kind} />
      ))}
    </aside>
  );
}

export function SideRails() {
  const rails = useAdFeed(SIDE_RAILS_ON);
  if (!rails) return null;
  const ebay = rails.ebay.tiles.length >= MIN_TILES ? rails.ebay.tiles : [];
  const amazon = rails.amazon && rails.amazon.tiles.length >= MIN_TILES ? rails.amazon.tiles : [];
  return (
    <>
      <Column side="left" tiles={amazon} brand="Amazon" kind="amazon" />
      <Column side="right" tiles={ebay} brand="eBay" kind="ebay" />
    </>
  );
}
