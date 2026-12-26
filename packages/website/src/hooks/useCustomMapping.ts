import { useState, useCallback, useEffect } from 'react';
import type { CustomMappingConfig } from '@ingglish/phonemes';
import {
  registerFormat,
  createCustomConverter,
  ARPABET_TO_INGGLISH_MAP,
  R_COLORED_FORWARD,
} from '@ingglish/phonemes';
import { trackExperimentCustomize } from '../analytics';

/** Default R-colored prefixes as a plain object */
const DEFAULT_R_COLORED: Record<string, string> = Object.fromEntries(R_COLORED_FORWARD);

const EMPTY_CONFIG: CustomMappingConfig = { phonemeMap: {}, rColoredPrefixes: {} };

/** Storage key for localStorage */
const STORAGE_KEY = 'experimentMapping';

/**
 * Every phoneme that can be given a spelling, bare and with each stress digit.
 * Stressed ones (AH0, EY1, ...) have no default spelling: they follow the bare one.
 */
const PHONEME_KEYS = [
  ...Object.keys(ARPABET_TO_INGGLISH_MAP),
  ...Object.keys(ARPABET_TO_INGGLISH_MAP).flatMap((base) => [`${base}0`, `${base}1`, `${base}2`]),
];
const R_COLORED_KEYS = Object.keys(DEFAULT_R_COLORED);

export interface UseCustomMappingReturn {
  /** Whether the current mapping differs from defaults */
  hasCustomizations: boolean;
  /** Full phoneme map (defaults + overrides) */
  phonemeMap: Record<string, string>;
  /** Full r-colored prefix map (defaults + overrides) */
  rColoredPrefixes: Record<string, string>;
  /** Reset all mappings to defaults */
  reset: () => void;
  /** Set a single phoneme spelling */
  setPhonemeSpelling: (phoneme: string, spelling: string) => void;
  /** Set a single r-colored prefix */
  setRColoredPrefix: (vowel: string, prefix: string) => void;
  /** Get a shareable URL for the current mapping */
  shareUrl: string;
  /** A version counter that increments on every change (for triggering re-renders) */
  version: number;
}

/** Check if a custom experiment mapping exists in localStorage */
export function hasExperimentMapping(): boolean {
  return loadFromStorage() !== null;
}

/** Register the experiment format from localStorage (if any). Call at app startup. */
export function registerExperiment(): void {
  registerExperimentFormat(loadFromStorage() ?? EMPTY_CONFIG);
}

export function useCustomMapping(): UseCustomMappingReturn {
  const [config, setConfig] = useState<CustomMappingConfig>(() => {
    const initial = decodeFromHash(globalThis.location.hash) ?? loadFromStorage() ?? EMPTY_CONFIG;
    registerExperimentFormat(initial);
    return initial;
  });
  const [version, setVersion] = useState(0);

  const change = useCallback((update: (prev: CustomMappingConfig) => CustomMappingConfig) => {
    setConfig((prev) => {
      const next = update(prev);
      // Register eagerly so translateSync sees the new format during this render
      registerExperimentFormat(next);
      return next;
    });
    setVersion((v) => v + 1);
  }, []);

  // Track experiment customizations with debounce (skip initial version 0)
  useEffect(() => {
    if (version === 0) {
      return;
    }
    const timer = setTimeout(trackExperimentCustomize, 5000);
    return () => {
      clearTimeout(timer);
    };
  }, [version]);

  // Listen for hashchange events (e.g. preset link clicks)
  useEffect(() => {
    const onHashChange = () => {
      const hashConfig = decodeFromHash(globalThis.location.hash);
      if (hashConfig) {
        change(() => hashConfig);
      }
    };
    globalThis.addEventListener('hashchange', onHashChange);
    return () => {
      globalThis.removeEventListener('hashchange', onHashChange);
    };
  }, [change]);

  useEffect(() => {
    saveToStorage(config);
  }, [config]);

  const setPhonemeSpelling = useCallback(
    (phoneme: string, spelling: string) => {
      change((prev) => ({
        ...prev,
        phonemeMap: override(ARPABET_TO_INGGLISH_MAP, PHONEME_KEYS, prev.phonemeMap, {
          // Clearing a spelling goes back to the default
          [phoneme]: spelling === '' ? ARPABET_TO_INGGLISH_MAP[phoneme] : spelling,
        }),
      }));
    },
    [change]
  );

  const setRColoredPrefix = useCallback(
    (vowel: string, prefix: string) => {
      change((prev) => ({
        ...prev,
        rColoredPrefixes: override(DEFAULT_R_COLORED, R_COLORED_KEYS, prev.rColoredPrefixes, {
          [vowel]: prefix,
        }),
      }));
    },
    [change]
  );

  const reset = useCallback(() => {
    change(() => EMPTY_CONFIG);
    if (globalThis.location.hash) {
      globalThis.history.replaceState(null, '', globalThis.location.pathname);
    }
  }, [change]);

  const hasCustomizations = hasDiffs(config);

  return {
    hasCustomizations,
    phonemeMap: { ...ARPABET_TO_INGGLISH_MAP, ...config.phonemeMap },
    rColoredPrefixes: { ...DEFAULT_R_COLORED, ...config.rColoredPrefixes },
    reset,
    setPhonemeSpelling,
    setRColoredPrefix,
    shareUrl: `${globalThis.location.origin}/experiment${hasCustomizations ? `#${encodeToHash(config)}` : ''}`,
    version,
  };
}

