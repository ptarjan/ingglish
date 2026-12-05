import { describe, expect, it } from 'vitest';
import { correctDictionary, parseEntries } from './export-cmudict';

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

const correct = (...lines: string[]): string[] =>
  correctDictionary(lines.join('\n') + '\n', vocabulary)
    .text.trimEnd()
    .split('\n');

describe('correctDictionary', () => {
  it.each([
    ['needed N IY1 D AH0 D', 'needed N IY1 D IH0 D'],
    ['online AO1 N L AY2 N', 'online AA1 N L AY2 N'],
    ['caught K AA1 T', 'caught K AO1 T'],
    ['recital R AH0 S AY1 T AH0 L', 'recital R IH0 S AY1 T AH0 L'],
    ['pancreas P AE1 N K R IY0 AH0 S', 'pancreas P AE1 NG K R IY0 AH0 S'],
    ['thyme TH AY1 M', 'thyme T AY1 M'],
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

  it('reports each change with its reasons', () => {
    const { changes } = correctDictionary('needed N IY1 D AH0 D\ncake K EY1 K\n', vocabulary);
    expect(changes).toEqual([
      { after: 'N IY1 D IH0 D', before: 'N IY1 D AH0 D', head: 'needed', reasons: ['weak ending'] },
    ]);
  });
});

describe('parseEntries', () => {
  it('splits the variant number and the comment from the word', () => {
    expect(parseEntries('dail(2) D OY1 L # org, irish\n')).toEqual([
      { comment: ' # org, irish', head: 'dail(2)', phonemes: ['D', 'OY1', 'L'], word: 'dail' },
    ]);
  });
});
