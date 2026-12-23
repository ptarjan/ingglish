/**
 * Build-time normalisation of CMU pronunciations.
 *
 * Ingglish promises one spelling per sound, but CMU transcribes the same
 * sound different ways from word to word (AH0 vs IH0 in the same ending,
 * AA vs AO in the same spelling, ER0 where the dictionary means schwa + R).
 * These passes repair that at the source, so no per-word entry is needed in
 * corrections.tsv.
 *
 * Every pass is a pure function of one word's spelling and phonemes, except
 * the choice of a plural's variant, which reads the base word's, and
 * {@link inheritFromStems}, which reads the stem's final pronunciation.
 *
 * The choices (which vowel an ending gets) follow the majority of standard
 * American dictionaries; each is documented where it is made.
 */

import { CUSTOM_PRONUNCIATIONS } from '../src/custom-words';
import { HETERONYMS } from '../src/heteronyms';

/** Word → every pronunciation CMU lists for it, in file order. */
export type PronunciationVariants = Map<string, string[][]>;

const VOWEL = /^[A-Z]{2}[012]$/;
const isVowel = (phoneme: string | undefined): boolean =>
  phoneme !== undefined && VOWEL.test(phoneme);
const base = (phoneme: string): string => phoneme.replace(/\d$/, '');
const SIBILANTS = new Set(['S', 'Z', 'SH', 'ZH', 'CH', 'JH']);

/** Index of the first vowel phoneme, or -1. */
function firstVowelIndex(phonemes: readonly string[]): number {
  return phonemes.findIndex((p) => isVowel(p));
}

// ---------------------------------------------------------------------------
// Pass 1: LOT vs THOUGHT
// ---------------------------------------------------------------------------

/**
 * Spellings that are THOUGHT (/ɔ/) in every American accent that keeps the
 * cot-caught split: au, aw, augh, ough, alk and all (except "ally", "allow",
 * "alla"; "au" before r is a different vowel). CMU often writes them with AA
 * ("kot" for caught, "bot" for bought).
 */
const THOUGHT_SPELLING = /au(?!r)|aw|augh|ough|alk|all(?![aoy])/;

const THOUGHT_START = new RegExp('^(?:' + THOUGHT_SPELLING.source + ')');

/** Words whose "au" is not the vowel ("bureau", "portmanteau", "laughingstock"). */
const NOT_THOUGHT = /eau|laugh/;

/**
 * Spellings (off, oss, ost, og, oft, ough) where dictionaries differ word by
 * word (coffee, boss, cost, dog, soft). Only normalised to THOUGHT when CMU
 * itself lists an AO variant, so genuine LOT words (possible, bother, hostage)
 * are untouched.
 */
const CLOTH_SPELLING = /^o(?:ff|ss|st|g|ft|ugh)/;

/**
 * "au" and "aw" later in a word ("astronaut", "aeronautical") are THOUGHT even
 * when CMU lists no AO variant. Only decided when that vowel is the word's one
 * LOT/THOUGHT vowel, so the spelling can only be describing it ("autopsy" has
 * two, and its "o" is not the "au"). "wa" read as "aw" ("megawatt") is a W
 * followed by a LOT vowel, so the vowel after a W is left alone. "aw" before
 * another vowel letter is a W then a vowel ("okinawa", "hawaii"), not THOUGHT.
 */
const MEDIAL_THOUGHT_SPELLING = /au(?!r)|aw(?![aiou])/;

function isMedialThought(word: string, phonemes: readonly string[], i: number): boolean {
  const lotThoughtVowels = phonemes.filter(
    (p, j) => (base(p) === 'AA' || base(p) === 'AO') && phonemes[j + 1] !== 'R'
  );
  return (
    lotThoughtVowels.length === 1 &&
    MEDIAL_THOUGHT_SPELLING.test(word) &&
    !NOT_THOUGHT.test(word) &&
    phonemes[i - 1] !== 'W'
  );
}

/** The spelling from the first vowel letter onward ("coffee" → "offee"). */
function fromFirstVowelLetter(word: string): string {
  const match = /[aeiou].*$/.exec(word);
  return match === null ? '' : match[0];
}

/** True when `variant` is `phonemes` with AA swapped for AO at index `i`. */
function isAoVariantAt(
  phonemes: readonly string[],
  variant: readonly string[],
  i: number
): boolean {
  return (
    variant.length === phonemes.length &&
    variant.every((p, j) => (j === i ? base(p) === 'AO' : p === phonemes[j]))
  );
}

