import { describe, expect, it } from 'vitest';
import {
  inheritFromStems,
  normalizeDictionary,
  normalizeAeR,
  normalizeEnding,
  normalizeGlideR,
  normalizeInitialO,
  normalizeLotThought,
  normalizeInitialSchwaR,
  normalizeRePrefix,
  normalizeUnUpPrefix,
  normalizeVelarNasals,
  normalizeWeekday,
  type PronunciationVariants,
} from './normalize-pronunciations';

const p = (s: string): string[] => s.split(' ');

describe('normalizeLotThought', () => {
  it.each([
    // [word, phonemes, other variants, expected]
    ['caught', 'K AA1 T', [], 'K AO1 T'],
    ['awful', 'AA1 F AH0 L', [], 'AO1 F AH0 L'],
    ['chalk', 'CH AA1 K', [], 'CH AO1 K'],
    ['falling', 'F AA1 L IH0 NG', [], 'F AO1 L IH0 NG'],
    ['audience', 'AA1 D IY0 AH0 N S', ['AO1 D IY0 AH0 N S'], 'AO1 D IY0 AH0 N S'],
    ['caution', 'K AA1 SH AH0 N', ['K AO1 SH AH0 N'], 'K AO1 SH AH0 N'],
    ['coffee', 'K AA1 F IY0', ['K AO1 F IY0'], 'K AO1 F IY0'],
    ['cost', 'K AA1 S T', ['K AO1 S T'], 'K AO1 S T'],
    [
      'unaudited',
      'AH0 N AA1 D IH0 T IH0 D',
      ['AH0 N AO1 D IH0 T IH0 D'],
      'AH0 N AO1 D IH0 T IH0 D',
    ],
    // LOT words stay
    ['possible', 'P AA1 S AH0 B AH0 L', [], 'P AA1 S AH0 B AH0 L'],
    ['hostage', 'HH AA1 S T IH0 JH', [], 'HH AA1 S T IH0 JH'],
    ['bother', 'B AA1 DH ER0', [], 'B AA1 DH ER0'],
    ['bureaus', 'B Y AA1 R OW0 Z', ['B Y AO1 R OW0 Z'], 'B Y AA1 R OW0 Z'],
    ['portmanteau', 'P AO1 R T M AA0 N T OW2', [], 'P AO1 R T M AA0 N T OW2'],
    ['laughingstock', 'L AE1 F IH0 NG S T AA2 K', [], 'L AE1 F IH0 NG S T AA2 K'],
    // AA before R is "ar"
    ['starred', 'S T AA1 R D', ['S T AO1 R D'], 'S T AA1 R D'],
    ['all', 'AO1 L', [], 'AO1 L'],
    // "au"/"aw" later in the word, when it is the only LOT/THOUGHT vowel
    ['astronaut', 'AE1 S T R AH0 N AA2 T', [], 'AE1 S T R AH0 N AO2 T'],
    ['autopsy', 'AO1 T AA2 P S IY0', [], 'AO1 T AA2 P S IY0'],
    ['megawatt', 'M EH1 G AH0 W AA2 T', [], 'M EH1 G AH0 W AA2 T'],
    ['okinawa', 'OW2 K IH2 N AA1 W AH0', [], 'OW2 K IH2 N AA1 W AH0'],
    ['stardom', 'S T AA1 R D AH0 M', [], 'S T AA1 R D AH0 M'],
  ] as const)('%s', (word, phonemes, variants, expected) => {
    const all = [p(phonemes), ...variants.map(p)];
    expect(normalizeLotThought(word, p(phonemes), all)).toEqual(p(expected));
  });
});

describe('normalizeInitialO', () => {
  it.each([
    ['online', 'AO1 N L AY2 N', 'AA1 N L AY2 N'],
    ['ocular', 'AO1 K Y AH0 L ER0', 'AA1 K Y AH0 L ER0'],
    ['onset', 'AA1 N S EH2 T', 'AA1 N S EH2 T'], // already LOT
    ['often', 'AO1 F AH0 N', 'AO1 F AH0 N'], // CLOTH spelling
    ['order', 'AO1 R D ER0', 'AO1 R D ER0'], // before R
    ['along', 'AH0 L AO1 NG', 'AH0 L AO1 NG'], // not initial o
    ['song', 'S AO1 NG', 'S AO1 NG'],
    ['ow', 'OW1', 'OW1'],
    ['m', 'EH1 M', 'EH1 M'],
    ['', 'M', 'M'], // no vowel
  ])('%s', (word, phonemes, expected) => {
    expect(normalizeInitialO(word, p(phonemes))).toEqual(p(expected));
  });
});

