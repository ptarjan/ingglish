/**
 * Generates one page per rhyme-worthy word at dist/rhymes/<word>/index.html,
 * plus the /rhymes/ hub and its A–Z index pages.
 *
 * These exist because Google answers "how do you spell X" and "how do you
 * pronounce X" in its own SERP widget but has no rhyme widget: measured in
 * Search Console, rhyme queries convert about ten times as well.
 *
 * A rhyme page must not be a second copy of /word/<word>/. It carries the one
 * thing that page cannot: every rhyme, by syllable count, then the end rhymes
 * and near rhymes. It does not repeat the letter-by-letter table, the
 * sound-by-sound table, the frequency facts or the word page's FAQ.
 *
 * Perfect rhymes link to their word pages, because their rhyme pages list the
 * same words as this one. Near rhymes list different words, so they link to
 * their rhyme pages: that is how a reader moves from sound to sound.
 *
 * Written by ./build-word-pages during its own run (it already holds the
 * dictionaries), into ./dist:
 *   dist/rhymes/<word>/index.html     one page per eligible word
 *   dist/rhymes/index.html            the hub, one entry per rhyme group
 *   dist/rhymes/<letter>/index.html   every rhyme page, A–Z
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  capitalize,
  cleanIpa,
  cleanIpaSymbol,
  DESCRIPTION_LIMIT,
  escapeHtml,
  fitText,
  GA_SNIPPET,
  groupByLetter,
  hubShell,
  letterOf,
  PAGE_ASSETS,
  SITE_FOOTER,
  SITE_HEADER,
  tryBox,
  TITLE_LIMIT,
} from './build-word-pages';
import { endRhymeKey, endRhymesFor, nearRhymesFor } from './near-rhymes';
import {
  buildStrictRhymeMap,
  countSyllables,
  rhymesFor,
  rimeStartIndex,
  strictRhymeKey,
  type RhymeDeps,
} from './rhymes';
import { isUnpromoted } from './unpromoted-words';

const SITE = 'https://ingglish.com';

/** One word of a rhyme list. */
export interface RhymeRow {
  word: string;
  ingglish: string;
  syllables: number;
}

/** A near rhyme, and whether it has a rhyme page of its own to link to. */
export interface NearRhymeRow extends RhymeRow {
  hasPage: boolean;
}

/** Everything one rhyme page renders. */
export interface RhymePageData {
  /** The headword the page is about. */
  word: string;
  /** The headword's IPA, without the surrounding slashes. */
  ipa: string;
  /** IPA of the shared rime — the stressed vowel to the end. */
  rime: string;
  /** The same rime spelled in Ingglish. */
  rimeIngglish: string;
  /** A few of the most common rhymes, commonest first. */
  examples: string[];
  /** Every perfect rhyme, nearest first (see rhymesFor). */
  rhymes: RhymeRow[];
  /** Words that end the same but are stressed earlier (see ./near-rhymes). */
  endRhymes: RhymeRow[];
  nearRhymes: NearRhymeRow[];
}

/** Dependencies for building rhyme rows, injected so the builders stay testable. */
export interface RhymePageDeps extends RhymeDeps {
  translateSync: (text: string, opts?: { format?: 'ipa' | 'pronunciation' }) => string;
  arpabetPhonemeToIPA: (phoneme: string) => string;
  arpabetToIngglish: (phonemes: string[]) => string;
}

/** "1 rhyme", "2 rhymes". */
function count(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? '' : 's'}`;
}

/** The <title>. The counts are what the page lists, so the SERP promises what the click gets. */
export function rhymeTitle(word: string, rhymes: number, nearRhymes: number): string {
  const lead = `Words that rhyme with ${capitalize(word)}`;
  return fitText(
    [
      ...(nearRhymes > 0
        ? [`${lead}: ${count(rhymes, 'rhyme')} & ${count(nearRhymes, 'near rhyme')}`]
        : []),
      `${lead}: ${count(rhymes, 'rhyme')}`,
      lead,
      `${capitalize(word)} rhymes`,
    ],
    TITLE_LIMIT
  );
}

/** "luck, truck and 26 more": the examples, and how many of `total` they leave out. */
function andMore(examples: string[], total: number): string {
  const rest = total - examples.length;
  const items = rest > 0 ? [...examples, `${rest} more`] : examples;
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)!}`;
}

/** The meta description: the answer itself, then what else the page has. */
export function rhymeDescription(
  word: string,
  examples: string[],
  rhymes: number,
  nearRhymes: number
): string {
  const w = capitalize(word);
  const tail =
    nearRhymes > 0
      ? `Every rhyme by syllable count, plus ${count(nearRhymes, 'near rhyme')}.`
      : 'Every rhyme by syllable count, most common first.';
  return fitText(
    [
      `${w} rhymes with ${andMore(examples, rhymes)}. ${tail}`,
      `${w} rhymes with ${andMore(examples.slice(0, 3), rhymes)}. ${tail}`,
      `All ${count(rhymes, 'word')} that rhyme with ${w}, by syllable count.`,
    ],
    DESCRIPTION_LIMIT
  );
}

