import { describe, expect, it } from 'vitest';
import { getCustomPronunciation } from './custom-words';
import { contextCues, HETERONYMS, isPastRead, pronounceInContext } from './heteronyms';

/** Splits text the way the translator does, into separators and words. */
const tokenize = (text: string) => text.split(/([A-Za-z]+(?:'[a-z]+)*)/);

function pronounce(text: string, word: string): string | undefined {
  const tokens = tokenize(text);
  const index = tokens.findIndex((token) => token.toLowerCase() === word);
  return pronounceInContext(word, tokens, index)?.join(' ');
}

describe('contextCues', () => {
  it.each([
    ['a word alone', 'read', ['<^', '>.', '<^>.']],
    ['two words each side', 'I have read the book', ['<have', '<<i', '>the', '>>book', '*book']],
    ['a sentence start', 'Stop. Read it', ['<^', '>it', '<^>it']],
    ['a sentence break', 'Stop, read, then', ['<.', '>.']],
    ['a capital', 'I Read', ['<i', '>.', '^']],
    ['words further on', 'I read it all day, then', ['<i', '>it', '>>all', '*all', '*day']],
    ['a hyphen', 'well-read man', ['<-', '>man']],
    ['word endings', 'quickly read books', ['<quickly', '<~ly', '>books', '>~s']],
    ['a break beyond the next word', 'so, I read it, then', ['<i', '>it']],
  ])('lists the cues of %s', (_name, text, expected) => {
    const tokens = tokenize(text);
    const index = tokens.findIndex((token) => token.toLowerCase() === 'read');
    expect(contextCues(tokens, index)).toEqual(expected);
  });
});

describe('pronounceInContext', () => {
  it.each([
    ['to read it', 'read', 'R IY1 D'],
    ['I have read it', 'read', 'R EH1 D'],
    ['read', 'read', 'R IY1 D'],
    ['Close', 'close', 'K L OW1 S'],
    ['to close the door', 'close', 'K L OW1 Z'],
    ['the cat', 'cat', undefined],
  ])('in "%s" says "%s" as %s', (text, word, expected) => {
    expect(pronounce(text, word)).toBe(expected);
  });

  it('leans to the likelier reading next to a word it knows nothing about', () => {
    expect(pronounce('xyzzy wind xyzzy', 'wind')).toBe('W IH1 N D');
  });
});

it.each([
  ['I have red it', true],
  ['a red car', false],
])('tells whether "red" in "%s" is the past of "read"', (text, expected) => {
  expect(isPastRead(tokenize(text), tokenize(text).indexOf('red'))).toBe(expected);
});

it('gives every heteronym its usual reading as the dictionary pronunciation', () => {
  for (const [word, { usual }] of HETERONYMS) {
    expect(getCustomPronunciation(word)).toEqual(usual);
  }
});
