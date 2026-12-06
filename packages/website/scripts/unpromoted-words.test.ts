import { describe, expect, it } from 'vitest';
import { isUnpromoted } from './unpromoted-words';

describe('isUnpromoted', () => {
  it.each([
    ['luck', false],
    ['why', false], // y is its only vowel letter
    ['fuck', true],
    ['wops', true], // the last word of the list
    ['anal', true], // the first
    ['re', true], // half of "you're"
    ['lb', true], // an abbreviation: no vowel letter
  ])('%s → %s', (word, expected) => {
    expect(isUnpromoted(word)).toBe(expected);
  });
});
