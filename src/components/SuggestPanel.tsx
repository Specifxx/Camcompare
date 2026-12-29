"use client";
// "Suggested for you" (lib/suggest-panel.ts has the rules and why; the same file on Compare Empire, ScentCompare, BrickCompare,
// FigureCompare, CamCompare and WargameCompare; drawn after the card sites' panel). A small tab on the right edge that opens into a card:
// on a phone a low card above the bottom menu with a sideways row of products, on a computer a corner card with a short list. Not a
// dialog: no backdrop, no scroll lock, focus is never taken, and it steps aside while the visitor types or another dialog or prompt is
// open. Its styles are its own (`sfy…`) and it follows the page's light or dark theme by reading the page's background.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { SUGGEST, adPathAllowed, countView, isOff, isQuiet, mayOpen, noteMinimised, noteOff, noteOpened, noteSeen, openedOn, thumb, type AdItem, type SuggestMode } from "@/lib/suggest-panel";

/** The page's number in the visit and what this browser opened (newest first); null on a page with no ads. */
export function useSuggest(path: string): { view: number; seen: string[] } | null {
  const [state, setState] = useState<{ path: string; view: number; seen: string[] } | null>(null);
  useEffect(() => {
    const view = countView();
    const seen = noteSeen(path);
    setState(adPathAllowed(path) ? { path, view, seen } : null);
  }, [path]);
  return state && state.path === path ? state : null;
}

export type RenderLink = (t: AdItem, i: number, className: string, children: ReactNode) => ReactNode;

export interface SuggestPanelProps {
  /** Event value prefix ("ce", "scent"…). */
  site: string;
  path: string;
  /** The page's number in the visit (1 = landing). */
  view: number;
  load: () => Promise<{ items: AdItem[]; personal: boolean }>;
  /** The site's own outbound link (its buy-click tracking). */
  renderLink: RenderLink;
  onEvent: (k: string, v: string) => void;
}

/** How far the panel must rise to clear a bar fixed at the foot of the screen. */
function liftOver(vh: number, obstacleTop: number | null, rest: number): number {
  if (obstacleTop == null || obstacleTop >= vh) return 0;
  const need = vh - obstacleTop + 10 - rest;
  return need > 0 ? Math.min(Math.round(need), Math.round(vh * 0.5)) : 0;
}

/** Pixels between the panel and whatever is below it. */
const REST = 10;

let lastKey = 0;
let typingWatched = false;
function typing(): boolean {
  if (!typingWatched) {
    typingWatched = true;
    window.addEventListener("keydown", (e) => { if (e.key.length === 1 || e.key === "Backspace") lastKey = Date.now(); }, { capture: true, passive: true });
  }
  const a = document.activeElement as HTMLElement | null;
  return (!!a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) || Date.now() - lastKey < 5000;
}

/** Something else is asking for the visitor's attention: an open dialog, or one of the sites' own corner prompts. */
const OTHERS = '[role="dialog"], dialog[open], [data-rate-card], [data-return-nudge], [data-leave-nudge], [data-hot-nudge], .premium-slide-in, .above-bottombar';
function interrupted(): boolean {
  return [...document.querySelectorAll<HTMLElement>(OTHERS)].some((d) => {
    if (d.closest('[aria-hidden="true"], [inert]')) return false;
    const r = d.getBoundingClientRect();
    const s = getComputedStyle(d);
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth && s.visibility !== "hidden" && Number(s.opacity) > 0;
  });
}

/** One of the page's own buy buttons (the best price's, a price row's) lies in this box of the screen: those links earn more than this. So
 *  does the home page's scroll story (.ps-scene): its prices are the point of it, and the card opens right after. */