function toThought(phonemes: string[], i: number): string[] {
  const result = [...phonemes];
  result[i] = 'AO' + phonemes[i]!.slice(-1);
  return result;
}

/**
 * AA becomes AO (THOUGHT) when:
 * - it is the first vowel and the spelling starts with a THOUGHT spelling
 *   ("caught", "awful", "chalk", "falling"), or
 * - CMU itself lists an AO variant at that vowel and the word is spelled with
 *   a THOUGHT spelling anywhere ("audience", "caution"), or a CLOTH spelling at
 *   its first vowel ("coffee", "boss", "cost", "dog", "soft").
 * Genuine LOT words (possible, bother, hostage, want, watch) are untouched.
 */
export function normalizeLotThought(
  word: string,
  phonemes: string[],
  variants: readonly (readonly string[])[]
): string[] {
  const first = firstVowelIndex(phonemes);
  const spelling = fromFirstVowelLetter(word);
  const thoughtAnywhere = THOUGHT_SPELLING.test(word) && !NOT_THOUGHT.test(word);
  for (let i = 0; i < phonemes.length; i++) {
    // AA before R is "ar" (star), never LOT/THOUGHT.
    if (base(phonemes[i]!) !== 'AA' || phonemes[i + 1] === 'R') {
      continue;
    }
    const listedAsThought = variants.some((v) => isAoVariantAt(phonemes, v, i));
    const thought =
      i === first
        ? (thoughtAnywhere && THOUGHT_START.test(spelling)) ||
          (listedAsThought && (thoughtAnywhere || CLOTH_SPELLING.test(spelling)))
        : (listedAsThought && thoughtAnywhere) || isMedialThought(word, phonemes, i);
    if (thought) {
      return toThought(phonemes, i);
    }
  }
  return phonemes;
}

/** Word-initial "o" before a consonant that is not a THOUGHT or CLOTH spelling. */
const PLAIN_INITIAL_O = /^o(?![aeiouyr]|ng|th|ugh|ff|ss|st|g|ft)/;

/**
 * Word-initial "o" before a consonant is LOT ("online", "oncoming",
 * "onlooker", "ocular"); CMU writes some of these with AO.
 */
export function normalizeInitialO(word: string, phonemes: string[]): string[] {
  const first = firstVowelIndex(phonemes);
  if (
    first < 0 ||
    base(phonemes[first]!) !== 'AO' ||
    phonemes[first + 1] === 'R' ||
    !PLAIN_INITIAL_O.test(word)
  ) {
    return phonemes;
  }
  const result = [...phonemes];
  result[first] = 'AA' + phonemes[first]!.slice(-1);
  return result;
}

// ---------------------------------------------------------------------------
// Pass 2: weak endings
// ---------------------------------------------------------------------------

interface EndingRule {
  /** Spelling the word must end with. */
  spelling: RegExp;
  /** Phonemes the word must end with; `W` marks the weak vowel to replace. */
  pattern: readonly string[];
  /** Phoneme that must precede the weak vowel (undefined = any). */
  after?: (phoneme: string) => boolean;
  /** The one vowel this ending gets. */
  vowel: 'AH0' | 'IH0';
}

const isConsonant = (phoneme: string): boolean => !isVowel(phoneme);

/**
 * One vowel per ending, chosen as standard American dictionaries transcribe it:
 * /ɪ/ in -ed, -es, -est, -ist, -age, -ice, -it, -et, -ical, -ic, -ive, -ica;
 * /ə/ in -ity, -ness, -less (where CMU is already near-unanimous). -in, -is,
 * -il, -ate and -ine are truly mixed and have no rule.
 */
