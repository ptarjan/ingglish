#!/usr/bin/env -S npx vite-node --script
/**
 * Measures how often heteronyms get the right reading in sentences that
 * train.ts never sees, against always using the dictionary's pronunciation.
 *
 * Usage: npx vite-node --script scripts/heteronyms/evaluate.ts <data folder> [dictionary.json]
 * (data.ts says what goes in the folder). The dictionary file is the fixed
 * choice to compare with; by default, each word's usual reading.
 */

import * as fs from 'node:fs';
import { getWordFrequency, loadFrequencies } from '@ingglish/dictionary';
import { arpabetToFormat } from '@ingglish/phonemes';
import { HETERONYMS, pronounceInContext } from '../../../dictionary/src/heteronyms';
import { readHomographs, readTreebank, type Example } from './data';

const spell = (phonemes: string[]) => arpabetToFormat(phonemes, 'ingglish');

export async function main() {
  const [dir, dictionaryPath] = process.argv.slice(2);
  await loadFrequencies();
  const fixed: Record<string, string[]> =
    dictionaryPath === undefined ? {} : JSON.parse(fs.readFileSync(dictionaryPath, 'utf8'));

  function measure(name: string, examples: Example[]) {
    const words = new Map<string, { after: number; before: number; total: number }>();
    for (const { index, marked, tokens, word } of examples) {
      const heteronym = HETERONYMS.get(word);
      if (!heteronym) {
        continue;
      }
      const right = spell(marked ? heteronym.marked : heteronym.plain);
      const count = words.get(word) ?? { after: 0, before: 0, total: 0 };
      count.total++;
      count.before += Number(spell(fixed[word] ?? heteronym.usual) === right);
      count.after += Number(spell(pronounceInContext(word, tokens, index)!) === right);
      words.set(word, count);
    }
    const rows = [...words].map(([word, count]) => ({
      ...count,
      frequency: getWordFrequency(word) ?? 0,
      word,
    }));
    const total = (pick: (row: (typeof rows)[number]) => number) =>
      rows.reduce((sum, row) => sum + pick(row), 0);
    const percent = (part: number, whole: number) => `${((100 * part) / whole).toFixed(1)}%`;
    const weighted = (key: 'after' | 'before') =>
      percent(
        total((row) => (row.frequency * row[key]) / row.total),
        total((row) => row.frequency)
      );

    console.log(`\n${name}: ${total((row) => row.total)} sentences, ${rows.length} words`);
    console.log(
      `  fixed ${percent(
        total((row) => row.before),
        total((row) => row.total)
      )}, in context ${percent(
        total((row) => row.after),
        total((row) => row.total)
      )}`
    );
    console.log(
      `  by word frequency: fixed ${weighted('before')}, in context ${weighted('after')}`
    );
    rows.sort((a, b) => b.frequency - a.frequency);
    console.log(
      rows.map((row) => `${row.word} ${row.before}>${row.after}/${row.total}`).join('  ')
    );
  }

  measure('Wikipedia', readHomographs(dir!, 'eval'));
  measure('Web', [...readTreebank(dir!, 'dev'), ...readTreebank(dir!, 'test')]);
}

if (!process.env.VITEST) {
  void main();
}