function buyButtonIn(left: number, top: number, bottom: number): boolean {
  return [...document.querySelectorAll<HTMLElement>('a[target="_blank"], .ps-scene')].some((a) => {
    if (a.closest(".sfy")) return false;
    const r = a.getBoundingClientRect();
    if (r.width < 52 || r.height < 30 || r.bottom <= top || r.top >= bottom || r.right <= left) return false;
    const s = getComputedStyle(a);
    return s.backgroundImage !== "none" || !/^(transparent|rgba\(.*, 0\))$/.test(s.backgroundColor);
  });
}

/** Where the card would open, and a little below it: a button about to scroll in would close it again at once. */
function overBuyButton(lift: number): boolean {
  const phone = window.innerWidth <= SUGGEST.PHONE_MAX_W;
  const bottom = window.innerHeight - REST - lift;
  return buyButtonIn(phone ? 0 : window.innerWidth - 348, bottom - (phone ? 172 : 428), window.innerHeight + SUGGEST.CLEAR_BELOW);
}

/** The card or tab as it stands lies on a buy button. Read from its size, not its place: it may be sliding in or out. */
function onBuyButton(self: HTMLElement | null, lift: number): boolean {
  const el = self?.querySelector<HTMLElement>(".sfy-card, .sfy-tab");
  if (!el) return false;
  const s = getComputedStyle(el);
  const bottom = window.innerHeight - REST - lift - (parseFloat(s.marginBottom) || 0);
  return buyButtonIn(window.innerWidth - el.offsetWidth - (parseFloat(s.marginRight) || 0), bottom - el.offsetHeight, bottom);
}

function pageIsDark(): boolean {
  const rgb = (el: Element) => {
    const m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g);
    if (!m || m.length < 3 || (m.length > 3 && Number(m[3]) === 0)) return null;
    return m.slice(0, 3).map(Number);
  };
  const [r, g, b] = rgb(document.body) ?? rgb(document.documentElement) ?? [255, 255, 255];
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.45;
}

/** The top of the highest bar fixed at the foot of the screen in the panel's columns (the bottom menu, a buy bar), or null. */
function footBarTop(self: HTMLElement | null): number | null {
  const vh = window.innerHeight;
  const vw = window.innerWidth;
  let best: number | null = null;
  for (const x of vw > SUGGEST.PHONE_MAX_W ? [vw - 30, vw - 180, vw - 340] : [24, vw / 2, vw - 24]) {
    for (const y of [vh - 6, vh - 40, vh - 80]) {
      for (const el of document.elementsFromPoint(x, y)) {
        if (self?.contains(el)) continue;
        for (let n: Element | null = el; n && n !== document.body; n = n.parentElement) {
          const pos = getComputedStyle(n).position;
          if (pos !== "fixed" && pos !== "sticky") continue;
          const r = n.getBoundingClientRect();
          if (r.bottom >= vh - 48 && r.height < vh * 0.5 && r.height > 0) best = best == null ? r.top : Math.min(best, r.top);
          break;
        }
      }
    }
  }
  return best;
}

