// Background service worker for Ingglish extension

import { translate, translateSync } from 'ingglish';
import '@ingglish/deseret'; // registers 'deseret' format
import '@ingglish/ipa'; // registers 'ipa' format
import type { OutputFormat } from '@ingglish/phonemes';
import '@ingglish/shavian'; // registers 'shavian' format
import type {
  ExtensionMessage,
  FormatResponse,
  StateResponse,
  ToggleResponse,
  TranslateWordsResponse,
} from './types';

// Track which tabs have translation enabled (in-memory cache, backed by storage)
const translatedTabs = new Set<number>();

// Add a tab to the translated set and persist
function addTranslatedTab(tabId: number): void {
  translatedTabs.add(tabId);
  void saveTranslatedTabs();
}

/* v8 ignore start — chrome.storage API calls are not testable in unit tests */
// Load translatedTabs from storage on startup
async function loadTranslatedTabs(): Promise<void> {
  try {
    const result = await chrome.storage.local.get('translatedTabs');
    if (Array.isArray(result.translatedTabs)) {
      for (const tabId of result.translatedTabs) {
        if (typeof tabId === 'number') {
          translatedTabs.add(tabId);
        }
      }
    }
  } catch {
    // Ignore storage errors
  }
}
/* v8 ignore stop */

// Remove a tab from the translated set and persist
function removeTranslatedTab(tabId: number): void {
  translatedTabs.delete(tabId);
  void saveTranslatedTabs();
}

/* v8 ignore start — chrome.storage API calls are not testable in unit tests */
// Persist translatedTabs to storage (survives service worker suspension on mobile)
async function saveTranslatedTabs(): Promise<void> {
  try {
    await chrome.storage.local.set({ translatedTabs: [...translatedTabs] });
  } catch {
    // Ignore storage errors
  }
}
/* v8 ignore stop */

// Translation cache - persists across message calls for fast lookups
// Key: "format:word" (e.g., "ingglish:hello"), Value: translated word
const translationCache = new Map<string, string>();
const MAX_CACHE_SIZE = 50_000; // ~2MB assuming avg 40 bytes per entry

// Cache statistics for testing/debugging
export const cacheStats = {
  clear: () => {
    translationCache.clear();
    cacheStats.hits = 0;
    cacheStats.misses = 0;
  },
  hits: 0,
  misses: 0,
  size: () => translationCache.size,
};

// Default format
const DEFAULT_FORMAT: OutputFormat = 'ingglish';

// Get the current format from storage
async function getFormat(): Promise<OutputFormat> {
  try {
    const result = await chrome.storage.sync.get('outputFormat');
    return (result.outputFormat as OutputFormat) ?? DEFAULT_FORMAT;
  } catch {
    /* v8 ignore start */
    return DEFAULT_FORMAT;
    /* v8 ignore stop */
  }
}

// Set the format in storage
async function setFormat(format: OutputFormat): Promise<void> {
  await chrome.storage.sync.set({ outputFormat: format });
}

// Update icon based on translation state
function updateIcon(tabId: number, enabled: boolean): void {
  const suffix = enabled ? '' : '-off';
  chrome.action
    .setIcon({
      path: {
        16: `icons/icon16${suffix}.png`,
        48: `icons/icon48${suffix}.png`,
        128: `icons/icon128${suffix}.png`,
      },
      tabId,
    })
    .catch(() => {
      // Tab may have been closed - ignore
    });
}

// CSS to hide page content while translating (prevents flash of untranslated text)
const HIDE_CSS = `
  body {
    visibility: hidden !important;
  }
  body.ingglish-ready {
    visibility: visible !important;
  }
`;

// Get cached translation or compute and cache it
function getCachedTranslation(word: string, format: OutputFormat): string {
  const cacheKey = `${format}:${word}`;
  const cached = translationCache.get(cacheKey);

  if (cached !== undefined) {
    cacheStats.hits++;
    // Move to end for LRU eviction ordering
    translationCache.delete(cacheKey);
    translationCache.set(cacheKey, cached);
    return cached;
  }

  cacheStats.misses++;
  const translated = translateSync(word, { format });

  // Evict least-recently-used entry if cache is full
  if (translationCache.size >= MAX_CACHE_SIZE) {
    /* v8 ignore start */
    const firstKey = translationCache.keys().next().value;
    if (typeof firstKey === 'string') {
      translationCache.delete(firstKey);
    }
    /* v8 ignore stop */
  }

  translationCache.set(cacheKey, translated);
  return translated;
}

// Inject the lightweight translation script into a tab
async function injectTranslator(tabId: number): Promise<boolean> {
  try {
    // First inject CSS to hide content (prevents flash of untranslated text)
    await chrome.scripting.insertCSS({
      css: HIDE_CSS,
      target: { tabId },
    });

    // Then inject the translator script
    await chrome.scripting.executeScript({
      files: ['content-script.global.js'],
      target: { tabId },
    });
    return true;
  } catch (error) {
    console.error('Failed to inject translator:', error);
    return false;
  }
}

