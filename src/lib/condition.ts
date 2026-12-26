// What a listing's own title says about its condition. Sellers file second-hand
// and returned gear as new: eBay's ProCam lists "* USED * Tamron 17-28mm f/2.8 Di
// III RXD" under New, a Shopify shop tags nothing. Read on 2026-12-23 in every
// title of two months: 200 of them, many the lowest "new" price of the product.
// One-way: a title only ever moves a listing off "new".
import type { Condition } from "./retailers";

const REFURBISHED = /\brefurb|\brefur\b|\brenewed\b|generalüberholt/;

// The Ray-Ban Display's own name ends in the word: "Meta Ray-ban Display Model" is a new one. "Repack Stock" is Ted's: "opened Box
// dealer stock that has been checked by Canon service".
const OPENED =
  /\bopen[- ]box\b|\bex[- ]?(shop |store )?(demo|display)\b|\(demo\)|\bdemo (unit|model)\b|(?<!ban )\bdisplay (unit|model|version)\b|\bb-?ware\b|\bb[- ](graded?|stock)\b|\bcustomer returns?\b|retoure\b|\brückläufer\b|\bre-?pack\b|\s[-–] display$/;

const USED =
  /(?<!\b(never|not|un)[ -])\bused\b|^s\/h\b|\bpre-?(owned|loved)\b|\b(second|2nd)[- ]?hand\b|\blike new\b|\b(near|top|dead) mint\b|\bimmaculate\b|\[mint\]|\bmint (&|and) boxed\b|\b(excellent|good|great|a\+) condition\b|(?<!\b(nie|nicht) )\bgebraucht\b|\bwie neu\b|\bneuwertig|\btop-?zustand\b|\b[1-9][\d.,]*k? (auslösungen|bilder|actuations|clicks)\b/;

// "Never Used. Excellent Condition." is new; "Brand New Open Box" was opened all the same.
const UNUSED = /\b(never|not) used\b|\bunused\b|\bbrand[- ]?new\b|\bsealed\b|\bunopened\b|\bunbenutzt\b|\bungebraucht\b|\bnagelneu\b|\bneuware\b/;

/** The condition a title names when it says the thing is not new, or null. `usedTitle`: how one shop writes its second-hand stock (lib/retailers.ts). */
export function conditionInTitle(title: string, usedTitle?: RegExp): Condition | null {
  const lower = title.toLowerCase();
  if (REFURBISHED.test(lower)) return "refurbished";
  if (OPENED.test(lower)) return "open-box";
  if ((USED.test(lower) && !UNUSED.test(lower)) || usedTitle?.test(title)) return "used";
  return null;
}

/** What a listing is shown as: the condition it was filed under, unless that is "new" and its own title says otherwise. */
export function honestCondition(filed: Condition, title: string, usedTitle?: RegExp): Condition {
  return filed === "new" ? (conditionInTitle(title, usedTitle) ?? filed) : filed;
}
