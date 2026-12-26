import assert from "node:assert/strict";
import { test } from "node:test";
import { readCameraFiles, readLensFiles } from "../src/lib/catalog/load";
import { buildIndex, compact, launchIn, matchListing, mountInTitle, plausiblePrice, plausibleUsedDay } from "../src/lib/matching";
import { CAMERAS, LENSES, cam, lensFix } from "./fixtures";

const index = buildIndex(CAMERAS, LENSES);
const slug = (title: string, extra: { gtin?: string; mpn?: string } = {}, want?: "camera" | "lens") => {
  const m = matchListing({ title, ...extra }, index, want);
  return m.product ? m.product.slug : null;
};

test("compact folds Mark/Mk spellings and α", () => {
  assert.equal(compact("Canon EOS R6 Mark II"), compact("canon eos r6 ii"));
  assert.equal(compact("R6 Mk2"), "r6ii");
  assert.equal(compact("Sony α7 IV"), "sonya7iv");
});

test("numbered generations never collide", () => {
  assert.equal(slug("Sony Alpha a7 IV Mirrorless Digital Camera Body"), "sony-a7-iv");
  assert.equal(slug("Sony a7 III Full Frame Mirrorless Camera Body"), "sony-a7-iii");
  assert.equal(slug("Nikon Z6III Mirrorless Camera Body"), "nikon-z6-iii");
  assert.equal(slug("Nikon Z 6II body only"), "nikon-z6-ii");
  assert.equal(slug("Fujifilm X100VI Digital Camera Silver"), "fujifilm-x100vi");
  assert.equal(slug("Fujifilm X100V Digital Camera Black"), "fujifilm-x100v");
});

test("a letter suffix is a different camera", () => {
  assert.equal(slug("Sony a7R IV Mirrorless Camera"), "sony-a7r-iv");
  assert.equal(slug("Sony a7CR Mirrorless Camera Silver"), "sony-a7cr");
  assert.equal(slug("Sony a7C II Mirrorless Camera Body"), "sony-a7c-ii");
  assert.equal(slug("Sony a7C Mirrorless Camera Body"), "sony-a7c");
});

test("a trailing digit or focal length is not the model", () => {
  assert.equal(slug("Canon EOS R50 Mirrorless Camera"), "canon-eos-r50");
  assert.equal(slug("Canon EOS R5 Mirrorless Camera Body"), "canon-eos-r5");
  assert.equal(slug("Nikon NIKKOR Z 50mm f/1.8 S Lens"), "nikon-z-50mm-f1-8-s");
});

test("camera accessories and parts are refused", () => {
  assert.equal(slug("Battery Grip for Sony a7 IV"), null);
  assert.equal(slug("SmallRig Cage for Sony a7 IV"), null);
  assert.equal(slug("Screen Protector compatible with Canon R6 Mark II"), null);
  assert.equal(slug("Sony a7 III for parts not working"), null);
  assert.equal(slug("Sony (View Finder Doesn't Work) Sony a7 III Body"), null);
  assert.equal(slug("Sony a7 III - shutter does not work"), null);
  assert.equal(slug("Sony NP-FZ100 battery for a7 IV"), null);
});

test("parts pulled from a body or a lens are refused, but spec words in real titles are not", () => {
  assert.equal(slug("Sony A7 III ILCE-7M3 CMOS Image Sensor Unit Replacement Part"), null);
  assert.equal(slug("Sony Alpha a7 III CMOS Sensor Assembly"), null);
  assert.equal(slug("Canon EOS R5 Main Board Replacement"), null);
  assert.equal(slug("Sony A7 IV Rear LCD Display Replacement"), null);
  assert.equal(slug("Sony a7 III Shutter Assembly"), null);
  assert.equal(slug("Sony a7 III Eyepiece"), null);
  assert.equal(slug("Sony a7 III Untested"), null);
  assert.equal(slug("Sony FE 24-70mm F2.8 GM II Lens Front Element Glass Replacement"), null);
  assert.equal(slug("Sony Alpha a7 III 24.2MP Full Frame CMOS Mirrorless Digital Camera Body"), "sony-a7-iii");
  assert.equal(slug('Canon EOS R5 Full-Frame Mirrorless Camera, 45 Megapixel Full-Frame CMOS Sensor, 3.2" Vari-Angle LCD Display'), "canon-eos-r5");
});

test("action-camera mods are accessories, even when the mod shares the camera's name", () => {
  const gopro = buildIndex([
    cam("gopro-max", "gopro", ["GoPro MAX", "MAX 360"], { mount: null, type: "360", launchPriceUsd: 499.99 }),
    cam("gopro-hero13-black", "gopro", ["HERO13 Black"], { mount: null, type: "action", launchPriceUsd: 399.99 }),
  ]);
  const g = (title: string) => matchListing({ title }, gopro).product?.slug ?? null;
  assert.equal(g("GoPro MAX Lens Mod 2.0 for HERO13 Black"), null);
  assert.equal(g("GoPro HERO13 Black Macro Lens Mod"), null);
  assert.equal(g("GoPro HERO13 Black Media Mod"), null);
  assert.equal(g("GoPro MAX 360 Action Camera"), "gopro-max");
  assert.equal(g("GoPro HERO13 Black"), "gopro-hero13-black");
});

test("film cameras that share a digital name are refused", () => {
  assert.equal(slug("Sony a7 IV 35mm film SLR"), null);
  assert.equal(slug("Fujifilm X100V Digital Camera"), "fujifilm-x100v");
});

test("the brand must be named for a title match", () => {
  assert.equal(slug("R5 body excellent condition"), null);
});

test("two different cameras in one title is refused, not guessed", () => {
  assert.equal(slug("Sony a7 III and a7 IV bundle"), null);
});

test("GTIN and part number win over the title", () => {
  assert.equal(slug("Mirrorless camera", { gtin: "0027242923577" }), "sony-a7-iv");
  assert.equal(slug("Sony mirrorless camera", { mpn: "ILCE-7M3" }), "sony-a7-iii");
  assert.equal(slug("Sony mirrorless camera", { mpn: "ILCE-7M4/B" }), "sony-a7-iv");
  assert.equal(slug("Sony lens", { mpn: "SEL2470GM2" }), "sony-fe-24-70mm-f2-8-gm-ii");
  // Part numbers aren't unique across makers: the title must name the brand.
  assert.equal(slug("Mirrorless camera", { mpn: "ILCE-7M3" }), null);
});

test("a brand-prefixed alias doesn't hide the successor", () => {
  assert.equal(slug("Sony a7C II Body"), "sony-a7c-ii");
  assert.equal(slug("Sony a7C Body"), "sony-a7c");
});

test("a generation we don't list is refused, not read as the older model", () => {
  assert.equal(slug("Canon EOS R5 Mark II Body"), null);
  assert.equal(slug("Nikon Z50 II Mirrorless"), null);
  assert.equal(slug("Sony FE 24-70mm F2.8 GM III"), null);
  assert.equal(slug("Sony a6400 E Mount Camera"), null); // not in the fixtures: no alias
  assert.equal(slug("Nikon Z6 III 24.5MP"), "nikon-z6-iii");
});

