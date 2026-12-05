/**
 * Training sentences from three public corpora, read from a download folder:
 *
 *   curl -L https://codeload.github.com/google-research-datasets/WikipediaHomographData/tar.gz/refs/heads/master | tar xz
 *   mkdir ewt && for s in train dev test; do curl -L -o ewt/$s.conllu \
 *     https://raw.githubusercontent.com/UniversalDependencies/UD_English-EWT/master/en_ewt-ud-$s.conllu; done
 *   curl -L https://downloads.tatoeba.org/exports/per_language/eng/eng_sentences.tsv.bz2 | bunzip2 > eng.tsv
 *
 * Wikipedia Homograph Data (Apache 2.0) labels pronunciations. The English Web
 * Treebank (CC BY-SA 4.0) labels parts of speech in blogs, reviews, emails and
 * forums, which decide the pronunciation of noun/verb pairs and of "read".
 * Tatoeba (CC BY 2.0) has short everyday sentences without labels; words that
 * behave like a heteronym but are spelled one way per reading supply those:
 * "wrote" for the past of "read", "trout" for the fish "bass".
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { normalizeApostrophes, WORD_SPLIT_REGEX } from '@ingglish/normalize';
import { HETERONYMS } from '../../../dictionary/src/heteronyms';

export interface Example {
  index: number;
  /** True for the marked reading (the verb, or the second of two words). */
  marked: boolean;
  tokens: string[];
  word: string;
}

const HOMOGRAPHS = 'WikipediaHomographData-master/data';

/** Labels of the marked reading where it isn't simply the one ending in "vrb". */
const MARKED_LABELS: Record<string, string> = {
  bass: 'bass_corp',
  blessed: 'blessed_adj',
  compress: 'compress',
  isolate: 'isolate',
  lead: 'lead_nou',
  minute: 'minute_adj',
  polish: 'polish_geo',
  read: 'read_past',
  sow: 'sow',
  wound: 'wound_vrb',
};

/** Splits text the way the translator does and finds the word at a character offset. */
function locate(text: string, offset: number, word: string): undefined | Omit<Example, 'marked'> {
  const tokens = normalizeApostrophes(text).split(WORD_SPLIT_REGEX);
  let start = 0;
  for (const [index, token] of tokens.entries()) {
    if (start === offset && token.toLowerCase() === word && index % 2 === 1) {
      return { index, tokens, word };
    }
    start += token.length;
  }
  return undefined;
}

/** Reads the Wikipedia Homograph Data's "train" or "eval" split. */
export function readHomographs(dir: string, split: 'eval' | 'train'): Example[] {
  const folder = path.join(dir, HOMOGRAPHS, split);
  return fs.readdirSync(folder).flatMap((file) =>
    fs
      .readFileSync(path.join(folder, file), 'utf8')
      .trim()
      .split('\n')
      .slice(1)
      .flatMap((line) => {
        const [word, label, text, start] = line
          .split('\t')
          .map((field) => field.replaceAll(/^"|"$/g, '').replaceAll('""', '"')) as [
          string,
          string,
          string,
          string,
        ];
        const found = locate(text, Number(start), word);
        const markedLabel = MARKED_LABELS[word];
        const marked =
          markedLabel === undefined ? /^[^_]*_(nou-)?vrb$/.test(label) : label === markedLabel;
        return found ? [{ ...found, marked }] : [];
      })
  );
}

/** Says which reading a part-of-speech tag means, or undefined when it doesn't say. */
function markedByTag(word: string, tag: string): boolean | undefined {
  const heteronym = HETERONYMS.get(word);
  if (word === 'read') {
    return tag === 'VBD' || tag === 'VBN';
  }
  if (heteronym?.verb === false) {
    return undefined;
  }
  const plural = word.endsWith('s');
  if (tag === 'VB' || tag === 'VBP' || (plural && tag === 'VBZ')) {
    return true;
  }
  return tag === 'NN' || tag === 'JJ' || tag === 'RB' || (plural && tag === 'NNS')
    ? false
    : undefined;
}

/** Verbs used much like "read" whose spelling, and so whose tag, shows the tense. */
const VERBS_LIKE_READ = new Set(['get', 'give', 'hear', 'see', 'write']);

