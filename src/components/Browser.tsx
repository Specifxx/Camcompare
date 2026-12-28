"use client";
// The /cameras and /lenses finders. The whole published catalog is a few
// hundred small records per kind, so filtering happens in the browser: no
// API, no database. Filters can be preset from the URL (?mount=sony-e&brand=sigma),
// and every filter, the sort and the compare picks are kept there as they change.
import { MoreRow } from "@/components/MoreRow";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { marketPath, type MarketCode } from "@/lib/markets";
import { replaceQuery } from "@/lib/search";
import { priceOf, type CameraSummary, type LensSummary, type ProductSummary } from "@/lib/summary-types";
import { KindArt } from "./list/KindArt";
import { WallView } from "./list/WallView";
import ProductCard from "./ProductCard";

/** Cards drawn at first and by each "Show more". Every product is linked under the grid as well (CatalogIndex, in the server HTML). */
const PAGE = 48;

type Opt = [string, string];
type Props =
  | { kind: "camera"; items: CameraSummary[]; brands: Opt[]; mounts: Opt[]; market: MarketCode }
  | { kind: "lens"; items: LensSummary[]; brands: Opt[]; mounts: Opt[]; market: MarketCode };

const SENSORS: Opt[] = [
  ["medium-format", "Medium format"],
  ["full-frame", "Full frame"],
  ["aps-c", "APS-C / Super 35"],
  ["micro-four-thirds", "Micro Four Thirds"],
  ["small", "1.4\" and smaller"],
];
const TYPES: Opt[] = [
  ["mirrorless", "Mirrorless"],
  ["dslr", "DSLR"],
  ["compact", "Compact"],
  ["medium-format", "Medium format"],
  ["rangefinder", "Rangefinder"],
  ["action", "Action"],
  ["360", "360°"],
  ["cinema", "Cinema"],
  ["drone", "Drone"],
  ["smart-glasses", "Smart glasses"],
];
const LENS_CATS: Opt[] = [
  ["ultra-wide", "Ultra-wide"],
  ["wide", "Wide"],
  ["standard", "Standard"],
  ["telephoto", "Telephoto"],
  ["super-telephoto", "Super-telephoto"],
  ["macro", "Macro"],
];
// Focal-length ranges, in mm as printed on the lens. A lens matches a range
// when any part of its own range falls in it (a 24-70 is wide and standard).
const FOCAL_RANGES: { key: string; label: string; lo: number; hi: number }[] = [
  { key: "ultra-wide", label: "Ultra-wide (under 20mm)", lo: 0, hi: 19.99 },
  { key: "wide", label: "Wide (20-35mm)", lo: 20, hi: 35 },
  { key: "standard", label: "Standard (35-70mm)", lo: 35, hi: 70 },
  { key: "short-tele", label: "Short tele (70-135mm)", lo: 70, hi: 135 },
  { key: "tele", label: "Tele (135-300mm)", lo: 135, hi: 300 },
  { key: "super-tele", label: "Super-tele (over 300mm)", lo: 300.01, hi: Infinity },
];
const FOCAL_OPTS: Opt[] = FOCAL_RANGES.map((r) => [r.key, r.label]);
const overlaps = (p: LensSummary, lo: number, hi: number) => p.focalMin <= hi && p.focalMax >= lo;

const COVERAGE: Opt[] = [
  ["full-frame", "Full frame"],
  ["aps-c", "APS-C"],
  ["micro-four-thirds", "Micro Four Thirds"],
  ["medium-format", "Medium format"],
];

const sensorGroup = (s: CameraSummary["sensor"]) => (s === null ? "small" : s === "four-thirds" ? "micro-four-thirds" : s === "super-35" ? "aps-c" : s === "aps-h" ? "full-frame" : ["medium-format", "full-frame", "aps-c", "micro-four-thirds"].includes(s) ? s : "small");

type SortKey = "newest" | "price" | "used" | "weight" | "mp" | "aperture" | "focal";
const SORTS: Record<SortKey, { label: string; kinds: ("camera" | "lens")[]; fn: (a: ProductSummary, b: ProductSummary) => number }> = {
  newest: { label: "Newest", kinds: ["camera", "lens"], fn: (a, b) => b.announced.localeCompare(a.announced) },
  price: { label: "Price: low to high", kinds: ["camera", "lens"], fn: (a, b) => (priceOf(a) ?? Infinity) - (priceOf(b) ?? Infinity) },
  used: { label: "Used price: low to high", kinds: ["camera", "lens"], fn: (a, b) => (a.lowestUsed ?? Infinity) - (b.lowestUsed ?? Infinity) },
  weight: { label: "Lightest", kinds: ["camera", "lens"], fn: (a, b) => (a.weightG ?? Infinity) - (b.weightG ?? Infinity) },
  mp: { label: "Resolution", kinds: ["camera"], fn: (a, b) => (b.kind === "camera" ? b.megapixels : 0) - (a.kind === "camera" ? a.megapixels : 0) },
  aperture: { label: "Brightest aperture", kinds: ["lens"], fn: (a, b) => (a.kind === "lens" ? a.aperture : 99) - (b.kind === "lens" ? b.aperture : 99) },
  focal: { label: "Focal length", kinds: ["lens"], fn: (a, b) => (a.kind === "lens" ? a.eqMin : 0) - (b.kind === "lens" ? b.eqMin : 0) },
};

