"use client";

import { MemberPlans } from "@/components/plans/MemberPlans";
import { useMarket } from "@/lib/market-client";

/** /premium on this site: the shared plan page, for the visitor's own market. */
export function SitePlans({ photos }: { photos: { src: string; name: string }[] }) {
  return <MemberPlans photos={photos} region={useMarket("/premium")} views={[{ href: "/collection", label: "My gear" }]} />;
}
