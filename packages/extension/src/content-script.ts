// Content script for Ingglish extension
// Delegates translation to the background service worker via message passing

import {
  applyTranslationsMap,
  ATTR_ORIGINAL_CONTENT,
  collectTextNodes,
  DEFAULT_SKIP_TAGS,
  extractWordsFromNodes,
  restoreDOM,
  WORD_SPAN_CLASS,
} from '@ingglish/dom';
import { getFormatNativeLabel, type OutputFormat } from '@ingglish/phonemes';
import type {
  ExtensionMessage,
  FormatResponse,
  RestoreMessage,
  RetranslateMessage,
  TranslateWordsResponse,
} from './types';

// Additional tags to skip for extension (security-sensitive)
const EXTENSION_SKIP_TAGS = [...DEFAULT_SKIP_TAGS, 'IFRAME', 'OBJECT', 'EMBED', 'SELECT'];

// State management
interface IngglishState {
  debounceTimer: null | ReturnType<typeof setTimeout>;
  injected: boolean;
  observer: MutationObserver | null;
  translated: boolean;
}

function getState(): IngglishState {
  const win = globalThis as { __ingglishStateLite?: IngglishState };
  win.__ingglishStateLite ??= {
    debounceTimer: null,
    injected: false,
    observer: null,
    translated: false,
  };
  return win.__ingglishStateLite;
}

const state = getState();

// Word batch size for translation requests
const WORD_BATCH_SIZE = 1000;

/* v8 ignore start — browser-only DOM/chrome API code below */

// Google Fonts families for the alternative scripts
const SCRIPT_FONTS: Record<string, string> = {
  deseret: 'Noto Sans Deseret',
  shavian: 'Noto Sans Shavian',
};

function addTranslationBadge(format: OutputFormat): void {
  if (document.querySelector('#ingglish-badge')) {
    return;
  }

  const badge = document.createElement('div');
  badge.id = 'ingglish-badge';
  badge.textContent = getFormatNativeLabel(format);
  badge.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    background: linear-gradient(135deg, #6366f1, #a855f7);
    color: white;
    padding: 8px 16px;
    border-radius: 20px;
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 14px;
    font-weight: 600;
    z-index: 999999;
    box-shadow: 0 4px 12px rgba(99, 102, 241, 0.3);
    cursor: pointer;
    transition: opacity 0.2s;
  `;

  badge.addEventListener('mouseenter', () => (badge.style.opacity = '0.8'));
  badge.addEventListener('mouseleave', () => (badge.style.opacity = '1'));
  badge.addEventListener('click', () => {
    badge.remove();
  });

  document.body?.append(badge);
}

function injectScriptFont(format: OutputFormat): void {
  const family = SCRIPT_FONTS[format];
  const id = `ingglish-${format}-font`;
  if (family === undefined || document.querySelector(`#${id}`)) {
    return;
  }
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}&display=swap`;
  document.head?.append(link);
}

// Check if extension context is still valid (not invalidated by extension reload)
function isContextValid(): boolean {
  try {
    return chrome.runtime?.id !== undefined;
  } catch {
    return false;
  }
}

// Ask the background worker; undefined when it cannot answer (the extension was reloaded)
async function request<T>(message: ExtensionMessage): Promise<T | undefined> {
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage(message, (response: T | undefined) => {
        resolve(chrome.runtime.lastError ? undefined : response);
      });
    } catch {
      resolve(undefined);
    }
  });
}

// Restore original text (keeps the ingglish-ready class so the page stays visible)
function restorePage(): void {
  /* v8 ignore start */
  if (state.debounceTimer !== null) {
    clearTimeout(state.debounceTimer);
    state.debounceTimer = null;
  }
  /* v8 ignore stop */
  state.observer?.disconnect();
  state.observer = null;

  restoreDOM(document.body);
  document.querySelector('#ingglish-badge')?.remove();
  state.translated = false;
}

// Show a message when the extension context is invalidated
function showContextInvalidMessage(): void {
  // Only show once
  if (document.querySelector('#ingglish-refresh-notice')) {
    return;
  }

  const notice = document.createElement('div');
  notice.id = 'ingglish-refresh-notice';
  notice.innerHTML =
    'Ingglish extension was updated. <a href="#" style="color: white; text-decoration: underline;">Refresh page</a> to continue translating.';
  notice.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    background: #ef4444;
    color: white;
    padding: 12px 16px;
    border-radius: 8px;
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 14px;
    z-index: 999999;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
    max-width: 300px;
  `;

  notice.querySelector('a')?.addEventListener('click', (e) => {
    e.preventDefault();
    location.reload();
  });

  document.body?.append(notice);
}

/* v8 ignore stop */