interface TreebankWord {
  lemma: string;
  offset: number;
  tag: string;
  text: string;
  word: string;
}

/** Lists the words of one split of the English Web Treebank, each with its sentence. */
function readTreebankWords(dir: string, split: string): TreebankWord[] {
  const sentences = fs.readFileSync(path.join(dir, 'ewt', `${split}.conllu`), 'utf8').split('\n\n');
  return sentences.flatMap((sentence) => {
    let text = '';
    const words: Omit<TreebankWord, 'text'>[] = [];
    for (const line of sentence.split('\n')) {
      if (/^\d+\t/.test(line)) {
        const fields = line.split('\t');
        words.push({
          lemma: fields[2]!,
          offset: text.length,
          tag: fields[4]!,
          word: fields[1]!.toLowerCase(),
        });
        text += fields[1]! + (fields[9]!.includes('SpaceAfter=No') ? '' : ' ');
      }
    }
    return words.map((word) => ({ ...word, text }));
  });
}

/** Reads one split of the English Web Treebank: every word its tag settles. */
export function readTreebank(dir: string, split: 'dev' | 'test' | 'train'): Example[] {
  return readTreebankWords(dir, split).flatMap(({ offset, tag, text, word }) => {
    const marked = markedByTag(word, tag);
    const found = marked === undefined ? undefined : locate(text, offset, word);
    return found ? [{ ...found, marked: marked! }] : [];
  });
}

/**
 * Borrows the contexts of other words: past and present verbs stand in for "read",
 * past verbs and adjectives for "red", which is how past-tense "read" is spelled
 * in Ingglish and has to be told from the color on the way back.
 */
export function readStandIns(dir: string): Example[] {
  return readTreebankWords(dir, 'train').flatMap(({ lemma, offset, tag, text, word }) => {
    const marked = tag === 'VBD' || tag === 'VBN';
    const standsFor = [
      ...(VERBS_LIKE_READ.has(lemma) && /^VB[DNP]?$/.test(tag) ? ['read'] : []),
      ...(marked || tag === 'JJ' ? ['red'] : []),
    ];
    const found = standsFor.length > 0 && locate(text, offset, word);
    return found ? standsFor.map((standIn) => ({ ...found, marked, word: standIn })) : [];
  });
}

/** Everyday words used much like a heteronym, whose spelling shows which reading they match. */
interface StandIns {
  marked: string;
  plain: string;
  /** Takes every nth one, so thousands of borrowed contexts don't drown the word's own. */
  step: number;
}

const EVERYDAY_STAND_INS: Record<string, StandIns> = {
  bass: {
    marked: 'carp cod salmon trout tuna',
    plain: 'cello drums guitar violin',
    step: 1,
  },
  read: {
    marked: 'ate bought eaten gave given heard saw seen taken took written wrote',
    plain: 'buy eat give hear see take write',
    step: 10,
  },
};

/** Borrows the contexts of the stand-ins found in Tatoeba's everyday sentences. */
export function readEverydayStandIns(dir: string): Example[] {
  const standIns = new Map(
    Object.entries(EVERYDAY_STAND_INS).flatMap(([word, { marked, plain }]) => [
      ...marked.split(' ').map((form) => [form, { marked: true, word }] as const),
      ...plain.split(' ').map((form) => [form, { marked: false, word }] as const),
    ])
  );
  const examples: Example[] = [];
  const seen: Record<string, number> = {};
  for (const line of fs.readFileSync(path.join(dir, 'eng.tsv'), 'utf8').split('\n')) {
    const tokens = normalizeApostrophes(line.split('\t')[2] ?? '').split(WORD_SPLIT_REGEX);
    for (let index = 1; index < tokens.length; index += 2) {
      const standIn = standIns.get(tokens[index]!.toLowerCase());
      if (standIn !== undefined) {
        const count = seen[standIn.word] ?? 0;
        seen[standIn.word] = count + 1;
        if (count % EVERYDAY_STAND_INS[standIn.word]!.step === 0) {
          examples.push({ ...standIn, index, tokens });
        }
      }
    }
  }
  return examples;
}
