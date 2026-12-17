// Scoring a lineup: which chickens are in place.
import type { Egg, Outcome } from './types.ts';

/**
 * A chicken is "out of place" when it is not part of the longest run that is already in order. That is the fewest
 * chickens you would have to pull out of the lineup for everyone left to be in order.
 * Ties between equally long runs are broken towards keeping chickens that sit closest to their true rank.
 */
export function scoreLineup(order: string[], eggs: Egg[]): Outcome {
  const byId = new Map(eggs.map((e) => [e.id, e]));
  const nums = order.map((id) => {
    const e = byId.get(id);
    if (!e) throw new Error(`scoreLineup: unknown egg ${id}`);
    return e.n;
  });
  const n = nums.length;
  const sorted = nums.slice().sort((a, b) => a - b);
  const rank = nums.map((v) => sorted.indexOf(v));
  const cost = rank.map((r, i) => Math.abs(r - i));

  // len[i] = longest increasing run ending at i; pen[i] = summed displacement along that run (lower is better).
  const len = new Array<number>(n).fill(1);
  const pen = cost.slice();
  const prev = new Array<number>(n).fill(-1);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < i; j++) {
      if (nums[j] < nums[i]) {
        const l = len[j] + 1;
        const p = pen[j] + cost[i];
        if (l > len[i] || (l === len[i] && p < pen[i])) {
          len[i] = l;
          pen[i] = p;
          prev[i] = j;
        }
      }
    }
  }
  let end = -1;
  for (let i = 0; i < n; i++) {
    if (end < 0 || len[i] > len[end] || (len[i] === len[end] && pen[i] < pen[end])) end = i;
  }
  const keep = new Set<number>();
  for (let i = end; i >= 0; i = prev[i]) keep.add(i);
  const inPlace: string[] = [];
  const outOfPlace: string[] = [];
  order.forEach((id, i) => (keep.has(i) ? inPlace : outOfPlace).push(id));
  return { inPlace, outOfPlace, perfect: outOfPlace.length === 0 };
}
