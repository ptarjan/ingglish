/**
 * Tokenization utilities for splitting text into word and non-word tokens.
 */

import { extractPreservedPatterns, normalizeApostrophes, restorePreservedPatterns } from './text';

// Shared regex patterns for word tokenization (exported for use in dom package)
/** Regex to split text into word and non-word tokens (includes accented Latin chars).
 *  The alphanumeric boundary assertions ensure a letter run is only captured as a
 *  word when it is not adjacent to a digit on either side. A run touching a digit
 *  (an escape sequence like \u2014, an ordinal like "3rd", an identifier like
 *  "win32") is left uncaptured, so it stays in a separator token and passes
 *  through untranslated instead of being partially matched via backtracking.
 *  Apostrophes join a word only when they sit between letters (contractions,
 *  possessives like "James's"); leading/trailing apostrophes are quote marks
 *  or plural possessives ("dogs'") and stay in separator tokens so they
 *  survive translation. */
export const WORD_SPLIT_REGEX =
  /(?<![0-9a-zA-Z\u00C0-\u024F\u1E00-\u1EFF])([a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+(?:'[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+)*)(?![0-9a-zA-Z\u00C0-\u024F\u1E00-\u1EFF])/;
/** Regex to test if a token is a word (includes accented Latin chars).
 *  Mirrors the word shape captured by WORD_SPLIT_REGEX. */
export const WORD_TEST_REGEX =
  /^[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+(?:'[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+)*$/;

// Common IPA symbols used in phonetic transcription (Set for O(1) lookup).
// Exported for reuse in language detection (core/detect).
export const IPA_SYMBOLS_SET = new Set('əɝɚʌæɑɔɛɪʊðθʃʒŋɹɡ');

/**
 * Token with text content and word/non-word classification.
 */
export interface TextToken {
  isWord: boolean;
  text: string;
}

/**
 * Checks if a character is an IPA phonetic symbol (not punctuation): a basic
 * Latin letter, a stress marker, the word joiner written around those
 * (U+2060, invisible), or one of the common IPA symbols.
 */
export function isIPAChar(char: string): boolean {
  return /^[A-Z\u02C8\u02CC\u2060]/i.test(char) || IPA_SYMBOLS_SET.has(char);
}

/**
 * Tokenizes IPA text into words and non-words (punctuation/whitespace).
 */
export function tokenizeIPA(text: string): TextToken[] {
  return tokenizeUnicodeScript(text, isIPAChar);
}

/**
 * Tokenizes Ingglish/English text into words and non-words.
 * Words are sequences of letters and apostrophes. URLs, emails and dotted
 * tokens ("node.js", "e.g.") are kept whole inside non-word tokens.
 */
export function tokenizeText(text: string): TextToken[] {
  const { preserved, text: masked } = extractPreservedPatterns(normalizeApostrophes(text));
  const parts = masked.split(WORD_SPLIT_REGEX);

  // WORD_SPLIT_REGEX is a capturing group, so words sit at odd indices.
  const tokens: TextToken[] = [];
  for (const [i, part] of parts.entries()) {
    if (part.length > 0) {
      const isWord = i % 2 === 1;
      tokens.push({ isWord, text: isWord ? part : restorePreservedPatterns(part, preserved) });
    }
  }
  return tokens;
}

/**
 * Tokenizes text by the characters its words are written in.
 * Splits into alternating word (in-script) and non-word (everything else) tokens.
 *
 * Uses codepoint iteration so supplementary-plane characters are handled correctly.
 */
export function tokenizeUnicodeScript(
  text: string,
  isScriptChar: (char: string) => boolean
): TextToken[] {
  const tokens: TextToken[] = [];
  let current = '';
  let inWord = false;

  for (const char of text) {
    const isScript = isScriptChar(char);
    if (isScript === inWord) {
      current += char;
    } else {
      if (current.length > 0) {
        tokens.push({ isWord: inWord, text: current });
      }
      current = char;
      inWord = isScript;
    }
  }

  if (current.length > 0) {
    tokens.push({ isWord: inWord, text: current });
  }

  return tokens;
}
