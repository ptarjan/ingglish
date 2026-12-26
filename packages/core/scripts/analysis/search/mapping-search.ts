/**
 * The search loop shared by the mapping searches: try every grapheme for every
 * phoneme, keep the changes a script's metric likes that add no collisions,
 * then apply them together, best first. Each script supplies the metric.
 */
import { ARPABET_TO_INGGLISH_MAP, stripStress } from '@ingglish/phonemes';
import type { Corpus } from './corpus.js';
import {
  BASELINE_STRESS_OVERRIDES,
  getCollisionCount,
  hasSpellingConflict,
  phonemesToSpelling,
} from './spelling.js';

/** Every single-letter and two-letter grapheme the searches try. */
export const ALL_OPTIONS: readonly string[] = [
  ...'abcdefghijklmnopqrstuvwxyz',
  ...(
    'th sh ch ng zh dh ph wh ck gh aa ae ai ao au aw ay ea ee ei eo er eu ew ey ' +
    'ia ie io ir oa oe oi oo or ou ow oy ua ue ui uo ur uu uy'
  ).split(' '),
];

/** A new spelling for a base phoneme, or for one stressed form of it. */
export interface Change {
  from: string;
  key: string;
  to: string;
  type: 'base' | 'stress';
}

export interface SearchOptions {
  /** Reject a spelling another phoneme already uses. */
  checkSpellingConflicts: boolean;
}

export interface PhaseResult<S> {
  improvements: (Change & S)[];
  skippedCollisions: number;
  skippedConflicts: number;
  skippedNotBetter: number;
  tested: number;
}

/** Parse --limit=N, the number of phonemes each phase tests. */
export function parsePhonemeLimit(): number {
  const limitArg = process.argv.find((a) => a.startsWith('--limit='));
  return limitArg ? parseInt(limitArg.split('=')[1]!) : Infinity;
}

export function basePhonemes(limit: number): string[] {
  return Object.keys(ARPABET_TO_INGGLISH_MAP).slice(0, limit);
}

/** Lists the stress-0 phonemes in the dictionary and returns the ones to test. */
export function stressPhonemes(corpus: Corpus, limit: number): string[] {
  const found = [...corpus.wordsWithRawPhoneme.keys()].filter((p) => p.endsWith('0')).sort();
  console.log(`Found ${found.length} stress-0 phonemes: ${found.join(', ')}\n`);
  return found.slice(0, limit);
}

export function affectedWords(corpus: Corpus, type: Change['type'], key: string): string[] {
  const index = type === 'base' ? corpus.wordsWithPhoneme : corpus.wordsWithRawPhoneme;
  return index.get(key) ?? [];
}

/** The mapping and stress overrides with one change made to them. */
export function withChange(
  { key, to, type }: Pick<Change, 'key' | 'to' | 'type'>,
  map: Record<string, string> = ARPABET_TO_INGGLISH_MAP,
  stressOverrides: Record<string, string> = BASELINE_STRESS_OVERRIDES
): { map: Record<string, string>; stressOverrides: Record<string, string> } {
  return type === 'base'
    ? { map: { ...map, [key]: to }, stressOverrides }
    : { map, stressOverrides: { ...stressOverrides, [key]: to } };
}

/**
 * Try every grapheme for each phoneme. `evaluate` returns the metric's numbers
 * for a change that improves it, or null. The collision check is expensive, so
 * it only runs for those.
 */
