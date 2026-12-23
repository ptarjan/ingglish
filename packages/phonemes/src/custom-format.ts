/**
 * Custom format converter builder.
 *
 * Creates ARPAbet-to-spelling converters using user-defined phoneme mappings.
 * Mirrors arpabetToIngglish() logic but uses merged custom mappings.
 */

import type { ForwardConverterOptions } from './format-registry';
import { ARPABET_TO_INGGLISH_MAP, R_COLORED_FORWARD } from './ingglish-maps';
import { convertArpabet } from './to-ingglish';

/**
 * Configuration for a custom phoneme-to-spelling mapping.
 * Only diffs from the default Ingglish mapping need to be specified.
 */
export interface CustomMappingConfig {
  /** Overrides of ARPABET_TO_INGGLISH_MAP. Includes AH0 as a separate key. */
  phonemeMap: Record<string, string>;
  /** Overrides of R_COLORED_FORWARD prefixes (keyed by base vowel, e.g. 'AA'). */
  rColoredPrefixes: Record<string, string>;
}

/**
 * Creates a forward converter function from a custom mapping config.
 *
 * The converter checks phonemes in this order:
 * 1. Exact phoneme with stress digit (e.g., AH0, EY0) in phonemeMap
 * 2. Stress-stripped base (e.g., AH, EY) in phonemeMap
 * 3. Default ARPABET_TO_INGGLISH_MAP
 * 4. Lowercase phoneme as fallback
 */
export function createCustomConverter(
  config: CustomMappingConfig
): (arpabet: string[], options?: ForwardConverterOptions) => string {
  // Merge defaults with overrides
  const mergedMap: Record<string, string> = { ...ARPABET_TO_INGGLISH_MAP, ...config.phonemeMap };
  const mergedRColored = new Map(R_COLORED_FORWARD);
  // Auto-derive r-colored prefixes from phoneme map overrides: if a vowel's
  // spelling changed but no explicit r-colored prefix was set, use the new
  // vowel spelling as the prefix (vowel+R = newSpelling + R spelling).
  // This makes language presets consistent without needing explicit r= hashes.
  for (const [vowel] of R_COLORED_FORWARD) {
    if (vowel in config.phonemeMap && !(vowel in config.rColoredPrefixes)) {
      mergedRColored.set(vowel, config.phonemeMap[vowel]!);
    }
  }
  for (const [key, value] of Object.entries(config.rColoredPrefixes)) {
    mergedRColored.set(key, value);
  }

  // A separate schwa spelling also applies before R.
  const { AH0: schwa } = config.phonemeMap;
  if (schwa !== undefined && !('AH0' in config.rColoredPrefixes)) {
    mergedRColored.set('AH0', schwa);
  }

  // Build stress-specific overrides (entries where key ends with 0/1/2)
  const stressOverrides = new Map<string, string>();
  for (const [key, value] of Object.entries(config.phonemeMap)) {
    const lastChar = key.codePointAt(key.length - 1)!;
    if (lastChar >= 48 && lastChar <= 50) {
      stressOverrides.set(key, value);
    }
  }

  const emptyRColored = new Map<string, string>();

  return (arpabet: string[], options?: ForwardConverterOptions): string =>
    convertArpabet(
      arpabet,
      mergedMap,
      options?.disableRColoring === true ? emptyRColored : mergedRColored,
      stressOverrides
    );
}