function Checks({ title, options, value, set }: { title: string; options: Opt[]; value: string[]; set: (v: string[]) => void }) {
  return (
    <fieldset>
      <legend className="mb-1 text-xs font-bold uppercase tracking-wide text-subtle">{title}</legend>
      {options.map(([v, label]) => (
        <label key={v} className="flex cursor-pointer items-center gap-2 py-0.5 text-sm">
          <input type="checkbox" checked={value.includes(v)} onChange={() => set(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])} className="h-4 w-4" />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

function Toggle({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="h-4 w-4" />
      {label}
    </label>
  );
}

export default function Browser(props: Props) {
  const { kind, brands, mounts, market } = props;
  const items: ProductSummary[] = props.items;
  const [q, setQ] = useState("");
  const [brand, setBrand] = useState<string[]>([]);
  const [mount, setMount] = useState<string[]>([]);
  const [sensor, setSensor] = useState<string[]>([]);
  const [type, setType] = useState<string[]>([]);
  const [cats, setCats] = useState<string[]>([]);
  const [coverage, setCoverage] = useState<string[]>([]);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [fromYear, setFromYear] = useState<number | null>(null);
  const [maxAperture, setMaxAperture] = useState<number | null>(null);
  const [focal, setFocal] = useState<string[]>([]);
  const [fMin, setFMin] = useState<number | null>(null);
  const [fMax, setFMax] = useState<number | null>(null);
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [sort, setSort] = useState<SortKey>("newest");
  const [picked, setPicked] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);
  const flag = (k: string) => Boolean(flags[k]);
  const setFlag = (k: string) => (v: boolean) => setFlags((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const list = (k: string) => sp.get(k)?.split(",").filter(Boolean) ?? [];
    const num = (k: string) => (Number(sp.get(k)) > 0 ? Number(sp.get(k)) : null);
    if (sp.get("brand")) setBrand(list("brand"));
    if (sp.get("mount")) setMount(list("mount"));
    if (sp.get("type")) setType(list("type"));
    if (sp.get("sensor")) setSensor(list("sensor"));
    if (sp.get("category")) setCats(list("category"));
    if (sp.get("coverage")) setCoverage(list("coverage"));
    if (sp.get("q")) setQ(sp.get("q")!);
    setMaxPrice(num("budget"));
    setFromYear(num("year"));
    setMaxAperture(num("aperture"));
    if (sp.get("focal")) setFocal(list("focal").filter((f) => FOCAL_RANGES.some((r) => r.key === f)));
    setFMin(num("fmin"));
    setFMax(num("fmax"));
    if (sp.get("features")) setFlags(Object.fromEntries(list("features").map((f) => [f, true])));
    const s = sp.get("sort");
    if (s && Object.keys(SORTS).includes(s) && SORTS[s as SortKey].kinds.includes(kind)) setSort(s as SortKey);
    if (sp.get("pick")) setPicked(list("pick").filter((x) => items.some((p) => p.slug === x)).slice(0, 4));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Written back on every change after that read (its first run would write
  // the defaults over the URL being read), so Back from a product restores it.
  const restored = useRef(false);
  useEffect(() => {
    if (!restored.current) {
      restored.current = true;
      return;
    }
    replaceQuery({
      q: q.trim(),
      brand: brand.join(","),
      mount: mount.join(","),
      type: type.join(","),
      sensor: sensor.join(","),
      category: cats.join(","),
      coverage: coverage.join(","),
      budget: maxPrice,
      year: fromYear,
      aperture: maxAperture,
      focal: focal.join(","),
      fmin: fMin,
      fmax: fMax,
      features: Object.keys(flags).filter((k) => flags[k]).join(","),
      sort: sort === "newest" ? null : sort,
      pick: picked.join(","),
    });
  }, [q, brand, mount, type, sensor, cats, coverage, maxPrice, fromYear, maxAperture, flags, sort, picked, focal, fMin, fMax]);

  // New results start at their first cards.
  useEffect(() => setPage(1), [q, brand, mount, type, sensor, cats, coverage, maxPrice, fromYear, maxAperture, flags, sort, focal, fMin, fMax]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase().replace(/α/g, "a");
    return items
      .filter((p) => !needle || `${p.brandName} ${p.name}`.toLowerCase().replace(/α/g, "a").includes(needle))
      .filter((p) => !brand.length || brand.includes(p.brand))
      .filter((p) => maxPrice === null || (priceOf(p) ?? Infinity) <= maxPrice)
      .filter((p) => fromYear === null || Number(p.announced.slice(0, 4)) >= fromYear)
      .filter((p) => !flag("sealed") || p.sealed)
      .filter((p) => !flag("current") || p.status === "current")
      .filter((p) => !flag("priced") || p.lowestNew !== null || p.lowestUsed !== null)
      .filter((p) => !flag("used") || p.lowestUsed !== null)
      .filter((p) => {
        if (p.kind === "camera") {
          return (
            (!type.length || type.includes(p.type)) &&
            (!sensor.length || sensor.includes(sensorGroup(p.sensor))) &&
            (!mount.length || (p.mount !== null && mount.includes(p.mount))) &&
            (!flag("ibis") || p.ibis) &&
            (!flag("4k60") || (p.video4kMaxFps ?? 0) >= 60) &&
            (!flag("flip") || p.articulating) &&
            (!flag("evf") || p.evf) &&
            (!flag("mic") || p.micJack)
          );
        }
        return (
          (!mount.length || p.mounts.some((m) => mount.includes(m))) &&
          (!coverage.length || coverage.includes(p.coverage)) &&
          (!cats.length || p.categories.some((c) => cats.includes(c))) &&
          (maxAperture === null || p.aperture <= maxAperture) &&
          (!focal.length || FOCAL_RANGES.some((r) => focal.includes(r.key) && overlaps(p, r.lo, r.hi))) &&
          ((fMin === null && fMax === null) || overlaps(p, fMin ?? 0, fMax ?? Infinity)) &&
          (!flag("zoom") || p.focalMax > p.focalMin) &&
          (!flag("prime") || p.focalMax === p.focalMin) &&
          (!flag("af") || p.autofocus) &&
          (!flag("ois") || p.stabilized)
        );
      })
      .sort(SORTS[sort].fn);
  }, [items, q, brand, mount, sensor, type, cats, coverage, maxPrice, fromYear, maxAperture, flags, sort, focal, fMin, fMax]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (slug: string) => setPicked((p) => (p.includes(slug) ? p.filter((x) => x !== slug) : p.length >= 4 ? p : [...p, slug]));
  const cur = items[0]?.currency ?? "USD";
  const sym = { USD: "$", GBP: "£", EUR: "€", AUD: "A$", SGD: "S$" }[cur];
  const active =
    [brand, mount, type, sensor, cats, coverage, focal].reduce((n, l) => n + l.length, 0) +
    [maxPrice, fromYear, maxAperture, fMin, fMax].filter((x) => x !== null).length +
    Object.values(flags).filter(Boolean).length;
  const budgets = kind === "camera" ? [500, 800, 1000, 1500, 2000, 3000, 5000] : [300, 500, 800, 1200, 2000, 3000];

  const reset = () => {
    setBrand([]); setMount([]); setSensor([]); setType([]); setCats([]); setCoverage([]); setFocal([]);
    setMaxPrice(null); setFromYear(null); setMaxAperture(null); setFMin(null); setFMax(null); setFlags({}); setQ("");
  };
  const kinds = kind === "camera" ? TYPES : LENS_CATS;
  const kindOn = kind === "camera" ? type : cats;
  const setKind = kind === "camera" ? setType : setCats;
  const flip = (v: string[], set: (v: string[]) => void, x: string) => set(v.includes(x) ? v.filter((y) => y !== x) : [...v, x]);
  // The makers for cameras, the mounts for lenses: what a buyer knows first.
  const [second, secondOn, setSecond, secondName] = kind === "camera" ? ([brands, brand, setBrand, "Brand"] as const) : ([mounts, mount, setMount, "Mount"] as const);
  const priceSteps = kind === "camera" ? [500, 1000, 2000, 3000] : [300, 500, 1200, 2000];
  const noun = (n: number) => `${kind === "camera" ? "camera" : "lens"}${n === 1 ? "" : kind === "camera" ? "s" : "es"}`;

  return (
    <div>
      <MoreRow>
        <div className="deck-row" role="group" aria-label="Type">
          <button type="button" aria-pressed={!kindOn.length} onClick={() => setKind([])} className="type-pill">
            <KindArt kind="all" />
            All
          </button>
          {kinds.map(([v, label]) => (
            <button key={v} type="button" aria-pressed={kindOn.includes(v)} onClick={() => flip(kindOn, setKind, v)} className="type-pill">
              <KindArt kind={v} />
              {label}
            </button>
          ))}
        </div>
      </MoreRow>
      <MoreRow>
        <div className="deck-row deck-second" role="group" aria-label={secondName}>
          {second.map(([v, label]) => (
            <button key={v} type="button" aria-pressed={secondOn.includes(v)} onClick={() => flip([...secondOn], setSecond, v)} className="deck-price">
              {label}
            </button>
          ))}
        </div>
      </MoreRow>
      <div className="deck-bar">
        <label className="deck-search">
          <svg aria-hidden viewBox="0 0 24 24"><path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.5 15.5 20 20" /></svg>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${kind === "camera" ? "cameras" : "lenses"}`} aria-label="Search" className="min-w-0 flex-1 bg-transparent text-base" />
        </label>
        <div className="deck-steps" role="group" aria-label={`Price in ${cur}`}>
          {priceSteps.map((p) => (
            <button key={p} type="button" aria-pressed={maxPrice === p} onClick={() => setMaxPrice(maxPrice === p ? null : p)} className="deck-price">
              Under {sym}{p.toLocaleString("en-US")}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="deck-all"
          aria-haspopup="dialog"
          onClick={() => {
            setFiltersOpen(true);
            sheet.current?.showModal();
          }}
        >
          <svg aria-hidden viewBox="0 0 24 24"><path d="M4 7h10m4 0h2M4 17h2m4 0h10M14 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0ZM6 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0Z" /></svg>
          <span>
            <span className="deck-word">All </span>Filters{active > 0 ? ` (${active})` : ""}
          </span>
        </button>
      </div>
      {/* Everything else: a sheet from the right, from the bottom on a phone. Drawn on the first open. */}
      <dialog ref={sheet} aria-label="All filters" className="deck-sheet" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        {filtersOpen && (
          <div className="deck-panel">
            <div className="deck-top">
              <b className="font-display text-lg">All filters</b>
              {active > 0 && <button type="button" onClick={reset} className="text-sm font-semibold text-accent">Clear all</button>}
            </div>
          {kind === "lens" && <Checks title="Mount" options={mounts} value={mount} set={setMount} />}
          {kind === "lens" && <Checks title="Type" options={LENS_CATS} value={cats} set={setCats} />}
          {kind === "lens" && (
            <div className="flex flex-col gap-2">
              <Checks title="Focal length" options={FOCAL_OPTS} value={focal} set={setFocal} />
              <div className="flex items-center gap-2 text-sm">
                <input type="number" inputMode="numeric" min={1} placeholder="Min mm" aria-label="Focal length from (mm)" value={fMin ?? ""} onChange={(e) => setFMin(Number(e.target.value) > 0 ? Number(e.target.value) : null)} className="w-full rounded-lg border border-line bg-surface px-2 py-1.5" />
                <span className="text-subtle">to</span>
                <input type="number" inputMode="numeric" min={1} placeholder="Max mm" aria-label="Focal length to (mm)" value={fMax ?? ""} onChange={(e) => setFMax(Number(e.target.value) > 0 ? Number(e.target.value) : null)} className="w-full rounded-lg border border-line bg-surface px-2 py-1.5" />
              </div>
            </div>
          )}
          {kind === "camera" && <Checks title="Type" options={TYPES} value={type} set={setType} />}
          {kind === "camera" && <Checks title="Sensor" options={SENSORS} value={sensor} set={setSensor} />}
          <Checks title="Brand" options={brands} value={brand} set={setBrand} />
          {kind === "camera" && <Checks title="Mount" options={mounts} value={mount} set={setMount} />}
          {kind === "lens" && <Checks title="Made for" options={COVERAGE} value={coverage} set={setCoverage} />}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-xs font-bold uppercase tracking-wide text-subtle">Features</legend>
            {kind === "camera" ? (
              <>
                <Toggle label="In-body stabilisation" on={flag("ibis")} set={setFlag("ibis")} />
                <Toggle label="4K at 60p or more" on={flag("4k60")} set={setFlag("4k60")} />
                <Toggle label="Flip or articulating screen" on={flag("flip")} set={setFlag("flip")} />
                <Toggle label="Viewfinder" on={flag("evf")} set={setFlag("evf")} />
                <Toggle label="Mic input" on={flag("mic")} set={setFlag("mic")} />
              </>
            ) : (
              <>
                <Toggle label="Zoom" on={flag("zoom")} set={setFlag("zoom")} />
                <Toggle label="Prime" on={flag("prime")} set={setFlag("prime")} />
                <Toggle label="Autofocus" on={flag("af")} set={setFlag("af")} />
                <Toggle label="Optical stabilisation" on={flag("ois")} set={setFlag("ois")} />
              </>
            )}
            <Toggle label="Weather sealed" on={flag("sealed")} set={setFlag("sealed")} />
            <Toggle label="Still sold new" on={flag("current")} set={setFlag("current")} />
            <Toggle label="Has prices today" on={flag("priced")} set={setFlag("priced")} />
            <Toggle label="Available used" on={flag("used")} set={setFlag("used")} />
          </fieldset>
          {kind === "lens" && (
            <label className="text-sm">
              <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-subtle">Aperture</span>
              <select value={maxAperture ?? ""} onChange={(e) => setMaxAperture(e.target.value ? Number(e.target.value) : null)} className="w-full rounded-lg border border-line bg-surface px-2 py-1.5">
                <option value="">Any</option>
                {[1.2, 1.4, 1.8, 2, 2.8, 4].map((a) => (
                  <option key={a} value={a}>f/{a} or brighter</option>
                ))}
              </select>
            </label>
          )}
          <label className="text-sm">
            <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-subtle">Budget</span>
            <select value={maxPrice ?? ""} onChange={(e) => setMaxPrice(e.target.value ? Number(e.target.value) : null)} className="w-full rounded-lg border border-line bg-surface px-2 py-1.5">
              <option value="">Any price</option>
              {budgets.map((p) => (
                <option key={p} value={p}>Under {sym}{p.toLocaleString("en-US")}</option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-subtle">Announced</span>
            <select value={fromYear ?? ""} onChange={(e) => setFromYear(e.target.value ? Number(e.target.value) : null)} className="w-full rounded-lg border border-line bg-surface px-2 py-1.5">
              <option value="">Any year</option>
              {[2025, 2024, 2023, 2022, 2020, 2018, 2016].map((y) => (
                <option key={y} value={y}>{y} or later</option>
              ))}
            </select>
          </label>
            <div className="deck-done">
              <button type="button" onClick={() => sheet.current?.close()} className="btn-primary w-full">
                Show {shown.length} {noun(shown.length)}
              </button>
            </div>
          </div>
        )}
      </dialog>
      <section>
        <div className="deck-status">
          <p aria-live="polite">
            <b>{shown.length}</b> {noun(shown.length)}
            {active > 0 && <button type="button" onClick={reset} className="ml-3 font-semibold text-accent">Clear filters</button>}
          </p>
          <div className="flex items-center gap-2">
            <WallView />
            <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="deck-sort">
              {(Object.entries(SORTS) as [SortKey, (typeof SORTS)[SortKey]][]).filter(([, s]) => s.kinds.includes(kind)).map(([k, s]) => (
                <option key={k} value={k}>{s.label}</option>
              ))}
            </select>
          </div>
        </div>
        {shown.length === 0 && (
          <p className="card p-6 text-sm text-muted">
            Nothing matches all of these filters. <button type="button" onClick={reset} className="font-semibold text-accent">Clear filters</button>
          </p>
        )}
        <div className="cam-wall">
          {shown.slice(0, page * PAGE).map((p) => (
            <div key={p.slug} className="cam-cell">
              <ProductCard p={p} market={market} />
              <label className="cam-pick">
                <input type="checkbox" checked={picked.includes(p.slug)} onChange={() => pick(p.slug)} aria-label={`Compare ${p.name}`} />
                Compare
              </label>
            </div>
          ))}
        </div>
        {shown.length > page * PAGE && (
          <p className="mt-8 text-center">
            <button type="button" onClick={() => setPage(page + 1)} className="btn-ghost min-h-11 px-6">
              Show {Math.min(PAGE, shown.length - page * PAGE)} more of {shown.length}
            </button>
          </p>
        )}
      </section>
      {picked.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 text-sm">
            <p className="truncate text-muted">
              {picked.map((s) => items.find((c) => c.slug === s)?.shortName).join(" · ")}
              <span className="ml-2 text-subtle">({picked.length}/4)</span>
            </p>
            <div className="flex shrink-0 gap-2">
              <button onClick={() => setPicked([])} className="btn-ghost">Clear</button>
              {picked.length >= 2 ? (
                <Link href={marketPath(market, `/compare?c=${picked.join(",")}`)} className="btn-primary">Compare {picked.length}</Link>
              ) : (
                <span className="btn-ghost opacity-60">Pick one more</span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
