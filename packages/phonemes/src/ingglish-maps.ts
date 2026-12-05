/**
 * ARPAbet to Ingglish phoneme mappings.
 *
 * Ingglish is a phonetic spelling system for English that:
 * 1. Uses only the 26 standard English letters (no diacritics)
 * 2. Has exactly one spelling per sound (no ambiguity)
 * 3. Is intuitive for English readers
 */

import { stripStress } from './arpabet';

/**
 * ARPAbet vowels to Ingglish spellings.
 *
 * Note: R-colored vowels (AA+R→'ar', AO+R→'or', EH+R→'air', AE+R→'arr', IH+R→'eer')
 * are handled contextually in arpabetToIngglish() via look-ahead, not here.
 */
export const INGGLISH_VOWEL_MAP: Record<string, string> = {
  // Monophthongs
  AA: 'o', // father, hot, rock (but AA+R → 'ar' in star, car)
  AE: 'a', // cat, bat, had (but AE+R → 'arr' in arrow, barrow)
  AH: 'uh', // but, cup, son (stressed /ʌ/; unstressed /ə/ AH0 → 'a' in conversion)
  AO: 'aw', // thought, caught, law (but AO+R → 'or' in store, more)
  // Diphthongs
  AW: 'ou', // cow, how, out
  AY: 'ai', // my, eye, time
  EH: 'e', // bed, red, said (but EH+R → 'air' in air, care, there)
  ER: 'er', // bird, her, nurse
  EY: 'ay', // say, day, make
  IH: 'i', // bit, sit, gym

  IY: 'ee', // bee, see, machine
  OW: 'oh', // go, show, coat
  OY: 'oi', // boy, toy, coin
  UH: 'u', // book, put, could
  UW: 'oo', // too, blue, food
};

/**
 * ARPAbet consonants to Ingglish spellings.
 */
export const INGGLISH_CONSONANT_MAP: Record<string, string> = {
  // Stops (plosives)
  B: 'b', // bat, cab
  // Affricates
  CH: 'ch', // chat, batch
  D: 'd', // dog, bed
  // Fricatives
  DH: 'dh', // the, this (voiced) - distinguishes from TH
  F: 'f', // fat, laugh
  G: 'g', // go, big

  // Aspirate
  HH: 'h', // hat, ahead
  JH: 'j', // just, edge
  K: 'k', // cat, back
  // Liquids
  L: 'l', // let, well
  // Nasals
  M: 'm', // man, come
  N: 'n', // no, pen
  NG: 'ng', // sing, thing
  P: 'p', // pat, cup

  R: 'r', // run, car
  S: 's', // sat, miss

  SH: 'sh', // she, push
  T: 't', // top, cat
  TH: 'th', // think, bath (voiceless)

  V: 'v', // van, love
  // Semivowels (glides)
  W: 'w', // wet, away

  Y: 'y', // yes, you
  Z: 'z', // zoo, is

  ZH: 'zh', // measure, beige
};

/**
 * Combined ARPAbet to Ingglish map.
 */
export const ARPABET_TO_INGGLISH_MAP: Record<string, string> = {
  ...INGGLISH_VOWEL_MAP,
  ...INGGLISH_CONSONANT_MAP,
};

/**
 * Ingglish to ARPAbet reverse mapping.
 * Built from the forward map for consistency.
 */
export const INGGLISH_TO_ARPABET_MAP: Record<string, string> = Object.fromEntries(
  Object.entries(ARPABET_TO_INGGLISH_MAP).map(([arpabet, ingglish]) => [ingglish, arpabet])
);

// ============================================================================
// R-colored vowels
// ============================================================================

/**
 * R-colored vowel mappings — single source of truth.
 *
 * Each entry maps an ARPAbet vowel to its Ingglish prefix when followed by R.
 * The full Ingglish spelling is `prefix + 'r'` (since R maps to 'r').
 *
 * Example: AA+R → prefix 'a' → full spelling 'ar' (star, car)
 */
export const R_COLORED_VOWELS: { arpabet: string; prefix: string }[] = [
  { arpabet: 'AA', prefix: 'a' }, // star, car, far → 'ar'
  { arpabet: 'AO', prefix: 'o' }, // store, more, for → 'or'
  { arpabet: 'EH', prefix: 'ai' }, // air, care, there → 'air'
  { arpabet: 'AE', prefix: 'ar' }, // arrow, barrow, carrot → 'arr'
  { arpabet: 'IH', prefix: 'ee' }, // beer, beard, fear → 'eer'
  { arpabet: 'UH', prefix: 'u' }, // tour, cure, pure → 'ur' (CURE vowel, experimentable)
  { arpabet: 'AH', prefix: 'uh' }, // curry, burroughs → 'uhr' (stressed /ʌ/ + R)
  { arpabet: 'AH0', prefix: 'a' }, // around, arrive (schwa + R) → 'ar', same as AA+R
];

/**
 * The R-colored prefix for a phoneme, or undefined. An entry keyed by the
 * exact phoneme with its stress digit (AH0) wins over one keyed by the base
 * (AH), so unstressed schwa + R is 'ar' while AH1/AH2 + R stay 'uhr'.
 */
export function rColoredPrefix(
  map: ReadonlyMap<string, string>,
  phoneme: string
): string | undefined {
  return map.get(phoneme) ?? map.get(stripStress(phoneme));
}

/**
 * Forward lookup: ARPAbet vowel → Ingglish prefix (before 'r').
 * Used by arpabetToIngglish() to handle VOWEL+R sequences.
 */
export const R_COLORED_FORWARD = new Map<string, string>(
  R_COLORED_VOWELS.map(({ arpabet, prefix }) => [arpabet, prefix])
);

/**
 * Reverse lookup: full Ingglish spelling → [ARPAbet vowel, 'R'] (the first entry
 * listed for a spelling; AH0 shares 'ar' with AA, which comes first).
 * Split by length for efficient prefix matching in ingglishToArpabet().
 */
function reverseByPrefixLength(length: number): Record<string, [string, string]> {
  const result: Record<string, [string, string]> = {};
  for (const { arpabet, prefix } of R_COLORED_VOWELS) {
    // The first vowel listed for a spelling wins; stress digits are dropped.
    result[prefix + 'r'] ??= [arpabet.replace(/\d$/, ''), 'R'];
  }
  return Object.fromEntries(
    Object.entries(result).filter(([spelling]) => spelling.length === length + 1)
  );
}

export const R_COLORED_REVERSE_3CHAR = reverseByPrefixLength(2);

export const R_COLORED_REVERSE_2CHAR = reverseByPrefixLength(1);
