import { describe, expect, it } from 'vitest';
import { parseCorrections } from './corrections';
import { correctDictionary, fillTemplate, parseEntries } from './export-cmudict';

const vocabulary = new Set([
  'cake',
  'caught',
  'glasses',
  'jogging',
  'market',
  'needed',
  'online',
  'pancreas',
  'pizzas',
  'recital',
  'remind',
  'secret',
]);

const corrections = parseCorrections(
  [
    ['word', 'pronunciations', 'found by', 'confirmed by', 'why'],
    ['gibberish', 'JH IH1 B ER0 IH0 SH', 'read-through', 'second reader, Moby', 'JH, not G'],
    ['glasses', 'G L AE1 S IH0 Z', 'second look', 'second reader', 'made-up alternate'],
    ['hors', 'AO1 R', 'hand', 'hand', 'silent H and S'],
    ['needed', 'N IY1 D AH0 D', 'hand', 'hand', 'as upstream has it'],
    ['om', 'OW1 M | AO1 M | AA1 M', 'hand, read-through', 'hand; second reader', 'long O'],
  ]
    .map((row) => row.join('\t'))
    .join('\n')
);

const correctAll = (lines: string[], listed = new Map() as typeof corrections) =>
  correctDictionary(lines.join('\n') + '\n', vocabulary, listed);

const toLines = (text: string): string[] => text.trimEnd().split('\n');

const correct = (...lines: string[]): string[] => toLines(correctAll(lines).text);

describe('correctDictionary', () => {
  it.each([
    ['needed N IY1 D AH0 D', 'needed N IY1 D IH0 D'],
    ['online AO1 N L AY2 N', 'online AA1 N L AY2 N'],
    ['caught K AA1 T', 'caught K AO1 T'],
    ['recital R AH0 S AY1 T AH0 L', 'recital R IH0 S AY1 T AH0 L'],
    ['pancreas P AE1 N K R IY0 AH0 S', 'pancreas P AE1 NG K R IY0 AH0 S'],
    ['top-secret T AA1 P S IY1 K R AH0 T', 'top-secret T AA1 P S IY1 K R IH0 T'],
    ["market's M AA1 R K AH0 T", "market's M AA1 R K AH0 T"],
    ['aachen AA1 K AH0 N # place', 'aachen AA1 K AH0 N # place'],
  ])('%s → %s', (line, expected) => {
    expect(correct(line)).toEqual([expected]);
  });

  it.each([
    ['include IH2 N K L UW1 D', 'prefix boundary'],
    ['pancake P AE1 N K EY2 K', 'compound boundary'],
    ['remind R IY0 M AY1 N D', 're- with a full vowel'],
    ['around ER0 AW1 N D', 'spelling choice of Ingglish'],
    ['unhappy AH0 N HH AE1 P IY0', 'spelling choice of Ingglish'],
    ['ahmed AA1 M AH0 D', 'name'],
    ['kawasaki K AA2 W AA0 S AA1 K IY0', 'name'],
    ['read R EH1 D', 'homograph'],
    ['jogging JH AA1 G IH0 NG', 'exception'],
    ['constructor K AH0 N S T R AH1 K T ER0', 'object property name'],
    ['emoticon IH0 M OW1 T IH0 K AA2 N', 'nothing to correct'],
  ])('leaves "%s" alone (%s)', (line) => {
    expect(correct(line)).toEqual([line]);
  });

  it('spells every variant NG before K', () => {
    expect(correct('anxious AE1 NG K SH AH0 S', 'anxious(2) AE1 NG SH AH0 S')).toEqual([
      'anxious AE1 NG K SH AH0 S',
      'anxious(2) AE1 NG SH AH0 S',
    ]);
    expect(correct('pancreas P AE1 N K R IY0', 'pancreas(2) P AE1 N K R IY0 AH0 S')[1]).toBe(
      'pancreas(2) P AE1 NG K R IY0 AH0 S'
    );
  });

  it('swaps the first pronunciation with the better one already listed', () => {
    expect(correct('monday M AH1 N D IY0', 'monday(2) M AH1 N D EY2')).toEqual([
      'monday M AH1 N D EY2',
      'monday(2) M AH1 N D IY0',
    ]);
  });

  it("keeps upstream's stress marks for a pronunciation it lists", () => {
    expect(correct('saturdays S AE1 T ER0 D IY0 Z', 'saturdays(2) S AE1 T ER0 D EY0 Z')).toEqual([
      'saturdays S AE1 T ER0 D EY0 Z',
      'saturdays(2) S AE1 T ER0 D IY0 Z',
    ]);
  });

  it('never lists a pronunciation twice', () => {
    const lines = ['needed N IY1 D IH0 D', 'needed(2) N IY1 D AH0 D'];
    expect(correct(...lines)).toEqual(lines);
  });

  it('reports each changed word with its reason', () => {
    const { changes } = correctAll(['needed N IY1 D AH0 D', 'cake K EY1 K']);
    expect(changes).toEqual([
      {
        confirmedBy: 'rule',
        corrected: 'N IY1 D IH0 D',
        note: 'one vowel for each weak ending',
        reasons: ['weak ending'],
        upstream: 'N IY1 D AH0 D',
        word: 'needed',
      },
    ]);
  });
});

