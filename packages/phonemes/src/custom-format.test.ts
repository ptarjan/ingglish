import { describe, expect, it } from 'vitest';
import { createCustomConverter } from './index';

describe('createCustomConverter', () => {
  it.each([
    [
      'empty overrides → default output',
      { phonemeMap: {}, rColoredPrefixes: {} },
      [
        [['HH', 'AH0', 'L', 'OW1'], 'huhloh'],
        [['K', 'AE1', 'T'], 'kat'],
      ],
    ],
    [
      'phonemeMap: AA→ah',
      { phonemeMap: { AA: 'ah' }, rColoredPrefixes: {} },
      [[['HH', 'AA1', 'T'], 'haht']],
    ],
    [
      'AH0 override, before R too',
      { phonemeMap: { AH0: 'a' }, rColoredPrefixes: {} },
      [
        [['HH', 'AH0', 'L', 'OW1'], 'haloh'],
        [['AH0', 'R', 'AW1', 'N', 'D'], 'around'],
        [['K', 'AH1', 'R', 'IY0'], 'kuhree'],
      ],
    ],
    [
      'AH override applies to AH0',
      { phonemeMap: { AH: 'u' }, rColoredPrefixes: {} },
      [[['AH0', 'B', 'AH1', 'V'], 'ubuv']],
    ],
    [
      'explicit AH0 r-colored prefix wins over the AH0 spelling',
      { phonemeMap: { AH0: 'a' }, rColoredPrefixes: { AH0: 'e' } },
      [[['AH0', 'R', 'AW1', 'N', 'D'], 'eround']],
    ],
    [
      'stress-specific: EY→ay, EY0→eh',
      { phonemeMap: { EY: 'ay', EY0: 'eh' }, rColoredPrefixes: {} },
      [
        [['EY1'], 'ay'],
        [['EY0'], 'eh'],
      ],
    ],
    [
      'rColoredPrefixes: AA→ah',
      { phonemeMap: {}, rColoredPrefixes: { AA: 'ah' } },
      [[['S', 'T', 'AA1', 'R'], 'stahr']],
    ],
    [
      'default r-colored vowels',
      { phonemeMap: {}, rColoredPrefixes: {} },
      [
        [['S', 'T', 'AA1', 'R'], 'star'],
        [['S', 'T', 'AO1', 'R'], 'stor'],
      ],
    ],
    [
      'auto-derive r-colored from phoneme map',
      { phonemeMap: { AH: 'a' }, rColoredPrefixes: {} },
      [[['AH1', 'R'], 'ar']],
    ],
    [
      'schwa + R and stressed AH + R are both uhr',
      { phonemeMap: {}, rColoredPrefixes: {} },
      [
        [['AH0', 'R', 'AW1', 'N', 'D'], 'uhround'],
        [['K', 'AH1', 'R', 'IY0'], 'kuhree'],
      ],
    ],
    [
      'explicit rColoredPrefixes wins over auto-derived',
      { phonemeMap: { AA: 'ah' }, rColoredPrefixes: { AA: 'x' } },
      [[['S', 'T', 'AA1', 'R'], 'stxr']],
    ],
    [
      'consonants unchanged',
      { phonemeMap: {}, rColoredPrefixes: {} },
      [[['B', 'EH1', 'D'], 'bed']],
    ],
    ['unknown phonemes → lowercase', { phonemeMap: {}, rColoredPrefixes: {} }, [[['XX'], 'xx']]],
    [
      'multiple overrides together',
      { phonemeMap: { AH0: 'uh', IY: 'i' }, rColoredPrefixes: { AA: 'ah' } },
      [
        [['AH0', 'B', 'AW1', 'T'], 'uhbout'],
        [['S', 'IY1'], 'si'],
      ],
    ],
  ] as const)('%s', (_desc, config, cases) => {
    const convert = createCustomConverter({
      phonemeMap: config.phonemeMap,
      rColoredPrefixes: config.rColoredPrefixes,
    });
    for (const [phonemes, expected] of cases) {
      expect(convert([...phonemes])).toBe(expected);
    }
  });
});