test("a decimal aperture is one word, so 'GM 2.8' is not 'GM2'", () => {
  const gm = buildIndex([], [
    lensFix("sony-fe-24-70mm-f2-8-gm-ii", "sony", ["FE 24-70mm F2.8 GM II", "24-70 GM II", "24-70 GM2"]),
    lensFix("sony-fe-24-70mm-f2-8-gm", "sony", ["FE 24-70mm F2.8 GM", "FE 24-70 GM", "24-70 GM"], { launchPriceUsd: 2199 }),
    lensFix("hasselblad-xcd-2-5-90v", "hasselblad", ["XCD 2,5/90V", "XCD 2.5/90V"], { mounts: ["hasselblad-x"], launchPriceUsd: 4299 }),
  ]);
  const g = (title: string) => matchListing({ title }, gm).product?.slug ?? null;
  assert.equal(g("Sony FE 24-70 GM 2.8"), "sony-fe-24-70mm-f2-8-gm");
  assert.equal(g("Sony 24-70 GM2"), "sony-fe-24-70mm-f2-8-gm-ii");
  assert.equal(g("Sony FE 24-70mm F2.8 GM II Lens"), "sony-fe-24-70mm-f2-8-gm-ii");
  assert.equal(g("Hasselblad XCD 2.5/90V"), "hasselblad-xcd-2-5-90v");
  assert.equal(g("Hasselblad XCD 2,5/90V"), "hasselblad-xcd-2-5-90v");
  assert.equal(compact("FE 24-70mm F2.8 GM"), compact("fe 24-70mm f/2.8 gm"));
});

test("kits are flagged for interchangeable-lens bodies only", () => {
  const kit = matchListing({ title: "Sony a7 IV with 28-70mm Lens Kit" }, index);
  assert.ok(kit.product && kit.kit);
  const body = matchListing({ title: "Sony a7 IV Body Only" }, index);
  assert.ok(body.product && !body.kit);
  const fixed = matchListing({ title: "Fujifilm X100VI 23mm f/2 Silver" }, index);
  assert.ok(fixed.product && !fixed.kit);
});

test("a kit lens with its prefix glued on, or added with '+' to a body, is still a kit", () => {
  const kit = (title: string) => {
    const m = matchListing({ title }, index);
    return m.product ? m.kit : null;
  };
  assert.equal(kit("Canon EOS R50 Mirrorless Camera with RF-S18-45mm Lens"), true);
  assert.equal(kit("Canon EOS R5 Mirrorless Camera RF24-105mm"), true);
  assert.equal(kit("Sony a7 IV Body Only + Sigma 24mm"), true);
  assert.equal(kit("Sony a7 IV Body Only"), false);
  assert.equal(kit("Sony a7 IV Body, fits FE 24-70mm"), false);
});

test("lens generations and series never collide", () => {
  assert.equal(slug("Sony FE 24-70mm f/2.8 GM II Lens"), "sony-fe-24-70mm-f2-8-gm-ii");
  // An accessory named first, then the lens it fits after a dash (Focus Camera, 2026-10-22).
  assert.equal(slug("NiSi JetMag Pro Landscape ND MAXMAG Magnetic Filter Kit - Sony FE 24-70mm F2.8 GM II"), null);
  assert.equal(slug("Sony FE 24-70mm f/2.8 GM II Lens - Black"), "sony-fe-24-70mm-f2-8-gm-ii");
  assert.equal(slug("Sony FE 24-70mm F2.8 G Master Lens SEL2470GM"), "sony-fe-24-70mm-f2-8-gm");
  assert.equal(slug("Sony 24-70mm F2.8 GM"), "sony-fe-24-70mm-f2-8-gm");
});

test("third-party lens versions: the mount is read from the title, and must be one the lens is made for", () => {
  const e = matchListing({ title: "Sigma 24-70mm F2.8 DG DN II Art Lens for Sony E" }, index);
  assert.ok(e.product && e.product.slug === "sigma-24-70mm-f2-8-dg-dn-art-ii" && e.mount === "sony-e");
  const l = matchListing({ title: "Sigma 24-70mm f/2.8 DG DN Art II L-Mount" }, index);
  assert.ok(l.product && l.mount === "l-mount");
  assert.equal(slug("Sigma 24-70mm F2.8 DG DN II Art for Nikon F"), null);
  const x = matchListing({ title: "Sigma 56mm f/1.4 DC DN Contemporary Lens for Fujifilm X" }, index);
  assert.ok(x.product && x.mount === "fujifilm-x");
  const efm = matchListing({ title: "Sigma 56mm F1.4 DC DN Contemporary for Canon EF-M" }, index);
  assert.ok(efm.product && efm.mount === "canon-ef-m");
});

test("a camera named after 'for' is a compatibility note on a lens listing", () => {
  const m = matchListing({ title: "Sigma 56mm f/1.4 DC DN Contemporary Lens for Sony E a6400" }, index);
  assert.ok(m.product && m.kind === "lens");
});

test("lens accessories are refused", () => {
  assert.equal(slug("ALC-SH167 Lens Hood for Sony FE 24-70mm F2.8 GM II"), null);
  assert.equal(slug("82mm UV Filter for Sony FE 24-70mm f/2.8 GM II"), null);
  // Named after the lens, with no "for".
  assert.equal(slug("Sony FE 24-70mm F2.8 GM II Lens Hood ALC-SH167"), null);
  assert.equal(slug("Sony FE 24-70mm F2.8 GM Front Lens Cap"), null);
  assert.equal(slug("Sigma 24-70mm F2.8 DG DN II Art Tripod Collar"), null);
  // …but a lens that comes with them is the lens.
  assert.equal(slug("Sony FE 24-70mm F2.8 GM II Lens w/ Hood & Caps"), "sony-fe-24-70mm-f2-8-gm-ii");
  assert.equal(slug("Sony FE 24-70mm F2.8 GM Lens with Front and Rear Caps"), "sony-fe-24-70mm-f2-8-gm");
});

test("a body with a lens is a camera kit, never a lens price", () => {
  const m = matchListing({ title: "Sony a7 IV with FE 24-70mm F2.8 GM II" }, index);
  assert.ok(m.product && m.kind === "camera" && m.kit);
  assert.equal(slug("Sony a7 IV with FE 24-70mm F2.8 GM II", {}, "lens"), null);
});

test("mountInTitle reads one mount or none", () => {
  assert.equal(mountInTitle("tamron 28-75mm di iii vxd g2 for nikon z"), "nikon-z");
  assert.equal(mountInTitle("canon ef-s 10-18mm"), "canon-ef");
  assert.equal(mountInTitle("sony fe 24-70 gm"), "sony-e");
  assert.equal(mountInTitle("panasonic lumix s 50mm"), null);
});

