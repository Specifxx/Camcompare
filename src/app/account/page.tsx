import type { Metadata } from "next";
import { AccountPanel } from "@/components/Premium";

export const metadata: Metadata = { title: "Account and Premium", robots: { index: false, follow: true }, alternates: { canonical: "/account" } };

export default function Page() {
  return (
    <div className="max-w-2xl space-y-4 text-sm leading-relaxed">
      <h1 className="text-2xl font-extrabold tracking-tight">Account and Premium</h1>
      <AccountPanel />
    </div>
  );
}
