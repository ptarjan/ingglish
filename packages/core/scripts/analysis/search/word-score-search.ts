/**
 * A mapping search whose metric scores each respelled word on its own and takes
 * the frequency-weighted average over the dictionary.
 */
import { getWordFrequency } from '@ingglish/dictionary';
import { ARPABET_TO_INGGLISH_MAP } from '@ingglish/phonemes';
import { parseLimit } from '../../limit.js';
import { loadCorpus } from './corpus.js';
import { banner, frequencyFormat, frequencyUnitLine } from './format.js';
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
} from './mapping-search.js';
import { BASELINE_STRESS_OVERRIDES, getCollisionCount, phonemesToSpelling } from './spelling.js';

export interface WordScoreMetric {
  /** Name of the aggregate score, e.g. "pronounceability". */
  name: string;
  /** Short name used in the closing heading. */
  impactName: string;
  /** What the best and worst samples are, for their headings. */
  bestLabel: string;
  worstLabel: string;
  /** Score of one respelled word; -Infinity if it cannot be scored. */
  scoreWord: (spelling: string, rawPhonemes: string[]) => number;
  formatAggregate: (value: number) => string;
  formatDelta: (value: number) => string;
  formatWordScore: (value: number) => string;
  /** The improvement table: its delta column and overall width. */
  deltaCell: (value: number) => string;
  deltaHeading: string;
  tableWidth: number;
}

interface Scores {
  delta: number;
  newAggregate: number;
}

const plus = (value: number) => (value > 0 ? '+' : '');

