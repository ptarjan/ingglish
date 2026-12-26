#!/usr/bin/env -S npx vite-node --script
/**
 * Exhaustively search for mapping improvements using spelling familiarity.
 *
 * Spelling familiarity = for each phoneme→grapheme mapping, what fraction of
 * English words containing that phoneme also contain the grapheme as a substring?
 * Frequency-weighted across all phoneme occurrences.
 *
 * This metric captures how "English-looking" each spelling choice is by measuring
 * whether English readers already associate that grapheme with that sound.
 */

import { getWordFrequency } from '@ingglish/dictionary';
import {
  ARPABET_TO_INGGLISH_MAP,
  R_COLORED_FORWARD,
  rColoredPrefix,
  stripStress,
} from '@ingglish/phonemes';
import { parseLimit } from '../limit.js';
import { loadCorpus } from './search/corpus.js';
import { banner, frequencyFormat, frequencyUnitLine } from './search/format.js';
import {
  affectedWords,
  ALL_OPTIONS,
  basePhonemes,
  type Change,
  changeExamples,
  combineChanges,
  printPhaseStats,
  searchPhase,
  stressPhonemes,
  withChange,
} from './search/mapping-search.js';
import { BASELINE_STRESS_OVERRIDES, getCollisionCount } from './search/spelling.js';

interface Scores {
  familiarityDelta: number;
  newFamiliarityPct: number;
}

/**
 * Get grapheme units for a phoneme sequence under given mappings.
 * R-colored vowels merge vowel+R into a single unit (e.g., "ar").
 */
function getGraphemeUnits(
  rawPhonemes: string[],
  phonemeMap: Record<string, string>,
  rColoredForward: Map<string, string>,
  stressOverrides: Record<string, string>
): string[] {
  const units: string[] = [];
  const len = rawPhonemes.length;
  let skipNext = false;

  for (let i = 0; i < len; i++) {
    if (skipNext) {
      skipNext = false;
      continue;
    }
    const p = rawPhonemes[i]!;
    const base = stripStress(p);

    // R-colored vowel: combine vowel+R into single grapheme unit
    if (i + 1 < len && rawPhonemes[i + 1] === 'R') {
      const rPrefix = rColoredPrefix(rColoredForward, p);
      if (rPrefix !== undefined) {
        units.push(rPrefix + (phonemeMap.R ?? 'r'));
        skipNext = true;
        continue;
      }
    }

    // Stress override (e.g., AH0 → 'a')
    if (p in stressOverrides) {
      units.push(stressOverrides[p]!);
      continue;
    }

    // Base mapping
    units.push(phonemeMap[base] ?? base.toLowerCase());
  }

  return units;
}

/** Share of a word's graphemes that its English spelling also has. */
function familiarityOf(
  word: string,
  rawPhonemes: string[],
  map: Record<string, string>,
  stressOverrides: Record<string, string>
): number {
  const units = getGraphemeUnits(rawPhonemes, map, R_COLORED_FORWARD, stressOverrides);
  if (units.length === 0) return 0;
  const wordLower = word.toLowerCase();
  return units.filter((g) => wordLower.includes(g)).length / units.length;
}

