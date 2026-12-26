import { describe, expect, it } from 'vitest';
import { editDistance } from './edit-distance';

describe('editDistance of strings', () => {
  it.each([
    ['hello', 'hello', 0, 'identical strings'],
    ['', 'abc', 3, 'empty source'],
    ['abc', '', 3, 'empty target'],
    ['', '', 0, 'both empty'],
    ['cat', 'bat', 1, 'single substitution'],
    ['cat', 'cats', 1, 'insertion'],
    ['cats', 'cat', 1, 'deletion'],
    ['kitten', 'sitting', 3, 'multi-edit'],
  ])('editDistance(%s, %s) → %d (%s)', (a, b, expected) => {
    expect(editDistance(a, b)).toBe(expected);
  });
});

describe('editDistance of phoneme lists', () => {
  it.each([
    [['B', 'AE', 'T'], ['B', 'AE', 'T'], 0, 'identical'],
    [[], ['B'], 1, 'empty source'],
    [['B'], [], 1, 'empty target'],
    [['B', 'AE', 'T'], ['K', 'AE', 'T'], 1, 'single substitution'],
  ] as const)('editDistance(%j, %j) → %d (%s)', (a, b, expected, _desc) => {
    expect(editDistance([...a], [...b])).toBe(expected);
  });
});
