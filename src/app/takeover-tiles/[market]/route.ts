// The takeover pop-up's tiles for one market (lib/takeover-tiles.ts): one static JSON per market and build (force-static, every
// market prerendered), fetched by components/SiteTakeover.tsx when it is due.
import { takeoverTilesFor } from "@/lib/takeover-tiles";
import { ebayLink } from "@/lib/ebay-links";
import { isMarket, MARKET_CODES } from "@/lib/markets";

export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return MARKET_CODES.map((market) => ({ market }));
}

export function GET(_req: Request, { params }: { params: { market: string } }) {
  if (!isMarket(params.market)) return new Response("Not found", { status: 404 });
  return Response.json({ tiles: takeoverTilesFor(params.market), all: ebayLink(params.market, { query: "camera", condition: "new" }, params.market, "takeover-ebay", "")?.href ?? null }, { headers: { "cache-control": "public, max-age=3600, s-maxage=86400" } });
}