export async function main() {
  const corpus = await loadCorpus();
  const { allWords, corpusTotal, wordRawPhonemes, wordsWithPhoneme } = corpus;
  const { perMillion, signedPM } = frequencyFormat(corpusTotal);
  const frequency = (word: string) => getWordFrequency(word) ?? 0;
  const options = { checkSpellingConflicts: true };

  /** Corpus-level spelling familiarity */
  function computeFamiliarity(
    map: Record<string, string>,
    stressOverrides: Record<string, string>
  ): { familiarityFreqSum: number; totalFreqSum: number; pct: number } {
    let familiarityFreqSum = 0;
    let totalFreqSum = 0;

    for (const word of allWords) {
      const freq = frequency(word);
      totalFreqSum += freq;
      familiarityFreqSum +=
        freq * familiarityOf(word, wordRawPhonemes.get(word)!, map, stressOverrides);
    }

    return {
      familiarityFreqSum,
      totalFreqSum,
      pct: totalFreqSum > 0 ? (familiarityFreqSum / totalFreqSum) * 100 : 100,
    };
  }

  const baselineFamiliarity = computeFamiliarity(
    ARPABET_TO_INGGLISH_MAP,
    BASELINE_STRESS_OVERRIDES
  );

  /** Familiarity change for one mapping change, re-scoring only the words it touches. */
  function scoreChange(type: Change['type'], key: string, to: string): null | Scores {
    const { map, stressOverrides } = withChange({ key, to, type });
    let baselineHitSum = 0;
    let testHitSum = 0;

    for (const word of affectedWords(corpus, type, key)) {
      const rawPhonemes = wordRawPhonemes.get(word)!;
      const freq = frequency(word);
      baselineHitSum +=
        freq * familiarityOf(word, rawPhonemes, ARPABET_TO_INGGLISH_MAP, BASELINE_STRESS_OVERRIDES);
      testHitSum += freq * familiarityOf(word, rawPhonemes, map, stressOverrides);
    }

    const delta = testHitSum - baselineHitSum;
    if (delta <= 0) return null;

    // Compute new overall familiarity by adjusting baseline
    const newPct =
      baselineFamiliarity.totalFreqSum > 0
        ? ((baselineFamiliarity.familiarityFreqSum + delta) / baselineFamiliarity.totalFreqSum) *
          100
        : 100;

    return { familiarityDelta: delta, newFamiliarityPct: newPct };
  }

  console.log(`Baseline spelling familiarity: ${baselineFamiliarity.pct.toFixed(2)}%`);
  console.log(frequencyUnitLine(corpusTotal));

  // Show per-phoneme familiarity scores
  console.log(`${'='.repeat(70)}`);
  console.log('PER-PHONEME FAMILIARITY SCORES');
  console.log(`${'='.repeat(70)}\n`);

  const phonemeScores: {
    phoneme: string;
    grapheme: string;
    consistency: number;
    weight: number;
  }[] = [];
  for (const [phoneme, grapheme] of Object.entries(ARPABET_TO_INGGLISH_MAP)) {
    const words = wordsWithPhoneme.get(phoneme) ?? [];
    let hitFreq = 0;
    let totalFreq = 0;
    for (const word of words) {
      const freq = getWordFrequency(word) ?? 0;
      totalFreq += freq;
      if (word.toLowerCase().includes(grapheme)) {
        hitFreq += freq;
      }
    }
    const consistency = totalFreq > 0 ? hitFreq / totalFreq : 0;
    phonemeScores.push({ phoneme, grapheme, consistency, weight: totalFreq });
  }
  phonemeScores.sort((a, b) => a.consistency - b.consistency);

  console.log('Phoneme | Grapheme | Familiarity | Weight /M');
  console.log('─'.repeat(50));
  for (const { phoneme, grapheme, consistency, weight } of phonemeScores) {
    const pm = perMillion(weight);
    const pmStr = pm >= 1000 ? `${(pm / 1000).toFixed(0)}K` : pm.toFixed(0);
    console.log(
      `  ${phoneme.padEnd(5)} | ${grapheme.padEnd(8)} | ${(consistency * 100).toFixed(1).padStart(5)}%     | ${pmStr}`
    );
  }

  const baselineCollisions = getCollisionCount(
    corpus,
    ARPABET_TO_INGGLISH_MAP,
    BASELINE_STRESS_OVERRIDES
  );
  console.log(`\nBaseline collisions: ${baselineCollisions}`);

  function printImprovements(
    keyHeading: string,
    improvements: (Change & Scores)[],
    none: string
  ): void {
    if (improvements.length === 0) {
      console.log(none);
      return;
    }
    console.log(`${keyHeading} | Current | Better  | Delta /M    | New Familiarity %`);
    console.log('─'.repeat(65));
    for (const imp of improvements.slice(0, 20)) {
      console.log(
        `  ${imp.key.padEnd(5)} | ${imp.from.padEnd(7)} | ${imp.to.padEnd(7)} | ${signedPM(imp.familiarityDelta).padEnd(11)} | ${imp.newFamiliarityPct.toFixed(2)}%`
      );
    }
  }

  const byDelta = (a: Scores, b: Scores) => b.familiarityDelta - a.familiarityDelta;
  const limit = parseLimit();
  const phonemes = basePhonemes(limit);
  console.log(
    `\nTesting ${phonemes.length} phonemes × ${ALL_OPTIONS.length} options = ${phonemes.length * ALL_OPTIONS.length} combinations...\n`
  );

  const base = searchPhase(corpus, 'base', phonemes, baselineCollisions, options, (key, to) =>
    scoreChange('base', key, to)
  );
  printPhaseStats(`Tested ${base.tested} base combinations:`, base, options);
  const improvements = base.improvements.sort(byDelta);
  banner('BASE IMPROVEMENTS (by familiarity delta)', 80);
  printImprovements('Phoneme', improvements, 'No base improvements possible.');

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
  const stressImprovements = stress.improvements.sort(byDelta);
  banner('STRESS-CONDITIONED IMPROVEMENTS (by familiarity delta)', 80);
  printImprovements('Raw Ph.', stressImprovements, 'No stress-conditioned improvements found.');

  banner('TESTING COMBINATIONS', 60);
  const combined = combineChanges(
    corpus,
    [...improvements, ...stressImprovements].sort(byDelta),
    baselineCollisions,
    options,
    (imp) => `Δ ${signedPM(imp.familiarityDelta)} /M`
  );

  const finalFamiliarity = computeFamiliarity(combined.map, combined.stressOverrides);
  const finalCollisions = getCollisionCount(corpus, combined.map, combined.stressOverrides);

  banner('FINAL RESULT', 60, '');
  console.log(`\nBefore: ${baselineFamiliarity.pct.toFixed(2)}% spelling familiarity`);
  console.log(`After:  ${finalFamiliarity.pct.toFixed(2)}% spelling familiarity`);
  console.log(`Change: ${(finalFamiliarity.pct - baselineFamiliarity.pct).toFixed(2)} pp`);
  console.log(`\nCollisions: ${finalCollisions} (was ${baselineCollisions})`);

  banner('RECOMMENDED CHANGES (sorted by familiarity impact)', 80);
  for (const imp of combined.applied) {
    const label = imp.type === 'stress' ? ' [stress-conditioned]' : '';
    console.log(
      `  ${imp.key}: "${imp.from}" → "${imp.to}" (Δ ${signedPM(imp.familiarityDelta)} /M)${label}`
    );
    const examples = changeExamples(corpus, imp, frequency).map(
      (w) => `${w.word} (${w.oldSpelling}→${w.newSpelling})`
    );
    console.log(`    Examples: ${examples.join(', ')}`);
  }
}

if (process.argv[1]?.includes('familiarity-search')) main().catch(console.error);
