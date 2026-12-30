// The controls Premium unlocks on this site, and the measuring of the lock that sells it: a press is `premium_locked_click {feature}`,
// and the feature rides to /premium for that page's own events. A locked control is always shown, with a padlock, never hidden.
// Price history past 7 days is the only one (owner, 2026-12-30; lib/history-access.ts). Names match /^[a-z][a-z_]{1,19}$/.
import { trackPremium } from "./premium-member";

export const LOCKED_FEATURES = {
  price_history: "Full price history",
} as const;
export type LockedFeature = keyof typeof LOCKED_FEATURES;

const FROM_KEY = "premium_from_v1";

/** The feature whose lock sent this tab to Premium, if any (read by /premium's events). */
export function lockedFrom(): LockedFeature | undefined {
  try {
    const v = sessionStorage.getItem(FROM_KEY) ?? "";
    return v in LOCKED_FEATURES ? (v as LockedFeature) : undefined;
  } catch {
    return undefined;
  }
}

/** A visitor without Premium pressed a padlocked control. */
export function pressLocked(feature: LockedFeature, signedIn: boolean): void {
  try {
    sessionStorage.setItem(FROM_KEY, feature);
  } catch {
    /* private window: the click is still counted */
  }
  trackPremium("premium_locked_click", { feature, signed_in: signedIn });
}
