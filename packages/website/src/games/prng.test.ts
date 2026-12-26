import { describe, expect, it } from 'vitest';
import { mulberry32, pickByTier } from './prng';

describe('pickByTier', () => {
  const pool = ([3, 1, 2] as const).flatMap((tier) =>
    Array.from({ length: 8 }, (_, id) => ({ id, tier }))
  );
  const pick = (seed: number, count = 10) => pickByTier(pool, mulberry32(seed), count);

  it.each([
    { count: 10, expected: [1, 1, 1, 2, 2, 2, 2, 3, 3, 3] },
    { count: 5, expected: [1, 2, 2, 2, 3] },
    { count: 14, expected: [1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3] },
  ])('picks $count items, easiest first', ({ count, expected }) => {
    expect(pick(7, count).map((q) => q.tier)).toEqual(expected);
  });

  it('repeats a pick for the same seed and varies it between seeds', () => {
    expect(pick(1)).toEqual(pick(1));
    expect(pick(1)).not.toEqual(pick(2));
    expect(new Set(pick(1)).size).toBe(10);
  });
});
