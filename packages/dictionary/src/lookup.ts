/**
 * Dictionary lookup utilities.
 */

import { getCustomPronunciation } from './custom-words';
import { getDictionary } from './loader';

/**
 * Looks up a word in the CMU dictionary, returning the ARPAbet IR.
 * Custom pronunciations override dictionary entries.
 * @param word The word to look up (case insensitive)
 * @returns ARPAbet phoneme array (the pipeline IR), or null if not found
 */
export function lookupPronunciation(word: string): null | string[] {
  const key = word.toLowerCase();
  // The dictionary has a null prototype (set at load time), so any key is safe
  return getCustomPronunciation(key) ?? getDictionary()[key] ?? null;
}
