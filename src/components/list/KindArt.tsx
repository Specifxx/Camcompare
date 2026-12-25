// A small drawing for each kind of camera and lens: flat faces lit by the kind's own colour (globals.css, the `wall` block, `data-k`).
// Ours, and generic on purpose: no maker's camera, badge or logo. Client-safe.
type Face = [light: 1 | 2 | 3 | 4, path: string];

const disc = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
/** A lens front: barrel, glass, glint. */
const glass = (cx: number, cy: number, r: number): Face[] => [
  [4, disc(cx, cy, r)],
  [2, disc(cx, cy, r * 0.72)],
  [4, disc(cx, cy, r * 0.42)],
  [3, disc(cx - r * 0.28, cy - r * 0.3, r * 0.2)],
];
/** A lens lying on its side: mount, barrel, two rings, front. */
const barrel = (len: number, back: number, front: number): Face[] => {
  const x = (36 - len) / 2;
  return [
    [4, `M${x} ${18 - back / 2}h3v${back}h-3z`],
    [1, `M${x + 3} ${18 - back / 2}L${x + len - 4} ${18 - front / 2}v${front}L${x + 3} ${18 + back / 2}z`],
    [2, `M${x + len - 4} ${18 - front / 2 - 1}h4v${front + 2}h-4z`],
    [4, `M${x + len * 0.42} ${18 - (back + front) / 4}h2.4v${(back + front) / 2}h-2.4zM${x + len * 0.62} ${18 - (back + front) / 4}h1.4v${(back + front) / 2}h-1.4z`],
    [3, `M${x + 3} ${18 - back / 2 + 1.6}L${x + len - 4} ${18 - front / 2 + 1.6}v1.6L${x + 3} ${18 - back / 2 + 3.2}z`],
  ];
};

const DRAWN: Record<string, Face[]> = {
  all: [
    [1, "M5 5h11v11H5z"],
    [2, "M20 5h11v11H20z"],
    [3, "M5 20h11v11H5z"],
    [4, "M20 20h11v11H20z"],
  ],
  mirrorless: [[2, "M14 8h8l1.5 4h-11z"], [1, "M5 11h26a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V13a2 2 0 0 1 2-2z"], [4, "M3 14h5v12H3z"], ...glass(19.5, 20, 7.5)],
  dslr: [[2, "M12 5h12l3 7H9z"], [1, "M4 11h28a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V13a2 2 0 0 1 2-2z"], [4, "M2 13h7v18H4a2 2 0 0 1-2-2z"], ...glass(20.5, 21, 8.5)],
  compact: [[2, "M8 9h6v3H8z"], [1, "M5 11h26a2.5 2.5 0 0 1 2.5 2.5v12A2.5 2.5 0 0 1 31 28H5a2.5 2.5 0 0 1-2.5-2.5v-12A2.5 2.5 0 0 1 5 11z"], [3, "M24 13.5h6v3h-6z"], ...glass(16, 20.5, 5.6)],
  "medium-format": [[2, "M9 4h18v6H9z"], [1, "M6 9h24a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2z"], ...glass(18, 20.5, 8.6)],
  rangefinder: [[2, "M4 10h28v5H4z"], [1, "M4 15h28v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"], [3, "M7 11.4h4v2.4H7zM24 11.4h5v2.4h-5z"], ...glass(18, 21, 6.4)],
  action: [[2, "M11 6h8v3h-8z"], [1, "M8 8h20a3 3 0 0 1 3 3v15a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V11a3 3 0 0 1 3-3z"], [3, "M8.5 19h8v6.5h-8z"], ...glass(23, 15.5, 5.6)],
  "360": [[1, "M14 3h8a3 3 0 0 1 3 3v24a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z"], [2, "M15.5 21h5v5h-5z"], ...glass(18, 11.5, 5.6)],
  cinema: [[2, "M9 4h18v3h-3v4h-3V7h-6v4h-3V7H9z"], [1, "M8 11h22a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V13a2 2 0 0 1 2-2z"], [4, "M1.5 14H6v11H1.5z"], [3, "M22 14h7v5h-7z"], ...glass(14.5, 20, 5.6)],
  drone: [[4, "M7 12l8 5-1.4 2.2L6 14.200zM29 12l-8 5 1.4 2.200L30 14.200z"], [2, "M1 9h12v2.400H1zM23 9h12v2.400H23z"], [1, "M12 15h12a3 3 0 0 1 3 3v3a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3v-3a3 3 0 0 1 3-3z"], ...glass(18, 24, 4)],
  "smart-glasses": [[2, "M2 13h32v3H2z"], [1, "M3 14h12v5a6 6 0 0 1-12 0zM21 14h12v5a6 6 0 0 1-12 0z"], [4, "M5.5 16.500h7V19a3.5 3.5 0 0 1-7 0zM23.5 16.500h7V19a3.5 3.5 0 0 1-7 0z"], [3, disc(4.6, 14.6, 1.1)]],
  "ultra-wide": barrel(15, 16, 25),
  wide: barrel(18, 16, 19),
  standard: barrel(22, 16, 18),
  telephoto: barrel(29, 14, 18),
  "super-telephoto": barrel(35, 12, 23),
  macro: [...barrel(24, 17, 14)],
};

export function KindArt({ kind }: { kind: string }) {
  return (
    <svg aria-hidden viewBox="0 0 36 36" data-k={kind} className="kind-art">
      {(DRAWN[kind] ?? DRAWN.all).map(([light, d], i) => (
        <path key={i} d={d} className={`ka-${light}`} />
      ))}
    </svg>
  );
}
