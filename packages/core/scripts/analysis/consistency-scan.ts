/**
 * What the scans for inconsistent CMU pronunciations share: the words they look
 * through and the shape of their report.
 */
import { getDictionary, loadDictionary, loadFrequencies } from '@ingglish/dictionary';
import { stripStress } from '@ingglish/phonemes';

/** The dictionary and its words, without variant entries like "(2)". */
export async function loadScanWords() {
  await loadDictionary();
  await loadFrequencies();
  const cmudict = getDictionary();
  const allWords = Object.keys(cmudict).filter((w) => cmudict[w]?.length > 0 && !w.includes('('));
  return { cmudict, allWords, wordSet: new Set(allWords) };
}

export function stripStressAll(phonemes: string[]): string[] {
  return phonemes.map((p) => stripStress(p));
}

export function printHeading(title: string): void {
  console.log('='.repeat(90));
  console.log(title);
  console.log('='.repeat(90));
}

/** The closing summary: the 30 most frequent difference patterns. */
export function printDifferencePatterns(patterns: string[]): void {
  printHeading('SUMMARY OF DIFFERENCE PATTERNS');

  const counts = new Map<string, number>();
  for (const pattern of patterns) counts.set(pattern, (counts.get(pattern) ?? 0) + 1);

  console.log('\nMost common phoneme difference patterns:\n');
  for (const [pattern, count] of [...counts].sort((a, b) => b[1] - a[1]).slice(0, 30)) {
    console.log(`  ${String(count).padStart(4)}x  ${pattern}`);
  }
}
