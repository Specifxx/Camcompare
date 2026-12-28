"use client";
// The quick view's small price history (owner, 2026-12-28): the lowest new price per day (the lowest used one when there is no new), above
// the store rows. The same static file and drawing as the product page (lib/history-chart.ts, HistoryChart). Nothing when there is
// less than two days to draw.
import { useEffect, useState } from "react";
import HistoryChart, { type ChartSeries } from "@/components/HistoryChart";
import { price } from "@/lib/format";
import { decodeHistory, historyJsonPath, type HistoryJson } from "@/lib/history-chart";
import type { MarketCode } from "@/lib/markets";

export default function QuickHistory({ slug, market }: { slug: string; market: MarketCode }) {
  const [data, setData] = useState<ReturnType<typeof decodeHistory> | null | "none">(null);
  useEffect(() => {
    let live = true;
    fetch(historyJsonPath(market, slug))
      .then((r) => (r.ok ? (r.json() as Promise<HistoryJson>) : null))
      .then((j) => live && setData(j ? decodeHistory(j) : "none"))
      .catch(() => live && setData("none"));
    return () => {
      live = false;
    };
  }, [slug, market]);

  if (data === null) return <div className="h-[150px] animate-pulse rounded-lg bg-raised" aria-busy="true" aria-label="Loading price history" />;
  if (data === "none") return null;
  const pick = (k: "new" | "used") => data.days.filter((d) => d[k] !== undefined);
  const k = pick("new").length > 1 ? "new" : "used";
  const days = pick(k);
  if (days.length < 2) return null;
  const low = days.reduce((a, b) => (b[k]! < a[k]! ? b : a));
  const series: ChartSeries[] = [
    {
      key: k,
      label: k === "new" ? "Lowest new" : "Lowest used",
      color: k === "new" ? "rgb(var(--c-accent))" : "rgb(var(--c-win))",
      points: days.map((d) => ({ day: d.day, v: d[k]!, at: k === "new" ? d.newAt : d.usedAt, archived: d.archived })),
    },
  ];
  return (
    <section aria-label="Price history">
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="font-bold">Price history</h3>
        <p className="text-xs text-muted">
          Lowest {k} <span className="price font-semibold text-fg">{price(low[k]!, data.currency)}</span>
          {days.some((d) => d.archived) ? " · dashed: archived store pages" : ""}
        </p>
      </div>
      <HistoryChart series={series} currency={data.currency} from={days[0].day} to={days[days.length - 1].day} height={120} label={`Lowest ${k} price per day`} />
    </section>
  );
}
