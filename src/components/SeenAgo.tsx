"use client";
// "In stock as of 5 hours ago": relative in the browser, because the page
// around it is cached for hours; the exact time is in the title attribute.
// (Mobile fixes 2026-12-02, DexCompare BUG-08: never a bare "In stock".)
import { useEffect, useState } from "react";

export function agoText(iso: string, nowMs: number): string {
  const mins = Math.max(0, Math.floor((nowMs - Date.parse(iso)) / 60000));
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export default function SeenAgo({ at }: { at: string }) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => setText(agoText(at, Date.now())), [at]);
  return (
    <span title={at}>
      In stock as of {text ?? "recently"}
    </span>
  );
}

/** "Last checked 3 days ago": for a stale price, whose last read is the point (owner, 2026-12-02). */
export function LastCheckedAgo({ at }: { at: string }) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => setText(agoText(at, Date.now())), [at]);
  return (
    <span title={at}>
      Last checked {text ?? "recently"}
    </span>
  );
}
