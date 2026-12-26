import { reverseTranslateSync, translateSync } from 'ingglish';
import { describe, expect, it } from 'vitest';
import { arpabetToDeseret, deseretToArpabet } from './index';

const toDeseret = (text: string) => translateSync(text, { format: 'deseret' });
const toEnglish = (text: string) => reverseTranslateSync(text, { format: 'deseret' });

describe('Deseret', () => {
  it.each([
    'cat',
    'bird',
    'car',
    'air',
    'shore',
    'think',
    'the',
    'hello',
    'world',
    'use',
    'cute',
    'cat dog',
  ])('round-trips "%s"', (text) => {
    expect(toEnglish(toDeseret(text))).toBe(text);
  });

  it('reads capitals like small letters', () => {
    expect(deseretToArpabet('\u{10412}\u{1043A}')).toEqual(['B', 'B']);
  });

  it('keeps punctuation', () => {
    expect(toDeseret('hello!')).toMatch(/^[\u{10400}-\u{1044F}]+!$/u);
  });

  it('leaves text in other scripts unchanged', () => {
    expect(toEnglish('')).toBe('');
    expect(toEnglish('hello')).toBe('hello');
    expect(deseretToArpabet('hello123')).toBeNull();
  });

  it('writes nothing for an unknown phoneme', () => {
    expect(arpabetToDeseret(['XX'])).toBe('');
  });
});
