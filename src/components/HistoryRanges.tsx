"use client";
import { useCallback, useState, type CSSProperties, type ReactNode } from "react";
import { pressLocked } from "@/lib/feature-lock";
import { DEFAULT_RANGE, FREE_HISTORY_DAYS, daysOf, isFreeRange, rangesFor, type HistoryRange } from "@/lib/history-access";
import { PREMIUM_PRICE_LINE } from "@/lib/premium-member";
import { SaleTail } from "@/components/plans/sale";
import { usePremium } from "@/components/premium/usePremium";

// The buttons above a price chart, and who may press them (owner, 2026-12-30; lib/history-access.ts). 1D and 7D (the default) are
// everyone's. 30D, 3M and All carry a padlock for a visitor without Premium: a press says what Premium adds, in place, with one link
// straight to /premium; nothing opens by itself. A member's press fetches the full series (`src`), which the page itself never carries.
// The same file on Compare Empire, Scent, Figure, Brick, Cam, Wargame and SportsCard: it is drawn in the page's own text colour.

const tint = (pct: number) => `color-mix(in srgb, currentColor ${pct}%, transparent)`;
const pill: CSSProperties = { display: "inline-flex", alignItems: "center", minHeight: 32, padding: "0 .55rem", border: 0, borderRadius: 7, color: "inherit", font: "inherit", fontSize: ".75rem", fontWeight: 650, cursor: "pointer" };

const longDay = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function HistoryRanges<T>({
  recorded,
  since,
  src,
  children,
}: {
  /** Days recorded in the full series: which longer ranges exist at all. */
  recorded: number;
  /** The first day of the full series (ISO). */
  since?: string | null;
  /** Where a member's browser finds the full series. */
  src: string | (() => Promise<T>) | null;
  /** Draws the chart for that many days; `full` is null while only the free week is here. */
  children: (days: number, full: T | null) => ReactNode;
}) {
  const pm = usePremium();
  const member = pm.status === "member";
  const [range, setRange] = useState<HistoryRange>(DEFAULT_RANGE);
  const [asked, setAsked] = useState<HistoryRange | null>(null);
  const [full, setFull] = useState<T | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const press = useCallback(
    (key: HistoryRange) => {
      if (isFreeRange(key)) {
        setAsked(null);
        setRange(key);
        return;
      }
      if (!member || !src) {
        setAsked(key);
        pressLocked("price_history", pm.status === "free");
        return;
      }
      setRange(key);
      if (full || state === "busy") return;
      setState("busy");
      (typeof src === "function" ? src() : fetch(src).then((r) => (r.ok ? (r.json() as Promise<T>) : Promise.reject(new Error(String(r.status))))))
        .then((v) => {
          setFull(v);
          setState("idle");
        })
        .catch(() => setState("failed"));
    },
    [member, src, full, state, pm.status],
  );
  const long = !isFreeRange(range) && full != null;
  return (
    <div data-price-history="" aria-busy={state === "busy" || undefined}>
      <div role="group" aria-label="Date range" style={{ display: "flex", flexWrap: "wrap", gap: 2, marginBottom: ".5rem" }}>
        {rangesFor(src ? recorded : 0).map((x) => {
          const locked = !member && !isFreeRange(x.key);
          const on = range === x.key;
          return (
            <button
              key={x.key}
              type="button"
              aria-pressed={on}
              aria-label={locked ? `${x.aria}, with Premium` : x.aria}
              onClick={() => press(x.key)}
              style={{ ...pill, background: on ? tint(13) : "transparent", opacity: on ? 1 : 0.78, boxShadow: asked === x.key ? `inset 0 0 0 1px ${tint(35)}` : "none" }}
            >
              {x.key}
              {locked && (
                <svg aria-hidden="true" viewBox="0 0 16 16" width="10" height="10" style={{ marginLeft: 4, opacity: 0.7, flex: "none" }} fill="currentColor">
                  <path d="M11 6V4.5a3 3 0 0 0-6 0V6H4a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-1Zm-4.5 0V4.5a1.5 1.5 0 0 1 3 0V6h-3Z" />
                </svg>
              )}
            </button>
          );
        })}
      </div>
      {asked && (
        <div role="status" data-history-offer="" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: ".5rem .9rem", border: `1px solid ${tint(18)}`, borderRadius: 12, padding: ".65rem .8rem", marginBottom: ".75rem", fontSize: ".875rem", lineHeight: 1.45 }}>
          <span style={{ flex: "1 1 13rem", minWidth: 0 }}>
            <strong style={{ fontWeight: 650 }}>See the full price history{since ? ` since ${longDay(since)}` : ""}.</strong> Part of Premium: {PREMIUM_PRICE_LINE}.<SaleTail />
          </span>
          {/* A plain link on purpose: next/link would prefetch the page for everyone who presses. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/premium?from=price_history" style={{ display: "inline-flex", alignItems: "center", minHeight: 40, padding: "0 .9rem", borderRadius: 9, border: `1px solid ${tint(35)}`, color: "inherit", fontWeight: 650, textDecoration: "none" }}>
            Get Premium
          </a>
          <button type="button" onClick={() => setAsked(null)} style={{ minHeight: 40, padding: 0, border: 0, background: "transparent", color: "inherit", font: "inherit", fontWeight: 600, opacity: 0.78, cursor: "pointer" }}>
            Not now
          </button>
        </div>
      )}
      {state === "failed" && <p style={{ margin: "0 0 .5rem", fontSize: ".875rem" }}>The full history did not load. Press the range again.</p>}
      {children(long || isFreeRange(range) ? daysOf(range) : FREE_HISTORY_DAYS, long ? full : null)}
    </div>
  );
}

/** "▼ 4.0% in 7 days": the change over what is drawn, said in words and a sign, never by colour alone. */
export function changeText(first: number | null | undefined, last: number | null | undefined, days: number): string {
  if (!first || !last) return "";
  const pct = ((last - first) / first) * 100;
  const over = days === 1 ? "in 1 day" : `in ${days} days`;
  return Math.abs(pct) < 0.05 ? `No change ${over}` : `${pct > 0 ? "▲" : "▼"} ${Math.abs(pct).toFixed(1)}% ${over}`;
}