export function SuggestPanel(p: SuggestPanelProps) {
  const [items, setItems] = useState<AdItem[]>([]);
  const [personal, setPersonal] = useState(false);
  const [mode, setMode] = useState<SuggestMode>("off");
  const [lift, setLift] = useState(0);
  const [dark, setDark] = useState(false);
  const [aside, setAside] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const openedAt = useRef(0);
  const focusNext = useRef(false);
  const byVisitor = useRef(false);
  const pr = useRef(p);
  pr.current = p;

  const say = useCallback((k: string, detail?: string) => {
    const q = pr.current;
    const device = window.innerWidth > SUGGEST.PHONE_MAX_W ? "desk" : "phone";
    q.onEvent(k, `${q.site}:${SUGGEST.VERSION}:${device}${detail ? `:${detail}` : ""}`);
  }, []);

  // One run per page: the tab first, on every page; the card only through tryOpen.
  useEffect(() => {
    setMode("off");
    if (isOff()) return;
    let dead = false;
    let timer = 0;
    void pr.current.load().then((got) => {
      const list = got.items.filter((t) => t.href && t.name && t.image).slice(0, SUGGEST.MAX);
      if (dead || list.length < SUGGEST.MIN) return;
      setItems(list);
      setPersonal(got.personal);
      const show = () => {
        if (dead) return;
        if (document.visibilityState !== "visible") {
          timer = window.setTimeout(show, 1500);
          return;
        }
        setDark(pageIsDark());
        setLift(liftOver(window.innerHeight, footBarTop(root.current), REST));
        setMode("tab");
      };
      timer = window.setTimeout(show, SUGGEST.APPEAR_MS);
    });
    return () => {
      dead = true;
      window.clearTimeout(timer);
    };
  }, [p.view, p.path]);

  /** Opens itself when this page of the visit may, and nothing the visitor needs is in the way. */
  const tryOpen = useCallback(
    (up: number) => {
      const view = pr.current.view;
      if (!mayOpen({ view, width: window.innerWidth, scrolled: window.scrollY, height: window.innerHeight, quiet: isQuiet() || isOff(), openedOn: openedOn() })) return;
      if (typing() || interrupted() || overBuyButton(up)) return;
      noteOpened(view);
      openedAt.current = window.scrollY;
      byVisitor.current = false;
      setMode("card");
      say("shown", `p${view}`);
    },
    [say],
  );

  const minimise = useCallback(
    (how: string) => {
      if (how !== "scroll" && how !== "buy") {
        noteMinimised(true); // the visitor's own choice: it does not open itself again this visit
        focusNext.current = true;
      }
      setMode("tab");
      say("minimise", how);
    },
    [say],
  );

  // Above any bar at the foot, out of the way while something else needs the screen, and minimised once the visitor scrolls a
  // screen past it (on a desktop only a card that opened itself and lies over the page, not beside it). At every width a card that
  // opened itself gives way as soon as a buy button scrolls under it, and the tab hides while it would lie on one.
  useEffect(() => {
    if (mode === "off") return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const up = liftOver(window.innerHeight, footBarTop(root.current), REST);
      const onBuy = onBuyButton(root.current, up);
      setLift(up);
      setAside(typing() || interrupted() || (mode === "tab" && onBuy));
      setDark(pageIsDark());
      if (mode === "card" && !byVisitor.current && onBuy) minimise("buy");
      else if (mode === "card" && (window.innerWidth <= SUGGEST.PHONE_MAX_W || (window.innerWidth < SUGGEST.CLEAR_W && !byVisitor.current)) && Math.abs(window.scrollY - openedAt.current) > window.innerHeight) minimise("scroll");
      else if (mode === "tab") tryOpen(up);
    };
    const ask = () => {
      if (!raf) raf = window.requestAnimationFrame(measure);
    };
    ask();
    const iv = window.setInterval(ask, 700);
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    document.addEventListener("focusin", ask);
    return () => {
      window.clearInterval(iv);
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", ask);
      document.removeEventListener("focusin", ask);
    };
  }, [mode, minimise, tryOpen]);

  // Focus follows the visitor's own press (tab ↔ card), never a card that opened itself.
  useEffect(() => {
    if (!focusNext.current || mode === "off") return;
    focusNext.current = false;
    root.current?.querySelector<HTMLElement>("[data-sfy-focus]")?.focus({ preventScroll: true });
  }, [mode]);

  if (mode === "off" || !items.length) return null;

  const off = (forGood: boolean) => {
    noteOff(forGood);
    setMode("off");
    say("close", forGood ? "forever" : "visit");
  };
  const open = () => {
    noteOpened(p.view);
    openedAt.current = window.scrollY;
    focusNext.current = true;
    byVisitor.current = true;
    setMode("card");
    say("open");
  };
  const pick = (i: number) => {
    say("click", String(i + 1));
  };

  // Keyed by its state: a tab that grows into the card in one element reads as a layout shift.
  return (
    <div key={mode} ref={root} className={`sfy ${dark ? "sfy-dark" : "sfy-light"}${aside ? " sfy-aside" : ""}`} style={{ bottom: `calc(${REST + lift}px + env(safe-area-inset-bottom))` }} data-sfy={mode}>
      <style>{CSS}</style>
      {mode === "tab" ? (
        <button type="button" className="sfy-tab" data-sfy-focus aria-expanded={false} aria-label="Open suggested products (ad)" onClick={open}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 5l-7 7 7 7" />
          </svg>
          <span className="sfy-tabimg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumb(items[0].image!)} alt={items[0].name} decoding="async" referrerPolicy="no-referrer" />
          </span>
          <span className="sfy-tabtext">For you</span>
        </button>
      ) : (
        <section
          className="sfy-card"
          aria-label="Suggested for you (ad)"
          onKeyDown={(e) => {
            if (e.key === "Escape") minimise("esc");
          }}
        >
          <header className="sfy-head">
            <div className="sfy-title">
              <p className="sfy-h">Suggested for you</p>
              <p className="sfy-sub">
                <span className="sfy-ad">Ad</span> {personal ? "Like what you viewed" : "Popular right now"} · eBay
              </p>
            </div>
            <button type="button" className="sfy-btn" data-sfy-focus aria-label="Minimise to the side" title="Minimise" onClick={() => minimise("button")}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M5 12h10M11 7l5 5-5 5M20 5v14" />
              </svg>
            </button>
            <button type="button" className="sfy-btn" aria-label="Close" title="Close" onClick={() => off(false)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </header>
          <ul className="sfy-list">
            {items.map((t, i) => {
              const body = (
                <>
                  <span className="sfy-img">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={thumb(t.image!)} alt={t.name} loading={i < 4 ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" />
                  </span>
                  <span className="sfy-info">
                    <span className="sfy-name">{t.name}</span>
                    {t.price ? <span className="sfy-price">{t.price}</span> : <span className="sfy-find">See it on eBay</span>}
                  </span>
                </>
              );
              return (
                <li key={t.key} onClickCapture={() => pick(i)} onAuxClickCapture={(e) => e.button === 1 && pick(i)}>
                  {p.renderLink(t, i, "sfy-row", body)}
                </li>
              );
            })}
          </ul>
          <p className="sfy-fine">
            <span>We may earn a commission.</span>
            <button type="button" onClick={() => off(true)}>
              Don&rsquo;t show again
            </button>
          </p>
        </section>
      )}
    </div>
  );
}

// Transform and opacity only, none with prefers-reduced-motion.
const CSS = `
.sfy{--b:#fff;--i:#14181f;--m:#5b6472;--l:#e6e9ee;--h:#f4f6f9;position:fixed;right:0;left:0;z-index:60;display:flex;justify-content:flex-end;pointer-events:none;color:var(--i);font:inherit;line-height:1.3;-webkit-font-smoothing:antialiased;transition:transform .22s ease,opacity .18s ease}
.sfy-dark{--b:#1b1f27;--i:#f2f4f8;--m:#a6afbd;--l:#313743;--h:#262b35}
.sfy-aside{opacity:0;visibility:hidden;transform:translate3d(40px,0,0)}
.sfy *{box-sizing:border-box}
.sfy p,.sfy ul{margin:0;padding:0}
.sfy button{margin:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.sfy button:focus-visible,.sfy a:focus-visible{outline:2px solid #3b7cf5;outline-offset:-2px}
.sfy-card,.sfy-tab{pointer-events:auto;background:var(--b);border:1px solid var(--l);box-shadow:0 10px 32px rgba(10,14,22,.2),0 1px 3px rgba(10,14,22,.1)}
.sfy-dark .sfy-card,.sfy-dark .sfy-tab{box-shadow:0 12px 36px rgba(0,0,0,.55)}
.sfy-card{display:flex;flex-direction:column;width:calc(100% - 16px);margin:0 8px;border-radius:16px;overflow:hidden;transform-origin:100% 80%;animation:sfy-in .26s cubic-bezier(.2,.8,.3,1) both}
.sfy-head{display:flex;align-items:center;gap:0;padding:6px 4px 2px 14px}
.sfy-title{flex:1;min-width:0}
.sfy .sfy-h{font-size:15px;font-weight:700;letter-spacing:-.01em;color:var(--i)}
.sfy .sfy-sub{display:flex;align-items:center;gap:5px;font-size:12px;color:var(--m);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sfy-ad{flex:none;padding:0 4px;border:1px solid currentColor;border-radius:4px;font-size:9.5px;font-weight:600;line-height:13px}
.sfy .sfy-btn{display:grid;place-items:center;flex:none;width:44px;height:44px;border-radius:12px;color:var(--m)}
.sfy .sfy-btn:hover{background:var(--h);color:var(--i)}
.sfy-list{display:flex;gap:8px;list-style:none;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x proximity;scrollbar-width:none}
.sfy .sfy-list{padding:4px 12px 0}
.sfy-list::-webkit-scrollbar{display:none}
.sfy-list li{flex:none;width:212px;margin:0;scroll-snap-align:start;scroll-margin-left:12px}
.sfy .sfy-row{display:flex;align-items:center;gap:10px;height:100%;padding:8px;border-radius:12px;background:var(--h);color:var(--i);text-decoration:none}
.sfy-img{flex:none;display:grid;place-items:center;width:56px;height:56px;border-radius:9px;background:#fff;overflow:hidden}
.sfy-img img{width:50px;height:50px;object-fit:contain}
.sfy-info{display:flex;flex-direction:column;min-width:0;gap:2px}
.sfy-name{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:12.5px;font-weight:500;line-height:1.25}
.sfy-price{font-size:15px;font-weight:700;font-variant-numeric:tabular-nums}
.sfy-find{font-size:12px;font-weight:600;color:var(--m)}
.sfy .sfy-fine{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 6px 0 14px;font-size:11px;color:var(--m)}
.sfy .sfy-fine button{white-space:nowrap;min-height:32px;padding:0 8px;text-decoration:underline;text-underline-offset:2px}
.sfy-tab{display:flex;align-items:center;gap:4px;height:52px;margin-bottom:64px!important;padding:0 7px 0 5px!important;border:1px solid var(--l)!important;border-right:0!important;border-radius:14px 0 0 14px;background:var(--b)!important;color:var(--m)!important;animation:sfy-tab .24s ease-out both}
.sfy-tabimg{display:grid;place-items:center;width:36px;height:36px;border-radius:8px;background:#fff;overflow:hidden}
.sfy-tabimg img{width:34px;height:34px;object-fit:contain}
.sfy-tabtext{display:none;padding:0 5px 0 3px;font-size:13px;font-weight:600;color:var(--i)}
@media (min-width:768px){
.sfy{left:auto}
.sfy-card{width:324px;margin:0 16px 8px 0}
.sfy-head{padding:8px 6px 6px 16px}
.sfy .sfy-btn{width:36px;height:36px}
.sfy-list{display:block;max-height:min(316px,calc(100vh - 260px));overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}
.sfy .sfy-list{padding:0 8px}
.sfy-list li{width:auto}
.sfy .sfy-row{height:auto;padding:7px 8px;background:none}
.sfy .sfy-row:hover{background:var(--h)}
.sfy-name{font-size:13px}
.sfy .sfy-fine{margin-top:4px;padding:2px 8px 4px 16px;border-top:1px solid var(--l)}
.sfy-tabtext{display:block}
}
@keyframes sfy-in{from{opacity:0;transform:translate3d(24px,12px,0) scale(.96)}to{opacity:1;transform:none}}
@keyframes sfy-tab{from{opacity:0;transform:translate3d(100%,0,0)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.sfy,.sfy-card,.sfy-tab{animation:none!important;transition:none!important}}
`;
