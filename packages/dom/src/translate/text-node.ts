/**
 * Replacing one text node by its translation.
 */

import { ATTR_ORIGINAL_CONTENT } from '../constants';
import { rememberOriginalText } from './original-text';

/** Both ways to show a translation: with the original word on hover, or as plain text. */
export interface TextTranslation {
  toFragment: (text: string) => DocumentFragment;
  toText: (text: string) => string;
}

/** Translates a text node in place, keeping what restoreDOM needs to undo it. */
export function translateTextNode(
  textNode: Text,
  showTooltips: boolean,
  { toFragment, toText }: TextTranslation
): void {
  const original = textNode.data;
  const parent = textNode.parentElement;
  if (parent && !parent.hasAttribute(ATTR_ORIGINAL_CONTENT)) {
    parent.setAttribute(ATTR_ORIGINAL_CONTENT, original);
  }

  if (showTooltips) {
    textNode.replaceWith(toFragment(original));
  } else {
    rememberOriginalText(textNode, original);
    textNode.data = toText(original);
  }
}
