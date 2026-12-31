// What the plan page, the Premium menu and the Gold tools say on THIS site (lib/plans.ts holds what every site shares).
// Only what really ships is listed: price alerts and My gear are free here, so no plan sells them.
import { isMarket, marketPath } from "./markets";
import type { CompareGroup, PlanFeature } from "./plans";
import { SITE_NAME } from "./site";

export const PLAN_SITE = {
  key: "cam",
  name: SITE_NAME,
  headline: "Know when to buy, and when to wait",
  subline: "Daily price tools for cameras and lenses, built from the real prices of independent camera shops.",
  plansHref: "/premium",
  toolHref: (id: string, _region?: string) => `/premium/${id}`,
  dataUrl: (market: string) => `/api/gold/${market}`,
  /** A product opens in the visitor's own market; every other link is the same page for all. */
  itemHref: (href: string, region?: string) => (/^\/(cameras|lenses)\//.test(href) && region && isMarket(region) ? marketPath(region, href) : href),
  kinds: ["sealed"] as const,
  silver: [
    { name: "Full Price History", line: "Every price we have on record, not just the last 7 days", icon: "chart", href: "" },
    { name: "No Pop-ups", line: "Not one pop-up ad while you are signed in", icon: "shield", href: "/premium" },
    { name: "One Membership", line: "Silver counts on every one of our sites with Premium", icon: "star", href: "/account" },
  ] satisfies PlanFeature[] as PlanFeature[],
  bullets: {
    bronze: ["Compare prices at every store", "Specs side by side", "Price alerts by email", "Top rows of every Premium tool"],
    silver: ["Full price history on every product", "No pop-up ads", "One membership for all our sites with Premium", "200 price alerts on our other price sites", "Supports a free, independent site"],
    gold: ["Everything in Silver", "Every price move, by day, week or month", "What is selling out, and what is at its lowest", "Stores priced well below the rest", "CSV download of every list"],
    diamond: ["Everything in Gold", "Your prices ranked against every rival", "Stock Gaps: what you should be selling", "Refreshed after every price import", "Verified mark on your store"],
  },
  compare: [
    {
      title: "Prices and alerts",
      rows: [
        { name: "Compare prices at every store", cells: [true, true, true, true] },
        { name: "Price history", cells: ["7 days", "Full", "Full", "Full"] },
        { name: "Specs side by side", cells: [true, true, true, true] },
        { name: "Price alerts by email", cells: [true, true, true, true] },
        { name: "My gear, valued today", cells: [true, true, true, true] },
        { name: "No pop-up ads", cells: [false, true, true, true] },
      ],
    },
  ] as CompareGroup[],
};
