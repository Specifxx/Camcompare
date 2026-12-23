// Every title below is a real listing of 17 October to 23 December 2026 that a seller or a shop filed as new (condition.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { conditionInTitle, honestCondition } from "../src/lib/condition";
import { retailer } from "../src/lib/retailers";

const all = (want: string | null, titles: string[], usedTitle?: RegExp) => {
  for (const t of titles) assert.equal(conditionInTitle(t, usedTitle), want, t);
};

test("a returned, displayed or refurbished one says so in its title", () => {
  all("open-box", [
    "blackmagic pocket cinema camera 4k (DEMO)",
    "Fujifilm X-H2 40.2 MP Mirrorless Camera (Display Model) - Black (Body Only)",
    "Hasselblad 907X & CFV 100C - Display Version",
    "Ex Display Panasonic LUMIX S5 Camera w/ 20-60mm Lens",
    "NO BOX Sony FE 85mm f/1.4 GM Lens (New Ex Shop Display)",
    "Canon PowerShot V1 Kundenretoure #50784**",
    "Customer Return Sony ZV-1 II Compact Vlogging Camera",
    "CANON Ultraweitwinkel-Zoomobjektiv RF-S 14-30mm F4-6.3 IS STM PZ B-WARE",
    "Sony E 24mm F1.8 ZA Carl Zeiss Sonnar T* Lens - B graded Stock",
    // "Brand New" and opened all the same.
    "Canon Power Shot V1 22.30MP 3.10x Zoom Compact Digital Camera Brand New Open Box",
    "Nikon Nikkor Z 85mm f1.2 S Lens USA Warranty Open-Box / As-New",
    "Fujifilm XF 400mm f4.5 R LM OIS WR Lens - Display",
    // Ted's: "opened Box dealer stock that has been checked by Canon service".
    "Canon RF 24-105mm F2.8L IS USM Z Lens - Repack Stock",
    "Canon EOS RP Body - RePack - 5 Year Warranty",
  ]);
  all("refurbished", [
    "Sigma 150-600mm f/5-6.3 DG OS HSM Sports Lens for Nikon (Refurbished)",
    "Canon RF16mm F2.8 STM (Renewed)",
    "Nikon COOLPIX P950 Compact Digital Camera w/ 83x Optical Zoom Lens Pro Bundle -Renewed",
    "DJI Flip Drone (DJI RC-N3) [Refur] - Excenllent  - [DJI Authorised Seller]",
  ]);
});

test("a second-hand one says so in English or in German", () => {
  all("used", [
    "* USED * Tamron 17-28mm f/2.8 Di III RXD Ultra Wide Zoom Lens Sony E Mount",
    "S/H NIKON Z7 II BODY SN: 7400934",
    "Used Ricoh GR III Digital Camera - Good",
    "Leica Summilux-M 35mm F1.4 ASPH. Schwarz 11663  wie Neu in OVP",
    "Sony Alpha 6500 Gehäuse Topzustand, nur 5700 Auslösungen #51171*",
    "Sony Alpha a6000 24,3MP Spiegellose Systemkamera - (Body) Top (700 Bilder)",
    "Near Mint Sony SEL20F18G FE 20mm F/1.8 G Wide Angle Lens For E-Mount",
    "[MINT] Laowa Argus 35mm f/0.95 FF Lens for Sony E Mount",
    "Fujifilm Fujinon GF 20-35mm f4 R WR Lens - MINT & BOXED",
    "Fujifilm XC 15-45mm f/3.5-5.6 OIS PZ Lens A+ Condition Professionally Cleaned",
    "Fujifilm Fuji X-T3 Digital Camera Black (Body only) ABSOLUT NEUWERTIG",
    "DEAD MINT Nikon NIKKOR Z MC105mm f2.8 VR S Macro Lens with Box",
    "Leica Camera AG - APO-Summicron-M 35 f/2 ASPH. 11699 Prime Lens E39 - Immaculate",
  ]);
});

test("a new one stays new, whatever its colour is called", () => {
  all(null, [
    // Its own name ends in "Display".
    "Meta Ray-ban Display Model",
    "Meta Rayban Display. Never Used. Excellent Condition. With Original Box and Case",
    "Nikon Zfc - Mint Green",
    "Nikon Z fc + 16-50mm & 50-250mm VR Twin Kit - Mint",
    "Fujifilm X100VI Silver Digital Camera 0 Shutter Count NEW!",
    "NEW / UNUSED Canon EOS 5D Mark IV 30.4MP Digital SLR Camera Body only",
    "Canon Powershot G7 X Mark III |BRAND NEW| UNOPENED BOX | Silver",
    "SONY α9 III with global shutter FULL FRAME PRO  (ilce9m3b.cec) BRAND NEW SEALED",
    "Canon RF 24-50mm F4.5-6.3 IS STM Zoom (White Box)",
    "go pro hero 11 black ungebraucht in original Verpackung mit Magnetic Swivel Clip",
    "FUJI X100VI, BLACK, 40MP, NAGELNEU, UNBENUTZT, Deutsche Auslieferung,  Garantie",
    "Canon EOS 6D Mark II Gehäuse / Body Neuware EOS 6 D MK II",
    "Sigma 35mm F1.4 DG HSM Art lens in Pentax mount NEW CONDITION",
  ]);
});

test("Camera West marks its second-hand stock only by a serial number, a shutter count or \"Boxed\"", () => {
  const west = retailer("camera-west")?.usedTitle;
  assert.ok(west);
  const second = [
    "Canon EOS RP 3k Act 022021001125",
    "Leica Q2 5385060",
    "Hasselblad X2D 100C XT24035862",
    "Fujifilm XF 50-140mm f2.8 R LM OIS WR, Boxed 97A03488",
    "Sony Alpha 1 Mark II 1000 Act, Boxed 1352788",
    "Fujifilm X-S20 5SB00934",
    "Fujifilm XF 33mm f1.4 R LM WR 3da05469",
    "Sony A7r V Mirrorless Camera Body, 2300 actuations, Boxed 1399799",
  ];
  all("used", second, west);
  all(null, ["Nikon Z5 Body", "Fujifilm X100VI - Silver", "Leica Q3 43", "Leica Summilux-M 50mm f1.4 ASPH -Silver Chrome - Portugal", "Fujifilm GFX100 II Camera Body"], west);
  // No other shop writes it that way: a long number in a title elsewhere is a part number.
  all(null, ["Leica Q2 5385060", "Hasselblad X2D 100C XT24035862"]);
});

test("a title only ever moves a listing off new", () => {
  assert.equal(honestCondition("new", "S/H NIKON Z7 II BODY SN: 7400934"), "used");
  assert.equal(honestCondition("new", "Nikon Z7 II Body"), "new");
  assert.equal(honestCondition("used", "Nikon Z7 II Body BRAND NEW SEALED"), "used");
  assert.equal(honestCondition("open-box", "Used Nikon Z7 II Body"), "open-box");
  assert.equal(honestCondition("refurbished", "Nikon Z7 II Body (Open Box)"), "refurbished");
});