/**
 * A list of words, each with its Ingglish spelling beside it when that differs.
 * A plain list, not a table of spellings and IPA: a reader hunting for a rhyme
 * scans dozens of words, and this fits them on one screen.
 */
function wordList<T extends RhymeRow>(rows: T[], href: (row: T) => string): string {
  const items = rows.map((r) => {
    const spelling = r.ingglish === r.word ? '' : ` ${escapeHtml(r.ingglish)}`;
    return `<li><a href="${href(r)}">${escapeHtml(r.word)}</a>${spelling}</li>`;
  });
  return `<ul class="words">${items.join('')}</ul>`;
}

const wordHref = (row: RhymeRow): string => `/word/${row.word}/`;

/** Renders one rhyme page. Every count is read off the lists it renders. */
export function renderRhymePage(data: RhymePageData): string {
  const { word, ipa, rime, rimeIngglish, examples, rhymes, endRhymes, nearRhymes } = data;
  const w = escapeHtml(word);
  const title = rhymeTitle(word, rhymes.length, nearRhymes.length);
  const desc = rhymeDescription(word, examples, rhymes.length, nearRhymes.length);
  const canonical = `${SITE}/rhymes/${word}/`;
  const letter = letterOf(word);

  const lengths = [...new Set(rhymes.map((r) => r.syllables))].sort((a, b) => a - b);
  const sections = lengths.map((n) => {
    const rows = rhymes.filter((r) => r.syllables === n);
    return `<h2>${n}-syllable rhymes for “${w}”</h2>\n${wordList(rows, wordHref)}`;
  });
  if (endRhymes.length > 0) {
    sections.push(`<h2>Other words that end like “${w}”</h2>
<p>The ending is the same, but the stress falls earlier in the word.</p>
${wordList(endRhymes, wordHref)}`);
  }
  if (nearRhymes.length > 0) {
    sections.push(`<h2>Near rhymes for “${w}”</h2>
<p>The vowel is the same and one consonant is slightly different.</p>
${wordList(nearRhymes, (r) => (r.hasPage ? `/rhymes/${r.word}/` : wordHref(r)))}`);
  }

  // Google draws breadcrumbs in its results. It has nothing to draw for a list
  // of words, so the list itself carries no markup.
  const crumbs: [string, string][] = [
    ['Rhymes', '/rhymes/'],
    [letter.toUpperCase(), `/rhymes/${letter}/`],
    [capitalize(word), `/rhymes/${word}/`],
  ];
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([name, path], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: SITE + path,
    })),
  });

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(desc)}">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="article">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(desc)}">
<meta property="og:url" content="${canonical}">
<meta name="twitter:card" content="summary">
<script type="application/ld+json">${jsonLd}</script>
${GA_SNIPPET}
${PAGE_ASSETS}
</head>
<body>
${SITE_HEADER}
<main>
<nav aria-label="Breadcrumb"><a href="/rhymes/">Rhymes</a> › <a href="/rhymes/${letter}/">${letter.toUpperCase()}</a></nav>
<div class="hero">
<h1>Words that rhyme with ${w}</h1>
<p>“${escapeHtml(capitalize(word))}” rhymes with ${escapeHtml(andMore(examples, rhymes.length))}.</p>
</div>

${sections.join('\n')}

<h2>What makes a word rhyme with “${w}”</h2>
<p>A perfect rhyme matches every sound from the stressed vowel to the end of the word. In
“${w}” (/${escapeHtml(ipa)}/) that part is /${escapeHtml(rime)}/. Ingglish spells it
“${escapeHtml(rimeIngglish)}”, and that spelling always makes that sound. The gray spelling beside a
word is its Ingglish spelling, so you can see the rhyme even when English hides it.</p>
<p><a href="/word/${word}/">How to pronounce “${w}” →</a></p>

${tryBox(word)}
</main>
${SITE_FOOTER}
</body>
</html>
`;
}

/** One hub entry: a rhyme group, named by its sound and its most common member. */
export interface RhymeGroupEntry {
  /** IPA of the shared rime. */
  rime: string;
  /** The group's most common member — the page the entry links to. */
  word: string;
  /** How many words rhyme in this group. */
  size: number;
}

/** A link list of rhyme pages ("cat" → <a href="/rhymes/cat/">cat</a>). */
function rhymeLinks(words: string[]): string {
  return words.map((w) => `<a href="/rhymes/${w}/">${escapeHtml(w)}</a>`).join('');
}

/**
 * The /rhymes/ hub: the A–Z index pages, the most common words, and one entry
 * per rhyme group. Every rhyme page is at most two links away from it.
 */
export function renderRhymesHub(
  entries: RhymeGroupEntry[],
  letters: string[],
  topWords: string[]
): string {
  const groups = entries
    .map(
      (e) =>
        `<li><a href="/rhymes/${e.word}/">/${escapeHtml(e.rime)}/ — ${escapeHtml(e.word)}</a> ` +
        `${e.size} words</li>`
    )
    .join('');
  const body = `<div class="hero"><h1>Rhyming dictionary</h1>
