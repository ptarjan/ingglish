/**
 * Fallback strategies for translating unknown words.
 *
 * Called when a word isn't in the dictionary. Each strategy ultimately
 * produces ARPAbet `string[]` (the pipeline IR), which is then passed
 * through `arpabetToFormat()` for final output.
 *
 * Strategy order:
 * 1. Custom pronunciations (tech terms, brand names)
 * 2. Initialisms (spell out letters: URL -> you-are-ell)
 * 3. British spelling normalization (colour -> color)
 * 4. Compound word splitting (github -> git + hub)
 * 5. Stemming (find known base word + known suffix)
 * 6. Rule-based grapheme-to-phoneme
 */

import { getCustomPronunciation } from '@ingglish/dictionary';
import type { G2PTrace } from '@ingglish/g2p';
import { wordToArpabetTraced } from '@ingglish/g2p';
import type { OutputFormat } from '@ingglish/phonemes';
import { arpabetToFormat } from '@ingglish/phonemes';
import { isInitialism, letterSpellingPhonemes } from './acronyms';
import type { LookupFn } from './british';
import { matchBritish } from './british';
import { type Clitic, withClitic } from './clitics';
import type { FreqFn } from './compounds';
import { splitCompound, translateAsCompound } from './compounds';
import { matchStemming } from './stemming';

export type WordDiagnosis =
  | { americanSpelling: string; phonemes: string[]; strategy: 'british' }
  | { parts: string[]; strategy: 'compound' }
  | { phonemes: string[]; strategy: 'custom' }
  | { prefix?: string; stem: string; strategy: 'stemming'; suffix?: string }
  | { strategy: 'g2p'; trace: G2PTrace }
  | { strategy: 'initialism' };

/** How an unknown word was recognized; a compound is said part by part, so it has no phonemes here. */
interface Recognized {
  diagnosis: WordDiagnosis;
  phonemes?: string[];
}

export {
  isInitialism,
  KNOWN_INITIALISMS,
  LETTER_PHONEMES,
  letterSpellingPhonemes,
  parseInitialismWithSuffix,
  translateAsAcronym,
} from './acronyms';
export { matchBritish } from './british';
export { type Clitic, withClitic } from './clitics';
export { dpDecompose, translateAsCompound } from './compounds';
export { matchStemming } from './stemming';

/**
 * Diagnoses an unknown word by determining which fallback strategy handles it
 * and collecting diagnostic data for display.
 *
 * Returns null for obvious non-words (3+ repeated chars, no vowels).
 */
export function diagnoseUnknown(word: string): null | WordDiagnosis {
  if (/(.)\1\1/.test(word) || !/[aeiouy]/i.test(word)) {
    return null;
  }
  return recognize(word).diagnosis;
}

/**
 * Attempts all strategies to translate an unknown word.
 *
 * @param word The unknown word
 * @param format The output format
 * @param lookup Optional lookup function (defaults to CMU dict lookupPronunciation)
 * @param getFreq Optional frequency function (defaults to CMU word frequencies)
 * @param clitic An apostrophe ending cut off `word` ("s" of "Frodo's") to say after it
 * @returns The translated word
 */
export function translateUnknown(
  word: string,
  format: OutputFormat = 'ingglish',
  lookup?: LookupFn,
  getFreq?: FreqFn,
  clitic?: Clitic
): string {
  const { phonemes } = recognize(word, lookup, getFreq);
  return phonemes === undefined
    ? translateAsCompound(word, format, lookup, getFreq, clitic)!
    : arpabetToFormat(withClitic(phonemes, clitic), format);
}

/** Tries the strategies in order; the rules at the end take any word. */
function recognize(word: string, lookup?: LookupFn, getFreq?: FreqFn): Recognized {
  const custom = getCustomPronunciation(word);
  if (custom !== undefined) {
    return { diagnosis: { phonemes: custom, strategy: 'custom' }, phonemes: custom };
  }

  // URL -> yooahrel
  if (isInitialism(word)) {
    const phonemes = letterSpellingPhonemes(word.toLowerCase())!;
    return { diagnosis: { strategy: 'initialism' }, phonemes };
  }

  // colour -> color
  const british = matchBritish(word, lookup);
  if (british !== null) {
    const { american: americanSpelling, phonemes } = british;
    return { diagnosis: { americanSpelling, phonemes, strategy: 'british' }, phonemes };
  }

  // github -> git + hub
  const parts = splitCompound(word, lookup, getFreq);
  if (parts !== null) {
    return { diagnosis: { parts, strategy: 'compound' } };
  }

  const stemmed = matchStemming(word, lookup);
  if (stemmed !== null) {
    const { phonemes, prefix, stem, suffix } = stemmed;
    return { diagnosis: { prefix, stem, strategy: 'stemming', suffix }, phonemes };
  }

  const trace = wordToArpabetTraced(word);
  return { diagnosis: { strategy: 'g2p', trace }, phonemes: trace.phonemes };
}
