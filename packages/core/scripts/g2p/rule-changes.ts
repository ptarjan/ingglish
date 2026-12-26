/**
 * Trying one edit to a letter's NRL rules: what the edits are, what each one
 * does to accuracy, and the report try-removal and try-reorder print.
 */
import {
  compileRules,
  type CompiledRuleSet,
  evaluateWordTraced,
  loadTestData,
  parseNRLRules,
  patchCompiledRules,
  stripStress,
  type TestData,
  traceAllWords,
} from './eval-g2p';

export interface Baseline {
  testData: TestData;
  compiled: CompiledRuleSet;
  /** Rule string to the words it fires on. */
  ruleWords: Record<string, string[]>;
  correct: Set<string>;
}

export interface Outcome {
  delta: number;
  freqDelta: number;
  gained: number;
  lost: number;
}

export function removeRule(letterRules: string[], i: number): string[] {
  return [...letterRules.slice(0, i), ...letterRules.slice(i + 1)];
}

export function swapRules(letterRules: string[], i: number, j: number): string[] {
  const swapped = [...letterRules];
  [swapped[i], swapped[j]] = [letterRules[j]!, letterRules[i]!];
  return swapped;
}

/** Words on which either rule fires, the only ones swapping them can change. */
export function wordsOfEither(
  ruleWords: Record<string, string[]>,
  ruleA: string,
  ruleB: string
): Set<string> {
  return new Set([...(ruleWords[ruleA] ?? []), ...(ruleWords[ruleB] ?? [])]);
}

/** Re-evaluate the affected words with one letter's rules replaced. */
export function scoreRuleChange(
  { testData, compiled, correct }: Baseline,
  letter: string,
  newLetterRules: string[],
  affected: Iterable<string>
): Outcome {
  const modified = patchCompiledRules(compiled, letter, newLetterRules);
  let gained = 0;
  let lost = 0;
  let freqGained = 0;
  let freqLost = 0;

  for (const word of affected) {
    const wasCorrect = correct.has(word);
    const g2p = evaluateWordTraced(modified, word).phonemes.map(stripStress).join(' ');
    const nowCorrect = g2p === testData.cmuStressless[word];
    const freq = testData.freqs[word]!;

    if (!wasCorrect && nowCorrect) {
      gained++;
      freqGained += freq;
    }
    if (wasCorrect && !nowCorrect) {
      lost++;
      freqLost += freq;
    }
  }

  return { delta: gained - lost, freqDelta: freqGained - freqLost, gained, lost };
}

export function signed(value: number): string {
  return (value >= 0 ? '+' : '') + value.toString();
}

/**
 * Load everything a single-rule experiment needs, honouring the optional LETTER
 * argument, and report the baseline accuracy.
 */
export async function loadExperiment(): Promise<
  Baseline & { rules: Record<string, string[]>; letters: string[] }
> {
  const letterFilter = process.argv[2]?.toUpperCase();

  console.log('Loading dictionary and frequencies...');
  const testData = await loadTestData();

  console.log('Parsing NRL rules...');
  const rules = parseNRLRules();
  const letters = letterFilter ? [letterFilter] : Object.keys(rules).sort();

  console.log('Compiling baseline rules...');
  const compiled = compileRules(rules);

  console.log('Tracing all words against baseline...');
  const { ruleWords, baselineCorrect, baselineCorrectCount, baselineFreqCorrect } = traceAllWords(
    compiled,
    testData
  );

  const freqTotal = Object.values(testData.freqs).reduce((s, f) => s + f, 0);
  console.log(
    `Baseline: ${baselineCorrectCount}/${testData.words.length} = ` +
      `${((baselineCorrectCount / testData.words.length) * 100).toFixed(2)}% words, ` +
      `${((baselineFreqCorrect / freqTotal) * 100).toFixed(2)}% freq\n`
  );

  return { testData, compiled, ruleWords, correct: baselineCorrect, rules, letters };
}

/** Print outcomes as a table, biggest freq delta first; sorts them in place. */
export function printOutcomes(
  results: (Outcome & { affected: number; label: string })[],
  lastColumn: string,
  width: number
): void {
  results.sort((a, b) => b.freqDelta - a.freqDelta || b.delta - a.delta);

  console.log(`freq delta | delta  | +gained  -lost  | affected | ${lastColumn}`);
  console.log('-'.repeat(width));

  for (const r of results) {
    console.log(
      `${signed(r.freqDelta).padStart(10)} | ` +
        `${signed(r.delta).padStart(6)} | ` +
        `+${r.gained.toString().padStart(5)} -${r.lost.toString().padStart(5)} | ` +
        `${r.affected.toString().padStart(8)} | ` +
        r.label
    );
  }
}
