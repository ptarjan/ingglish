#!/usr/bin/env -S npx vite-node --script
/**
 * Change ONE spelling at a time and report what it does to collisions and to
 * identical words. This is the script behind the "adds N collisions" figures in
 * docs/vowel-spellings.md.
 *
 * Spellings come from `createCustomConverter`, checked against the translator's own
 * `arpabetToIngglish` for every word (first line of output). Collisions and
 * identical words are counted as in exhaustive-search.ts: a spelling shared by N
 * words is N - 1 collisions. "New" and "removed" split the change in that total:
 * new merges are words that are spelled differently today and would be spelled
 * alike, which is the part a falling total can hide.
 *
 * A changed vowel keeps today's spelling before R, as in exhaustive-search.ts,
 * except where a scenario changes that spelling itself.
 *
 * Run from packages/core:
 *   npx vite-node --script scripts/analysis/collision-deltas.ts
 *   npx vite-node --script scripts/analysis/collision-deltas.ts AH=u UH=oo
 * Arguments replace the built-in list with one scenario that makes all the given
 * changes. A key is an ARPAbet phoneme, with or without its stress digit (AH, AH0),
 * or R:AH for the spelling of that vowel before R.
 */

import {
  getCorpusTotal,
  getDictionary,
  getWordFrequency,
  loadDictionary,
  loadFrequencies,
} from '@ingglish/dictionary';
import {
  ARPABET_TO_INGGLISH_MAP,
  R_COLORED_FORWARD,
  arpabetToIngglish,
  createCustomConverter,
} from '@ingglish/phonemes';

type Changes = Record<string, string>;

/** Before R, every vowel gets its usual spelling. */
const NO_R_RULES: Changes = Object.fromEntries(
  [...R_COLORED_FORWARD.keys()].map((v) => [`R:${v}`, ARPABET_TO_INGGLISH_MAP[v] ?? 'a'])
);

/** Each scenario is a label and its changes. A bare "AH=u" label is filled in from them. */
const SCENARIOS: [string, Changes][] = [
  ['LOT', { AA: 'ah' }],
  ['LOT', { AA: 'a' }],
  ['STRUT', { AH: 'u' }],
  ['STRUT', { AH: 'o' }],
  ['STRUT', { AH: 'a' }],
  ['FOOT', { UH: 'oo' }],
  ['FLEECE', { IY: 'e' }],
  ['FLEECE', { IY: 'i' }],
  ['FLEECE', { IY: 'ie' }],
  ['FLEECE', { IY: 'y' }],
  ['GOOSE', { UW: 'uu' }],
  ['GOOSE', { UW: 'eu' }],
  ['GOOSE', { UW: 'u' }],
  ['FACE', { EY: 'ai' }],
  ['FACE', { EY: 'ey' }],
  ['FACE', { EY: 'a' }],
  ['GOAT', { OW: 'o' }],
  ['GOAT', { OW: 'ow' }],
  ['GOAT', { OW: 'oe' }],
  ['THOUGHT', { AO: 'o' }],
  ['THOUGHT', { AO: 'au' }],
  ['THOUGHT', { AO: 'a' }],
  ['PRICE', { AY: 'y' }],
  ['PRICE', { AY: 'ie' }],
  ['PRICE', { AY: 'ii' }],
  ['PRICE', { AY: 'ei' }],
  ['MOUTH', { AW: 'ow' }],
  ['MOUTH', { AW: 'au' }],
  ['CHOICE', { OY: 'oy' }],
  ['/k/', { K: 'c' }],
  ['/k/', { K: 'ck' }],
  ['/z/', { Z: 's' }],
  ['/ð/', { DH: 'th' }],
  ['Schwa spelled like STRUT', { AH0: 'uh', 'R:AH0': 'uh' }],
  ['Spellings before the chain shift', { AH: 'u', UH: 'oo', UW: 'uu' }],
  ['Unstressed FLEECE', { IY0: 'y' }],
  ['Unstressed FLEECE', { IY0: 'e' }],
  ['Unstressed GOAT', { OW0: 'o' }],
  ...Object.entries(NO_R_RULES).map(([key, value]): [string, Changes] => [
    'Vowel + R rule removed',
    { [key]: value },
  ]),
  ['STRUT + R as ur', { 'R:AH': 'u' }],
  ['All vowel + R rules removed', NO_R_RULES],
];

