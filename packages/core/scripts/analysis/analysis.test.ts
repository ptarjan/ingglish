import { expect, it } from 'vitest';
import { run, type Script } from '../run-script.js';

it.each<[string, Script, string[], RegExp]>([
  [
    'collision-deltas',
    () => import('./collision-deltas.js'),
    ['AH=u', 'R:AH=u'],
    /## Command line: AH=u R:AH=u\ncollisions \+/,
  ],
  [
    'round-trip-rate',
    () => import('./round-trip-rate.js'),
    ['--limit=2000'],
    /Round trip: \d+ of 2000 words/,
  ],
  [
    'exhaustive-search',
    () => import('./exhaustive-search.js'),
    ['--limit=2'],
    /Baseline: \d+ identical/,
  ],
  ['familiarity-search', () => import('./familiarity-search.js'), ['--limit=2'], /familiarity/i],
  [
    'g2p-roundtrip-search',
    () => import('./g2p-roundtrip-search.js'),
    ['--limit=2'],
    /pronounceability/i,
  ],
  ['orthotactic-search', () => import('./orthotactic-search.js'), ['--limit=2'], /orthotactic/i],
  ['inflection-errors', () => import('./inflection-errors.js'), [], /stem's: \d+$/m],
])(
  '%s',
  async (_name, script, args, expected) => {
    expect(await run(script, args)).toMatch(expected);
  },
  120_000
);