describe('normalizeEnding', () => {
  it.each([
    ['needed', 'N IY1 D AH0 D', 'N IY1 D IH0 D'],
    ['wanted', 'W AA1 N T IH0 D', 'W AA1 N T IH0 D'],
    ['subpoenaed', 'S AH0 P IY1 N AH0 D', 'S AH0 P IY1 N AH0 D'],
    ['boxes', 'B AA1 K S AH0 Z', 'B AA1 K S IH0 Z'],
    ["fish's", 'F IH1 SH AH0 Z', 'F IH1 SH IH0 Z'],
    ['pizzas', 'P IY1 T S AH0 Z', 'P IY1 T S AH0 Z'], // "pizza" + /z/
    ["pizza's", 'P IY1 T S AH0 Z', 'P IY1 T S AH0 Z'],
    ['biggest', 'B IH1 G AH0 S T', 'B IH1 G IH0 S T'],
    ['artist', 'AA1 R T AH0 S T', 'AA1 R T IH0 S T'],
    ['village', 'V IH1 L AH0 JH', 'V IH1 L IH0 JH'],
    ['justice', 'JH AH1 S T AH0 S', 'JH AH1 S T IH0 S'],
    ['habit', 'HH AE1 B AH0 T', 'HH AE1 B IH0 T'],
    ['ticket', 'T IH1 K AH0 T', 'T IH1 K IH0 T'],
    ['logical', 'L AA1 JH IH0 K AH0 L', 'L AA1 JH IH0 K AH0 L'],
    ['comical', 'K AA1 M AH0 K AH0 L', 'K AA1 M IH0 K AH0 L'],
    ['ability', 'AH0 B IH1 L IH0 T IY0', 'AH0 B IH1 L AH0 T IY0'],
    ['kindness', 'K AY1 N D N IH0 S', 'K AY1 N D N AH0 S'],
    ['useless', 'Y UW1 S L IH0 S', 'Y UW1 S L AH0 S'],
    ['republic', 'R IY0 P AH1 B L AH0 K', 'R IY0 P AH1 B L IH0 K'],
    ['olive', 'AA1 L AH0 V', 'AA1 L IH0 V'],
    ['america', 'AH0 M EH1 R AH0 K AH0', 'AH0 M EH1 R IH0 K AH0'],
    ['identity', 'AY0 D EH1 N T IH0 T IY2', 'AY0 D EH1 N T AH0 T IY2'],
    ['identities', 'AY0 D EH1 N T IH0 T IY2 Z', 'AY0 D EH1 N T AH0 T IY2 Z'],
    // untouched: vowel before the ending, wrong spelling, short, other vowel
    ['played', 'P L EY1 D', 'P L EY1 D'],
    ['bed', 'B EH1 D', 'B EH1 D'],
    ['thing', 'TH IH1 NG', 'TH IH1 NG'],
    ['posted', 'P OW1 S T EH0 D', 'P OW1 S T EH0 D'],
    ['bus', 'AH0 Z', 'AH0 Z'],
    ['highest', 'HH AY1 AH0 S T', 'HH AY1 AH0 S T'], // vowel before the ending
    ['voyage', 'V OY1 AH0 JH', 'V OY1 AH0 JH'],
    ['lowed', 'L OW1 AH0 D', 'L OW1 AH0 D'],
  ])('%s', (word, phonemes, expected) => {
    expect(normalizeEnding(word, p(phonemes))).toEqual(p(expected));
  });
});

