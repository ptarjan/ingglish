/**
 * Generates lightweight, self-contained static landing pages for the most
 * common English words: one page per word at dist/word/<word>/index.html.
 *
 * Each page shows the word's Ingglish phonetic respelling, its IPA, which
 * English letter group becomes which Ingglish spelling, a sound-by-sound
 * breakdown, its sound/syllable/stress/frequency facts, a "hear it" button, and
 * links to rhyming words and homophones — content that captures long-tail "how
 * do you spell X" / "how to pronounce X" search traffic and funnels visitors
 * into the interactive translator.
 *
 * Every fact is stated once. At ~49k pages, restating the same template
 * sentence in prose, a callout and an FAQ answer made any two pages ~75%
 * verbatim identical (measured over <main> tokens with difflib.SequenceMatcher)
 * — thin/doorway territory. The per-word signal below carries the page instead.
 *
 * Run standalone (source conditions resolve workspace packages to TS source):
 *   npx tsx --conditions=source scripts/build-word-pages.ts
 *
 * Writes into ./dist (must exist — run after `vite build`):
 *   dist/word/<word>/index.html   one landing page per word
 *   dist/words/index.html         browsable A–Z hub
 *   dist/rhymes/**                the rhyme pages, via ./build-rhyme-pages
 *   dist/sitemap*.xml             the word and index sitemaps, via ./sitemaps
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SITE } from '../src/routes';

import { writeRhymePages } from './build-rhyme-pages';
import {
  capitalize,
  cleanIpaSymbol,
  DESCRIPTION_LIMIT,
  escapeHtml,
  fitText,
  groupByLetter,
  linkList,
  renderIndexPage,
  renderPage,
  TITLE_LIMIT,
  type TranslateSync,
  tryBox,
  wordIpa,
  writePage,
} from './page-parts';
import {
  buildStrictRhymeMap,
  countSyllables,
  isVowel,
  rimeStartIndex,
  rhymePageFor,
  rhymesFor,
  selectRhymePages,
  type RhymeDeps,
} from './rhymes';
import { writeSitemaps } from './sitemaps';

export interface WordSound {
  ingglish: string;
  ipa: string;
  /** ARPAbet vowels carry a stress digit; everything else is a consonant. */
  vowel: boolean;
}

export interface WordData {
  word: string;
  ingglish: string;
  ipa: string;
  /** Guide pronunciation with the stressed syllable capitalized, e.g. "KER-nal". */
  guide: string;
  sounds: WordSound[];
  syllables: number;
  /** 0-based position in the frequency-ordered word list. */
  frequencyRank: number;
  /** How many words have a page — the denominator the rank is quoted against. */
  corpusSize: number;
  /** Uses per million words in SUBTLEX, or null when the word has no count. */
  perMillion: number | null;
  /** 0-based syllable carrying primary stress; -1 when nothing is stressed. */
  stressIndex: number;
  /** IPA of the rime — the stressed vowel to the end, i.e. what the word rhymes on. */
  rime: string;
  /** Aligned English → Ingglish letter groups. */
  spelling: SpellingPair[];
}

/** Dependencies injected so the pure builders can be unit-tested. */
export interface WordDeps {
  translateSync: TranslateSync;
  lookupPronunciation: (word: string) => string[] | null | undefined;
  arpabetPhonemeToIngglish: (phoneme: string) => string;
  arpabetPhonemeToIPA: (phoneme: string) => string;
  getWordFrequency: (word: string) => number | undefined;
  getCorpusTotal: () => number;
  /** Whole-sequence conversion — applies r-coloring and schwa context. */
  arpabetToIngglish: (phonemes: string[]) => string;
  /** Letter-group → phoneme trace from the NRL rules, or null if it throws. */
  traceSpelling: (word: string) => G2PTrace | null;
}

export interface G2PTrace {
  phonemes: string[];
  steps: { letters: string; phonemes: string[] }[];
}

/** One column of the letter-by-letter table: an English letter group and its Ingglish spelling. */
export interface SpellingPair {
  from: string;
  to: string;
}

/** True if the word is a plain lowercase alphabetic token safe for a clean URL. */
export function isPageableWord(word: string): boolean {
  return /^[a-z]{2,}$/.test(word);
}

/**
 * Picks the top `limit` pageable words by frequency (highest first).
 * `entries` is a list of {word, count}; ties keep input order.
 */
