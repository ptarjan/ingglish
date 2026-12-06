/**
 * The looser rhymes a rhyme page lists after the perfect ones. Two kinds:
 *
 * - End rhymes: the ending matches exactly but the word's main stress falls
 *   earlier, as "background" and "playground" do for "ground".
 * - Near rhymes: one consonant of the ending is swapped for a close neighbour,
 *   as in "time" and "fine", or "love" and "enough".
 *
 * Only the rhyme pages use these, so this file does not date the word pages
 * (see ./lastmod).
 */
import {
  nearestFirst,
  rhymeGroup,
  RHYME_MAX_RANK,
  strictRhymeKey,
  stripStress,
  type RhymeDeps,
} from './rhymes';
import { isUnpromoted } from './unpromoted-words';

/** Near rhymes run to hundreds for a common ending; the closest few dozen are the useful ones. */
export const NEAR_RHYME_LIMIT = 40;

/**
 * Consonants that differ in one way only: where in the mouth they are made
 * (p, t, k), or whether the voice is on (p, b).
 */
const NEIGHBOURS = [
  ['P', 'T', 'K'],
  ['B', 'D', 'G'],
  ['F', 'TH', 'S', 'SH'],
  ['V', 'DH', 'Z', 'ZH'],
  ['M', 'N', 'NG'],
  ['P', 'B'],
  ['T', 'D'],
  ['K', 'G'],
  ['F', 'V'],
  ['TH', 'DH'],
  ['S', 'Z'],
  ['SH', 'ZH'],
  ['CH', 'JH'],
];

/** Every rhyme key one neighbouring consonant away: "AY M" → "AY N", "AY NG". */
export function nearRhymeKeys(key: string): string[] {
  const phonemes = key.split(' ');
  return phonemes.flatMap((phoneme, i) =>
    NEIGHBOURS.filter((set) => set.includes(phoneme)).flatMap((set) =>
      set.filter((other) => other !== phoneme).map((other) => phonemes.with(i, other).join(' '))
    )
  );
}

/** The near rhymes of `word`, nearest first. */
export function nearRhymesFor(word: string, map: Map<string, string[]>, deps: RhymeDeps): string[] {
  const key = strictRhymeKey(deps.lookupPronunciation(word) ?? []);
  const candidates = nearRhymeKeys(key ?? '')
    .flatMap((k) => map.get(k) ?? [])
    .filter((w) => deps.rankOf(w) < RHYME_MAX_RANK && !isUnpromoted(w));
  return nearestFirst(word, candidates, deps).slice(0, NEAR_RHYME_LIMIT);
}

/**
 * What a word rhymes on when its last stressed syllable is not its main one:
 * `background` (B AE1 K G R AW2 N D) → "AW N D". Null for every other word.
 */
export function endRhymeKey(phonemes: string[]): string | null {
  const main = phonemes.findIndex((p) => p.endsWith('1'));
  const last = phonemes.findLastIndex((p) => /[12]$/.test(p));
  return main !== -1 && last > main ? phonemes.slice(last).map(stripStress).join(' ') : null;
}

/** The end rhymes of `word`, nearest first. `endMap` groups words by endRhymeKey. */
export function endRhymesFor(
  word: string,
  endMap: Map<string, string[]>,
  deps: RhymeDeps
): string[] {
  return nearestFirst(word, rhymeGroup(word, endMap, deps), deps);
}
