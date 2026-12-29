/** Seedable RNG (mulberry32). Returns floats in [0, 1). Deterministic for tests. */
export type Rng = () => number;

export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}

export function randomBetween(rng: Rng, min: number, max: number): number {
  return min + (max - min) * rng();
}

/** Weighted pick. Items with weight <= 0 are never chosen. Throws if nothing is pickable. */
export function weightedPick<T>(rng: Rng, items: readonly T[], weightOf: (item: T) => number): T {
  let total = 0;
  for (const item of items) total += Math.max(0, weightOf(item));
  if (total <= 0) throw new Error('weightedPick: no selectable items');
  let roll = rng() * total;
  for (const item of items) {
    const w = Math.max(0, weightOf(item));
    if (w <= 0) continue;
    if (roll < w) return item;
    roll -= w;
  }
  // Floating point edge: return last selectable item.
  for (let i = items.length - 1; i >= 0; i--) {
    if (weightOf(items[i]) > 0) return items[i];
  }
  throw new Error('unreachable');
}