function converterFor(changes: Changes): (phonemes: string[]) => string {
  const phonemeMap: Changes = {};
  // Naming every R prefix stops the converter from deriving it from a changed vowel.
  const rColoredPrefixes: Changes = Object.fromEntries(R_COLORED_FORWARD);
  for (const [key, value] of Object.entries(changes)) {
    if (key.startsWith('R:')) rColoredPrefixes[key.slice(2)] = value;
    else phonemeMap[key] = value;
  }
  const convert = createCustomConverter({ phonemeMap, rColoredPrefixes });
  return (phonemes) => convert(phonemes);
}

export async function main() {
  await Promise.all([loadDictionary(), loadFrequencies()]);
  const dict = getDictionary();
  const words = Object.keys(dict).filter((w) => dict[w]!.length > 0);
  const corpusTotal = getCorpusTotal();
  const freq = (w: string) => ((getWordFrequency(w) ?? 0) / corpusTotal) * 1_000_000;
  const sumFreq = (list: string[]) => list.reduce((sum, w) => sum + freq(w), 0);
  const signed = (n: number, digits = 0) =>
    (n > 0 ? '+' : '') + n.toLocaleString('en-US', { maximumFractionDigits: digits });
  const top = (list: string[]) =>
    list
      .sort((a, b) => freq(b) - freq(a))
      .slice(0, 8)
      .map((w) => `${w} (${freq(w).toLocaleString('en-US', { maximumFractionDigits: 1 })})`)
      .join(', ') || 'none';

  const today = new Map(words.map((w) => [w, arpabetToIngglish(dict[w]!)]));
  const todayIdentical = new Set(words.filter((w) => today.get(w) === w));
  const todaySpellings = new Set(today.values()).size;

  const unchanged = converterFor({});
  const matching = words.filter((w) => unchanged(dict[w]!) === today.get(w)).length;
  console.log(`Check: ${matching} of ${words.length} words spelled as the translator spells them`);
  console.log(
    `Today: ${words.length} entries, ${todayIdentical.size} identical ` +
      `(${((todayIdentical.size / words.length) * 100).toFixed(2)}%), ` +
      `${words.length - todaySpellings} collisions`
  );
  console.log('Frequencies are per million words of text (SUBTLEX-US)');

  const args = process.argv.slice(2).filter((a) => a.includes('='));
  const scenarios: typeof SCENARIOS =
    args.length > 0
      ? [['Command line', Object.fromEntries(args.map((a) => a.split('=')))]]
      : SCENARIOS;

  for (const [label, changes] of scenarios) {
    const convert = converterFor(changes);
    // New spelling -> today's spelling -> the commonest word spelled that way
    const groups = new Map<string, Map<string, string>>();
    const gained: string[] = [];
    const lost: string[] = [];
    for (const word of words) {
      const spelling = convert(dict[word]!);
      if (spelling === word && !todayIdentical.has(word)) gained.push(word);
      if (spelling !== word && todayIdentical.has(word)) lost.push(word);
      let group = groups.get(spelling);
      if (!group) groups.set(spelling, (group = new Map()));
      const best = group.get(today.get(word)!);
      if (best === undefined || freq(word) > freq(best)) group.set(today.get(word)!, word);
    }

    let pieces = 0;
    const merged: { words: string[]; rank: number }[] = [];
    for (const group of groups.values()) {
      pieces += group.size;
      if (group.size < 2) continue;
      const pair = [...group.values()].sort((a, b) => freq(b) - freq(a)).slice(0, 2);
      merged.push({ words: pair, rank: freq(pair[1]!) });
    }
    merged.sort((a, b) => b.rank - a.rank);

    const changeList = Object.entries(changes)
      .map(([k, v]) => `${k}=${v}`)
      .join(' ');
    console.log(`\n## ${label}: ${changeList}`);
    console.log(
      `collisions ${signed(todaySpellings - groups.size)} ` +
        `(total ${(words.length - groups.size).toLocaleString('en-US')}; ` +
        `${pieces - groups.size} new, ${pieces - todaySpellings} removed)`
    );
    console.log(
      `identical ${signed(gained.length - lost.length)} ` +
        `(total ${(todayIdentical.size + gained.length - lost.length).toLocaleString('en-US')}; ` +
        `${gained.length} gained, ${lost.length} lost), ` +
        `net ${signed(sumFreq(gained) - sumFreq(lost), 1)} /M`
    );
    console.log(`gained: ${top(gained)}`);
    console.log(`lost: ${top(lost)}`);
    console.log(
      `newly merged: ${
        merged
          .slice(0, 8)
          .map((m) => m.words.join(' / '))
          .join(', ') || 'none'
      }`
    );
  }
}

if (process.argv[1]?.includes('collision-deltas')) main().catch(console.error);
