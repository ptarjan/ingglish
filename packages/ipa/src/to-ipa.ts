/**
 * ARPAbet to IPA conversion.
 *
 * Converts CMU dictionary phoneme sequences to IPA notation,
 * with proper stress marker placement at syllable boundaries.
 */

import { findOnsetStart, getStress, isVowel, stripStress } from '@ingglish/phonemes';
import { ARPABET_TO_IPA_MAP } from './ipa-maps';

/**
 * Word joiner character (U+2060) - prevents line breaks between stress markers
 * and following phonemes without affecting visual display.
 */
const WORD_JOINER = '\u2060';

/**
 * IPA stress markers.
 * Primary stress: ˈ (U+02C8)
 * Secondary stress: ˌ (U+02CC)
 */
const STRESS_MARKERS: Record<number, string> = {
  1: WORD_JOINER + 'ˈ' + WORD_JOINER,
  2: WORD_JOINER + 'ˌ' + WORD_JOINER,
};

/**
 * Converts a single ARPAbet phoneme to IPA, stress marker first.
 *
 * @param phoneme ARPAbet phoneme (e.g., "AH0", "EY1", "B")
 * @returns IPA symbol (e.g., "ə", "ˈeɪ", "b")
 */
export function arpabetPhonemeToIPA(phoneme: string): string {
  return stressMarker(phoneme) + toSymbol(phoneme);
}

/**
 * Converts an array of ARPAbet phonemes to IPA, without surrounding slashes.
 * Places stress markers at syllable boundaries (before onset consonants),
 * not directly before vowels.
 *
 * @param arpabet Array of ARPAbet symbols (e.g., ["HH", "AH0", "L", "OW1"])
 * @returns IPA transcription (e.g., "həˈloʊ")
 */
export function arpabetToIPARaw(arpabet: string[]): string {
  const segments = arpabet.map((phoneme) => toSymbol(phoneme));
  for (const [i, phoneme] of arpabet.entries()) {
    const marker = stressMarker(phoneme);
    if (marker !== '') {
      // The consonants since the previous vowel, as many as can start a syllable
      let start = i;
      while (start > 0 && !isVowel(arpabet[start - 1]!)) {
        start--;
      }
      const consonants = arpabet.slice(start, i).map((p) => stripStress(p));
      const onset = start + findOnsetStart(consonants);
      segments[onset] = marker + segments[onset]!;
    }
  }
  return segments.join('');
}

/** The stress marker of a known phoneme with stress 1 or 2, else ''. */
function stressMarker(phoneme: string): string {
  return Object.hasOwn(ARPABET_TO_IPA_MAP, stripStress(phoneme))
    ? (STRESS_MARKERS[getStress(phoneme) ?? 0] ?? '')
    : '';
}

/** A phoneme's IPA symbol without its stress. Unknown phonemes come back in lowercase. */
function toSymbol(phoneme: string): string {
  return phoneme === 'AH0'
    ? 'ə'
    : (ARPABET_TO_IPA_MAP[stripStress(phoneme)] ?? phoneme.toLowerCase());
}