test("prices far below launch are refused, in any currency", () => {
  const a7iv = index.bySlug.get("sony-a7-iv")!;
  assert.equal(plausiblePrice(a7iv, "new", 2199), true);
  assert.equal(plausiblePrice(a7iv, "new", 400), false);
  assert.equal(plausiblePrice(a7iv, "used", 1400), true);
  assert.equal(plausiblePrice(a7iv, "used", 120), false);
  assert.equal(plausiblePrice(a7iv, "new", 1999, "GBP"), true);
  assert.equal(plausiblePrice(a7iv, "new", 350, "GBP"), false);
  assert.equal(plausiblePrice({ launchPriceUsd: 2499, launchPrices: { AUD: 4299 } }, "new", 3600, "AUD"), true);
});

test("with no US launch price, another market's sets the floor", () => {
  const gbpOnly = { launchPriceUsd: null, launchPrices: { GBP: 790 } };
  assert.equal(launchIn(gbpOnly, "GBP"), 790);
  assert.equal(Math.round(launchIn(gbpOnly, "USD")!), 1000);
  assert.equal(plausiblePrice(gbpOnly, "new", 120), false);
  assert.equal(plausiblePrice(gbpOnly, "new", 950), true);
});

test("with no launch price anywhere, only a GTIN or part-number match is trusted", () => {
  const none = { launchPriceUsd: null, launchPrices: {} };
  assert.equal(launchIn(none, "USD"), null);
  // "Canon EF 24-70mm f/2.8L II USM Lens Hood" at $45 is a title match.
  assert.equal(plausiblePrice(none, "new", 45), false);
  assert.equal(plausiblePrice(none, "used", 1200, "USD", "title"), false);
  assert.equal(plausiblePrice(none, "used", 1200, "USD", "gtin"), true);
  assert.equal(plausiblePrice(none, "new", 20, "USD", "mpn"), false);
});

test("bundles with a named lens are kits, not body prices", () => {
  const kit = matchListing({ title: "Sony a7 IV Bundle with Sony FE 28-70mm" }, index);
  assert.ok(kit.product && kit.kit);
  const named = matchListing({ title: "Sony a7 IV with Zeiss Batis Sonnar 85mm" }, index);
  assert.ok(named.product && named.kit);
});

// ---- kit lenses (feedback round 2026-10-22)
import { kitLensNames, kitLensOf } from "../src/lib/matching";

const KIT_LENSES = [
  ...LENSES,
  lensFix("canon-rf-s-18-45mm-f4-5-6-3-is-stm", "canon", ["RF-S 18-45mm F4.5-6.3 IS STM", "RF-S 18-45mm IS STM", "RF-S 18-45mm"], { mounts: ["canon-rf"], coverage: "aps-c", launchPriceUsd: 299 }, { focalMinMm: 18, focalMaxMm: 45, apertureMax: 4.5, apertureMaxTele: 6.3 }),
  lensFix("canon-rf-24-105mm-f4l-is-usm", "canon", ["RF 24-105mm F4L IS USM", "RF 24-105mm F4 L IS USM"], { mounts: ["canon-rf"], launchPriceUsd: 1099 }, { focalMinMm: 24, focalMaxMm: 105, apertureMax: 4 }),
  lensFix("canon-rf-24-105mm-f4-7-1-is-stm", "canon", ["RF 24-105mm F4-7.1 IS STM"], { mounts: ["canon-rf"], launchPriceUsd: 399 }, { focalMinMm: 24, focalMaxMm: 105, apertureMax: 4, apertureMaxTele: 7.1 }),
  lensFix("sony-fe-28-70mm-f3-5-5-6-oss", "sony", ["FE 28-70mm F3.5-5.6 OSS"], { launchPriceUsd: 399 }, { focalMinMm: 28, focalMaxMm: 70, apertureMax: 3.5, apertureMaxTele: 5.6 }),
];
const kIndex = buildIndex(CAMERAS, KIT_LENSES);
const kit = (title: string) => {
  const m = matchListing({ title }, kIndex);
  assert.ok(m.product && m.kind === "camera" && m.kit, `not a kit: ${title}`);
  return kitLensOf(title, kIndex, KIT_LENSES, m.product);
};

test("kit lens: the catalog lens by its alias, and the name as the listing gives it", () => {
  assert.deepEqual(kit("Canon EOS R50 with RF-S 18-45mm f/4.5-6.3 IS STM"), { kitLens: "canon-rf-s-18-45mm-f4-5-6-3-is-stm", kitLensName: "RF-S 18-45mm f/4.5-6.3 IS STM" });
  assert.deepEqual(kit("Sony a7 IV FE 28-70mm F3.5-5.6 OSS Kit"), { kitLens: "sony-fe-28-70mm-f3-5-5-6-oss", kitLensName: "FE 28-70mm F3.5-5.6 OSS" });
  // Shorthand: by focal range among the camera maker's lenses for its mount.
  assert.deepEqual(kit("Canon EOS R50 w/ 18-45mm"), { kitLens: "canon-rf-s-18-45mm-f4-5-6-3-is-stm", kitLensName: "18-45mm" });
  assert.deepEqual(kit("CANON EOS R50 WITH RF-S 18-45MM LENS"), { kitLens: "canon-rf-s-18-45mm-f4-5-6-3-is-stm", kitLensName: "RF-S 18-45MM" });
});

test("kit lens: ambiguous or twin kits keep the name and refuse the slug", () => {
  // Two Canon RF 24-105mm lenses start at f/4: the range alone can't say which.
  assert.deepEqual(kit("Canon EOS R5 w/ 24-105mm Kit"), { kitLens: null, kitLensName: "24-105mm" });
  // …but the aperture can.
  assert.equal(kit("Canon EOS R5 w/ 24-105mm f/4-7.1 Kit").kitLens, "canon-rf-24-105mm-f4-7-1-is-stm");
  assert.deepEqual(kit("Canon EOS R50 Twin Lens Kit 18-45mm & 55-210mm"), { kitLens: null, kitLensName: "18-45mm + 55-210mm" });
  // A kit with no focal length named: neither.
  assert.deepEqual(kit("Sony a7 IV Single Lens Kit"), { kitLens: null, kitLensName: null });
  // A lens for another mount is never the kit lens.
  assert.equal(kit("Sony a7 IV with 18-45mm Kit").kitLens, null);
  assert.deepEqual(kitLensNames("Fujifilm X-T5 Black w/ XF16-80mmF4 R OIS WR"), ["XF16-80mmF4 R OIS WR"]);
});

test("kit lens helpers change no match: the same listings match as before", () => {
  for (const t of ["Canon EOS R50 with RF-S 18-45mm f/4.5-6.3 IS STM", "Canon EOS R50 w/ 18-45mm", "Sony a7 IV FE 28-70mm F3.5-5.6 OSS Kit"]) {
    assert.equal(matchListing({ title: t }, index).product?.slug, matchListing({ title: t }, kIndex).product?.slug, t);
  }
});

