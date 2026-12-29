// The words the home page's scroll story types: the start of the product's own name, as a shopper would type it. Pure.
const plain = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/α/g, "a")
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, " ")
    .trim();

/** "40 000" as a shopper writes it. */
const typed = (words: string[]) => words.join(" ").replace(/\b(\d{1,3}) 000\b/g, "$1,000");

const has = (name: string, words: string[]) => {
  const n = plain(name);
  return words.every((w) => n.includes(w));
};

/** The longest start of the name, up to four words, that finds another of `names` too; else its first four words. */
export function storyQuery(name: string, names: readonly string[]): string {
  const words = plain(name).split(" ").slice(0, 4);
  for (let n = words.length; n > 0; n--) {
    const some = words.slice(0, n);
    if (some.join(" ").length >= 4 && names.filter((o) => has(o, some)).length > 1) return typed(some);
  }
  return typed(words);
}

/** What a search for those words finds, in the list's own order. */
export const storyFinds = <T extends { name: string }>(query: string, list: readonly T[]): T[] => list.filter((x) => has(x.name, plain(query).split(" ")));

/** The last `days` days of a price that is recorded only when it changes: each day holds the last price recorded by then. */
export function daysOf(points: readonly (readonly [day: number, cents: number])[], today: number, days = 90): (number | null)[] {
  return Array.from({ length: days }, (_, i) => {
    let at: number | null = null;
    for (const [d, c] of points) if (d <= today - days + 1 + i) at = c;
    return at;
  });
}
