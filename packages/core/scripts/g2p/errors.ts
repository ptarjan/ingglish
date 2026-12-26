#!/usr/bin/env -S npx vite-node --script
/**
 * Where the letter-to-sound rules disagree with the dictionary, ignoring stress.
 * Run from packages/core:
 *
 *   npx vite-node --script scripts/g2p/errors.ts words [N] [--skip-trivial]
 *     The N most frequent words read wrongly (default 80). --skip-trivial leaves out
 *     words whose only mistake is AH for AE or IH for AH.
 *   npx vite-node --script scripts/g2p/errors.ts rules
 *     The rules that make the first mistake in the most text and in the most words.
 *   npx vite-node --script scripts/g2p/errors.ts contexts [LETTER] [SIZE]
 *     The same by the SIZE letters around the mistake (default 2): candidate rules.
 *   npx vite-node --script scripts/g2p/errors.ts rule "[A]=/AE/" [N]
 *     Up to N wrong words where that rule fires (default 40), and its error rate.
 *
 * backtest.ts gives the overall accuracy. --limit=N reads only the first N words.
 */
import { getWordFrequency, loadDictionary, loadFrequencies } from '@ingglish/dictionary';
import { type G2PTraceStep, wordToArpabetTraced } from '@ingglish/g2p';
import { stripStress } from '@ingglish/phonemes';
import { testWords } from './test-words.js';

interface Reading {
  freq: number;
  got: string[];
  steps: G2PTraceStep[];
  want: string[];
  word: string;
  wrong: boolean;
}

async function readAll(): Promise<Reading[]> {
  const [dict] = await Promise.all([loadDictionary(), loadFrequencies()]);
  return testWords(dict).map((word) => {
    const { phonemes, steps } = wordToArpabetTraced(word);
    const got = phonemes.map(stripStress);
    const want = dict[word]!.map(stripStress);
    const wrong = got.join(' ') !== want.join(' ');
    return { freq: getWordFrequency(word) ?? 0, got, steps, want, word, wrong };
  });
}

function isTrivial({ got, want }: Reading): boolean {
  const trivial = ['AH AE', 'IH AH'];
  return (
    got.length === want.length &&
    got.every((p, i) => p === want[i] || trivial.includes(`${p} ${want[i]}`))
  );
}

function printWords(readings: Reading[], n: number, skipTrivial: boolean): void {
  const freqTotal = readings.reduce((sum, r) => sum + r.freq, 0);
  const errors = readings
    .filter((r) => r.wrong && !(skipTrivial && isTrivial(r)))
    .sort((a, b) => b.freq - a.freq);
  const errorFreq = errors.reduce((sum, e) => sum + e.freq, 0);
  const pct = (freq: number, digits: number) => ((freq / freqTotal) * 100).toFixed(digits);

  console.log(
    `Total errors: ${errors.length}, Error freq sum: ${errorFreq} / ${freqTotal} (${pct(errorFreq, 2)}%)\n`
  );
  console.log(`=== Top ${n} Highest-Frequency G2P Errors ===\n`);
  let cumulative = 0;
  for (const { word, freq, got, want } of errors.slice(0, n)) {
    cumulative += freq;
    console.log(
      `  ${String(freq).padStart(6)} (${pct(freq, 3)}%, cum ${pct(cumulative, 2)}%) ${word.padEnd(20)} got: ${got.join(' ').padEnd(35)} want: ${want.join(' ')}`
    );
  }
}

interface Mistake {
  /** Position of the step's letters in the word. */
  at: number;
  got: string;
  step: G2PTraceStep;
  want: string;
}

/** The first step whose sounds differ from the dictionary's. */
function firstMistake({ steps, want, word }: Reading): Mistake | undefined {
  const letters = word.toUpperCase();
  let sound = 0;
  let at = 0;
  for (const step of steps) {
    at = letters.indexOf(step.letters, at);
    for (const got of step.phonemes.map(stripStress)) {
      const wanted = want[sound++] ?? '(end)';
      if (got !== wanted) return { at, got, step, want: wanted };
    }
    at += step.letters.length;
  }
  return undefined;
}

