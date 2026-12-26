#!/usr/bin/env -S npx vite-node --script
/**
 * Check the dictionary for words that do not start with their stem's consonants
 * ("transmitter" with S, "transmit" with Z): one of the two is probably wrong.
 * Run it after changing the corrections or taking a new CMU dictionary.
 *
 * Vowels are left out, because English changes them legitimately ("nature",
 * "natural"), and so are words too short or rare to compare safely.
 *
 * Run from packages/core: npx vite-node --script scripts/analysis/inflection-errors.ts
 */
import {
  CUSTOM_PRONUNCIATIONS,
  getWordFrequency,
  loadDictionary,
  loadFrequencies,
} from '@ingglish/dictionary';
import { isVowel, stripStress } from '@ingglish/phonemes';

const MIN_FREQUENCY = 5;
const MIN_STEM_LENGTH = 5;

/** Each ending and the ways it can sound. */
const ENDINGS: Record<string, string[]> = {
  able: ['AH B AH L'],
  ally: ['AH L IY'],
  ed: ['D', 'T', 'IH D', 'AH D'],
  er: ['ER'],
  ers: ['ER Z'],
  es: ['IH Z', 'AH Z'],
  est: ['AH S T', 'IH S T'],
  ful: ['F AH L'],
  ible: ['AH B AH L'],
  ing: ['IH NG', 'AH NG'],
  ively: ['IH V L IY'],
  less: ['L AH S', 'L IH S'],
  ly: ['L IY'],
  ment: ['M AH N T'],
  ments: ['M AH N T S'],
  ness: ['N AH S', 'N IH S'],
  ously: ['AH S L IY'],
  s: ['S', 'Z'],
  tion: ['SH AH N'],
  tions: ['SH AH N Z'],
};

const DROPS_E = new Set(['able', 'ed', 'er', 'ers', 'est', 'ible', 'ing', 'ly']);

/** Sounds that change into each other anywhere, and before an ending. */
const EXPECTED = new Set(['N NG', 'IY Y', 'UW W']);
const EXPECTED_BEFORE_ENDING = new Set('S Z,D T,B P,G K,F V,DH TH,SH ZH,CH JH'.split(','));

/** The words `word` may be built on, given its ending. */
function stemsOf(word: string, ending: string, isWord: (word: string) => boolean): string[] {
  const rest = word.slice(0, -ending.length);
  const stems = [rest];
  if (DROPS_E.has(ending) && !isWord(rest)) stems.push(`${rest}e`);
  if (rest.at(-1) === rest.at(-2)) stems.push(rest.slice(0, -1));
  if (/^e[ds]$/.test(ending) && rest.endsWith('i')) stems.push(`${rest.slice(0, -1)}y`);
  return stems;
}

/** Where the word's consonants first leave its stem's, or -1. */
function mismatchIndex(word: string[], stem: string[], tails: string[]): number {
  const tail = word.slice(stem.length).join(' ');
  if (!tails.includes(tail)) return -1;
  const at = stem.findIndex((phoneme, i) => phoneme !== word[i]);
  if (at === -1) return -1;
  const [a, b] = [word[at]!, stem[at]!];
  const pair = [a, b].sort().join(' ');
  const expected =
    (isVowel(a) && isVowel(b)) ||
    [a, b].some((phoneme) => phoneme === 'AH' || phoneme === 'ER') ||
    EXPECTED.has(pair) ||
    (at === stem.length - 1 && EXPECTED_BEFORE_ENDING.has(pair));
  return expected ? -1 : at;
}

export async function main() {
  const [dict] = await Promise.all([loadDictionary(), loadFrequencies()]);
  const frequency = (word: string) => getWordFrequency(word) ?? 0;
  const isWord = (word: string) => Object.hasOwn(dict, word);
  const isUsable = (word: string) =>
    isWord(word) && frequency(word) >= MIN_FREQUENCY && !Object.hasOwn(CUSTOM_PRONUNCIATIONS, word);

  const found = new Map<string, { lines: string[]; rank: number }>();
  for (const word of Object.keys(dict).filter(isUsable)) {
    const sounds = dict[word]!.map(stripStress);
    for (const [ending, tails] of Object.entries(ENDINGS)) {
      if (!word.endsWith(ending)) continue;
      for (const stem of stemsOf(word, ending, isWord)) {
        if (stem.length < MIN_STEM_LENGTH || !isUsable(stem)) continue;
        const at = mismatchIndex(sounds, dict[stem]!.map(stripStress), tails);
        if (at === -1) continue;

        // One line per mistake: the commonest of the words that share it
        const key = `${stem} ${at} ${sounds[at]}`;
        const rank = Math.max(frequency(word), frequency(stem));
        if (rank <= (found.get(key)?.rank ?? 0)) continue;
        const lines = [word, stem].map(
          (w) => `  ${w} (freq ${frequency(w)}): ${dict[w]!.join(' ')}`
        );
        found.set(key, { lines, rank });
      }
    }
  }

  console.log(`Words whose consonants differ from their stem's: ${found.size}`);
  for (const { lines } of [...found.values()].sort((a, b) => b.rank - a.rank)) {
    console.log(`\n${lines.join('\n')}`);
  }
}

if (process.argv[1]?.includes('inflection-errors')) main().catch(console.error);