describe('correctDictionary with a list of corrections', () => {
  it.each([
    [
      'replaces a pronunciation',
      ['gibberish G IH1 B ER0 IH0 SH'],
      ['gibberish JH IH1 B ER0 IH0 SH'],
    ],
    [
      'removes alternates, and keeps the comment of the line that stays',
      ['hors HH AO1 R Z # foreign', 'hors(2) AO2 R # old', 'horse HH AO1 R S'],
      ['hors AO1 R # foreign', 'horse HH AO1 R S'],
    ],
    [
      'adds alternates after the last line of the word',
      ['om AO1 M # x', 'om(2) AH1 M', 'omaha OW1 M AH0 HH AA2'],
      ['om OW1 M # x', 'om(2) AO1 M', 'om(3) AA1 M', 'omaha OW1 M AH0 HH AA2'],
    ],
    ['keeps the rules off', ['needed N IY1 D AH0 D'], ['needed N IY1 D AH0 D']],
    ['adds no word', ['cake K EY1 K'], ['cake K EY1 K']],
  ])('%s', (_name, lines, expected) => {
    expect(toLines(correctAll(lines, corrections).text)).toEqual(expected);
  });

  it.each([
    [
      'the correction alone',
      ['om AO1 M'],
      {
        confirmedBy: 'hand; second reader',
        corrected: 'OW1 M | AO1 M | AA1 M',
        note: 'long O',
        reasons: ['hand', 'read-through'],
        upstream: 'AO1 M',
        word: 'om',
      },
    ],
    [
      'the correction and a rule whose work it keeps',
      ['glasses G L AE1 S AH0 Z', 'glasses(2) G L AA1 S'],
      {
        confirmedBy: 'rule; second reader',
        corrected: 'G L AE1 S IH0 Z',
        note: 'one vowel for each weak ending; made-up alternate',
        reasons: ['weak ending', 'second look'],
        upstream: 'G L AE1 S AH0 Z | G L AA1 S',
        word: 'glasses',
      },
    ],
    [
      'the correction, not a rule whose work it undoes',
      ['needed N IY1 D AH0 D', 'needed(2) N IY1 D'],
      {
        confirmedBy: 'hand',
        corrected: 'N IY1 D AH0 D',
        note: 'as upstream has it',
        reasons: ['hand'],
        upstream: 'N IY1 D AH0 D | N IY1 D',
        word: 'needed',
      },
    ],
  ])('gives as the reason %s', (_name, lines, expected) => {
    expect(correctAll(lines, corrections).changes).toEqual([expected]);
  });
});

describe('fillTemplate', () => {
  const values = new Map([['weak ending', '1,445']]);

  it('fills in each value', () => {
    expect(fillTemplate('{{weak ending}} words', values)).toBe('1,445 words');
  });

  it('refuses a name it has no value for', () => {
    expect(() => fillTemplate('{{wek ending}}', values)).toThrow('wek ending');
  });
});

describe('parseEntries', () => {
  it('splits the variant number and the comment from the word', () => {
    expect(parseEntries('dail(2) D OY1 L # org, irish\n')).toEqual([
      { comment: ' # org, irish', head: 'dail(2)', phonemes: ['D', 'OY1', 'L'], word: 'dail' },
    ]);
  });
});
