/**
 * Writes the corrected copy of cmudict published at
 * https://github.com/ptarjan/cmudict-corrected.
 *
 *   npx tsx --conditions=source packages/dictionary/scripts/export-cmudict.ts <checkout of that repo>
 *
 * Downloads upstream, applies the corrections that hold for any user of the
 * dictionary, and writes every published file. Commit and push the result there.
 *
 * The corrections are the ones Ingglish uses (normalize-pronunciations.ts and
 * custom-words.ts). What only serves Ingglish's spelling is left out: word-initial
 * ER0 as schwa + R, un-/up- as STRUT, IY0 in re- as IH0, and {@link INGGLISH_ONLY}.
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { fileURLToPath } from 'url';
import wordFrequencies from 'subtlex-word-frequencies';
import { getCustomPronunciation } from '../src/custom-words';
import { HETERONYMS } from '../src/heteronyms';
import {
  normalizeEnding,
  normalizeInitialO,
  normalizeLotThought,
  normalizeRePrefix,
  normalizeVelarNasals,
  normalizeWeekday,
} from './normalize-pronunciations';

const UPSTREAM = 'cmusphinx/cmudict';
/** Upstream files published unchanged. */
const COPIED_FILES = ['LICENSE', 'cmudict.phones', 'cmudict.symbols', 'cmudict.vp'];

/** custom-words.ts entries that are Ingglish's choice, not a better pronunciation. */
const INGGLISH_ONLY = new Set([
  // Homographs: CMU lists both readings, and Ingglish has to pick one.
  ...HETERONYMS.keys(),
  ...['bass', 'buffet', 'celtic', 'conflicts', 'records', 'subject', 'tears'],
  // One weak vowel for another, only to steady the spelling.
  ...['dedicate', 'dedicated', 'dedication', 'rededicate', 'rededication'],
  // Doubled consonants, a lost /t/ and stress marks that only matter in spelling.
  ...['github', 'potshots', 'roommate', 'roommates', 'unknowns'],
  // Readings of an abbreviation.
  ...["this'", 'vs'],
]);

/** Words a rule would make worse, left as upstream has them. */
const KEEP_UPSTREAM = new Set([
  // Their stems have LOT: "jog", "clog".
  ...['clogging', 'jogging'],
  // "o" and "aw" that are neither LOT nor THOUGHT.
  ...['gawain', 'om', 'ot'],
  // /n/ before a velar, at a boundary the spelling hides.
  ...['avant-garde', 'grandkid', 'grandkids', 'kebab-n-kurry'],
  ...['nomenclature', 'vancouver', "vancouver's"],
  // Only in "hors d'oeuvre", where it has no main stress.
  'hors',
  // Unstressed "e" that is schwa in every dictionary.
  ...['hundred', 'renault', 'rene', 'renee'],
]);

interface Entry {
  /** "word" or "word(2)", as upstream writes it. */
  head: string;
  word: string;
  phonemes: string[];
  /** Trailing " # ..." annotation, if any. */
  comment: string;
}

/** What a correction is about; the names used in changes.tsv. */
const REASONS = [
  'weekday',
  'n before k or g',
  'weak ending',
  'cot or caught',
  're- prefix',
  'single word',
] as const;
type Reason = (typeof REASONS)[number];

interface Change {
  head: string;
  before: string;
  after: string;
  /** Every correction the word got, in order. */
  reasons: readonly Reason[];
}

export function parseEntries(text: string): Entry[] {
  return text
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => {
      const hash = line.indexOf(' #');
      const [head, ...phonemes] = (hash === -1 ? line : line.slice(0, hash)).split(' ');
      return {
        comment: hash === -1 ? '' : line.slice(hash),
        head: head!,
        phonemes,
        word: head!.replace(/\(\d+\)$/, ''),
      };
    });
}

/**
 * Spelling says little about how names are pronounced, so the rules that read
 * it apply to words in general use. Possessives and hyphenated words count as
 * the word they end in.
 */