export function pickTopWords(entries: { word: string; count: number }[], limit: number): string[] {
  const seen = new Set<string>();
  const pageable: { word: string; count: number }[] = [];
  for (const { word, count } of entries) {
    const lower = word.toLowerCase();
    if (!isPageableWord(lower) || seen.has(lower)) {
      continue;
    }
    seen.add(lower);
    pageable.push({ word: lower, count });
  }
  pageable.sort((a, b) => b.count - a.count);
  return pageable.slice(0, limit).map((e) => e.word);
}

/** 0-based syllable index carrying primary stress, or -1 when nothing is stressed. */
export function primaryStressIndex(phonemes: string[]): number {
  let syllable = 0;
  for (const p of phonemes) {
    if (!isVowel(p)) {
      continue;
    }
    if (p.endsWith('1')) {
      return syllable;
    }
    syllable++;
  }
  return -1;
}

/**
 * Splits two spellings into aligned columns around their longest common
 * subsequence: runs that match become one column each, runs that differ pair up
 * as one column. Purely a comparison of the two strings — it makes no claim
 * about which letter makes which sound. Used when the letter-to-sound trace
 * can't be trusted for this word.
 */
export function lcsSegments(a: string, b: string): SpellingPair[] {
  const n = a.length;
  const m = b.length;
  // table[i][j] = length of the LCS of a.slice(i) and b.slice(j)
  const table: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i]![j] =
        a[i] === b[j] ? table[i + 1]![j + 1]! + 1 : Math.max(table[i + 1]![j]!, table[i]![j + 1]!);
    }
  }
  const pairs: SpellingPair[] = [];
  let i = 0;
  let j = 0;
  let same = '';
  let fromRun = '';
  let toRun = '';
  const flushDiff = (): void => {
    if (fromRun || toRun) {
      pairs.push({ from: fromRun, to: toRun });
      fromRun = '';
      toRun = '';
    }
  };
  const flushSame = (): void => {
    if (same) {
      pairs.push({ from: same, to: same });
      same = '';
    }
  };
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      flushDiff();
      same += a[i];
      i++;
      j++;
    } else if (j >= m || (i < n && table[i + 1]![j]! >= table[i]![j + 1]!)) {
      flushSame();
      fromRun += a[i];
      i++;
    } else {
      flushSame();
      toRun += b[j];
      j++;
    }
  }
  flushSame();
  flushDiff();
  return absorbOneSidedRuns(pairs);
}

/**
 * A run present on only one side ("" → "h") reads as a hole in the table, so it
 * borrows the last letter of the matching run before it: "lu/lu" + "/h" becomes
 * "l/l" + "u/uh". Only applies to the string-comparison path — on the trace
 * path an empty Ingglish cell is real information (the letters are silent).
 */
function absorbOneSidedRuns(pairs: SpellingPair[]): SpellingPair[] {
  const out: SpellingPair[] = [];
  for (const { from, to } of pairs) {
    const prev = out.at(-1);
    if (from && to) {
      out.push({ from, to });
    } else if (prev && prev.from === prev.to && prev.from.length > 1) {
      const borrowed = prev.from.slice(-1);
      prev.from = prev.from.slice(0, -1);
      prev.to = prev.to.slice(0, -1);
      out.push({ from: borrowed + from, to: borrowed + to });
    } else {
      out.push({ from, to });
    }
  }
  return out;
}

/**
 * Turns a letter-to-sound trace into aligned columns, spelling each letter
 * group with the word's *dictionary* phonemes rather than the trace's own — the
 * trace is only trusted for where the group boundaries fall, so the columns
 * always concatenate to the same Ingglish spelling the translator produces.
 *
 * A group only closes once its spelling is a prefix of the finished word, which
 * is how r-colored vowels stay in one column: "AA" alone spells "o", so
 * "aardvark" holds it open until the R arrives and the pair spells "ar".
 */
export function traceSegments(
  steps: G2PTrace['steps'],
  phonemes: string[],
  ingglish: string,
  arpabetToIngglish: (p: string[]) => string
): SpellingPair[] {
  const pairs: SpellingPair[] = [];
  let done = 0;
  let spelled = '';
  let letters = '';
  let pending = 0;
  for (const step of steps) {
    letters += step.letters;
    pending += step.phonemes.length;
    const next = arpabetToIngglish(phonemes.slice(0, done + pending));
    if (!next.startsWith(spelled) || !ingglish.startsWith(next)) {
      continue; // context spans the boundary — keep accumulating
    }
    pairs.push({ from: letters.toLowerCase(), to: next.slice(spelled.length) });
    done += pending;
    spelled = next;
    letters = '';
    pending = 0;
  }
  if (letters) {
    pairs.push({ from: letters.toLowerCase(), to: '' });
  }
  return pairs;
}

