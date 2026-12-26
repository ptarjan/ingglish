/**
 * Reverse translation: Ingglish/IPA → source language.
 *
 * Unified pipeline for all languages:
 *   text → extractTokens → mapTokens(reverseWord) → output
 *
 * English reverse: ingglishToArpabet → expandAlternatives → lookupPhonemeKey
 *   (uses frequency-based disambiguation with 5x threshold)
 *
 * Non-English reverse: ingglishToArpabet → stripStress → reverseMap lookup
 *   (uses pre-built reverse map from PhoneDict)
 */

import {
  getWordFrequency,
  HETERONYMS,
  isPastRead,
  lookupPhonemeKey,
  sortByFrequency,
} from '@ingglish/dictionary';
import { ipaToArpabetClean } from '@ingglish/ipa';
import {
  applyCasePattern,
  detectCasePattern,
  tokenizeIPA,
  WORD_SPLIT_REGEX,
} from '@ingglish/normalize';
import {
  arpabetToFormat,
  createScriptReverseTranslator,
  expandArpabetAlternatives,
  getFormatHandler,
  ingglishToArpabet,
  needsSeparator,
  registerFormat,
  stripStress,
} from '@ingglish/phonemes';
import { getDictReverseMap } from '../dict-loader';
import type { TranslateOptions } from '../dict-loader';
import type { TranslatedToken } from './forward';
import { translateWord } from './forward';
import type { TranslateResult } from './pipeline';
import { extractTokens, HAS_LETTER, mapTokens } from './pipeline';

// Alternative phoneme interpretation must be this many times more common
// than the primary to override it
const ALT_FREQUENCY_THRESHOLD = 5;

/** Strips leading/trailing IPA notation brackets (/, [, ]) */
const IPA_BRACKETS = /^[/[\]]+|[/[\]]+$/g;

// ============================================================================
// Core Translation Functions
// ============================================================================

const ipa = createScriptReverseTranslator({
  lookupPhonemeKey: (key) => lookupVariants(expandArpabetAlternatives(key.split(' '))),
  toArpabet: ipaToArpabetClean,
  tokenize: tokenizeIPA,
});

/**
 * Translates an IPA word back to English.
 * Returns possible English words sorted by frequency.
 */
export function reverseTranslateIPAWord(ipaWord: string): string[] {
  return ipaWord ? ipa.reverseWord(ipaWord) : [];
}

/**
 * Translates an Ingglish word back to English.
 * Returns possible English words sorted by frequency, or [] if lookup failed.
 * Non-letter tokens (numbers, punctuation) are returned as-is in a single-element array.
 */
export function reverseTranslateWord(ingglishWord: string): string[] {
  if (!ingglishWord || !HAS_LETTER.test(ingglishWord)) {
    return ingglishWord ? [ingglishWord] : [];
  }

  const casePattern = detectCasePattern(ingglishWord);
  const arpabet = ingglishToArpabet(ingglishWord);
  if (!arpabet) {
    return []; // no letter of Ingglish's
  }

  const variants = expandArpabetAlternatives(arpabet);
  const spelledThisWay = wordsSpelledAs(ingglishWord.toLowerCase(), variants);
  return unique([...spelledThisWay, ...lookupVariants(variants)]).map((word) =>
    applyCasePattern(word, casePattern)
  );
}

function hasReadingSpelled(word: string, spelling: string): boolean {
  const heteronym = HETERONYMS.get(word);
  return (
    heteronym !== undefined &&
    [heteronym.marked, heteronym.plain].some(
      (phonemes) => arpabetToFormat(phonemes, 'ingglish') === spelling
    )
  );
}

function isFarMoreCommon(word: string, rival: string | undefined): boolean {
  return (
    rival === undefined ||
    (sortByFrequency([rival, word])[0] === word &&
      (getWordFrequency(word) ?? 0) > (getWordFrequency(rival) ?? 0) * ALT_FREQUENCY_THRESHOLD)
  );
}

/**
 * Looks up English words matching any reading of an ARPAbet sequence, the
 * literal one first. Alternatives (e.g. "eer" as IY+R rather than IH+R) count
 * only when the literal reading has no match, or when their best match is
 * overwhelmingly more common than its best match (>5x frequency).
 */
function lookupVariants(variants: string[][]): string[] {
  const [primary = [], ...alternatives] = variants.map((v) => lookupPhonemeKey(v.join(' ')) ?? []);
  if (primary.length === 0) {
    return sortByFrequency(unique(alternatives.flat()));
  }
  const threshold = topFrequency(primary) * ALT_FREQUENCY_THRESHOLD;
  const better = alternatives.find((words) => topFrequency(words) > threshold);
  return better ? sortByFrequency(unique([...primary, ...better])) : primary;
}

/** How common the first of some ranked words is. */
function topFrequency(words: string[]): number {
  return getWordFrequency(words[0] ?? '') ?? 0;
}

function unique(words: string[]): string[] {
  return [...new Set(words)];
}

/**
 * Returns the candidate words (across every parse variant) whose forward
 * translation is exactly `spelling`, most common first. The phoneme lookup
 * alone can't tell them apart: the reverse dictionary is stress-stripped and
 * holds every CMU variant, and the parse alternatives (SH→S+HH, ER→EH+R) cover
 * spellings the forward translator never writes for those phonemes.
 *
 * A heteronym's other reading counts too, if the word is far more common than
 * the rest: "yoos" is "use" rather than "yous", but "led" isn't "lead".
 */
