import { describe, expect, it } from 'vitest';
import {
  endRhymeKey,
  endRhymesFor,
  NEAR_RHYME_LIMIT,
  nearRhymeKeys,
  nearRhymesFor,
} from './near-rhymes';
import { buildStrictRhymeMap, RHYME_MAX_RANK, type RhymeDeps } from './rhymes';

const PRON: Record<string, string> = {
  ground: 'G R AW1 N D',
  found: 'F AW1 N D',
  background: 'B AE1 K G R AW2 N D',
  ultrasound: 'AH1 L T R AH0 S AW2 N D',
  mount: 'M AW1 N T',
  account: 'AH0 K AW1 N T',
  duck: 'D AH1 K',
  slut: 'S L AH1 T',
  cut: 'K AH1 T',
  understand: 'AH2 N D ER0 S T AE1 N D',
  the: 'DH AH0',
};
const words = Object.keys(PRON);

function deps(rankOf: RhymeDeps['rankOf'] = (w) => words.indexOf(w)): RhymeDeps {
  return { lookupPronunciation: (w) => PRON[w]?.split(' '), rankOf };
}

describe('nearRhymeKeys', () => {
  it.each([
    ['AY M', ['AY N', 'AY NG']],
    ['AH V', ['AH DH', 'AH Z', 'AH ZH', 'AH F']],
    ['EY', []], // no consonant to change
    ['IH R', []], // r has no neighbour
    ['AE CH ER', ['AE JH ER']],
  ])('%s → %j', (key, expected) => {
    expect(nearRhymeKeys(key)).toEqual(expected);
  });
});

describe('nearRhymesFor', () => {
  const map = buildStrictRhymeMap(words, deps().lookupPronunciation);

  it.each([
    ['ground', ['mount', 'account']], // same length first
    ['duck', ['cut']], // and nothing unpromoted
    ['nosuchword', []],
  ])('%s → %j', (word, expected) => {
    expect(nearRhymesFor(word, map, deps())).toEqual(expected);
  });

  it('leaves out words too rare to be useful', () => {
    expect(
      nearRhymesFor(
        'ground',
        map,
        deps(() => RHYME_MAX_RANK)
      )
    ).toEqual([]);
  });

  it('stops at NEAR_RHYME_LIMIT', () => {
    const many = Array.from({ length: NEAR_RHYME_LIMIT + 5 }, (_, i) => `a${i}`);
    expect(nearRhymesFor('duck', new Map([['AH T', many]]), deps())).toHaveLength(NEAR_RHYME_LIMIT);
  });
});

describe('end rhymes', () => {
  it.each([
    ['background', 'AW N D'],
    ['ground', null], // its last stress is its main stress
    ['understand', null],
    ['the', null], // no stress at all
  ])('endRhymeKey(%s) → %s', (word, expected) => {
    expect(endRhymeKey(PRON[word]!.split(' '))).toBe(expected);
  });

  it('finds words that end like the headword but are stressed earlier', () => {
    const endMap = buildStrictRhymeMap(words, deps().lookupPronunciation, endRhymeKey);
    expect(endRhymesFor('found', endMap, deps())).toEqual(['background', 'ultrasound']);
    expect(endRhymesFor('duck', endMap, deps())).toEqual([]);
  });
});
