"use client";
// The visitor's membership as this browser knows it, the header link, the account page and the no-pop-up gate (one file, client only).
import { useEffect, useState, type ReactNode } from "react";
import { emailSignInLink, codeFromHash, openBilling, readStored, refreshPremium, signInWithCode, startCheckout, trackPremium, untilLine, writeStored, MONEY_BACK_LINE, PREMIUM_PRICE_LINE, type StoredPremium } from "@/lib/premium-member";

export type PremiumView = { status: "loading" } | { status: "out" } | { status: "member"; info: StoredPremium } | { status: "free"; info: StoredPremium };

export function usePremium(): PremiumView {
  const [v, setV] = useState<PremiumView>({ status: "loading" });
  useEffect(() => {
    let live = true;
    const cached = readStored();
    setV(!cached ? { status: "out" } : cached.premium ? { status: "member", info: cached } : { status: "free", info: cached });
    refreshPremium().then((info) => {
      if (live) setV(!info ? { status: "out" } : info.premium ? { status: "member", info } : { status: "free", info });
    });
    return () => {
      live = false;
    };
  }, []);
  return v;
}

/** Premium members never get a pop-up (owner, 2026-12-13): children render only once the browser knows the visitor is not a member. */
export function NoPopupsForPremium({ children }: { children: ReactNode }) {
  const p = usePremium();
  return p.status === "out" || p.status === "free" ? <>{children}</> : null;
}

/** Header link: "Premium" for a visitor, "Account" for a signed-in member. A plain link, no prefetch. */
export function AccountHeaderLink() {
  const p = usePremium();
  const member = p.status === "member" || p.status === "free";
  return (
    <a href={member ? "/account" : "/premium"} className="inline-flex h-9 min-w-9 shrink-0 items-center justify-center gap-1 rounded-full border border-accent px-2.5 py-1 text-sm font-semibold text-fg transition hover:bg-accent hover:text-white" data-premium-link onClick={() => trackPremium("header_premium_click", { member })}>
      <span aria-hidden>★</span> <span className="hidden 2xl:inline">{member ? "Account" : "Premium"}</span>
    </a>
  );
}

export function SignInForm({ next }: { next?: string }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form
      className="my-4 grid max-w-md gap-2.5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const r = await emailSignInLink(email.trim());
        setBusy(false);
        setMsg({ ok: r.ok, text: r.message });
        if (r.ok && next) try { sessionStorage.setItem("acct_next", next); } catch { /* fine */ }
      }}
    >
      <label htmlFor="acct-email">Email address</label>
      <input id="acct-email" className="min-h-11 rounded-lg border border-line bg-surface px-3 py-2 text-base text-fg" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email address" />
      <button className="inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 font-semibold bg-accent text-white" type="submit" disabled={busy}>{busy ? "Sending…" : "Email me a sign-in link"}</button>
      {msg && <p className={msg.ok ? "text-sm text-green-700" : "text-sm text-red-700"} role="status">{msg.text}</p>}
      <p className="text-xs text-muted">No password. One account works on every one of our sites that has accounts. We use your address only to sign you in.</p>
    </form>
  );
}

/** /account and /premium: sign in, see the membership, subscribe, manage billing, sign out. */
export function AccountPanel() {
  const p = usePremium();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(location.search).get("welcome") === "1") refreshPremium(true);
  }, []);
  async function go(plan: "monthly" | "annual") {
    if (p.status !== "member" && p.status !== "free") return;
    setBusy(true);
    trackPremium("premium_checkout_open", { plan });
    const r = await startCheckout(p.info.t, plan);
    if ("url" in r) location.href = r.url;
    else {
      setBusy(false);
      setMsg(r.message);
    }
  }
  if (p.status === "loading") return <p aria-live="polite">Loading…</p>;
  if (p.status === "out") {
    return (
      <>
        <p>Sign in to get Premium: <strong>no pop-ups</strong>, ever, on this site and every other of our sites that has Premium. {PREMIUM_PRICE_LINE}. {MONEY_BACK_LINE}.</p>
        <SignInForm next="/premium" />
      </>
    );
  }
  const member = p.status === "member";
  return (
    <>
      <p>Signed in as <strong>{p.info.who || "your account"}</strong>. {member ? <>You have <strong>Premium</strong>{p.info.until ? ` until ${untilLine(p.info.until)}` : ""}: no pop-ups for you.</> : "You're on the free plan."}</p>
      {!member && (
        <div className="my-4 flex flex-wrap gap-2.5">
          <button className="inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 font-semibold bg-accent text-white" disabled={busy} onClick={() => go("monthly")}>Premium, US$4.99 a month</button>
          <button className="inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 font-semibold border border-line bg-surface text-fg" disabled={busy} onClick={() => go("annual")}>Premium, US$39.99 a year</button>
          <p className="basis-full text-xs text-muted">{MONEY_BACK_LINE}. Cancel any time. Prices and ads never depend on Premium: the cheapest price is always shown to everyone.</p>
        </div>
      )}
      {member && (
        <button className="inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 font-semibold border border-line bg-surface text-fg" disabled={busy} onClick={async () => { setBusy(true); const r = await openBilling(p.info.t); if ("url" in r) location.href = r.url; else { setBusy(false); setMsg(r.message); } }}>
          Manage billing
        </button>
      )}{" "}
      <button className="inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 font-semibold border border-line bg-surface text-fg" onClick={() => { writeStored(null); location.reload(); }}>Sign out</button>
      {msg && <p className="text-sm text-red-700" role="status">{msg}</p>}
    </>
  );
}

/** /account/verify: takes the sign-in code out of the link's fragment, signs in, and goes on. */
export function VerifyLink() {
  const [msg, setMsg] = useState("Signing you in…");
  useEffect(() => {
    const c = codeFromHash(location.hash);
    history.replaceState(null, "", location.pathname);
    if (!c) {
      setMsg("That sign-in link isn't valid. Ask for a new one on the account page.");
      return;
    }
    signInWithCode(c).then((r) => {
      if (!r.ok) return setMsg(r.message);
      let next = "/account";
      try { next = sessionStorage.getItem("acct_next") || next; sessionStorage.removeItem("acct_next"); } catch { /* fine */ }
      trackPremium("signin_complete", { method: "email" });
      location.replace(/^\/[a-z]/.test(next) ? next : "/account");
    });
  }, []);
  return <p aria-live="polite">{msg}</p>;
}
