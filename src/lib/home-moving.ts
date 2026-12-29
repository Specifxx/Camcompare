/** Which step stands in the middle for how far a section has travelled up the window: 0 as it comes into view, 1 as it leaves. */
export function boardAt(progress: number, count: number): number {
  return Math.max(0, Math.min(count - 1, Math.floor(progress * count)));
}
