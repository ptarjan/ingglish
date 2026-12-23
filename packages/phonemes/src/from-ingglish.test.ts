import { reverseTranslateSync, translateSync } from 'ingglish';
import { describe, expect, it } from 'vitest';
import { expandArpabetAlternatives, ingglishToArpabet } from './from-ingglish';

describe('reverse Ingglish translation', () => {
  it('handles single consonant input', () => {
    const result = reverseTranslateSync('b');
    expect(typeof result).toBe('string');
  });

  it('handles single vowel input', () => {
    expect(typeof reverseTranslateSync('a')).toBe('string');
  });
});

describe('phoneme alternative expansion in reverse', () => {
  it.each(['but', 'ship', 'shiver'])('round-trips "%s"', (word) => {
    const ingglish = translateSync(word);
    const english = reverseTranslateSync(ingglish);
    expect(english).toBe(word);
  });

  // The weak vowel before a glide is "uhw", which parses as AH + W.
  it.each(['usual', 'casual', 'visual', 'actual', 'sensual'])(
    'round-trips schwa+glide word "%s"',
    (word) => {
      expect(reverseTranslateSync(translateSync(word))).toBe(word);
    }
  );

  // Words that genuinely contain AO must be unaffected (primary parse wins).
  it.each(['thought', 'bought', 'saw', 'draw', 'awkward'])(
    'leaves genuine-AO word "%s" intact',
    (word) => {
      expect(reverseTranslateSync(translateSync(word))).toBe(word);
    }
  );

  // Consonant+H morpheme junctions spell as a digraph (TH/DH/ZH) but are two
  // phonemes; the +HH alternatives recover them.
  it.each(['adhered', 'adhesive', 'althaus', 'alzheimer', 'clotheshorse'])(
    'round-trips consonant+H junction "%s"',
    (word) => {
      expect(reverseTranslateSync(translateSync(word))).toBe(word);
    }
  );

  // Genuine digraph words (TH/DH/ZH) must be unaffected (primary parse wins).
  it.each(['the', 'this', 'thing', 'them', 'vision', 'measure'])(
    'leaves genuine digraph word "%s" intact',
    (word) => {
      expect(reverseTranslateSync(translateSync(word))).toBe(word);
    }
  );

  // Rhyming words share a spelling however CMU wrote the glide + R.
  it.each([
    ['fire', 'faier'],
    ['dire', 'daier'],
    ['admire', 'admaier'],
    ['retire', 'ritaier'],
    ['vampire', 'vampaier'],
    ['firing', 'faiering'],
    ['fireman', 'faiermuhn'],
    ['fireworks', 'faierwerks'],
    ['virus', 'vaieruhs'],
    ['pirate', 'paieruht'],
    ['hourly', 'ouerlee'],
    ['wildflowers', 'waildflouerz'],
  ])('spells "%s" as "%s"', (word, spelling) => {
    expect(translateSync(word)).toBe(spelling);
  });

  it.each(['admire', 'retire', 'vampire', 'firing', 'virus', 'pirate', 'hourly', 'admiral'])(
    'round-trips glide+R word "%s"',
    (word) => {
      expect(reverseTranslateSync(translateSync(word))).toBe(word);
    }
  );

  // Where the R starts the next part of the word it keeps "ai" + R, spelled
  // "air", which also covers EH+R (chair).
  it.each(['biracial', 'skyrocket', 'highrise', 'directives'])(
    'round-trips AY+R "air"-spelled word "%s"',
    (word) => {
      expect(reverseTranslateSync(translateSync(word))).toBe(word);
    }
  );

  // A word and its family are spelled alike.
  it.each([
    ['ticket', 'tickets'],
    ['interest', 'interesting'],
    ['office', 'officer'],
    ['america', 'american'],
    ['your', 'yours'],
    ['door', 'doorknob'],
    ['rain', 'raincoat'],
  ])('keeps the spelling of "%s" inside "%s"', (stem, word) => {
    const shared = translateSync(stem);
    expect(translateSync(word).startsWith(shared)).toBe(true);
  });

  // AE before R is said, and spelled, like EH before R.
  it.each([
    ['carry', 'kairee'],
    ['arrow', 'airoh'],
    ['carrot', 'kairuht'],
  ])('spells "%s" as "%s"', (word, spelling) => {
    expect(translateSync(word)).toBe(spelling);
  });

  it.each(['carry', 'arrow', 'carrot', 'parrot', 'narrative', 'baron'])(
    'round-trips AE+R word "%s"',
    (word) => {
      expect(reverseTranslateSync(translateSync(word))).toBe(word);
    }
  );

  it.each(['chair', 'care', 'there'])('leaves genuine EH+R word "%s" intact', (word) => {
    expect(reverseTranslateSync(translateSync(word))).toBe(word);
  });

  // A vowel+H junction ("aho" = AA+HH+OW) spells "oh", colliding with OW.
  it.each(['aho'])('round-trips AA+HH junction "%s"', (word) => {
    expect(reverseTranslateSync(translateSync(word))).toBe(word);
  });

  it.each(['go', 'oh', 'home', 'boat'])('leaves genuine OW word "%s" intact', (word) => {
    expect(reverseTranslateSync(translateSync(word))).toBe(word);
  });

  // "a" is the cat vowel and "uh" the weak one, so neither needs a second guess.
  it.each(['capital', 'animal', 'canada', 'academy', 'national', 'management', 'around'])(
    'round-trips "%s"',
    (word) => {
      expect(reverseTranslateSync(translateSync(word))).toBe(word);
    }
  );

  // CMU is inconsistent about IY+R vs IH+R before R ("here" HH IY1 R, "beer"
  // B IH1 R); both spell "eer", so the reverse parser must try both.
  it.each(['here', 'ear', 'hearing', 'period', 'serious'])(
    'round-trips IY+R "eer"-spelled word "%s"',
    (word) => {
      expect(reverseTranslateSync(translateSync(word))).toBe(word);
    }
  );

  it.each(['beer', 'cheer', 'clear'])('leaves genuine IH+R word "%s" intact', (word) => {
    expect(reverseTranslateSync(translateSync(word))).toBe(word);
  });
});

describe('expandArpabetAlternatives', () => {
  it('composes substitutions at several positions', () => {
    const results = expandArpabetAlternatives(['SH', 'IH', 'SH']);
    expect(results[0]).toEqual(['SH', 'IH', 'SH']);
    expect(results).toContainEqual(['S', 'HH', 'IH', 'S', 'HH']);
  });

  it.each([['AE'], ['AO', 'AE'], ['AA', 'R']])('offers no alternative for %s', (...arpabet) => {
    expect(expandArpabetAlternatives(arpabet)).toEqual([arpabet]);
  });
});

describe('vowels with one reading', () => {
  it.each([
    ['star', ['S', 'T', 'AA', 'R']],
    ['uhround', ['AH', 'R', 'AW', 'N', 'D']],
    ['kat', ['K', 'AE', 'T']],
    ['uhbout', ['AH', 'B', 'AW', 'T']],
  ])('parses %s', (ingglish, arpabet) => {
    expect(ingglishToArpabet(ingglish)).toEqual(arpabet);
  });
});

describe('ingglishToArpabet', () => {
  it('skips unknown characters like digits and symbols', () => {
    // Digits and symbols should be skipped (line 143)
    const result = ingglishToArpabet('b2b');
    // Should parse 'b' and 'b', skipping '2'
    expect(result).toEqual(['B', 'B']);
  });

  it('returns null for input with only unknown characters', () => {
    expect(ingglishToArpabet('123!@#')).toBeNull();
  });
});
