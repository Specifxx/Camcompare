import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import ProductThumb from "@/components/ProductThumb";

// The home page's hero: ONE FULL SCREEN (owner, 2026-12-25: "just one massive screen, and it filled up the entire screen";
// DECISIONS.md). The words and the search on a lit stage, `hand` (real cameras, HeroHand) over the front of a lens, `ways` (the
// departments) as a glass bar over its foot. Server components; the light and the motion are globals.css `show:start`.
export function Hero({ children, hand, ways }: { children: ReactNode; hand?: ReactNode; ways?: ReactNode }) {
  return (
    <section aria-labelledby="hero-title" className="hero-full -mt-6 text-center">
      <div className="show-stage" aria-hidden>
        <div className="show-beam" />
        <div className="show-spots" />
        <div className="show-table" />
      </div>
      <div className="hero-in">{children}</div>
      {hand}
      {ways}
    </section>
  );
}

export type HandCard = { slug: string; name: string; price: string; href: string; attrs: Record<string, string> };

/** The cameras people want most today at their cheapest store price, fanned in 3D on lit cards. A click opens the quick view. */
export function HeroHand({ cards }: { cards: HandCard[] }) {
  const shown = cards.slice(0, cards.length >= 5 ? 5 : cards.length >= 3 ? 3 : 0);
  if (!shown.length) return null;
  const mid = (shown.length - 1) / 2;
  return (
    <ul role="list" className="show-hand" aria-label="Cameras people want today">
      {shown.map((c, n) => (
        <li key={c.slug} style={{ "--i": n - mid, "--a": Math.abs(n - mid) } as CSSProperties}>
          <Link href={c.href} prefetch={false} {...c.attrs} className="show-card no-underline hover:no-underline">
            <ProductThumb slug={c.slug} alt={c.name} className="show-img" />
            <span className="show-name">{c.name}</span>
            <span className="show-price">{c.price}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const SHAPES: Record<string, string> = {
  "/cameras": "M3 8h4l2-3h6l2 3h4v11H3zM12 9.5a3.7 3.7 0 1 1 0 7.4 3.7 3.7 0 0 1 0-7.4z",
  "/lenses": "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 7.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9z",
  "/drones": "M5 3a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM19 3a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM5 16a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM19 16a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM7 7.5l3 2.5h4l3-2.5M7 16.5l3-2.5h4l3 2.5M10 10v4M14 10v4",
  "/smart-glasses": "M2 10h20M6.5 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM17.5 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z",
  "/digicams": "M3 7h18v12H3zM15 10a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM6 10h3",
  "/used": "M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01",
};

/** The departments: each with how many we list and the lowest in-stock price today. */
export function WaysIn({ ways }: { ways: { path: string; href: string; label: string; line: string }[] }) {
  return (
    <ul role="list" className="ways">
      {ways.map((w) => (
        <li key={w.path} className="flex min-w-0">
          <Link href={w.href} prefetch={false} className="way w-full no-underline hover:no-underline">
            <span className="way-icon">
              <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={SHAPES[w.path]} />
              </svg>
            </span>
            <span className="min-w-0 text-left max-sm:text-center">
              {w.label}
              <span className="way-line">{w.line}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
