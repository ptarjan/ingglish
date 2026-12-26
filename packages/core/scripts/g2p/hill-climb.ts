#!/usr/bin/env -S npx vite-node --script
/**
 * Automated hill-climbing optimizer for NRL G2P pattern rules.
 *
 * Iteratively applies the best single-rule changes (removals, adjacent swaps)
 * until no further improvements are found. Each round:
 *   1. Tests removing each rule → picks best positive-delta removal
 *   2. Tests swapping each adjacent pair → picks best positive-delta swap
 *   3. Applies the single best change from either category
 *   4. Repeats until no improvement found
 *
 * Outputs a summary of all applied changes and the final accuracy.
 *
 * Usage: npx tsx --conditions=source packages/core/scripts/g2p/hill-climb.ts [--apply]
 *   --apply: actually write changes to g2p-rules.ts (default: dry run)
 *
 * TODO: Also test moving rules to non-adjacent positions (e.g. rule at index 5 → index 0).
 * TODO: Test adding new rules from a candidate pool.
 * TODO: Test cross-letter reordering.
 */
import {
  compileRules,
  loadTestData,
  parseNRLRules,
  traceAllWords,
  writeNRLRules,
} from './eval-g2p';
import {
  type Baseline,
  type Outcome,
  removeRule,
  scoreRuleChange,
  signed,
  swapRules,
  wordsOfEither,
} from './rule-changes';

interface Change extends Outcome {
  type: 'removal' | 'swap';
  letter: string;
  description: string;
}

function isBetter(candidate: Change, current: Change | null): boolean {
  if (current === null) return true;
  // Primary: frequency-weighted delta
  if (candidate.freqDelta > current.freqDelta) return true;
  if (candidate.freqDelta < current.freqDelta) return false;
  // Secondary: word count delta
  return candidate.delta > current.delta;
}

/** Keep a change if it improves freq-weighted accuracy, or word count at no freq cost. */
function consider(
  best: Change | null,
  type: Change['type'],
  letter: string,
  description: string,
  outcome: Outcome
): Change | null {
  if (!(outcome.freqDelta > 0 || (outcome.delta > 0 && outcome.freqDelta >= 0))) return best;
  const candidate: Change = { type, letter, description, ...outcome };
  return isBetter(candidate, best) ? candidate : best;
}

function findBestRemoval(rules: Record<string, string[]>, baseline: Baseline): Change | null {
  let best: Change | null = null;

  for (const [letter, letterRules] of Object.entries(rules)) {
    for (let i = 0; i < letterRules.length; i++) {
      const ruleStr = letterRules[i]!;
      const affected = baseline.ruleWords[ruleStr];
      if (!affected || affected.length === 0) continue;

      const outcome = scoreRuleChange(baseline, letter, removeRule(letterRules, i), affected);
      best = consider(best, 'removal', letter, `Remove ${letter}[${i}] ${ruleStr}`, outcome);
    }
  }

  return best;
}

function findBestSwap(rules: Record<string, string[]>, baseline: Baseline): Change | null {
  let best: Change | null = null;

  for (const [letter, letterRules] of Object.entries(rules)) {
    for (let i = 0; i < letterRules.length - 1; i++) {
      const ruleA = letterRules[i]!;
      const ruleB = letterRules[i + 1]!;

      const affected = wordsOfEither(baseline.ruleWords, ruleA, ruleB);
      if (affected.size === 0) continue;

      const outcome = scoreRuleChange(baseline, letter, swapRules(letterRules, i, i + 1), affected);
      const description = `Swap ${letter}[${i}↔${i + 1}]: move "${ruleB}" before "${ruleA}"`;
      best = consider(best, 'swap', letter, description, outcome);
    }
  }

  return best;
}

function applyChange(rules: Record<string, string[]>, change: Change): Record<string, string[]> {
  const newRules = { ...rules };
  const letterRules = rules[change.letter]!;

  if (change.type === 'removal') {
    // Parse the index from the description
    const m = /\[(\d+)\]/.exec(change.description);
    if (!m) throw new Error('Cannot parse removal index from: ' + change.description);
    newRules[change.letter] = removeRule(letterRules, parseInt(m[1]!, 10));
  } else {
    const m = /\[(\d+)↔(\d+)\]/.exec(change.description);
    if (!m) throw new Error('Cannot parse swap indices from: ' + change.description);
    newRules[change.letter] = swapRules(letterRules, parseInt(m[1]!, 10), parseInt(m[2]!, 10));
  }

  return newRules;
}

