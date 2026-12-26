/**
 * Respelling words under a candidate phoneme→grapheme mapping, and the checks
 * every candidate has to pass.
 */
import { R_COLORED_FORWARD, rColoredPrefix, stripStress } from '@ingglish/phonemes';
import type { Corpus } from './corpus.js';

/** Stress overrides reflecting what arpabetToIngglish() actually does. */
export const BASELINE_STRESS_OVERRIDES: Record<string, string> = {};

export function phonemesToSpelling(
  rawPhonemes: string[],
  map: Record<string, string>,
  stressOverrides?: Record<string, string>
): string {
  let result = '';
  const len = rawPhonemes.length;
  for (let i = 0; i < len; i++) {
    const p = rawPhonemes[i]!;
    // A vowel before R takes its R spelling, whatever its stress override says
    if (i + 1 < len && rawPhonemes[i + 1] === 'R') {
      const rPrefix = rColoredPrefix(R_COLORED_FORWARD, p);
      if (rPrefix !== undefined) {
        result += rPrefix;
        continue;
      }
    }
    const base = stripStress(p);
    result += stressOverrides?.[p] ?? map[base] ?? base.toLowerCase();
  }
  return result;
}

/** Number of words that lose their own spelling to another word's. */
export function getCollisionCount(
  corpus: Corpus,
  map: Record<string, string>,
  stressOverrides?: Record<string, string>
): number {
  const spellingToWords = new Map<string, Set<string>>();
  for (const word of corpus.allWords) {
    const spelling = phonemesToSpelling(corpus.wordRawPhonemes.get(word)!, map, stressOverrides);
    const baseWord = word.replace(/\(\d+\)$/, '');
    if (!spellingToWords.has(spelling)) spellingToWords.set(spelling, new Set());
    spellingToWords.get(spelling)!.add(baseWord);
  }
  let collisions = 0;
  for (const words of spellingToWords.values()) {
    if (words.size > 1) collisions += words.size - 1;
  }
  return collisions;
}

/** Whether another phoneme already uses this spelling. */
export function hasSpellingConflict(
  phoneme: string,
  newSpelling: string,
  map: Record<string, string>,
  stressOverrides: Record<string, string>
): boolean {
  return [...Object.entries(map), ...Object.entries(stressOverrides)].some(
    ([p, spelling]) => p !== phoneme && spelling === newSpelling
  );
}