/** Decode URL hash string to custom mapping config (diffs only) */
function decodeFromHash(hash: string): CustomMappingConfig | null {
  const raw = hash.replace(/^#/, '');
  let clean: string;
  try {
    clean = decodeURIComponent(raw);
  } catch {
    // Malformed percent-encoding — use raw string as-is
    clean = raw;
  }
  const params = clean.split('&');
  const config: CustomMappingConfig = {
    phonemeMap: decodePairs(params, 'm=', PHONEME_KEYS),
    rColoredPrefixes: decodePairs(params, 'r=', R_COLORED_KEYS),
  };
  return hasDiffs(config) ? config : null;
}

/** Read `<prefix>key:value,key:value`, dropping keys that are not known. */
function decodePairs(params: string[], prefix: string, keys: string[]): Record<string, string> {
  return Object.fromEntries(
    params
      .filter((param) => param.startsWith(prefix))
      .flatMap((param) => param.slice(prefix.length).split(','))
      .filter((pair) => pair.includes(':'))
      .map((pair) => {
        const colon = pair.indexOf(':');
        return [pair.slice(0, colon), pair.slice(colon + 1)] as const;
      })
      .filter(([key]) => keys.includes(key))
  );
}

/** Write `<prefix>key:value,key:value`, or nothing for an empty map. */
function encodePairs(prefix: string, map: Record<string, string>): string[] {
  const pairs = Object.entries(map).map(([key, value]) => `${key}:${value}`);
  return pairs.length > 0 ? [prefix + pairs.join(',')] : [];
}

/** Encode a custom mapping config (diffs only) to URL hash string */
function encodeToHash({ phonemeMap, rColoredPrefixes }: CustomMappingConfig): string {
  return [...encodePairs('m=', phonemeMap), ...encodePairs('r=', rColoredPrefixes)].join('&');
}

/** Check if a custom mapping has any diffs from defaults */
function hasDiffs(config: CustomMappingConfig): boolean {
  return (
    Object.keys(config.phonemeMap).length > 0 || Object.keys(config.rColoredPrefixes).length > 0
  );
}

/** Type guard for CustomMappingConfig from untrusted JSON */
function isCustomMappingConfig(value: unknown): value is CustomMappingConfig {
  return (
    typeof value === 'object' &&
    value !== null &&
    'phonemeMap' in value &&
    'rColoredPrefixes' in value &&
    typeof (value as Record<string, unknown>).phonemeMap === 'object' &&
    typeof (value as Record<string, unknown>).rColoredPrefixes === 'object'
  );
}

/** Load config from localStorage */
function loadFromStorage(): CustomMappingConfig | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return isCustomMappingConfig(parsed) && hasDiffs(parsed) ? parsed : null;
  } catch {
    // Storage unavailable or invalid JSON
    return null;
  }
}

/** Diffs from the defaults once `changes` are applied, in the order of `keys`. */
function override(
  defaults: Record<string, string>,
  keys: string[],
  diffs: Record<string, string>,
  changes: Record<string, string | undefined>
): Record<string, string> {
  const full: Record<string, string | undefined> = { ...defaults, ...diffs, ...changes };
  return Object.fromEntries(
    keys.flatMap((key) => {
      const value = full[key];
      return value === undefined || value === defaults[key] ? [] : [[key, value] as const];
    })
  );
}

/** Register the experiment format with the given config */
function registerExperimentFormat(config: CustomMappingConfig): void {
  const uses = (characters: RegExp) =>
    Object.values(config.phonemeMap).some((spelling) => characters.test(spelling));
  const isLatin = !uses(/[^\u0020-\u024F]/);
  const hasIPAExtensions = uses(/[\u0250-\u02AF]/);
  const hasGreekOrCyrillic = uses(/[\u0370-\u03FF\u0400-\u04FF]/);
  registerFormat('experiment', {
    forward: createCustomConverter(config),
    isLatinScript: isLatin,
    label: 'Experiment',
    preservesCase: isLatin || (!hasIPAExtensions && hasGreekOrCyrillic),
  });
}

/** Save config to localStorage */
function saveToStorage(config: CustomMappingConfig): void {
  try {
    if (hasDiffs(config)) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // localStorage unavailable
  }
}