/** Stress-stripped phoneme sequences match (the trace got this word right). */
function traceAgrees(trace: G2PTrace | null, phonemes: string[]): trace is G2PTrace {
  return trace !== null && phonemeKey(trace.phonemes) === phonemeKey(phonemes);
}

/**
 * Aligned English-letters → Ingglish-letters columns for one word, from the
 * letter-to-sound trace when it reproduces the dictionary pronunciation and the
 * columns rebuild the real spelling, otherwise from a plain string comparison.
 */
export function alignSpelling(
  word: string,
  ingglish: string,
  phonemes: string[],
  deps: WordDeps
): SpellingPair[] {
  const trace = deps.traceSpelling(word);
  if (traceAgrees(trace, phonemes)) {
    const pairs = traceSegments(trace.steps, phonemes, ingglish, deps.arpabetToIngglish);
    if (
      pairs.map((p) => p.from).join('') === word &&
      pairs.map((p) => p.to).join('') === ingglish
    ) {
      return pairs;
    }
  }
  return lcsSegments(word, ingglish);
}

/**
 * Commonness band for a SUBTLEX rate in uses per million words. The cuts are
 * order-of-magnitude steps, not fitted: ~1000/M is the closed class ("the",
 * "and"), ~1/M is roughly the edge of everyday vocabulary.
 */
export function frequencyBand(perMillion: number | null): string {
  if (perMillion === null) {
    return 'not in the frequency corpus';
  }
  if (perMillion >= 1000) {
    return 'one of the most common words in English';
  }
  if (perMillion >= 100) {
    return 'very common';
  }
  if (perMillion >= 10) {
    return 'common';
  }
  if (perMillion >= 1) {
    return 'fairly common';
  }
  if (perMillion >= 0.1) {
    return 'uncommon';
  }
  return 'rare';
}

/**
 * The <title>. Aimed at the pronunciation/IPA/rhyme tail rather than the
 * "how do you spell X" head: Google answers spelling in its own dictionary card
 * above every organic result, so those impressions convert ~15× worse than the
 * intents it has no widget for. Nothing here may promise audio — the page has a
 * speechSynthesis button, not a recording.
 */
export function wordTitle(data: WordData, rhymes: string[] = []): string {
  const word = capitalize(data.word);
  const lead = `How to pronounce ${word}: ${data.guide}`;
  return fitText(
    [
      ...(rhymes.length > 0 ? [`${lead} — IPA & rhymes`] : []),
      `${lead} — IPA`,
      lead,
      `${word}: ${data.guide}`,
      `How to pronounce ${word}`,
      word,
    ],
    TITLE_LIMIT
  );
}

/**
 * The meta description. Answers the pronunciation and stops: the spelling stays
 * behind the click, and the closing clause names what only this page has —
 * the letter-to-sound columns, the rhymes, the homophones.
 */
export function wordDescription(
  data: WordData,
  rhymes: string[] = [],
  homophones: string[] = []
): string {
  const word = capitalize(data.word);
  const syllables = `${data.syllables} ${data.syllables === 1 ? 'syllable' : 'syllables'}`;
  const base = fitText(
    [
      `${word} is pronounced ${data.guide} (IPA /${data.ipa}/) — ${syllables}.`,
      `${word} is pronounced ${data.guide} — ${syllables}.`,
      `${word} is pronounced ${data.guide}.`,
    ],
    DESCRIPTION_LIMIT
  );
  const letters = ' See which letters make which sound';
  const tails = [
    ...(rhymes.length > 0 && homophones.length > 0
      ? [`${letters}, plus rhymes and homophones.`]
      : []),
    ...(rhymes.length > 0 ? [`${letters}, plus words that rhyme with it.`] : []),
    ...(homophones.length > 0 ? [`${letters}, plus words that sound the same.`] : []),
    `${letters}.`,
    '',
  ];
  return fitText(
    tails.map((t) => base + t),
    DESCRIPTION_LIMIT
  );
}

const ORDINALS = ['', '1st', '2nd', '3rd'];

