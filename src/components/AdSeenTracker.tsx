"use client";

import { track } from "@vercel/analytics";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { watchAdPlacements } from "@/lib/ad-seen";

// Ad placement impressions (boxes and cases plan W1, 2026-12-18; lib/ad-seen.ts, the same file in every repo): each page view's
// data-ad / data-place placements, one `ad_seen` {k, w} each when half in view, 1 page view in 5. Rift Compare's placement
// table reads it beside buy_click's placement.
const send = (name: string, params: Record<string, string | number | boolean | undefined>) => {
  try {
    track(name, params as Record<string, string | number | boolean | null>);
  } catch {
    /* never in the page's way */
  }
};

export function AdSeenTracker() {
  const pathname = usePathname();
  useEffect(() => watchAdPlacements(send), [pathname]);
  return null;
}