/** Group the first mistakes by `context`, and print the biggest groups two ways. */
function printMistakes(
  readings: Reading[],
  context: (mistake: Mistake, word: string) => string
): void {
  const groups = new Map<
    string,
    { count: number; examples: string[]; freq: number; rule: string }
  >();
  for (const reading of readings) {
    const mistake = reading.wrong ? firstMistake(reading) : undefined;
    if (mistake === undefined) continue;
    const key = `${context(mistake, reading.word)} → ${mistake.want} (was ${mistake.got})`;
    let group = groups.get(key);
    if (group === undefined) {
      groups.set(key, (group = { count: 0, examples: [], freq: 0, rule: mistake.step.rule }));
    }
    group.count++;
    group.freq += reading.freq;
    if (group.examples.length < 5) group.examples.push(reading.word);
  }

  for (const [title, by] of [
    ['freq weight', 'freq'],
    ['word count', 'count'],
  ] as const) {
    console.log(`\n=== Top 60 First Mistakes (by ${title}) ===\n`);
    console.log('freq sum | count | context → wanted (was current) | fired rule | examples');
    console.log('-'.repeat(120));
    for (const [key, g] of [...groups].sort(([, a], [, b]) => b[by] - a[by]).slice(0, 60)) {
      console.log(
        `${String(g.freq).padStart(8)} | ${String(g.count).padStart(5)} | ` +
          `${key.padEnd(45)} | ${g.rule.padEnd(25)} | ${g.examples.join(', ')}`
      );
    }
  }
}

function printRule(readings: Reading[], rule: string, n: number): void {
  const fired = readings.filter((r) => r.steps.some((step) => step.rule === rule));
  const wrong = fired.filter((r) => r.wrong);
  const freqOf = (list: Reading[]) => list.reduce((sum, r) => sum + r.freq, 0);

  console.log(`Rule: ${rule}\n`);
  for (const { word, got, want } of wrong.slice(0, n)) {
    console.log(
      `  WRONG: ${word.padEnd(20)} g2p: ${got.join(' ').padEnd(40)} cmu: ${want.join(' ')}`
    );
  }
  const freqWrong = freqOf(wrong);
  console.log(
    `\nCorrect: ${fired.length - wrong.length} (freq ${freqOf(fired) - freqWrong}), ` +
      `Wrong: ${wrong.length} (freq ${freqWrong})`
  );
  console.log(`Error rate: ${((wrong.length / fired.length) * 100).toFixed(1)}%`);
}

export async function main() {
  const args = process.argv.slice(2);
  const [mode, first, second] = args.filter((a) => !a.startsWith('--'));

  switch (mode) {
    case 'contexts': {
      const letter = first?.toUpperCase();
      const size = Number(second ?? 2);
      printMistakes(
        (await readAll()).filter((r) => !letter || firstMistake(r)?.step.letters[0] === letter),
        ({ at, step: { letters } }, word) => {
          const end = at + letters.length;
          const upper = word.toUpperCase();
          return `${upper.slice(Math.max(0, at - size), at)}[${letters}]${upper.slice(end, end + size)}`;
        }
      );
      break;
    }
    case 'rule':
      if (!first) throw new Error('Usage: errors.ts rule "[A]=/AE/" [N]');
      printRule(await readAll(), first, Number(second ?? 40));
      break;
    case 'rules':
      printMistakes(await readAll(), ({ step }) => step.rule);
      break;
    case 'words':
      printWords(await readAll(), Number(first ?? 80), args.includes('--skip-trivial'));
      break;
    default:
      throw new Error('Usage: errors.ts words|rules|contexts|rule');
  }
}

if (process.argv[1]?.includes('errors')) main().catch(console.error);
