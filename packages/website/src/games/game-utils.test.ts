import { describe, expect, it } from 'vitest';
import { makeScoreLabel } from './game-utils';

describe('makeScoreLabel', () => {
  const labels = {
    good: 'Good job!',
    great: 'Amazing!',
    low: 'Keep trying!',
    ok: 'Not bad!',
  };
  const getLabel = makeScoreLabel(labels);

  it.each<{ expected: string; percentage: number }>([
    { expected: 'Amazing!', percentage: 90 },
    { expected: 'Amazing!', percentage: 100 },
    { expected: 'Good job!', percentage: 70 },
    { expected: 'Good job!', percentage: 89 },
    { expected: 'Not bad!', percentage: 50 },
    { expected: 'Not bad!', percentage: 69 },
    { expected: 'Keep trying!', percentage: 49 },
    { expected: 'Keep trying!', percentage: 0 },
  ])('returns "$expected" at $percentage%', ({ expected, percentage }) => {
    expect(getLabel(percentage)).toBe(expected);
  });
});
