/**
 * Heteronyms: words spelled alike but said two ways ("I read it" / "to read it").
 *
 * The neighbouring words pick the reading. Each neighbour adds or subtracts
 * a weight from {@link HETERONYM_CUES}, learned from labelled sentences by
 * `packages/core/scripts/heteronyms/train.ts`. A word on its own takes its
 * usual reading.
 */

import { HETERONYM_CUES, VERB_CUES } from './heteronym-cues';

/** The readings of one heteronym. */
export interface Heteronym {
  /** The reading for context scores above zero; the verb, when there is one. */
  marked: string[];
  /** The reading for context scores below zero; the noun or adjective, when there is one. */
  plain: string[];
  /** The reading used when nothing around the word says otherwise. */
  usual: string[];
  /** Whether the two readings are a noun or adjective and a verb. */
  verb: boolean;
}

/** [word, plain reading, marked reading, which is usual] */
type HeteronymRow = [word: string, plain: string, marked: string, usual: 'marked' | 'plain'];

/** The plain reading is a noun or adjective, the marked one a verb. */
const NOUN_VERB_ROWS: HeteronymRow[] = [
  ['abuse', 'AH0 B Y UW1 S', 'AH0 B Y UW1 Z', 'plain'],
  ['advocate', 'AE1 D V AH0 K AH0 T', 'AE1 D V AH0 K EY2 T', 'plain'],
  ['analyses', 'AH0 N AE1 L AH0 S IY2 Z', 'AE1 N AH0 L AY2 Z IH0 Z', 'plain'],
  ['animate', 'AE1 N AH0 M AH0 T', 'AE1 N AH0 M EY2 T', 'marked'],
  ['articulate', 'AA0 R T IH1 K Y AH0 L AH0 T', 'AA0 R T IH1 K Y AH0 L EY2 T', 'marked'],
  ['associate', 'AH0 S OW1 SH IY0 AH0 T', 'AH0 S OW1 SH IY0 EY2 T', 'plain'],
  ['attribute', 'AE1 T R AH0 B Y UW2 T', 'AH0 T R IH1 B Y UW0 T', 'plain'],
  ['close', 'K L OW1 S', 'K L OW1 Z', 'plain'],
  ['combine', 'K AA1 M B AY0 N', 'K AH0 M B AY1 N', 'marked'],
  ['compound', 'K AA1 M P AW0 N D', 'K AH0 M P AW1 N D', 'plain'],
  ['compress', 'K AA1 M P R EH0 S', 'K AH0 M P R EH1 S', 'marked'],
  ['conduct', 'K AA1 N D AH0 K T', 'K AH0 N D AH1 K T', 'marked'],
  ['conflict', 'K AA1 N F L IH0 K T', 'K AH0 N F L IH1 K T', 'plain'],
  ['console', 'K AA1 N S OW0 L', 'K AH0 N S OW1 L', 'plain'],
  ['construct', 'K AA1 N S T R AH0 K T', 'K AH0 N S T R AH1 K T', 'marked'],
  ['contest', 'K AA1 N T EH0 S T', 'K AH0 N T EH1 S T', 'plain'],
  ['contract', 'K AA1 N T R AE2 K T', 'K AH0 N T R AE1 K T', 'plain'],
  ['converse', 'K AA1 N V ER0 S', 'K AH0 N V ER1 S', 'plain'],
  ['convert', 'K AA1 N V ER0 T', 'K AH0 N V ER1 T', 'marked'],
  ['convict', 'K AA1 N V IH0 K T', 'K AH0 N V IH1 K T', 'plain'],
  ['coordinate', 'K OW0 AO1 R D AH0 N AH0 T', 'K OW0 AO1 R D AH0 N EY2 T', 'marked'],
  ['defect', 'D IY1 F EH0 K T', 'D IH0 F EH1 K T', 'plain'],
  ['delegate', 'D EH1 L AH0 G AH0 T', 'D EH1 L AH0 G EY2 T', 'plain'],
  ['diffuse', 'D IH0 F Y UW1 S', 'D IH0 F Y UW1 Z', 'plain'],
  ['duplicate', 'D UW1 P L AH0 K AH0 T', 'D UW1 P L AH0 K EY2 T', 'plain'],
  ['estimate', 'EH1 S T AH0 M AH0 T', 'EH1 S T AH0 M EY2 T', 'plain'],
  ['excuse', 'IH0 K S K Y UW1 S', 'IH0 K S K Y UW1 Z', 'marked'],
  ['exploit', 'EH1 K S P L OY2 T', 'IH0 K S P L OY1 T', 'marked'],
  ['extract', 'EH1 K S T R AE2 K T', 'IH0 K S T R AE1 K T', 'marked'],
  ['frequent', 'F R IY1 K W AH0 N T', 'F R IY0 K W EH1 N T', 'plain'],
  ['graduate', 'G R AE1 JH AH0 W AH0 T', 'G R AE1 JH AH0 W EY2 T', 'plain'],
  ['house', 'HH AW1 S', 'HH AW1 Z', 'plain'],
  ['isolate', 'AY1 S AH0 L AH0 T', 'AY1 S AH0 L EY2 T', 'marked'],
  ['live', 'L AY1 V', 'L IH1 V', 'marked'],
  ['lives', 'L AY1 V Z', 'L IH1 V Z', 'marked'],
  ['misuse', 'M IH0 S Y UW1 S', 'M IH0 S Y UW1 Z', 'plain'],
  ['object', 'AA1 B JH EH0 K T', 'AH0 B JH EH1 K T', 'plain'],
  ['perfect', 'P ER1 F IH2 K T', 'P ER0 F EH1 K T', 'plain'],
  ['postulate', 'P AA1 S CH AH0 L AH0 T', 'P AA1 S CH AH0 L EY2 T', 'plain'],
  ['precipitate', 'P R IH0 S IH1 P IH0 T AH0 T', 'P R IH0 S IH1 P IH0 T EY2 T', 'marked'],
  ['present', 'P R EH1 Z AH0 N T', 'P R IY0 Z EH1 N T', 'plain'],
  ['produce', 'P R OW1 D UW0 S', 'P R AH0 D UW1 S', 'marked'],
  ['progress', 'P R AA1 G R EH2 S', 'P R AH0 G R EH1 S', 'plain'],
  ['protest', 'P R OW1 T EH2 S T', 'P R AH0 T EH1 S T', 'plain'],
  ['rebel', 'R EH1 B AH0 L', 'R IH0 B EH1 L', 'plain'],
  ['record', 'R EH1 K ER0 D', 'R IH0 K AO1 R D', 'plain'],
  ['refuse', 'R EH1 F Y UW2 S', 'R IH0 F Y UW1 Z', 'marked'],
  ['separate', 'S EH1 P ER0 AH0 T', 'S EH1 P ER0 EY2 T', 'plain'],
  ['sow', 'S AW1', 'S OW1', 'marked'],
  ['subordinate', 'S AH0 B AO1 R D AH0 N AH0 T', 'S AH0 B AO1 R D AH0 N EY2 T', 'plain'],
  ['suspect', 'S AH1 S P EH2 K T', 'S AH0 S P EH1 K T', 'plain'],
  ['syndicate', 'S IH1 N D AH0 K AH0 T', 'S IH1 N D AH0 K EY2 T', 'plain'],
  ['use', 'Y UW1 S', 'Y UW1 Z', 'marked'],
  ['uses', 'Y UW1 S IH0 Z', 'Y UW1 Z IH0 Z', 'marked'],
  ['wind', 'W IH1 N D', 'W AY1 N D', 'plain'],
  ['winds', 'W IH1 N D Z', 'W AY1 N D Z', 'plain'],
];

