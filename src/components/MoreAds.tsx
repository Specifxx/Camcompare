"use client";
// The two loud ads of this site (owner, 2026-12-28: "For our non-TCG websites ... go much, much harder on all of the ads"): the top shelf
// under the header and the "Suggested for you" panel. The rules are lib/suggest-panel.ts, the same on every site that is not about
// trading cards; this file only brings the visitor's market's eBay tiles (static /rails/<market>), tagged and clicked in our own way. eBay only, never Amazon in a pop-up or a strip. The panel is never for Premium
// members (owner, 2026-12-13).
import { useMemo } from "react";
import { usePathname } from "next/navigation";
import { track } from "@vercel/analytics";
import { retag, suggestOrder, type AdItem } from "@/lib/suggest-panel";
import { ADS_ON, POPUPS_ON } from "@/lib/traffic-gate";
import { SuggestPanel, useSuggest, type RenderLink } from "./SuggestPanel";
import { TopShelf } from "./TopShelf";
import type { Rails } from "@/lib/side-rails";
import OutboundLink from "./OutboundLink";
import { NoPopupsForPremium } from "./Premium";
import { useAdFeed } from "./useAdFeed";

export const TOP_SHELF_ON: boolean = true && ADS_ON;
export const SUGGEST_ON: boolean = true && POPUPS_ON;


function toItems(r: Rails, tag: string): AdItem[] {
  return r.ebay.tiles.map((t) => ({ key: t.id, href: retag(t.href, "inline-ebay", tag), image: t.img, name: t.name, price: t.price && t.note ? `${t.price} ${t.note.toLowerCase()}` : t.price }));
}

const link = (placement: string): RenderLink => {
  const draw: RenderLink = (t, _i, className, children) => (
    <OutboundLink href={t.href} retailer="eBay" product={t.key} placement={placement} className={className}>
      {children}
    </OutboundLink>
  );
  return draw;
};

export function TopAds() {

  const path = usePathname() || "/";
  const rails = useAdFeed(TOP_SHELF_ON);
  const items = useMemo(() => (rails ? toItems(rails, "top-ebay") : rails), [rails]);
  // eBay has no Singapore site, so Singapore has no tiles: no box is held for them, or the page would move when it closed.
  if (!TOP_SHELF_ON || /^\/sg(\/|$)/.test(path)) return null;
  return <TopShelf path={path} items={items} label={rails?.ebay.label ?? "eBay"} maxWidth={1152} renderLink={link("top-ebay")} />;
}

function Suggested() {

  const path = usePathname() || "/";
  const s = useSuggest(path);
  const rails = useAdFeed(SUGGEST_ON);
  const items = useMemo(() => (rails ? toItems(rails, "suggest-ebay") : rails), [rails]);
  if (!s || !items) return null;
  return (
    <SuggestPanel
      key={path}
      site="cam"
      path={path}
      view={s.view}
      load={() => Promise.resolve(suggestOrder(items, s.seen, path))}
      renderLink={link("suggest-ebay")}
      onEvent={(k, v) => {
        try {
          track("suggest", { k, v });
        } catch {
          /* analytics never blocks */
        }
      }}
    />
  );
}

export function SuggestedForYou() {
  if (!SUGGEST_ON) return null;
  return (
    <NoPopupsForPremium>
      <Suggested />
    </NoPopupsForPremium>
  );
}
