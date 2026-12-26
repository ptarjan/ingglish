/**
 * Forward translation: text → Ingglish/IPA (all languages).
 *
 * Unified pipeline — one code path for every language:
 *   text → [preprocess] → extractTokens → renderText → output
 *
 * Word pipeline (all languages):
 *   fast paths → initialisms → camelCase → lookupDict (overrides, dict,
 *   word resolvers, apostrophe splitting, confident G2P) → low-confidence
 *   G2P fallback → pass-through
 *
 * Every code path converges on an ARPAbet phoneme array before converting to
 * the requested output format.
 */

import { pronounceInContext } from '@ingglish/dictionary';
import {
  type Clitic,
  translateUnknown,
  isInitialism,
  KNOWN_INITIALISMS,
  letterSpellingPhonemes,
  parseInitialismWithSuffix,
  translateAsAcronym,
  withClitic,
} from '@ingglish/fallback';
import { G2P_CONVERTERS, lookupDict, type PhoneDict } from '@ingglish/ipa';
import {
  applyCasePattern,
  detectCasePattern,
  splitCamelCase,
  stripDiacritics,
} from '@ingglish/normalize';
import type { OutputFormat, TranslatedToken } from '@ingglish/phonemes';
import {
  arpabetToFormat,
  getFormatIsLatinScript,
  getFormatPreservesCase,
  stripStress,
} from '@ingglish/phonemes';
import type { TranslateOptions } from '../dict-loader';
import { getLangDict, resolveLang } from '../dict-loader';
import type { TranslateResult } from './pipeline';
import {
  capitalize,
  capitalizeSentenceStarts,
  extractTokens,
  HAS_LETTER,
  mapTokens,
  renderText,
  UNICODE_WORD_REGEX,
} from './pipeline';

export type { TranslatedToken } from '@ingglish/phonemes';

/** Returns the loaded dict for a language, or throws if not loaded. */
function requireLangDict(lang: string): PhoneDict {
  const dict = getLangDict(lang);
  if (!dict) {
    throw new Error(
      `Dictionary for "${lang}" not loaded. Call translate(text, { lang: "${lang}" }) or loadLangDict("${lang}") first.`
    );
  }
  return dict;
}

