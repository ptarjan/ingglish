/**
 * Skip rules for DOM translation.
 * Determines which elements should be skipped.
 */

import { ATTR_ORIGINAL_WORD, ATTR_SKIP } from '../constants';

/**
 * Default tags to skip during translation.
 * These typically contain code, scripts, or non-translatable content.
 */
export const DEFAULT_SKIP_TAGS = [
  'SCRIPT',
  'STYLE',
  'CODE',
  'PRE',
  'KBD',
  'SAMP',
  'VAR',
  'NOSCRIPT',
  'TEXTAREA',
  'INPUT',
  'SVG',
  'MATH',
  'CANVAS',
];

/**
 * Default CSS classes to skip during translation.
 * Common conventions for marking content as non-translatable.
 */
export const DEFAULT_SKIP_CLASSES = ['no-translate', 'notranslate'];

/**
 * Attributes that may contain translatable text.
 */
export const TRANSLATABLE_ATTRIBUTES = [
  'title',
  'alt',
  'placeholder',
  'aria-label',
  'aria-description',
];

/**
 * Checks if an element should be skipped during translation.
 */
export function shouldSkipElement(
  element: Element,
  skipTags: ReadonlySet<string>,
  skipClasses: ReadonlySet<string>
): boolean {
  if (skipTags.has(element.tagName)) {
    return true;
  }

  // Indexed loop avoids an iterator allocation: this runs for every element on the page
  const classList = element.classList;
  const classCount = classList.length;
  for (let i = 0; i < classCount; i++) {
    if (skipClasses.has(classList[i]!)) {
      return true;
    }
  }

  return (
    element.getAttribute('contenteditable') === 'true' ||
    element.hasAttribute(ATTR_SKIP) ||
    // Already translated
    element.hasAttribute(ATTR_ORIGINAL_WORD)
  );
}
