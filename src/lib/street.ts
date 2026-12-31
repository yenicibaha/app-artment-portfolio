/** Floors of every house in the street, left to right. Every flat without an app is dark, until somebody knocks. */
export const street = [9, 12, 10, 13, 11, 14, 10, 12, 9, 11, 10];
const FEW = [[4, 1], [2, 2], [0, 4], [1, 6], [3, 7], [6, 7], [8, 8], [10, 9], [7, 11], [3, 12], [5, 13]];

/** Gives `n` apps a flat each, as [house, floor], always upwards and never twice in the same house in a row. */
export function flatsFor(n: number): number[][] {
  if (n === 1) return [FEW[0]];
  if (n <= FEW.length) return Array.from({ length: n }, (_, i) => FEW[Math.round((i * (FEW.length - 1)) / (n - 1))]);
  const out = [FEW[0]], taken = new Set(["4-1"]);
  for (let i = 1; i < n; i++) {
    let floor = 1 + Math.round((i * 12) / (n - 1)), best = -1, far = -1;
    for (; best < 0 && floor > 0; best < 0 && floor--) street.forEach((tall, b) => {
      if (floor >= tall || taken.has(`${b}-${floor}`)) return;
      const gap = Math.min(...out.slice(-4).map(([h], k, all) => Math.abs(h - b) * (all.length - k === 1 ? 1 : 2))), use = gap && Math.min(gap, 4) - Math.abs(((b * 7 + i * 5) % 11) - 5) * 0.1;
      if (use > far) { far = use; best = b; }
    });
    taken.add(`${best}-${floor}`); out.push([best, floor]);
  }
  return out;
}
