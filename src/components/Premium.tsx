"use client";
// The visitor's membership as this browser knows it, the header link, the account page and the no-pop-up gate (one file, client only).
import { TrialNote } from "@/components/plans/TrialNote";
import { CheckInDot, DayBar } from "@/components/plans/DayBar";
import { useEffect, useState, type ReactNode } from "react";
import { emailSignInLink, codeFromHash, openBilling, readStored, refreshPremium, signInWithCode, trackPremium, untilLine, writeStored, type StoredPremium } from "@/lib/premium-member";
import { PremiumMenu } from "./plans/PremiumMenu";
import { TIER_NAME } from "@/lib/plans";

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

/** Header link: "Account" for a signed-in member; a visitor gets the Premium star below xl, the same drop-down as the header's own above it, and Sign in. */
export function AccountHeaderLink() {
  const p = usePremium();
  const inside = p.status === "member" || p.status === "free";
  const look = "h-9 min-w-9 shrink-0 items-center justify-center gap-1 rounded-full border border-accent px-2.5 py-1 text-sm font-semibold text-fg transition hover:bg-accent hover:text-white";
  if (inside) return <a href="/account" className={`inline-flex ${look}`}>Account<CheckInDot pin /></a>;
  return (
    <>
      <PremiumMenu compact className="xl:hidden" />
      <a href="/account" className={`hidden xl:inline-flex ${look}`}>Sign in</a>
    </>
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
        const after = next ?? new URLSearchParams(location.search).get("next");
        if (r.ok && after) try { sessionStorage.setItem("acct_next", after); } catch { /* fine */ }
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

/** /account: sign in, see the membership, manage billing, sign out. The plans are on /premium. */
export function AccountPanel() {
  const p = usePremium();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  if (p.status === "loading") return <p aria-live="polite">Loading…</p>;
  if (p.status === "out") {
    return (
      <>
        <TrialNote />
        <p>
          One account, free, for every one of our sites that has accounts. <a className="underline" href="/premium">See what Silver, Gold and Diamond add</a>.
        </p>
        <SignInForm />
      </>
    );
  }
  const member = p.status === "member";
  const billed = member && p.info.source !== "pass" && p.info.source !== "lifetime";
  return (
    <>
      <p>
        Signed in as <strong>{p.info.who || "your account"}</strong>. {member ? <>You have <strong>{TIER_NAME[p.info.level ?? "silver"]}</strong>{p.info.until ? ` until ${untilLine(p.info.until)}` : ""}.</> : "You're on Bronze, the free plan."}
      </p>
      <DayBar place="account" className="pl-daily-gap" />
      <div className="my-4 flex flex-wrap gap-2.5">
        <a className="inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 font-semibold bg-accent text-white" href="/premium">{member ? "Your tools and plans" : "See the plans"}</a>
        {billed && (
          <button className="inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 font-semibold border border-line bg-surface text-fg" disabled={busy} onClick={async () => { setBusy(true); const r = await openBilling(p.info.t); if ("url" in r) location.href = r.url; else { setBusy(false); setMsg(r.message); } }}>
            Manage billing
          </button>
        )}
        <button className="inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 font-semibold border border-line bg-surface text-fg" onClick={() => { writeStored(null); location.reload(); }}>Sign out</button>
      </div>
      {msg && <p className="text-sm text-red-700" role="status">{msg}</p>}
    </>
  );
}

/** The page an emailed link carries as &n= (the one they were going to), or null. */
function carried(hash: string): string | null {
  const n = /[#&]n=([^&]+)/.exec(hash)?.[1];
  const p = n ? decodeURIComponent(n) : "";
  return /^\/(?!\/)[\w\-/?=&.]*$/.test(p) ? p : null;
}

/** /account/verify: takes the sign-in code out of the link's fragment, signs in, and goes on. */
export function VerifyLink() {
  const [msg, setMsg] = useState("Signing you in…");
  useEffect(() => {
    const c = codeFromHash(location.hash);
    const to = carried(location.hash);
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
      location.replace(to ?? (/^\/[a-z]/.test(next) ? next : "/account"));
    });
  }, []);
  return <p aria-live="polite">{msg}</p>;
}
