/**
 * Word extraction utilities.
 */

import { tokenizeText } from '@ingglish/normalize';

/**
 * Extracts all unique words from an array of text nodes.
 *
 * @param textNodes - Array of DOM text nodes to extract words from
 * @returns Array of unique lowercase words across all nodes
 */
export function extractWordsFromNodes(textNodes: Text[]): string[] {
  const uniqueWords = new Set<string>();
  for (const node of textNodes) {
    for (const token of tokenizeText(node.data)) {
      if (token.isWord) {
        uniqueWords.add(token.text.toLowerCase());
      }
    }
  }
  return [...uniqueWords];
}