function isInUse(word: string, vocabulary: ReadonlySet<string>): boolean {
  return vocabulary.has(word.split('-').at(-1)!.replace(/'s?$/, ''));
}

/** Endings short enough that names end in them by accident ("ahmed", "lumet"). */
const SHORT_ENDING = /(?:ed|et|it|ge|ice)$/;

const VELAR_PREFIX = /^(?:dis|re|un|self-)?(?:in|en|un|con|non|van)(?=-?[cgkq])/;

/**
 * Whether an N meets a K or G across a prefix or compound ("include",
 * "pancake"). Dictionaries keep /n/ there; inside a word it is always /ŋ/.
 */
function hasVelarBoundary(word: string, vocabulary: ReadonlySet<string>): boolean {
  if (VELAR_PREFIX.test(word)) {
    return true;
  }
  for (const { index } of word.matchAll(/ne?(?=-?[cgkq])/g)) {
    const end = /^ne?/.exec(word.slice(index))![0].length + index;
    const right = word.slice(end).replace(/^-/, '').replace(/'s?$/, '');
    if (vocabulary.has(right) && right.length > 2) {
      return true;
    }
  }
  return false;
}

const withoutStress = (phonemes: readonly string[]): string =>
  phonemes.join(' ').replaceAll(/\d/g, '');

/** `phonemes` with upstream's own stress marks, when it lists that pronunciation. */
function asListed(phonemes: string[], variants: readonly string[][]): string[] {
  const exact = variants.find((p) => p.join(' ') === phonemes.join(' '));
  return exact ?? variants.find((p) => withoutStress(p) === withoutStress(phonemes)) ?? phonemes;
}

type Rule = [Reason, (phonemes: string[], index: number) => string[]];

/** The rules for one word, in order. Each sees what the one before it left. */
function rulesFor(
  word: string,
  variants: readonly string[][],
  vocabulary: ReadonlySet<string>
): Rule[] {
  const inUse = isInUse(word, vocabulary);
  const rules: Rule[] = [
    ['weekday', (p, i) => (i === 0 ? asListed(normalizeWeekday(word, p), variants) : p)],
  ];
  if (!hasVelarBoundary(word, vocabulary)) {
    rules.push(['n before k or g', normalizeVelarNasals]);
  }
  if (inUse || !SHORT_ENDING.test(word)) {
    rules.push(['weak ending', (p) => normalizeEnding(word, p)]);
  }
  if (inUse) {
    rules.push(
      [
        'cot or caught',
        // An alternate is there to record another accent, so only the first changes.
        (p, i) => (i === 0 ? normalizeInitialO(word, normalizeLotThought(word, p, variants)) : p),
      ],
      ['re- prefix', (p) => (p[1] === 'AH0' ? normalizeRePrefix(word, p) : p)]
    );
  }
  return rules;
}

/**
 * Puts `corrected` at `index`. If the word already lists it, nothing is lost or
 * doubled: the first pronunciation changes places with it, an alternate stays.
 * Returns whether the list changed.
 */
function place(list: string[][], index: number, corrected: string[]): boolean {
  const key = corrected.join(' ');
  const listed = list.findIndex((p) => p.join(' ') === key);
  if (listed === -1) {
    list[index] = corrected;
    return true;
  }
  if (index !== 0 || listed === 0) {
    return false;
  }
  [list[0], list[listed]] = [list[listed]!, list[0]!];
  return true;
}

/** A word's pronunciations, corrected: as many as before, and what was corrected. */
function correctWord(
  word: string,
  upstream: readonly string[][],
  vocabulary: ReadonlySet<string>
): { list: string[][]; reasons: Reason[] } {
  const list = [...upstream];
  const reasons = new Set<Reason>();
  if (KEEP_UPSTREAM.has(word)) {
    return { list, reasons: [] };
  }
  for (const [reason, rule] of rulesFor(word, list, vocabulary)) {
    for (let i = 0; i < list.length; i++) {
      if (place(list, i, rule(list[i]!, i))) {
        reasons.add(reason);
      }
    }
  }
  const custom = INGGLISH_ONLY.has(word) ? undefined : getCustomPronunciation(word);
  if (custom !== undefined && place(list, 0, asListed(custom, list))) {
    reasons.add('single word');
  }
  return { list, reasons: [...reasons] };
}

export function correctDictionary(
  text: string,
  vocabulary: ReadonlySet<string>
): { changes: Change[]; text: string } {
  const byWord = new Map<string, Entry[]>();
  const entries = parseEntries(text);
  for (const entry of entries) {
    byWord.set(entry.word, [...(byWord.get(entry.word) ?? []), entry]);
  }
  const changes: Change[] = [];
  for (const [word, group] of byWord) {
    const { list, reasons } = correctWord(
      word,
      group.map((e) => e.phonemes),
      vocabulary
    );
    for (const [i, entry] of group.entries()) {
      const before = entry.phonemes.join(' ');
      const after = list[i]!.join(' ');
      if (before !== after) {
        changes.push({ after, before, head: entry.head, reasons });
        entry.phonemes = list[i]!;
      }
    }
  }
  const lines = entries.map((e) => `${e.head} ${e.phonemes.join(' ')}${e.comment}\n`);
  return { changes, text: lines.join('') };
}

async function download(url: string, accept = '*/*'): Promise<string> {
  const response = await fetch(url, { headers: { accept, 'user-agent': 'cmudict-corrected' } });
  if (!response.ok) {
    throw new Error(`${url}: ${response.status}`);
  }
  return response.text();
}

async function main(outDir: string): Promise<void> {
  const commit = await download(
    `https://api.github.com/repos/${UPSTREAM}/commits/master`,
    'application/vnd.github.sha'
  );
  const fetchFile = (name: string): Promise<string> =>
    download(`https://raw.githubusercontent.com/${UPSTREAM}/${commit}/${name}`);
  const write = (name: string, content: string): Promise<void> =>
    fs.writeFile(path.join(outDir, name), content);

  const vocabulary = new Set(wordFrequencies.map(({ word }) => word.toLowerCase()));
  const upstream = await fetchFile('cmudict.dict');
  const { changes, text } = correctDictionary(upstream, vocabulary);
  await write('cmudict.dict', text);
  await write(
    'changes.tsv',
    ['entry\tupstream\tcorrected\treason']
      .concat(changes.map((c) => [c.head, c.before, c.after, c.reasons.join(', ')].join('\t')))
      .join('\n')
      .concat('\n')
  );
  for (const name of COPIED_FILES) {
    await write(name, await fetchFile(name));
  }

  const count = (n: number): string => n.toLocaleString('en-US');
  const reasonsByWord = new Map(
    changes.map((c) => [c.head.replace(/\(\d+\)$/, ''), c.reasons] as const)
  );
  const template = new URL('export-cmudict-readme.md', import.meta.url);
  let readme = (await fs.readFile(template, 'utf8'))
    .replaceAll('{{commit}}', commit)
    .replaceAll('{{entries}}', count(parseEntries(upstream).length))
    .replaceAll('{{changedEntries}}', count(changes.length))
    .replaceAll('{{changedWords}}', count(reasonsByWord.size));
  for (const reason of REASONS) {
    const words = [...reasonsByWord.values()].filter((r) => r.includes(reason)).length;
    readme = readme.replaceAll(`{{${reason}}}`, count(words));
  }
  await write('README.md', readme);
  console.log(
    `${changes.length} entries changed (${reasonsByWord.size} words), written to ${outDir}`
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outDir = process.argv[2];
  if (outDir === undefined) {
    throw new Error('Usage: export-cmudict.ts <output directory>');
  }
  await main(outDir);
}