const ENDING_RULES: readonly EndingRule[] = [
  // Not after "a": "subpoenaed" is "subpoena" plus /d/.
  { spelling: /(?<!a)ed$/, pattern: ['W', 'D'], after: isConsonant, vowel: 'IH0' },
  // Not after "a" or "u": "pizzas" is "pizza" plus /z/.
  {
    spelling: /(?<!u|a['h]?)s$/,
    pattern: ['W', 'Z'],
    after: (p) => SIBILANTS.has(p),
    vowel: 'IH0',
  },
  { spelling: /est$/, pattern: ['W', 'S', 'T'], after: isConsonant, vowel: 'IH0' },
  { spelling: /ist$/, pattern: ['W', 'S', 'T'], after: isConsonant, vowel: 'IH0' },
  { spelling: /ge$/, pattern: ['W', 'JH'], after: isConsonant, vowel: 'IH0' },
  { spelling: /ice$/, pattern: ['W', 'S'], after: isConsonant, vowel: 'IH0' },
  { spelling: /it$/, pattern: ['W', 'T'], after: isConsonant, vowel: 'IH0' },
  { spelling: /et$/, pattern: ['W', 'T'], after: isConsonant, vowel: 'IH0' },
  { spelling: /ical$/, pattern: ['W', 'K', 'AH0', 'L'], vowel: 'IH0' },
  { spelling: /ic$/, pattern: ['W', 'K'], after: isConsonant, vowel: 'IH0' },
  { spelling: /ive$/, pattern: ['W', 'V'], after: isConsonant, vowel: 'IH0' },
  { spelling: /ica$/, pattern: ['W', 'K', 'AH0'], after: isConsonant, vowel: 'IH0' },
  { spelling: /ity$/, pattern: ['W', 'T', 'IY0'], vowel: 'AH0' },
  // CMU marks some of these final vowels as stressed ("identity").
  { spelling: /ity$/, pattern: ['W', 'T', 'IY2'], vowel: 'AH0' },
  { spelling: /ities$/, pattern: ['W', 'T', 'IY2', 'Z'], vowel: 'AH0' },
  { spelling: /ness$/, pattern: ['W', 'S'], after: isConsonant, vowel: 'AH0' },
  { spelling: /less$/, pattern: ['W', 'S'], after: isConsonant, vowel: 'AH0' },
];

export function normalizeEnding(word: string, phonemes: string[]): string[] {
  for (const rule of ENDING_RULES) {
    if (!rule.spelling.test(word)) {
      continue;
    }
    const start = phonemes.length - rule.pattern.length;
    if (start < 1) {
      continue;
    }
    const weak = phonemes[start]!;
    if (weak !== 'AH0' && weak !== 'IH0') {
      continue;
    }
    const tailMatches = rule.pattern.every((p, j) => j === 0 || phonemes[start + j] === p);
    const before = phonemes[start - 1]!;
    if (!tailMatches || (rule.after !== undefined && !rule.after(before))) {
      continue;
    }
    if (weak === rule.vowel) {
      return phonemes;
    }
    const result = [...phonemes];
    result[start] = rule.vowel;
    return result;
  }
  return phonemes;
}

// ---------------------------------------------------------------------------
// Pass 3: prefixes
// ---------------------------------------------------------------------------

/**
 * re- before a consonant is /rɪ/ (remember, return); CMU also writes it with
 * schwa. IY0 is left alone before a vowel or Y (react, reality, reunion) where
 * it is real.
 */
export function normalizeRePrefix(word: string, phonemes: string[]): string[] {
  if (!word.startsWith('re') || phonemes[0] !== 'R') {
    return phonemes;
  }
  const vowel = phonemes[1];
  const next = phonemes[2];
  if ((vowel !== 'AH0' && vowel !== 'IY0') || next === undefined || isVowel(next)) {
    return phonemes;
  }
  if (vowel === 'IY0' && next === 'Y') {
    return phonemes;
  }
  const result = [...phonemes];
  result[1] = 'IH0';
  return result;
}

/** un-/up- words whose remainder is not a word of its own ("upon" is /əˈpɑn/). */
const NOT_A_PREFIX = new Set(['upon', 'upholster', 'upholstered', 'upholstery', 'upholsterer']);

/**
 * un- and up- are /ʌn/ and /ʌp/ (STRUT) in dictionaries, secondary stressed,
 * where CMU often writes schwa ("antil", "apset"). Only when what follows the
 * prefix is itself a word, so "upon" and "upholstery" keep their schwa.
 */
export function normalizeUnUpPrefix(
  word: string,
  phonemes: string[],
  isWord: (candidate: string) => boolean
): string[] {
  if (phonemes[0] !== 'AH0' || (phonemes[1] !== 'N' && phonemes[1] !== 'P')) {
    return phonemes;
  }
  const prefix = phonemes[1] === 'N' ? 'un' : 'up';
  if (!word.startsWith(prefix) || NOT_A_PREFIX.has(word) || !isWord(word.slice(2))) {
    return phonemes;
  }
  return ['AH2', ...phonemes.slice(1)];
}

/**
 * Word-initial ER0 directly before a stressed vowel, in a word spelled with a
 * leading "a", is schwa + R ("around", "arrive", "arrest", "arrange"): the R
 * starts the next syllable. CMU writes it as the rhotic vowel, which Ingglish
 * spells "er" ("eround"), while "about" (AH0 B) is "abowt". Only word-initial:
 * "correct", "operation" and "forever" keep their ER0.
 */
export function normalizeInitialSchwaR(word: string, phonemes: string[]): string[] {
  const next = phonemes[1];
  if (
    phonemes[0] !== 'ER0' ||
    !word.startsWith('a') ||
    next === undefined ||
    !isVowel(next) ||
    next.endsWith('0')
  ) {
    return phonemes;
  }
  return ['AH0', 'R', ...phonemes.slice(1)];
}

/**
 * "-ual" is /uəl/: CMU writes a W in "actual" and "visually" and none in
 * "actually" and "sexual". After K or G the W is a real one ("equal").
 */
export function normalizeUal(word: string, phonemes: string[]): string[] {
  const w = phonemes.findIndex(
    (p, i) =>
      p === 'W' &&
      phonemes[i + 1] === 'AH0' &&
      phonemes[i + 2] === 'L' &&
      !/^[GK]$/.test(phonemes[i - 1] ?? '')
  );
  if (!word.includes('ual') || w < 1) {
    return phonemes;
  }
  // The vowel already written before the W is the same "u".
  const from = /^(?:AH[02]|UH0|UW[02])$/.test(phonemes[w - 1]!) ? w - 1 : w;
  return [...phonemes.slice(0, from), 'UW0', ...phonemes.slice(w + 1)];
}

/**
 * Unstressed es- and ex- before the stress have the vowel of "it" ("escape",
 * "expect"); CMU writes schwa for some of them ("especially", "essential").
 */
export function normalizeEsPrefix(word: string, phonemes: string[]): string[] {
  const stress = phonemes.slice(1).find((p) => isVowel(p));
  return /^e[sx]/.test(word) &&
    phonemes[0] === 'AH0' &&
    /^[SKG]$/.test(phonemes[1] ?? '') &&
    stress?.endsWith('1') === true
    ? ['IH0', ...phonemes.slice(1)]
    : phonemes;
}

const WEEKDAY = /^(?:mon|tues|wednes|thurs|fri|satur|sun)day(?:'?s)?$/;

/**
 * Weekdays end in /deɪ/. CMU lists "-dee" first for some of them ("monday")
 * and not for others ("sunday").
 */
export function normalizeWeekday(word: string, phonemes: string[]): string[] {
  return WEEKDAY.test(word) ? phonemes.map((p) => (p.startsWith('IY') ? 'EY2' : p)) : phonemes;
}

// ---------------------------------------------------------------------------
// Pass 4: inflections and suffixed forms inherit their stem
// ---------------------------------------------------------------------------

interface StemCandidate {
  stem: string;
  /** Phoneme tails the inflection may add after the stem. */
  tails: readonly (readonly string[])[];
  /**
   * Whether AA/AO counts as noise here. Not for the suffixes that also end
   * unrelated words ("modest" is not "mod" + "-est", nor "alter" "alt" + "-er").
   */
  inflection: boolean;
}

const S_TAILS = [['S'], ['Z'], ['IH0', 'Z'], ['AH0', 'Z']] as const;
const D_TAILS = [['T'], ['D'], ['IH0', 'D'], ['AH0', 'D']] as const;
const ING_TAILS = [
  ['IH0', 'NG'],
  ['IH2', 'NG'],
  ['AH0', 'NG'],
] as const;
const LY_TAILS = [['L', 'IY0']] as const;
const ER_TAILS = [['ER0']] as const;
const ERS_TAILS = [['ER0', 'Z']] as const;
const EST_TAILS = [
  ['IH0', 'S', 'T'],
  ['AH0', 'S', 'T'],
] as const;
/** Suffixes that follow the whole stem, and the phonemes each adds. */
const WHOLE_STEM_SUFFIXES: readonly (readonly [string, StemCandidate['tails']])[] = [
  ['ment', [['M', 'AH0', 'N', 'T']]],
  ['ments', [['M', 'AH0', 'N', 'T', 'S']]],
  ['ful', [['F', 'AH0', 'L']]],
  ['less', [['L', 'AH0', 'S']]],
  ['ness', [['N', 'AH0', 'S']]],
];
const IZE_TAILS = [
  ['AY2', 'Z'],
  ['AY1', 'Z'],
] as const;

/** Not built on the word they start with ("terminable" and the surname "Termine"). */
const UNRELATED_STEM = /^(?:cardinal|retinal|terminabl)/;

function stemCandidates(word: string): StemCandidate[] {
  const out: StemCandidate[] = [];
  const add = (stem: string, tails: StemCandidate['tails'], inflection = true): void => {
    if (stem.length >= 2) {
      out.push({ inflection, stem, tails });
    }
  };
  const undoubled = (stem: string): string | undefined =>
    stem.length > 2 && stem.at(-1) === stem.at(-2) ? stem.slice(0, -1) : undefined;
  // "-ed", "-ing", "-er" and "-est" may drop an "e", double a consonant or turn
  // a "y" into "i".
  const addInflected = (suffix: string, tails: StemCandidate['tails'], inflection = true): void => {
    if (!word.endsWith(suffix)) {
      return;
    }
    const stem = word.slice(0, -suffix.length);
    add(stem, tails, inflection);
    add(stem + 'e', tails, inflection);
    const single = undoubled(stem);
    if (single !== undefined) {
      add(single, tails, inflection);
    }
    if (stem.endsWith('i')) {
      add(stem.slice(0, -1) + 'y', tails, inflection);
    }
  };
  // "african" and "americans" are "africa" and "america" plus a sound.
  if (/ans?$/.test(word)) {
    const stem = word.slice(0, word.lastIndexOf('n'));
    add(stem, word.endsWith('s') ? [['N', 'Z']] : [['N']], false);
  }
  if (word.endsWith("'s")) {
    add(word.slice(0, -2), S_TAILS);
  }
  if (word.endsWith('ies')) {
    add(word.slice(0, -3) + 'y', S_TAILS);
  } else if (word.endsWith('es')) {
    add(word.slice(0, -2), S_TAILS);
    add(word.slice(0, -1), S_TAILS);
  } else if (word.endsWith('s') && !word.endsWith('ss')) {
    add(word.slice(0, -1), S_TAILS);
  }
  // "personal" is "person" plus a sound, "believable" is "believe" plus two.
  if (!UNRELATED_STEM.test(word)) {
    if (word.endsWith('al')) {
      add(word.slice(0, -2), [['AH0', 'L']], false);
    }
    addInflected('able', [['AH0', 'B', 'AH0', 'L']], false);
  }
  addInflected('ed', D_TAILS);
  addInflected('ing', ING_TAILS);
  addInflected('er', ER_TAILS, false);
  addInflected('ers', ERS_TAILS, false);
  addInflected('est', EST_TAILS, false);
  for (const [suffix, tails] of WHOLE_STEM_SUFFIXES) {
    if (word.endsWith(suffix)) {
      const stem = word.slice(0, -suffix.length);
      add(stem.endsWith('i') ? stem.slice(0, -1) + 'y' : stem, tails, false);
    }
  }
  if (word.endsWith('ize') || word.endsWith('ise')) {
    add(word.slice(0, -3), IZE_TAILS);
  }
  if (word.endsWith('ly')) {
    const stem = word.slice(0, -2);
    // "personally" says the L of "personal" once.
    add(stem, LY_TAILS);
    if (stem.endsWith('l')) {
      add(stem, [['IY0']], false);
    }
  }
  return out;
}

/** Vowels whose spelling ends in "i" or "ee": AY, OY, IY, IH. */
const I_SPELLED = /^(AY|OY|IY|IH)/;

const isWeakVowel = (phoneme: string): boolean => phoneme === 'AH0' || phoneme === 'IH0';

/** Whether two phonemes differ only in ways CMU spells inconsistently. */
function isNoise(a: string, b: string, inflection: boolean): boolean {
  if (a === b) {
    return true;
  }
  const baseA = base(a);
  const baseB = base(b);
  if (baseA === baseB) {
    return isVowel(a); // stress digit only
  }
  if (isWeakVowel(a) && isWeakVowel(b)) {
    return true;
  }
  return inflection && ((baseA === 'AA' && baseB === 'AO') || (baseA === 'AO' && baseB === 'AA'));
}

/** Whether the two are N and NG before K, which the seam passes may split in a family. */
function isNasalBeforeK(phonemes: readonly string[], at: number, other: string): boolean {
  return phonemes[at + 1] === 'K' && /^NG?$/.test(phonemes[at]!) && /^NG?$/.test(other);
}

/**
 * The inflected form `phonemes` rebuilt on `stemPhonemes`, or undefined when
 * its head differs from the stem in more than CMU's inconsistencies. A real
 * difference (says/say, dreamt/dream, uses/use) is left alone.
 */
function inheritHead(
  phonemes: readonly string[],
  stemPhonemes: readonly string[],
  { inflection, tails }: StemCandidate
): string[] | undefined {
  for (const tail of tails) {
    const headLength = phonemes.length - tail.length;
    if (
      headLength !== stemPhonemes.length ||
      !tail.every((p, j) => phonemes[headLength + j] === p) ||
      !stemPhonemes.every(
        (p, j) => isNoise(phonemes[j]!, p, inflection) || isNasalBeforeK(phonemes, j, p)
      )
    ) {
      continue;
    }
    // "ii" and "eei" are hard to read: inheriting never puts IH after them.
    const head = stemPhonemes.map((p, j) =>
      p === 'IH0' && phonemes[j] === 'AH0' && I_SPELLED.test(stemPhonemes[j - 1] ?? '')
        ? phonemes[j]
        : keepStress(phonemes[j]!, p)
    );
    return [...head, ...tail];
  }
  return undefined;
}

/**
 * The stem's phoneme, except that a stress-only difference keeps the form's
 * own digit ("absolute" and "absolutely" stress different syllables). AH is
 * the exception: its stress digit is its quality (schwa or STRUT).
 */
function keepStress(own: string, stem: string): string {
  return base(own) === base(stem) && base(own) !== 'AH' ? own : stem;
}

/**
 * Inflections and suffixed forms take their stem's pronunciation ("wanted" and
 * "want", "officer" and "office", "falling" and "fall"), but only where the
 * two differ by CMU's inconsistencies (AA/AO, schwa/STRUT, unstressed
 * schwa/IH, stress).
 * Mutates `dict`; stems are settled before the forms built on them.
 */
export function inheritFromStems(dict: Record<string, string[]>): void {
  const words = Object.keys(dict).sort((a, b) => a.length - b.length);
  for (const word of words) {
    for (const candidate of stemCandidates(word)) {
      const { stem } = candidate;
      const stemPhonemes = Object.hasOwn(dict, stem) ? dict[stem] : undefined;
      if (stemPhonemes === undefined) {
        continue;
      }
      const inherited = inheritHead(dict[word]!, stemPhonemes, candidate);
      if (inherited !== undefined) {
        dict[word] = inherited;
        break;
      }
    }
    inheritAfterUn(dict, word);
  }
}

/** "unbelievable" ends the way "believable" does. */
function inheritAfterUn(dict: Record<string, string[]>, word: string): void {
  const rest = word.startsWith('un') && Object.hasOwn(dict, word.slice(2)) && dict[word.slice(2)];
  const own = dict[word]!;
  if (
    rest &&
    own.length === rest.length + 2 &&
    rest.every((p, i) => isNoise(own[i + 2]!, p, false))
  ) {
    dict[word] = [own[0]!, own[1]!, ...rest.map((p, i) => keepStress(own[i + 2]!, p))];
  }
}

// ---------------------------------------------------------------------------
// Pass 5: R after the I and OW glides
// ---------------------------------------------------------------------------

/**
 * Words whose R starts the next part of a compound ("high-rise", "sky-rocket",
 * "Huai-rou") or follows a prefix ("bi-racial", "di-rectives"): the glide and
 * the R belong to different parts, so there is no "-ire" sound to spell.
 */
const R_STARTS_NEXT_PART = new Set(
  [
    'bayreuth biracial bireme biremes trireme triremes multiracial',
    "chiropractic chiropractor chiropractor's chiropractors",
    'fryrear highrise highrises huairou plowright',
    'skyrocket skyrocketed skyrocketing skyrockets skywriter skywriters skywriting',
  ]
    .join(' ')
    .split(' ')
);

/**
 * AY or AW before R is one sound that CMU writes two ways: "fire" and "hour"
 * with ER0, "dire", "firing" and "hourly" with R. Rhymes need one spelling, so
 * the R becomes ER0.
 */
export function normalizeGlideR(word: string, phonemes: string[]): string[] {
  if (R_STARTS_NEXT_PART.has(word)) {
    return phonemes;
  }
  return phonemes.map((phoneme, i) =>
    phoneme === 'R' && /^A[WY]/.test(phonemes[i - 1] ?? '') ? 'ER0' : phoneme
  );
}

// ---------------------------------------------------------------------------
// Pass 6: AE before R
// ---------------------------------------------------------------------------

/**
 * "carry" and "marry" rhyme in General American, but CMU writes one with AE
 * and the other with EH. Both get EH, spelled "air".
 */
export function normalizeAeR(phonemes: string[]): string[] {
  return phonemes.map((phoneme, i) =>
    base(phoneme) === 'AE' && phonemes[i + 1] === 'R' ? 'EH' + phoneme.slice(-1) : phoneme
  );
}

// ---------------------------------------------------------------------------
// Variant order: plurals and possessives start like their base word
// ---------------------------------------------------------------------------

/**
 * Base words whose own first pronunciation is the odd one ("chalet" as
 * SHAL-ay), or that only look like a singular ("Holmes" is not "holme"s).
 */
const POOR_BASES = new Set(
  'affiliate aren chalet confine detractor holme lao monument ramo recount'.split(' ')
);

const VOICED: Readonly<Record<string, string>> = { F: 'V', S: 'Z', TH: 'DH' };
const VOICED_TAILS = [['Z'], ['IH0', 'Z'], ['AH0', 'Z']] as const;

/**
 * `head` plus a plural ending that voices its last consonant ("path" → "paðz",
 * "house" → "houziz").
 */
function voicedPlurals(head: readonly string[]): string[][] {
  const voiced = VOICED[head.at(-1) ?? ''];
  return voiced === undefined
    ? []
    : VOICED_TAILS.map((tail) => [...head.slice(0, -1), voiced, ...tail]);
}

/** The words `word` may be a plural or possessive of, likeliest first. */
function singularCandidates(word: string): string[] {
  if (word.endsWith("'s") || word.endsWith("s'")) {
    return [word.slice(0, -2)];
  }
  if (!word.endsWith('s') || word.endsWith('ss')) {
    return [];
  }
  const out = [word.slice(0, -1)];
  if (word.endsWith('es')) {
    out.push(word.slice(0, -2));
    if (word.endsWith('ies')) {
      out.push(word.slice(0, -3) + 'y');
    }
  }
  return out;
}

/**
 * CMU lists the same variants in a different order from word to word
 * ("director" starts "der-", "director's" starts "dair-"). The listed
 * pronunciation that is the base word's first one plus the ending's sound, or
 * undefined if there is none. Heteronyms and custom words choose their own.
 */
function baseFormVariant(word: string, variants: PronunciationVariants): string[] | undefined {
  if (Object.hasOwn(CUSTOM_PRONUNCIATIONS, word)) {
    return undefined;
  }
  const list = variants.get(word)!;
  for (const singular of singularCandidates(word)) {
    const skip = HETERONYMS.has(singular) || POOR_BASES.has(singular);
    const listed = skip ? undefined : variants.get(singular)?.[0];
    if (listed === undefined) {
      continue;
    }
    const head = Object.hasOwn(CUSTOM_PRONUNCIATIONS, singular)
      ? CUSTOM_PRONUNCIATIONS[singular]!
      : listed;
    const wanted = S_TAILS.map((tail) => [...head, ...tail]);
    // Weak vowels and stress marks are evened out later, by the other passes.
    // A voiced plural is how people say it, not an accident of list order.
    const alike = [...wanted, ...voicedPlurals(head)].some(
      (w) => w.length === list[0]!.length && w.every((p, i) => isNoise(list[0]![i]!, p, false))
    );
    if (alike) {
      return undefined;
    }
    const match = list.find((v) => wanted.some((w) => w.join(' ') === v.join(' ')));
    if (match !== undefined) {
      return match;
    }
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Orchestration
// ---------------------------------------------------------------------------

/** Phonemes that can follow the G of "finger", "angry", "single", "language". */
const followsSpokenG = (next: string | undefined): boolean =>
  isVowel(next) || /^[LRWY]$/.test(next ?? '');

/**
 * N before K/G is the velar nasal NG ("think", "finger"). Before another
 * consonant or at the end, the G is only the letter of "ng" ("songbook", "sing").
 */
export function normalizeVelarNasals(phonemes: string[], seam = -1): string[] {
  const result: string[] = [];
  for (const [i, phoneme] of phonemes.entries()) {
    const next = phonemes[i + 1];
    if (i === seam && (phoneme === 'N' || phoneme === 'NG')) {
      result.push('N');
    } else if (phoneme === 'N' && (next === 'K' || next === 'G')) {
      result.push('NG');
    } else if (phoneme !== 'G' || phonemes[i - 1] !== 'N' || followsSpokenG(next)) {
      result.push(phoneme);
    }
  }
  return result;
}

/**
 * Index of the N that ends the first half of a compound whose second half
 * starts with K ("rain|coat", "pain|killer"), or -1. Both halves must be words
 * that are said the way they are in the whole, and the second keeps a stress
 * ("ban|key" is one name, not two words). Before G ("sun|glasses") the N still
 * becomes NG: "ng" would read as the one sound, losing the G.
 */
function compoundSeam(word: string, variants: PronunciationVariants): number {
  const whole = variants.get(word)![0]!.map(base).join(' ');
  for (let k = 2; k < word.length - 1; k++) {
    const first = word.slice(0, k);
    const second = word.slice(word[k] === '-' ? k + 1 : k);
    if (!first.endsWith('n') || !/^[ckq]/.test(second)) {
      continue;
    }
    for (const a of variants.get(first) ?? []) {
      for (const b of variants.get(second) ?? []) {
        const joined = [...a, ...b].map(base).join(' ');
        const rest = variants.get(word)![0]!.slice(a.length);
        const stressed = /[12]$/.test(rest.find((phoneme) => isVowel(phoneme)) ?? '');
        if (a.at(-1) === 'N' && b[0] === 'K' && joined === whole && stressed) {
          return a.length - 1;
        }
      }
    }
  }
  return -1;
}

const PREFIXED = /^(?:dis|mis|non|pre|re|self-|un)?(?:con|en|in|syn|un)(?=[ckq])/;

/** Families with the main stress on the prefix in some members ("incubate"). */
const NG_FAMILIES = /^(?:un)?(?:concub|incub|increment|synchr|syncop)/;

/**
 * Index of the N that ends a prefix before K ("in|clude", "con|clude"), or -1.
 * Dictionaries keep /n/ there unless the prefix takes the main stress ("uncle",
 * "conquer", "increment"). Before G ("engage") it stays NG, as in compounds.
 */
function prefixSeam(word: string, variants: PronunciationVariants): number {
  if (!PREFIXED.test(word) || NG_FAMILIES.test(word)) {
    return -1;
  }
  const said = variants.get(word)![0]!;
  const at = said.findIndex((p, i) => /^NG?$/.test(p) && said[i + 1] === 'K');
  const vowel = said[at - 1];
  return isVowel(vowel) && !vowel!.endsWith('1') ? at : -1;
}

/**
 * Picks each word's pronunciation from CMU's variants (the first by default)
 * and applies every normalisation pass.
 */
export function normalizeDictionary(
  variants: PronunciationVariants,
  pinned: ReadonlySet<string> = new Set()
): Record<string, string[]> {
  const dict: Record<string, string[]> = {};
  const isWord = (candidate: string): boolean => variants.has(candidate);
  for (const [word, list] of variants) {
    const compound = compoundSeam(word, variants);
    const seam = compound === -1 ? prefixSeam(word, variants) : compound;
    const all = list.map((v) => normalizeVelarNasals(v, seam));
    const preferred = pinned.has(word) ? undefined : baseFormVariant(word, variants);
    let phonemes = preferred === undefined ? all[0]! : normalizeVelarNasals(preferred, seam);
    phonemes = normalizeLotThought(word, phonemes, all);
    phonemes = normalizeInitialO(word, phonemes);
    phonemes = normalizeEnding(word, phonemes);
    phonemes = normalizeRePrefix(word, phonemes);
    phonemes = normalizeInitialSchwaR(word, phonemes);
    phonemes = normalizeEsPrefix(word, phonemes);
    phonemes = normalizeUal(word, phonemes);
    phonemes = normalizeUnUpPrefix(word, phonemes, isWord);
    phonemes = normalizeWeekday(word, phonemes);
    dict[word] = phonemes;
  }
  inheritFromStems(dict);
  // Last, so stems and inflections are compared as CMU wrote them.
  for (const [word, phonemes] of Object.entries(dict)) {
    dict[word] = normalizeAeR(normalizeGlideR(word, phonemes));
  }
  return dict;
}
