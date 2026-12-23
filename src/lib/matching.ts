// Decides which catalog product (camera body or lens) a retailer listing is,
// or that it is none.
//
// Order of evidence: GTIN (exact), then maker part number, then the title.
// Title matching is where listings go wrong, so it is strict:
//  - the brand (or a sub-brand like Lumix, Pentax, Olympus, Rokinon) must be named;
//  - an alias only counts as a run of whole title words, so it can never be
//    the front of another model ("Z6 II" in "Z6 III", "R5" in "R50", "Z 50"
//    in "Z 50mm");
//  - alias keys drop a leading brand name ("Sony a7C" → "a7C"): the brand is
//    checked on its own, and a brand-prefixed key would otherwise out-span
//    the successor's ("Sony a7C" against "a7C II");
//  - only products whose brand the title names are candidates; then the
//    longest match wins ("a7C" vs "a7C II"), and two different products of
//    the same kind left standing means the listing is refused, not guessed;
//  - a model followed by a generation mark the catalog doesn't have ("R6
//    Mark III" when only the R6 exists) is refused, not read as the older one;
//  - a focal length is not a model number ("Nikon Z 50-250mm" is not the Z 50,
//    "XF 10-24mm" not the XF10), and a prime named before a camera is a lens
//    made for it;
//  - accessories, parts, film bodies and special editions are refused outright;
//  - a combo, a store's accessory bundle or a card thrown in is a bundle
//    (kit: true), never the camera's own price;
//  - a camera named alongside a lens is a kit (for a camera) and never a
//    lens offer; a camera named after "for" ("… for Sony a6400") is only a
//    compatibility note on a lens listing.
// A wrong match puts a wrong price on a page, so every rule here is one-way:
// it can only refuse a listing, never invent one.
import type { Camera, Lens, ProductKind } from "./catalog/schema";
import { refRate, type Currency } from "./markets";
import type { Condition } from "./retailers";

const ROMAN: Record<string, string> = { "1": "i", "2": "ii", "3": "iii", "4": "iv", "5": "v", "6": "vi" };

/**
 * Lowercase, "Mark II"/"Mk2"/"MkII" → "ii", α → a, split on anything but
 * a-z0-9. A decimal stays one word ("2.8" → "28"), so "GM 2.8" can't read
 * as "GM2".
 */
export function tokens(s: string): string[] {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/α/g, "a")
    .replace(/(\d)\.(?=\d)/g, "$1")
    .replace(/\b(?:mark|mk)\.?\s*([1-6]|i{1,3}|iv|vi?)\b/g, (_, n: string) => ` ${ROMAN[n] ?? n}`)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

export const compact = (s: string) => tokens(s).join("");

export const BRAND_WORDS: Record<string, string[]> = {
  sony: ["sony"],
  canon: ["canon"],
  nikon: ["nikon", "nikkor"],
  fujifilm: ["fujifilm", "fuji", "fujinon"],
  panasonic: ["panasonic", "lumix"],
  "om-system": ["om system", "omsystem", "om digital", "olympus", "zuiko"],
  leica: ["leica"],
  ricoh: ["ricoh", "pentax"],
  sigma: ["sigma"],
  meta: ["meta"],
  hasselblad: ["hasselblad"],
  gopro: ["gopro"],
  dji: ["dji"],
  insta360: ["insta360"],
  blackmagic: ["blackmagic"],
  red: ["red"],
  tamron: ["tamron"],
  samyang: ["samyang", "rokinon"],
  viltrox: ["viltrox"],
  tokina: ["tokina"],
  laowa: ["laowa", "venus optics"],
  ttartisan: ["ttartisan", "tt artisan"],
  "7artisans": ["7artisans", "7 artisans"],
  zeiss: ["zeiss"],
  voigtlander: ["voigtlander"],
  sirui: ["sirui"],
  meike: ["meike"],
};

// Lens mount words in titles → catalog mount slug, for third-party lens versions.
const MOUNT_WORDS: [RegExp, string][] = [
  [/\b(sony\s*(fe|e)(\s*-?\s*mount)?|e-mount|e mount|fe mount)\b/, "sony-e"],
  [/\b(canon\s*rf|rf-?mount|rf mount)\b/, "canon-rf"],
  [/\b(canon\s*ef-m|ef-m mount)\b/, "canon-ef-m"],
  [/\b(canon\s*ef(?!-m)(-s)?|ef-?mount|ef mount)\b/, "canon-ef"],
  [/\b(nikon\s*z|z-?mount|z mount)\b/, "nikon-z"],
  [/\b(nikon\s*f|f-?mount|f mount)\b/, "nikon-f"],
  [/\b(fuji(film)?\s*x|x-?mount|x mount)\b/, "fujifilm-x"],
  [/\b(fuji(film)?\s*g|g-?mount|gfx mount)\b/, "fujifilm-g"],
  [/\b(l-?mount|l mount|leica\s*l)\b/, "l-mount"],
  [/\b(micro four thirds|micro 4\/3|m4\/3|mft)\b/, "micro-four-thirds"],
  [/\b(pentax\s*k|k-?mount|k mount)\b/, "pentax-k"],
  [/\b(leica\s*m|m-?mount)\b/, "leica-m"],
];