<div class="ipa">Pick a word to see what rhymes with it</div></div>
<h2>Browse A–Z</h2><p class="rhymes">${rhymeLinks(letters)}</p>
<h2>Most common words</h2><p class="rhymes">${rhymeLinks(topWords)}</p>
<h2>By sound</h2>
<p>The words in each group match from the stressed vowel to the end.</p>
<ul class="words">${groups}</ul>`;
  return hubShell(
    'Rhyming dictionary: find words that rhyme | Ingglish',
    'Find words that rhyme. Pick a word or a sound to see its perfect rhymes by syllable count, plus near rhymes.',
    `${SITE}/rhymes/`,
    body
  );
}

/** Renders one letter's index page, linking every rhyme page that starts with it. */
export function renderRhymeLetterPage(letter: string, words: string[]): string {
  const upper = letter.toUpperCase();
  const body = `<div class="hero"><h1>Rhymes for words starting with ${upper}</h1></div>
<p><a href="/rhymes/">← All rhymes</a></p>
<p class="rhymes">${rhymeLinks(words)}</p>`;
  return hubShell(
    `Rhymes for words starting with ${upper} | Ingglish`,
    `Find rhymes for ${words.length} English words starting with ${upper}.`,
    `${SITE}/rhymes/${letter}/`,
    body
  );
}

/** How many of the commonest rhymes a page's introduction names. */
const EXAMPLES_PER_PAGE = 6;
/** How many "most common" words to feature on the hub. */
const HUB_TOP_WORDS = 300;

/* v8 ignore start -- filesystem orchestration; the pure builders above are unit-tested */
function writePage(distDir: string, name: string, html: string): void {
  const dir = join(distDir, 'rhymes', name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), html);
}

/**
 * Writes dist/rhymes/<word>/index.html for every word in `rhymeWords`, the
 * dist/rhymes/ hub and its letter pages. The model (`map`, `rhymeWords`) is
 * built by the caller and passed in, so the word pages and the rhyme pages can
 * only ever agree about which words rhyme and which of them have a page.
 *
 * Returns the letters that got an index page.
 */
export function writeRhymePages(
  distDir: string,
  rhymeWords: string[],
  map: Map<string, string[]>,
  deps: RhymePageDeps
): string[] {
  // One row per word, not per appearance: the pages of a group list the same
  // members, so translating each word once saves hundreds of thousands of
  // conversions.
  const rowCache = new Map<string, RhymeRow>();
  const rowFor = (word: string): RhymeRow => {
    let row = rowCache.get(word);
    if (!row) {
      row = {
        word,
        ingglish: deps.translateSync(word),
        syllables: countSyllables(deps.lookupPronunciation(word) ?? []),
      };
      rowCache.set(word, row);
    }
    return row;
  };

  const pages = new Set(rhymeWords);
  const endMap = buildStrictRhymeMap(
    [...map.values()].flat(),
    deps.lookupPronunciation,
    endRhymeKey
  );
  const hubEntries = new Map<string, RhymeGroupEntry>();
  for (const word of rhymeWords) {
    const phonemes = deps.lookupPronunciation(word)!;
    const key = strictRhymeKey(phonemes)!;
    // The rime is spelled from the headword's own stressed phonemes, not from
    // the stress-stripped group key: an isolated AH is /ʌ/ where the AH0 inside
    // the word is /ə/, and the two renderings would disagree on the same page.
    const rimePhonemes = phonemes.slice(rimeStartIndex(phonemes)!);
    const rhymes = rhymesFor(word, map, deps);
    const data: RhymePageData = {
      word,
      ipa: cleanIpa(deps.translateSync(word, { format: 'ipa' })).replace(/^\/|\/$/g, ''),
      rime: rimePhonemes.map((p) => cleanIpaSymbol(deps.arpabetPhonemeToIPA(p))).join(''),
      rimeIngglish: deps.arpabetToIngglish(rimePhonemes),
      examples: rhymes
        .filter((w) => !isUnpromoted(w))
        .sort((a, b) => deps.rankOf(a) - deps.rankOf(b))
        .slice(0, EXAMPLES_PER_PAGE),
      rhymes: rhymes.map(rowFor),
      endRhymes: endRhymesFor(word, endMap, deps).map(rowFor),
      nearRhymes: nearRhymesFor(word, map, deps).map((w) => ({
        ...rowFor(w),
        hasPage: pages.has(w),
      })),
    };
    writePage(distDir, word, renderRhymePage(data));
    // The first page written for a key is the group's most common member,
    // because rhymeWords keeps the caller's frequency order.
    if (!hubEntries.has(key) && !isUnpromoted(word)) {
      hubEntries.set(key, { rime: data.rime, word, size: map.get(key)!.length });
    }
  }

  const indexed = rhymeWords.filter((w) => !isUnpromoted(w));
  const byLetter = groupByLetter(indexed);
  const letters = [...byLetter.keys()].sort();
  for (const [letter, words] of byLetter) {
    writePage(distDir, letter, renderRhymeLetterPage(letter, words));
  }
  writePage(
    distDir,
    '',
    renderRhymesHub([...hubEntries.values()], letters, indexed.slice(0, HUB_TOP_WORDS))
  );
  return letters;
}
/* v8 ignore stop */
