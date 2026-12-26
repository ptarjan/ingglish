/**
 * English endings written with an apostrophe ("Frodo's", "cat'll"): the word
 * keeps its own sounds, and the ending adds the sounds it has in speech, never
 * the name of its letter.
 */

import { stripStress } from '@ingglish/phonemes';
import { selectSPhonemes } from './stemming';

export type Clitic = 'd' | 'll' | 'm' | 're' | 's' | 've';

const VOWEL = /^(?:AA|AE|AH|AO|AW|AY|EH|EY|IH|IY|OW|OY|UH|UW)/;

/** `phonemes` followed by the clitic's sounds, when there is one and a sound to add it to. */
export function withClitic(phonemes: string[], clitic: Clitic | undefined): string[] {
  const last = phonemes.at(-1);
  return clitic === undefined || last === undefined
    ? phonemes
    : [...phonemes, ...cliticPhonemes(clitic, last)];
}

/** The sounds `clitic` adds after a word ending in `lastPhoneme`. */
function cliticPhonemes(clitic: Clitic, lastPhoneme: string): string[] {
  if (clitic === 's') {
    return selectSPhonemes(lastPhoneme);
  }
  if (clitic === 're') {
    return ['ER0'];
  }
  const consonant = clitic === 'll' ? 'L' : clitic === 've' ? 'V' : clitic === 'm' ? 'M' : 'D';
  // "frodo'd" just adds D; "cat'd" needs a vowel first. So does "teacher'll",
  // where an L straight after the "er" would run into one syllable.
  const last = stripStress(lastPhoneme);
  const joins = VOWEL.test(last) || (clitic === 'd' && last === 'ER');
  return joins ? [consonant] : ['AH0', consonant];
}
