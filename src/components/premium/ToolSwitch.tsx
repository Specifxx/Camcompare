"use client";

import { ToolPage } from "@/components/plans/ToolPage";
import type { ToolId, ToolView } from "@/lib/gold-tools";
import { useMarket } from "@/lib/market-client";
import { MARKETS } from "@/lib/markets";

/** One tool for the visitor's own market: the page is one static file carrying every market's first rows, the browser picks. */
export function ToolSwitch({ id, markets }: { id: ToolId; markets: Record<string, { preview: ToolView; through: string }> }) {
  const m = useMarket(`/premium/${id}`);
  const code = m.toUpperCase();
  const mine = markets[code];
  return <ToolPage key={`${id}-${code}`} id={id} market={code} marketLabel={MARKETS[m].name} region={m} preview={mine?.preview ?? null} through={mine?.through ?? null} />;
}
