import type { Metadata } from "next";
import { CONTACT_EMAIL, SITE_NAME } from "@/lib/site";
import { SitePlans } from "@/components/premium/SitePlans";
import { planPhotos } from "@/lib/plan-photos";
import { PREMIUM_PRICE_LINE } from "@/lib/premium-member";

// Premium (owner, 2026-12-25: Bronze, Silver, Gold and Diamond, one page of plans; DECISIONS.md). Static; the browser asks the shared
// account service who is signed in. Every price, the cheapest row and the deals stay free. Only what really ships is listed
// (lib/plan-config.ts).
const DESCRIPTION = `Premium for ${SITE_NAME}: no pop-ups, and Gold tools that show which cameras and lenses are moving in price or selling out. ${PREMIUM_PRICE_LINE}.`;
export const metadata: Metadata = {
  title: "Premium: Silver, Gold and Diamond plans",
  description: DESCRIPTION,
  alternates: { canonical: "/premium" },
};

export default function PremiumPage() {
  return (
    <div className="pb-6">
      <SitePlans photos={planPhotos()} />
      <p className="mx-auto mt-6 max-w-2xl text-center text-sm text-muted">
        Free for everyone: price alerts, specs and My gear. Premium does not change which stores are shown or in what order. Questions?{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} className="underline">{CONTACT_EMAIL}</a>
      </p>
    </div>
  );
}
