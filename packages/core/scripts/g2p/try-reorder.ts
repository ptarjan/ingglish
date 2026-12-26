#!/usr/bin/env -S npx vite-node --script
/**
 * Systematically test reordering NRL rules and measure accuracy delta.
 *
 * For each pair of rules in a letter section, tries moving the later rule
 * before the earlier one. Only tests pairs where both rules have overlapping
 * word sets (meaning reorder could actually change outcomes).
 *
 * Usage: npx tsx --conditions=source packages/core/scripts/g2p/try-reorder.ts [LETTER]
 *   LETTER = optional single letter to test (default: all letters)
 *
 * Output is sorted by biggest positive freq delta first (best reorders on top).
 *
 * TODO: Also test moving rules to other positions (not just adjacent swaps).
 * TODO: Test promoting rules from later letter sections (cross-letter reorder).
 */
import {
  loadExperiment,
  type Outcome,
  printOutcomes,
  scoreRuleChange,
  swapRules,
  wordsOfEither,
} from './rule-changes';

export async function main() {
  const experiment = await loadExperiment();
  const { rules, letters, ruleWords } = experiment;

  const results: (Outcome & { affected: number; label: string; where: string })[] = [];

  for (const letter of letters) {
    const letterRules = rules[letter];
    if (!letterRules || letterRules.length < 2) continue;

    console.log(`Testing ${letter} (${letterRules.length} rules)...`);

    for (let i = 0; i < letterRules.length - 1; i++) {
      const ruleA = letterRules[i]!;
      const ruleB = letterRules[i + 1]!;

      const affected = wordsOfEither(ruleWords, ruleA, ruleB);
      if (affected.size === 0) continue;

      const outcome = scoreRuleChange(
        experiment,
        letter,
        swapRules(letterRules, i, i + 1),
        affected
      );
      if (outcome.delta !== 0 || outcome.freqDelta !== 0) {
        const where = `${letter}[${i + 1}→${i}]`;
        results.push({
          ...outcome,
          affected: affected.size,
          label: `${where} move "${ruleB}" before "${ruleA}"`,
          where,
        });
      }
    }
  }

  console.log('\n=== Adjacent Swap Results (sorted by freq delta) ===\n');
  printOutcomes(results, 'swap', 110);

  const freqPositive = results.filter((r) => r.freqDelta > 0);
  const freqNegative = results.filter((r) => r.freqDelta < 0);
  console.log(
    `\nSummary: ${freqPositive.length} freq-positive, ${freqNegative.length} freq-negative swaps`
  );
  console.log(`(${results.length} swaps had non-zero effect)`);

  const best = freqPositive[0];
  if (best) {
    console.log(`\nBest swap: ${best.where} → freq +${best.freqDelta}, +${best.delta} words`);
  }
}

if (process.argv[1]?.includes('try-reorder')) main().catch(console.error);
