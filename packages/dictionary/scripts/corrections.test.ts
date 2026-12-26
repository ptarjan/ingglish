import { ARPABET_CONSONANTS, ARPABET_VOWELS } from '@ingglish/phonemes';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  applyCorrections,
  type Corrections,
  parseCorrections,
  readCorrections,
} from './corrections';

const example = parseCorrections(
  'word\tpronunciations\tfound by\tconfirmed by\twhy\n' +
    'om\tOW1 M | AO1 M\tread-through\tsecond reader, Moby\tmantra; long O\n'
);

it('parses a row', () => {
  expect([...example]).toEqual([
    [
      'om',
      {
        confirmedBy: 'second reader, Moby',
        foundBy: 'read-through',
        pronunciations: [
          ['OW1', 'M'],
          ['AO1', 'M'],
        ],
        why: 'mantra; long O',
      },
    ],
  ]);
});

it("replaces the listed words' pronunciations and adds no word", () => {
  const variants = new Map([['cat', [['K', 'AE1', 'T']]]]);
  expect(applyCorrections(variants, example)).toEqual(variants);
  expect(applyCorrections(new Map([...variants, ['om', [['AA1', 'M']]]]), example)).toEqual(
    new Map([
      ...variants,
      [
        'om',
        [
          ['OW1', 'M'],
          ['AO1', 'M'],
        ],
      ],
    ])
  );
});

describe('corrections.tsv', () => {
  const symbols = new Set([
    ...ARPABET_CONSONANTS,
    ...[...ARPABET_VOWELS].flatMap((vowel) => ['0', '1', '2'].map((stress) => vowel + stress)),
  ]);
  let corrections: Corrections;

  beforeAll(async () => {
    corrections = await readCorrections();
  });

  it('corrects known mistakes', () => {
    expect(corrections.get('thyme')?.pronunciations).toEqual([['T', 'AY1', 'M']]);
    expect(corrections.get('gibberish')?.pronunciations[0]?.[0]).toBe('JH');
    expect(corrections.get('triage')?.pronunciations[0]).toEqual(['T', 'R', 'IY1', 'AA2', 'ZH']);
  });

  it.each([
    ['diesel', 'D IY1 Z AH0 L'],
    ['doorknob', 'D AO1 R N AA2 B'],
    ['doorknobs', 'D AO1 R N AA2 B Z'],
    ['menswear', 'M EH1 N Z W EH2 R'],
    ['prairies', 'P R EH1 R IY0 Z'],
    ['really', 'R IY1 L IY0'],
    ['substantiate', 'S AH0 B S T AE1 N SH IY0 EY2 T'],
    ['transmission', 'T R AE0 N Z M IH1 SH AH0 N'],
    ['transmitter', 'T R AE0 N Z M IH1 T ER0'],
    ['yours', 'Y AO1 R Z'],
    ['yourself', 'Y AO0 R S EH1 L F'],
    ['yourselves', 'Y AO0 R S EH1 L V Z'],
  ])('says "%s" like its family', (word, expected) => {
    expect(corrections.get(word)?.pronunciations[0]?.join(' ')).toBe(expected);
  });

  it.each([
    ['chiropractic', 'K AY2 R AH0 P R AE1 K T IH0 K'],
    ["chiropractor's", 'K AY1 R AH0 P R AE2 K T ER0 Z'],
    ['hustler', 'HH AH1 S L ER0'],
    ['rattler', 'R AE1 T L ER0'],
    ['settler', 'S EH1 T L ER0'],
    ['wrestler', 'R EH1 S L ER0'],
  ])('puts the usual reading of "%s" first', (word, expected) => {
    expect(corrections.get(word)?.pronunciations[0]?.join(' ')).toBe(expected);
  });

  it('has legal pronunciations and a reason for every word', () => {
    const bad = [...corrections].filter(
      ([, { confirmedBy, foundBy, pronunciations, why }]) =>
        pronunciations.some((p) => p.some((symbol) => !symbols.has(symbol))) ||
        new Set(pronunciations.map((p) => p.join(' '))).size !== pronunciations.length ||
        [confirmedBy, foundBy, why].includes('')
    );
    expect(bad).toEqual([]);
  });
});
