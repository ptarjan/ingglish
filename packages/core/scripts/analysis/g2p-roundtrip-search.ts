#!/usr/bin/env -S npx vite-node --script
/**
 * G2P round-trip pronounceability hill climb.
 *
 * Evaluates phoneme→grapheme mappings by feeding the resulting Ingglish
 * spellings back through the G2P model and comparing predicted phonemes
 * against the original CMU phonemes. This directly measures "would an
 * English reader pronounce this correctly?"
 *
 * Metric: frequency-weighted phoneme recovery rate (0.0–1.0).
 */

import { wordToArpabet } from '@ingglish/g2p';
import { stripStress } from '@ingglish/phonemes';
import { runWordScoreSearch } from './search/word-score-search.js';

// ============================================================
// Levenshtein distance on string arrays (phoneme sequences)
// ============================================================

/** Levenshtein distance between two string arrays. Single-row DP. */
function levenshtein(a: string[], b: string[]): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  // prev[j] = distance between a[0..i-1] and b[0..j]
  let prev = new Uint16Array(n + 1);
  let curr = new Uint16Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1]! + 1, prev[j - 1]! + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n]!;
}

// ============================================================
// G2P round-trip scoring
// ============================================================

/** Score a single word: 1 - levenshtein(predicted, original) / max(len) */
function scoreWordG2P(ingglishSpelling: string, originalPhonemes: string[]): number {
  const predicted = wordToArpabet(ingglishSpelling).map((p) => stripStress(p));
  const original = originalPhonemes.map((p) => stripStress(p));
  const maxLen = Math.max(predicted.length, original.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(predicted, original) / maxLen;
}

const percent = (value: number, digits: number) => `${(value * 100).toFixed(digits)}%`;

export async function main() {
  await runWordScoreSearch({
    name: 'pronounceability',
    impactName: 'pronounceability',
    bestLabel: 'best G2P round-trip',
    worstLabel: 'worst G2P round-trip',
    scoreWord: scoreWordG2P,
    formatAggregate: (v) => percent(v, 2),
    formatDelta: (v) => percent(v, 3),
    formatWordScore: (v) => percent(v, 1),
    deltaCell: (v) => `${(v * 100).toFixed(3).padEnd(12)}%`,
    deltaHeading: 'Δ Score     ',
    tableWidth: 70,
  });
}

if (process.argv[1]?.includes('g2p-roundtrip-search')) main().catch(console.error);
