import { displayName, historyFor, offersFor, offersGeneratedAt } from "@/lib/catalog";
import type { Camera, Lens } from "@/lib/catalog/schema";
import { storeOffers, wantedPrice } from "@/lib/answer-lines";
import { price } from "@/lib/format";
import { MARKETS, marketPath, type MarketCode } from "@/lib/markets";
import { pickStory, storyLine, storyRows, tryWords, type Story } from "@/lib/price-story";
import { retailer } from "@/lib/retailers";
import { SITE_NAME } from "@/lib/site";
import { storyFinds, storyQuery } from "@/lib/story-words";
import { thumbSrc } from "@/lib/thumb";
import { PriceStory } from "./PriceStory";

type Product = Camera | Lens;

/** Cameras read before the scene settles for one whose price never moved. */
const TRIES = 6;
const DAYS = 90;
const DAY = 864e5;

/** New, body only, in stock, at a store's own price: a used one or a kit is another thing. */
const openNew = (slug: string, m: MarketCode) => storeOffers(offersFor(slug, m)).filter((o) => o.condition === "new" && o.inStock && !o.kit);

function storyOf(c: Product, m: MarketCode, all: Product[], place: string): Story | null {
  const cash = (minor: number) => price(minor, MARKETS[m].currency);
  const open = openNew(c.slug, m);
  const rows = storyRows(open.map((o) => ({ store: retailer(o.retailer)?.name ?? o.retailer, cents: o.price })), cash);
  if (!rows) return null;
  const named = all.map((x) => ({ x, name: displayName(x, m) }));
  const query = storyQuery(displayName(c, m), named.map((n) => n.name));
  const others = storyFinds(query, named).flatMap(({ x, name }) => {
    const o = x.slug === c.slug ? null : wantedPrice(x, m);
    return o ? [{ name, img: thumbSrc(x.slug), price: cash(o.price) }] : [];
  });
  const seen = new Map(historyFor(c.slug, m).map((h) => [h.day, h.new]));
  const last = Date.parse((offersGeneratedAt(m) ?? "").slice(0, 10));
  return {
    name: `${displayName(c, m)}, new`,
    img: thumbSrc(c.slug),
    href: marketPath(m, `/cameras/${c.slug}`),
    query,
    hits: [{ name: displayName(c, m), img: thumbSrc(c.slug), price: rows[0].price }, ...others.slice(0, 4)],
    rows,
    stores: new Set(open.map((o) => o.retailer)).size,
    place,
    line: last ? storyLine(Array.from({ length: DAYS }, (_, i) => seen.get(new Date(last - (DAYS - 1 - i) * DAY).toISOString().slice(0, 10)) ?? null), cash) : null,
  };
}

/** The scroll story under the hero (owner, 2026-12-29): what the site does, on one real camera. `wanted` is most wanted first. */
export function HomeStory({ market: m, wanted, place }: { market: MarketCode; wanted: Product[]; place: string }) {
  const found: Story[] = [];
  for (const c of wanted) {
    const s = storyOf(c, m, wanted, place);
    if (s && found.push(s) >= TRIES) break;
  }
  const story = pickStory(found);
  if (!story) return null;
  return <PriceStory stories={{ [m]: story }} only={m} first={m} site={SITE_NAME} hint="Type a brand, a model or a lens. Matches show before you press Enter." />;
}

/** The searches to try under the hero's box: names the search finds in every market. */
export const heroTries = () => tryWords(["Sony", "Fujifilm", "Canon", "24-70"]);
