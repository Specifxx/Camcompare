"use client";
// A small region switch for the places a visitor reads prices: under a list page's title, above an item's price rows, in the quick view and in the
// footer (owner, 2027-01-02: "there should be some more small areas that helps the users switch regions in our websites").
// It switches as the header's menu does: the same page in the other market, the pick remembered; on a page that exists once for every market the
// prices follow the pick in place. The markets are MARKET_CODES: one added or dropped needs no change here.
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { isGlobalPath, rememberMarket, switchMarketPath, useMarket } from "@/lib/market-client";
import { MARKET_CODES, MARKETS, type MarketCode } from "@/lib/markets";
import { Flag } from "./Flag";

/** Which of the small switches was used (GA4 region_line). Best-effort. */
function told(to: string, place: string) {
  try {
    (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag?.("event", "region_line", { to, place });
  } catch {
    /* blocked */
  }
}

/** The flag and name of the region, with the browser's own menu laid over them: 44px to a finger, 32px to the eye. */
function Pill({ place, flag, name, value, options, onPick }: { place: string; flag: ReactNode; name: string; value: string; options: { id: string; name: string }[]; onPick: (to: string) => void }) {
  return (
    <label data-region-select={place} title="Change region" className="relative inline-flex h-8 max-w-full cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-semibold normal-case tracking-normal transition-colors border-line bg-surface text-fg focus-within:border-accent hover:border-accent/50">
      {flag}
      {name}
      <svg viewBox="0 0 20 20" width="12" height="12" className="text-muted" aria-hidden="true">
        <path d="M5 7.5 10 12.5 15 7.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <select
        aria-label="Change region"
        value={value}
        onChange={(e) => {
          told(e.target.value, place);
          onPick(e.target.value);
        }}
        className="absolute inset-x-0 -inset-y-1.5 w-full cursor-pointer text-base opacity-0"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function RegionSelect({ current, place, onPick }: { current: MarketCode; place: string; onPick: (to: MarketCode) => void }) {
  return <Pill place={place} flag={<Flag code={current} />} name={MARKETS[current].name} value={current} options={MARKET_CODES.map((m) => ({ id: m, name: MARKETS[m].name }))} onPick={(to) => onPick(to as MarketCode)} />;
}

/** "Your region" on a list, "Prices for" above an item's rows. */
export function RegionLine({ place = "list", className = "mt-3" }: { place?: "list" | "prices"; className?: string }) {
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const current = useMarket(pathname);
  const go = (to: MarketCode) => {
    rememberMarket(to);
    if (!isGlobalPath(pathname)) router.push(switchMarketPath(pathname, to) + window.location.search);
  };
  return (
    <div data-region-line={place} className={`flex min-h-8 items-center gap-2 text-sm text-muted ${className}`}>
      <span>{place === "prices" ? "Prices for" : "Your region"}</span>
      <RegionSelect current={current} place={place} onPick={go} />
    </div>
  );
}
