"use client";
// The quick view's small price history (owner, 2026-12-28): the lowest new price per day (the lowest used one when there is no new), above
// the store rows. The same static file and drawing as the product page (lib/history-chart.ts, HistoryChart). Nothing when there is
// less than two days to draw.
import { useEffect, useState } from "react";
import HistoryChart, { type ChartSeries } from "@/components/HistoryChart";
import { changeText, HistoryRanges } from "@/components/HistoryRanges";
import { price } from "@/lib/format";
import { decodeHistory, fullHistoryPath, historyJsonPath, lastDays, type HistoryJson, type WeekJson } from "@/lib/history-chart";
import type { Currency, MarketCode } from "@/lib/markets";
import type { ChartDay } from "@/lib/offers";

export default function QuickHistory({ slug, market }: { slug: string; market: MarketCode }) {
  const [data, setData] = useState<{ days: ChartDay[]; currency: Currency; r: number; f: string | null } | null | "none">(null);
  useEffect(() => {
    let live = true;
    fetch(historyJsonPath(market, slug))
      .then((r) => (r.ok ? (r.json() as Promise<WeekJson>) : null))
      .then((j) => live && setData(j ? { ...decodeHistory(j), r: j.r, f: j.f } : "none"))
      .catch(() => live && setData("none"));
    return () => {
      live = false;
    };
  }, [slug, market]);

  if (data === null) return <div className="h-[150px] animate-pulse rounded-lg bg-raised" aria-busy="true" aria-label="Loading price history" />;
  if (data === "none" || (data.days.length < 2 && data.r < 2)) return null;
  return (
    <section aria-label="Price history">
      <h3 className="mb-1 font-bold">Price history</h3>
      <HistoryRanges<HistoryJson> recorded={data.r} since={data.f} src={fullHistoryPath(market, slug)}>
        {(n, full) => <Chart all={full ? decodeHistory(full).days : data.days} n={n} currency={data.currency} />}
      </HistoryRanges>
    </section>
  );
}

function Chart({ all, n, currency }: { all: ChartDay[]; n: number; currency: Currency }) {
  const last = all[all.length - 1]?.day ?? "";
  const shown = last ? lastDays(all, n, last) : [];
  const pick = (k: "new" | "used") => shown.filter((d) => d[k] !== undefined);
  const k = pick("new").length > 1 ? "new" : "used";
  const days = pick(k);
  if (days.length < 2) return <p className="py-3 text-sm text-muted">No second price in these days to draw a line.</p>;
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
    <>
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 text-xs text-muted">
        <p>{changeText(days[0][k], days[days.length - 1][k], Math.round((Date.parse(days[days.length - 1].day) - Date.parse(days[0].day)) / 86_400_000))}</p>
        <p>
          Lowest {k} <span className="price font-semibold text-fg">{price(low[k]!, currency)}</span>
          {days.some((d) => d.archived) ? " · dashed: archived store pages" : ""}
        </p>
      </div>
      <HistoryChart series={series} currency={currency} from={days[0].day} to={days[days.length - 1].day} height={120} label={`Lowest ${k} price per day`} />
    </>
  );
}
