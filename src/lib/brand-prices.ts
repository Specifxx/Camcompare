type Model = { slug: string; name: string; lowestNew: number | null; lowestUsed: number | null };

// Keep new and used separate. A launch price or kit price isn't a body offer.
export function brandPrices(models: readonly Model[]) {
  return (["New", "Used"] as const).flatMap(condition => {
    let best: { condition: typeof condition; model: Model; cents: number } | undefined;
    for (const model of models) {
      const cents = condition === "New" ? model.lowestNew : model.lowestUsed;
      if (cents == null || !Number.isSafeInteger(cents) || cents <= 0) continue;
      if (!best || cents < best.cents) best = { condition, model, cents };
    }
    return best ? [best] : [];
  });
}