/** "1st", "2nd", "3rd", "4th"… for small counts (syllable positions). */
export function ordinal(n: number): string {
  return ORDINALS[n] ?? `${n}th`;
}

/** Renders a rate in uses per million at a readable precision for its size. */
export function formatRate(perMillion: number): string {
  if (perMillion >= 100) {
    return Math.round(perMillion).toLocaleString('en-US');
  }
  return perMillion >= 1 ? perMillion.toFixed(1) : perMillion.toFixed(2);
}

/** Builds the display data for one word, or null if it has no usable pronunciation. */
export function buildWordData(
  word: string,
  rank: number,
  deps: WordDeps,
  corpusSize = 0
): WordData | null {
  const phonemes = deps.lookupPronunciation(word);
  if (!phonemes || phonemes.length === 0) {
    return null;
  }
  const ingglish = deps.translateSync(word);
  const ipa = wordIpa(word, deps.translateSync);
  const guide = deps.translateSync(word, { format: 'pronunciation' });
  const sounds = phonemes.map((p) => ({
    ingglish: deps.arpabetPhonemeToIngglish(p),
    ipa: cleanIpaSymbol(deps.arpabetPhonemeToIPA(p)),
    vowel: isVowel(p),
  }));
  const rimeStart = rimeStartIndex(phonemes);
  const count = deps.getWordFrequency(word);
  const total = deps.getCorpusTotal();
  return {
    word,
    ingglish,
    ipa,
    guide,
    sounds,
    syllables: countSyllables(phonemes),
    frequencyRank: rank,
    corpusSize,
    perMillion: count === undefined || total === 0 ? null : (count / total) * 1_000_000,
    stressIndex: primaryStressIndex(phonemes),
    rime:
      rimeStart === null
        ? ''
        : sounds
            .slice(rimeStart)
            .map((s) => s.ipa)
            .join(''),
    spelling: alignSpelling(word, ingglish, phonemes, deps),
  };
}

/** Full stress-stripped phoneme key (matches the reverse dictionary's keys). */
export function phonemeKey(phonemes: string[]): string {
  return phonemes.map((p) => p.replace(/[0-2]$/, '')).join(' ');
}

/**
 * From reverse-dictionary candidates for a word's phoneme key, keeps the ones
 * that have their own page (are in `wordSet`) and aren't the word itself.
 */
export function pickHomophones(
  word: string,
  candidates: string[] | undefined,
  wordSet: Set<string>,
  limit: number
): string[] {
  if (!candidates) {
    return [];
  }
  return candidates.filter((w) => w !== word && wordSet.has(w)).slice(0, limit);
}

/**
 * Renders one word's static landing page. `rhymes` and `homophones` are other
 * pageable words (with their own pages) that rhyme with / sound identical to
 * it. `rhymePage` is the rhyme page to send the reader on to (see rhymePageFor)
 * and how many rhymes it lists.
 */