test("a model number with a letter after the name is a model we don't list (Osmo Pocket 4P)", () => {
  const dji = [cam("dji-osmo-pocket", "dji", ["Osmo Pocket"], { mount: null, type: "compact", launchPriceUsd: 349 }), cam("dji-osmo-pocket-3", "dji", ["Osmo Pocket 3", "Pocket 3"], { mount: null, type: "compact", launchPriceUsd: 519 })];
  const di = buildIndex([...CAMERAS, ...dji], LENSES);
  const s = (t: string) => matchListing({ title: t }, di).product?.slug ?? null;
  assert.equal(s("DJI Osmo Pocket 4P"), null);
  assert.equal(s("DJI Osmo Pocket 4P Creator Combo"), null);
  assert.equal(s("DJI Osmo Pocket 4"), null);
  assert.equal(s("DJI Osmo Pocket 3 Creator Combo"), "dji-osmo-pocket-3");
  assert.equal(s("DJI Osmo Pocket"), "dji-osmo-pocket");
  // A resolution after the name is not a model.
  assert.equal(slug("Canon EOS R5 8K Mirrorless Body"), "canon-eos-r5");
  assert.equal(slug("Sony a7 IV 4K Body"), "sony-a7-iv");
});

test("a short model code is no proof of brand (QED SS20 is not Panasonic's S-S20)", () => {
  const pana = lensFix("panasonic-lumix-s-20mm-f2-5", "panasonic", ["S 20mm F2.5", "LUMIX S 20mm F2.5"], { modelCodes: ["S-S20"], mounts: ["l-mount"], launchPriceUsd: 449 }, { focalMinMm: 20, focalMaxMm: 20, apertureMax: 2.5, internalZoom: null });
  const nikon = lensFix("nikon-z-24mm-f1-8-s", "nikon", ["Z 24mm f/1.8 S"], { modelCodes: ["20080"], mounts: ["nikon-z"], launchPriceUsd: 999 }, { focalMinMm: 24, focalMaxMm: 24, apertureMax: 1.8, internalZoom: null });
  const pi = buildIndex(CAMERAS, [...LENSES, pana, nikon]);
  const s = (t: string, mpn?: string) => matchListing({ title: t, mpn }, pi).product?.slug ?? null;
  assert.equal(s("QED SS20 2-Way Speaker Switch Parrallel Addicted To Audio"), null);
  assert.equal(s("beyerdynamic DT-290 Headset 20080"), null);
  // With the brand named, or a long code, it still matches.
  assert.equal(s("Panasonic LUMIX S 20mm F2.5 S-S20"), "panasonic-lumix-s-20mm-f2-5");
  assert.equal(slug("FE 24-70mm GM II SEL2470GM2"), "sony-fe-24-70mm-f2-8-gm-ii");
});

test("2025-26 launches match the real catalog without stealing older models' listings", async () => {
  const { readCameraFiles, readLensFiles } = await import("../src/lib/catalog/load");
  const real = buildIndex(readCameraFiles().cameras, readLensFiles().lenses);
  const s = (title: string) => matchListing({ title }, real).product?.slug ?? null;
  // Canon EOS R6 V against the R6 Mark III, II and the original R6.
  assert.equal(s("Canon EOS R6 V Body"), "canon-eos-r6-v");
  assert.equal(s("Canon EOS R6V Full-Frame Mirrorless Camera"), "canon-eos-r6-v");
  assert.equal(s("Canon EOS R6 Mark III Body"), "canon-eos-r6-mark-iii");
  assert.equal(s("Canon EOS R6 Mark II Mirrorless Camera Body"), "canon-eos-r6-mark-ii");
  assert.equal(s("Canon EOS R6 Mirrorless Camera Body"), "canon-eos-r6");
  assert.equal(s("Canon EOS R8 Mark II Body"), "canon-eos-r8-mark-ii");
  assert.equal(s("Canon EOS R8 Mirrorless Camera Body"), "canon-eos-r8");
  // DJI: the dual-camera Pocket 4P, the Pocket 4 and the Pocket 3 stay apart.
  assert.equal(s("DJI Osmo Pocket 4P"), "dji-osmo-pocket-4p");
  assert.equal(s("DJI Osmo Pocket 4P Standard Combo Pearl White"), "dji-osmo-pocket-4p");
  assert.equal(s("DJI Osmo Pocket 4 Creator Combo"), "dji-osmo-pocket-4");
  assert.equal(s("Osmo Pocket 3"), null); // no brand
  assert.equal(s("DJI Osmo Pocket 3 Creator Combo"), "dji-osmo-pocket-3");
  assert.equal(s("DJI Osmo 360 II Standard Combo"), "dji-osmo-360-ii");
  assert.equal(s("DJI Osmo 360 Standard Combo"), "dji-osmo-360");
  assert.equal(s("DJI Osmo Action 6 Standard Combo"), "dji-osmo-action-6");
  assert.equal(s("DJI Osmo Action 5 Pro Standard Combo"), "dji-osmo-action-5-pro");
  // Sony, Nikon.
  assert.equal(s("Sony Alpha 7R VI Mirrorless Camera Body ILCE-7RM6"), "sony-a7r-vi");
  assert.equal(s("Sony a7R V Mirrorless Camera Body"), "sony-a7r-v");
  assert.equal(s("Sony Cyber-shot RX10 V"), "sony-rx10-v");
  assert.equal(s("Sony Cyber-shot DSC-RX10 IV"), "sony-rx10-iv");
  assert.equal(s("Nikon Z5IIC Mirrorless Camera Body"), "nikon-z5iic");
  assert.equal(s("Nikon Z5II Mirrorless Camera Body"), "nikon-z5-ii");
  // Insta360, GoPro.
  assert.equal(s("Insta360 X6 Standard Bundle"), "insta360-x6");
  assert.equal(s("Insta360 X5 360 Camera"), "insta360-x5");
  assert.equal(s("Insta360 Luna Ultra Creator Bundle"), "insta360-luna-ultra");
  assert.equal(s("Insta360 Luna Pro Standard Bundle"), "insta360-luna-pro");
  assert.equal(s("GoPro MISSION 1 PRO ILS"), "gopro-mission-1-pro-ils");
  assert.equal(s("GoPro MISSION 1 PRO 8K Compact Cinema Camera"), "gopro-mission-1-pro");
  assert.equal(s("GoPro MISSION 1"), "gopro-mission-1");
  assert.equal(s("GoPro MAX 360 Action Camera"), "gopro-max");
  assert.equal(s("GoPro MAX2 360 Camera"), "gopro-max2");
  // Ricoh, Leica, Panasonic, OM System.
  assert.equal(s("Ricoh GR IV Monochrome"), "ricoh-gr-iv-monochrome");
  assert.equal(s("Ricoh GR IV Digital Camera"), "ricoh-gr-iv");
  assert.equal(s("Leica SL3-P Body"), "leica-sl3-p");
  assert.equal(s("Leica SL3 Mirrorless Camera"), "leica-sl3");
  assert.equal(s("Leica M EV1"), "leica-m-ev1");
  assert.equal(s("Panasonic Lumix L10 Black"), "panasonic-lumix-l10");
  assert.equal(s("Panasonic Lumix DMC-L10 Digital SLR with 14-50mm"), null); // the 2007 DSLR
  assert.equal(s("Panasonic Lumix DMC-GX7 Body"), "panasonic-lumix-gx7");
  assert.equal(s("Panasonic Lumix TZ300"), "panasonic-lumix-zs300");
  assert.equal(s("Panasonic Lumix TZ200"), "panasonic-lumix-zs200");
  assert.equal(s("OM SYSTEM PEN Mirrorless Camera Body Silver"), "om-system-pen");
  assert.equal(s("Olympus PEN E-PL7 Mirrorless Camera"), null); // not the 2026 PEN
  assert.equal(s("Olympus PEN E-P7 Body"), "olympus-pen-e-p7");
});

