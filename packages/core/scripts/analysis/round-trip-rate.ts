#!/usr/bin/env -S npx vite-node --script
/**
 * How well Ingglish reads back, over every dictionary word made only of letters.
 *
 * - Round trip: English -> Ingglish -> English gives the same word. A homophone
 *   ("write" coming back as "right") counts as a failure.
 * - Reading by rule: the sounds the reverse parser gets from the spelling alone are
 *   the word's own sounds, ignoring stress. The second figure counts "air" (chair,
 *   admire) and "eer" (beer, here) as right for either of the two sounds each covers.
 * - Reading consistency: the feedforward ratio used for other spelling systems. For
 *   each grapheme, how often it has its commonest sound, divided by how often it
 *   appears. A vowel before R counts as one grapheme with the R ("air"). Entropy is
 *   the uncertainty, in bits, left about the sound once the grapheme is known.
 *   Letters that could be split two ways ("sh" in "mishap") are not counted here;
 *   reading by rule catches them.
 *
 * Run from packages/core: npx vite-node --script scripts/analysis/round-trip-rate.ts
 */

import {
  getCorpusTotal,
  getDictionary,
  getWordFrequency,
  loadDictionary,
  loadFrequencies,
  loadReverseDictionary,
} from '@ingglish/dictionary';
import { arpabetToIngglish, ingglishToArpabet, stripStress } from '@ingglish/phonemes';
import { loadLangDict, reverseTranslateSync, translateSync } from '../../src/index.js';

const pct = (n: number, d: number) => `${((n / d) * 100).toFixed(2)}%`;
const mergeAirEer = (sounds: string | undefined) =>
  sounds?.replaceAll(/\bAY R\b/g, 'EH R').replaceAll(/\bIY R\b/g, 'IH R');
const isVowel = (phoneme: string) => /\d$/.test(phoneme);

/** Split a word's phonemes into the units that get one grapheme each. */
function units(phonemes: string[]): string[][] {
  const out: string[][] = [];
  for (let i = 0; i < phonemes.length; i++) {
    if (isVowel(phonemes[i]!) && phonemes[i + 1] === 'R') {
      out.push([phonemes[i]!, 'R']);
      i++;
    } else out.push([phonemes[i]!]);
  }
  return out;
}

/** Counts per grapheme and sound, summarised as a consistency ratio and an entropy. */
class Consistency {
  private readonly graphemes = new Map<string, Map<string, number>>();

  add(grapheme: string, sound: string, weight: number): void {
    let sounds = this.graphemes.get(grapheme);
    if (!sounds) this.graphemes.set(grapheme, (sounds = new Map()));
    sounds.set(sound, (sounds.get(sound) ?? 0) + weight);
  }

  report(label: string): void {
    let total = 0;
    let commonest = 0;
    let bits = 0;
    const ambiguous: { line: string; weight: number }[] = [];
    for (const [grapheme, sounds] of this.graphemes) {
      const ranked = [...sounds].sort((a, b) => b[1] - a[1]).filter(([, n]) => n > 0);
      const sum = ranked.reduce((acc, [, n]) => acc + n, 0);
      if (sum === 0) continue;
      total += sum;
      commonest += ranked[0]![1];
      for (const [, n] of ranked) bits -= n * Math.log2(n / sum);
      if (ranked.length > 1) {
        const shares = ranked.map(([sound, n]) => `${sound} ${pct(n, sum)}`).join(', ');
        ambiguous.push({ line: `  ${grapheme}: ${shares}`, weight: sum - ranked[0]![1] });
      }
    }
    console.log(
      `\nReading consistency, ${label}: ${(commonest / total).toFixed(4)}, ` +
        `entropy ${(bits / total).toFixed(4)} bits per grapheme`
    );
    console.log('Graphemes with more than one sound, most ambiguous text first:');
    ambiguous.sort((a, b) => b.weight - a.weight);
    for (const { line } of ambiguous) console.log(line);
  }
}

export async function main() {
  await Promise.all([
    loadDictionary(),
    loadReverseDictionary(),
    loadFrequencies(),
    loadLangDict('en'),
  ]);
  const dict = getDictionary();
  const corpusTotal = getCorpusTotal();
  const limitArg = process.argv.find((a) => a.startsWith('--limit='));
  const words = Object.keys(dict)
    .filter((w) => /^[a-z]+$/.test(w) && dict[w]!.length > 0)
    .slice(0, limitArg ? Number(limitArg.split('=')[1]) : undefined);

  let totalFreq = 0;
  const notBack: [string, number][] = [];
  const misread: [string, number][] = [];
  const misreadBeyondAirEer: [string, number][] = [];
  const byWord = new Consistency();
  const byText = new Consistency();

  for (const word of words) {
    const freq = getWordFrequency(word) ?? 0;
    totalFreq += freq;
    const spelling = translateSync(word);
    const back = reverseTranslateSync(spelling);
    if (back !== word) notBack.push([`${word} -> ${spelling} -> ${back}`, freq]);

    const phonemes = dict[word]!;
    const read = ingglishToArpabet(arpabetToIngglish(phonemes))?.map(stripStress).join(' ');
    const sounds = phonemes.map(stripStress).join(' ');
    const line = `${word} -> ${arpabetToIngglish(phonemes)} -> ${read}`;
    if (read !== sounds) misread.push([line, freq]);
    if (mergeAirEer(read) !== mergeAirEer(sounds)) misreadBeyondAirEer.push([line, freq]);

    for (const unit of units(phonemes)) {
      const grapheme = arpabetToIngglish(unit);
      const sound = unit.map(stripStress).join('+');
      byWord.add(grapheme, sound, 1);
      byText.add(grapheme, sound, freq);
    }
  }

  const report = (label: string, failures: [string, number][]) => {
    const failedFreq = failures.reduce((sum, [, f]) => sum + f, 0);
    console.log(
      `\n${label}: ${words.length - failures.length} of ${words.length} words ` +
        `(${pct(words.length - failures.length, words.length)}), ` +
        `${pct(totalFreq - failedFreq, totalFreq)} of text, ` +
        `${((failedFreq / corpusTotal) * 1_000_000).toFixed(0)} failures per million words`
    );
    console.log('Commonest failures (per million words of text):');
    failures.sort((a, b) => b[1] - a[1]);
    for (const [line, f] of failures.slice(0, 15)) {
      console.log(`  ${line} (${((f / corpusTotal) * 1_000_000).toFixed(0)})`);
    }
  };
  report('Round trip', notBack);
  report('Reading by rule', misread);
  report('Reading by rule, "air" and "eer" right either way', misreadBeyondAirEer);
  byWord.report('counting dictionary words');
  byText.report('weighted by frequency');
}

if (process.argv[1]?.includes('round-trip-rate')) main().catch(console.error);
