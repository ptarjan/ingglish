/**
 * Core DOM translation functionality.
 */

import { translate, translateSync } from 'ingglish';
import { ATTR_ORIGINAL_PREFIX } from '../constants';
import {
  collectTextNodes,
  DEFAULT_SKIP_CLASSES,
  DEFAULT_SKIP_TAGS,
  injectTooltips,
  requireBrowser,
  shouldSkipElement,
  TRANSLATABLE_ATTRIBUTES,
} from '../traversal';
import type { DOMTranslatorOptions } from '../types';
import { processChunked } from './chunked';
import type { TextTranslation } from './text-node';
import { translateTextNode } from './text-node';
import {
  createTooltipFragment,
  createTooltipFragmentFromTokens,
  joinTokens,
} from './tooltip-fragment';

// Default chunk size for chunked DOM updates
const DEFAULT_CHUNK_SIZE = 100;

/**
 * Translates all text content within a DOM element, loading the dictionary first.
 */
export async function translateDOM(
  root: Document | Element,
  options: DOMTranslatorOptions = {}
): Promise<void> {
  const {
    chunked = false,
    chunkSize = DEFAULT_CHUNK_SIZE,
    onProgress,
    outputFormat = 'ingglish',
    showTooltips = false,
    skipClasses = DEFAULT_SKIP_CLASSES,
    skipTags = DEFAULT_SKIP_TAGS,
    translateAttributes = true,
    translateWithMappingFn,
  } = options;

  // A custom mapping fn brings its own dictionary
  if (!translateWithMappingFn) {
    await translate('');
  }
  requireBrowser();

  const translation: TextTranslation = translateWithMappingFn
    ? {
        toFragment: (text) =>
          createTooltipFragmentFromTokens(translateWithMappingFn(text, outputFormat)),
        toText: (text) => joinTokens(translateWithMappingFn(text, outputFormat)),
      }
    : {
        toFragment: (text) => createTooltipFragment(text, outputFormat),
        toText: (text) => translateSync(text, { format: outputFormat }),
      };

  if (showTooltips) {
    injectTooltips(root);
  }

  const textNodes = collectTextNodes(root, skipTags, skipClasses);
  if (translateAttributes) {
    translateElementAttributes(root, translation.toText, new Set(skipTags), new Set(skipClasses));
  }

  await processChunked(
    textNodes,
    (node) => {
      translateTextNode(node, showTooltips, translation);
    },
    chunkSize,
    onProgress,
    chunked ? 0 : Infinity
  );
}

/**
 * Translates translatable attributes on elements.
 */
function translateElementAttributes(
  root: Document | Element,
  toText: (text: string) => string,
  skipTags: ReadonlySet<string>,
  skipClasses: ReadonlySet<string>
): void {
  // Only query elements that have translatable attributes (much smaller set than '*')
  const attrSelector = TRANSLATABLE_ATTRIBUTES.map((attr) => `[${attr}]`).join(',');
  for (const element of root.querySelectorAll<HTMLElement>(attrSelector)) {
    if (shouldSkipElement(element, skipTags, skipClasses)) {
      continue;
    }

    for (const attrName of TRANSLATABLE_ATTRIBUTES) {
      const attrValue = element.getAttribute(attrName);
      if (attrValue !== null && attrValue.length > 0) {
        // Store original attribute value for restoration
        const originalAttrName = `${ATTR_ORIGINAL_PREFIX}${attrName}`;
        if (!element.hasAttribute(originalAttrName)) {
          element.setAttribute(originalAttrName, attrValue);
        }
        element.setAttribute(attrName, toText(attrValue));
      }
    }
  }
}
