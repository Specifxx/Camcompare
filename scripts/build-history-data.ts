// Writes the price history file each product page's chart fetches
// (lib/history-chart.ts): public/history/<market>/<slug>.json, git-ignored,
// rebuilt every build after build-public-data.ts. Recorded history
// (data/price-history) and archived history (data/price-history-archive)
// merged, archived days labelled; today's lowest new and used with the store.
// Never an Amazon price: lowest() leaves Amazon out, as history does.
// That file carries the last 7 days (lib/history-access.ts, owner 2026-12-30); public/history/full/<market>/<slug>.json is the whole
// series for Premium members, from the shops' own prices only.
import fs from "node:fs";
import path from "node:path";
import { historyFor, offersFor, publishedCameras, publishedLenses } from "../src/lib/catalog";
import { FREE_HISTORY_DAYS } from "../src/lib/history-access";
import { encodeHistory, lastDays, storeDays, type WeekJson } from "../src/lib/history-chart";
import { MARKET_CODES, MARKETS } from "../src/lib/markets";
import { isAmazonOffer, lowest, mergeArchivedHistory, readArchivedHistory, type ChartDay } from "../src/lib/offers";
import { retailer } from "../src/lib/retailers";
import { priceVerdict } from "../src/lib/value";

/** Store keys as names, as the browser shows them. */
const encodeNames = (days: ChartDay[], name: (k: string) => string): ChartDay[] =>
  days.map((d) => ({ ...d, ...(d.newAt ? { newAt: name(d.newAt) } : {}), ...(d.usedAt ? { usedAt: name(d.usedAt) } : {}) }));

export function buildHistoryFiles(root = path.join(process.cwd(), "public", "history")) {
  fs.rmSync(root, { recursive: true, force: true });
  const today = new Date().toISOString().slice(0, 10);
  const name = (k: string) => retailer(k)?.name ?? k;
  let files = 0;
  let archivedProducts = 0;
  let bytes = 0;
  const shops = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "gold", "store-history.json"), "utf8")) as { through: number; series: Record<string, Record<string, [number, number | null, number][]>> };
  for (const m of MARKET_CODES) {
    fs.mkdirSync(path.join(root, m), { recursive: true });
    fs.mkdirSync(path.join(root, "full", m), { recursive: true });
    for (const p of [...publishedCameras(), ...publishedLenses()]) {
      const archived = readArchivedHistory(m, p.slug);
      const days = mergeArchivedHistory(historyFor(p.slug, m), archived);
      const offers = offersFor(p.slug, m);
      const n = lowest(offers, "new");
      const u = lowest(offers, "used");
      if (!days.length && !n && !u) continue;
      if ((n && isAmazonOffer(n)) || (u && isAmazonOffer(u))) throw new Error(`Amazon price in the history file of ${p.slug}`);
      const now = { day: today, new: n ? { price: n.price, store: n.retailer } : null, used: u ? { price: u.price, store: u.retailer } : null };
      const cur = MARKETS[m].currency;
      const last = days[days.length - 1]?.day ?? today;
      const full = mergeArchivedHistory(storeDays(shops.series[m.toUpperCase()]?.[p.slug], shops.through), archived);
      const span = full.length ? Math.round((Date.parse(full[full.length - 1].day) - Date.parse(full[0].day)) / 86_400_000) + 1 : 0;
      const week: WeekJson = {
        ...encodeHistory(cur, lastDays(days, FREE_HISTORY_DAYS, last), now, name),
        v: priceVerdict(encodeNames(days, name), n?.price ?? u?.price ?? null, n ? "new" : "used", last),
        r: span,
        f: full[0]?.day ?? null,
      };
      const json = JSON.stringify(week);
      if (full.length) {
        const all = JSON.stringify(encodeHistory(cur, full, { day: today, new: null, used: null }, name));
        fs.writeFileSync(path.join(root, "full", m, `${p.slug}.json`), all);
        bytes += all.length;
      }
      fs.writeFileSync(path.join(root, m, `${p.slug}.json`), json);
      files++;
      bytes += json.length;
      if (archived.length) archivedProducts++;
    }
  }
  console.log(`price history: ${files} files (${Math.round(bytes / 1024)} KB), ${archivedProducts} with archived points`);
}

buildHistoryFiles();