/** Two unrelated words, or two forms of one. */
const OTHER_ROWS: HeteronymRow[] = [
  ['bass', 'B EY1 S', 'B AE1 S', 'plain'],
  ['blessed', 'B L EH1 S T', 'B L EH1 S IH0 D', 'plain'],
  ['lead', 'L IY1 D', 'L EH1 D', 'plain'],
  ['minute', 'M IH1 N AH0 T', 'M AY0 N UW1 T', 'plain'],
  ['polish', 'P AA1 L IH0 SH', 'P OW1 L IH0 SH', 'plain'],
  ['read', 'R IY1 D', 'R EH1 D', 'plain'],
  ['wound', 'W UW1 N D', 'W AW1 N D', 'plain'],
];

function toEntries(rows: HeteronymRow[], verb: boolean): [string, Heteronym][] {
  return rows.map(([word, plain, marked, usual]) => {
    const readings = { marked: marked.split(' '), plain: plain.split(' ') };
    return [word, { ...readings, usual: readings[usual], verb }];
  });
}

/** Every heteronym, by lowercase word. */
export const HETERONYMS: ReadonlyMap<string, Heteronym> = new Map([
  ...toEntries(NOUN_VERB_ROWS, true),
  ...toEntries(OTHER_ROWS, false),
]);

