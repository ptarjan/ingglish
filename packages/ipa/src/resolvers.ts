export type WordResolver = (entries: Entries, word: string) => string[] | undefined;

type Entries = Record<string, string[]>;

export const WORD_RESOLVERS: Partial<Record<string, WordResolver>> = {
  de: resolveDeEszett,
  eo: lemmatizeEo,
  fa: lemmatizeFa,
  fi: lemmatizeFi,
  ja: resolveJaKana,
  ma: lemmatizeMa,
  nb: lemmatizeNb,
  ro: lemmatizeRo,
  sv: lemmatizeSv,
  sw: lemmatizeSw,
};

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/** An ending, and what to try in its place to find the base word. */
type SuffixRule = [suffix: string, replacements: string[]];

/** Rules for endings that simply drop. */
function dropped(suffixes: string[]): SuffixRule[] {
  return suffixes.map((suffix) => [suffix, ['']]);
}

/** The entry of the first candidate the dictionary lists. */
function firstListed(dict: Entries, candidates: string[]): string[] | undefined {
  for (const candidate of candidates) {
    if (Object.hasOwn(dict, candidate)) {
      return dict[candidate];
    }
  }
  return undefined;
}

function replaceEnding(stem: string, replacements: string[]): string[] {
  return replacements.map((r) => stem + r);
}

/** German ß→ss normalization (e.g. "daß" → dict["dass"], "Bewußtsein" → dict["Bewusstsein"]). */
function resolveDeEszett(entries: Entries, word: string): string[] | undefined {
  if (word.includes('ß')) {
    const ss = word.replaceAll('ß', 'ss');
    const title = ss.charAt(0).toUpperCase() + ss.slice(1);
    return entries[ss] ?? entries[title];
  }
}

/**
 * Looks for the base word behind an ending: for each rule whose suffix the
 * word has (leaving at least `minStem` letters), tries the candidates built
 * from the stem and the rule's replacements.
 */
function stripSuffix(
  dict: Entries,
  word: string,
  rules: SuffixRule[],
  minStem: number,
  candidates: (stem: string, replacements: string[]) => string[] = replaceEnding
): string[] | undefined {
  for (const [suffix, replacements] of rules) {
    if (word.length >= suffix.length + minStem && word.endsWith(suffix)) {
      const found = firstListed(dict, candidates(word.slice(0, -suffix.length), replacements));
      if (found) {
        return found;
      }
    }
  }
  return undefined;
}

/** Characters that are structural kana markers (not full morae). */
const JA_SKIP_CHARS = new Set([
  'ー', // chōon (long vowel mark)
  'っ', // sokuon (gemination) — doubles next consonant
  'ッ', // katakana sokuon
]);

/**
 * Japanese character-by-character kana fallback.
 * Hiragana/katakana are fully phonetic — each character maps to a mora.
 * For words not in the dictionary, try decomposing into individual characters
 * (2-char first for combined kana like きゃ, then 1-char).
 * Returns undefined if any character can't be resolved (e.g. unknown kanji).
 */
function resolveJaKana(entries: Entries, word: string): string[] | undefined {
  const result: string[] = [];
  let allSkippable = true;
  for (let i = 0; i < word.length; i++) {
    const ch = word[i]!;
    // Skip structural markers (っ, ッ, ー) — they modify adjacent sounds
    // but can't produce phonemes in isolation
    if (JA_SKIP_CHARS.has(ch)) {
      continue;
    }
    allSkippable = false;
    // Try 2-char match first (combined kana: きゃ, しゅ, etc.)
    if (i + 1 < word.length) {
      const twoChar = ch + word[i + 1]!;
      const twoEntry = entries[twoChar];
      if (twoEntry) {
        result.push(...twoEntry);
        i += 1; // skip next char (loop will increment again)
        continue;
      }
    }
    // Try 1-char match
    const oneEntry = entries[ch];
    if (oneEntry) {
      result.push(...oneEntry);
      continue;
    }
    // Unknown character — can't resolve this word
    return undefined;
  }
  // If only structural markers were present (e.g. just っ), return empty
  // phoneme array rather than undefined so the word counts as found
  if (result.length === 0 && allSkippable) {
    return [];
  }
  return result.length > 0 ? result : undefined;
}

