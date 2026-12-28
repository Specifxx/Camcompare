"use client";
// The top shelf: one slim eBay row directly under the header, on phones and computers (owner, 2026-12-28: "ads need to be at the very
// top", "for our non-TCG websites ... go hard on the ads"; rules in lib/suggest-panel.ts; the same file on every site that is not about
// trading cards). About 100px tall, so the page's own heading still starts on the first screen: Google marks down a page whose first
// screen is ads. Its height is reserved in the server HTML (an empty box, nothing a crawler reads), so nothing moves when it draws.
// Not fixed, not floating. eBay only, a small "Ad" label, products like the page being read first. Colours are the page's own text
// colour at low strength, so it fits the light and the dark theme.
import { useEffect, useRef, useState } from "react";
import { SHELF_MAX, SUGGEST, adPathAllowed, readSeen, suggestOrder, addSeen, thumb, type AdItem } from "@/lib/suggest-panel";
import type { RenderLink } from "./SuggestPanel";

export interface TopShelfProps {
  path: string;
  /** undefined while loading, null when there is nothing. */
  items: AdItem[] | null | undefined;
  /** The eBay site's name ("ebay.co.uk"). */
  label: string;
  renderLink: RenderLink;
  /** Inline max width of the site's own column, so the shelf lines up with the page. */
  maxWidth: number;
}

export function TopShelf({ path, items, label, renderLink, maxWidth }: TopShelfProps) {
  const [list, setList] = useState<AdItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const row = useRef<HTMLUListElement>(null);
  useEffect(() => {
    // A failed read collapses the box once, rather than holding an empty space.
    const t = window.setTimeout(() => setFailed(true), 8000);
    return () => window.clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!items) return;
    setList(suggestOrder(items, addSeen(readSeen(), path), path).items.slice(0, SHELF_MAX));
    row.current?.scrollTo({ left: 0 });
  }, [items, path]);
  if (!adPathAllowed(path)) return null;
  if (items === null || (list && list.length < SUGGEST.MIN) || (!list && failed)) return null;
  const slide = (d: 1 | -1) => row.current?.scrollBy({ left: d * row.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <div className="tsh" style={{ maxWidth }} data-top-shelf="" aria-hidden={list ? undefined : true}>
      <style>{CSS}</style>
      {list && (
        <section className="tsh-box" data-ad="top-ebay" aria-label={`Ad: popular on ${label}`}>
          <p className="tsh-head">
            <span className="tsh-title">Hot on eBay</span>
            <span className="tsh-ad">Ad</span>
            <span className="tsh-site">{label}</span>
          </p>
          <ul className="tsh-row" ref={row}>
            {list.map((t, i) => (
              <li key={t.key}>
                {renderLink(
                  t,
                  i,
                  "tsh-tile",
                  <>
                    <span className="tsh-img">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={thumb(t.image!)} alt={t.name} width={52} height={52} loading={i < 5 ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" />
                    </span>
                    <span className="tsh-info">
                      <span className="tsh-name">{t.name}</span>
                      {t.price ? <span className="tsh-price">{t.price}</span> : <span className="tsh-find">See price ↗</span>}
                    </span>
                  </>,
                )}
              </li>
            ))}
          </ul>
          <button type="button" className="tsh-next" aria-label="More eBay products" onClick={() => slide(1)}>
            ›
          </button>
        </section>
      )}
    </div>
  );
}

const CSS = `
.tsh{box-sizing:border-box;width:100%;height:112px;margin:0 auto;padding:10px 16px 0;font:inherit;line-height:1.25}
.tsh *{box-sizing:border-box}
.tsh-box{position:relative;display:flex;flex-direction:column;gap:6px;height:102px;padding:7px 0 7px 10px;border:1px solid color-mix(in srgb,currentColor 13%,transparent);border-radius:14px;background:color-mix(in srgb,currentColor 3%,transparent);overflow:hidden}
.tsh .tsh-head{display:flex;align-items:center;gap:6px;height:16px;margin:0;padding:0 10px 0 0;font-size:12px;white-space:nowrap}
.tsh-title{font-weight:700}
.tsh-ad{padding:0 4px;border:1px solid currentColor;border-radius:4px;font-size:9.5px;font-weight:600;line-height:13px;opacity:.7}
.tsh-site{overflow:hidden;text-overflow:ellipsis;opacity:.7}
.tsh .tsh-row{display:flex;flex:1;gap:8px;min-width:0;margin:0;padding:0 10px 0 0;list-style:none;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;scroll-snap-type:x proximity;scrollbar-width:none}
.tsh-row::-webkit-scrollbar{display:none}
.tsh .tsh-row li{flex:none;width:196px;margin:0;padding:0;scroll-snap-align:start}
.tsh .tsh-tile{display:flex;align-items:center;gap:8px;height:100%;padding:4px 8px 4px 5px;border:1px solid color-mix(in srgb,currentColor 11%,transparent);border-radius:10px;color:inherit;text-decoration:none;transition:border-color .15s ease}
.tsh .tsh-tile:hover{border-color:color-mix(in srgb,currentColor 45%,transparent)}
.tsh .tsh-tile:focus-visible{outline:2px solid #3b7cf5;outline-offset:-2px}
.tsh-img{flex:none;display:grid;place-items:center;width:52px;height:52px;border-radius:8px;background:#fff;overflow:hidden}
.tsh .tsh-img img{width:48px;height:48px;max-width:none;object-fit:contain}
.tsh-info{display:flex;flex-direction:column;gap:2px;min-width:0}
.tsh-name{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:11.5px;font-weight:500;line-height:1.25;overflow-wrap:anywhere}
.tsh-price{font-size:14px;font-weight:700;font-variant-numeric:tabular-nums}
.tsh-find{font-size:11.5px;font-weight:600;opacity:.75}
.tsh .tsh-next{display:none}
@media (min-width:768px){
.tsh{height:90px;padding:10px 24px 0}
.tsh-box{flex-direction:row;align-items:stretch;height:80px;gap:14px;padding:7px 44px 7px 14px}
.tsh .tsh-head{flex:none;flex-direction:column;align-items:flex-start;justify-content:center;gap:4px;width:92px;height:auto;padding:0;font-size:14px}
.tsh-site{font-size:11.5px;max-width:92px}
.tsh .tsh-row li{width:214px}
.tsh-name{font-size:12px}
.tsh .tsh-next{position:absolute;top:0;right:0;bottom:0;display:grid;place-items:center;width:38px;margin:0;padding:0;border:0;background:none;color:inherit;font-size:24px;cursor:pointer;opacity:.6}
.tsh .tsh-next:hover{opacity:1}
}
`;
