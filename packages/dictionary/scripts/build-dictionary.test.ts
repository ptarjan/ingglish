import { describe, expect, it } from 'vitest';
import { parseDictionary } from './build-dictionary';
import { parseCorrections } from './corrections';

describe('parseDictionary', () => {
  it('parses simple entries', () => {
    const text = 'hello HH AH0 L OW1\nworld W ER1 L D\n';
    const dict = parseDictionary(text);
    expect(dict['hello']).toEqual(['HH', 'AH0', 'L', 'OW1']);
    expect(dict['world']).toEqual(['W', 'ER1', 'L', 'D']);
  });

  it('lowercases words', () => {
    const text = 'HELLO HH AH0 L OW1\n';
    const dict = parseDictionary(text);
    expect(dict['hello']).toEqual(['HH', 'AH0', 'L', 'OW1']);
    expect(dict['HELLO']).toBeUndefined();
  });

  it('strips variant suffixes like (2)', () => {
    const text = 'READ R IY1 D\nREAD(2) R EH1 D\n';
    const dict = parseDictionary(text);
    // Only keeps first pronunciation
    expect(dict['read']).toEqual(['R', 'IY1', 'D']);
  });

  it('skips comments and empty lines', () => {
    const text = ';;; this is a comment\n\nhello HH AH0 L OW1\n';
    const dict = parseDictionary(text);
    expect(Object.keys(dict)).toEqual(['hello']);
  });

  it('strips inline # comments from phonemes', () => {
    // cmudict.dict annotates some entries: "AALBORG AO1 L B AO0 R G # place, danish"
    const text = 'aalborg AO1 L B AO0 R G # place, danish\ngdp G IY1 D IY1 P IY1 # abbrev\n';
    const dict = parseDictionary(text);
    expect(dict['aalborg']).toEqual(['AO1', 'L', 'B', 'AO0', 'R', 'G']);
    expect(dict['gdp']).toEqual(['G', 'IY1', 'D', 'IY1', 'P', 'IY1']);
    expect(dict['aalborg']).not.toContain('#');
  });

  it('normalizes velar nasals (N before K/G becomes NG)', () => {
    const text = 'think TH IH1 N K\nsing S IH1 N G\n';
    const dict = parseDictionary(text);
    expect(dict['think']).toEqual(['TH', 'IH1', 'NG', 'K']);
    expect(dict['sing']).toEqual(['S', 'IH1', 'NG']);
  });

  it('does not normalize N when not followed by K or G', () => {
    const text = 'ten T EH1 N\n';
    const dict = parseDictionary(text);
    expect(dict['ten']).toEqual(['T', 'EH1', 'N']);
  });

  it('corrects words, then normalizes them', () => {
    const corrections = parseCorrections(
      'word\tpronunciations\tfound by\tconfirmed by\twhy\nthink\tTH IH1 N K\thand\thand\ttypo\n'
    );
    expect(parseDictionary('think T IH1 N K\n', corrections)).toEqual({
      think: ['TH', 'IH1', 'NG', 'K'],
    });
  });
});