export function renderWordPage(
  data: WordData,
  rhymes: string[],
  homophones: string[] = [],
  rhymePage?: { word: string; total: number }
): string {
  const { word, ingglish, ipa, guide } = data;
  const title = wordTitle(data, rhymes);
  const desc = wordDescription(data, rhymes, homophones);
  const syllableWord = data.syllables === 1 ? 'syllable' : 'syllables';
  const letterWord = word.length === 1 ? 'letter' : 'letters';
  const spelledOut = [...word].join('-').toUpperCase();
  const path = `/word/${word}/`;

  const spellingCells = data.sounds
    .map((s) => `<td class="snd">${escapeHtml(s.ingglish)}</td>`)
    .join('');
  const ipaCells = data.sounds.map((s) => `<td>/${escapeHtml(s.ipa)}/</td>`).join('');

  // Letter-by-letter table: which English letter group becomes which Ingglish
  // spelling. Different for nearly every word, and it is the site's argument in
  // one glance. An empty Ingglish cell means the letters make no sound.
  const engCells = data.spelling
    .map((p) => `<td class="eng">${p.from ? escapeHtml(p.from) : '—'}</td>`)
    .join('');
  const ingCells = data.spelling
    .map((p) => `<td class="snd">${p.to ? escapeHtml(p.to) : '—'}</td>`)
    .join('');

  const vowels = data.sounds.filter((s) => s.vowel);
  const consonants = data.sounds.filter((s) => !s.vowel);
  // "2 vowels /ɑ/, /i/" — the count and the symbols, no sentence around them.
  const soundGroup = (list: WordSound[], kind: string): string =>
    `${list.length} ${kind}${list.length === 1 ? '' : 's'} ` +
    list.map((s) => `<span>/${escapeHtml(s.ipa)}/</span>`).join(', ');
  const syllableParts = guide.split('-');
  const stressFact =
    data.stressIndex >= 0 && data.syllables > 1
      ? `, stress on the ${ordinal(data.stressIndex + 1)}`
      : '';
  // The stressed vowel to the end: exactly what the rhyme list is grouped on,
  // so the heading and this row describe the linked words and nothing more.
  const rime = data.rime;
  const rate =
    data.perMillion === null
      ? frequencyBand(null)
      : `${frequencyBand(data.perMillion)}: ${formatRate(data.perMillion)} uses per million words ` +
        `of film and TV subtitles (SUBTLEX)` +
        (data.corpusSize > 0
          ? `, ranking #${(data.frequencyRank + 1).toLocaleString('en-US')} of the ${data.corpusSize.toLocaleString('en-US')} words on this site`
          : '');

  const facts = [
    [
      'Sounds',
      `${data.sounds.length} ${data.sounds.length === 1 ? 'sound' : 'sounds'} from ${word.length} ${letterWord}: ` +
        `${soundGroup(vowels, 'vowel')} and ${soundGroup(consonants, 'consonant')}`,
    ],
    ['Syllables', `${data.syllables} — ${escapeHtml(syllableParts.join(' · '))}${stressFact}`],
    ['Frequency', escapeHtml(rate)],
    ['Rhyme ending', `/${escapeHtml(rime)}/`],
  ];
  const factsHtml = facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');

  const homophoneBlock = homophones.length
    ? `<h2>Words that sound like “${escapeHtml(word)}” (homophones)</h2><p class="rhymes">${linkList('word', homophones)}</p>`
    : '';
  const moreRhymes = rhymePage
    ? `<p><a href="/rhymes/${rhymePage.word}/">See all ${rhymePage.total} words that rhyme with ` +
      `“${escapeHtml(rhymePage.word)}” →</a></p>`
    : '';
  const rhymeBlock = rhymes.length
    ? `<h2>Words that rhyme with “${escapeHtml(word)}” (/${escapeHtml(rime)}/)</h2>` +
      `<p class="rhymes">${linkList('word', rhymes)}</p>${moreRhymes}`
    : '';

  // FAQ — one short answer each, no restating. "X spelling" / "how do you spell
  // X" is the larger of the two query clusters these pages rank for, so it
  // leads. The FAQPage markup earns no rich result at this site's authority
  // level; it is here as plain on-page structure, not as a SERP feature bet.
  const faq: { q: string; a: string }[] = [
    {
      q: `How do you spell “${word}”?`,
      a: `${spelledOut} in English; “${ingglish}” in Ingglish.`,
    },
    {
      q: `How do you pronounce “${word}”?`,
      a: `${guide} — IPA /${ipa}/, ${data.syllables} ${syllableWord}${stressFact}.`,
    },
    // "IPA for X" is its own query cluster and converts far better than the
    // spelling one, because Google's dictionary card answers spelling and
    // nothing on the SERP answers this.
    {
      q: `What is the IPA for “${word}”?`,
      a: `/${ipa}/ — ${data.syllables} ${syllableWord}${stressFact}.`,
    },
  ];
  if (homophones.length) {
    faq.push({
      q: `What words sound like “${word}”?`,
      a: `${homophones.map((h) => `“${h}”`).join(', ')} — same sounds, different spelling.`,
    });
  }
  const faqHtml = faq.map((f) => `<h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`).join('\n');

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'DefinedTerm',
      name: word,
      description: desc,
      url: SITE + path,
      inDefinedTermSet: `${SITE}/`,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    },
  ];

  const main = `<div class="hero">
<h1>${escapeHtml(word)}</h1>
<div class="guide">${escapeHtml(guide)}</div>
<div><span class="ing">${escapeHtml(ingglish)}</span> <span class="ipa">in Ingglish</span></div>
<div class="ipa">IPA /${escapeHtml(ipa)}/ · ${data.syllables} ${syllableWord}</div>
<button class="hear" type="button" data-say="${escapeHtml(word)}">🔊 Hear it</button>
</div>

<h2>How “${escapeHtml(word)}” is spelled in Ingglish</h2>
<div class="tablewrap">
<table>
<caption class="sr-only">Each letter group of “${escapeHtml(word)}” and how Ingglish spells it
(an em dash means those letters make no sound)</caption>
<tbody>
<tr><th scope="row" style="text-align:left;color:#666">English</th>${engCells}</tr>
<tr><th scope="row" style="text-align:left;color:#666">Ingglish</th>${ingCells}</tr>
</tbody>
</table>
</div>

${tryBox(word)}

<h2>“${escapeHtml(word)}” sound by sound</h2>
<div class="tablewrap">
<table>
<caption class="sr-only">Sound-by-sound breakdown of “${escapeHtml(word)}”</caption>
<tbody>
<tr><th scope="row" style="text-align:left;color:#666">Ingglish</th>${spellingCells}</tr>
<tr><th scope="row" style="text-align:left;color:#666">IPA</th>${ipaCells}</tr>
</tbody>
</table>
</div>

<dl class="facts">${factsHtml}</dl>

${homophoneBlock}

${rhymeBlock}

<section class="faq">
<h2>“${escapeHtml(word)}” — questions &amp; answers</h2>
${faqHtml}
</section>

<p>
<a class="cta" href="/words/">Browse all words</a>
</p>`;
  return renderPage({
    title,
    description: desc,
    path,
    ogTitle: `${word} → ${ingglish} — phonetic spelling`,
    jsonLd,
    main,
  });
}