// ---------------------------------------------------------------------------
// Swedish
// ---------------------------------------------------------------------------

/** Suffix → replacement candidates to try after stripping. */
const SV_SUFFIXES: SuffixRule[] = [
  // 4+ char suffixes
  ['arna', ['', 'e']],
  ['erna', ['', 'e']],
  ['orna', ['', 'a']],
  ['ande', ['', 'a']],
  ['ende', ['', 'a']],
  ['aste', ['']],
  // 3 char
  ['ade', ['', 'a']],
  ['igt', ['ig']],
  // 2 char
  ['en', ['']],
  ['et', ['', 'e']],
  ['an', ['', 'a']],
  ['ar', ['']],
  ['er', ['', 'a']],
  ['de', ['', 'a']],
  ['te', ['', 'a']],
  // 1 char
  ['a', ['']],
  ['t', ['', 'a']],
  ['s', ['']],
  ['r', ['', 'a']],
  ['n', ['']],
];

function lemmatizeSv(dict: Entries, word: string): string[] | undefined {
  const found = stripSuffix(dict, word, SV_SUFFIXES, 1);
  // Two-level for genitive chains: strip -s, then lemmatize the remainder.
  // e.g. "barnens" → strip -s → "barnen" → strip -en → "barn"
  return !found && word.endsWith('s') && word.length > 2
    ? lemmatizeSv(dict, word.slice(0, -1))
    : found;
}

// ---------------------------------------------------------------------------
// Romanian
// ---------------------------------------------------------------------------

const RO_SUFFIXES: SuffixRule[] = [
  // 4+ char
  ['ului', ['']],
  ['ilor', ['']],
  ['ește', ['', 'i']],
  // 3 char
  ['ele', ['', 'ă']],
  ['uri', ['']],
  ['eau', ['', 'i', 'ea']],
  // 2 char
  ['ul', ['']],
  ['ii', ['', 'ie', 'iu']],
  ['ea', ['', 'e']],
  ['ți', ['t']],
  ['că', ['c', 'ca']],
  // 1 char
  ['a', ['', 'ă']],
  ['e', ['', 'ă']],
  ['i', ['', 'e']],
];

/** Romanian prefix fragments from contractions: n→în, l→îl, m→mă */
const RO_PREFIX_RESTORE: [string, string][] = [
  ['n', 'în'],
  ['l', 'îl'],
  ['m', 'mă'],
];

function lemmatizeRo(dict: Entries, word: string): string[] | undefined {
  const restored = RO_PREFIX_RESTORE.filter(([prefix]) => word.startsWith(prefix)).map(
    ([prefix, full]) => full + word.slice(prefix.length)
  );
  return (
    stripSuffix(dict, word, RO_SUFFIXES, 1) ??
    // î + word for fragments like ntâlnesc -> întâlnesc
    firstListed(dict, [...restored, 'î' + word])
  );
}

// ---------------------------------------------------------------------------
// Esperanto
// ---------------------------------------------------------------------------

const EO_VERB_ENDINGS = 'as is os us u anta inta onta ata ita ota ante inte onte'.split(' ');

/**
 * Esperanto is perfectly regular: nouns end -o, adjectives -a, verbs -i
 * (infinitive), adverbs -e. Inflections: -n (accusative), -j (plural),
 * -jn (plural accusative), verb tenses -as/-is/-os/-us/-u, participles
 * -anta/-inta/-onta/-ata/-ita/-ota.
 */
