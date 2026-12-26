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
  AE: 'a', // cat, bat, had (but AE+R → 'arr', which no English dictionary word has: the build turns it into EH+R)
  AH: 'uh', // but, cup, son, and the weak vowel /ə/ of about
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

// ============================================================================
// R-colored vowels
// ============================================================================

/**
 * ARPAbet vowel → its Ingglish prefix when followed by R.
 * The full Ingglish spelling is `prefix + 'r'` (since R maps to 'r').
 *
 * Example: AA+R → prefix 'a' → full spelling 'ar' (star, car)
 */
export const R_COLORED_FORWARD = new Map<string, string>([
  ['AA', 'a'], // star, car, far → 'ar'
  ['AE', 'ar'], // words outside the English dictionary, other languages → 'arr'
  ['AH', 'uh'], // curry, around, arrive → 'uhr'
  ['AO', 'o'], // store, more, for → 'or'
  ['EH', 'ai'], // air, care, there → 'air'
  ['IH', 'ee'], // beer, beard, fear → 'eer'
  ['UH', 'u'], // tour, cure, pure → 'ur' (CURE vowel, experimentable)
]);

/**
 * The R-colored prefix for a phoneme, or undefined. An entry keyed by the
 * exact phoneme with its stress digit (AH0, from a custom mapping) wins over
 * one keyed by the base (AH).
 */
export function rColoredPrefix(
  map: ReadonlyMap<string, string>,
  phoneme: string
): string | undefined {
  return map.get(phoneme) ?? map.get(stripStress(phoneme));
}