export async function runWordScoreSearch(metric: WordScoreMetric): Promise<void> {
  const corpus = await loadCorpus();
  const { allWords, corpusTotal, wordRawPhonemes } = corpus;
  const { fmtPM } = frequencyFormat(corpusTotal);
  const { formatAggregate, formatDelta, formatWordScore, scoreWord } = metric;
  const frequency = (word: string) => getWordFrequency(word) ?? 0;
  const options = { checkSpellingConflicts: true };

  const respell = (
    word: string,
    map: Record<string, string>,
    stressOverrides: Record<string, string>
  ) => phonemesToSpelling(wordRawPhonemes.get(word)!, map, stressOverrides);

  const baselineSpellings = new Map<string, string>();
  const baselineWordScores = new Map<string, number>();
  for (const word of allWords) {
    const spelling = respell(word, ARPABET_TO_INGGLISH_MAP, BASELINE_STRESS_OVERRIDES);
    baselineSpellings.set(word, spelling);
    baselineWordScores.set(word, scoreWord(spelling, wordRawPhonemes.get(word)!));
  }

  /** Frequency-weighted average word score */
  function aggregateScore(wordScores: Map<string, number>): number {
    let scoreSum = 0;
    let freqSum = 0;
    for (const word of allWords) {
      const score = wordScores.get(word);
      if (score === undefined || score === -Infinity) continue;
      const freq = frequency(word);
      if (freq === 0) continue;
      scoreSum += score * freq;
      freqSum += freq;
    }
    return freqSum > 0 ? scoreSum / freqSum : -Infinity;
  }

  const baselineAggregate = aggregateScore(baselineWordScores);
  let totalFreqSum = 0;
  for (const word of allWords) totalFreqSum += frequency(word);

  /** Score change for one mapping change, re-scoring only the words it touches. */
  function scoreChange(type: Change['type'], key: string, to: string): null | Scores {
    const { map, stressOverrides } = withChange({ key, to, type });
    let oldWeightedSum = 0;
    let newWeightedSum = 0;
    let affectedFreqSum = 0;

    for (const word of affectedWords(corpus, type, key)) {
      const freq = frequency(word);
      if (freq === 0) continue;

      const oldScore = baselineWordScores.get(word)!;
      if (oldScore === -Infinity) continue;

      const newScore = scoreWord(respell(word, map, stressOverrides), wordRawPhonemes.get(word)!);
      if (newScore === -Infinity) continue;

      oldWeightedSum += oldScore * freq;
      newWeightedSum += newScore * freq;
      affectedFreqSum += freq;
    }

    const delta = affectedFreqSum > 0 ? (newWeightedSum - oldWeightedSum) / affectedFreqSum : 0;
    if (delta <= 0) return null;

    // Approximate new aggregate: adjust baseline by the weighted delta
    // (exact would require re-summing all words; this is close enough for ranking)
    const newAggregate =
      totalFreqSum > 0
        ? baselineAggregate + (newWeightedSum - oldWeightedSum) / totalFreqSum
        : baselineAggregate;

    return { delta, newAggregate };
  }

  const baselineCollisions = getCollisionCount(
    corpus,
    ARPABET_TO_INGGLISH_MAP,
    BASELINE_STRESS_OVERRIDES
  );

  console.log(`Baseline ${metric.name}: ${formatAggregate(baselineAggregate)}`);
  console.log(`Baseline collisions: ${baselineCollisions}`);
  console.log(frequencyUnitLine(corpusTotal));

  // Show sample high/low scoring words for sanity check
  const wordsByScore = allWords
    .filter((w) => frequency(w) > 100)
    .map((w) => ({
      word: w,
      spelling: baselineSpellings.get(w)!,
      score: baselineWordScores.get(w)!,
    }))
    .filter((w) => w.score !== -Infinity)
    .sort((a, b) => b.score - a.score);

  const printSample = ({ word, spelling, score }: (typeof wordsByScore)[number]) => {
    console.log(`  ${word.padEnd(15)} → ${spelling.padEnd(15)} (${formatWordScore(score)})`);
  };
  console.log(`Sample high-scoring respellings (${metric.bestLabel}):`);
  wordsByScore.slice(0, 10).forEach(printSample);
  console.log(`\nSample low-scoring respellings (${metric.worstLabel}):`);
  wordsByScore.slice(-10).forEach(printSample);

  function printImprovements(
    keyHeading: string,
    improvements: (Change & Scores)[],
    detailsHeading: string
  ): void {
    console.log(`\n${keyHeading} | Current | Better  | ${metric.deltaHeading} | New Aggregate`);
    console.log('─'.repeat(metric.tableWidth));
    for (const { key, from, to, delta, newAggregate } of improvements.slice(0, 20)) {
      console.log(
        `  ${key.padEnd(5)} | ${from.padEnd(7)} | ${to.padEnd(7)} | ${plus(delta)}${metric.deltaCell(delta)} | ${formatAggregate(newAggregate)}`
      );
    }

    if (improvements.length === 0) return;

    console.log(`\n${detailsHeading}:`);
    for (const change of improvements.slice(0, 5)) {
      const { key, from, to, type, delta } = change;
      const { map, stressOverrides } = withChange(change);
      const wordDeltas = affectedWords(corpus, type, key)
        .map((word) => {
          const newSpelling = respell(word, map, stressOverrides);
          return {
            word,
            oldSpelling: baselineSpellings.get(word)!,
            newSpelling,
            freq: frequency(word),
            scoreDelta:
              scoreWord(newSpelling, wordRawPhonemes.get(word)!) - baselineWordScores.get(word)!,
          };
        })
        .filter((w) => w.freq > 0)
        .sort((a, b) => b.freq - a.freq);

      console.log(`\n  ${key}: "${from}" → "${to}" (Δ ${plus(delta)}${formatDelta(delta)})`);
      console.log(`  Top words by frequency:`);
      for (const w of wordDeltas.slice(0, 8)) {
        const sign = w.scoreDelta >= 0 ? '+' : '';
        console.log(
          `    ${w.word.padEnd(12)} ${w.oldSpelling.padEnd(12)} → ${w.newSpelling.padEnd(12)} (${sign}${formatWordScore(w.scoreDelta)}, ${fmtPM(w.freq)} /M)`
        );
      }
    }
  }

  const limit = parseLimit();
  const phonemes = basePhonemes(limit);
  banner('PHASE 1: BASE PHONEME SEARCH', 90, '');
  console.log(
    `Testing ${phonemes.length} phonemes × ${ALL_OPTIONS.length} options = ${phonemes.length * ALL_OPTIONS.length} combinations...\n`
  );

  const base = searchPhase(corpus, 'base', phonemes, baselineCollisions, options, (key, to) =>
    scoreChange('base', key, to)
  );
  printPhaseStats(`Tested ${base.tested} combinations:`, base, options);
  const improvements = base.improvements.sort((a, b) => b.delta - a.delta);
  // The base table is printed even when empty
  printImprovements('Phoneme', improvements, 'DETAILS FOR TOP BASE IMPROVEMENTS');

  banner('PHASE 2: STRESS-CONDITIONED SEARCH', 90);
  const stress = searchPhase(
    corpus,
    'stress',
    stressPhonemes(corpus, limit),
    baselineCollisions,
    options,
    (key, to) => scoreChange('stress', key, to)
  );
  printPhaseStats(`Tested ${stress.tested} stress-conditioned combinations:`, stress, options);
  const stressImprovements = stress.improvements.sort((a, b) => b.delta - a.delta);
  if (stressImprovements.length > 0) {
    printImprovements(
      'Raw Ph.',
      stressImprovements,
      'DETAILS FOR TOP STRESS-CONDITIONED IMPROVEMENTS'
    );
  }

  banner('PHASE 3: GREEDY COMBINATION', 90);
  const combined = combineChanges(
    corpus,
    [...improvements, ...stressImprovements].sort((a, b) => b.delta - a.delta),
    baselineCollisions,
    options,
    ({ delta }) => `Δ +${formatDelta(delta)}`
  );

  const finalWordScores = new Map<string, number>();
  for (const word of allWords) {
    const spelling = respell(word, combined.map, combined.stressOverrides);
    finalWordScores.set(word, scoreWord(spelling, wordRawPhonemes.get(word)!));
  }
  const finalAggregate = aggregateScore(finalWordScores);
  const finalCollisions = getCollisionCount(corpus, combined.map, combined.stressOverrides);
  const change = finalAggregate - baselineAggregate;

  banner('FINAL RESULT', 90, '');
  console.log(`\nBefore: ${formatAggregate(baselineAggregate)} ${metric.name}`);
  console.log(`After:  ${formatAggregate(finalAggregate)} ${metric.name}`);
  console.log(`Change: ${plus(change)}${formatAggregate(change)}`);
  console.log(`\nCollisions: ${finalCollisions} (was ${baselineCollisions})`);

  banner(`RECOMMENDED CHANGES (sorted by ${metric.impactName} impact)`, 90);
  for (const imp of combined.applied) {
    const label = imp.type === 'stress' ? ' [stress-conditioned]' : '';
    console.log(`  ${imp.key}: "${imp.from}" → "${imp.to}" (Δ +${formatDelta(imp.delta)})${label}`);
    const examples = changeExamples(corpus, imp, frequency).map(
      (w) => `${w.word} (${w.oldSpelling}→${w.newSpelling}, ${fmtPM(w.freq)} /M)`
    );
    console.log(`    Examples: ${examples.join(', ')}`);
  }
}
