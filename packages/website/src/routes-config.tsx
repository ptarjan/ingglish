import type { ComponentType, LazyExoticComponent } from 'react';
import { lazy, Suspense, useCallback, useState } from 'react';
import type { RouteObject } from 'react-router';
import { Navigate, useParams } from 'react-router';
import AppLayout from './AppLayout';
import { DictGate } from './components/DictGate';
import ErrorBoundary from './components/ErrorBoundary';
import RouteError from './components/RouteError';
import Tutorial from './components/Tutorial';
import { initialParam } from './initial-param';

// Retry dynamic imports with a page reload on failure (handles stale chunks after deploys)
function lazyWithReload<T extends { default: ComponentType<object> }>(
  factory: () => Promise<T>
): LazyExoticComponent<T['default']> {
  return lazy(() =>
    factory().catch(() => {
      globalThis.location.reload();
      return new Promise<T>(() => void 0);
    })
  );
}

// Lazy so each page, and the sample corpus the translator imports, stays out of the main bundle
const PAGES = {
  docs: () => import('./components/Docs'),
  experiment: () => import('./components/Experiment'),
  explore: () => import('./components/WordExplorer'),
  extension: () => import('./components/Extension'),
  games: () => import('./components/Games'),
  guide: () => import('./components/SpellingGuide'),
  text: () => import('./components/TextTranslator'),
  url: () => import('./components/UrlTranslator'),
};

/**
 * Start downloading the page at `pathname`. DictGate only renders a page once the
 * dictionary has arrived, so without this its code would not be requested until then.
 */
export function preloadPage(pathname: string): void {
  const name = pathname.split('/')[1] ?? '';
  if (Object.hasOwn(PAGES, name)) {
    // A failure here is retried, and reported, by the lazy component's own import.
    PAGES[name as keyof typeof PAGES]().catch(() => void 0);
  }
}

const TextTranslator = lazyWithReload(PAGES.text);
const UrlTranslator = lazyWithReload(PAGES.url);
const SpellingGuide = lazyWithReload(PAGES.guide);
const Extension = lazyWithReload(PAGES.extension);
const Docs = lazyWithReload(PAGES.docs);
const Experiment = lazyWithReload(PAGES.experiment);
const WordExplorer = lazyWithReload(PAGES.explore);
const Games = lazyWithReload(PAGES.games);

const loading = (
  <div className="loading-screen">
    <div className="loading-spinner"></div>
  </div>
);

/** Build a shareable URL for the URL translator. */
function buildShareUrl(targetUrl: string): string {
  const url = new URL(globalThis.location.href);
  url.pathname = '/url';
  url.search = '';
  url.hash = '';
  url.searchParams.set('url', targetUrl);
  return url.toString();
}

function getInitialLang(): string | undefined {
  return initialParam('lang');
}

/** Read initial values from the URL (evaluated once). */
function getInitialText(): string {
  return initialParam('text') ?? '';
}

function getInitialUrl(): string {
  return initialParam('url') ?? '';
}

function SuspenseWrap({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={loading}>{children}</Suspense>;
}

/** Wrapper that provides share/navigate callbacks for TextTranslator. */
function TextTranslatorRoute() {
  const [initialText] = useState(getInitialText);
  const [initialLang] = useState(getInitialLang);

  const handleShareText = useCallback((text: string, lang?: string): string => {
    const url = new URL(globalThis.location.href);
    url.pathname = '/text';
    url.search = '';
    url.hash = '';
    url.searchParams.set('text', text);
    if (lang) {
      url.searchParams.set('lang', lang);
    }
    const shareUrl = url.toString();
    globalThis.history.replaceState(null, '', shareUrl);
    return shareUrl;
  }, []);

  return (
    <TextTranslator initialLang={initialLang} initialText={initialText} onShare={handleShareText} />
  );
}

/** Wrapper that provides share/navigate callbacks for UrlTranslator. */
function UrlTranslatorRoute() {
  const [initialUrl] = useState(getInitialUrl);
  const [initialLang] = useState(getInitialLang);

  const handleShareUrl = useCallback((targetUrl: string, lang?: string): string => {
    const shareUrl = buildShareUrl(targetUrl);
    const url = new URL(shareUrl);
    if (lang) {
      url.searchParams.set('lang', lang);
    }
    const finalUrl = url.toString();
    globalThis.history.replaceState({ translatorUrl: targetUrl }, '', finalUrl);
    return finalUrl;
  }, []);

  const handleUrlNavigate = useCallback((targetUrl: string, lang?: string) => {
    const shareUrl = buildShareUrl(targetUrl);
    const parsed = new URL(shareUrl);
    const effectiveLang = lang ?? new URL(globalThis.location.href).searchParams.get('lang');
    if (effectiveLang) {
      parsed.searchParams.set('lang', effectiveLang);
    }
    globalThis.history.replaceState({ translatorUrl: targetUrl }, '', parsed.toString());
  }, []);

  return (
    <UrlTranslator
      initialLang={initialLang}
      initialUrl={initialUrl}
      onNavigate={handleUrlNavigate}
      onShare={handleShareUrl}
    />
  );
}

/**
 * Common words have a static page at /word/<word>/, which the server sends instead of the app.
 * Any other word reaches this route through 404.html and is looked up in the Word Explorer.
 */
function WordRoute() {
  const { word = '' } = useParams();
  return <Navigate replace to={`/explore/#word=${encodeURIComponent(word)}`} />;
}

export const routes: RouteObject[] = [
  {
    children: [
      {
        element: (
          <DictGate>
            <Tutorial />
          </DictGate>
        ),
        index: true,
      },
      {
        element: (
          <SuspenseWrap>
            <DictGate>
              <ErrorBoundary>
                <TextTranslatorRoute />
              </ErrorBoundary>
            </DictGate>
          </SuspenseWrap>
        ),
        path: 'text',
      },
      {
        element: (
          <SuspenseWrap>
            <DictGate>
              <ErrorBoundary>
                <UrlTranslatorRoute />
              </ErrorBoundary>
            </DictGate>
          </SuspenseWrap>
        ),
        path: 'url',
      },
      {
        element: (
          <SuspenseWrap>
            <SpellingGuide />
          </SuspenseWrap>
        ),
        path: 'guide',
      },
      {
        element: (
          <SuspenseWrap>
            <Extension />
          </SuspenseWrap>
        ),
        path: 'extension',
      },
      {
        element: (
          <SuspenseWrap>
            <DictGate>
              <ErrorBoundary>
                <WordExplorer />
              </ErrorBoundary>
            </DictGate>
          </SuspenseWrap>
        ),
        path: 'explore',
      },
      {
        element: (
          <SuspenseWrap>
            <DictGate>
              <ErrorBoundary>
                <Experiment />
              </ErrorBoundary>
            </DictGate>
          </SuspenseWrap>
        ),
        path: 'experiment',
      },
      {
        element: (
          <SuspenseWrap>
            <ErrorBoundary>
              <Docs />
            </ErrorBoundary>
          </SuspenseWrap>
        ),
        path: 'docs/:docId?',
      },
      {
        element: (
          <SuspenseWrap>
            <DictGate>
              <ErrorBoundary>
                <Games />
              </ErrorBoundary>
            </DictGate>
          </SuspenseWrap>
        ),
        path: 'games/:gameId?',
      },
      {
        element: <Navigate replace to="/games/reading/" />,
        path: 'challenge',
      },
      {
        element: <WordRoute />,
        path: 'word/:word',
      },
    ],
    element: <AppLayout />,
    errorElement: <RouteError />,
  },
];