// ---- parts, accessories, bundles and editions (US offers, 2026-11-10: an "LCD
// Part" was the G7 X Mark III's lowest new price, a lens assembly the X100VI's
// lowest used one). Every title below is a real store or eBay listing.
test("parts pulled from a camera are refused, whatever they are called", async () => {
  const { readCameraFiles, readLensFiles } = await import("../src/lib/catalog/load");
  const real = buildIndex(readCameraFiles().cameras, readLensFiles().lenses);
  const r = (title: string) => matchListing({ title }, real);
  for (const t of [
    "Canon PowerShot G7X Mark III LCD Part CY1-9957-LCD",
    "Fujifilm X 100vi Lens Assembly Part",
    "Fujifilm X 100vi View Finder Complete Assembly Part",
    "Genuine Canon PowerShot G7X Mark II LCD Ass'y Parts CY1-9858-LCD WORKING!!!",
    "Canon PowerShot G7X Mark II Optical Ass'y Black CY1-9855",
    "CANON DSLR EOS R3  CMOS CCD SENSOR ASSY ORIGINAL PART CY3-1942",
    "NEW  CANON DSLR EOS R50V  MAIN PCB ASSY   ORIGINAL PART CG2-8074",
    "Canon EOS R6 Mark II Main PCB Parts CY3-1998, Only 2000 Shutter Count",
    "Used Canon PowerShot SX740 HS Optical Unit Part 90%, CY1-9938 #02",
    "Blackmagic Pocket Cinema Camera 6K G2 DC/DC Board Assembly Part",
    "DJI Pocket 2 Action Camera Accessory Job Lot Housings Floating Grips Mounts",
    "Open Box  DJI Osmo Pocket 3 MISSING PARTS",
  ]) assert.equal(r(t).product, null, t);
  // Spec words in real titles still match.
  assert.equal(r("Canon EOS R50 V 24.2MP UHD 4K60p LCD Mirrorless Camera - Body Only").product?.slug, "canon-eos-r50-v");
});

test("an accessory maker's product titled with the camera is refused, unless it comes with the camera", async () => {
  const { readCameraFiles, readLensFiles } = await import("../src/lib/catalog/load");
  const real = buildIndex(readCameraFiles().cameras, readLensFiles().lenses);
  const r = (title: string) => matchListing({ title }, real);
  assert.equal(r("PolarPro Magflip Fujifilm X100VI (THE SET ThumbGrip| SoftShutter|BaseGrip(Bronze").product, null);
  assert.equal(r("Tilta dji Osmo Pocket 4 Accessories Bundle").product, null);
  assert.equal(r("GoPro Hero 8 PolarPro SWITCHBLADE8 Professional Dive Filter & Macro System New").product, null);
  assert.equal(r("Selective Original DJI Osmo Pocket 3 Creator Combo Accessories").product, null);
  assert.equal(r("Fujifilm X100VI Silver - 4 Months Old AU Stock + Smallrig UV Filter").product?.slug, "fujifilm-x100vi");
  // A used body with its grip on is still the body.
  assert.equal(r("Leica M11 Black, Thumbgrip 5593373").product?.slug, "leica-m11");
});

test("a special edition is not the standard camera, unless the catalog lists it", async () => {
  const { readCameraFiles, readLensFiles } = await import("../src/lib/catalog/load");
  const real = buildIndex(readCameraFiles().cameras, readLensFiles().lenses);
  const s = (title: string) => matchListing({ title }, real).product?.slug ?? null;
  for (const t of [
    "Ricoh GR IV 30th Anniversary Edition Kit",
    "Canon PowerShot G7 X Mark III Digital Camera (30th Anniversary Limited Edition)",
    "Canon PowerShot G7 X Mark III Digital Camera Kit (30th Anniversary Graphite)",
    "Hasselblad X2D 100C Earth Explorer Limited Edition",
    "FUJIFILM X-Pro2 Body Graphite Edition Body Only [USER CONDITION]",
    "Leica Q3 Monochrom",
    "Pentax K-3 Mark III Monochrome DSLR Camera (Matte Black)",
    "Ricoh GR IIIx Urban Edition Digital Camera - Metallic Gray",
    "Insta360 Ace Pro 2 Xplorer Bundle SG60 Edition (Slate Grey)",
    "Used *Monochrome Converted* FUJIFILM X-E3 Mirrorless Digital Camera Body (EX+)",
  ]) assert.equal(s(t), null, t);
  // Monochrom and Monochrome are one word; the catalog's own editions match.
  assert.equal(s("Ricoh GR IV Monochrom Camera"), "ricoh-gr-iv-monochrome");
  assert.equal(s("Leica M10 Monochrom, Boxed 5504498"), "leica-m10-monochrom");
  assert.equal(s("Leica M10 Monochrome Digital Rangefinder Camera"), "leica-m10-monochrom");
  // "Standard Edition" is the base product.
  assert.equal(s("Insta360 GO 3S 4K Standard Edition 128GB Action Camera, Arctic White - Open Box"), "insta360-go-3s");
});