describe('normalizeRePrefix', () => {
  it.each([
    ['remember', 'R AH0 M EH1 M B ER0', 'R IH0 M EH1 M B ER0'],
    ['return', 'R IY0 T ER1 N', 'R IH0 T ER1 N'],
    ['react', 'R IY0 AE1 K T', 'R IY0 AE1 K T'], // vowel follows: real /i/
    ['reunion', 'R IY0 Y UW1 N Y AH0 N', 'R IY0 Y UW1 N Y AH0 N'], // so does Y
    ['really', 'R IH1 L IY0', 'R IH1 L IY0'],
    ['red', 'R EH1 D', 'R EH1 D'],
    ['rah', 'R AH0', 'R AH0'], // nothing follows
    ['sorry', 'S AA1 R IY0', 'S AA1 R IY0'], // not re-
  ])('%s', (word, phonemes, expected) => {
    expect(normalizeRePrefix(word, p(phonemes))).toEqual(p(expected));
  });
});

describe('normalizeInitialSchwaR', () => {
  it.each([
    ['around', 'ER0 AW1 N D', 'AH0 R AW1 N D'],
    ['arrive', 'ER0 AY1 V', 'AH0 R AY1 V'],
    ['arrest', 'ER0 EH1 S T', 'AH0 R EH1 S T'],
    ['aroused', 'ER0 AW1 Z D', 'AH0 R AW1 Z D'],
    ['arrange', 'ER0 EY1 N JH', 'AH0 R EY1 N JH'],
    ['correct', 'K ER0 EH1 K T', 'K ER0 EH1 K T'], // not word-initial
    ['operation', 'AA2 P ER0 EY1 SH AH0 N', 'AA2 P ER0 EY1 SH AH0 N'],
    ['forever', 'F ER0 EH1 V ER0', 'F ER0 EH1 V ER0'],
    ['erupt', 'ER0 AH1 P T', 'ER0 AH1 P T'], // not spelled with a leading a
    ['aright', 'ER0 IH0 T', 'ER0 IH0 T'], // next vowel unstressed
    ['aerate', 'ER0 R', 'ER0 R'], // no vowel follows
    ['arc', 'AA1 R K', 'AA1 R K'],
  ])('%s', (word, phonemes, expected) => {
    expect(normalizeInitialSchwaR(word, p(phonemes))).toEqual(p(expected));
  });
});

describe('spelling evened out inside a word', () => {
  const of = (entries: Record<string, string>): PronunciationVariants =>
    new Map(Object.entries(entries).map(([w, x]) => [w, [x.split(' ')]]));
  it.each([
    // Prefix N before K
    ['include', 'IH0 N K L UW1 D', 'IH0 N K L UW1 D'],
    ['conclude', 'K AH0 NG K L UW1 D', 'K AH0 N K L UW1 D'],
    ['reinclude', 'R IY0 IH0 N K L UW1 D', 'R IY0 IH0 N K L UW1 D'],
    ['uncle', 'AH1 N K AH0 L', 'AH1 NG K AH0 L'],
    ['incubation', 'IH2 N K Y UW0 B EY1', 'IH2 NG K Y UW0 B EY1'],
    ['incline', 'IH2 N K L AY1 N', 'IH2 N K L AY1 N'],
    ['engage', 'EH0 N G EY1 JH', 'EH0 NG G EY1 JH'],
    // -ual, es- and ex-
    ['actual', 'AE1 K CH AH0 W AH0 L', 'AE1 K CH UW0 AH0 L'],
    ['visually', 'V IH1 ZH W AH0 L IY0', 'V IH1 ZH UW0 AH0 L IY0'],
    ['equal', 'IY1 K W AH0 L', 'IY1 K W AH0 L'],
    ['essential', 'AH0 S EH1 N SH AH0 L', 'IH0 S EH1 N SH AH0 L'],
  ])('%s: %s → %s', (word, from, to) => {
    const variants = of({ [word]: from });
    expect(normalizeDictionary(variants)[word]).toEqual(p(to));
  });

  it("says a possessive's N before K like its base", () => {
    const variants = of({
      con: 'K AA1 N',
      cord: 'K AO1 R D',
      concord: 'K AA1 N K AO2 R D',
      "concord's": 'K AA1 N K AO2 R D Z',
    });
    const dict = normalizeDictionary(variants);
    expect(dict["concord's"]).toEqual([...dict['concord']!, 'Z']);
  });

  it('gives suffixed and un- words the vowels of their base', () => {
    const variants = of({
      person: 'P ER1 S AH0 N',
      personal: 'P ER1 S IH0 N AH0 L',
      believe: 'B IH0 L IY1 V',
      believable: 'B AH0 L IY1 V AH0 B AH0 L',
      unbelievable: 'AH2 N B AH0 L IY1 V AH0 B AH0 L',
      termine: 'T ER1 M IH0 N',
      terminable: 'T ER1 M AH0 N AH0 B AH0 L',
    });
    const dict = normalizeDictionary(variants);
    expect(dict['personal']).toEqual(p('P ER1 S AH0 N AH0 L'));
    expect(dict['unbelievable']).toEqual(p('AH2 N B IH0 L IY1 V AH0 B AH0 L'));
    expect(dict['terminable']).toEqual(p('T ER1 M AH0 N AH0 B AH0 L'));
  });
});