function wordsSpelledAs(spelling: string, variants: string[][]): string[] {
  const candidates = unique(variants.flatMap((v) => lookupPhonemeKey(v.join(' ')) ?? []));
  const exact = candidates.filter((word) => translateWord(word).toLowerCase() === spelling);
  const otherReading = candidates.filter(
    (word) => !exact.includes(word) && hasReadingSpelled(word, spelling)
  );
  const ranked = sortByFrequency(exact);
  return [...otherReading.filter((word) => isFarMoreCommon(word, ranked[0])), ...ranked];
}

// ============================================================================
// Unified Reverse Translation
// ============================================================================

// Register reverse handlers for built-in formats
registerFormat('ingglish', {
  reverseText: (text) => joinTranslated(reverseIngglishTokens(text)),
  reverseTextWithMapping: reverseIngglishTokens,
});
registerFormat('ipa', {
  reverseText: (text) => ipa.reverseText(text.replaceAll(IPA_BRACKETS, '')),
  reverseTextWithMapping: (text) => ipa.reverseTextWithMapping(text.replaceAll(IPA_BRACKETS, '')),
});

/**
 * Synchronous reverse translation. For English, the reverse dictionary,
 * frequencies and the forward dictionary must already be loaded; for other
 * languages, the reverse map.
 *
 * All languages go through the same pipeline:
 *   text → extractTokens → mapTokens(reverseWord) → output
 *
 * For non-English languages, the reverse map must have been built by a prior
 * `await reverseTranslate(text, { lang })` call.
 */
export function reverseTranslateSync(text: string, options: TranslateOptions = {}): string {
  const { format = 'ingglish', lang } = options;
  const reverseMap = lang ? getDictReverseMap(lang) : undefined;

  if (reverseMap) {
    return joinTranslated(reverseLangTokens(text, reverseMap));
  }

  const translated =
    getFormatHandler(format)?.reverseText?.(text) ?? joinTranslated(reverseIngglishTokens(text));
  return restorePastRead(translated.split(WORD_SPLIT_REGEX)).join('');
}

/**
 * Like {@link reverseTranslate}, but returns token-by-token mappings instead of a string.
 * Each token includes the original text, translation, and whether it matched
 * the dictionary. Dictionary must already be loaded.
 */
export function reverseTranslateSyncWithMapping(
  text: string,
  options: TranslateOptions = {}
): TranslatedToken[] {
  const { format = 'ingglish', lang } = options;
  const reverseMap = lang ? getDictReverseMap(lang) : undefined;

  if (reverseMap) {
    return reverseLangTokens(text, reverseMap);
  }

  const reverseText = getFormatHandler(format)?.reverseTextWithMapping ?? reverseIngglishTokens;
  const tokens = reverseText(text);
  const words = restorePastRead(tokens.map((token) => token.translated));
  return tokens.map((token, i) => ({ ...token, translated: words[i]! }));
}

/**
 * Rejoins words the forward translator split with a hyphen to avoid three
 * identical letters in a row ("eezee-er" is "easier"), when the joined word
 * is in the dictionary. Other hyphens separate compound parts. Words sit at
 * odd indices of `rawTokens`; joining word + "-" + word keeps that parity.
 */
function joinSeparatedWords(rawTokens: string[]): string[] {
  const out: string[] = [];
  for (const token of rawTokens) {
    const left = out.at(-2);
    if (out.length % 2 === 1 && out.at(-1) === '-' && left && needsSeparator(left, token)) {
      const joined = `${left}-${token}`;
      if (reverseIngglishWord(joined).matched) {
        out.splice(-2, 2, joined);
        continue;
      }
    }
    out.push(token);
  }
  return out;
}

function joinTranslated(tokens: TranslatedToken[]): string {
  return tokens.map((token) => token.translated).join('');
}

/** Turns "red" back into "read" where its neighbours call for a verb ("I have red it"). */
function restorePastRead(words: string[]): string[] {
  return words.map((word, i) =>
    /^[Rr]ed$/.test(word) && isPastRead(words, i) ? `${word.slice(0, 2)}ad` : word
  );
}

// ============================================================================
// Reverse Translation with Mapping
// ============================================================================

/**
 * Ingglish back to English, with token-by-token mapping.
 * URLs and emails are preserved unchanged.
 */
function reverseIngglishTokens(text: string): TranslatedToken[] {
  const { preserved, rawTokens } = extractTokens(text);
  return mapTokens(joinSeparatedWords(rawTokens), preserved, reverseIngglishWord);
}

/** The likeliest English word for an Ingglish one, each side of an apostrophe on its own. */
function reverseIngglishWord(word: string): TranslateResult {
  const parts = word.split("'").map((part) => ({ match: reverseTranslateWord(part)[0], part }));
  return {
    matched: parts.every(({ match }) => match !== undefined),
    translated: parts.map(({ match, part }) => match ?? part).join("'"),
  };
}

/** Ingglish back to a non-English language, using its pre-built reverse map. */
function reverseLangTokens(text: string, reverseMap: Map<string, string[]>): TranslatedToken[] {
  // Ingglish output is always Latin script, so use standard extractTokens
  const { preserved, rawTokens } = extractTokens(text);
  return mapTokens(rawTokens, preserved, (word) => {
    // The word regex also takes the signs × and ÷
    if (!HAS_LETTER.test(word)) {
      return { matched: true, translated: word };
    }
    // Try the primary interpretation, then alternatives (e.g. AE↔AH ambiguity)
    for (const variant of expandArpabetAlternatives(ingglishToArpabet(word) ?? [])) {
      const match = reverseMap.get(variant.map((p) => stripStress(p)).join(' '))?.[0];
      if (match !== undefined) {
        return { matched: true, translated: applyCasePattern(match, detectCasePattern(word)) };
      }
    }
    return { matched: false, translated: word };
  });
}
