/* v8 ignore start */
/**
 * DOM translation utilities.
 */

// Browser checks
export { requireBrowser } from './browser';

// Word extraction
export { extractWordsFromNodes } from './extract';

// Skip rules
export {
  DEFAULT_SKIP_CLASSES,
  DEFAULT_SKIP_TAGS,
  shouldSkipElement,
  TRANSLATABLE_ATTRIBUTES,
} from './skip-rules';

// Text node collection
export { collectTextNodes } from './text-nodes';

// Tooltip styles
export { injectTooltipBehavior, injectTooltips, injectTooltipStyles } from './tooltip';
/* v8 ignore stop */