describe('normalizeUnUpPrefix', () => {
  const words = new Set(['happy', 'set', 'holstery']);
  const isWord = (w: string): boolean => words.has(w);
  it.each([
    ['unhappy', 'AH0 N HH AE1 P IY0', 'AH2 N HH AE1 P IY0'],
    ['upset', 'AH0 P S EH1 T', 'AH2 P S EH1 T'],
    ['upon', 'AH0 P AA1 N', 'AH0 P AA1 N'], // exception list
    ['upholstery', 'AH0 P HH OW1 L S T ER0 IY0', 'AH0 P HH OW1 L S T ER0 IY0'],
    ['unique', 'Y UW1 N IY0 K', 'Y UW1 N IY0 K'], // no leading schwa
    ['another', 'AH0 N AH1 DH ER0', 'AH0 N AH1 DH ER0'], // not un-
    ['unzip', 'AH0 N Z IH1 P', 'AH0 N Z IH1 P'], // remainder not a word
    ['attack', 'AH0 T AE1 K', 'AH0 T AE1 K'], // neither N nor P
  ])('%s', (word, phonemes, expected) => {
    expect(normalizeUnUpPrefix(word, p(phonemes), isWord)).toEqual(p(expected));
  });
});

describe('normalizeWeekday', () => {
  it.each([
    ['monday', 'M AH1 N D IY0', 'M AH1 N D EY2'],
    ["friday's", 'F R AY1 D IY0 Z', 'F R AY1 D EY2 Z'],
    ['sundays', 'S AH1 N D EY2 Z', 'S AH1 N D EY2 Z'],
    ['sandy', 'S AE1 N D IY0', 'S AE1 N D IY0'],
  ])('%s', (word, phonemes, expected) => {
    expect(normalizeWeekday(word, p(phonemes))).toEqual(p(expected));
  });
});

describe('normalizeVelarNasals', () => {
  // The N of one word meeting the K or G of the next stays N.
  it.each([
    ['raincoat', { rain: 'R EY1 N', coat: 'K OW1 T' }, 'R EY1 N K OW2 T'],
    ['painkillers', { pain: 'P EY1 N', killers: 'K IH1 L ER0 Z' }, 'P EY1 N K IH2 L ER0 Z'],
    ['rain-coat', { rain: 'R EY1 N', coat: 'K OW1 T' }, 'R EY1 N K OW2 T'],
  ])('keeps the N of "%s"', (word, parts, phonemes) => {
    const variants: PronunciationVariants = new Map([
      ...Object.entries(parts).map(([w, ph]): [string, string[][]] => [w, [p(ph)]]),
      [word, [p(phonemes)]],
    ]);
    expect(normalizeDictionary(variants)[word]).toEqual(p(phonemes));
  });

  it('makes NG before G, where "ng" would lose the G', () => {
    const variants: PronunciationVariants = new Map([
      ['sun', [p('S AH1 N')]],
      ['glass', [p('G L AE1 S')]],
      ['sunglass', [p('S AH1 N G L AE2 S')]],
    ]);
    expect(normalizeDictionary(variants)['sunglass']).toEqual(p('S AH1 NG G L AE2 S'));
  });

  it('makes NG where the second half carries no stress', () => {
    const variants: PronunciationVariants = new Map([
      ['ban', [p('B AE1 N')]],
      ['key', [p('K IY1')]],
      ['bankey', [p('B AE1 N K IY0')]],
    ]);
    expect(normalizeDictionary(variants)['bankey']).toEqual(p('B AE1 NG K IY0'));
  });

  // Not a seam: the parts are not said the way they are in the whole.
  it('makes NG where the halves only look like words', () => {
    const variants: PronunciationVariants = new Map([
      ['ban', [p('B AE1 N')]],
      ['ker', [p('K ER1')]],
      ['banker', [p('B AE1 N K AH0 R')]],
    ]);
    expect(normalizeDictionary(variants)['banker']).toEqual(p('B AE1 NG K AH0 R'));
  });

  it.each([
    ['TH IH1 N K', 'TH IH1 NG K'],
    ['F IH1 N G ER0', 'F IH1 NG G ER0'],
    ['T EH1 N', 'T EH1 N'],
    ['S AO1 N G B UH2 K', 'S AO1 NG B UH2 K'],
    ['AE1 N G L OW0', 'AE1 NG G L OW0'],
    ['S IH1 N G', 'S IH1 NG'],
    ['B IH1 G B ER0 D', 'B IH1 G B ER0 D'],
  ])('%s', (phonemes, expected) => {
    expect(normalizeVelarNasals(p(phonemes))).toEqual(p(expected));
  });
});

