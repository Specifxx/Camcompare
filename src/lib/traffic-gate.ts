import fallback from "./traffic-gate.json";

// TRAFFIC GATE (owner, 19 Dec 2026): "tone it down, the pop-up ads and ads in general on our growing websites, until it
// reaches ... consistently 100 visitors a day ... the usual ads. And then pop-ups should be like 200 visitors a day."
// ADS_ON: the ordinary ad blocks (strips, rails, in-content blocks, docks, banners). POPUPS_ON: takeovers and other overlay
// ads; never on without ADS_ON. Paid price rows are not ads here and are never switched. Set at build from RiftCompare's
// daily traffic-gates file (traffic-gate.cjs in next.config); the committed src/lib/traffic-gate.json is the fallback.
// Sites switch on (and off) by themselves at their next build; never hand-edit the JSON to force ads on.
/** The sites that are not about trading cards run every ad whatever their traffic (owner, 2026-12-28: "For our non-TCG websites, I think we
 *  need to go hard on the ads"). Set to false to put this site back behind the daily gate below. */
const NOT_TCG = true;
const flag = (v: string | undefined, d: boolean) => (v === "1" ? true : v === "0" ? false : d);
export const ADS_ON = NOT_TCG || flag(process.env.NEXT_PUBLIC_TRAFFIC_ADS, fallback.ads);
export const POPUPS_ON = ADS_ON && (NOT_TCG || flag(process.env.NEXT_PUBLIC_TRAFFIC_POPUPS, fallback.popups));
