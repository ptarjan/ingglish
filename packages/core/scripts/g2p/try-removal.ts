#!/usr/bin/env -S npx vite-node --script
/**
 * Systematically test removing each NRL rule and measure accuracy delta.
 *
 * For each rule, removes it from the rule set, re-evaluates only the
 * affected words (words where that rule fired), and reports the net
 * change in correct words and frequency-weighted accuracy.
 *
 * Usage: npx tsx --conditions=source packages/core/scripts/g2p/try-removal.ts [LETTER]
 *   LETTER = optional single letter to test (default: all letters)
 *
 * Output is sorted by biggest positive freq delta first (best removals on top).
 */
import {
  loadExperiment,
  type Outcome,
  printOutcomes,
  removeRule,
  scoreRuleChange,
} from './rule-changes';

export async function main() {
  const experiment = await loadExperiment();
  const { rules, letters, ruleWords } = experiment;

  const results: (Outcome & { affected: number; label: string; rule: string; where: string })[] =
    [];

  for (const letter of letters) {
    const letterRules = rules[letter];
    if (!letterRules) continue;

    for (let i = 0; i < letterRules.length; i++) {
      const rule = letterRules[i]!;
      const affected = ruleWords[rule];
      if (!affected || affected.length === 0) continue;

      const where = `${letter}[${i}]`;
      results.push({
        ...scoreRuleChange(experiment, letter, removeRule(letterRules, i), affected),
        affected: affected.length,
        label: `${where} ${rule}`,
        rule,
        where,
      });
    }
  }

  console.log('=== Rule Removal Results (sorted by freq delta) ===\n');
  printOutcomes(results, 'rule', 95);

  const freqPositive = results.filter((r) => r.freqDelta > 0);
  const freqNeutral = results.filter((r) => r.freqDelta === 0);
  const freqNegative = results.filter((r) => r.freqDelta < 0);
  console.log(
    `\nSummary: ${freqPositive.length} freq-positive, ${freqNeutral.length} neutral, ${freqNegative.length} freq-negative removals`
  );

  const best = freqPositive[0];
  if (best) {
    console.log(
      `\nBest removal: ${best.rule} (${best.where}) → freq +${best.freqDelta}, +${best.delta} words`
    );
  }
}

if (process.argv[1]?.includes('try-removal')) main().catch(console.error);