test("combos, store bundles and creator kits are bundles, never the camera's own price", async () => {
  const { readCameraFiles, readLensFiles } = await import("../src/lib/catalog/load");
  const real = buildIndex(readCameraFiles().cameras, readLensFiles().lenses);
  const kit = (title: string) => {
    const m = matchListing({ title }, real);
    return m.product ? `${m.product.slug}${m.kit ? " bundle" : ""}` : null;
  };
  // Fixed-lens and action cameras.
  assert.equal(kit("DJI Osmo Pocket 3 Creator Combo"), "dji-osmo-pocket-3 bundle");
  assert.equal(kit("Insta360 X5 Essentials Bundle, 8K30fps 360 Camera Wi-Fi Waterproof, PureVideo AI"), "insta360-x5 bundle");
  assert.equal(kit("GoPro HERO13 Black Creator Edition"), "gopro-hero13-black bundle");
  assert.equal(kit("Canon PowerShot G7 X Mark III 20.1MP 4.2x Optical Zoom Digital Camera + 128GB Bundle"), "canon-powershot-g7-x-mark-iii bundle");
  assert.equal(kit("Canon PowerShot V1 Video Creator Kit - 6390C029"), "canon-powershot-v1 bundle");
  assert.equal(kit("DJI Osmo Action 4 Adventure Combo"), "dji-osmo-action-4 bundle");
  assert.equal(kit("LUMIX ZS300 Compact Point and Shoot 4K Digital Camera (Silver) with Accessories"), "panasonic-lumix-zs300 bundle");
  // The maker's base pack, and storage built into the camera, are the camera.
  assert.equal(kit("DJI Osmo Action 3 Action Camera - Standard Combo"), "dji-osmo-action-3");
  assert.equal(kit("Insta360 GO 3S Action Camera Standard Bundle (128GB, Midnight Black)"), "insta360-go-3s");
  assert.equal(kit("Insta360 GO 3S 128GB Action Camera in Arctic White - CINSAATA_GO3S04"), "insta360-go-3s");
  // Bodies: "Body" no longer makes an accessory bundle the body price.
  assert.equal(kit("Canon EOS R6 Mark II Full-Frame 24.2 MP Mirrorless Camera Body+128GB Card Bundle"), "canon-eos-r6-mark-ii bundle");
  assert.equal(kit("Canon EOS R50 Mirrorless Camera Body Only (White) 5812C002 + Accessories Bundle"), "canon-eos-r50 bundle");
  assert.equal(kit("Canon EOS R3 Full Frame Mirrorless Camera Body w/ BSI Stacked CMOS Sensor + 128GB Kit"), "canon-eos-r3 bundle");
  assert.equal(kit("Canon EOS R5 Full Frame Mirrorless Camera Body+Lens Kit with Accessories Bundle"), "canon-eos-r5 bundle");
  // A used body with its own box and accessories is the body.
  assert.equal(kit("Used Hasselblad 907x 50c with Original Box and all Accessories"), "hasselblad-907x-50c");
  assert.equal(kit("Nikon Coolpix P1100 Bridge Camera with Accessories Excellent Condition Used Once"), "nikon-coolpix-p1100");
  assert.equal(kit("Sony Alpha a7 IV Mirrorless Digital Camera Body"), "sony-a7-iv");
});

test("a cage, a dive housing or a conversion lens is never the camera, in German or in English (2026-12-22)", async () => {
  const { readCameraFiles, readLensFiles } = await import("../src/lib/catalog/load");
  const real = buildIndex(readCameraFiles().cameras, readLensFiles().lenses);
  const s = (title: string) => matchListing({ title }, real).product?.slug ?? null;
  // Real listings that stood as the camera itself that day; most were its lowest price.
  for (const t of [
    "Metall Käfig Aluminium Universal Zubehör für DJI Osmo Action 6 Schutzframe",
    "TELESIN Metallgriff-Set für DJI Osmo Action 6 – Straßenfotografie-Griff",
    "Fujifilm TCL-X100 II Telekonverter Objektiv Schwarz 1,4x 67mm für X100VI & X100V",
    "Fujifilm WCL-X70 Objektivaufsatz Weitwinkel-Converter - Silber | Neuwertig",
    "Vintage Ledertasche für FUJIFILM X Half, Passgenauer Schutz für Kamera",
    "SeaFrogs Unterwassergehäuse Fujifilm X-T4 + Flat Port XF 16–55mm F2.8",
    "Insta360 Ace Pro 2 Tauchgehäuse Wasserdicht bis 40 Meter",
    "INSTA360 X5 Multifunktions-Schnellladecase",
    "GoPro Hero 13 Black Akku 3 Stück + 3 Kanal Ladegerät | TOP-Zustand",
    "DJI Mini 5 Pro Fernbedienung – neuwertig, mit Zubehör",
    "DJI Mini 5 Pro Ersatzdrohne einzeln NUR DROHNE OHNE AKKU FERNSTEUERUNG LADEGERÄT",
    "Reparatur Fujifilm X100F Sucher EVF Datumsbatterie Fokus Schalter Switch defekt",
    "Canon EOS R7 R10 R50 Astroumbau Astromodifizierung Astrokamera H-Alpha",
    "Ricoh GV-3 externer Sucher für GR IIIx  SHP 311560",
    "Ricoh Gr3x Optical Viewfinder 40mm",
    "Ricoh GV-2 Mini Viewfinder for GXR and GR III",
    "GT-2 Tele Conversion Lens for use with Ricoh GR IIIx, boxed and brand new!",
    "Fujifilm X100F Tele Conversion Lens TCL-X100 II Black [Excellent+ Cond.]",
    "DJI Osmo Pocket 3 Official Wide-Angle Lens - 00302",
    "Insta360 GO 3S Action Pod Black",
    "Genuine GoPro HERO13 Black HB-Series ND Filter Set ND4 ND8 ND16 ND32 AENDF-001",
    "K&F Concept Snap-on ND8&PL+ND16&PL+ND32&PL+ND64&PL Filters DJI Osmo Action 5 PRO",
    "RAY-BAN META BLAYZER OPTICS - GEN 2 charger case only",
    "DJI DRONE MINI 4 PRO VISION CENTER",
    "ZEISS Macro-Planar T* 50mm f/2.0 ZF-I - Nikon F",
    "Carl Zeiss Distagon T* 25mm f/2.8 ZF - Nikon F Neu & Rechnung",
    "Leicaflex SL2 mot, OVP mit Anleitung, Top !",
    "Olympus OM-1 SLR Camera MD F.Zuiko Lens 1:1.8 F=50mm Auto-S OM System Japan",
    "Canon EOS 5D Mark IV 30.4MP Digital SLR Camera Body ISSUE",
  ]) assert.equal(s(t), null, t);
  // What comes WITH the camera leaves it the camera.
  for (const [t, slug] of [
    ["Ricoh GR IIIx + original Ricoh GV-3 Sucher – 492 Auslösungen!", "ricoh-gr-iiix"],
    ["DJI Flip 4K  Drohne inklusive Akku Tasche Zubehör Rtf Fpv", "dji-flip"],
    ["Insta360 ONE X2 Kamera ohne Zubehör Action Cam 18MP wasserdicht schwarz - Neu", "insta360-one-x2"],
    ["Insta360 Luna Ultra 8K – Cosmic Black – umfangreiches Zubehör", "insta360-luna-ultra"],
    ["Insta360 GO 3S 4K Waterproof Action Camera w/ Action Pod, Stabilisation, Black", "insta360-go-3s"],
    ["FUJIFILM X Half Premium Compact Camera 2-in-1 Creative Mode 26 Creative Filters (Charcoal Silver)", "fujifilm-x-half"],
    ["Sony ZV-1F 20.1MP 4K Video Vlog Compact Digital Camera Wide Angle Lens Tested US", "sony-zv-1f"],
    ["Ray-Ban Meta Wayfarer Groß Gen 2 Braun für Brille & Sonnenbrille", "meta-ray-ban-meta-gen-2"],
  ] as const) assert.equal(s(t), slug, t);
});