async function translatePage(format: OutputFormat): Promise<void> {
  injectScriptFont(format);

  const textNodes = collectTextNodes(document.body, EXTENSION_SKIP_TAGS);
  const translations = await translateWords(extractWordsFromNodes(textNodes), format);
  await applyTranslationsMap(document.body, translations, { showTooltips: true, textNodes });

  // Reveal the page now that translation is complete (CSS hides body until this class is added)
  document.body.classList.add('ingglish-ready');
  addTranslationBadge(format);
  observePage(format, translations);
  state.translated = true;
}

/* v8 ignore start — browser-only DOM code */

const WORD_SPAN = `.${WORD_SPAN_CLASS}`;

// The text a mutation added, leaving out our own output: the word spans, and the
// plain text between them (", "), whose parent carries ATTR_ORIGINAL_CONTENT.
// Queueing that would never end, since each pass creates fresh identical nodes.
function addedText(node: Node): Text[] {
  if (node.nodeType === Node.TEXT_NODE) {
    const parent = node.parentElement;
    const isNew =
      parent !== null &&
      !parent.hasAttribute(ATTR_ORIGINAL_CONTENT) &&
      !parent.closest(WORD_SPAN) &&
      node.textContent?.trim() !== '';
    return isNew ? [node as Text] : [];
  }
  return node.nodeType === Node.ELEMENT_NODE && !(node as Element).closest(WORD_SPAN)
    ? collectTextNodes(node as Element, EXTENSION_SKIP_TAGS)
    : [];
}

// Translate text the page adds later
function observePage(format: OutputFormat, initialTranslations: Record<string, string>): void {
  const translations = { ...initialTranslations };
  let pendingNodes: Text[] = [];
  let isProcessing = false;

  async function processPendingNodes(): Promise<void> {
    if (isProcessing) {
      return;
    }
    isProcessing = true;
    while (pendingNodes.length > 0) {
      const textNodes = pendingNodes;
      pendingNodes = [];
      const newWords = extractWordsFromNodes(textNodes).filter(
        (word) => !Object.hasOwn(translations, word)
      );
      Object.assign(translations, await translateWords(newWords, format));
      await applyTranslationsMap(document.body, translations, { showTooltips: true, textNodes });
    }
    isProcessing = false;
  }

  state.observer = new MutationObserver((mutations) => {
    // Stop observing if extension context is invalidated
    if (!isContextValid()) {
      state.observer?.disconnect();
      state.observer = null;
      showContextInvalidMessage();
      return;
    }

    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        pendingNodes.push(...addedText(node));
      }
    }

    // Wait for mutations to settle
    if (state.debounceTimer !== null) {
      clearTimeout(state.debounceTimer);
    }
    state.debounceTimer = setTimeout(() => {
      state.debounceTimer = null;
      void processPendingNodes();
    }, 100);
  });

  state.observer.observe(document.body, { childList: true, subtree: true });
}

async function startTranslation(): Promise<void> {
  if (!state.translated) {
    const response = await request<FormatResponse>({ type: 'GET_FORMAT' });
    await translatePage(response?.format ?? 'ingglish');
  }
}

// Translate words in batches to avoid overwhelming the message channel
async function translateWords(
  words: string[],
  format: OutputFormat
): Promise<Record<string, string>> {
  const translations: Record<string, string> = {};
  for (let i = 0; i < words.length; i += WORD_BATCH_SIZE) {
    if (!isContextValid()) {
      showContextInvalidMessage();
      break;
    }
    const response = await request<TranslateWordsResponse>({
      format,
      type: 'TRANSLATE_WORDS',
      words: words.slice(i, i + WORD_BATCH_SIZE),
    });
    Object.assign(translations, response?.translations);
  }
  return translations;
}

/* v8 ignore stop */

// Page changes run one at a time, so switching format twice, or turning the
// translation off while it is still being applied, ends in the state asked for last.
let lastJob: Promise<void> = Promise.resolve();
async function enqueue(job: () => Promise<void> | void): Promise<boolean> {
  const done = lastJob.then(job);
  lastJob = done.catch((error: unknown) => {
    /* v8 ignore start */
    console.error('Ingglish:', error);
    /* v8 ignore stop */
  });
  return done.then(
    () => true,
    /* v8 ignore start */
    () => false
    /* v8 ignore stop */
  );
}

// Set up message listener (only once)
if (!state.injected) {
  state.injected = true;

  chrome.runtime.onMessage.addListener(
    (
      message: RestoreMessage | RetranslateMessage,
      _sender,
      sendResponse: (response: { success: boolean }) => void
    ) => {
      void enqueue(async () => {
        if (message.type === 'RESTORE') {
          restorePage();
        } else if (state.translated) {
          restorePage();
          await translatePage(message.format);
        }
      }).then((success) => {
        sendResponse({ success });
      });
      return true; // Keep channel open for async response
    }
  );
}

/* v8 ignore start */
// If DOM is already ready, translate immediately; otherwise wait for DOMContentLoaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => void enqueue(startTranslation));
} else {
  void enqueue(startTranslation);
}
/* v8 ignore stop */
