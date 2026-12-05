/**
 * Counts dictionary entries whose spelling contains each letter pattern in the
 * English guides (docs/english-spelling-rules.md and docs/english-spelling-choices.md).
 * A count says how many entries have the letters, whatever sound they make there.
 *
 * Usage: npx tsx --conditions=source packages/core/scripts/spelling-pattern-counts.ts
 */
import { loadDictionary } from '@ingglish/dictionary';

const DOUBLED = [...'lstrnpfmcdgbz'].map((c): [string, RegExp] => [c + c, new RegExp(c + c)]);

/** The rows of the guide's summary table. */
const RULES: [string, RegExp][] = [
  ['er / ir / ur', /er|ir|ur/],
  ['doubled consonant', /([b-df-hj-np-tv-z])\1/],
  ['ar', /ar/],
  ['ng', /ng/],
  ['or', /or/],
  ['vowel + consonant + final e', /[aeiou][^aeiou]e$/],
  ['ch', /ch/],
  ['g before e, i, y', /g[eiy]/],
  ['c before e, i, y', /c[eiy]/],
  ['final -ed', /ed$/],
  ['final -ing', /ing$/],
  ['ie', /ie/],
  ['ea', /ea/],
  ['ck', /ck/],
  ['sh', /sh/],
  ['ou', /ou/],
  ['th', /th/],
  ['au / aw', /au|aw/],
  ['ee', /ee/],
  ['ai', /ai/],
];

const OTHERS: [string, RegExp][] = [
  ['er', /er/],
  ['ir', /ir/],
  ['ur', /ur/],
  ['ough', /ough/],
  ['final -ence / -ance', /(ence|ance)$/],
  ['s between vowel letters', /[aeiou]s[aeiou]/],
];

export async function main() {
  const words = Object.keys(await loadDictionary());
  const total = words.length;

  const report = (title: string, patterns: [string, RegExp][]) => {
    console.log(`\n=== ${title} ===\n`);
    for (const [name, pattern] of patterns) {
      const n = words.filter((w) => pattern.test(w)).length;
      const pct = ((n / total) * 100).toFixed(1);
      console.log(`  ${n.toString().padStart(6)}  ${pct.padStart(5)}%  ${name}`);
    }
  };

  console.log(`${total} dictionary entries`);
  report('Summary table', RULES);
  report('Each doubled consonant', DOUBLED);
  report('Other figures', OTHERS);

  const any = words.filter((w) => RULES.some(([, pattern]) => pattern.test(w))).length;
  console.log(`\n${any} entries (${((any / total) * 100).toFixed(1)}%) contain at least one`);
  console.log('summary-table pattern');
}

if (process.argv[1]?.includes('spelling-pattern-counts')) main().catch(console.error);