describe('inheritFromStems', () => {
  const run = (entries: Record<string, string>): Record<string, string> => {
    const dict = Object.fromEntries(Object.entries(entries).map(([w, s]) => [w, p(s)]));
    inheritFromStems(dict);
    return Object.fromEntries(Object.entries(dict).map(([w, ph]) => [w, ph.join(' ')]));
  };
  it.each([
    [{ want: 'W AO1 N T', wanted: 'W AA1 N T IH0 D' }, 'wanted', 'W AO1 N T IH0 D'],
    [{ fall: 'F AO1 L', falling: 'F AA1 L IH0 NG' }, 'falling', 'F AO1 L IH0 NG'],
    [{ fall: 'F AO1 L', falls: 'F AA1 L Z' }, 'falls', 'F AO1 L Z'],
    [
      { sometime: 'S AH1 M T AY2 M', sometimes: 'S AH0 M T AY2 M Z' },
      'sometimes',
      'S AH1 M T AY2 M Z',
    ],
    [{ box: 'B AA1 K S', boxes: 'B AO1 K S AH0 Z' }, 'boxes', 'B AA1 K S AH0 Z'],
    [{ try: 'T R AY1', tries: 'T R AY1 Z' }, 'tries', 'T R AY1 Z'],
    [{ cry: 'K R AY1', cried: 'K R AY1 D' }, 'cried', 'K R AY1 D'],
    [{ use: 'Y UW1 Z', used: 'Y UW1 Z D' }, 'used', 'Y UW1 Z D'],
    [{ stop: 'S T AA1 P', stopped: 'S T AO1 P T' }, 'stopped', 'S T AA1 P T'],
    [{ hop: 'HH AA1 P', hopping: 'HH AO1 P IH0 NG' }, 'hopping', 'HH AA1 P IH0 NG'],
    [{ move: 'M UW1 V', moving: 'M UW1 V IH0 NG' }, 'moving', 'M UW1 V IH0 NG'],
    [{ quick: 'K W IH1 K', quickly: 'K W IH1 K L IY0' }, 'quickly', 'K W IH1 K L IY0'],
    [
      { hospital: 'HH AA1 S P IH2 T AH0 L', hospitalize: 'HH AO1 S P IH2 T AH0 L AY2 Z' },
      'hospitalize',
      'HH AA1 S P IH2 T AH0 L AY2 Z',
    ],
    [
      {
        hospital: 'HH AA1 S P IH2 T AH0 L',
        hospitalize: 'HH AO1 S P IH2 T AH0 L AY2 Z',
        hospitalized: 'HH AO1 S P IH2 T AH0 L AY2 Z D',
      },
      'hospitalized',
      'HH AA1 S P IH2 T AH0 L AY2 Z D',
    ],
    // unstressed schwa vs IH is noise too
    [{ ticket: 'T IH1 K IH0 T', tickets: 'T IH1 K AH0 T S' }, 'tickets', 'T IH1 K IH0 T S'],
    [
      { determine: 'D IH0 T ER1 M AH0 N', determined: 'D AH0 T ER1 M IH0 N D' },
      'determined',
      'D IH0 T ER1 M AH0 N D',
    ],
    [{ office: 'AO1 F IH0 S', "office's": 'AO1 F AH0 S IH0 Z' }, "office's", 'AO1 F IH0 S IH0 Z'],
    // -er, -ers, -est, -ment(s), -ful, -less, -ness
    [{ office: 'AO1 F IH0 S', officer: 'AO1 F AH0 S ER0' }, 'officer', 'AO1 F IH0 S ER0'],
    [{ office: 'AO1 F IH0 S', officers: 'AO1 F AH0 S ER0 Z' }, 'officers', 'AO1 F IH0 S ER0 Z'],
    [{ big: 'B IH1 G', bigger: 'B IH1 G ER0' }, 'bigger', 'B IH1 G ER0'],
    [
      { happy: 'HH AE1 P IY0', happiest: 'HH AE1 P IY0 AH0 S T' },
      'happiest',
      'HH AE1 P IY0 AH0 S T',
    ],
    [
      { solid: 'S AA1 L IH0 D', solidest: 'S AA1 L AH0 D AH0 S T' },
      'solidest',
      'S AA1 L IH0 D AH0 S T',
    ],
    [
      { equip: 'IH0 K W IH1 P', equipment: 'AH0 K W IH1 P M AH0 N T' },
      'equipment',
      'IH0 K W IH1 P M AH0 N T',
    ],
    [
      { equip: 'IH0 K W IH1 P', equipments: 'AH0 K W IH1 P M AH0 N T S' },
      'equipments',
      'IH0 K W IH1 P M AH0 N T S',
    ],
    [
      { respect: 'R IH0 S P EH1 K T', respectful: 'R AH0 S P EH1 K T F AH0 L' },
      'respectful',
      'R IH0 S P EH1 K T F AH0 L',
    ],
    [
      { limit: 'L IH1 M IH0 T', limitless: 'L IH1 M AH0 T L AH0 S' },
      'limitless',
      'L IH1 M IH0 T L AH0 S',
    ],
    [
      { wicked: 'W IH1 K IH0 D', wickedness: 'W IH1 K AH0 D N AH0 S' },
      'wickedness',
      'W IH1 K IH0 D N AH0 S',
    ],
    [{ cove: 'K OW1 V', cover: 'K AH1 V ER0' }, 'cover', 'K AH1 V ER0'],
    [{ lat: 'L AE1 T', later: 'L EY1 T ER0' }, 'later', 'L EY1 T ER0'],
    [
      { personal: 'P ER1 S IH0 N AH0 L', personally: 'P ER1 S AH0 N AH0 L IY0' },
      'personally',
      'P ER1 S IH0 N AH0 L IY0',
    ],
    // the "-n" and "-ns" of a word ending in "a"
    [
      { africa: 'AE1 F R IH0 K AH0', african: 'AE1 F R AH0 K AH0 N' },
      'african',
      'AE1 F R IH0 K AH0 N',
    ],
    [
      { africa: 'AE1 F R IH0 K AH0', africans: 'AE1 F R AH0 K AH0 N Z' },
      'africans',
      'AE1 F R IH0 K AH0 N Z',
    ],
    // inheriting never puts IH next to another vowel ("kwaiit")
    [{ quit: 'K W AY1 IH0 T', quits: 'K W AY1 AH0 T S' }, 'quits', 'K W AY1 AH0 T S'],
    [
      { terrorist: 'T EH1 R ER0 IH0 S T', terrorists: 'T EH1 R ER0 AH0 S T S' },
      'terrorists',
      'T EH1 R ER0 IH0 S T S',
    ],
    [{ pol: 'P AO1 L', polly: 'P AA1 L IY0' }, 'polly', 'P AA1 L IY0'],
    [{ mod: 'M AO1 D', modest: 'M AA1 D AH0 S T' }, 'modest', 'M AA1 D AH0 S T'],
    [{ alt: 'AA1 L T', alter: 'AO1 L T ER0' }, 'alter', 'AO1 L T ER0'],
    // real differences are left alone
    [{ say: 'S EY1', says: 'S EH1 Z' }, 'says', 'S EH1 Z'],
    [{ dream: 'D R IY1 M', dreamt: 'D R EH1 M T' }, 'dreamt', 'D R EH1 M T'],
    // no stem
    [{ walked: 'W AA1 K T' }, 'walked', 'W AA1 K T'],
    [{ glass: 'G L AE1 S', glasss: 'G L AE1 S' }, 'glasss', 'G L AE1 S'],
  ] as const)('%j %s', (entries, word, expected) => {
    expect(run(entries)[word]).toBe(expected);
  });

  it('keeps a stem and an inflection with different stress on their own syllables', () => {
    const out = run({
      absolute: 'AE1 B S AH0 L UW2 T',
      absolutely: 'AE2 B S AH0 L UW1 T L IY0',
    });
    expect(out['absolutely']).toBe('AE2 B S AH0 L UW1 T L IY0');
  });
});

