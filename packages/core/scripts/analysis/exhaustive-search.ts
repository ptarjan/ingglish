#!/usr/bin/env -S npx vite-node --script
/**
 * Exhaustively search for ALL safe mapping improvements.
 * Optimized: only recompute words affected by a phoneme change.
 * Supports stress-conditioned overrides (e.g. AH0→'a' vs AH1/2→'uh').
 */

import { getWordFrequency } from '@ingglish/dictionary';
import { ARPABET_TO_INGGLISH_MAP, stripStress } from '@ingglish/phonemes';
import { parseLimit } from '../limit.js';
import { loadCorpus } from './search/corpus.js';
import { banner, frequencyFormat, frequencyUnitLine } from './search/format.js';
import {
  affectedWords,
  ALL_OPTIONS,
  basePhonemes,
  type Change,
  combineChanges,
  printPhaseStats,
  searchPhase,
  stressPhonemes,
  withChange,
} from './search/mapping-search.js';
import {
  BASELINE_STRESS_OVERRIDES,
  getCollisionCount,
  phonemesToSpelling,
} from './search/spelling.js';

/** The words a change makes identical to their English spelling, and stops being so. */
interface Scores {
  gained: string[];
  lost: string[];
  netGain: number;
  freqGained: number;
  freqLost: number;
  freqNet: number;
}