test("another lens, a spare part, a film camera or a broken one is never the product (2026-12-23)", async () => {
  const { readCameraFiles, readLensFiles } = await import("../src/lib/catalog/load");
  const real = buildIndex(readCameraFiles().cameras, readLensFiles().lenses);
  const read = (title: string) => {
    const m = matchListing({ title }, real);
    return m.product ? { slug: m.product.slug, reason: null } : { slug: null, reason: m.reason };
  };
  // Real listings of 17 October to 23 December, each stored under the product its words name.
  for (const [reason, titles] of Object.entries({
    // "Z 50-250mm" is no Z50, "XF 10-24mm" no XF10, and a camera named behind a prime is what the prime fits.
    "a lens, not the camera": [
      "Fujifilm XF 10-24mm F4 WR R OIS Wide Angle Zoom Lens Boxed",
      "Objektiv Fujifilm Fujinon XF 10-24 mm 1:4 R OIS WR deutsche Ware NEU + OVP",
      "Nikon Z 50-250mm f4.5-6.3 DX VR",
      "Nikon Z 70–200mm f/2.8 neuwertiger Zustand ",
      "Samyang MF 14mm F2.8 RF Weitwinkel Objektiv Canon EOS R, wie neu, OVP",
      "CANON EOS-M Mirrorless FIT 100 300mm 900mm Super Zoom lens for EF-M Mount  M50 +",
      "NEW  UNUSED Nikon 85mm F2.0 Ai-s for F3 FM2 FE2 FM3A F2 F3T FE D750 D3",
      "[20% OFF] Carl Zeiss Planar T* 85mm f/1.4 ZF Nikon F Manual Focus Excellent",
    ],
    "lens accessory": [
      "Professional Kit for Canon RF 50mm f/1.8 STM Lens",
      "Sony 21mm Ultra-Wide Conversion Lens for FE 28mm f/2 Lens SEL075UWC ",
      "Sony VCL-ECF2 Fisheye Converter For SEL16F28 and SEL20F28",
      "2X  OPTICAL CONVERTER FOR Tamron 18-400mm f/3.5-6.3 Di II VC HLD Lens FOR CANON",
    ],
    "an older camera of the same name": [
      "Leica CL 35mm Rangefinder Camera  – Tested – Excellent",
      "Leitz Leica CL - Body  #1395032-41",
      "Leica CL",
      "Summicron-C 1:2/40mm F2 Lens = Leica CL Mnolta CLE LEICA-M Voigtlander KONICA M",
      "Olympus Pen F 150mm f/4 [Very Good - Refurbished]",
      "Panasonic Lumix L10 with 14-50mm f3.8-5.6 Leica VarioElmar ASPH.",
    ],
    "accessory maker": ["Kondor Blue Panasonic LUMIX G9 II Base Rig Mark II Space Grey"],
    "accessories only": ["NIKON COOLPIX P1000 77MM ULTIMATE HD 64GB ACCESSORY KIT FLASH/LENSES/BACKPACK"],
    "add-on": [
      "Canon EVF-DC2 Electronic Viewfinder – EOS M6 Mark II / M6 – Genuine Canon",
      "DJI Pocket 2 Do-It-All Handle Black (Preowned)",
      "Genuine OEM INSTA360 X6 POWER SELFIE STICK, Free Shipping",
      "Olympus OM SYSTEM FCON-T02 Fisheye Converter for TG-7/TG-6 Tough Camera",
      "Mint Sony HVL-F20M MI Shoe External Flash for Alpha SLT/NEX NEX-6 A6000",
    ],
    "German accessory": [
      "DJI Mini 5 Pro Intelligent Flight Batterie Plus 3 Akkus 2788 mAh",
      "Insta360 Ace Pro 2 Makro-Objektiv mit Fokusring 10-75 cm Filtergröße 45 mm",
      "Originaler Batteriegriff Nikon D500 MB-D17 Hochformatgriff",
    ],
    "drone part or add-on": ["Genuine DJI Cellular Dongle 2 for Air 3/Mini 4 Pro/Matrice 4T - NO Mounting Kits"],
    "glasses part or add-on": ["RayBan Meta Wayfarer Lens 53mm Polarized Gray Gen2 Or Gen1 +1 Free Crizal Cloth"],
    "parts/broken": [
      "Sony A6400 ILCE6400 CCD Sensor Baugruppe mit Schutzglas Neuwertig",
      "Canon PowerShot V10 Vlogging Mother board",
      "RARE Leica CL Hand Display Statue Only",
      "Oakley Meta Vanguard Sunglasses Display Version(no functions)",
      "Fujifilm X-T100 (Fault)",
      "Leica Q3 43 Compact Digital Camera  (See fault below in description)",
      "GoPro HERO9 Black Action Camera, hairline crack in rear screen",
      "Nikon D7200 24.2MP DSLR Camera Body -- LCD Damage",
      "Canon EOS 6D Mark II 26.2MP DSLR Camera - Bad USB Port - Very Good Condition",
      "DJI Mini 3 Pro Drohne + DJI RC RM330 4K 48MP gebraucht Nicht entkoppelbar_0,84_5",
      "Canon EF 24-70mm f/4L IS USM *Fungus*",
      "Sony E 55-210mm f/4.5-6.3 OSS SEL55210 Telephoto Zoom Lens Optical Fault",
    ],
  })) for (const t of titles) assert.deepEqual(read(t), { slug: null, reason }, t);
  // The same words on a camera or lens that is for sale leave it what it is.
  for (const [t, slug] of [
    ["Canon Rfs 18-55mm Lens 80D Black", "canon-eos-80d"],
    ["Nikon 18-105mm Lens Dx Nikkor D7100 Black", "nikon-d7100"],
    ["Sony Alpha A6600 Camera - 35mm f/1.7 Manual Focus Lens Low Shutter Count", "sony-a6600"],
    ["Leica Q3 43", "leica-q3-43"],
    ["Leica CL, silver anodized finish", "leica-cl"],
    ["Leica CL Mirrorless Camera *USED*", "leica-cl"],
    ["Leica M10 Monochrom 'Leitz Wetzlar'", "leica-m10-monochrom"],
    ["Canon EOS R10 ohne Adapter ca. 3.000 Ausl. Kamera", "canon-eos-r10"],
    ["Insta360 X5 8K 360° Kamera – Wie neu – 85cm Selfie Stick – OVP", "insta360-x5"],
    ["INSTA360 X5 – 360° ACTIONKAMERA, Batteriegriff, SEHR GUTER ZUSTAND", "insta360-x5"],
    ["GoPro HERO7 Black Action-Kamera Set: 3 Akkus, Zubehörpaket.", "gopro-hero7-black"],
    ["DJI Pocket 2 Creator Combo | Wireless Mikrofon + Do-It-All Handle | Komplett Set", "dji-pocket-2"],
    ["Sony a7 III 24.2MP Mirrorless Digital Camera. 2 Batts. Sony HVL-F32M Flash. Casa", "sony-a7-iii"],
    ["Nikon Z7II Mirrorless Camera Body Full Frame FX-Format Bundle with Accessory Kit", "nikon-z7-ii"],
    ["Oakley Meta HSTN Smart Glasses OW8002 Matte Black Clear Lens 51mm AI Eyewear", "meta-oakley-meta-hstn"],
    ["Nikon D7500 DX-Format Digital SLR Camera Body Only, Touch Screen LCD, Black", "nikon-d7500"],
    ["GOPRO MAX 360 5.6K Action Camera - BOX DAMAGE", "gopro-max"],
    ["SIGMA for SONY 105mm f/1.4 DG HSM ART LENS - 105 mm 1:1.4 A - VERY GOOD", "sigma-105mm-f1-4-dg-hsm-art"],
    ["Tamron For Sony A036 28-75mm F/2.8 Di Iii Rxd Zoom Sony Black", "tamron-28-75mm-f2-8-di-iii-rxd"],
    ["Nikon NIKKOR Z Camera Lens 28-135mm f/4 PZ for in Black - 20127", "nikon-z-28-135mm-f4-pz"],
  ] as const) assert.equal(read(t).slug, slug, t);
});