describe('normalizeGlideR', () => {
  it.each([
    // [word, phonemes, expected]
    ['dire', 'D AY1 R', 'D AY1 ER0'],
    ['admired', 'AH0 D M AY1 R D', 'AH0 D M AY1 ER0 D'],
    ['firing', 'F AY1 R IH0 NG', 'F AY1 ER0 IH0 NG'],
    ['virus', 'V AY1 R AH0 S', 'V AY1 ER0 AH0 S'],
    ['ironic', 'AY0 R AA1 N IH0 K', 'AY0 ER0 AA1 N IH0 K'],
    ['hourly', 'AW1 R L IY0', 'AW1 ER0 L IY0'],
    ['dowry', 'D AW1 R IY0', 'D AW1 ER0 IY0'],
    ['fire', 'F AY1 ER0', 'F AY1 ER0'],
    ['star', 'S T AA1 R', 'S T AA1 R'],
  ])('%s: %s -> %s', (word, phonemes, expected) => {
    expect(normalizeGlideR(word, p(phonemes))).toEqual(p(expected));
  });

  // The R begins the next part of a compound, or follows a prefix.
  it.each([
    ['biracial', 'B AY0 R EY1 SH AH0 L'],
    ['chiropractic', 'K AY2 R AH0 P R AE1 K T IH0 K'],
    ['highrise', 'HH AY1 R AY2 Z'],
    ['skyrocket', 'S K AY1 R AA2 K AH0 T'],
  ])('leaves %s alone', (word, phonemes) => {
    expect(normalizeGlideR(word, p(phonemes))).toEqual(p(phonemes));
  });
});

