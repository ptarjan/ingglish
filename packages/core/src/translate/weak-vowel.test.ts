import { describe, expect, it } from 'vitest';
import { reverseTranslateSync, translateSync } from '../index';

// The weak vowel (AH0, as in "about") is spelled "uh", like the vowel of "cup".
describe('weak vowel', () => {
  it.each([
    ['about', 'uhbout'],
    ['the', 'dhuh'],
    ['a', 'uh'],
    ['and', 'and'],
    ['away', 'uhway'],
    ['awhile', 'uhwail'],
    ['around', 'uhround'],
    ['problem', 'probluhm'],
    ['usual', 'yoozhuhwuhl'],
    ['drawing', 'drawing'],
    ['law', 'law'],
    ['star', 'star'],
  ])('spells %s as %s and reads it back', (english, ingglish) => {
    expect(translateSync(english)).toBe(ingglish);
    expect(reverseTranslateSync(ingglish)).toBe(english);
  });
});