export async function main() {
  const corpus = await loadCorpus();
  const { allWords, corpusTotal, wordRawPhonemes } = corpus;
  const { fmtPM, signedPM } = frequencyFormat(corpusTotal);
  const options = { checkSpellingConflicts: false };

  function getIdenticalWords(
    map: Record<string, string>,
    stressOverrides: Record<string, string>
  ): Set<string> {
    return new Set(allWords.filter((word) => isIdentical(word, map, stressOverrides)));
  }

  function isIdentical(
    word: string,
    map: Record<string, string>,
    stressOverrides: Record<string, string>
  ): boolean {
    const spelling = phonemesToSpelling(wordRawPhonemes.get(word)!, map, stressOverrides);
    return spelling.toLowerCase() === word.toLowerCase();
  }

  const baselineIdentical = getIdenticalWords(ARPABET_TO_INGGLISH_MAP, BASELINE_STRESS_OVERRIDES);

  /** Identical-word change for one mapping change, re-checking only the words it touches. */
  function scoreChange(type: Change['type'], key: string, to: string): null | Scores {
    const { map, stressOverrides } = withChange({ key, to, type });
    const gained: string[] = [];
    const lost: string[] = [];
    let freqGained = 0;
    let freqLost = 0;

    for (const word of affectedWords(corpus, type, key)) {
      const was = baselineIdentical.has(word);
      const is = isIdentical(word, map, stressOverrides);

      if (!was && is) {
        gained.push(word);
        freqGained += getWordFrequency(word) ?? 0;
      }
      if (was && !is) {
        lost.push(word);
        freqLost += getWordFrequency(word) ?? 0;
      }
    }

    const netGain = gained.length - lost.length;
    if (netGain <= 0) return null;
    return { gained, lost, netGain, freqGained, freqLost, freqNet: freqGained - freqLost };
  }

  const baselineCollisions = getCollisionCount(
    corpus,
    ARPABET_TO_INGGLISH_MAP,
    BASELINE_STRESS_OVERRIDES
  );

  console.log(`Baseline: ${baselineIdentical.size} identical, ${baselineCollisions} collisions`);
  console.log(frequencyUnitLine(corpusTotal));

  function topWordsByFreq(words: string[], n: number): string {
    return words
      .map((w) => ({ word: w, freq: getWordFrequency(w) ?? 0 }))
      .sort((a, b) => b.freq - a.freq)
      .slice(0, n)
      .map((w) => `${w.word}(${fmtPM(w.freq)})`)
      .join(', ');
  }

  /** The Net Gain … Net/M columns of an improvement row */
  function gainColumns({ netGain, gained, lost, freqGained, freqLost, freqNet }: Scores): string {
    return `+${String(netGain).padEnd(6)} | +${String(gained.length).padEnd(5)} | -${String(lost.length).padEnd(4)} | +${fmtPM(freqGained).padEnd(9)} | -${fmtPM(freqLost).padEnd(8)} | ${signedPM(freqNet)}`;
  }

  function printDetails(title: string, improvements: (Change & Scores)[]): void {
    banner(title, 90, '');
    for (const { key, from, to, netGain, gained, lost, freqNet } of improvements.slice(0, 5)) {
      console.log(`\n${key}: "${from}" → "${to}" (net +${netGain} words, ${signedPM(freqNet)} /M)`);
      console.log(`  Top gained: ${topWordsByFreq(gained, 10)}`);
      console.log(`  Top lost:   ${topWordsByFreq(lost, 10)}`);
    }
  }

  const byFreqNet = (a: Scores, b: Scores) => b.freqNet - a.freqNet;
  const limit = parseLimit();
  const phonemes = basePhonemes(limit);
  console.log(
    `Testing ${phonemes.length} phonemes × ${ALL_OPTIONS.length} options = ${phonemes.length * ALL_OPTIONS.length} combinations...\n`
  );

  const base = searchPhase(corpus, 'base', phonemes, baselineCollisions, options, (key, to) =>
    scoreChange('base', key, to)
  );
  printPhaseStats(`Tested ${base.tested} combinations:`, base, options);
  const improvements = base.improvements.sort(byFreqNet);

  banner(`ALL SAFE BASE IMPROVEMENTS FOUND: ${improvements.length}`, 90);
  if (improvements.length === 0) {
    console.log('No base improvements possible without creating new collisions.');
  } else {
    console.log(
      'Phoneme | Current | Better  | Net Gain | Gained | Lost  | Gained/M | Lost/M  | Net/M'
    );
    console.log('─'.repeat(90));
    for (const imp of improvements) {
      console.log(
        `  ${imp.key.padEnd(5)} | ${imp.from.padEnd(7)} | ${imp.to.padEnd(7)} | ${gainColumns(imp)}`
      );
    }
    printDetails('DETAILS FOR TOP BASE IMPROVEMENTS (by frequency)', improvements);
  }

  banner('STRESS-CONDITIONED IMPROVEMENTS', 60);
  const stress = searchPhase(
    corpus,
    'stress',
    stressPhonemes(corpus, limit),
    baselineCollisions,
    options,
    (key, to) => scoreChange('stress', key, to)
  );
  printPhaseStats(`Tested ${stress.tested} stress-conditioned combinations:`, stress, options);
  const stressImprovements = stress.improvements.sort(byFreqNet);

  if (stressImprovements.length === 0) {
    console.log('\nNo stress-conditioned improvements found.');
  } else {
    console.log(
      '\nRaw Ph. | Base | Current | Better  | Net Gain | Gained | Lost  | Gained/M | Lost/M  | Net/M'
    );
    console.log('─'.repeat(95));
    for (const imp of stressImprovements) {
      console.log(
        `  ${imp.key.padEnd(5)} | ${stripStress(imp.key).padEnd(4)} | ${imp.from.padEnd(7)} | ${imp.to.padEnd(7)} | ${gainColumns(imp)}`
      );
    }
    printDetails(
      'DETAILS FOR TOP STRESS-CONDITIONED IMPROVEMENTS (by frequency)',
      stressImprovements
    );
  }

  banner('TESTING COMBINATIONS', 60);
  const combined = combineChanges(
    corpus,
    [...improvements, ...stressImprovements].sort(byFreqNet),
    baselineCollisions,
    options,
    (imp) => `${signedPM(imp.freqNet)} /M`
  );

  const finalIdentical = getIdenticalWords(combined.map, combined.stressOverrides);
  const finalCollisions = getCollisionCount(corpus, combined.map, combined.stressOverrides);
  const share = (count: number) => ((count / allWords.length) * 100).toFixed(2);

  banner('FINAL RESULT', 60, '');
  console.log(`\nBefore: ${baselineIdentical.size} identical (${share(baselineIdentical.size)}%)`);
  console.log(`After:  ${finalIdentical.size} identical (${share(finalIdentical.size)}%)`);
  console.log(`Gain:   +${finalIdentical.size - baselineIdentical.size} words`);
  console.log(`\nCollisions: ${finalCollisions} (was ${baselineCollisions})`);

  banner('RECOMMENDED CHANGES (sorted by frequency impact)', 90);
  for (const imp of combined.applied) {
    const label = imp.type === 'stress' ? ' [stress-conditioned]' : '';
    console.log(`  ${imp.key}: "${imp.from}" → "${imp.to}" (${signedPM(imp.freqNet)} /M)${label}`);
    console.log(`    Top gained: ${topWordsByFreq(imp.gained, 5)}`);
    console.log(`    Top lost:   ${topWordsByFreq(imp.lost, 5)}`);
  }
}

if (process.argv[1]?.includes('exhaustive-search')) main().catch(console.error);
