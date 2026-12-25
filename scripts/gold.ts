// Writes the Gold and Diamond tools' files after a price update (lib/gold-file.ts): today's store rows are folded into
// data/gold/store-history.json, then data/gold/gold-<MARKET>.json is written again. No network. Run by the daily price job.
import fs from "node:fs";
import path from "node:path";
import { buildGold, foldDay, HISTORY_FILE, PUBLIC_DIR, readStoreHistory } from "@/lib/gold-file";
import { GOLD_MARKETS, goldProducts, goldStoreName } from "@/lib/gold-source";

const list = goldProducts();
if (!list.some((p) => p.offers.length)) throw new Error("gold: no store price in data/, nothing written");
const h = foldDay(readStoreHistory(), Math.floor(Date.now() / 86_400_000), list);
fs.mkdirSync(PUBLIC_DIR, { recursive: true });
fs.writeFileSync(HISTORY_FILE, JSON.stringify(h));
const files = buildGold(h, list, goldStoreName);
for (const m of GOLD_MARKETS) {
  const file = path.join(PUBLIC_DIR, `gold-${m}.json`);
  const f = files.find((x) => x.market === m);
  if (f) fs.writeFileSync(file, JSON.stringify(f));
  else fs.rmSync(file, { force: true });
}
console.log(`gold: ${files.map((f) => `${f.market} ${f.rows.length} rows, ${f.stores.length} stores`).join("; ") || "no market has enough rows"}; history ${h.through - h.since + 1} days`);
