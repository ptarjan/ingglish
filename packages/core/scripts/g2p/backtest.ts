#!/usr/bin/env -S npx vite-node --script
/**
 * Backtest the full fallback chain against the CMU dictionary.
 *
 * For each word in CMUdict, temporarily hides it from the dictionary
 * so the production fallback chain fires (compound → stemming → G2P).
 * Compares the result to the actual CMU pronunciation.
 *
 * Usage: npx vite-node --script scripts/g2p/backtest.ts
 */

import { loadDictionary, loadFrequencies } from '@ingglish/dictionary';
import { wordToArpabet } from '@ingglish/g2p';
import { stripStress, registerFormat } from '@ingglish/phonemes';
import { translateUnknown } from '@ingglish/fallback';
import { testWords } from './test-words.js';

// Register an 'arpabet' format that returns phonemes joined with spaces
registerFormat('arpabet', {
  forward: (phonemes: string[]) => phonemes.join(' '),
  joinSeparator: ' ',
  label: 'ARPAbet',
});

export async function main() {
  const dict = await loadDictionary();
  await loadFrequencies();
  const words = testWords(dict);

  const total = words.length;
  let exactMatch = 0;
  let stresslessMatch = 0;
  let g2pOnlyMatch = 0;

  const phonemeErrors = new Map<string, number>();
  const suffixErrors = new Map<string, number>();
  const prefixErrors = new Map<string, number>();
  const tally = (counts: Map<string, number>, key: string) =>
    counts.set(key, (counts.get(key) ?? 0) + 1);
  const wrongSamples: { word: string; got: string; want: string }[] = [];

  for (const word of words) {
    const cmuPhonemes = dict[word];
    const cmuStr = cmuPhonemes.join(' ');
    const cmuNoStress = cmuPhonemes.map(stripStress).join(' ');

    // Also track G2P-only for comparison
    const g2pNoStress = wordToArpabet(word).map(stripStress).join(' ');
    if (g2pNoStress === cmuNoStress) g2pOnlyMatch++;

    // Temporarily hide the word from the dictionary so fallback chain fires
    const saved = dict[word];
    delete dict[word];

    const fallbackStr = translateUnknown(word, 'arpabet' as 'ingglish');

    // Restore the word
    dict[word] = saved;

    if (fallbackStr === cmuStr) {
      exactMatch++;
      stresslessMatch++;
      continue;
    }

    const fbNoStress = fallbackStr.split(' ').map(stripStress).join(' ');
    if (fbNoStress === cmuNoStress) {
      stresslessMatch++;
      continue;
    }

    // Error analysis
    const cmuArr = cmuNoStress.split(' ');
    const fbArr = fbNoStress.split(' ');
    const minLen = Math.min(cmuArr.length, fbArr.length);

    for (let i = 0; i < minLen; i++) {
      if (cmuArr[i] !== fbArr[i]) {
        tally(phonemeErrors, `${fbArr[i]} should be ${cmuArr[i]}`);
        break;
      }
    }
    if (cmuArr.length !== fbArr.length) {
      tally(phonemeErrors, `len ${fbArr.length} should be ${cmuArr.length}`);
    }

    if (word.length >= 4) {
      tally(suffixErrors, word.slice(-3));
      tally(prefixErrors, word.slice(0, 3));
    }

    if (wrongSamples.length < 1000) {
      wrongSamples.push({ word, got: fallbackStr, want: cmuStr });
    }
  }

  console.log('=== Fallback Chain Backtest Results ===\n');
  console.log(`Total words tested: ${total}`);
  const share = (label: string, count: number) =>
    console.log(`${label}: ${count} (${((count / total) * 100).toFixed(1)}%)`);
  share('Exact match (with stress)', exactMatch);
  share('Match (ignoring stress)', stresslessMatch);
  share('Wrong', total - stresslessMatch);
  share('G2P-only baseline', g2pOnlyMatch);

  const top = (
    n: number,
    title: string,
    counts: Map<string, number>,
    format = (key: string) => key
  ) => {
    console.log(`\n=== Top ${n} ${title} Error Patterns ===\n`);
    for (const [key, count] of [...counts].sort((a, b) => b[1] - a[1]).slice(0, n)) {
      console.log(`  ${count.toString().padStart(5)} : ${format(key)}`);
    }
  };
  top(30, 'Phoneme', phonemeErrors);
  top(20, 'Suffix', suffixErrors, (suffix) => `-${suffix}`);
  top(20, 'Prefix', prefixErrors, (prefix) => `${prefix}-`);

  console.log(`\n=== Sample Wrong Words (all ${wrongSamples.length}) ===\n`);
  for (const { word, got, want } of wrongSamples.slice(0, 200)) {
    console.log(`  ${word.padEnd(20)} got: ${got.padEnd(35)} want: ${want}`);
  }
}

if (process.argv[1]?.includes('backtest')) main().catch(console.error);
