/**
 * The dictionary words a mapping search runs over, indexed by the phonemes they contain.
 */
import {
  getCorpusTotal,
  getDictionary,
  loadDictionary,
  loadFrequencies,
} from '@ingglish/dictionary';
import { ARPABET_TO_INGGLISH_MAP, stripStress } from '@ingglish/phonemes';

export interface Corpus {
  allWords: string[];
  /** Total word count of the frequency corpus. */
  corpusTotal: number;
  /** Phonemes of each word, stress digits kept. */
  wordRawPhonemes: Map<string, string[]>;
  /** Words containing each base (stressless) phoneme. */
  wordsWithPhoneme: Map<string, string[]>;
  /** Words containing each stressed phoneme. */
  wordsWithRawPhoneme: Map<string, string[]>;
}

export async function loadCorpus(): Promise<Corpus> {
  await Promise.all([loadDictionary(), loadFrequencies()]);
  const cmudict = getDictionary();
  const allWords = Object.keys(cmudict).filter((w) => cmudict[w]?.length > 0);

  const wordRawPhonemes = new Map<string, string[]>();
  const wordsWithPhoneme = new Map<string, string[]>(
    Object.keys(ARPABET_TO_INGGLISH_MAP).map((phoneme) => [phoneme, []])
  );
  const wordsWithRawPhoneme = new Map<string, string[]>();
  for (const word of allWords) {
    const raw = cmudict[word]!;
    wordRawPhonemes.set(word, raw);
    for (const base of new Set(raw.map((p) => stripStress(p)))) {
      wordsWithPhoneme.get(base)?.push(word);
    }
    for (const p of new Set(raw)) {
      if (!wordsWithRawPhoneme.has(p)) wordsWithRawPhoneme.set(p, []);
      wordsWithRawPhoneme.get(p)!.push(word);
    }
  }

  return {
    allWords,
    corpusTotal: getCorpusTotal(),
    wordRawPhonemes,
    wordsWithPhoneme,
    wordsWithRawPhoneme,
  };
}
