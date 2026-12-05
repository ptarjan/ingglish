/**
 * Words whose CMU pronunciations are wrong, with the right ones: corrections.tsv.
 *
 * Ingglish's dictionary build and the cmudict-corrected export both use them.
 * The pronunciations are final for the export; Ingglish's spelling rules
 * (normalize-pronunciations.ts) still run on top of them.
 *
 * The file is compiled from an AI read-through of the whole dictionary, an AI
 * review of the fixes it left out, and the words corrected by hand; don't
 * edit it here.
 * https://github.com/ptarjan/cmudict-corrected/tree/main/method explains how.
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { fileURLToPath } from 'url';
import type { PronunciationVariants } from './normalize-pronunciations';

export interface Correction {
  /** Every pronunciation the word should have, the usual one first. */
  pronunciations: string[][];
  /** How the mistake was found: "hand", "read-through", "second look", "review", or several. */
  foundBy: string;
  /** What agreed with the fix: "hand", "review", or the second reader and any dictionaries. */
  confirmedBy: string;
  why: string;
}

export type Corrections = ReadonlyMap<string, Correction>;

export function parseCorrections(text: string): Map<string, Correction> {
  const [, ...rows] = text.trimEnd().split('\n');
  return new Map(
    rows.map((row): [string, Correction] => {
      const [word, pronunciations, foundBy, confirmedBy, why] = row.split('\t');
      return [
        word!,
        {
          confirmedBy: confirmedBy!,
          foundBy: foundBy!,
          pronunciations: pronunciations!.split(' | ').map((p) => p.split(' ')),
          why: why!,
        },
      ];
    })
  );
}

export async function readCorrections(): Promise<Corrections> {
  const file = path.join(path.dirname(fileURLToPath(import.meta.url)), 'corrections.tsv');
  return parseCorrections(await fs.readFile(file, 'utf8'));
}

/** `variants` with each corrected word's pronunciations replaced. Words CMU lacks are not added. */
export function applyCorrections(
  variants: PronunciationVariants,
  corrections: Corrections
): PronunciationVariants {
  return new Map(
    [...variants].map(([word, list]): [string, string[][]] => [
      word,
      corrections.get(word)?.pronunciations ?? list,
    ])
  );
}