/**
 * Renders the top-level /words hub: an A–Z nav to the per-letter pages plus a
 * "most common" shortcut list, so every word page is reachable within two link
 * hops of the homepage (footer → /words → /words/<letter> → word).
 */
export function renderWordsHub(letters: string[], topWords: string[]): string {
  const letterNav = letters.map((l) => `<a href="/words/${l}/">${l.toUpperCase()}</a>`).join('');
  const main = `<div class="hero"><h1>Word pronunciations</h1>
<div class="ipa">Phonetic spelling &amp; IPA for common English words</div></div>
<h2>Browse A–Z</h2><p class="rhymes">${letterNav}</p>
<h2>Most common words</h2><p class="rhymes">${linkList('word', topWords)}</p>
<h2>Rhymes</h2><p><a href="/rhymes/">Browse rhyming words by sound →</a></p>`;
  return renderIndexPage({
    title: 'Word pronunciations A–Z — phonetic spelling & IPA | Ingglish',
    description:
      'Browse phonetic spellings and IPA pronunciations for common English words. See how each word looks when every spelling always makes the same sound.',
    path: '/words/',
    main,
  });
}

/** Renders one letter's index page listing every word page starting with it. */
export function renderLetterPage(letter: string, words: string[]): string {
  const upper = letter.toUpperCase();
  const main = `<div class="hero"><h1>Words starting with ${upper}</h1>
<div class="ipa">Phonetic spelling &amp; IPA · ${words.length} words</div></div>
<p><a href="/words/">← All letters</a></p>
<p class="rhymes">${linkList('word', words)}</p>`;
  return renderIndexPage({
    title: `Words starting with ${upper} — phonetic spelling & IPA | Ingglish`,
    description: `Phonetic spellings and IPA pronunciations for English words starting with ${upper}.`,
    path: `/words/${letter}/`,
    main,
  });
}

/** How many rhyme links to show per page. */
const RHYMES_PER_PAGE = 10;
/** How many homophone links to show per page. */
const HOMOPHONES_PER_PAGE = 8;
/** How many "most common" words to feature on the top-level /words hub. */
const HUB_TOP_WORDS = 300;