export async function main() {
  const doApply = process.argv.includes('--apply');
  const maxRoundsArg = process.argv.find((a) => a.startsWith('--max-rounds='));
  const maxRounds = maxRoundsArg ? parseInt(maxRoundsArg.split('=')[1]) : Infinity;

  console.log('Loading dictionary and frequencies...');
  const testData = await loadTestData();

  console.log('Parsing NRL rules...');
  let rules = parseNRLRules();

  const appliedChanges: Change[] = [];
  let round = 0;

  while (round < maxRounds) {
    round++;
    console.log(`\n${'='.repeat(60)}`);
    console.log(`Round ${round}`);
    console.log('='.repeat(60));

    const baselineCompiled = compileRules(rules);
    const { ruleWords, baselineCorrect, baselineCorrectCount, baselineFreqCorrect } = traceAllWords(
      baselineCompiled,
      testData
    );

    const freqTotal = Object.values(testData.freqs).reduce((s, f) => s + f, 0);
    const totalRules = Object.values(rules).reduce((s, r) => s + r.length, 0);
    console.log(
      `Rules: ${totalRules}, Words: ${baselineCorrectCount}/${testData.words.length} = ${((baselineCorrectCount / testData.words.length) * 100).toFixed(2)}%, Freq: ${((baselineFreqCorrect / freqTotal) * 100).toFixed(2)}%`
    );

    console.log('Testing removals...');
    const baseline = {
      testData,
      compiled: baselineCompiled,
      ruleWords,
      correct: baselineCorrect,
    };
    const bestRemoval = findBestRemoval(rules, baseline);
    if (bestRemoval) {
      console.log(
        `  Best removal: ${bestRemoval.description} → +${bestRemoval.delta} words (freq ${signed(bestRemoval.freqDelta)})`
      );
    } else {
      console.log('  No beneficial removals found');
    }

    console.log('Testing swaps...');
    const bestSwap = findBestSwap(rules, baseline);
    if (bestSwap) {
      console.log(
        `  Best swap: ${bestSwap.description} → +${bestSwap.delta} words (freq ${signed(bestSwap.freqDelta)})`
      );
    } else {
      console.log('  No beneficial swaps found');
    }

    // Pick the best change (primary: freq delta, secondary: word count)
    let best: Change | null = null;
    if (bestRemoval && bestSwap) {
      best = isBetter(bestRemoval, bestSwap) ? bestRemoval : bestSwap;
    } else {
      best = bestRemoval ?? bestSwap;
    }

    if (!best) {
      console.log('\nNo improvements found. Hill-climbing complete.');
      break;
    }

    console.log(
      `\n→ Applying: ${best.description} (freq ${signed(best.freqDelta)}, ${signed(best.delta)} words)`
    );
    rules = applyChange(rules, best);
    appliedChanges.push(best);
  }

  // Final summary
  const finalCompiled = compileRules(rules);
  const { baselineCorrectCount: finalCorrect } = traceAllWords(finalCompiled, testData);
  const totalRules = Object.values(rules).reduce((s, r) => s + r.length, 0);

  console.log(`\n${'='.repeat(60)}`);
  console.log('HILL-CLIMBING SUMMARY');
  console.log('='.repeat(60));
  const freqTotal = Object.values(testData.freqs).reduce((s, f) => s + f, 0);
  const { baselineFreqCorrect: finalFreqCorrect } = traceAllWords(finalCompiled, testData);
  console.log(`Rounds: ${appliedChanges.length}`);
  console.log(`Final rules: ${totalRules}`);
  console.log(
    `Final: ${finalCorrect}/${testData.words.length} = ${((finalCorrect / testData.words.length) * 100).toFixed(2)}% words, ${((finalFreqCorrect / freqTotal) * 100).toFixed(2)}% freq`
  );
  console.log(`\nApplied changes:`);
  for (const c of appliedChanges) {
    console.log(`  freq ${signed(c.freqDelta)}, ${signed(c.delta)} words: ${c.description}`);
  }

  if (doApply && appliedChanges.length > 0) {
    console.log('\nWriting optimized rules to g2p-rules.ts...');
    writeNRLRules(rules);
    console.log('Done! Rules written to g2p-rules.ts.');
  }
}

if (process.argv[1]?.includes('hill-climb')) main().catch(console.error);
