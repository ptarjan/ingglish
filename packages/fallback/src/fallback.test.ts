import { translateSync } from 'ingglish';
import { describe, expect, it } from 'vitest';

describe('British spelling translation', () => {
  it.each([
    ['vapour', 'vayper', '-our → -or'],
    ['organise', 'orguhnaiz', '-ise → -ize'],
    ['meagre', 'meeger', '-re → -er'],
    ['modernisation', 'modernuhzayshuhn', '-isation → -ization'],
    ['offence', 'uhfens', '-ence → -ense'],
    ['favoured', 'fayverd', '-oured suffix'],
    ['curtsey', 'kertsee', '-ey → -y'],
    ['greyer', 'grayer', 'grey → gray'],
    ['modelled', 'moduhld', '-lled → -led'],
  ])('converts %s → %s (%s)', (input, expected) => {
    expect(translateSync(input)).toBe(expected);
  });
});

describe('custom pronunciation translation', () => {
  it('translates custom pronunciation words (nginx)', () => {
    expect(translateSync('nginx')).toBe('nggingks');
  });
});

describe('compound word translation', () => {
  it.each([
    ['catdog', 'katdawg'],
    ['hatbox', 'hatboks'],
    ['bedpost', 'bedpohst'],
  ])('translates compound %s → %s', (input, expected) => {
    expect(translateSync(input)).toBe(expected);
  });

  it('translates non-compound words via G2P', () => {
    expect(translateSync('xyzabc')).toBe('zaizuhbk');
  });
});

describe('stemming translation', () => {
  it.each([
    ['rehashes', 'rihashiz', '-es suffix after sibilants'],
    ['debugs', 'deebuhgz', '-s suffix after voiced consonants'],
    ['detoxing', 'deetoksing', '-ing suffix (detox + ing)'],
    ['boringly', 'boringlee', '-ly suffix (boring + ly)'],
    ['unsorted', 'uhnsortid', 'un- prefix'],
    ['rebooting', 'ribooting', 're- prefix (re + boot + ing)'],
    ['uglify', 'uhgleeifai', '-ify suffix'],
    ['uglification', 'uhgleeifikayshuhn', '-ification suffix'],
    ['uglifying', 'uhgleeifaiing', '-ifying suffix'],
    ['transposing', 'transpohzing', 'e-reinsertion (transpose + ing)'],
  ])('handles %s → %s (%s)', (input, expected) => {
    expect(translateSync(input)).toBe(expected);
  });

  it.each([
    ['loveliest', 'luhvleeist'],
    ['fussily', 'fuhseelee'],
    ['fussier', 'fuhser'],
  ])('handles i→y stem change: %s → %s', (input, expected) => {
    expect(translateSync(input)).toBe(expected);
  });
});

describe('acronym spelling', () => {
  it('produces consistent output', () => {
    expect(translateSync('nfl')).toBe(translateSync('nfl'));
  });

  it('produces different output for ingglish vs ipa format', () => {
    const ingglish = translateSync('nfl');
    const ipa = translateSync('nfl', { format: 'ipa' });
    expect(ingglish).not.toBe(ipa);
  });
});

describe('unknown word integration', () => {
  it('translates words not in dictionary', () => {
    expect(translateSync('blorgify')).toBe('blorjuhfai');
  });

  it('translates very long words', () => {
    expect(translateSync('supercalifragilisticexpialidocious')).toBe(
      'sooperkuhlifruhjilistisekspeeuhlidohshuhs'
    );
  });

  it('produces different output for ingglish vs ipa format', () => {
    const ingglish = translateSync('blorgify');
    const ipa = translateSync('blorgify', { format: 'ipa' });
    expect(ingglish).not.toBe(ipa);
  });

  it('preserves case in camelCase compounds with IPA format', () => {
    expect(translateSync('catDog', { format: 'ipa' })).toBe(
      '\u2060\u02C8\u2060k\u00E6t\u2060\u02C8\u2060d\u0254\u0261'
    );
  });
});
