/**
 * ARPAbet to Ingglish conversion.
 *
 * Converts CMU dictionary phoneme sequences to Ingglish spelling.
 * Ingglish is a phonetic spelling system that uses only standard
 * English letters with no ambiguity.
 */

import { stripStress } from './arpabet';
import { registerFormat, getFormatHandler } from './format-registry';
import { ARPABET_TO_INGGLISH_MAP, R_COLORED_FORWARD, rColoredPrefix } from './ingglish-maps';
import type { OutputFormat } from './types';

/**
 * Converts a single ARPAbet phoneme to Ingglish spelling.
 *
 * @param phoneme ARPAbet phoneme (e.g., "AH0", "EY1", "B")
 * @returns Ingglish spelling (e.g., "uh", "ay", "b")
 */
export function arpabetPhonemeToIngglish(phoneme: string): string {
  const base = stripStress(phoneme);
  return ARPABET_TO_INGGLISH_MAP[base] ?? phoneme.toLowerCase();
}

/**
 * The conversion loop of every Latin format. A vowel before R takes its
 * R-colored prefix; any other phoneme its spelling, or itself in lowercase.
 *
 * @param arpabet Array of ARPAbet symbols
 * @param spellings Spelling by phoneme, with each stress digit ({@link withStressDigits})
 * @param rColoredMap Vowel base → R-colored prefix map
 * @param append Joins a spelling to what is written so far
 * @returns Converted string
 */
export function convertArpabet(
  arpabet: string[],
  spellings: Record<string, string>,
  rColoredMap: ReadonlyMap<string, string>,
  append: (result: string, chunk: string) => string = appendWithSeparator
): string {
  let result = '';
  const len = arpabet.length;

  for (let i = 0; i < len; i++) {
    const phoneme = arpabet[i]!;
    // R-colored vowel check: only if next phoneme is R
    if (i + 1 < len && arpabet[i + 1] === 'R') {
      const rPrefix = rColoredPrefix(rColoredMap, phoneme);
      if (rPrefix !== undefined) {
        result += rPrefix; // R will add 'r' next iteration
        continue;
      }
    }
    result = append(result, spellings[phoneme] ?? phoneme.toLowerCase());
  }
  return result;
}

/**
 * Whether joining `left` and `right` would put 3+ identical letters in a row,
 * which is where the forward translator writes a hyphen inside a word.
 */
export function needsSeparator(left: string, right: string): boolean {
  const lastChar = left.at(-1);
  if (lastChar === undefined || !right.startsWith(lastChar)) {
    return false;
  }
  let run = 0;
  for (let j = left.length - 1; j >= 0 && left[j] === lastChar; j--) {
    run++;
  }
  for (let j = 0; j < right.length && right[j] === lastChar; j++) {
    run++;
  }
  return run >= 3;
}

/**
 * Adds each phoneme's forms with a stress digit to a spelling map, so the
 * conversion loop needs no stripStress(). Spellings given for a stressed form
 * (AH0, from a custom mapping) are kept.
 */
export function withStressDigits(spellings: Record<string, string>): Record<string, string> {
  const full: Record<string, string> = {};
  for (const [phoneme, spelling] of Object.entries(spellings)) {
    for (const digit of ['', '0', '1', '2']) {
      full[phoneme + digit] = spellings[phoneme + digit] ?? spelling;
    }
  }
  return full;
}

/**
 * Append a chunk to the result, inserting a hyphen if the junction would
 * create 3+ identical consecutive letters (e.g. "ee"+"e" → "ee-e").
 */
function appendWithSeparator(result: string, chunk: string): string {
  return needsSeparator(result, chunk) ? result + '-' + chunk : result + chunk;
}

export const INGGLISH_SPELLINGS = withStressDigits(ARPABET_TO_INGGLISH_MAP);

/**
 * Converts an array of ARPAbet phonemes to Ingglish spelling.
 *
 * R-colored vowels: AA+R → 'ar', AO+R → 'or', IH+R → 'eer' (more intuitive than 'or'/'awr'/'ir')
 *
 * @param arpabet Array of ARPAbet symbols (e.g., ["HH", "AH0", "L", "OW1"])
 * @returns Ingglish spelling (e.g., "huhloh")
 */
export function arpabetToIngglish(arpabet: string[]): string {
  return convertArpabet(arpabet, INGGLISH_SPELLINGS, R_COLORED_FORWARD);
}

// Register default format at module load
registerFormat('ingglish', {
  forward: arpabetToIngglish,
  isLatinScript: true,
  label: 'Ingglish',
  preservesCase: true,
});

/** For foreign text, which has no R-coloring. */
export const NO_R_COLORING: ReadonlyMap<string, string> = new Map();

export interface FormatOptions {
  /** Disable English R-coloring rules (vowel+R fusion). Use for foreign text. */
  disableRColoring?: boolean;
}

/**
 * Universal pipeline exit point: converts the ARPAbet IR to any output format.
 *
 * Every translation path (dictionary, fallback, G2P) produces an ARPAbet
 * `string[]` and calls this function to get the final user-facing string.
 *
 * @param arpabet Array of ARPAbet symbols (the IR)
 * @param format Output format (e.g. 'ingglish', 'ipa', 'shavian')
 * @param options Conversion options (e.g. disable R-coloring for foreign text)
 * @returns Formatted string
 */
export function arpabetToFormat(
  arpabet: string[],
  format: OutputFormat = 'ingglish',
  options?: FormatOptions
): string {
  // Fast path: skip registry lookup for the default format (99% of calls)
  if (format === 'ingglish') {
    if (options?.disableRColoring === true) {
      return convertArpabet(arpabet, INGGLISH_SPELLINGS, NO_R_COLORING);
    }
    return arpabetToIngglish(arpabet);
  }
  const handler = getFormatHandler(format);
  if (handler?.forward) {
    return handler.forward(arpabet, options);
  }
  return arpabetToIngglish(arpabet);
}