/* v8 ignore start -- filesystem orchestration; the pure builders above are unit-tested */
async function main(): Promise<void> {
  // Default 50k caps naturally at the ~49k pageable words that have SUBTLEX
  // frequency data. Frequency ranks the pages but no longer gates them out:
  // the highest-intent "how do you pronounce X" words (quinoa, gnocchi,
  // epitome, worcestershire) are rare in corpora yet heavily searched.
  const limit = Number(process.env.WORD_PAGE_LIMIT ?? '50000');
  const distDir = join(import.meta.dirname, '..', 'dist');
  if (!existsSync(distDir)) {
    throw new Error(`dist/ not found at ${distDir} — run "vite build" first`);
  }

  const ingglish = await import('ingglish');
  const dict = await import('@ingglish/dictionary');
  const phonemes = await import('@ingglish/phonemes');
  const ipa = await import('@ingglish/ipa');
  const g2p = await import('@ingglish/g2p');

  await ingglish.translate('warmup'); // registers + loads the English dictionary
  await Promise.all([dict.loadDictionary(), dict.loadFrequencies(), dict.loadReverseDictionary()]);

  const deps: WordDeps = {
    translateSync: ingglish.translateSync,
    lookupPronunciation: dict.lookupPronunciation,
    arpabetPhonemeToIngglish: phonemes.arpabetPhonemeToIngglish,
    arpabetPhonemeToIPA: ipa.arpabetPhonemeToIPA,
    arpabetToIngglish: phonemes.arpabetToIngglish,
    getWordFrequency: dict.getWordFrequency,
    getCorpusTotal: dict.getCorpusTotal,
    // The NRL rules are a best-effort letter-to-sound guess; buildWordData only
    // uses the trace when it reproduces the dictionary pronunciation exactly.
    traceSpelling: (word) => {
      try {
        return g2p.wordToArpabetTraced(word);
      } catch {
        return null;
      }
    },
  };

  // Build the frequency list from the dictionary's own words + frequency API,
  // so only words we can both pronounce and rank get a page.
  const entries: { word: string; count: number }[] = [];
  for (const word of Object.keys(dict.getDictionary())) {
    const count = dict.getWordFrequency(word);
    if (count !== undefined && count > 0) {
      entries.push({ word, count });
    }
  }

  const words = pickTopWords(entries, limit).filter((w) => deps.lookupPronunciation(w));
  const wordSet = new Set(words);
  const rankMap = new Map(words.map((w, i) => [w, i]));
  const rhymeDeps: RhymeDeps = {
    lookupPronunciation: deps.lookupPronunciation,
    rankOf: (w) => rankMap.get(w) ?? Number.POSITIVE_INFINITY,
  };
  const rhymeMap = buildStrictRhymeMap(words, deps.lookupPronunciation);
  const rhymePages = new Set(selectRhymePages(words, rhymeMap, rhymeDeps.rankOf));

  let written = 0;
  for (const [rank, word] of words.entries()) {
    const data = buildWordData(word, rank, deps, words.length);
    if (!data) {
      continue;
    }
    const ph = deps.lookupPronunciation(word)!;
    const rhymes = rhymesFor(word, rhymeMap, rhymeDeps);
    const homophones = pickHomophones(
      word,
      dict.lookupPhonemeKey(phonemeKey(ph)),
      wordSet,
      HOMOPHONES_PER_PAGE
    );
    const rhymePage = rhymePageFor(word, rhymeMap, rhymePages, rhymeDeps);
    writePage(
      distDir,
      `word/${word}`,
      renderWordPage(
        data,
        rhymes.slice(0, RHYMES_PER_PAGE),
        homophones,
        // Every page of a group lists all of the group but its own headword.
        rhymePage === undefined ? undefined : { word: rhymePage, total: rhymes.length }
      )
    );
    written++;
  }

  // A–Z hub + one index page per letter, so every word page is reachable by
  // link-following (homepage footer → /words → /words/<letter> → word).
  const byLetter = groupByLetter(words);
  const letters = [...byLetter.keys()].sort();
  writePage(distDir, 'words', renderWordsHub(letters, words.slice(0, HUB_TOP_WORDS)));
  for (const letter of letters) {
    writePage(distDir, `words/${letter}`, renderLetterPage(letter, byLetter.get(letter)!));
  }

  const rhymeWords = [...rhymePages];
  const rhymeLetters = writeRhymePages(distDir, rhymeWords, rhymeMap, {
    ...rhymeDeps,
    translateSync: ingglish.translateSync,
    arpabetPhonemeToIPA: ipa.arpabetPhonemeToIPA,
    arpabetToIngglish: phonemes.arpabetToIngglish,
  });

  const wordSitemapCount = writeSitemaps(distDir, words, letters, rhymeWords, rhymeLetters);

  console.log(
    `Word pages: wrote ${written} pages + ${letters.length} letter pages + ` +
      `${rhymeWords.length} rhyme pages + ${wordSitemapCount} word sitemaps (limit ${limit})`
  );
}

// Exact entry-point match (not `includes`) so importing this module from the
// test file (build-word-pages.test.ts) never triggers generation.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e: unknown) => {
    console.error(e);
    process.exit(1);
  });
}
/* v8 ignore stop */
