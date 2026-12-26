#!/usr/bin/env -S npx vite-node --script
/**
 * Orthotactic probability hill climb.
 *
 * Evaluates phoneme→grapheme mappings by how "English-looking" the resulting
 * respelled words are, using character bigram statistics trained on English.
 *
 * Metric: average log bigram probability of respelled words, frequency-weighted.
 * This measures whole-word naturalness rather than isolated grapheme properties.
 */

import {
  getDictionary,
  getWordFrequency,
  loadDictionary,
  loadFrequencies,
} from '@ingglish/dictionary';
import { runWordScoreSearch } from './search/word-score-search.js';

export async function main() {
  await Promise.all([loadDictionary(), loadFrequencies()]);
  const cmudict = getDictionary();
  const allWords = Object.keys(cmudict).filter((w) => cmudict[w]?.length > 0);

  // ============================================================
  // Bigram model (trained on English words from CMU dictionary)
  // ============================================================

  /** Word boundary marker */
  const BOUNDARY = '^';
  const END = '$';
  const SMOOTHING_K = 0.01;

  /** All characters that appear in the bigram model */
  const alphabet = new Set<string>();

  /** Raw bigram counts: key = `${char1}${char2}` */
  const bigramCounts = new Map<string, number>();
  /** Unigram counts (for computing conditional probabilities) */
  const unigramCounts = new Map<string, number>();

  // Train on all CMU dictionary words (original English spellings)
  // Token-weighted: each word's contribution = log(frequency + 1)
  for (const word of allWords) {
    const w = word.toLowerCase();
    // Skip words with non-alpha characters
    if (/[^a-z]/.test(w)) continue;

    const freq = getWordFrequency(w) ?? 0;
    const weight = Math.log(freq + 1);

    const chars = BOUNDARY + w + END;
    for (let i = 0; i < chars.length - 1; i++) {
      const c1 = chars[i]!;
      const c2 = chars[i + 1]!;
      alphabet.add(c1);
      alphabet.add(c2);
      const key = c1 + c2;
      bigramCounts.set(key, (bigramCounts.get(key) ?? 0) + weight);
      unigramCounts.set(c1, (unigramCounts.get(c1) ?? 0) + weight);
    }
  }

  const vocabSize = alphabet.size;

  /** Log probability of a bigram with add-k smoothing */
  function logBigramProb(c1: string, c2: string): number {
    const count = bigramCounts.get(c1 + c2) ?? 0;
    const total = unigramCounts.get(c1) ?? 0;
    return Math.log((count + SMOOTHING_K) / (total + SMOOTHING_K * vocabSize));
  }

  /** Score a word: average log bigram probability */
  function scoreWord(word: string): number {
    const w = word.toLowerCase();
    const chars = BOUNDARY + w + END;
    const numBigrams = chars.length - 1;
    if (numBigrams === 0) return -Infinity;

    let sum = 0;
    for (let i = 0; i < numBigrams; i++) {
      sum += logBigramProb(chars[i]!, chars[i + 1]!);
    }
    return sum / numBigrams;
  }

  await runWordScoreSearch({
    name: 'orthotactic score',
    impactName: 'orthotactic',
    bestLabel: 'most English-looking',
    worstLabel: 'least English-looking',
    scoreWord,
    formatAggregate: (v) => v.toFixed(4),
    formatDelta: (v) => v.toFixed(4),
    formatWordScore: (v) => v.toFixed(3),
    deltaCell: (v) => v.toFixed(4).padEnd(10),
    deltaHeading: 'Δ Score   '.padEnd(10),
    tableWidth: 65,
  });
}

if (process.argv[1]?.includes('orthotactic-search')) main().catch(console.error);
