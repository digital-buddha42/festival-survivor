/**
 * Mulberry32. Advancing the seed is the only source of randomness in the
 * engine, which keeps a run reproducible from its starting seed.
 */
export function nextRandom(seed: number): { seed: number; value: number } {
  let s = (seed + 0x6d2b79f5) | 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { seed: s, value: ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
}

export function randomInt(seed: number, min: number, max: number): { seed: number; value: number } {
  const r = nextRandom(seed);
  return { seed: r.seed, value: Math.floor(min + r.value * (max - min + 1)) };
}

/** Picks an index from `weights` proportionally. Returns -1 for an empty list. */
export function weightedIndex(seed: number, weights: number[]): { seed: number; value: number } {
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return { seed: nextRandom(seed).seed, value: -1 };
  const r = nextRandom(seed);
  let roll = r.value * total;
  for (let i = 0; i < weights.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return { seed: r.seed, value: i };
  }
  return { seed: r.seed, value: weights.length - 1 };
}
