import { reverseTranslateSync, translateSync } from 'ingglish';
import { describe, expect, it } from 'vitest';
import { arpabetToShavian, shavianToArpabet } from './index';

const toShavian = (text: string) => translateSync(text, { format: 'shavian' });
const toEnglish = (text: string) => reverseTranslateSync(text, { format: 'shavian' });

describe('Shavian', () => {
  it.each(['cat', 'bird', 'car', 'air', 'shore', 'think', 'the', 'hello', 'world', 'cat dog'])(
    'round-trips "%s"',
    (text) => {
      expect(toEnglish(toShavian(text))).toBe(text);
    }
  );

  it.each([
    ['star', '𐑸', 'AA+R'],
    ['care', '𐑺', 'EH+R'],
    ['store', '𐑹', 'AO+R'],
    ['beer', '𐑽', 'IH+R'],
    ['the', '𐑩', 'schwa'],
    ['cup', '𐑳', 'stressed AH'],
  ])('writes "%s" with %s (%s)', (word, letter) => {
    expect(toShavian(word)).toContain(letter);
  });

  it('keeps punctuation', () => {
    expect(toShavian('hello!')).toMatch(/^[\u{10450}-\u{1047F}]+!$/u);
  });

  it('leaves text in other scripts unchanged', () => {
    expect(toEnglish('')).toBe('');
    expect(toEnglish('hello')).toBe('hello');
    expect(shavianToArpabet('hello123')).toBeNull();
  });

  it('writes nothing for an unknown phoneme', () => {
    expect(arpabetToShavian(['XX'])).toBe('');
  });
});
