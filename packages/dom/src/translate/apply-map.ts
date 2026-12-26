/**
 * Apply pre-computed translations to DOM.
 */

import { applyCasePattern, detectCasePattern, tokenizeText } from '@ingglish/normalize';
import type { TranslatedToken } from '@ingglish/phonemes';
import { collectTextNodes, injectTooltips, requireBrowser } from '../traversal';
import { processChunked } from './chunked';
import { translateTextNode } from './text-node';
import { createTooltipFragmentFromTokens, joinTokens } from './tooltip-fragment';

// Default chunk size for chunked DOM updates (consistent with translator.ts)
const DEFAULT_CHUNK_SIZE = 100;

// Threshold for synchronous processing (avoid RAF overhead for small pages)
const SYNC_THRESHOLD = 500;

/**
 * Options for applying pre-computed translations.
 */
export interface ApplyTranslationsOptions {
  /** Number of text nodes to process per animation frame */
  chunkSize?: number;
  /** Callback for progress updates */
  onProgress?: (processed: number, total: number) => void;
  /** Whether to show tooltips with original text on hover */
  showTooltips?: boolean;
  /** Pre-collected text nodes (avoids re-traversing DOM) */
  textNodes?: Text[];
}

/**
 * Applies pre-computed translations to a DOM tree.
 * This is designed for use cases where translations are fetched externally
 * (e.g., from a service worker via message passing).
 *
 * @param root The root element to translate
 * @param translations Map of lowercase words to their translations
 * @param options Configuration options
 */
export function applyTranslationsMap(
  root: Document | Element,
  translations: Record<string, string>,
  options: ApplyTranslationsOptions = {}
): Promise<void> {
  requireBrowser();

  const {
    chunkSize = DEFAULT_CHUNK_SIZE,
    onProgress,
    showTooltips = false,
    textNodes: preCollectedNodes,
  } = options;

  if (showTooltips) {
    injectTooltips(root);
  }

  // Use pre-collected nodes if provided, otherwise collect them
  const textNodes = preCollectedNodes ?? collectTextNodes(root);

  return processChunked(
    textNodes,
    (node) => {
      translateTextNode(node, showTooltips, {
        toFragment: (text) => createTooltipFragmentFromTokens(lookUpTokens(text, translations)),
        toText: (text) => joinTokens(lookUpTokens(text, translations)),
      });
    },
    chunkSize,
    onProgress,
    SYNC_THRESHOLD
  );
}

/** The tokens of a text, each word translated by the map; a word the map lacks stays as it is. */
function lookUpTokens(text: string, translations: Record<string, string>): TranslatedToken[] {
  return tokenizeText(text).map(({ isWord, text: original }) => {
    const word = original.toLowerCase();
    const found = isWord ? translations[word] : undefined;
    const translated =
      found === undefined || found === word
        ? original
        : applyCasePattern(found, detectCasePattern(original), original);
    return { isWord, matched: true, original, translated };
  });
}
