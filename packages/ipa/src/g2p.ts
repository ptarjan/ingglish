/**
 * G2P (grapheme-to-phoneme) converters for phonetically regular languages.
 * These provide a fallback when a word isn't found in the dictionary.
 * Each converter takes a lowercase word and returns ARPAbet string[].
 *
 * Internally, each converter produces IPA and converts that with
 * ipaToArpabetIn(). This keeps the rule tables readable while returning the
 * unified ARPAbet format.
 */

import { ipaToArpabetIn } from './from-ipa';

export type G2PConverter = (word: string) => string[];

export interface G2PEntry {
  confident: boolean;
  convert: G2PConverter;
}

// --- Shared helpers ---

/** IPA vowel characters used for syllable counting and stress placement. */
const IPA_VOWELS = new Set('aeiouɑæøyɛɔə');

/**
 * Convert a word to IPA by applying ordered grapheme rules.
 * Rules are tried in array order at each position (first match wins),
 * so digraphs/trigraphs must precede their single-char components.
 */
function applyRules(word: string, rules: [string, string][]): string {
  const normalized = word.normalize('NFC');
  let result = '';
  let i = 0;
  while (i < normalized.length) {
    let matched = false;
    for (const [grapheme, phoneme] of rules) {
      if (normalized.startsWith(grapheme, i)) {
        result += phoneme;
        i += grapheme.length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      i++; // skip unknown characters
    }
  }
  return result;
}

/** Insert primary stress marker (ˈ) before the first syllable. */
function stressFirst(ipa: string): string {
  return 'ˈ' + ipa;
}

/**
 * Insert primary stress marker (ˈ) before the penultimate syllable, or before
 * the last one when the penultimate vowel is a schwa (Malay; the other
 * languages here have none). Monosyllables are stressed at the start.
 */
function stressPenultimate(ipa: string): string {
  const vowels = Array.from(ipa, (ch, i) => (IPA_VOWELS.has(ch) ? i : -1)).filter((i) => i >= 0);
  if (vowels.length <= 1) {
    return stressFirst(ipa);
  }

  const penultimate = vowels.at(-2)!;
  // Walk back to find the syllable onset (stop at previous vowel or length mark)
  let onset = ipa[penultimate] === 'ə' ? vowels.at(-1)! : penultimate;
  while (onset > 0 && !IPA_VOWELS.has(ipa[onset - 1]!) && ipa[onset - 1] !== 'ː') {
    onset--;
  }
  return ipa.slice(0, onset) + 'ˈ' + ipa.slice(onset);
}

// --- Finnish ---

const FINNISH_RULES: [string, string][] = [
  // Digraphs (must precede single-char rules)
  ['nk', 'ŋk'],
  ['ng', 'ŋː'],
  // Long vowels (double letters → vowel + length mark)
  ['aa', 'ɑː'],
  ['ee', 'eː'],
  ['ii', 'iː'],
  ['oo', 'oː'],
  ['uu', 'uː'],
  ['yy', 'yː'],
  ['ää', 'æː'],
  ['öö', 'øː'],
  // Geminate consonants
  ['pp', 'pː'],
  ['tt', 'tː'],
  ['kk', 'kː'],
  ['mm', 'mː'],
  ['nn', 'nː'],
  ['ll', 'lː'],
  ['rr', 'rː'],
  ['ss', 'sː'],
  // Single vowels
  ['a', 'ɑ'],
  ['e', 'e'],
  ['i', 'i'],
  ['o', 'o'],
  ['u', 'u'],
  ['y', 'y'],
  ['ä', 'æ'],
  ['ö', 'ø'],
  // Single consonants
  ['b', 'b'],
  ['d', 'd'],
  ['f', 'f'],
  ['g', 'ɡ'],
  ['h', 'h'],
  ['j', 'j'],
  ['k', 'k'],
  ['l', 'l'],
  ['m', 'm'],
  ['n', 'n'],
  ['p', 'p'],
  ['r', 'r'],
  ['s', 's'],
  ['t', 't'],
  ['v', 'ʋ'],
  ['w', 'ʋ'],
  ['z', 'ts'],
];

// --- Esperanto ---

const ESPERANTO_RULES: [string, string][] = [
  // Special Esperanto characters (must precede base letters)
  ['ĉ', 'tʃ'],
  ['ĝ', 'dʒ'],
  ['ĥ', 'x'],
  ['ĵ', 'ʒ'],
  ['ŝ', 'ʃ'],
  ['ŭ', 'w'],
  ['c', 'ts'],
  // Vowels
  ['a', 'a'],
  ['e', 'e'],
  ['i', 'i'],
  ['o', 'o'],
  ['u', 'u'],
  // Consonants
  ['b', 'b'],
  ['d', 'd'],
  ['f', 'f'],
  ['g', 'ɡ'],
  ['h', 'h'],
  ['j', 'j'],
  ['k', 'k'],
  ['l', 'l'],
  ['m', 'm'],
  ['n', 'n'],
  ['p', 'p'],
  ['r', 'r'],
  ['s', 's'],
  ['t', 't'],
  ['v', 'v'],
  ['z', 'z'],
];

// --- Swahili ---

const SWAHILI_RULES: [string, string][] = [
  // Trigraph (must precede digraph 'ng')
  ["ng'", 'ŋ'],
  // Digraphs
  ['ch', 'tʃ'],
  ['dh', 'ð'],
  ['gh', 'ɣ'],
  ['ng', 'ŋɡ'],
  ['nj', 'ndʒ'],
  ['ny', 'ɲ'],
  ['sh', 'ʃ'],
  ['th', 'θ'],
  // Vowels
  ['a', 'a'],
  ['e', 'ɛ'],
  ['i', 'i'],
  ['o', 'ɔ'],
  ['u', 'u'],
  // Consonants
  ['b', 'b'],
  ['d', 'd'],
  ['f', 'f'],
  ['g', 'ɡ'],
  ['h', 'h'],
  ['j', 'dʒ'],
  ['k', 'k'],
  ['l', 'l'],
  ['m', 'm'],
  ['n', 'n'],
  ['p', 'p'],
  ['r', 'ɾ'],
  ['s', 's'],
  ['t', 't'],
  ['v', 'v'],
  ['w', 'w'],
  ['y', 'j'],
  ['z', 'z'],
];

// --- Malay ---

const MALAY_RULES: [string, string][] = [
  // Digraphs
  ['gh', 'ɣ'],
  ['kh', 'x'],
  ['ng', 'ŋ'],
  ['ny', 'ɲ'],
  ['sy', 'ʃ'],
  // Vowels
  ['a', 'a'],
  ['e', 'ə'],
  ['i', 'i'],
  ['o', 'o'],
  ['u', 'u'],
  // Consonants
  ['b', 'b'],
  ['c', 'tʃ'],
  ['d', 'd'],
  ['f', 'f'],
  ['g', 'ɡ'],
  ['h', 'h'],
  ['j', 'dʒ'],
  ['k', 'k'],
  ['l', 'l'],
  ['m', 'm'],
  ['n', 'n'],
  ['p', 'p'],
  ['r', 'ɾ'],
  ['s', 's'],
  ['t', 't'],
  ['v', 'v'],
  ['w', 'w'],
  ['y', 'j'],
  ['z', 'z'],
];

/** A converter that spells out IPA by `rules`, marks its stress, and reads it in ARPAbet. */
function regularG2P(
  lang: string,
  rules: [string, string][],
  addStress: (ipa: string) => string
): G2PEntry {
  return {
    confident: true,
    convert: (word) => ipaToArpabetIn(lang, addStress(applyRules(word, rules))),
  };
}

/**
 * Map of language codes to G2P converters with confidence level.
 * Confident converters (phonetically regular languages) run inside lookupDict().
 * Non-confident converters (e.g. English NRL rules) run after lookupDict() in forward.ts.
 */
export const G2P_CONVERTERS: Record<string, G2PEntry> = {
  eo: regularG2P('eo', ESPERANTO_RULES, stressPenultimate),
  fi: regularG2P('fi', FINNISH_RULES, stressFirst),
  ma: regularG2P('ma', MALAY_RULES, stressPenultimate),
  sw: regularG2P('sw', SWAHILI_RULES, stressPenultimate),
};
