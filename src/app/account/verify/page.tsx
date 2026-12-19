import type { Metadata } from "next";
import { VerifyLink } from "@/components/Premium";

export const metadata: Metadata = { title: "Signing you in", robots: { index: false, follow: false }, alternates: { canonical: "/account/verify" } };

export default function Page() {
  return (
    <div className="max-w-2xl space-y-4 text-sm leading-relaxed">
      <h1 className="text-2xl font-extrabold tracking-tight">Signing you in</h1>
      <VerifyLink />
    </div>
  );
}
