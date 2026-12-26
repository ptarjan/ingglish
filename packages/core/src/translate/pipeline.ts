/**
 * Shared pipeline stages for forward and reverse translation.
 *
 * Both directions follow the same structure:
 *   extractTokens → mapTokens → renderText → output
 */

import {
  extractPreservedPatterns,
  normalizeApostrophes,
  restorePreservedPatterns,
  WORD_SPLIT_REGEX,
} from '@ingglish/normalize';
import type { OutputFormat } from '@ingglish/phonemes';
import { getFormatPreservesCase } from '@ingglish/phonemes';
import type { TranslatedToken } from './forward';
import { expandPlaceholder } from './preserved';

/** Result from a word translator function. */
export interface TranslateResult {
  matched: boolean;
  translated: string;
}

/** Callback that returns just the translated string (used by renderText). */
export type WordRenderer = (word: string, index: number) => string;

/** Callback signature for translating the word token at `index` in the raw tokens. */
export type WordTranslator = (word: string, index: number) => TranslateResult;

// Pre-compiled regex patterns
/** Sentence-ending punctuation; a mark followed by a letter or digit ("3.14") ends nothing. */
const SENTENCE_END = /[.?!。！？](?![\p{L}\p{N}])/u;
export const HAS_LETTER = /\p{L}/u;

/**
 * Unicode word regex for non-Latin scripts (Arabic, CJK, Khmer, etc.).
 * Matches sequences of Unicode letters, combining marks, apostrophes,
 * and ZWNJ (\u200C) — Persian uses ZWNJ to join prefixes to verbs (e.g. می‌کند).
 * Uses a capturing group so split() interleaves words and separators.
 */
export const UNICODE_WORD_REGEX = /([\p{L}\p{M}'\u200C]+)/u;

export function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/**
 * Capitalize the first word of each sentence in a TranslatedToken[] array.
 * Mirrors the sentence-start capitalization logic in renderText, but operates
 * on the token array used by translateSyncWithMapping / DOM translation.
 *
 * For caseless scripts (Japanese, Chinese, Arabic, etc.) the source word has no
 * case, so detectCasePattern returns 'lower' and the translation stays lowercase.
 * This function capitalizes those sentence-initial translations.
 */
export function capitalizeSentenceStarts(tokens: TranslatedToken[], format: OutputFormat): void {
  if (!getFormatPreservesCase(format)) {
    return;
  }

  let sentenceStart = true;
  let wordCount = 0;
  let firstWordIdx = -1;

  for (const [i, token] of tokens.entries()) {
    if (token.isWord && token.translated.length > 0) {
      wordCount++;
      if (sentenceStart) {
        if (wordCount === 1) {
          // Defer first-word capitalization until we know there are multiple words
          firstWordIdx = i;
        } else {
          token.translated = capitalize(token.translated);
        }
        sentenceStart = false;
      }
    } else if (!token.isWord && endsSentence(token.translated)) {
      sentenceStart = true;
    }
  }

  // Capitalize first word only if there were multiple words
  if (wordCount > 1 && firstWordIdx >= 0) {
    const token = tokens[firstWordIdx]!;
    token.translated = capitalize(token.translated);
  }
}

/**
 * Stage 1: Normalize text, extract preserved patterns (URLs, emails) and split
 * at the words. Returns the raw token strings and the preserved pattern map.
 * The default word regex handles digit boundaries in Latin-script languages.
 */
export function extractTokens(
  text: string,
  wordRegex: RegExp = WORD_SPLIT_REGEX
): {
  preserved: Map<string, string>;
  rawTokens: string[];
} {
  const normalized = normalizeApostrophes(text);
  const { preserved, text: textWithPlaceholders } = extractPreservedPatterns(normalized);
  return { preserved, rawTokens: textWithPlaceholders.split(wordRegex) };
}

/**
 * Stage 2: Map raw token strings into TranslatedToken[], routing words
 * through the provided translator and expanding preserved pattern placeholders.
 */
export function mapTokens(
  rawTokens: string[],
  preserved: Map<string, string>,
  translateWord: WordTranslator
): TranslatedToken[] {
  const result: TranslatedToken[] = [];
  const hasPreserved = preserved.size > 0;

  // WORD_SPLIT_REGEX is a capturing group, so split() places word matches
  // at odd indices and separators (punctuation/whitespace) at even indices.
  // This lets us use index parity instead of a per-token regex test.
  for (const [i, token] of rawTokens.entries()) {
    if (token.length === 0) {
      continue;
    }

    // Check if this token contains a placeholder for a preserved pattern
    if (hasPreserved) {
      const expanded = expandPlaceholder(token, preserved);
      if (expanded) {
        result.push(...expanded);
        continue;
      }
    }

    if (i % 2 === 1) {
      const { matched, translated } = translateWord(token, i);
      result.push({ isWord: true, matched, original: token, translated });
    } else {
      result.push({ isWord: false, matched: true, original: token, translated: token });
    }
  }
  return result;
}

/**
 * Fused single-pass string builder: maps tokens, applies sentence capitalization,
 * and joins into one function. Eliminates intermediate TranslatedToken[] arrays
 * and extra iteration passes.
 */
export function renderText(
  rawTokens: string[],
  preserved: Map<string, string>,
  translateWord: WordRenderer,
  format: OutputFormat
): string {
  const preservesCase = getFormatPreservesCase(format);
  const hasPreserved = preserved.size > 0;

  let result = '';
  let wordCount = 0;
  let sentenceStart = true;
  let firstWordStart = -1;

  // WORD_SPLIT_REGEX is a capturing group, so split() places word matches
  // at odd indices and separators (punctuation/whitespace) at even indices.
  // This lets us use index parity instead of a per-token regex test.
  for (const [i, token] of rawTokens.entries()) {
    if (token.length === 0) {
      continue;
    }

    // Check for preserved patterns (URLs, emails)
    if (hasPreserved) {
      const expanded = restorePreservedPatterns(token, preserved);
      if (expanded !== token) {
        result += expanded;
        // The token may carry sentence-ending punctuation outside the preserved
        // pattern (e.g. "<url>."). Strip the placeholders and re-run the
        // sentence-end check on the remaining punctuation so the next sentence's
        // first word still capitalizes — matching the mapping-based path.
        if (preservesCase) {
          let residual = token;
          for (const placeholder of preserved.keys()) {
            residual = residual.split(placeholder).join('');
          }
          if (endsSentence(residual)) {
            sentenceStart = true;
          }
        }
        continue;
      }
    }

    if (i % 2 === 1) {
      const translated = translateWord(token, i);
      wordCount++;

      if (preservesCase && sentenceStart && translated.length > 0) {
        if (wordCount === 1) {
          // First sentence-start word — defer capitalization until we
          // know there are multiple words (single words stay lowercase)
          firstWordStart = result.length;
          result += translated;
        } else {
          // Subsequent sentence-start word — capitalize immediately
          result += capitalize(translated);
        }
      } else {
        result += translated;
      }
      sentenceStart = false;
    } else {
      if (preservesCase && endsSentence(token)) {
        sentenceStart = true;
      }
      result += token;
    }
  }

  // Capitalize first word only if there were multiple words
  if (preservesCase && wordCount > 1 && firstWordStart !== -1) {
    return result.slice(0, firstWordStart) + capitalize(result.slice(firstWordStart));
  }

  return result;
}

/** Whether a separator ends a sentence. Digit-adjacent words ("3rd") sit in separators and end none. */
function endsSentence(separator: string): boolean {
  return SENTENCE_END.test(separator) && !HAS_LETTER.test(separator);
}
