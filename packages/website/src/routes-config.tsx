import type { ComponentType, LazyExoticComponent, ReactNode } from 'react';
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

/** A route to a lazily loaded page. `needsDictionary` holds it back until words can be translated. */
function page(path: string, content: ReactNode, needsDictionary: boolean): RouteObject {
  const guarded = <ErrorBoundary>{content}</ErrorBoundary>;
  return {
    element: (
      <Suspense fallback={loading}>
        {needsDictionary ? <DictGate>{guarded}</DictGate> : guarded}
      </Suspense>
    ),
    path,
  };
}

/** TextTranslator, started from and shared through the address bar. */
function TextTranslatorRoute() {
  const [initialText] = useState(() => initialParam('text') ?? '');
  const [initialLang] = useState(() => initialParam('lang'));

  const handleShareText = useCallback((text: string, lang?: string): string => {
    const shareUrl = translatorUrl('/text', { lang, text });
    globalThis.history.replaceState(null, '', shareUrl);
    return shareUrl;
  }, []);

  return (
    <TextTranslator initialLang={initialLang} initialText={initialText} onShare={handleShareText} />
  );
}

/** The page's own address with `params` as its whole query; empty ones are left out. */
function translatorUrl(
  pathname: string,
  params: Record<string, null | string | undefined>
): string {
  const url = new URL(pathname, globalThis.location.origin);
  for (const [name, value] of Object.entries(params)) {
    if (value) {
      url.searchParams.set(name, value);
    }
  }
  return url.toString();
}

/** UrlTranslator, started from and shared through the address bar. */
function UrlTranslatorRoute() {
  const [initialUrl] = useState(() => initialParam('url') ?? '');
  const [initialLang] = useState(() => initialParam('lang'));

  const handleShareUrl = useCallback((url: string, lang?: string): string => {
    const shareUrl = translatorUrl('/url', { lang, url });
    globalThis.history.replaceState({ translatorUrl: url }, '', shareUrl);
    return shareUrl;
  }, []);

  const handleUrlNavigate = useCallback(
    (url: string, lang?: string) => {
      const currentLang = new URL(globalThis.location.href).searchParams.get('lang');
      handleShareUrl(url, lang ?? currentLang ?? undefined);
    },
    [handleShareUrl]
  );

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
      page('text', <TextTranslatorRoute />, true),
      page('url', <UrlTranslatorRoute />, true),
      page('guide', <SpellingGuide />, false),
      page('extension', <Extension />, false),
      page('explore', <WordExplorer />, true),
      page('experiment', <Experiment />, true),
      page('docs/:docId?', <Docs />, false),
      page('games/:gameId?', <Games />, true),
      { element: <Navigate replace to="/games/reading/" />, path: 'challenge' },
      { element: <WordRoute />, path: 'word/:word' },
    ],
    element: <AppLayout />,
    errorElement: <RouteError />,
  },
];