// Translate a batch of words (used by lightweight content script)
function translateWords(words: string[], format: OutputFormat): Record<string, string> {
  const translations: Record<string, string> = {};
  for (const word of words) {
    const lowerWord = word.toLowerCase();
    // Only translate if not already in result (dedup within batch)
    if (!Object.hasOwn(translations, lowerWord)) {
      translations[lowerWord] = getCachedTranslation(lowerWord, format);
    }
  }
  return translations;
}

// Listen for messages from popup and content scripts
chrome.runtime.onMessage.addListener(
  (
    message: ExtensionMessage,
    sender,
    sendResponse: (
      response: FormatResponse | StateResponse | ToggleResponse | TranslateWordsResponse
    ) => void
  ) => {
    if (message.type === 'GET_STATE') {
      // Use sender's tab ID if available (from content script), otherwise query active tab (from popup)
      void (async () => {
        const format = await getFormat();
        if (sender.tab?.id !== undefined) {
          const enabled = translatedTabs.has(sender.tab.id);
          sendResponse({ enabled, format });
          return;
        }
        withActiveTab((tabId) => {
          sendResponse({ enabled: tabId !== undefined && translatedTabs.has(tabId), format });
        });
      })();
      return true; // Keep channel open for async response
    }

    if (message.type === 'GET_FORMAT') {
      void getFormat().then((format) => {
        sendResponse({ format });
      });
      return true;
    }

    if (message.type === 'SET_FORMAT') {
      void setFormat(message.format).then(() => {
        // Send response first
        sendResponse({ format: message.format });

        // Retranslate all currently translated tabs with the new format
        for (const tabId of translatedTabs) {
          chrome.tabs.sendMessage(tabId, { format: message.format, type: 'RETRANSLATE' }, () => {
            // Ignore errors (tab may have been closed or script not injected)
            /* v8 ignore start */
            if (chrome.runtime.lastError) {
              console.log(`Retranslate message failed for tab ${tabId}`);
            }
            /* v8 ignore stop */
          });
        }
      });
      return true;
    }

    if (message.type === 'TRANSLATE_WORDS') {
      // Ensure dictionary is loaded, then translate
      void translate('')
        .then(() => {
          const translations = translateWords(message.words, message.format);
          sendResponse({ translations });
        })
        .catch(() => {
          sendResponse({ translations: {} });
        });
      return true;
    }

    if (message.type === 'TOGGLE') {
      withActiveTab((tabId) => {
        if (tabId === undefined) {
          sendResponse({ error: 'No active tab', success: false });
          return;
        }

        const wasEnabled = translatedTabs.has(tabId);
        toggleTab(tabId);
        sendResponse({ enabled: !wasEnabled, success: true });
      });
      return true; // Keep channel open for async response
    }

    return false;
  }
);

// Clean up when tabs are closed
chrome.tabs.onRemoved.addListener((tabId) => {
  removeTranslatedTab(tabId);
});

// Handle tab updates: restore icon and re-inject translator on navigation
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  const enabled = translatedTabs.has(tabId);

  // Restore icon state (Chrome resets icons on navigation)
  if (changeInfo.status === 'loading' || changeInfo.status === 'complete') {
    updateIcon(tabId, enabled);
  }

  // Re-inject translator on navigation/refresh for enabled tabs
  // Inject as early as possible - when loading starts (covers both navigation and refresh)
  if (changeInfo.status === 'loading' && enabled) {
    void translateTab(tabId);
  }
});

// Toggle translation for a specific tab
function toggleTab(tabId: number): void {
  const isEnabled = translatedTabs.has(tabId);

  if (isEnabled) {
    // Disable translation - restore original text
    removeTranslatedTab(tabId);
    updateIcon(tabId, false);

    chrome.tabs.sendMessage(tabId, { type: 'RESTORE' }, () => {
      /* v8 ignore start */
      if (chrome.runtime.lastError) {
        console.log('Restore message failed, page may need refresh');
      }
      /* v8 ignore stop */
    });
  } else {
    // Enable translation - inject script and translate
    addTranslatedTab(tabId);
    updateIcon(tabId, true);
    void translateTab(tabId);
  }
}

// Translate a tab. Chrome refuses the injection when we have no permission for the
// page, and then translation is off for that tab.
async function translateTab(tabId: number): Promise<void> {
  if (!(await injectTranslator(tabId))) {
    removeTranslatedTab(tabId);
    updateIcon(tabId, false);
  }
}

function withActiveTab(callback: (tabId: number | undefined) => void): void {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    callback(tabs[0]?.id);
  });
}

// Handle keyboard shortcut (Ctrl+Shift+I / Cmd+Shift+I)
chrome.commands.onCommand.addListener((command) => {
  if (command === 'toggle-translation') {
    withActiveTab((tabId) => {
      if (tabId !== undefined) {
        toggleTab(tabId);
      }
    });
  }
});

// Load persisted state and pre-load dictionary on service worker startup
void (async () => {
  // Restore translated tabs from storage (important for mobile where service worker suspends)
  await loadTranslatedTabs();

  // Pre-load dictionary for faster translations
  await translate('');
})();

console.log('Ingglish background service worker loaded');