export function searchPhase<S>(
  corpus: Corpus,
  type: Change['type'],
  keys: string[],
  baselineCollisions: number,
  { checkSpellingConflicts }: SearchOptions,
  evaluate: (key: string, option: string) => null | S
): PhaseResult<S> {
  const result: PhaseResult<S> = {
    improvements: [],
    skippedCollisions: 0,
    skippedConflicts: 0,
    skippedNotBetter: 0,
    tested: 0,
  };

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!;
    const from =
      type === 'base'
        ? ARPABET_TO_INGGLISH_MAP[key]!
        : (BASELINE_STRESS_OVERRIDES[key] ?? ARPABET_TO_INGGLISH_MAP[stripStress(key)]!);
    const progressPct = (((i + 1) / keys.length) * 100).toFixed(0);
    process.stdout.write(
      `\r[${progressPct}%] Testing ${key.padEnd(type === 'base' ? 3 : 4)} (${i + 1}/${keys.length})...`
    );

    for (const to of ALL_OPTIONS) {
      if (to === from) continue;
      result.tested++;

      if (
        checkSpellingConflicts &&
        hasSpellingConflict(key, to, ARPABET_TO_INGGLISH_MAP, BASELINE_STRESS_OVERRIDES)
      ) {
        result.skippedConflicts++;
        continue;
      }

      const score = evaluate(key, to);
      if (score === null) {
        result.skippedNotBetter++;
        continue;
      }

      const { map, stressOverrides } = withChange({ key, to, type });
      if (getCollisionCount(corpus, map, stressOverrides) > baselineCollisions) {
        result.skippedCollisions++;
        continue;
      }

      result.improvements.push({ from, key, to, type, ...score });
    }
  }
  console.log(); // newline after progress

  return result;
}

export function printPhaseStats(
  heading: string,
  result: PhaseResult<unknown>,
  { checkSpellingConflicts }: SearchOptions
): void {
  console.log(`\n${heading}`);
  console.log(`  - ${result.skippedNotBetter} skipped (not better)`);
  console.log(`  - ${result.skippedCollisions} skipped (would add collisions)`);
  if (checkSpellingConflicts) {
    console.log(`  - ${result.skippedConflicts} skipped (spelling conflict)`);
  }
  console.log(`  - ${result.improvements.length} valid improvements found`);
}

/**
 * Apply the improvements in the order given, one per phoneme, leaving out any
 * that clash with the ones already applied.
 */
export function combineChanges<C extends Change>(
  corpus: Corpus,
  improvements: C[],
  baselineCollisions: number,
  { checkSpellingConflicts }: SearchOptions,
  describe: (change: C) => string
): { applied: C[]; map: Record<string, string>; stressOverrides: Record<string, string> } {
  let best = {
    map: { ...ARPABET_TO_INGGLISH_MAP } as Record<string, string>,
    stressOverrides: { ...BASELINE_STRESS_OVERRIDES },
  };
  const applied: C[] = [];
  const seen = new Set<string>();

  for (const change of improvements) {
    const { from, key, to, type } = change;
    const id = `${type}:${key}`;
    if (seen.has(id)) continue;
    const label = `${key}: ${from} → ${to}`;
    const suffix = type === 'stress' ? ' [stress]' : '';

    if (checkSpellingConflicts && hasSpellingConflict(key, to, best.map, best.stressOverrides)) {
      console.log(`✗ Skipped ${label} (spelling conflict)${suffix}`);
      continue;
    }

    const candidate = withChange(change, best.map, best.stressOverrides);
    if (getCollisionCount(corpus, candidate.map, candidate.stressOverrides) > baselineCollisions) {
      console.log(`✗ Skipped ${label} (would add collisions)${suffix}`);
      continue;
    }

    best = candidate;
    applied.push(change);
    seen.add(id);
    console.log(`✓ Applied ${label} (${describe(change)})${suffix}`);
  }

  return { applied, ...best };
}

/** The most frequent words a change touches, spelled before and after it. */
export function changeExamples(
  corpus: Corpus,
  change: Change,
  frequency: (word: string) => number
): { freq: number; newSpelling: string; oldSpelling: string; word: string }[] {
  const { map, stressOverrides } = withChange(change);
  return affectedWords(corpus, change.type, change.key)
    .map((word) => ({ word, freq: frequency(word) }))
    .sort((a, b) => b.freq - a.freq)
    .slice(0, 5)
    .map(({ word, freq }) => {
      const raw = corpus.wordRawPhonemes.get(word)!;
      return {
        freq,
        newSpelling: phonemesToSpelling(raw, map, stressOverrides),
        oldSpelling: phonemesToSpelling(raw, ARPABET_TO_INGGLISH_MAP, BASELINE_STRESS_OVERRIDES),
        word,
      };
    });
}