// Listings that are not a working camera or lens, parts pulled from one
// included. Checked on the lowercased title. Never a bare spec word ("CMOS
// sensor", "LCD display"): real titles list those.
const PARTS =
  /\b(for parts|parts only|not working|(doesn['’]?t|does not|don['’]?t|do not) work(ing|s)?|not functioning|defective|damaged|broken|as[- ]is|repair|replacement|untested|spares|faulty|box only|empty box|dummy|replica|manual only|rental|(image )?sensor (unit|assembly|board)|main ?board|logic board|flex cable|shutter (assembly|unit|block)|(lcd|display|screen) (assembly|module)|(lens|glass) (element|group)|element (glass|group)|parts?|ass['’]?y|assembly|pcb|optical unit|job lot|lot of \d+|(case|charger|cable|pouch) only|mother ?board|lense? unit|stabili[sz]er unit|statue|no functions?|non-?functional|bad (\w+ )?port|screen lcd good)\b|(?<!\b(no|any|without) )\bissue\b/;
// A fault the title names, unless it says there is none ("no faults", "fungus free") or only the box or the finish has it.
const FAULT = /\b(faults?|crack(s|ed)?|damage|fungus|mou?ld|risse?|gesprungen)\b(?![- ]free)/;
const NO_FAULT = /\b(no|any|without|zero|box|packaging|cosmetic|keine?|ohne)\b[\w\s,/&]{0,24}$/;
const faulty = (lower: string) => {
  const at = lower.search(FAULT);
  return at >= 0 && !NO_FAULT.test(lower.slice(0, at));
};
// The same on eBay.de, the EU market's only marketplace: a repair, a spare part, a drone sold alone with no battery or remote.
const PARTS_DE = /\bdefekt|ersatzteil|\breparatur|\bbastler|\bumbau\b|umbau |umgebaut|\bersatzdrohne|\bnur drohne|baugruppe|ohne funktion|nicht entkoppelbar|\bl(e|ie)st nicht/;
// Accessories sold "for" a camera: batteries, grips, cages… (camera listings only).
const CAMERA_ACCESSORY =
  /\b(battery|batteries|charger|grip|cage|strap|case|bag|protector|skin|decal|cover|eyecup|eye cup|body cap|remote|cable|bracket|plate|hot ?shoe|microphone|gimbal|tripod|speedlite|flash unit|memory card|sd card|cfexpress card|motherboard|lcd screen|eyepiece|top handle|handle unit|(lens|media|light|display|filter) mods?|sensor cleaning|lens only|teleconverter|extension tube|viewfinder only|evf only|housing|mount adapter)\b/;
const FOR_PHRASE = /\b(for|fits|compatible with)\s+(the\s+)?(sony|canon|nikon|fuji|fujifilm|panasonic|lumix|olympus|om system|leica|ricoh|pentax|sigma|hasselblad|gopro|dji|insta360|blackmagic|ray-?ban|oakley|meta)\b/;
// Camera accessory makers: their name in a camera listing is the accessory,
// unless something before it says it comes with the camera ("+ SmallRig UV
// Filter"). "PolarPro Magflip Fujifilm X100VI (THE SET ThumbGrip…)".
const ACCESSORY_MAKER = /\b(polarpro|smallrig|tilta|ulanzi|jjc|neewer|kiwifotos|pgytech|freewell|nisi|urth|lensmate|fotodiox|vello|leofoto|peak design|gariz|kase|k&f|telesin|jintu|sea ?frogs|ikelite|aquatech|kondor blue|soonsun|cameron sino)\b/;
// A listing of a product's accessories alone: "… Creator Combo Accessories".
const ACCESSORIES_ONLY = /\baccessor(y|ies)( only| set| pack| lot)?\W*$/;
// An add-on that carries the camera's own name ("Insta360 GO 3S Action Pod", "Fujifilm X100F Tele Conversion Lens TCL-X100 II"):
// refused unless the title said "camera" or "with" first ("GO 3S 4K Action Camera w/ Action Pod").
const ADD_ON = /\b(action pod|quick reader|rope mount|file transmitter|filter set|(conversion|wide[- ]angle) lens|(optical|external|mini) viewfinder|[tw]cl-x\w*|gv-[123]|gt-2|wp-dc\w+|dmw-\w+)\b/;
const SAID_CAMERA = /camera|kamera|\b\d+ ?gb\b/;
// More of them, read on 2026-12-23 ("DJI Osmo Action Neck Mount", "Mint Sony HVL-F20M … Flash for … A6000", "DJI Pocket 2 Do-It-All
// Handle"): refused unless "with", "+", "mit", "without" or "camera" came first ("Insta360 One X2 inkl. Invisible Selfie Stick").
const MOUNTED = /\b(suction cup|(neck|car) mount|quick release|selfie stick|dome port|do-it-all handle|drop-in filter|circular filters?|(fisheye|tele|wide) converter|[ftw]con-\w+|evf-dc\d|hvl-\w+|sb-?\d{3,4}|speedlight|fitment)\b/;
const COMES_WITH = /\bwith(out)?\b|\bw\/|\bin(c|k)l|\band\b|\bmit\b|\bund\b|[+&]/;
// An accessory kit sold alone, whatever it adds up ("NIKON COOLPIX P1000 77MM ULTIMATE HD 64GB ACCESSORY KIT FLASH/LENSES/BACKPACK").
const ACCESSORY_KIT = /\baccessory kit\b/;
const SAYS_BODY = /camera|kamera|\bbody\b|gehäuse|\bkit\b|\bbundle\b|\bset\b|dslr|megapixel|\d ?mp\b|shutter|auslös|actuation/;
// A Zeiss lens for Nikon F ("Carl Zeiss Distagon T* 25mm f/2.8 ZF") is not the Nikon Zf.
const ZEISS_LENS = /^\W*(carl )?zeiss\b/;
// German accessories. "für" (for) names what a thing fits: 27 of the 28 EU camera listings that said it on 2026-12-22 were a cage,
// a dive housing, a leather case or a lens. The nouns count only before "mit", "inkl.", "+", a comma or a dash: what comes after
// them comes with the camera.
const FOR_DE = /(^|\s)(für|fuer|zur)\s(?!brille|einsteiger|anfänger|kinder)/;
const ACCESSORY_DE =
  /(unterwasser|tauch|schutz|uw-)gehäuse|schutzhülle|schutzrahmen|ledertasche|lederhülle|käfig|metallgriff|handgriff|fernbedienung|schnelllade|ladeger[äa]t|ladehub|objektivschutz|telekonverter|weitwinkel-?(konverter|vorsatz)|externer sucher|sucher okular|(?<!ohne )zubehör|(video-|enduro |ersatz)akku|\bakku \d|^(?!.*(kamera|drohne|\bset\b)).*\bakku$|akkupack|makro-?objektiv|flight batterie|(batterie|hochformat|akku)griff|ladecase|tragetasche|funkmikrofon|kamera ?modul/;
const HEAD_END_DE = /\s(mit|inkl\.?|inklusive|und|samt)\s|\s?[+(,|]|\s[-–—]\s/;
const headDe = (lower: string) => {
  const at = lower.search(HEAD_END_DE);
  return at > 0 ? lower.slice(0, at) : lower;
};
// A special or limited edition is a different product, priced apart (Ricoh GR
// IV 30th Anniversary, Hasselblad X2D Earth Explorer, X-Pro2 Graphite
// Edition): refused unless the catalog product's own name says it (Leica M10
// Monochrom, Insta360 ONE RS 1-Inch 360 Edition). "Standard Edition" is the
// base product; "Creator Edition" is a bundle (below). Some never say
// "edition": Leica's Safari and Reporter, Ricoh's HDF (a diffusion filter
// built in), OM System's ASTRO; or say it first ("Leica CL 'Edition Paul Smith'").
const EDITION_WORDS = /\b(monochrome?|anniversary|100 years|commemorative|safari|reporter|hdf|astro|(?<=[‘“"'])edition)\b|\b([a-z0-9-]+) edition\b/g;
// A lens in an edition's paint, or rebuilt for cinema ("Leica M 0.8 Noctilux-M 50mm f/0.95 ASPH Cine Lens"), asks more than the lens.
const LENS_EDITION = /\b(safari|lhsa|m 0\.8)\b/;
const PLAIN_EDITION = new Set(["standard", "creator", "bundle", "international", "us", "usa", "global"]);
// Not the camera alone: a combo, a store's accessory bundle, a creator kit,
// a card or drive thrown in. Never the camera's own price (kit: true, shown as
// "Bundle"). The maker's base pack keeps its price: "Standard Combo".
const STANDARD = /\bstandard[- ](bundle|package|pack|combo|edition|kit)\b/;
const BUNDLE_WORDS = /\b(bundle|combo|package|creators? edition|(creators?|vlog\w*|video|starter|accessor(y|ies)|cleaning) kit)\b/;
const BUNDLE_EXTRAS = /\+\s*\d+\s?(gb|tb)\b|\b(micro ?)?sd(hc|xc)? card\b|\bmemory card\b|\bcfexpress\b|\bssd\b|\bcard reader\b|\b(protection|warranty) pack\b|\bwith (\d+ |essential |premium |pro |deluxe |advanced )accessor(y|ies)\b|\baccessor(y|ies) (bundle|kit|package)\b/;
// A fixed-lens camera has no lens kit: any "kit" is a bundle.
const FIXED_BUNDLE = /\bkit\b/;
// "… with Accessories" is a store's bundle on a new listing, but a used one's
// original box contents ("boxed with accessories", "Mint, with accessories").
const WITH_ACCESSORIES = /\bwith accessor(y|ies)\b/;
const SECOND_HAND = /\b(used|mint|boxed|sealed|condition|excellent|exc\+*|euc|shutter count)\b/;
// "Body + Lens Kit": the word "body" does not make it body only.
const BODY_AND_LENS = /\bbody\s*(\+|&|and|with|w\/)\s*lens\b/;

// Rebuilt for another use: "Sony A7-II FULL SPECTRUM/IR CONVERTED 24.2MP Camera", "BACK-BONE GO PRO H12PRO – MODIFIED HERO12 BLACK".
const CONVERTED = /\bfull[- ]spectrum\b|\bconverted\b|\bmodified\b/;

/** An edition word the title names that the product's own names don't, or null. */
export function otherEdition(lower: string, p: Pick<Matchable, "shortName" | "aliases">): string | null {
  const own = tokens([p.shortName, ...p.aliases].join(" ")).join(" ");
  for (const m of lower.matchAll(EDITION_WORDS)) {
    if (m[2] && PLAIN_EDITION.has(m[2])) continue;
    const word = tokens(m[1] ?? m[2]).join("");
    if (!word || own.split(" ").some((w) => w === word || (word.startsWith("monochrom") && w.startsWith("monochrom")))) continue;
    return m[0];
  }
  return null;
}

/** A camera listing that is more than the camera: a combo, an accessory bundle, a card thrown in. */
export function isBundle(lower: string, fixed: boolean): boolean {
  if (STANDARD.test(lower)) return false;
  return BUNDLE_WORDS.test(lower) || BUNDLE_EXTRAS.test(lower) || (WITH_ACCESSORIES.test(lower) && !SECOND_HAND.test(lower)) || (fixed && FIXED_BUNDLE.test(lower));
}

// Lens accessories name the lens after "for": "Lens hood for Sony FE 24-70mm GM II".
const LENS_ACCESSORY = /\b(hood|cap|caps|filter|case|pouch|collar|tripod foot|adapter|cover|protector|skin|wrap|bag|ring|teleconverter|extender|extension tube)\b[^,()]*\b(for|fits|compatible with)\b/;
// …or after the lens ("Canon EF 24-70mm f/2.8L II USM Lens Hood EW-88C"),
// unless something before it says it comes with the lens ("w/ hood & caps").
const LENS_PART = /\b(lens hood|hood only|(lens|front|rear) caps?|tripod (mount )?ring|tripod (collar|foot))\b/;
// An accessory named first, then the product it fits after a dash or colon:
// "NiSi JetMag Pro … Magnetic Filter Kit - Sony FE 14mm f/1.8 GM".
const ACCESSORY_BEFORE_DASH = /^[^-–—:|]*\b(filters?|filter (kit|holder|system)|nd|cpl|polari[sz]er|holder|hood|lens caps?|case|pouch|step[- ]up|cage|grip|battery|charger|strap|protector)\b[^-–—:|]*\s[-–—:|]\s/;
const INCLUDED = /\bwith\b|\bw\/|\bincl|\band\b|[+&]/;
// Film bodies share names with digital ones (Olympus OM-1, Canon EOS 5).
const FILM = /\b(film|35mm slr|slr film|half[- ]frame|leicaflex|f\.\s?zuiko|auto-[stw])\b/;
// So do the Leica CL (the one of 1973 is a rangefinder by Leitz and Minolta, its lens a Summicron-C; an eBay.de title of only "Leica
// CL" was that one too, at €505) and the Olympus PEN F ("Olympus Pen F 150mm f/4" is a lens for the film one). The Lumix L10 of
// 2007 was a DSLR sold with a 14-50mm; the one of 2026 has a fixed lens.
const OLDER_FILM = /^\s*leica cl\s*$|\bleica cl\b.*\b(rangefinder|messsucher\w*|leitz|summicron[- ]c|minolta)\b|\b(leitz|summicron[- ]c)\b.*\bleica cl\b|\bpen[- ]?f \d{2,3} ?mm f[\/ ]?\d/;
const OLDER_L10 = /\bl10\b.*\b14-(45|50) ?mm\b/;
const olderNamesake = (lower: string) => OLDER_L10.test(lower) || (OLDER_FILM.test(lower) && !/digital|mirrorless|\bkit\b/.test(lower));
// A zoom or prime named next to an interchangeable-lens body means a kit,
// its lens prefix glued on or not ("with XC15-45mm", "RF-S18-45mm").
const KIT = /\bkit\b|\bbundle\b|\bw\/\s*\d|\bwith\s+(an?\s+)?([\w-]+\s+){0,3}[a-z-]*\d{2,3}(-\d{2,3})?\s*mm|\b[a-z]{0,4}-?\d{2,3}-\d{2,3}\s*mm\b|\blens(es)? (kit|bundle)\b/;
const BODY_ONLY = /\bbody( only)?\b/;
// "Body" cancels KIT ("body only, fits 24-70mm"), but not a lens added with "+".
const KIT_PLUS = /\+\s*(\w+\s+)?[a-z-]*\d{2,3}(-\d{2,3})?\s*mm/;

// ---- drones and camera glasses (DECISIONS.md, "Drones and smart glasses")
// Their titles carry what comes in the box ("with DJI RC-N3 Remote", "Fly
// More Combo (3 batteries)", "with Charging Case"), so the accessory rules
// read only the title's HEAD, before "with", "+", "(", a comma, " - " or
// "combo", as /accessories does: "DJI Mini 4 Pro Intelligent Flight Battery"
// is a battery, "DJI Mini 4 Pro with RC 2" is the drone.
const GADGET_HEAD_END = /\s(?:with|w\/|incl\.?|including|plus)\s|\s?[+(（,]|\s[-–—|]\s|\b(?:fly more |creator |smart )?combo\b/;
const gadgetHead = (lower: string) => {
  const at = lower.search(GADGET_HEAD_END);
  return at >= 0 ? lower.slice(0, at) : lower;
};
// A drone's parts, services and add-ons named in the head.
const DRONE_PART =
  /\b(propellers?|props|batter(y|ies)|charg(er|ers|ing)|filters?|nd ?\d+|cases?|bags?|backpacks?|guards?|landing (gear|pad)|lanyard|stickers?|skins?|covers?|caps?|spare|parts?|motors?|shells?|holders?|mounts?|adapters?|cables?|controllers?|remotes?|rc-n\d|goggles|care|refresh|insurance|plan|protection|screen protector|straps?|transceiver|lens(es)?|fly more kit|accessor(y|ies)|class|course|training|cinessd|ssd|monitor|crystalsky|reader|hub|module|arms?|gimbal (cover|lock|protector|clamp)|vision (center|sensor)|decals?|collection|sets?|polarpro|freewell|pgytech|sunnylife|startrc|skyreat|dongle|batterie)\b/;
// The remote alone, the drones it flies named after it: "DJI RC 2, Remote Controller for Air 3/Mini 4 Pro".
const CONTROLLER_FOR = /\bcontrollers? for\b/;
// What makes a drone listing more than the base pack: a combo or a bundle,
// the pro screen remote, or extras added after the head. The base pack is
// the drone with its standard remote (RC-N, RC 2) or the drone alone.
const DRONE_BUNDLE = /\b(fly more|combo|creator|bundle|kit|rc pro)\b/;
const DRONE_EXTRAS = /\b(case|bag|backpack|(micro)?sd(xc)?|memory|\d+ ?gb|batter(y|ies)|charg\w*|filters?|nd|care|plan|protection|landing pad|lens|propellers?|guards?|hub|light|insurance|accessor\w*)\b/;
const DRONE_VARIANT = /^(?:cine|classic|enterprise|thermal|multispectral|t|e|m)$/;
const STANDARD_PACK = /\bstandard (bundle|package|pack)\b/;
// Camera glasses' parts and add-ons named in the head.
const GLASSES_PART = /\b(case|cases|charger|charging|cable|prescription|nose ?pads?|straps?|cords?|cleaning|cloth|protectors?|covers?|holders?|stand|clip-?on|chains?|skins?|stickers?|lens(es)? (only|replacement|inserts?)|(wayfarer|skyler|headliner) lens(es)?|temple|arms?)\b/;
/** The generation a title names ("Gen 2", "(Gen 2)", "2nd Gen", "Gen2"), or null. */
export function titleGeneration(lower: string): number | null {
  const m = /\bgen(?:eration)?\.?\s*(\d)\b|\b(\d)(?:st|nd|rd|th)[- ]?gen(?:eration)?\b/.exec(lower);
  return m ? Number(m[1] ?? m[2]) : null;
}

/** What the matcher needs from a camera or a lens. */
export type Matchable = {
  kind: ProductKind;
  slug: string;
  brand: string;
  shortName: string;
  aliases: string[];
  modelCodes: string[];
  gtins: string[];
  launchPriceUsd: number | null;
  launchPrices?: Partial<Record<Exclude<Currency, "USD">, number>>;
  /** Cameras: interchangeable-lens body (kits possible). */
  interchangeable: boolean;
  /** Lenses: the mounts it is made for. */
  mounts: string[];
  /** Cameras: the catalog type (drones and camera glasses have their own rules). */
  type?: Camera["type"];
  /**
   * Camera glasses sold in generations under one name (Ray-Ban Meta, Gen 1
   * and Gen 2): this one's number, and its siblings' slugs. A listing must
   * name its generation, and names the sibling it is.
   */
  generation?: number;
  siblings?: string[];
};

export const cameraMatchable = (c: Camera): Matchable => ({
  kind: "camera",
  slug: c.slug,
  brand: c.brand,
  shortName: c.shortName,
  aliases: c.aliases,
  modelCodes: c.modelCodes,
  gtins: c.gtins,
  launchPriceUsd: c.launchPriceUsd,
  launchPrices: c.launchPrices,
  interchangeable: c.mount !== null,
  mounts: c.mount ? [c.mount] : [],
  type: c.type,
  ...(c.type === "smart-glasses" && (c.predecessor || c.successor)
    ? { generation: Number(/\bGen (\d)\b/i.exec(c.name)?.[1] ?? 1), siblings: [c.predecessor, c.successor].filter((x): x is string => x !== null) }
    : {}),
});

export const lensMatchable = (l: Lens): Matchable => ({
  kind: "lens",
  slug: l.slug,
  brand: l.brand,
  shortName: l.shortName,
  aliases: l.aliases,
  modelCodes: l.modelCodes,
  gtins: l.gtins,
  launchPriceUsd: l.launchPriceUsd,
  launchPrices: l.launchPrices,
  interchangeable: false,
  mounts: l.mounts,
});

export type CatalogIndex = {
  byGtin: Map<string, Matchable>;
  byModelCode: Map<string, Matchable>;
  aliases: Map<string, Matchable[]>; // compacted alias → products (one, unless the catalog has a clash)
  bySlug: Map<string, Matchable>;
};

const MAX_ALIAS_TOKENS = 12;

// Model names that are an everyday word once the brand is dropped ("OM
// SYSTEM PEN" → "pen", "GoPro MAX" → "max"). Stripped, the key would match
// every Olympus PEN E-PL or "Pen" in a title; kept whole, it needs the brand
// right before it.
const WORD_MODELS = new Set(["pen", "max", "flip", "neo"]); // "DJI Flip", "DJI Neo": a bare "flip" or "neo" is in other titles

/**
 * The keys a product's names are matched under: each alias, model code and
 * short name as joined title words, minus any leading brand words. Used by
 * the index and by catalog:check, so both see the same clashes.
 */
export function aliasKeys(p: Pick<Matchable, "brand" | "aliases" | "modelCodes" | "shortName">): string[] {
  const brandTokens = (BRAND_WORDS[p.brand] ?? [p.brand]).map(tokens);
  const keys = new Set<string>();
  for (const name of [...p.aliases, ...p.modelCodes, p.shortName]) {
    const whole = tokens(name);
    let t = whole;
    for (let b = brandTokens.find((bt) => bt.length < t.length && bt.every((w, i) => t[i] === w)); b; b = brandTokens.find((bt) => bt.length < t.length && bt.every((w, i) => t[i] === w))) t = t.slice(b.length);
    if (t.length === 1 && WORD_MODELS.has(t[0])) {
      if (t === whole) continue; // the bare word (a shortName "PEN") is no evidence at all
      t = whole;
    }
    const key = t.join("");
    if (key.length >= 2) keys.add(key);
  }
  return [...keys];
}

export function buildIndex(cameras: Camera[], lenses: Lens[] = []): CatalogIndex {
  const byGtin = new Map<string, Matchable>();
  const byModelCode = new Map<string, Matchable>();
  const aliases = new Map<string, Matchable[]>();
  const bySlug = new Map<string, Matchable>();
  for (const p of [...cameras.map(cameraMatchable), ...lenses.map(lensMatchable)]) {
    bySlug.set(p.slug, p);
    for (const g of p.gtins) byGtin.set(normalizeGtin(g), p);
    for (const m of p.modelCodes) byModelCode.set(compact(m), p);
    for (const key of aliasKeys(p)) aliases.set(key, [...(aliases.get(key) ?? []), p]);
  }
  return { byGtin, byModelCode, aliases, bySlug };
}

/** UPC-A (12) and EAN-13 with a leading 0 are the same product. */
export function normalizeGtin(g: string): string {
  return g.replace(/\D/g, "").replace(/^0+/, "");
}

export type Listing = { title: string; gtin?: string | null; mpn?: string | null };
export type MatchVia = "gtin" | "mpn" | "title";
export type MatchResult =
  | { product: Matchable; kind: ProductKind; via: MatchVia; kit: boolean; mount: string | null }
  | { product: null; reason: string };

function brandNamed(p: Matchable, words: string[], compactTitle: string): boolean {
  const names = BRAND_WORDS[p.brand] ?? [p.brand];
  return names.some((n) => {
    const c = compact(n);
    return c.length >= 5 ? compactTitle.includes(c) : words.includes(c);
  });
}

/** The lens mount a title names, if it names exactly one. */
export function mountInTitle(lower: string): string | null {
  const found = new Set(MOUNT_WORDS.filter(([re]) => re.test(lower)).map(([, m]) => m));
  return found.size === 1 ? [...found][0] : null;
}

type Hit = { p: Matchable; from: number; to: number };

// A word right after a model name that makes it a different model: a
// generation ("ii", "Mark 3" → "iii") or, for bodies, a variant letter.
const GENERATION = /^(?:ii|iii|iv|v|vi|vii|viii|ix)$/;
// A digit with a letter or two is a newer model too ("Osmo Pocket 4P" after
// "Osmo Pocket"), but not a video resolution ("R5 8K", "a7 IV 4K"). The
// Insta360 X4 Air is a smaller, cheaper camera than the X4.
const BODY_VARIANT = /^(?:\d|\d(?!k$)[a-z]{1,2}|s|r|c|pro|plus|max|mini|lite|ultra|se|air)$/;

function aliasHits(words: string[], index: CatalogIndex): Hit[] {
  const found = new Map<string, Hit>();
  for (let i = 0; i < words.length; i++) {
    let key = "";
    for (let j = i; j < Math.min(words.length, i + MAX_ALIAS_TOKENS); j++) {
      key += words[j];
      for (const p of index.aliases.get(key) ?? []) {
        const prev = found.get(p.slug);
        if (!prev || prev.to - prev.from < j - i) found.set(p.slug, { p, from: i, to: j });
      }
    }
  }
  const hits = [...found.values()];
  // A match lying inside another product's longer match is not evidence ("a7c" inside "a7c ii").
  return hits.filter((h) => !hits.some((o) => o !== h && o.to - o.from > h.to - h.from && o.from <= h.from && o.to >= h.to));
}

// A focal length or a zoom range as a title writes it ("50-250mm", "28 mm"),
// the "mm" left out before an aperture ("Nikon Z 70-200 F2.8 S").
const FOCAL_LENGTH = /(?<!\d)\d{1,3}(?:\.\d)?(?:(?:\s?[-–]\s?\d{2,3}(?:\.\d)?)?\s?mm\b|\s?[-–]\s?\d{2,3}(?=\s?f\/?\d))/gi;

/**
 * Is the camera's name only ever the front of a focal length here? "Nikon Z
 * 50-250mm" is not the Z 50, "XF 10-24mm" not the XF10. A name with a number
 * of its own before it is one ("Leica Q3 43 mm").
 */
function onlyFocalLength(title: string, words: string[], p: Matchable): boolean {
  const focal = new Set<number>();
  for (const m of title.matchAll(FOCAL_LENGTH)) {
    const before = title.slice(0, m.index);
    focal.add(tokens(before).length - (/[a-z0-9]$/i.test(before) ? 1 : 0));
  }
  if (!focal.size) return false;
  const keys = new Set(aliasKeys(p));
  let read = false;
  for (let i = 0; i < words.length; i++) {
    let key = "";
    for (let j = i; j < Math.min(words.length, i + MAX_ALIAS_TOKENS); j++) {
      const model = key + words[j].replace(/\d+$/, "");
      key += words[j];
      if (!keys.has(key)) continue;
      if (!focal.has(j) || /\d/.test(model)) return false;
      read = true;
    }
  }
  return read;
}

// "CANON EOS-M Mirrorless FIT 60 300mm … lens", "Canon EOS fit 135mm f3.5".
const MADE_TO_FIT = /\bfit \d{2,3}([ -]\d{2,3})? ?mm\b/;

/**
 * A lens whose title names the camera it fits after it: "Samyang 12mm f/2.0
 * NCS CS Lens … Sony E-Mount Black A6000". Only a prime, and only when nothing
 * says camera: a zoom named first is often a pawn shop's kit ("Canon Rfs
 * 18-55mm Lens 80D Black").
 */
function lensBeforeCamera(lower: string, words: string[], from: number): boolean {
  if (SAYS_BODY.test(lower)) return false;
  const before = words.slice(0, from);
  const prime = before.some((w, i) => /^\d{2,3}mm$/.test(w) && !/^\d+$/.test(before[i - 1] ?? ""));
  return prime && before.some((w) => /^f\d*$|lens$|lense$|objektiv$/.test(w));
}

/**
 * A thing sold for a lens, the lens named after "for": "49mm ULTRA WIDE ANGLE
 * MACRO HD 16K LENS FOR Sony FE 50mm f/1.8 Lens", "Professional Kit for Sony
 * FE 12-24mm f/2.8 GM Lens", "Sony Ultra Wide Converter For SEL16F28". Not
 * "SIGMA for SONY 105mm f/1.4": there the lens' own maker comes first.
 */
function madeForLens(before: string[], p: Matchable): boolean {
  const at = Math.max(before.lastIndexOf("for"), before.lastIndexOf("fits"));
  if (at < 0 || before.length - at > 3) return false;
  const thing = before.slice(0, at);
  return thing.at(-1) === "kit" || thing.some((w) => w === "converter" || w === "conversion") || !brandNamed(p, thing, thing.join(""));
}

export function matchListing(listing: Listing, index: CatalogIndex, want?: ProductKind): MatchResult {
  const lower = listing.title.toLowerCase();
  if (PARTS.test(lower) || PARTS_DE.test(lower) || faulty(lower)) return { product: null, reason: "parts/broken" };
  if (FILM.test(lower)) return { product: null, reason: "film camera" };
  if (olderNamesake(lower)) return { product: null, reason: "an older camera of the same name" };

  const finish = (p: Matchable, via: MatchVia): MatchResult => {
    if (ACCESSORY_BEFORE_DASH.test(lower)) return { product: null, reason: "accessory named before the product" };
    if (want && p.kind !== want) return { product: null, reason: `is a ${p.kind}` };
    if (p.kind === "camera") {
      const ed = otherEdition(lower, p);
      if (ed) return { product: null, reason: `"${ed}": an edition we don't list` };
    }
    if (p.kind === "camera" && CONVERTED.test(lower)) return { product: null, reason: "a converted camera" };
    if (p.kind === "camera" && (FOR_DE.test(lower) || ACCESSORY_DE.test(headDe(lower)))) return { product: null, reason: "German accessory" };
    if (p.kind === "camera" && (p.type === "drone" || p.type === "smart-glasses")) {
      const head = gadgetHead(lower);
      if (FOR_PHRASE.test(lower) || CAMERA_ACCESSORY.test(head)) return { product: null, reason: "accessory/part" };
      if (p.type === "drone") {
        if (DRONE_PART.test(head) || CONTROLLER_FOR.test(lower)) return { product: null, reason: "drone part or add-on" };
        const bundle = !STANDARD_PACK.test(lower) && (DRONE_BUNDLE.test(lower) || DRONE_EXTRAS.test(lower.slice(head.length)));
        return { product: p, kind: "camera", via, kit: bundle, mount: null };
      }
      if (GLASSES_PART.test(head)) return { product: null, reason: "glasses part or add-on" };
      return { product: p, kind: "camera", via, kit: false, mount: null };
    }
    if (p.kind === "camera") {
      if (CAMERA_ACCESSORY.test(lower)) return { product: null, reason: "accessory/part" };
      if (FOR_PHRASE.test(lower)) return { product: null, reason: "accessory phrasing" };
      const maker = ACCESSORY_MAKER.exec(lower);
      if (maker && !INCLUDED.test(lower.slice(0, maker.index))) return { product: null, reason: "accessory maker" };
      if (ZEISS_LENS.test(lower)) return { product: null, reason: "a Zeiss lens" };
      const addOn = ADD_ON.exec(lower);
      const before = lower.slice(0, addOn?.index ?? 0);
      if (addOn && !INCLUDED.test(before) && !SAID_CAMERA.test(before)) return { product: null, reason: "add-on" };
      const mounted = lower.search(MOUNTED);
      if (mounted >= 0 && !COMES_WITH.test(lower.slice(0, mounted)) && !SAID_CAMERA.test(lower.slice(0, mounted))) return { product: null, reason: "add-on" };
      const loose = lower.search(ACCESSORY_KIT);
      if (loose >= 0 && !COMES_WITH.test(lower.slice(0, loose)) && !SAYS_BODY.test(lower.slice(0, loose))) return { product: null, reason: "accessories only" };
      const only = ACCESSORIES_ONLY.exec(lower);
      if (only && !INCLUDED.test(lower.slice(0, only.index))) return { product: null, reason: "accessories only" };
      const bundle = isBundle(lower, !p.interchangeable);
      const kit = p.interchangeable ? KIT_PLUS.test(lower) || BODY_AND_LENS.test(lower) || (KIT.test(lower) && !BODY_ONLY.test(lower)) || bundle : bundle;
      return { product: p, kind: "camera", via, kit, mount: p.mounts[0] ?? null };
    }
    if (LENS_ACCESSORY.test(lower)) return { product: null, reason: "lens accessory" };
    const part = LENS_PART.exec(lower);
    if (part && !INCLUDED.test(lower.slice(0, part.index))) return { product: null, reason: "lens accessory" };
    const edition = LENS_EDITION.exec(lower);
    if (edition) return { product: null, reason: `"${edition[1]}": an edition we don't list` };
    const named = mountInTitle(lower);
    if (named && !p.mounts.includes(named)) return { product: null, reason: `mount ${named} is not a version of this lens` };
    return { product: p, kind: "lens", via, kit: false, mount: named ?? (p.mounts.length === 1 ? p.mounts[0] : null) };
  };

  if (listing.gtin) {
    const p = index.byGtin.get(normalizeGtin(listing.gtin));
    if (p) return finish(p, "gtin");
  }
  const words = tokens(listing.title);
  const title = words.join("");
  if (listing.mpn) {
    // Dealers append a colour or region: "ILCE-7M4/B", "ILCE-7M4/B BODY".
    // Part numbers aren't unique across makers (Nikon's are bare 4-5 digit
    // numbers), so the title must still name the brand.
    const p = index.byModelCode.get(compact(listing.mpn)) ?? index.byModelCode.get(compact(listing.mpn.split("/")[0]));
    if (p && brandNamed(p, words, title)) return finish(p, "mpn");
  }

  let hits = aliasHits(words, index);
  // "… for Sony a6400": a camera named after "for/fits" is a compatibility note.
  hits = hits.filter((h) => !(h.p.kind === "camera" && words.slice(Math.max(0, h.from - 2), h.from).some((w) => w === "for" || w === "fits")));
  if (!hits.length) return { product: null, reason: "no alias" };
  // A model code stands in for the brand only when it is distinctive: a short
  // one ("S-S20" → "ss20", Panasonic's 20mm) is also a QED speaker switch.
  hits = hits.filter((h) => brandNamed(h.p, words, title) || h.p.modelCodes.some((m) => compact(m).length >= 6 && title.includes(compact(m))));
  if (!hits.length) return { product: null, reason: "brand not named" };
  const cams = hits.filter((h) => h.p.kind === "camera");
  const lenses = hits.filter((h) => h.p.kind === "lens");

  let pick: Hit[];
  if (cams.length && lenses.length) {
    // A body named with a lens: a kit. Never a price for the lens alone.
    if (want === "lens") return { product: null, reason: "camera kit" };
    pick = cams;
  } else {
    pick = cams.length ? cams : lenses;
  }
  if (pick.length > 1) return { product: null, reason: `ambiguous: ${pick.map((h) => h.p.slug).join(", ")}` };
  let p = pick[0].p;
  if (p.generation !== undefined) {
    // Gen 1 and Gen 2 share a name and frame styles: only the title's own "Gen N" tells them apart.
    const g = titleGeneration(lower);
    if (g === null) return { product: null, reason: "generation not named" };
    if (g !== p.generation) {
      const sib = (p.siblings ?? []).map((x) => index.bySlug.get(x)).find((x) => x?.generation === g);
      if (!sib) return { product: null, reason: `generation ${g}: a model we don't list` };
      p = sib;
    }
  }
  // Panasonic named bodies DMC-… until 2016 and DC-… since: "Lumix DMC-L10"
  // (2007) is not the Lumix L10 (2026).
  if (p.brand === "panasonic" && words[pick[0].from - 1] === "dmc" && !p.modelCodes.some((m) => compact(m).startsWith("dmc"))) return { product: null, reason: "DMC- model: an older Panasonic" };
  const next = words[pick[0].to + 1] ?? "";
  if (p.kind === "camera" && want !== "lens") {
    if (onlyFocalLength(listing.title, words, p) || MADE_TO_FIT.test(lower) || lensBeforeCamera(lower, words, pick[0].from)) return { product: null, reason: "a lens, not the camera" };
    // "Gopro Max Lens Black": a fixed-lens camera's lens alone.
    if (!p.interchangeable && /^lens(es)?$/.test(next)) return { product: null, reason: "accessory/part" };
  }
  if (p.kind === "lens" && want !== "camera" && madeForLens(words.slice(0, pick[0].from), p)) return { product: null, reason: "lens accessory" };
  // "Mavic 3 Pro Cine", "Mavic 3 Classic", "Mavic 3 Enterprise": other drones, priced far apart.
  if (p.type === "drone" && DRONE_VARIANT.test(next)) return { product: null, reason: `"${next}" after the name: a model we don't list` };
  if (GENERATION.test(next) || (p.kind === "camera" && BODY_VARIANT.test(next) && words[pick[0].to + 2] !== "mount")) return { product: null, reason: `"${next}" after the name: a model we don't list` };
  const r = finish(p, "title");
  if (r.product && r.kind === "camera" && lenses.length) return { ...r, kit: true };
  return r;
}

/**
 * The launch price in `currency`, for sanity floors only (never shown): the
 * market's own if we have it, else the US one, else any other market's, at
 * reference rates.
 */
export function launchIn(p: Pick<Matchable, "launchPriceUsd" | "launchPrices">, currency: Currency): number | null {
  const own = currency === "USD" ? p.launchPriceUsd : p.launchPrices?.[currency];
  if (own) return own;
  const [from, v] = p.launchPriceUsd ? ["USD", p.launchPriceUsd] : (Object.entries(p.launchPrices ?? {})[0] ?? []);
  return v ? (v / refRate(from as Currency)) * refRate(currency) : null;
}

/**
 * Last line of defence against a mismatched listing: a price far below what
 * the product has ever sold for is a part, a scam or a different product.
 * Floors are a share of the launch price in the listing's currency
 * (`launchIn`). With no launch price at all there is nothing to hold a price
 * against, and a hood or a top handle titled with the product's name would
 * pass: then only a GTIN or part-number match is trusted, over a token floor.
 */
export function plausiblePrice(p: Pick<Matchable, "launchPriceUsd" | "launchPrices">, condition: Condition, price: number, currency: Currency = "USD", via: MatchVia = "title"): boolean {
  const launch = launchIn(p, currency);
  if (!launch) return via !== "title" && price > 30 * refRate(currency);
  const floor = condition === "new" ? 0.4 : 0.12;
  return price >= launch * floor && price <= launch * 2.5;
}

// The lowest honest share of the launch price for a used camera, by its age in years. A day under it is a cage, a battery or a
// conversion lens read as the camera: refused above since 2026-12-22, but kept by the price history of the days before, where it
// set the "typical used price" for 90 days (a DJI Osmo Action 6 at €55.99). Checked that day on every used listing left: the
// lowest under four years old asked 36%. Cameras only: kit lenses really do sell this low.
const USED_FLOOR_BY_AGE: [years: number, share: number][] = [[4, 0.33], [6, 0.29], [8, 0.17]];
const YEAR_MS = 365.25 * 86400_000;

/** Whether a used price (minor units) seen on `day` can be this camera's. */
export function plausibleUsedDay(p: Pick<Camera, "announced" | "launchPriceUsd" | "launchPrices">, day: string, minor: number, currency: Currency): boolean {
  const launch = launchIn(p, currency);
  const age = (Date.parse(day) - Date.parse(p.announced)) / YEAR_MS;
  const share = USED_FLOOR_BY_AGE.find(([years]) => age < years)?.[1];
  return !launch || !share || minor / 100 >= launch * share;
}

// ---------------------------------------------------------------- kit lenses

// A lens as a kit title names it: optional prefix words ("RF-S", "NIKKOR Z
// DX", "M.Zuiko Digital ED"), the focal length or range, the aperture, then
// designators ("IS STM", "OSS", "G", "WR"). Built for the text, not for
// matching: what the listing calls its lens, cleaned.
const NOT_PREFIX = "(?!(?:II|III|IV|VI|KIT|BODY|AND|WITH|W|PLUS|BONUS|BLACK|SILVER|CAMERA|MIRRORLESS|DSLR|DIGITAL CAMERA)\\b)";
const LENS_NAME = new RegExp(
  `(?:\\b${NOT_PREFIX}(?:[A-Z]{1,6}(?:-[A-Z]{1,2})?|NIKKOR|Nikkor|M\\.\\s?Zuiko|M\\.ZUIKO|Zuiko|ZUIKO|Digital|DIGITAL|ED|Lumix|LUMIX|Vario|Fujinon|FUJINON)\\s+){0,3}` +
    `(?:[A-Z]{1,4}(?:-[A-Z])?)?\\d{1,3}(?:\\.\\d)?(?:\\s?-\\s?\\d{1,3}(?:\\.\\d)?)?\\s?[mM]{2}(?![a-eg-zA-EG-Z])` +
    `(?:\\s*(?:[fF]\\/?|1:)\\s?\\d{1,2}(?:\\.\\d{1,2})?(?:\\s?-\\s?\\d{1,2}(?:\\.\\d{1,2})?)?)?` +
    `(?:\\s+${NOT_PREFIX}(?:[A-Z]{1,4}|II|III|IV|Macro|MACRO|OSS|STM|USM|VR|WR|OIS|ASPH\\.?|Power|POWER|PZ|LM|DN|DG|DC|HSM|Di|VXD|RXD|IS|G|GM|S|L|R|Pro|PRO|IF|AF-S|AF-P|DX|Master|MASTER|Lens|LENS)\\b)*`,
  "g",
);

/** Every lens a kit title names with a focal length, as it names them ("RF-S 18-45mm f/4.5-6.3 IS STM"). */
export function kitLensNames(title: string): string[] {
  return [...title.matchAll(LENS_NAME)].map((m) => m[0].replace(/\s+/g, " ").replace(/\s+(lens|kit)$/i, "").trim()).filter((s) => /\d\s?mm/i.test(s));
}

type KitLensCatalog = { slug: string; brand: string; mounts: string[]; specs: { focalMinMm: number; focalMaxMm: number; apertureMax: number; apertureMaxTele: number | null } };

/**
 * The catalog lens in a camera kit, and the lens as the listing names it.
 * `kitLensName` is filled whenever the title gives a focal length (several
 * joined with " + "). `kitLens` only when exactly one catalog lens for the
 * camera's mount fits: by alias (its brand named, or the camera's maker),
 * else by focal range and, when the title gives one, aperture, among the
 * camera maker's lenses (or the lens maker the title names). A twin-lens kit,
 * or two lenses that fit, gives no slug: refused, never guessed.
 */
export function kitLensOf(title: string, index: CatalogIndex, lenses: KitLensCatalog[], camera: Pick<Matchable, "brand" | "mounts">): { kitLens: string | null; kitLensName: string | null } {
  const names = kitLensNames(title);
  const kitLensName = names.length ? names.join(" + ").slice(0, 120) : null;
  const mount = camera.mounts[0];
  if (!mount) return { kitLens: null, kitLensName };
  const words = tokens(title);
  const joined = words.join("");
  const lensHits = aliasHits(words, index).filter((h) => h.p.kind === "lens" && h.p.mounts.includes(mount) && (h.p.brand === camera.brand || brandNamed(h.p, words, joined)));
  const bySlug = new Set(lensHits.map((h) => h.p.slug));
  if (bySlug.size === 1 && names.length <= 1) return { kitLens: [...bySlug][0], kitLensName };
  if (bySlug.size > 1 || names.length !== 1) return { kitLens: null, kitLensName };
  // By focal range among the mount's lenses of the camera maker (or the named lens maker).
  const m = names[0].match(/(\d{1,3}(?:\.\d)?)(?:\s?-\s?(\d{1,3}(?:\.\d)?))?\s?mm(?:\s*(?:f\/?|1:)\s?(\d{1,2}(?:\.\d{1,2})?)(?:\s?-\s?(\d{1,2}(?:\.\d{1,2})?))?)?/i);
  if (!m) return { kitLens: null, kitLensName };
  const lo = Number(m[1]);
  const hi = m[2] ? Number(m[2]) : lo;
  const f1 = m[3] ? Number(m[3]) : null;
  const f2 = m[4] ? Number(m[4]) : null;
  const named = Object.entries(BRAND_WORDS).find(([b, ws]) => b !== camera.brand && ws.some((w) => (compact(w).length >= 5 ? joined.includes(compact(w)) : words.includes(compact(w)))) && lenses.some((l) => l.brand === b && l.mounts.includes(mount)));
  const brand = named?.[0] ?? camera.brand;
  const fits = lenses.filter(
    (l) =>
      l.brand === brand &&
      l.mounts.includes(mount) &&
      l.specs.focalMinMm === lo &&
      l.specs.focalMaxMm === hi &&
      (f1 === null || l.specs.apertureMax === f1) &&
      (f2 === null || (l.specs.apertureMaxTele ?? l.specs.apertureMax) === f2),
  );
  return { kitLens: fits.length === 1 ? fits[0].slug : null, kitLensName };
}