// Pre-compiled regex patterns (avoid per-call RegExp object creation)
const ALL_UPPER = /^[A-Z]+$/;
const TRIPLE_CHAR = /(.)\1\1/;
const HAS_VOWEL = /[aeiouy]/i;
const TITLE_CASE = /^[A-Z][a-z]*$/;
/** "hello" or "Hello", which excludes camelCase, contractions and diacritics. */
const PLAIN_WORD = /^(?:[a-z]+|[A-Z][a-z]+)$/;
/** A word with an English ending after an apostrophe: "Frodo's", "cat'll". */
const CLITIC = /^(.*\p{L})['\u2019]([sdm]|ll|ve|re)$/iu;

interface SplitWord {
  base: string;
  clitic?: Clitic;
}

/** A word's place in the text, which picks the reading of words like "read". */
interface WordContext {
  index: number;
  tokens: string[];
}

// ============================================================================
// Public API
// ============================================================================

/**
 * Synchronous forward translation. Dictionary must already be loaded.
 *
 * All languages go through the same pipeline:
 *   text → [preprocess] → extractTokens → renderText → output
 */
export function translateSync(text: string, options: TranslateOptions = {}): string {
  const { format = 'ingglish', lang } = options;
  const dict = requireLangDict(resolveLang(lang));
  const { preserved, rawTokens } = tokenize(text, dict);

  return renderText(
    rawTokens,
    preserved,
    (word, index) =>
      translateWordInternal(word, dict, format, { index, tokens: rawTokens }).translated,
    format
  );
}

/**
 * Like {@link translate}, but returns token-by-token mappings instead of a string.
 * Each token includes the original text, translation, and whether it matched
 * the dictionary. Dictionary must already be loaded.
 */
export function translateSyncWithMapping(
  text: string,
  options: TranslateOptions = {}
): TranslatedToken[] {
  const { format = 'ingglish', lang } = options;
  const dict = requireLangDict(resolveLang(lang));
  const { preserved, rawTokens } = tokenize(text, dict);

  const tokens = mapTokens(rawTokens, preserved, (word, index) =>
    translateWordInternal(word, dict, format, { index, tokens: rawTokens })
  );
  capitalizeSentenceStarts(tokens, format);
  return tokens;
}

/**
 * Translates a single word (or contraction) to the specified format.
 *
 * @param word - The word to translate
 * @param options - Translation options (format, lang)
 * @returns The translated word, or the original word if not found
 */
export function translateWord(word: string, options: TranslateOptions = {}): string {
  const { format = 'ingglish', lang } = options;
  const dict = requireLangDict(resolveLang(lang));
  return translateWordInternal(word, dict, format).translated;
}

/**
 * Whether a lowercase a-z word is a known initialism ("api", "apis") that keeps
 * the passthrough. Keys the dictionary itself pronounces as spelled letters
 * ("pm" → P IY1 EH1 M, "api", "ids") are genuine initialisms, so tech terms
 * stay recognizable. Keys with a real word reading ("us" → AH1 S, not
 * "you-es") are English words first — they translate via the dictionary.
 */
function isSpelledInitialism(lower: string, dict: PhoneDict): boolean {
  const singular = KNOWN_INITIALISMS.has(lower) ? lower : lower.replace(/s$/, '');
  if (!KNOWN_INITIALISMS.has(singular)) {
    return false;
  }
  const entry = dict.entries[lower];
  if (!entry) {
    // Not a dictionary word — nothing to override the passthrough
    return true;
  }
  // Letter names end voiced, so a plural 's' is pronounced Z ("IDs" → aideez)
  const spelled = [...letterSpellingPhonemes(singular)!, ...(singular === lower ? [] : ['Z'])];
  return withoutStress(entry) === withoutStress(spelled);
}

/** Looks up a lowercase word, letting the words around it choose between two readings. */
function lookupInContext(
  lower: string,
  dict: PhoneDict,
  context: undefined | WordContext
): string[] | undefined {
  const reading =
    context !== undefined && dict.lang === 'en'
      ? pronounceInContext(lower, context.tokens, context.index)
      : undefined;
  return reading ?? dict.entries[lower];
}

/**
 * lookupDict, except that an unlisted ending is said after the word it is on:
 * split up letter by letter, "zygote's" would end in the letter name "es".
 */
function lookupWithClitic(dict: PhoneDict, word: string): string[] | undefined {
  const { base, clitic } = splitClitic(word, dict);
  const phonemes = lookupDict(dict, base);
  return phonemes && withClitic(phonemes, clitic);
}

/** Create a lookup function from PhoneDict entries (same pattern as WORD_RESOLVERS). */
function makeDictLookup(dict: PhoneDict): (word: string) => null | string[] {
  return (w: string) => dict.entries[w] ?? dict.entries[w.toLowerCase()] ?? null;
}

/** Cuts "Frodo's" into "Frodo" and "s", unless the dictionary lists it whole. */
function splitClitic(word: string, dict: PhoneDict): SplitWord {
  const match = dict.lang === 'en' ? CLITIC.exec(word) : null;
  const straight = word.replaceAll('\u2019', "'");
  const listed = dict.entries[straight] ?? dict.entries[straight.toLowerCase()];
  if (!match || listed !== undefined) {
    return { base: word };
  }
  return { base: match[1]!, clitic: match[2]!.toLowerCase() as Clitic };
}

/** Convert ARPAbet to format, respecting dict's R-coloring setting. */
function toFormat(phonemes: string[], format: OutputFormat, dict: PhoneDict): string {
  return arpabetToFormat(phonemes, format, { disableRColoring: dict.disableRColoring });
}

/** Pre-processes (e.g. Khmer word segmentation) and splits text the way its script needs. */
function tokenize(text: string, dict: PhoneDict): ReturnType<typeof extractTokens> {
  const processed = dict.preprocess === undefined ? text : dict.preprocess(text);
  return extractTokens(processed, dict.nonLatinScript === true ? UNICODE_WORD_REGEX : undefined);
}

/**
 * Translate an unknown word using low-confidence G2P (e.g. English NRL rules).
 * Also uses the existing translateUnknown fallback which includes custom
 * pronunciations and initialism spelling.
 * Pass-through words that are clearly non-words (triple chars, no vowels).
 */
function translateWithLowConfidenceG2P(
  word: string,
  dict: PhoneDict,
  format: OutputFormat,
  casePattern: ReturnType<typeof detectCasePattern>
): TranslateResult {
  const { base, clitic } = splitClitic(word, dict);
  // Pass through obvious non-words before running G2P:
  // - 3+ consecutive identical characters (e.g., "sssss", "hellooo")
  // - no vowels (a/e/i/o/u/y) — real vowelless words (hmm, shh) are in the dictionary
  if (TRIPLE_CHAR.test(base) || !HAS_VOWEL.test(base)) {
    return { matched: false, translated: word };
  }

  // Use stripped form so G2P gets clean ASCII (brûlée→brulee, piñata→pinata)
  const stripped = stripDiacritics(base);
  const translated = translateUnknown(stripped, format, makeDictLookup(dict), undefined, clitic);

  // A compound of mixed case ("HéLLoworld") already has its parts' case
  const hasMixedCase =
    translated !== translated.toLowerCase() &&
    translated !== translated.toUpperCase() &&
    !TITLE_CASE.test(translated);
  return {
    matched: false,
    translated:
      getFormatPreservesCase(format) && !hasMixedCase
        ? applyCasePattern(translated, casePattern, word)
        : translated,
  };
}

/**
 * Full translation pipeline returning both the translated word and match status.
 *
 * Routing order (first match wins):
 *  1. Empty / non-letter tokens → pass through
 *  2. Fast path — plain dictionary word: the, The, Hello
 *  3. Initialism+suffix — IDs, TVs, API's (before contractions)
 *  4. Bare initialism — UI, API, HTML
 *  5. All-caps passthrough — NASA, ASAP (Latin scripts only)
 *  6. Initialism+ending — API'll, UK'd
 *  7. CamelCase — iPhone, MacBook, ChatGPT
 *  8. lookupDict — unified (overrides, dict, word resolvers, apostrophe splitting, confident G2P)
 *  9. Low-confidence G2P fallback (English NRL rules)
 */
function translateWordInternal(
  word: string,
  dict: PhoneDict,
  format: OutputFormat,
  context?: WordContext
): TranslateResult {
  // 1. Empty / non-letter tokens
  // the word regexes only match tokens with a letter
  /* v8 ignore start */
  if (!word || !HAS_LETTER.test(word)) {
    return { matched: true, translated: word };
  }
  /* v8 ignore stop */

  // 2. Plain dictionary words
  const fast = tryFastPath(word, dict, format, context);
  if (fast !== null) {
    return { matched: true, translated: fast };
  }

  const isLatinScript = getFormatIsLatinScript(format);

  // 3. Initialisms with suffixes (IDs, TVs, API's) — must come before contractions
  const initialismSuffix = tryInitialismWithSuffix(word, format, isLatinScript);
  if (initialismSuffix) {
    return initialismSuffix;
  }

  // 4. Bare initialisms (UI, API, HTML)
  const initialism = tryInitialism(word, format, isLatinScript);
  if (initialism) {
    return initialism;
  }

  // 5. All-caps words (≥2 chars) pass through for Latin scripts (acronyms, abbreviations)
  if (isLatinScript && word.length >= 2 && ALL_UPPER.test(word)) {
    return { matched: true, translated: word };
  }

  // 6. An initialism with an ending is read like the initialism itself ("API'll")
  const spelledOut = tryInitialismWithClitic(word, dict, format, isLatinScript);
  if (spelledOut !== null) {
    return { matched: true, translated: spelledOut };
  }

  // 7. CamelCase words (iPhone, MacBook, ChatGPT)
  const camel = tryCamelCase(word, dict, format);
  if (camel) {
    return camel;
  }

  // 8. lookupDict — unified lookup (overrides, dict, word resolvers, apostrophe splitting, confident G2P)
  const casePattern = detectCasePattern(word);
  const phonemes = lookupWithClitic(dict, word);
  if (phonemes) {
    let translated = toFormat(phonemes, format, dict);
    if (getFormatPreservesCase(format)) {
      // Conventionally-capitalized pronouns in contractions (e.g. English "I'm", "I'll")
      // should be lowered since the capitalization isn't phonetically meaningful
      const apostropheIdx = word.indexOf("'");
      const beforeApostrophe = apostropheIdx > 0 ? word.slice(0, apostropheIdx) : null;
      translated =
        beforeApostrophe !== null && dict.conventionalCapitals?.has(beforeApostrophe) === true
          ? translated.toLowerCase()
          : applyCasePattern(translated, casePattern, word);
    }
    return { matched: true, translated };
  }

  // 9. Low-confidence G2P fallback (e.g. English NRL rules)
  const g2p = G2P_CONVERTERS[dict.lang];
  if (g2p && !g2p.confident) {
    return translateWithLowConfidenceG2P(word, dict, format, casePattern);
  }

  // Not found — return original word
  return { matched: false, translated: word };
}

/**
 * Handle camelCase words by translating each component separately.
 * Returns null if not camelCase.
 */
function tryCamelCase(word: string, dict: PhoneDict, format: OutputFormat): null | TranslateResult {
  const parts = splitCamelCase(word);
  if (parts === null || parts.length <= 1) {
    return null;
  }

  let allMatched = true;
  const translatedParts = parts.map((part) => {
    // All-caps parts (≥2 chars) pass through unchanged — acronyms like "GPT" in "ChatGPT"
    if (part.length >= 2 && ALL_UPPER.test(part)) {
      return part;
    }
    const partCase = detectCasePattern(part);
    const phonemes = lookupWithClitic(dict, part);
    let translated: string;
    if (phonemes) {
      translated = toFormat(phonemes, format, dict);
    } else {
      allMatched = false;
      const { base, clitic } = splitClitic(part, dict);
      translated = translateUnknown(base, format, makeDictLookup(dict), undefined, clitic);
    }
    return getFormatPreservesCase(format)
      ? applyCasePattern(translated, partCase, part)
      : translated;
  });

  return { matched: allMatched, translated: translatedParts.join('') };
}

/**
 * Fast path for plain dictionary words, all lowercase or with a capital first
 * letter: most of natural text. They need none of the other checks.
 * A word-reading dictionary hit wins over initialism collisions ("us" is the
 * pronoun, not "US"); see isSpelledInitialism.
 * Returns the translated string, or null if the word doesn't qualify.
 */
function tryFastPath(
  word: string,
  dict: PhoneDict,
  format: OutputFormat,
  context?: WordContext
): null | string {
  if (!PLAIN_WORD.test(word)) {
    return null;
  }
  const lower = word.toLowerCase();
  if (isSpelledInitialism(lower, dict)) {
    return null;
  }
  const phonemes = lookupInContext(lower, dict, context);
  if (!phonemes) {
    return null;
  }
  const translated = toFormat(phonemes, format, dict);
  return lower !== word && getFormatPreservesCase(format) ? capitalize(translated) : translated;
}

/**
 * Handle bare initialisms (UI, API, HTML, etc.).
 * Returns null if not an initialism or if it should fall through.
 */
function tryInitialism(
  word: string,
  format: OutputFormat,
  isLatinScript: boolean
): null | TranslateResult {
  if (!isInitialism(word)) {
    return null;
  }
  if (isLatinScript) {
    return { matched: true, translated: word };
  }
  if (word === word.toUpperCase()) {
    return { matched: true, translated: translateAsAcronym(word, format) };
  }
  return null;
}

/**
 * A known initialism in capitals followed by an ending ("API'll", "UK'd"): the
 * word as written in Latin scripts, else its letter names and the ending.
 */
function tryInitialismWithClitic(
  word: string,
  dict: PhoneDict,
  format: OutputFormat,
  isLatinScript: boolean
): null | string {
  const { base, clitic } = splitClitic(word, dict);
  if (clitic === undefined || base !== base.toUpperCase() || !isInitialism(base)) {
    return null;
  }
  const letters = letterSpellingPhonemes(base.toLowerCase())!;
  return isLatinScript ? word : arpabetToFormat(withClitic(letters, clitic), format);
}

/**
 * Handle initialisms with suffixes like IDs, TVs, URLs, API's.
 * Returns null if not an initialism+suffix.
 */
function tryInitialismWithSuffix(
  word: string,
  format: OutputFormat,
  isLatinScript: boolean
): null | TranslateResult {
  const parsed = parseInitialismWithSuffix(word);
  if (parsed === null) {
    return null;
  }
  // For Latin scripts, all initialism+suffix forms pass through.
  // For non-Latin scripts, only uppercase bases are initialisms —
  // lowercase "it's" should fall through to contraction handling.
  if (isLatinScript || parsed.base === parsed.base.toUpperCase()) {
    const baseTranslated = translateWord(parsed.base, { format });
    return { matched: true, translated: baseTranslated + parsed.suffix };
  }
  return null;
}

function withoutStress(phonemes: string[]): string {
  return phonemes.map((p) => stripStress(p)).join(' ');
}
