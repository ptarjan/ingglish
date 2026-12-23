import { beforeAll, describe, expect, it } from 'vitest';
import '@ingglish/shavian';
import { getDictionary } from '@ingglish/dictionary';
import { arpabetToFormat } from '@ingglish/phonemes';
import { translate, translateSync, translateSyncWithMapping } from '../index';

/** Each case with a straight and a curly apostrophe. */
const bothApostrophes = (cases: [string, string][]): [string, string][] => [
  ...cases,
  ...cases.map(([word, expected]): [string, string] => [word.replace("'", '\u2019'), expected]),
];

describe('endings on words with no listed form', () => {
  beforeAll(async () => {
    await translate('x');
  });

  it.each(
    bothApostrophes([
      // Names the dictionary lacks: their own spelling plus s, z or iz
      ["Gardiner's", 'Gardnerz'],
      ["Frodo's", 'Frohdohz'],
      ["Tesla's", 'Tesluhz'],
      ["Netflix's", 'Netfliksiz'],
      ["Zorblax's", 'Zorbluhksiz'],
      // Listed words with no listed possessive
      ["Huckleberry's", 'Huhkuhlbaireez'],
      ["zygote's", 'zaigohts'],
      // Compounds, camel case and British spellings
      ["GitHub's", 'GitHuhbz'],
      ["colour's", 'kuhlerz'],
      // The other endings
      ["Frodo'll", 'Frohdohl'],
      ["cat'll", 'katuhl'],
      ["Gardiner'll", 'Gardneruhl'],
      ["Frodo'd", 'Frohdohd'],
      ["cat'd", 'katuhd'],
      ["Frodo've", 'Frohdohv'],
      ["cat've", 'katuhv'],
      ["Frodo're", 'Frohdoher'],
      ["Frodo'm", 'Frohdohm'],
      ["cat'm", 'katuhm'],
    ])
  )('%s → %s', (word, expected) => {
    expect(translateSync(word)).toBe(expected);
  });

  it.each([
    ["FRODO'S", 'FROHDOHZ'],
    // A listed form wins
    ["cat's", 'kats'],
    ["it'll", 'ituhl'],
    // Initialisms and non-words stay as written
    ["API'll", "API'll"],
    ["hellooo's", "hellooo's"],
    ["pfft'll", "pfft'll"],
  ])('%s → %s', (word, expected) => {
    expect(translateSync(word)).toBe(expected);
  });

  it.each(['ingglish', 'ipa', 'pronunciation', 'shavian'])(
    'adds the sound, not a letter, in %s',
    (format) => {
      const huckleberry = getDictionary()['huckleberry']!;
      const expected = arpabetToFormat([...huckleberry, 'Z'], format);
      expect(translateSync("huckleberry's", { format }).toLowerCase()).toBe(expected.toLowerCase());
    }
  );

  it('spells out an initialism before its ending in other scripts', () => {
    const expected = arpabetToFormat(['EY1', 'P', 'IY1', 'AY1', 'L'], 'shavian');
    expect(translateSync("API'll", { format: 'shavian' })).toBe(expected);
  });

  it('gives the same answer word by word', () => {
    expect(translateSyncWithMapping("Frodo's")[0]!.translated).toBe('Frohdohz');
  });
});
