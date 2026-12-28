import { loadLangDict, translateSyncWithMapping } from 'ingglish';
import { useCallback, useEffect, useRef, useState } from 'react';
import { translateDOM } from '@ingglish/dom';
import { getLanguage } from '@ingglish/ipa';
import type { OutputFormat } from '@ingglish/phonemes';
import {
  decodeResponse,
  getBaseUrl,
  isHashOnlyChange,
  processProxiedHtml,
  shouldSkipUrl,
} from '../url-proxy';

// Use custom proxy if configured, otherwise fall back to allorigins
const CORS_PROXY: string =
  import.meta.env.VITE_CORS_PROXY_URL ?? 'https://api.allorigins.win/raw?url=';

interface UseUrlTranslatorOptions {
  onLanguageDetected?: (lang: string) => void;
  onNavigate?: (url: string, lang?: string) => void;
  outputFormat?: OutputFormat;
  selectedLanguage?: string;
}

interface UseUrlTranslatorResult {
  clear: () => void;
  dictLoading: boolean;
  error: null | string;
  hasContent: boolean;
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  isLoading: boolean;
  setUrl: (url: string) => void;
  translateUrl: (targetUrl: string, pushHistory?: boolean) => Promise<void>;
  url: string;
}

export function useUrlTranslator(options: UseUrlTranslatorOptions = {}): UseUrlTranslatorResult {
  const {
    onLanguageDetected,
    onNavigate,
    outputFormat = 'ingglish',
    selectedLanguage = 'en',
  } = options;
  const [url, setUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [hasContent, setHasContent] = useState(false);
  const [error, setError] = useState<null | string>(null);
  const [dictLoading, setDictLoading] = useState(true);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  // Track the current translateUrl function for popstate handler
  const translateUrlRef = useRef<((url: string, pushHistory?: boolean) => Promise<void>) | null>(
    null
  );
  // Track the current base URL for resolving relative links from postMessage
  const baseUrlRef = useRef<null | string>(null);
  // Track the current loaded URL (for detecting hash-only changes)
  const currentUrlRef = useRef<null | string>(null);
  // Track the previous format to detect changes
  const prevFormatRef = useRef<OutputFormat>(outputFormat);
  // Track the previous language to detect changes
  const prevLangRef = useRef<string>(selectedLanguage);

  // Handle hash-only navigation by scrolling within the iframe
  const scrollToHash = useCallback((hash: string) => {
    const iframe = iframeRef.current;
    if (!iframe?.contentDocument) {
      return;
    }

    const targetId = hash.slice(1); // Remove the leading #
    if (!targetId) {
      return;
    }

    const targetElement =
      iframe.contentDocument.querySelector(`#${CSS.escape(targetId)}`) ??
      iframe.contentDocument.querySelector(`[name="${CSS.escape(targetId)}"]`);

    if (targetElement) {
      targetElement.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  // Load dictionary for the selected language.
  // English is preloaded by App.tsx so loadLangDict resolves instantly from cache.
  useEffect(() => {
    let cancelled = false;
    setDictLoading(true);
    loadLangDict(selectedLanguage)
      .then(() => {
        if (!cancelled) {
          setDictLoading(false);
        }
      })
      .catch((error_: unknown) => {
        if (!cancelled) {
          console.error('Failed to load dictionary:', error_);
          setDictLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedLanguage]);

  /** Shows `newUrl`: scrolls when it is a heading on the loaded page, else loads and translates it. */
  const openUrl = useCallback(
    (newUrl: string, pushHistory = true) => {
      setUrl(newUrl);
      if (currentUrlRef.current !== null && isHashOnlyChange(currentUrlRef.current, newUrl)) {
        scrollToHash(new URL(newUrl).hash);
        currentUrlRef.current = newUrl;
        if (pushHistory) {
          onNavigate?.(newUrl);
        }
        return;
      }
      void translateUrlRef.current?.(newUrl, pushHistory);
    },
    [scrollToHash, onNavigate]
  );

  /** Follows a link of the loaded page. */
  const openLink = useCallback(
    (href: string) => {
      if (baseUrlRef.current !== null && URL.canParse(href, baseUrlRef.current)) {
        openUrl(new URL(href, baseUrlRef.current).href);
      }
    },
    [openUrl]
  );

  const translateUrl = useCallback(
    async (targetUrl: string, pushHistory = true): Promise<void> => {
      const iframe = iframeRef.current;
      if (!iframe) {
        return;
      }

      setIsLoading(true);
      setError(null);

      // Push to browser history so back button works
      if (pushHistory) {
        globalThis.history.pushState(
          { translatorUrl: targetUrl },
          '',
          globalThis.location.pathname
        );
        // Update URL in address bar immediately (before translation completes)
        onNavigate?.(targetUrl, selectedLanguage === 'en' ? undefined : selectedLanguage);
      } else {
        // Not pushing — just tag current entry with translator state so popstate
        // handler knows about this URL (e.g. initial load from /url?url=...)
        globalThis.history.replaceState({ translatorUrl: targetUrl }, '', globalThis.location.href);
      }

      try {
        const parsedUrl = new URL(targetUrl);
        const isSameOrigin = parsedUrl.origin === globalThis.location.origin;

        if (isSameOrigin) {
          // Same-origin: load via src so scripts render the SPA, then translate
          iframe.removeAttribute('srcdoc'); // it would win over src
          await loadIframe(iframe, { src: targetUrl });
          // Wait for SPA to render (scripts need time after load event)
          await new Promise((r) => setTimeout(r, 1500));
          baseUrlRef.current = getBaseUrl(targetUrl);

          // The page keeps its own scripts, so it has no injected click handler
          iframe.contentDocument?.addEventListener('click', (e: MouseEvent) => {
            const href = (e.target as Element)?.closest?.('a[href]')?.getAttribute('href');
            if (href && !shouldSkipUrl(href)) {
              e.preventDefault();
              e.stopPropagation();
              openLink(href);
            }
          });
        } else {
          const { baseUrl, html } = await fetchPage(parsedUrl.href);
          await loadIframe(iframe, { srcdoc: html });
          baseUrlRef.current = baseUrl;
        }

        const iframeDoc = iframe.contentDocument;
        if (!iframeDoc?.body) {
          throw new Error('Failed to access iframe content');
        }
        currentUrlRef.current = targetUrl;
        setHasContent(true);

        // Auto-detect page language from <html lang="..."> attribute.
        // Only when the user hasn't explicitly chosen a language (still on
        // the default "en"). Many pages have incorrect lang attributes
        // (e.g. lang="en" on Odia pages, lang="nb" on Icelandic sagas,
        // lang="zh" on Cantonese pages), so once the user picks a language
        // we trust their choice.
        let effectiveLang = selectedLanguage;
        if (selectedLanguage === 'en') {
          const pageLang = iframeDoc.documentElement.lang?.split('-')[0]?.toLowerCase();
          if (pageLang && pageLang !== 'en' && getLanguage(pageLang)) {
            effectiveLang = pageLang;
            // Update prevLangRef so the retranslation effect won't double-translate
            prevLangRef.current = pageLang;
            onLanguageDetected?.(pageLang);
          }
        }

        // Load dictionary for the effective language and translate
        await loadLangDict(effectiveLang);
        const translateWithMappingFn = (text: string, format: OutputFormat) =>
          translateSyncWithMapping(text, { format, lang: effectiveLang });

        await translateDOM(iframeDoc.body, {
          chunked: true,
          chunkSize: 500,
          outputFormat,
          showTooltips: true,
          translateAttributes: true,
          translateWithMappingFn,
        });
      } catch (error_) {
        setError(
          `Failed to load page: ${error_ instanceof Error ? error_.message : 'Unknown error'}`
        );
      } finally {
        setIsLoading(false);
      }
    },
    [outputFormat, onNavigate, onLanguageDetected, selectedLanguage, openLink]
  );

  const clear = useCallback(() => {
    setUrl('');
    setError(null);
    setHasContent(false);
    currentUrlRef.current = null;

    const iframe = iframeRef.current;
    if (iframe) {
      iframe.srcdoc = '';
    }
  }, []);

  // Keep ref updated for popstate handler
  translateUrlRef.current = translateUrl;

  // Handle link clicks from iframe via postMessage (works on iOS)
  useEffect(() => {
    const handleMessage = (e: MessageEvent<unknown>) => {
      // srcdoc iframes have origin "null" (string literal)
      // Only accept messages from our iframe or same origin
      if (e.origin !== 'null' && e.origin !== globalThis.location.origin) {
        return;
      }

      // Type guard for our message format
      const data = e.data as null | { href?: string; type?: string };
      if (
        data?.type === 'ingglish-link-click' &&
        typeof data.href === 'string' &&
        !shouldSkipUrl(data.href)
      ) {
        openLink(data.href);
      }
    };

    globalThis.addEventListener('message', handleMessage);
    return () => {
      globalThis.removeEventListener('message', handleMessage);
    };
  }, [openLink]);

  // Handle browser back/forward navigation
  // Also handle iOS Safari's BFCache restoration via pageshow event
  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      const state = e.state as null | { translatorUrl?: string };
      if (state?.translatorUrl === undefined) {
        clear();
      } else {
        // The entry is already in the history
        openUrl(state.translatorUrl, false);
      }
    };

    // Handle BFCache restoration on iOS Safari
    // When user navigates back, Safari may restore from cache without firing popstate
    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        // Page was restored from BFCache - check if we need to retranslate
        const state = history.state as null | { translatorUrl?: string };
        if (state?.translatorUrl !== undefined) {
          setUrl(state.translatorUrl);
          void translateUrlRef.current?.(state.translatorUrl, false);
        }
      }
    };

    globalThis.addEventListener('popstate', handlePopState);
    globalThis.addEventListener('pageshow', handlePageShow);
    return () => {
      globalThis.removeEventListener('popstate', handlePopState);
      globalThis.removeEventListener('pageshow', handlePageShow);
    };
  }, [clear, openUrl]);

  // Retranslate when output format or language changes
  useEffect(() => {
    const formatChanged = prevFormatRef.current !== outputFormat;
    const langChanged = prevLangRef.current !== selectedLanguage;
    if ((formatChanged || langChanged) && hasContent && url.length > 0 && !dictLoading) {
      void translateUrlRef.current?.(url, false);
    }
    prevFormatRef.current = outputFormat;
    prevLangRef.current = selectedLanguage;
  }, [outputFormat, hasContent, url, selectedLanguage, dictLoading]);

  return {
    clear,
    dictLoading,
    error,
    hasContent,
    iframeRef,
    isLoading,
    setUrl,
    translateUrl,
    url,
  };
}

/** Fetches a page through the CORS proxy, made safe to show in the iframe. */
async function fetchPage(pageUrl: string) {
  const response = await fetch(`${CORS_PROXY}${encodeURIComponent(pageUrl)}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch: ${response.status}`);
  }
  return processProxiedHtml(await decodeResponse(response), { pageUrl, proxyUrl: CORS_PROXY });
}

/** Loads `content` into the iframe and waits for it. */
async function loadIframe(
  iframe: HTMLIFrameElement,
  content: { src: string } | { srcdoc: string }
): Promise<void> {
  await new Promise<void>((resolve) => {
    iframe.addEventListener(
      'load',
      () => {
        resolve();
      },
      { once: true }
    );
    Object.assign(iframe, content);
  });
}
