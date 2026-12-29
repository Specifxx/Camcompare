// Scroll-driven blocks a guide places with a line of its own, `[[story:<name>]]` (GuideBody). The figures here are counts we made on the
// day the guide names; a live price belongs in the Markdown (`{{price:slug}}`), never here. Photos are our licensed thumbnails.
import { type StoryBar, type StoryPhoto, storyBars, storyFigures, storyTimeline } from "./story";

const cam = (slug: string, alt: string): StoryPhoto => ({ src: `/products/${slug}.webp`, alt, href: `/cameras/${slug}` });
const usd = (n: number) => `$${n.toLocaleString("en-US")}`;
const old = (label: string, value: number, before: number, note: string): StoryBar => ({ label, value, show: usd(value), before, beforeShow: `${usd(before)} at launch`, note });

export const STORIES: Record<string, string> = {
  "buy-2027-age": storyFigures([
    { show: "0%", label: "off the launch price, typical camera under six months old" },
    { show: "8%", label: "off at six to twelve months" },
    { show: "15%", label: "off in its second year, the biggest typical cut" },
  ]),
  "buy-2027-replaced": storyBars("Cheapest new body in the US on 28 December 2026, against its launch price", [
    old("Canon EOS R6 Mark II", 1639, 2499, "replaced by the R6 Mark III, November 2025"),
    old("Sony A7R V", 2599, 3899, "replaced by the A7R VI, May 2026"),
    old("Sony A7 IV", 1765, 2499, "replaced by the A7 V, December 2025"),
    old("Canon EOS R8", 1099, 1499, "replaced by the R8 Mark II, September 2026"),
    old("Fujifilm X-T5", 1558, 1699, "replaced by the X-T6, December 2026"),
  ]),
  "buy-2027-year": storyTimeline([
    { when: "January", title: "Buy last year’s model", text: "Most Black Friday prices were still up on 28 December. Some cameras are announced this month: 17 of the 190 we counted.", photo: cam("canon-eos-r6-mark-ii", "Canon EOS R6 Mark II") },
    { when: "25 to 28 February", title: "CP+ in Yokohama", text: "Japan’s camera show, with 138 exhibitors. If a replacement for yours is shown here, the older body is the one to price." },
    { when: "May", title: "The spring wave", text: "24 of 190, the second-busiest month.", photo: cam("sony-a7r-vi", "Sony A7R VI") },
    { when: "September and October", title: "The big wave", text: "57 of 190, nearly a third of a year’s cameras.", photo: cam("nikon-zr", "Nikon ZR") },
    { when: "26 November", title: "Black Friday", text: "A second look at any camera in its second year. In 2026 most of these prices were still there a month later.", photo: cam("nikon-z5-ii", "Nikon Z5 II"), soon: true },
  ]),
};
