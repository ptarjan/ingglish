import { translateSync } from 'ingglish';
import { describe, expect, it } from 'vitest';
import { arpabetToFormat } from './index';

describe('pronunciation format', () => {
  it.each([
    ['hello', 'huh-LOH'],
    ['beautiful', 'BYOO-tuh-fuhl'],
    ['cat', 'KAT'],
    ['chaos', 'KAY-os'],
    ['string', 'STRING'],
    ['star', 'STAR'],
    ['around', 'uh-ROUND'],
  ])('translates %s → %s', (word, expected) => {
    expect(translateSync(word, { format: 'pronunciation' })).toBe(expected);
  });

  it('handles words with no vowels', () => {
    expect(arpabetToFormat(['SH'], 'pronunciation')).toBe('sh');
  });
});
