// Which pages the sitemap offers Google, and the dates it gives them (owner, 2026-12-25: "completely redesign the way we get SEO";
// DECISIONS.md, 2026-12-25). Checked on every live site that day with Search Console: the pages for shops, partners and legal
// words were read and left out of Google, and most sites stamped today's date on every address, which teaches Google to ignore
// the date. So a page nobody would search for stays live and linked but is not offered, and a date is the day something changed.
// PURE: tests/sitemap-rules.test.ts.

/** Pages for shops, partners, embedders and lawyers. Live, linked, still allowed in Google; just not offered to it. */
export const SERVICE_PAGES: ReadonlySet<string> = new Set([
  "/advertise", "/affiliate-disclosure", "/contact", "/creators", "/creators/apply", "/disclosure", "/embed", "/list-your-store",
  "/privacy", "/stores/suggest", "/support", "/terms", "/widgets",
]);

/** Black Friday and Cyber Monday pages are offered from 1 October to 7 December; the address stays the same every year. */
export function saleWeekInSeason(today: string): boolean {
  const day = today.slice(5, 10);
  return day >= "10-01" && day <= "12-07";
}

/** Whether the sitemap offers this path today. */
export function offeredToGoogle(path: string, today: string): boolean {
  const p = path.replace(/\/$/, "") || "/";
  if (SERVICE_PAGES.has(p)) return false;
  return !/\/(black-friday|cyber-monday)$/.test(p) || saleWeekInSeason(today);
}

/** The newest of several change dates; undefined when none is known (then the address carries no date at all). */
export function newestDate(dates: readonly (Date | undefined)[]): Date | undefined {
  let best: Date | undefined;
  for (const d of dates) if (d && (!best || d > best)) best = d;
  return best;
}
