// TRAFFIC GATE (owner, 19 Dec 2026): a growing site shows its ordinary ads only once it has consistently 100 visitors a
// day, and pop-ups only at consistently 200. RiftCompare's daily job (TCGEmpire scripts/traffic-gates.mjs) decides it from
// Vercel Web Analytics and publishes on/off per site to the `traffic-gates` branch; this reads it once at build and hands
// the answer to the app as NEXT_PUBLIC_TRAFFIC_ADS / NEXT_PUBLIC_TRAFFIC_POPUPS ("1" or "0"). A failed read sets nothing,
// so src/lib/traffic-gate.ts falls back to the committed src/content/traffic-gate.json. The same file in every growing repo.
const URL = "https://raw.githubusercontent.com/Specifxx/TCGEmpire/traffic-gates/traffic-gates.json";

/** @param {string} site the site's key in traffic-gates.json */
async function trafficGateEnv(site) {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const r = await fetch(URL, { signal: ctrl.signal, cache: "no-store" });
    clearTimeout(timer);
    if (!r.ok) return {};
    const s = (await r.json())?.sites?.[site];
    if (!s || typeof s.ads !== "boolean" || typeof s.popups !== "boolean") return {};
    console.log(`traffic gate (${site}): ads ${s.ads ? "on" : "off"}, pop-ups ${s.ads && s.popups ? "on" : "off"}`);
    return { NEXT_PUBLIC_TRAFFIC_ADS: s.ads ? "1" : "0", NEXT_PUBLIC_TRAFFIC_POPUPS: s.ads && s.popups ? "1" : "0" };
  } catch {
    return {};
  }
}

module.exports = { trafficGateEnv };