test("an edition that never says so, a rebuilt camera, a smaller sister and a remote are not the product (2026-12-23)", async () => {
  const { readCameraFiles, readLensFiles } = await import("../src/lib/catalog/load");
  const real = buildIndex(readCameraFiles().cameras, readLensFiles().lenses);
  const read = (title: string) => {
    const m = matchListing({ title }, real);
    return m.product ? { slug: m.product.slug, reason: null } : { slug: null, reason: m.reason };
  };
  for (const [reason, titles] of Object.entries({
    '"safari": an edition we don\'t list': ["Leica M10-P Edition 'Safari'", "Leica M11-P Safari in Sealed Box Olive", "Leica 28mm f2 Summicron-M Asph Safari", "Leica 50mm f/1.4 Summilux-M ASPH Lens (Safari Green)"],
    '"reporter": an edition we don\'t list': ["Leica SL2-S Reporter 24MP Full Frame Mirrorless Digital Camera 4K", "Leica Q2 Monochrom Reporter", "Leica SL3 Reporter + M-Adapter Kit"],
    '"hdf": an edition we don\'t list': ["Ricoh GR IIIx HDF Digital Camera (USA Warranty)", "RICOH GR III HDF 24,79MP Full-HD 18,3mm Brennweite Kompaktkamera , NEU!"],
    '"astro": an edition we don\'t list': ["OM SYSTEM OM-3 ASTRO Mirrorless Camera", "OM SYSTEM E-M1 Mark III Astro Kit Compact System Camera"],
    '"100 years": an edition we don\'t list': ["Leica D-Lux 8 100 YEARS OF LEICA", "Leica Q2 Disney '100 Years of Wonder'"],
    '"edition": an edition we don\'t list': ["Leica CL 'Edition Paul Smith'"],
    '"lhsa": an edition we don\'t list': ['Leica APO-Summicron-M 50mm f/2 ASPH "LHSA Edition" - black paint finish'],
    '"m 0.8": an edition we don\'t list': ["Leica M 0.8 Noctilux-M 50mm f/0.95 ASPH Cine Lens"],
    "a converted camera": [
      "Canon EOS 90D 32.5MP Digital SLR Camera Body with Full Spectrum Conversion",
      "Sony A7-II FULL SPECTRUM/IR CONVERTED 24.2MP Camera - BODY ONLY - IMMACULATE",
      "BACK-BONE GO PRO  H12PRO – MODIFIED HERO12 BLACK",
      "Sony RX0 II Rx0m2 Camera Modified C-Mount Thread Cmount Mod Excellent",
    ],
    '"air" after the name: a model we don\'t list': ["Insta360 X4 Air Starter Bundle", "Insta360 X4 AIR Action Camera - Standard Bundle"],
    "drone part or add-on": ["DJI RC 2, Remote Controller for Air 3/Mini 4 Pro, Next-Gen Processor, 20km O4 Tr"],
    "a lens, not the camera": ["Used Nikon Z 70-200 F2.8 S (EX)"],
  })) for (const t of titles) assert.deepEqual(read(t), { slug: null, reason }, t);
  for (const [t, slug] of [
    ["Insta360 X4 8K 360 Camera Standard Bundle", "insta360-x4"],
    ["Ricoh GR IIIx Digital Camera", "ricoh-gr-iiix"],
    ["Leica M11-P Black", "leica-m11-p"],
    ["Leica Summicron-M 28mm f/2 ASPH", "leica-summicron-m-28-f2-asph"],
    ["Sigma 14mm f/1.4 DG DN Art Astrofotografie Objektiv für Sony E", "sigma-14mm-f1-4-dg-dn-art"],
    ["Nikon Z50 Body + Z 16-50 VR + Z 50-250 VR", "nikon-z50"],
    ["DJI Mini 4 Pro with DJI RC-N2 Remote Controller", "dji-mini-4-pro"],
    // The shorter name inside a longer one is another product of ours.
    ["Leica Q3 43MM APO", "leica-q3-43"],
    ["BLACKMAGIC PYXIS CINEMA CAMERA 6k (EF-MOUNT)", "blackmagic-pyxis-6k"],
    ["Blackmagic Design Cinema Camera 6K", "blackmagic-cinema-camera-6k"],
  ] as const) assert.equal(read(t).slug, slug, t);
});

test("a used day far under what the camera ever sold for is left out of its history", () => {
  const action = { announced: "2025-11-18", launchPriceUsd: 379, launchPrices: { EUR: 379 } };
  assert.equal(plausibleUsedDay(action, "2026-12-01", 5_599, "EUR"), false);
  assert.equal(plausibleUsedDay(action, "2026-12-01", 28_900, "EUR"), true);
  // An old camera really sells for a seventh of its launch price, and a product with no launch price is not judged.
  assert.equal(plausibleUsedDay({ announced: "2012-03-02", launchPriceUsd: 3499, launchPrices: undefined }, "2026-12-01", 45_535, "USD"), true);
  assert.equal(plausibleUsedDay({ announced: "2025-11-18", launchPriceUsd: null, launchPrices: undefined }, "2026-12-01", 5_599, "EUR"), true);
});

test("the 2026 Voigtländer and Meike primes keep to their own version", () => {
  const real = buildIndex(readCameraFiles().cameras, readLensFiles().lenses);
  const of = (title: string) => matchListing({ title }, real).product?.slug ?? null;
  assert.equal(of("Voigtlander Nokton 35mm f/1.2 Aspherical Lens for Sony E"), "voigtlander-nokton-35mm-f1-2-aspherical");
  assert.equal(of("Voigtlander Nokton 35mm f/1.2 X-Mount Lens for Fujifilm X"), "voigtlander-nokton-35mm-f1-2");
  assert.equal(of("Voigtlander Nokton 35mm f/1.2 Aspherical III Lens for Leica M"), null);
  assert.equal(of("Voigtlander FE 40mm f2 SEPTON Sony"), "voigtlander-septon-40mm-f2-aspherical");
  assert.equal(of("Voigtlander Septon 40mm f/2 Aspherical Lens for Nikon Z"), "voigtlander-septon-40mm-f2-aspherical");
  assert.equal(of("Voigtlander VM 40mm f/2 Septon Aspherical Lens for Leica M"), "voigtlander-septon-40mm-f2-aspherical-vm");
  assert.equal(of("Voigtlander Septon 40mm f/2 Aspherical VM Lens"), "voigtlander-septon-40mm-f2-aspherical-vm");
  assert.equal(of("Meike AF 58mm F1.2 MIX APS-C Lens for Fujifilm X"), "meike-af-58mm-f1-2-mix");
});