describe('normalizeAeR', () => {
  it.each([
    ['K AE1 R IY0', 'K EH1 R IY0'],
    ['AE1 R OW2', 'EH1 R OW2'],
    ['K EH1 R IH0 K T ER0 Z', 'K EH1 R IH0 K T ER0 Z'],
    ['K AE1 T', 'K AE1 T'],
    ['K AA1 R', 'K AA1 R'],
  ])('%s -> %s', (phonemes, expected) => {
    expect(normalizeAeR(p(phonemes))).toEqual(p(expected));
  });
});

describe('plurals and possessives start like their base word', () => {
  const dir = (start: string, end = ''): string[] => p(`D ${start} R EH1 K T ER0${end}`);

  it.each([
    // [word, base, base's pronunciations, the word's, expected]
    [
      "director's",
      'director',
      [dir('ER0')],
      [dir('AY0', ' Z'), dir('ER0', ' Z')],
      dir('ER0', ' Z'),
    ],
    ['directors', 'director', [dir('IH0')], [dir('ER0', ' Z'), dir('IH0', ' Z')], dir('IH0', ' Z')],
    [
      "directors'",
      'director',
      [dir('ER0')],
      [dir('IH0', ' Z'), dir('ER0', ' Z')],
      dir('ER0', ' Z'),
    ],
    [
      'boxes',
      'box',
      [p('B AA1 K S')],
      [p('B AO1 K S IH0 Z'), p('B AA1 K S IH0 Z')],
      p('B AA1 K S IH0 Z'),
    ],
    [
      'berries',
      'berry',
      [p('B EH1 R IY0')],
      [p('B ER1 IY0 Z'), p('B EH1 R IY0 Z')],
      p('B EH1 R IY0 Z'),
    ],
  ])('%s', (word, stem, stemList, list, expected) => {
    const variants: PronunciationVariants = new Map([
      [stem, stemList],
      [word, list],
    ]);
    expect(normalizeDictionary(variants)[word]).toEqual(expected);
  });

  // A plural that voices the base's last consonant is speech, not list order.
  it.each([
    ['paths', 'path', 'P AE1 TH', 'P AE1 DH Z', 'P AE1 TH S'],
    ['roofs', 'roof', 'R UW1 F', 'R UW1 V Z', 'R UW1 F S'],
    [
      'warehouses',
      'warehouse',
      'W EH1 R HH AW2 S',
      'W EH1 R HH AW2 Z IH0 Z',
      'W EH1 R HH AW2 S IH0 Z',
    ],
  ])('keeps the voiced plural %s', (word, stem, stemPhonemes, voiced, unvoiced) => {
    const variants: PronunciationVariants = new Map([
      [stem, [p(stemPhonemes)]],
      [word, [p(voiced), p(unvoiced)]],
    ]);
    expect(normalizeDictionary(variants)[word]).toEqual(p(voiced));
  });

  // "subject" is a custom word: its own choice counts, not the listed order.
  it('follows the base word as Ingglish says it', () => {
    const noun = p('S AH1 B JH IH0 K T');
    const verb = p('S AH0 B JH EH1 K T');
    const variants: PronunciationVariants = new Map([
      ['subject', [verb, noun]],
      [
        'subjects',
        [
          [...noun, 'S'],
          [...verb, 'S'],
        ],
      ],
    ]);
    expect(normalizeDictionary(variants)['subjects']).toEqual([...noun, 'S']);
  });

  it('keeps a first variant that differs only in a weak vowel', () => {
    const variants: PronunciationVariants = new Map([
      ['bonus', [p('B OW1 N AH0 S')]],
      ["bonus'", [p('B OW1 N IH0 S IH0 Z'), p('B OW1 N AH0 S AH0 Z')]],
    ]);
    expect(normalizeDictionary(variants)["bonus'"]).toEqual(p('B OW1 N IH0 S IH0 Z'));
  });

  const usual = [p('AH0 B AW1 T'), p('AH0 B AW1 T')];
  const plural = [p('AH0 B UW1 T S'), p('AH0 B AW1 T S')];

  it.each([
    // [why, word, base, pinned]
    ['is corrected by hand', 'abouts', 'about', ['abouts']],
    ['is a heteronym', 'uses', 'use', []],
    ['has a heteronym base', 'lives', 'live', []],
    ['is a custom word', 'roommates', 'roommate', []],
    ['has a base that is itself odd', 'chalets', 'chalet', []],
  ])('keeps the order of a word that %s', (_why, word, stem, pinned) => {
    const variants: PronunciationVariants = new Map([
      [stem, usual],
      [word, plural],
    ]);
    expect(normalizeDictionary(variants, new Set(pinned))[word]).toEqual(plural[0]);
  });
});

describe('normalizeDictionary', () => {
  it('uses the first variant and applies every pass', () => {
    const variants: PronunciationVariants = new Map([
      ['read', [p('R IY1 D'), p('R EH1 D')]],
      ['think', [p('TH IH1 N K')]],
      ['want', [p('W AO1 N T')]],
      ['wanted', [p('W AA1 N T AH0 D')]],
      ['happy', [p('HH AE1 P IY0')]],
      ['unhappy', [p('AH0 N HH AE1 P IY0')]],
      ['around', [p('ER0 AW1 N D')]],
      ['dire', [p('D AY1 R')]],
      ['carry', [p('K AE1 R IY0')]],
    ]);
    const dict = normalizeDictionary(variants);
    expect(dict['read']).toEqual(p('R IY1 D'));
    expect(dict['think']).toEqual(p('TH IH1 NG K'));
    expect(dict['wanted']).toEqual(p('W AO1 N T IH0 D'));
    expect(dict['around']).toEqual(p('AH0 R AW1 N D'));
    expect(dict['unhappy']).toEqual(p('AH2 N HH AE1 P IY0'));
    expect(dict['dire']).toEqual(p('D AY1 ER0'));
    expect(dict['carry']).toEqual(p('K EH1 R IY0'));
  });
});
