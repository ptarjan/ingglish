/**
 * Reverse dictionary: phoneme sequence -> English words.
 *
 * Used for reverse translation (Ingglish/IPA -> English).
 * Pre-built at build time with words sorted by frequency.
 */

import { stripStress } from '@ingglish/phonemes';
import { CUSTOM_PRONUNCIATIONS } from './custom-words';
import { loadFrequencies, sortByFrequency } from './frequency';
import { HETERONYMS } from './heteronyms';
import { createLazyLoader } from './lazy-loader';
import { loadJson } from './load-json';
import type { ReverseDictionary } from './types';

const loader = createLazyLoader<ReverseDictionary>(async () => {
  const json = await loadJson<ReverseDictionary>('reverse-cmudict');
  let dict: ReverseDictionary;
  /* v8 ignore start -- loadJson returns non-null in Node, null in browser */
  if (json === null) {
    const mod = await import('./reverse-cmudict');
    dict = mod.default;
  } else {
    dict = json;
  }
  /* v8 ignore stop */

  // Ensure frequency data is loaded before sorting custom pronunciations.
  // Without this, concurrent loading (Promise.all) could cause sortByFrequency
  // to use fallback scoring instead of actual word frequencies.
  await loadFrequencies();

  // Merge custom pronunciations into the dictionary once at load time.
  // Custom words correct CMU pronunciations but shouldn't override
  // frequency ranking (e.g., "hors" shouldn't beat "or" for AO+R).
  // Heteronyms are listed under both of their readings.
  const readings: [string, string[]][] = [
    ...Object.entries(CUSTOM_PRONUNCIATIONS),
    ...[...HETERONYMS].flatMap(([word, { marked, plain }]): [string, string[]][] => [
      [word, marked],
      [word, plain],
    ]),
  ];
  for (const [word, phonemes] of readings) {
    const key = phonemes.map((p) => stripStress(p)).join(' ');
    const existing = dict[key];
    if (existing === undefined) {
      dict[key] = [word];
    } else if (!existing.includes(word)) {
      existing.push(word);
      dict[key] = sortByFrequency(existing);
    }
  }

  return dict;
}, 'Reverse dictionary');

/**
 * Loads the pre-built reverse dictionary.
 * The dictionary is cached after first load.
 */
export const loadReverseDictionary = loader.load.bind(loader);

/**
 * Gets the reverse dictionary synchronously.
 * Throws if dictionary hasn't been loaded yet.
 */
export const getReverseDictionary = loader.get.bind(loader);

/**
 * Clears the reverse dictionary cache.
 * Useful for testing.
 */
export function clearReverseDictionaryCache(): void {
  loader.reset();
}

/**
 * Looks up words for a phoneme key.
 * Results are pre-merged and frequency-sorted at load time.
 */
export function lookupPhonemeKey(key: string): string[] | undefined {
  return getReverseDictionary()[key];
}
