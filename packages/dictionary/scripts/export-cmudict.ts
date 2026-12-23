/**
 * Writes the corrected copy of cmudict published at
 * https://github.com/ptarjan/cmudict-corrected.
 *
 *   npx tsx --conditions=source packages/dictionary/scripts/export-cmudict.ts <checkout of that repo>
 *
 * Downloads upstream, applies the corrections that hold for any user of the
 * dictionary, and writes every published file except method/, which explains how
 * the corrections were made and is kept only there. Commit and push the result there.
 *
 * The corrections are the ones Ingglish uses: the rules in normalize-pronunciations.ts
 * and the words in corrections.tsv, whose pronunciations are final. What only serves
 * Ingglish's spelling is left out: custom-words.ts, word-initial ER0 as schwa + R,
 * un-/up- as STRUT, and IY0 in re- as IH0.
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { fileURLToPath } from 'url';
import wordFrequencies from 'subtlex-word-frequencies';
import { type Correction, type Corrections, readCorrections } from './corrections';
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

/** Words a rule would make worse, left as upstream has them. */
const KEEP_UPSTREAM = new Set([
  // Their stems have LOT: "jog", "clog".
  ...['clogging', 'jogging'],
  // "o" and "aw" that are neither LOT nor THOUGHT.
  ...['gawain', 'ot'],
  // /n/ before a velar, at a boundary the spelling hides.
  ...['avant-garde', 'grandkid', 'grandkids', 'kebab-n-kurry'],
  ...['nomenclature', 'vancouver', "vancouver's"],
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

/** The rules, by the name changes.tsv gives them, and what each one does. */
const RULES = {
  'cot or caught': 'the vowel of "cot" or of "caught", whichever fits the spelling',
  'n before k or g': 'N before K or G inside a word is NG',
  're- prefix': 're- has the vowel of "it"',
  'weak ending': 'one vowel for each weak ending',
  weekday: 'days of the week end in "day"',
};
type RuleName = keyof typeof RULES;

/** One word whose pronunciations differ from upstream's: a row of changes.tsv. */
interface Change {
  word: string;
  /** Every pronunciation upstream lists, separated by " | ". */
  upstream: string;
  /** Every pronunciation published, likewise. */
  corrected: string;
  /** The rules that changed it, then how its entry in corrections.tsv was found. */
  reasons: string[];
  note: string;
  confirmedBy: string;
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

type Rule = [RuleName, (phonemes: string[], index: number) => string[]];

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
    // Not passed by name: a rule's second argument is the variant number, not a seam.
    rules.push(['n before k or g', (p) => normalizeVelarNasals(p)]);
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

/** A word's pronunciations after the rules: as many as before, and the rules that changed one. */
function applyRules(
  word: string,
  upstream: readonly string[][],
  vocabulary: ReadonlySet<string>
): { list: string[][]; rules: RuleName[] } {
  const list = [...upstream];
  const rules = new Set<RuleName>();
  if (!KEEP_UPSTREAM.has(word)) {
    for (const [name, rule] of rulesFor(word, list, vocabulary)) {
      for (let i = 0; i < list.length; i++) {
        if (place(list, i, rule(list[i]!, i))) {
          rules.add(name);
        }
      }
    }
  }
  return { list, rules: [...rules] };
}

const show = (list: readonly string[][]): string => list.map((p) => p.join(' ')).join(' | ');

/** Why a word changed: the rules whose work is still in it, then its correction. */
function explain(
  rules: readonly RuleName[],
  correction: Correction | undefined
): Pick<Change, 'confirmedBy' | 'note' | 'reasons'> {
  const notes: string[] = rules.map((rule) => RULES[rule]);
  const confirmedBy = rules.length > 0 ? ['rule'] : [];
  const reasons: string[] = [...rules];
  if (correction !== undefined) {
    notes.push(correction.why);
    confirmedBy.push(correction.confirmedBy);
    reasons.push(...correction.foundBy.split(', '));
  }
  return { confirmedBy: confirmedBy.join('; '), note: notes.join('; '), reasons };
}

/**
 * What each of a word's lines becomes when its pronunciations are `list`. Lines
 * keep their place and comment; extra pronunciations follow the last line.
 */
function relist(group: readonly Entry[], list: readonly string[][]): [Entry, Entry[]][] {
  return group.map((entry, i) => [
    entry,
    list.slice(i, i === group.length - 1 ? undefined : i + 1).map((phonemes, j) => ({
      comment: j === 0 ? entry.comment : '',
      head: i + j === 0 ? entry.word : `${entry.word}(${i + j + 1})`,
      phonemes,
      word: entry.word,
    })),
  ]);
}

/**
 * Corrects upstream's text. A word in `corrections` gets exactly the
 * pronunciations listed there, and the rules apply to the others.
 */
export function correctDictionary(
  text: string,
  vocabulary: ReadonlySet<string>,
  corrections: Corrections
): { changes: Change[]; text: string } {
  const byWord = new Map<string, Entry[]>();
  const entries = parseEntries(text);
  for (const entry of entries) {
    byWord.set(entry.word, [...(byWord.get(entry.word) ?? []), entry]);
  }
  const changes: Change[] = [];
  const changed = new Map<Entry, Entry[]>();
  for (const [word, group] of byWord) {
    const upstream = group.map((e) => e.phonemes);
    const ruled = applyRules(word, upstream, vocabulary);
    const correction = corrections.get(word);
    const list = correction?.pronunciations ?? ruled.list;
    if (show(list) === show(upstream)) {
      continue;
    }
    for (const [entry, lines] of relist(group, list)) {
      changed.set(entry, lines);
    }
    const listed = (p: string[], where: readonly string[][]): boolean =>
      where.some((q) => q.join(' ') === p.join(' '));
    const ruleRemains =
      correction === undefined || ruled.list.some((p) => listed(p, list) && !listed(p, upstream));
    changes.push({
      corrected: show(list),
      upstream: show(upstream),
      word,
      ...explain(ruleRemains ? ruled.rules : [], correction),
    });
  }
  const lines = entries
    .flatMap((e) => changed.get(e) ?? [e])
    .map((e) => `${e.head} ${e.phonemes.join(' ')}${e.comment}\n`);
  return { changes, text: lines.join('') };
}

/** `template` with each {{name}} filled in. */
export function fillTemplate(template: string, values: ReadonlyMap<string, string>): string {
  return template.replaceAll(/\{\{(.+?)\}\}/g, (_, name: string) => {
    const value = values.get(name);
    if (value === undefined) {
      throw new Error(`The README template has an unknown {{${name}}}`);
    }
    return value;
  });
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
  const { changes, text } = correctDictionary(upstream, vocabulary, await readCorrections());
  await write('cmudict.dict', text);
  await write(
    'changes.tsv',
    [
      ['word', 'upstream', 'corrected', 'reason', 'note', 'confirmed by'],
      ...changes.map((c) => [
        c.word,
        c.upstream,
        c.corrected,
        c.reasons.join(', '),
        c.note,
        c.confirmedBy,
      ]),
    ]
      .map((row) => row.join('\t') + '\n')
      .join('')
  );
  for (const name of COPIED_FILES) {
    await write(name, await fetchFile(name));
  }

  const count = (n: number): string => n.toLocaleString('en-US');
  const upstreamEntries = parseEntries(upstream);
  const values = new Map([
    ['changedWords', count(changes.length)],
    ['commit', commit],
    ['entries', count(parseEntries(text).length)],
    ['upstreamEntries', count(upstreamEntries.length)],
    ['words', count(new Set(upstreamEntries.map((e) => e.word)).size)],
  ]);
  for (const reason of new Set(changes.flatMap((c) => c.reasons))) {
    values.set(reason, count(changes.filter((c) => c.reasons.includes(reason)).length));
  }
  const template = await fs.readFile(new URL('export-cmudict-readme.md', import.meta.url), 'utf8');
  await write('README.md', fillTemplate(template, values));
  console.log(Object.fromEntries(values));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outDir = process.argv[2];
  if (outDir === undefined) {
    throw new Error('Usage: export-cmudict.ts <output directory>');
  }
  await main(outDir);
}
