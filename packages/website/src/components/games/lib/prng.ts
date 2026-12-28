/**
 * Seeded PRNG (mulberry32) and Fisher-Yates shuffle.
 * Shared across all games for reproducible randomness.
 */

export function mulberry32(seed: number): () => number {
  // eslint-disable-next-line unicorn/prefer-math-trunc -- intentional int32 coercion for PRNG
  let s = seed | 0;
  return () => {
    // eslint-disable-next-line unicorn/prefer-math-trunc -- intentional int32 coercion for PRNG
    s = (s + 0x6d_2b_79_f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/**
 * Pick `count` items that get harder as they go: up to 3 easy, then medium, then
 * up to 3 hard, shuffled within each tier.
 */
export function pickByTier<T extends { tier: 1 | 2 | 3 }>(
  pool: T[],
  rng: () => number,
  count: number
): T[] {
  const [easy, medium, hard] = ([1, 2, 3] as const).map((tier) =>
    shuffle(
      pool.filter((item) => item.tier === tier),
      rng
    )
  ) as [T[], T[], T[]];
  const edgeCount = Math.min(3, Math.floor(count * 0.3));

  return [
    ...easy.slice(0, edgeCount),
    ...medium.slice(0, count - 2 * edgeCount),
    ...hard.slice(0, edgeCount),
  ];
}

export function shuffle<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const swapped = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = swapped;
  }
  return arr;
}
