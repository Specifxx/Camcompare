"use client";
import { POPUPS_ON } from "@/lib/traffic-gate";
// CamCompare's takeover pop-up (owner, 2026-12-16: "apply the optimal recommendation to all our other sites too", "All sites should
// have popups", by the programmes each site has: here eBay, never Amazon in a pop-up). The rules are lib/takeover-kit.ts, shared
// with the other sites. No Premium here. Tiles: /takeover-tiles/<market> (lib/takeover-tiles.ts, static, built per market).
import { usePathname } from "next/navigation";
import { TakeoverKit, type KitConfig, type KitTile } from "./TakeoverKit";
import { useMarket } from "@/lib/market-client";

// Off since 19 Dec 2026 (owner: "Tone it down"; the pop-up retention read found weak tile clicks here). Kit k3.
export const SITE_TAKEOVER_ON = (false) && POPUPS_ON; // traffic gate (owner, 19 Dec 2026)

const all = new Map<string, string>();
const loaded = new Map<string, Promise<KitTile[]>>();
function load(m: string): Promise<KitTile[]> {
  let p = loaded.get(m);
  if (!p) {
    p = fetch(`/takeover-tiles/${m}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { tiles?: KitTile[]; all?: string | null } | null) => {
        if (j?.all) all.set(m, j.all);
        return j?.tiles ?? [];
      })
      .catch(() => []);
    loaded.set(m, p);
  }
  return p;
}

export function SiteTakeover() {
  const m = useMarket(usePathname() || "/");
  const cfg: KitConfig = {
    on: SITE_TAKEOVER_ON,
    quiet: false,
    stores: ["ebay"],
    holdout: 0,
    siteName: "CamCompare",
    what: "cameras and lenses",
    allHref: () => all.get(m) ?? "https://www.ebay.com/",
  };
  return <TakeoverKit cfg={cfg} load={() => load(m)} />;
}
