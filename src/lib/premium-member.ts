// ACCOUNTS AND PREMIUM (2026-12-19, owner: "integrate our new websites into the premium and account ecosystem"): the one shared
// account (RiftCompare's /api/sister-premium/*, white-labelled), as on SWUCompare and TCG Prices. This static site has no database,
// no Stripe and no mail key: a signed-in browser holds ONE token the service signed for this site (localStorage) and asks the
// service what it is worth. Sign-in is an emailed link (/account/verify#c=...); checkout and billing open Stripe straight from here.
// Premium here means one thing: no pop-up (the takeover) for a member. Browser only: no page reads a cookie, header or the session.

export const PREMIUM_SERVICE = "https://riftcompare.com";
export const PREMIUM_STORE_KEY = "cam_premium_v1";
export const PREMIUM_RECHECK_MS = 60 * 60 * 1000;
export const PREMIUM_PRICE_LINE = "US$4.99 a month or US$39.99 a year, cancel any time";
export const MONEY_BACK_LINE = "30-day money-back guarantee";

export interface StoredPremium {
  t: string;
  premium: boolean;
  until: string | null;
  who: string;
  checkedAt: number;
}

function stillActive(until: string | null): boolean {
  if (!until) return true;
  const t = Date.parse(until);
  return Number.isNaN(t) || t > Date.now();
}

export function tokenFromHash(hash: string): string | null {
  const m = /^#?(?:.*&)?t=([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)(?:&.*)?$/.exec(hash || "");
  return m && m[1].length < 4096 ? m[1] : null;
}

export function codeFromHash(hash: string): string | null {
  const m = /^#?(?:.*&)?c=([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)(?:&.*)?$/.exec(hash || "");
  return m && m[1].length < 4096 ? m[1] : null;
}

export function readStored(): StoredPremium | null {
  try {
    const v = JSON.parse(localStorage.getItem(PREMIUM_STORE_KEY) || "null") as Partial<StoredPremium> | null;
    if (!v || typeof v.t !== "string" || !v.t) return null;
    const until = typeof v.until === "string" ? v.until : null;
    return { t: v.t, premium: v.premium === true && stillActive(until), until, who: typeof v.who === "string" ? v.who : "", checkedAt: Number(v.checkedAt) || 0 };
  } catch {
    return null;
  }
}

export function writeStored(v: StoredPremium | null): void {
  try {
    if (v) localStorage.setItem(PREMIUM_STORE_KEY, JSON.stringify(v));
    else localStorage.removeItem(PREMIUM_STORE_KEY);
  } catch {
    /* private window: the member simply signs in again */
  }
}

type ApiAnswer = { ok?: boolean; error?: string; token?: string; premium?: boolean; until?: string | null; who?: string; url?: string; sent?: boolean };

async function api(path: string, body: unknown): Promise<{ status: number; j: ApiAnswer }> {
  try {
    const r = await fetch(`${PREMIUM_SERVICE}/api/sister-premium/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "omit" });
    return { status: r.status, j: ((await r.json().catch(() => ({}))) as ApiAnswer) || {} };
  } catch {
    return { status: 0, j: { error: "Couldn't reach the server. Check your connection and try again." } };
  }
}

export type CheckResult = { kind: "ok"; premium: boolean; until: string | null; who: string; renewed?: string } | { kind: "invalid" } | { kind: "error" };

export async function checkToken(token: string): Promise<CheckResult> {
  const { status, j } = await api("status", { token });
  if (status === 401) return { kind: "invalid" };
  const renewed = typeof j.token === "string" ? (tokenFromHash(`#t=${j.token}`) ?? undefined) : undefined;
  return j.ok ? { kind: "ok", premium: j.premium === true, until: j.until ?? null, who: j.who ?? "", renewed } : { kind: "error" };
}

/** Re-check when the cache is stale (or `force`), store the answer, and return what to show. */
export async function refreshPremium(force = false): Promise<StoredPremium | null> {
  const cur = readStored();
  if (!cur) return null;
  const expired = !!cur.until && !stillActive(cur.until);
  if (!force && !expired && Date.now() - cur.checkedAt < PREMIUM_RECHECK_MS) return cur;
  const res = await checkToken(cur.t);
  if (res.kind === "invalid") {
    writeStored(null);
    return null;
  }
  if (res.kind === "error") return cur;
  const next = { t: res.renewed ?? cur.t, premium: res.premium, until: res.until, who: res.who, checkedAt: Date.now() };
  writeStored(next);
  return next;
}

export function untilLine(until: string | null): string {
  if (!until) return "";
  const d = new Date(until);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** Email a 20-minute sign-in link that lands on /account/verify. */
export async function emailSignInLink(email: string): Promise<{ ok: boolean; message: string }> {
  const { j } = await api("sign-in", { method: "email", email });
  return j.ok && j.sent ? { ok: true, message: `Check ${email} for your sign-in link (it works for 20 minutes).` } : { ok: false, message: j.error || "Couldn't send the email. Try again." };
}

export async function signInWithCode(code: string): Promise<{ ok: true; info: StoredPremium } | { ok: false; message: string }> {
  const { j } = await api("sign-in", { method: "link", code });
  if (!j.token) return { ok: false, message: j.error || "That link didn't work. Ask for a new one." };
  const info: StoredPremium = { t: j.token, premium: j.premium === true, until: j.until ?? null, who: j.who ?? "", checkedAt: Date.now() };
  writeStored(info);
  return { ok: true, info };
}

/** Stripe Checkout for the signed-in member (charged at once, no trial). */
export async function startCheckout(token: string, plan: "monthly" | "annual"): Promise<{ url: string } | { message: string; signIn?: boolean }> {
  const { status, j } = await api("checkout", { token, plan });
  if (j.url) return { url: j.url };
  if (status === 401) {
    writeStored(null);
    return { message: "Please sign in again.", signIn: true };
  }
  return { message: j.error || "Couldn't open checkout. Try again." };
}

export async function openBilling(token: string): Promise<{ url: string } | { message: string }> {
  const { j } = await api("portal", { token });
  return j.url ? { url: j.url } : { message: j.error || "Couldn't open billing. Try again." };
}

export function trackPremium(event: string, params: Record<string, unknown> = {}): void {
  try {
    (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag?.("event", event, params);
  } catch {
    /* analytics is best-effort */
  }
}
