#!/usr/bin/env -S npx vite-node --script
/**
 * Learns which neighbouring words point to which reading of a heteronym, and
 * writes the weights to packages/dictionary/src/heteronym-cues.ts.
 *
 * Usage: npx vite-node --script scripts/heteronyms/train.ts <data folder>
 * (data.ts says what goes in the folder). Check the result with evaluate.ts.
 *
 * One logistic regression learns every word at once. "to", "the" and the like
 * tell a verb from a noun whatever the word is, so noun/verb pairs share those
 * weights and each word adds only what is peculiar to it ("live music").
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { contextCues, HETERONYMS } from '../../../dictionary/src/heteronyms';
import {
  readEverydayStandIns,
  readHomographs,
  readStandIns,
  readTreebank,
  type Example,
} from './data';

/** A cue must be seen this often to count: in a word's own sentences, or across words. */
const MIN_OWN = 4;
/** ...and in this share of a word's own sentences, where there are thousands. */
const MIN_OWN_SHARE = 0.001;
const MIN_SHARED = 12;
/** Shared cues must also show up with this many different words. */
const MIN_WORDS = 6;
const EPOCHS = 40;
/** Pulls weights to zero, so rare cues stay weak. */
const DECAY = 0.01;
/** Weights are stored as whole tenths; smaller ones are dropped. */
const SCALE = 10;
const MIN_WEIGHT = 5;

const OUTPUT = path.join(import.meta.dirname, '../../../dictionary/src/heteronym-cues.ts');

function usesVerbCues(word: string): boolean {
  return HETERONYMS.get(word)?.verb ?? word !== 'red';
}

/**
 * Adds a lowercase "polish" for every "Polish": the corpora hardly have one, and
 * without it nothing says the capital is what matters.
 */
function withPolish(examples: Example[]): Example[] {
  const lowered = examples.flatMap((e) =>
    e.word === 'polish' && e.marked
      ? [{ ...e, marked: false, tokens: e.tokens.with(e.index, 'polish') }]
      : []
  );
  return [...examples, ...lowered];
}

/** Keeps every heteronym, plus ordinary words used as both noun and verb. */
function selectExamples(examples: Example[]): Example[] {
  const counts = new Map<string, [number, number]>();
  for (const { marked, word } of examples) {
    const count = counts.get(word) ?? [0, 0];
    count[Number(marked)]!++;
    counts.set(word, count);
  }
  return examples.filter(({ word }) => {
    const both = Math.min(...counts.get(word)!) >= 2;
    return HETERONYMS.has(word) || (both && !word.endsWith('s'));
  });
}

/** Decides which cues are common enough to learn, as "cue" (shared) or "word cue". */
function countCues(examples: Example[]): (key: string) => boolean {
  const seen = new Map<string, number>();
  const words = new Map<string, Set<string>>();
  const count = (key: string) => seen.set(key, (seen.get(key) ?? 0) + 1);
  for (const { index, tokens, word } of examples) {
    count(word);
    for (const cue of contextCues(tokens, index)) {
      count(`${word} ${cue}`);
      if (usesVerbCues(word)) {
        count(cue);
        words.set(cue, (words.get(cue) ?? new Set()).add(word));
      }
    }
  }
  return (key) => {
    const [word, cue] = key.split(' ');
    return cue === undefined
      ? seen.get(key)! >= MIN_SHARED && words.get(key)!.size >= MIN_WORDS
      : seen.get(key)! >= Math.max(MIN_OWN, MIN_OWN_SHARE * seen.get(word!)!);
  };
}

function train(examples: Example[]): Map<string, number> {
  const counted = countCues(examples);
  // Words further on tell a tense ("every day"), not a noun from a verb
  const keep = (key: string) => counted(key) && (!key.includes('*') || key.startsWith('read '));
  const ids = new Map<string, number>();
  const rows = examples.map(({ index, marked, tokens, word }) => {
    const cues = contextCues(tokens, index);
    const keys = [
      ...(usesVerbCues(word) ? cues : []),
      ...(HETERONYMS.has(word) || word === 'red' ? cues.map((cue) => `${word} ${cue}`) : []),
    ].filter((key) => keep(key));
    const columns = [`${word} `, ...keys].map((key) => {
      const id = ids.get(key) ?? ids.size;
      ids.set(key, id);
      return id;
    });
    return { columns, marked: Number(marked) };
  });

  const weights = new Float64Array(ids.size);
  for (let epoch = 0; epoch < EPOCHS; epoch++) {
    const rate = 0.3 / (1 + epoch * 0.2);
    for (let step = 0; step < rows.length; step++) {
      // A fixed stride through the data mixes the words without randomness
      const { columns, marked } = rows[(step * 7919 + epoch) % rows.length]!;
      let score = 0;
      for (const column of columns) {
        score += weights[column]!;
      }
      const error = marked - 1 / (1 + Math.exp(-score));
      for (const column of columns) {
        weights[column]! += rate * (error - DECAY * weights[column]!);
      }
    }
  }
  return new Map([...ids].map(([key, id]) => [key, Math.round(weights[id]! * SCALE)]));
}

/** Writes "cue:weight cue:weight", strongest first. */
function format(weights: [string, number][]): string {
  return weights
    .filter(([cue, weight]) => cue === '' || Math.abs(weight) >= MIN_WEIGHT)
    .sort((a, b) => Number(b[0] === '') - Number(a[0] === '') || Math.abs(b[1]) - Math.abs(a[1]))
    .map(([cue, weight]) => `${cue}:${weight}`)
    .join(' ');
}

export function main() {
  const dir = process.argv[2]!;
  const labelled = [...readHomographs(dir, 'train'), ...readTreebank(dir, 'train')];
  const examples = [
    ...selectExamples(withPolish(labelled)),
    ...readStandIns(dir),
    ...readEverydayStandIns(dir),
  ];
  const weights = [...train(examples)];
  const ofWord = (word: string) =>
    weights.flatMap(([key, weight]): [string, number][] =>
      key.startsWith(`${word} `) ? [[key.slice(word.length + 1), weight]] : []
    );
  const shared = format(weights.filter(([key]) => !key.includes(' ')));
  const words = [...HETERONYMS.keys(), 'red'].sort();
  const quote = (text: string) => (text.includes("'") ? `"${text}"` : `'${text}'`);
  fs.writeFileSync(
    OUTPUT,
    `// Generated by packages/core/scripts/heteronyms/train.ts - do not edit

/** Cues that a word is a verb (above zero) rather than a noun or adjective. */
export const VERB_CUES =
  ${quote(shared)};

/** Each heteronym's own cues: above zero for its marked reading. The first weight always applies. */
export const HETERONYM_CUES: Record<string, string> = {
${words.map((word) => `  ${word}: ${quote(format(ofWord(word)))},`).join('\n')}
};
`
  );
  console.log(`${examples.length} examples, ${shared.split(' ').length} shared cues`);
  console.log(`${fs.statSync(OUTPUT).size} bytes written to ${OUTPUT}`);
}

if (!process.env.VITEST) {
  main();
}
