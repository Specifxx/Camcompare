import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CONTACT_EMAIL, SITE_NAME } from "@/lib/site";
import { ToolSwitch } from "@/components/premium/ToolSwitch";
import { readGold } from "@/lib/gold-file";
import { GOLD_MARKETS } from "@/lib/gold-source";
import { previewOf } from "@/lib/gold-tools";
import { GOLD_TOOLS, toolById } from "@/lib/plans";

// /premium/<tool>: the Gold and Diamond tools (owner, 2026-12-25; DECISIONS.md), written at the build. The page carries each region's
// first rows only; a member's browser loads the rest (ToolPage), which is new every day. Noindex: tools, not search pages.
export const dynamicParams = false;
export const generateStaticParams = () => GOLD_TOOLS.map((t) => ({ tool: t.id }));

type Props = { params: { tool: string } };

export function generateMetadata({ params }: Props): Metadata {
  const t = toolById(params.tool);
  if (!t) return {};
  return {
    title: { absolute: `${t.name}: ${t.line} | ${SITE_NAME}` },
    description: `${t.intro} From independent stores' daily prices.`,
    robots: { index: false, follow: true },
    alternates: { canonical: `/premium/${t.id}` },
  };
}

export default function GoldToolPage({ params }: Props) {
  const t = toolById(params.tool);
  if (!t) notFound();
  const markets = Object.fromEntries(GOLD_MARKETS.flatMap((m) => {
    const f = readGold(m);
    return f ? [[m, { preview: previewOf(t.id, f), through: f.through }]] : [];
  }));
  return (
    <div className="pb-6">
      <ToolSwitch id={t.id} markets={markets} />
    </div>
  );
}
