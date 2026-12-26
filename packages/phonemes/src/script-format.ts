/**
 * Output formats written in another alphabet (Shavian, Deseret).
 *
 * An alphabet is one table from phonemes to letters: read forwards it writes
 * English in the script, read backwards it gives the phonemes to look up.
 */

import { stripStress } from './arpabet';
import { registerFormat } from './format-registry';
import type { TranslatedToken } from './translated-token';

export interface ScriptAlphabet {
  label: string;
  /**
   * Letters by phoneme. "AH0" wins over "AH", which stands for every stress
   * without an entry of its own, and a pair ("AA R") is written as a ligature.
   */
  letters: Record<string, string>;
  /** English words for a stress-free phoneme key, most common first. */
  lookupPhonemeKey: (key: string) => string[] | undefined;
  /** The alphabet's name in its own letters. */
  nativeLabel: string;
  /** Matches a run of the script's letters, in a capturing group. */
  wordPattern: RegExp;
}

export interface ScriptFormat {
  fromArpabet: (arpabet: string[]) => string;
  /** Registers the output format. Safe to call multiple times. */
  register: () => void;
  /** The stress-free phonemes of a word in the script, or null if it has none. */
  toArpabet: (text: string) => null | string[];
}

export interface ScriptReverseTranslator {
  reverseText: (text: string) => string;
  reverseTextWithMapping: (text: string) => TranslatedToken[];
  reverseWord: (word: string) => string[];
}

/** Builds the output format named `name` from its alphabet. */
export function createScriptFormat(name: string, alphabet: ScriptAlphabet): ScriptFormat {
  const { label, letters, lookupPhonemeKey, nativeLabel, wordPattern } = alphabet;
  const phonemesByLetters = new Map(
    Object.entries(letters).map(([key, text]) => [text, key.split(' ').map((p) => stripStress(p))])
  );

  // Ligatures by second phoneme, then first: few phonemes end one, so most need no more lookups
  const ligatures = new Map<string, Record<string, string>>();
  for (const [key, text] of Object.entries(letters)) {
    const [first, second] = key.split(' ');
    if (second !== undefined) {
      ligatures.set(second, { ...ligatures.get(second), [first!]: text });
    }
  }

  function fromArpabet(arpabet: string[]): string {
    let result = '';
    for (let i = 0; i < arpabet.length; i++) {
      const phoneme = arpabet[i]!;
      const base = stripStress(phoneme);
      if (i + 1 < arpabet.length) {
        const pairs = ligatures.get(stripStress(arpabet[i + 1]!));
        const ligature = pairs?.[phoneme] ?? pairs?.[base];
        if (ligature !== undefined) {
          result += ligature;
          i++;
          continue;
        }
      }
      result += letters[phoneme] ?? letters[base] ?? '';
    }
    return result;
  }

  function toArpabet(text: string): null | string[] {
    const chars = Array.from(text.toLowerCase()).filter((char) => phonemesByLetters.has(char));
    const result: string[] = [];
    for (let i = 0; i < chars.length; i++) {
      // Two letters may spell one phoneme (Deseret has no letter for ER)
      const pair = phonemesByLetters.get(chars.slice(i, i + 2).join(''));
      result.push(...(pair ?? phonemesByLetters.get(chars[i]!)!));
      if (pair !== undefined) {
        i++;
      }
    }
    return result.length > 0 ? result : null;
  }

  const { reverseText, reverseTextWithMapping } = createScriptReverseTranslator({
    lookupPhonemeKey,
    toArpabet,
    // The pattern captures, so words sit at odd indices
    tokenize: (text) =>
      text
        .split(wordPattern)
        .map((part, i) => ({ isWord: i % 2 === 1, text: part }))
        .filter((token) => token.text !== ''),
  });

  return {
    fromArpabet,
    register: () => {
      registerFormat(name, {
        forward: fromArpabet,
        isLatinScript: false,
        label,
        nativeLabel,
        preservesCase: false,
        reverseText,
        reverseTextWithMapping,
      });
    },
    toArpabet,
  };
}

/**
 * Creates a set of reverse translation functions for text whose words convert
 * to ARPAbet: tokenize → convert each word → look up English words.
 *
 * @param tokenize Splits text into word/non-word tokens for this script
 * @param toArpabet Converts a script word to ARPAbet phonemes (null if invalid)
 * @param lookupPhonemeKey Looks up English words by ARPAbet key
 * @param sortByFrequency Ranks the words, when lookupPhonemeKey doesn't
 */
export function createScriptReverseTranslator(opts: {
  lookupPhonemeKey: (key: string) => null | string[] | undefined;
  sortByFrequency?: (words: string[]) => string[];
  toArpabet: (text: string) => null | string[];
  tokenize: (text: string) => { isWord: boolean; text: string }[];
}): ScriptReverseTranslator {
  const { lookupPhonemeKey, sortByFrequency, toArpabet, tokenize } = opts;

  function reverseWord(word: string): string[] {
    const arpabet = toArpabet(word);
    if (!arpabet) {
      return [word];
    }
    const key = arpabet.join(' ');
    const matches = lookupPhonemeKey(key);
    if (!matches || matches.length === 0) {
      return [word];
    }
    return sortByFrequency && matches.length > 1 ? sortByFrequency(matches) : matches;
  }

  function reverseTextWithMapping(text: string): TranslatedToken[] {
    return tokenize(text).map(({ isWord, text: original }) => {
      const translated = isWord ? reverseWord(original)[0]! : original;
      return { isWord, matched: !isWord || translated !== original, original, translated };
    });
  }

  function reverseText(text: string): string {
    return reverseTextWithMapping(text)
      .map((token) => token.translated)
      .join('');
  }

  return { reverseText, reverseTextWithMapping, reverseWord };
}