const EO_SUFFIXES: SuffixRule[] = [
  ...EO_VERB_ENDINGS.map((suffix): SuffixRule => [suffix, ['i', 'o', '']]),
  // Adverb → noun or adjective
  ['e', ['o', 'a', 'i', '']],
  // Derivational suffixes
  ['isto', ['o', 'i', '']],
  ['ejo', ['o', 'i', '']],
  ['ilo', ['o', 'i', '']],
  ['eco', ['o', 'a', '']],
  ['ado', ['o', 'i', '']],
  ['igo', ['o', 'a', '']],
  ['iĝo', ['o', 'a', '']],
];

const EO_PREFIXES = ['mal', 'ek', 're', 'ne', 'sen'];

function lemmatizeEo(dict: Entries, word: string): string[] | undefined {
  let w = word;

  // Accusative -n, then plural -j (-ojn → -oj → -o)
  for (const ending of ['n', 'j']) {
    if (w.endsWith(ending) && w.length > 2) {
      w = w.slice(0, -1);
      if (Object.hasOwn(dict, w)) {
        return dict[w];
      }
    }
  }

  const base = stripSuffix(dict, w, EO_SUFFIXES, 2);
  if (base) {
    return base;
  }

  for (const prefix of EO_PREFIXES) {
    if (w.startsWith(prefix) && w.length > prefix.length + 1) {
      const remainder = w.slice(prefix.length);
      const inner = dict[remainder] ?? lemmatizeEo(dict, remainder);
      if (inner) {
        return inner;
      }
    }
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Swahili
// ---------------------------------------------------------------------------

/**
 * Swahili verb prefix combinations (subject marker + tense marker).
 * Ordered longest-first for greedy matching.
 */
const SW_VERB_PREFIXES: string[] = [
  // 5+ char
  'hatuku',
  'hawaku',
  'haiku',
  'hatua',
  'hatui',
  // 4 char
  'wali',
  'tuli',
  'nili',
  'aali',
  'wame',
  'tume',
  'nime',
  'ame',
  'wana',
  'tuna',
  'nina',
  'ana',
  'wata',
  'tuta',
  'nita',
  'ata',
  'yame',
  'yata',
  'yana',
  'yali',
  'kime',
  'kita',
  'kina',
  'kili',
  'lime',
  'lita',
  'lina',
  'lili',
  'vime',
  'vita',
  'vina',
  'vili',
  'zime',
  'zita',
  'zina',
  'zili',
  'haku',
  'hatu',
  'hani',
  'hawa',
  // 3 char
  'ali',
  'uli',
  'ume',
  'una',
  'uta',
  'tua',
  'tui',
  'wai',
  'wal',
  'iku',
  'ina',
  'hue',
  'huj',
  'hui',
  'yat',
  'yam',
  'yan',
  'kum',
  'kui',
  'kua',
  // 2 char
  'wa',
  'tu',
  'ni',
  'li',
  'ki',
  'vi',
  'zi',
  'ya',
  'ku',
  'hu',
];

/** Derivational suffixes to try stripping or replacing on Swahili verb stems. */
const SW_DERIV_SUFFIXES: SuffixRule[] = [
  ['ika', ['a', 'ea']],
  ['isha', ['a']],
  ['ana', ['a']],
  ['wa', ['a']],
  ['ia', ['a']],
];

function lemmatizeSw(dict: Entries, word: string): string[] | undefined {
  for (const prefix of SW_VERB_PREFIXES) {
    if (word.length > prefix.length + 1 && word.startsWith(prefix)) {
      const remainder = word.slice(prefix.length);
      const found =
        firstListed(dict, withInfinitive(remainder)) ??
        stripSuffix(dict, remainder, SW_DERIV_SUFFIXES, 1, (stem, replacements) =>
          replaceEnding(stem, replacements).flatMap((form) => withInfinitive(form))
        );
      if (found) {
        return found;
      }
    }
  }
  return stripSuffix(dict, word, SW_DERIV_SUFFIXES, 1);
}

/** A verb form, then its ku- infinitive. */
function withInfinitive(form: string): string[] {
  return [form, 'ku' + form];
}

// ---------------------------------------------------------------------------
// Finnish
// ---------------------------------------------------------------------------

/**
 * Finnish suffix stripping rules. Finnish is highly agglutinative with
 * 15 grammatical cases, possessive suffixes, and verb conjugations.
 * Ordered longest-first for greedy matching.
 */
const FI_SUFFIXES: SuffixRule[] = [
  // Possessive + case combinations
  ['ssani', ['', 'nen']],
  ['ssäni', ['', 'nen']],
  ['llani', ['', 'nen']],
  ['lläni', ['', 'nen']],
  ['stani', ['', 'nen']],
  ['stäni', ['', 'nen']],
  ['ssaan', ['', 'nen']],
  ['ssään', ['', 'nen']],
  // Plural case endings (4+ chars)
  ['issa', ['', 'a']],
  ['issä', ['', 'ä']],
  ['illa', ['', 'a']],
  ['illä', ['', 'ä']],
  ['ista', ['', 'a']],
  ['istä', ['', 'ä']],
  ['ihin', ['', 'i']],
  ['ojen', ['o']],
  ['ujen', ['u']],
  ['yjen', ['y']],
  ['iden', ['i']],
  ['jen', ['']],
  // Inessive -ssa/-ssä
  ['ssa', ['', 's']],
  ['ssä', ['', 's']],
  // Elative -sta/-stä
  ['sta', ['', 's']],
  ['stä', ['', 's']],
  // Adessive -lla/-llä
  ['lla', ['', 'a']],
  ['llä', ['', 'ä']],
  // Ablative -lta/-ltä
  ['lta', ['', 'a']],
  ['ltä', ['', 'ä']],
  // Allative -lle
  ['lle', ['', 'i']],
  // Essive -na/-nä
  ['na', ['', 'nen']],
  ['nä', ['', 'nen']],
  // Translative -ksi
  ['ksi', ['', 'si']],
  // Possessive -ni, -si, -nsa/-nsä, -mme, -nne
  ['nsa', ['']],
  ['nsä', ['']],
  ['mme', ['']],
  ['nne', ['']],
  ['ni', ['', 'n']],
  ['si', ['', 's']],
  // Partitive -a/-ä, -ta/-tä, -tta/-ttä
  ['tta', ['']],
  ['ttä', ['']],
  ['ta', ['', 'nen']],
  ['tä', ['', 'nen']],
  // Genitive -n, plural -t
  ['en', ['', 'i']],
  ['ot', ['o']],
  ['ut', ['u']],
  ['yt', ['y']],
  ['ät', ['ä']],
  ['at', ['a']],
  ['et', ['e', 'i']],
  // Verb past -i
  ['oi', ['o', 'oa']],
  ['ui', ['u', 'ua']],
  // General fallbacks
  ['a', ['']],
  ['ä', ['']],
  ['n', ['']],
  ['t', ['']],
];

/**
 * Finnish verb suffix patterns including archaic Kalevala forms.
 */
const FI_VERB_SUFFIXES: SuffixRule[] = [
  // Archaic Kalevala -(tt)elevi/-(tt)avi patterns
  ['ttelevi', ['tella', 'della']],
  ['televi', ['tella', 'della']],
  ['ttavi', ['ttaa', 'tää']],
  ['ttevi', ['ttää', 'ttaa']],
  ['elevi', ['ella', 'ellä']],
  ['alevi', ['alla', 'allä']],
  ['evi', ['', 'a', 'ä']],
  ['avi', ['', 'a', 'aa']],
  ['ovi', ['', 'o', 'oa']],
  ['uvi', ['', 'u', 'ua']],
  // Past participle -nut/-nyt, -neet
  ['neet', ['', 'a', 'ä']],
  ['nut', ['', 'a', 'da']],
  ['nyt', ['', 'ä', 'dä']],
  // Present participle -va/-vä
  ['va', ['', 'a']],
  ['vä', ['', 'ä']],
  // Past tense 3rd person
  ['tui', ['tua', 'tyä']],
  ['lui', ['la', 'lä']],
  // Conditional
  ['isi', ['', 'a', 'ä']],
  // Agent noun -ja/-jä
  ['ja', ['', 'a']],
  ['jä', ['', 'ä']],
];

/** Finnish consonant gradation: stem endings in their strong and weak grades. */
const FI_GRADES: [strong: string, weak: string][] = [
  ['nt', 'nn'],
  ['lt', 'll'],
  ['rt', 'rr'],
  ['nk', 'ng'],
  ['mp', 'mm'],
];

const FI_WEAKENED = new Map<string, string>([...FI_GRADES, ['lk', 'l'], ['rk', 'r']]);
const FI_STRENGTHENED = new Map(FI_GRADES.map(([strong, weak]) => [weak, strong]));

function applyFiGrade(stem: string, grades: Map<string, string>): string {
  const ending = grades.get(stem.slice(-2));
  return ending === undefined ? stem : stem.slice(0, -2) + ending;
}

/** The stem as it is, then in its other consonant grades. */
function withFiGradation(stem: string, replacements: string[]): string[] {
  return [stem, applyFiGrade(stem, FI_WEAKENED), applyFiGrade(stem, FI_STRENGTHENED)].flatMap((s) =>
    replaceEnding(s, replacements)
  );
}

const FI_POSSESSIVES = ['ni', 'si', 'nsa', 'nsä', 'mme', 'nne'];

function lemmatizeFi(dict: Entries, word: string): string[] | undefined {
  const base =
    stripSuffix(dict, word, FI_VERB_SUFFIXES, 2) ??
    stripSuffix(dict, word, FI_SUFFIXES, 2, withFiGradation);
  if (base) {
    return base;
  }

  // Two-level: strip a possessive, then a case ending from the remainder
  for (const possessive of FI_POSSESSIVES) {
    if (word.endsWith(possessive) && word.length > possessive.length + 2) {
      const inner = stripSuffix(dict, word.slice(0, -possessive.length), FI_SUFFIXES, 2);
      if (inner) {
        return inner;
      }
    }
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Norwegian Bokmål
// ---------------------------------------------------------------------------

/** Old orthography mappings (Riksmål/Danish → modern Bokmål). */
function modernizeNb(word: string): string[] {
  const variants: string[] = [];
  // aa → å (input is always lowercase from lookupDict)
  if (word.includes('aa')) {
    variants.push(word.replaceAll('aa', 'å'));
  }
  // Old spellings
  if (word === 'af') {
    variants.push('av');
  } else if (word === 'efter') {
    variants.push('etter');
  }
  return variants;
}

const NB_SUFFIXES: SuffixRule[] = [
  // 4+ char
  ['erne', ['', 'e']],
  ['enes', ['', 'e']],
  ['ande', ['', 'e']],
  ['ende', ['', 'e']],
  ['else', ['', 'e']],
  // Definite plural
  ['ene', ['', 'e']],
  ['ane', ['', 'e']],
  // 2 char definite singular
  ['en', ['', 'e']],
  ['et', ['', 'e']],
  // Past tense / participle
  ['te', ['', 'e']],
  ['de', ['', 'e']],
  ['dde', ['']],
  // Indefinite plural
  ['er', ['', 'e']],
  // Comparative / superlative
  ['ere', ['']],
  ['est', ['']],
  ['este', ['']],
  // Present tense
  ['ar', ['', 'e']],
  // General
  ['t', ['', 'e']],
  ['a', ['', 'e']],
  ['s', ['']],
  ['e', ['']],
  ['n', ['', 'e']],
  ['r', ['', 'e']],
];

function lemmatizeNb(dict: Entries, word: string): string[] | undefined {
  return (
    firstListed(dict, modernizeNb(word)) ??
    stripSuffix(dict, word, NB_SUFFIXES, 2) ??
    // Two-level: old orthography on the stem
    stripSuffix(dict, word, NB_SUFFIXES, 2, (stem, replacements) =>
      replaceEnding(stem, replacements).flatMap((form) => modernizeNb(form))
    )
  );
}

// ---------------------------------------------------------------------------
// Malay
// ---------------------------------------------------------------------------

/**
 * Malay morphology: prefixes (me-, men-, mem-, meng-, meny-, ber-, di-, ke-,
 * se-, per-, ter-) and suffixes (-kan, -an, -i, -nya, -mu, -ku, -lah, -kah).
 * Nasalized prefixes drop the initial consonant of the root.
 */

const MA_SUFFIXES: string[] = ['nya', 'mu', 'ku', 'kan', 'an', 'lah', 'kah', 'i'];

/** Prefix → root consonants it may have swallowed. */
const MA_PREFIXES: [string, string[]][] = [
  ['memper', []],
  ['member', []],
  ['menge', []],
  ['meny', ['s', 'c']],
  ['meng', ['k', 'g', 'h']],
  ['mem', ['p', 'b', 'f']],
  ['men', ['t', 'd', 'c', 'j']],
  ['me', []],
  ['diper', []],
  ['ber', []],
  ['per', []],
  ['ter', []],
  ['di', []],
  ['ke', []],
  ['se', []],
  ['ku', []],
];

function lemmatizeMa(dict: Entries, word: string): string[] | undefined {
  for (const suffix of MA_SUFFIXES) {
    if (word.length > suffix.length + 2 && word.endsWith(suffix)) {
      const stem = word.slice(0, -suffix.length);
      const found = dict[stem] ?? stripMaPrefix(dict, stem);
      if (found) {
        return found;
      }
    }
  }
  return stripMaPrefix(dict, word);
}

function stripMaPrefix(dict: Entries, word: string): string[] | undefined {
  for (const [prefix, consonants] of MA_PREFIXES) {
    if (word.length > prefix.length + 1 && word.startsWith(prefix)) {
      const remainder = word.slice(prefix.length);
      const found = firstListed(dict, [remainder, ...consonants.map((c) => c + remainder)]);
      if (found) {
        return found;
      }
    }
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Persian / Farsi
// ---------------------------------------------------------------------------

/**
 * Persian: handles ZWNJ-joined compounds (e.g. می‌کند = mi + konad),
 * common suffixes (-ها plural, -ای indefinite, etc.), and verb prefixes.
 */
const ZWNJ = '\u200C'; // Zero-width non-joiner

const FA_VERB_PREFIXES = new Set(['می', 'نمی']); // mi-, nemi-

const FA_VERB_ENDINGS = dropped(['ند', 'م', 'ی', 'د', 'یم', 'ید']);

/** -ها (plural), -های, -هایی and other endings. */
const FA_SUFFIXES = dropped([
  'هایی',
  'های',
  'ها',
  'ای',
  'ان',
  'ات',
  'ین',
  'تر',
  'ترین',
  'ش',
  'م',
  'ت',
]);

function lemmatizeFa(dict: Entries, word: string): string[] | undefined {
  if (word.includes(ZWNJ)) {
    const parts = word.split(ZWNJ);
    const found =
      firstListed(dict, parts) ??
      (parts.length === 2 && FA_VERB_PREFIXES.has(parts[0]!)
        ? stripSuffix(dict, parts[1]!, FA_VERB_ENDINGS, 1)
        : undefined) ??
      dict[parts.join('')];
    if (found) {
      return found;
    }
  }
  return stripSuffix(dict, word, FA_SUFFIXES, 2);
}