/** Separators that keep two words in one phrase: spaces, quotes, brackets and markup. */
const SAME_PHRASE = /^[\s"'“”‘’()[\]*_]*$/;
/** Separators between two sentences. */
const SENTENCE_END = /[.!?:\n]/;
const WORD_ENDING = /..(ed|ing|ly|s)$/;

/** How far on {@link laterCues} looks, in words. */
const LATER_WORDS = 6;

/**
 * Lists the cues around a word: `<to` is the word before, `<<to` the one before
 * that, `>the` the word after, `<~ly` a word ending in -ly before, `*day` a word
 * further on, `<.` a break in the sentence, `^` a capital letter. A word that
 * starts a sentence gets `<^`, and `<^>the` when "the" follows: "Close the door"
 * is an order.
 *
 * @param tokens Text split into separators (even indices) and words (odd indices)
 * @param index The index of the word
 */
export function contextCues(tokens: string[], index: number): string[] {
  const after = sideCues(tokens, index, 1, '>');
  const later = laterCues(tokens, index);
  if (index < 2 || SENTENCE_END.test(tokens[index - 1]!)) {
    return ['<^', ...after, ...after.map((cue) => `<^${cue}`), ...later];
  }
  const cues = [...sideCues(tokens, index, -1, '<'), ...after, ...later];
  if (/^[A-Z]/.test(tokens[index]!)) {
    cues.push('^');
  }
  return cues;
}

/** The words from the second one after a word on, up to a break in the sentence. */
function laterCues(tokens: string[], index: number): string[] {
  const cues: string[] = [];
  const end = Math.min(tokens.length - 1, index + 2 * LATER_WORDS);
  for (let i = index + 4; i <= end; i += 2) {
    if (!SAME_PHRASE.test(tokens[i - 1]!)) {
      break;
    }
    cues.push(`*${tokens[i]!.toLowerCase()}`);
  }
  return cues;
}

/** Parses "cue:weight cue:weight"; the weight under the empty cue always applies. */
function parseCues(text: string): Map<string, number> {
  return new Map(
    text.split(' ').map((entry) => {
      const colon = entry.lastIndexOf(':');
      return [entry.slice(0, colon), Number(entry.slice(colon + 1))];
    })
  );
}

/** The cues one side of a word offers: the next word out, its ending, and the word beyond. */
function sideCues(tokens: string[], index: number, step: -1 | 1, mark: '<' | '>'): string[] {
  const separator = tokens[index + step];
  const near = tokens[index + 2 * step];
  if (!near || !SAME_PHRASE.test(separator!)) {
    return [separator?.includes('-') === true ? `${mark}-` : `${mark}.`];
  }
  const word = near.toLowerCase();
  const cues = [mark + word];
  const ending = WORD_ENDING.exec(word);
  if (ending) {
    cues.push(`${mark}~${ending[1]!}`);
  }
  const far = tokens[index + 4 * step];
  if (far && SAME_PHRASE.test(tokens[index + 3 * step]!)) {
    cues.push(mark + mark + far.toLowerCase());
  }
  return cues;
}

const verbCues = parseCues(VERB_CUES);
const wordCues = new Map(
  Object.entries(HETERONYM_CUES).map(([word, text]) => [word, parseCues(text)])
);

/**
 * Tells whether a word that sounds like "red" is the past tense of "read"
 * ("he red the letter"), for translating back to English.
 *
 * @param tokens English text, with separators between the words
 * @param index The index of the word
 */
export function isPastRead(tokens: string[], index: number): boolean {
  return scoreContext('red', false, tokens, index) > 0;
}

/**
 * Picks the reading of a heteronym from the words around it.
 *
 * @param word The word at `index`, lowercase
 * @param tokens Text split into separators (even indices) and words (odd indices)
 * @param index The index of the word
 * @returns The ARPAbet phonemes, or undefined when the word has one reading
 */
export function pronounceInContext(
  word: string,
  tokens: string[],
  index: number
): string[] | undefined {
  const heteronym = HETERONYMS.get(word);
  if (heteronym === undefined) {
    return undefined;
  }
  const score = scoreContext(word, heteronym.verb, tokens, index);
  if (score === 0) {
    return heteronym.usual;
  }
  return score > 0 ? heteronym.marked : heteronym.plain;
}

/** Scores a word's context: above zero for the marked reading, zero for a word on its own. */
function scoreContext(word: string, verb: boolean, tokens: string[], index: number): number {
  const cues = contextCues(tokens, index);
  if (!cues.some((cue) => /\w/.test(cue))) {
    return 0;
  }
  const own = wordCues.get(word)!;
  let score = own.get('')!;
  for (const cue of cues) {
    score += (own.get(cue) ?? 0) + (verb ? (verbCues.get(cue) ?? 0) : 0);
  }
  return score;
}
