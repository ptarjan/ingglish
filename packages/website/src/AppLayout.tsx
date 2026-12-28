import { translate } from 'ingglish';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { DictContext } from './DictContext';
import { trackPageView } from './analytics';
import { useTheme } from './hooks/useTheme';
import { useUpdateCheck } from './hooks/useUpdateCheck';
import { HOME_META, ROUTE_META } from './route-meta';
import { sitePath, siteUrl } from './routes';

/** The navigation tabs in order. Descriptions come from route-meta.ts so the
 * pre-rendered <head> and the app never disagree. */
const TABS = [
  {
    id: 'tutorial',
    label: 'Tutorial',
    path: '/',
    title: 'Ingglish — What if English Spelling Made Sense?',
  },
  { id: 'text', label: 'Translate Text', path: '/text', title: 'Text Translator | Ingglish' },
  { id: 'url', label: 'Translate URL', path: '/url', title: 'URL Translator | Ingglish' },
  { id: 'guide', label: 'Spelling Guide', path: '/guide', title: 'Spelling Guide | Ingglish' },
  { id: 'docs', label: 'Docs', path: '/docs', title: 'Documentation | Ingglish' },
  {
    id: 'extension',
    label: 'Extension',
    path: '/extension',
    title: 'Browser Extension | Ingglish',
  },
  { id: 'explore', label: 'Word Explorer', path: '/explore', title: 'Word Explorer | Ingglish' },
  { id: 'experiment', label: 'Experiment', path: '/experiment', title: 'Experiment | Ingglish' },
  { id: 'games', label: 'Games', path: '/games', title: 'Games | Ingglish' },
] as const;

export default function AppLayout() {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<null | string>(null);
  const { cycleTheme, icon: themeIcon } = useTheme();
  const updateAvailable = useUpdateCheck();
  const location = useLocation();

  const tab = getTab(location.pathname);
  const activeTab = tab.id;
  const { description } = activeTab === 'tutorial' ? HOME_META : ROUTE_META[activeTab]!;

  // Hide tabs on tutorial only for the very first visit (no prior navigation)
  const [isFirstVisit] = useState(
    () =>
      activeTab === 'tutorial' &&
      (typeof sessionStorage === 'undefined' || !sessionStorage.getItem('visited'))
  );
  useEffect(() => {
    sessionStorage.setItem('visited', '1');
  }, []);

  // Track page views and update document title
  useEffect(() => {
    // Docs and Games manage their own titles via sub-routes
    if (activeTab !== 'docs' && activeTab !== 'games') {
      document.title = tab.title;
    }
    trackPageView(location.pathname);
    window.scrollTo(0, 0);
  }, [activeTab, tab.title, location.pathname]);

  useEffect(() => {
    // Preload dictionary by calling translate once
    translate('')
      .then(() => {
        setIsLoading(false);
      })
      .catch((error_: unknown) => {
        const message = error_ instanceof Error ? error_.message : 'Unknown error';
        setError(`Couldn't load the pronunciation dictionary: ${message}. Try reloading the page.`);
        setIsLoading(false);
      });
  }, []);

  // Flip tooltips below the word when near the top of the viewport
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = (e.target as Element).closest?.('[data-orig]');
      if (!target) {
        return;
      }
      const rect = target.getBoundingClientRect();
      target.classList.toggle('tooltip-below', rect.top < 35);
    };
    document.addEventListener('mouseover', handler, { capture: true });
    return () => {
      document.removeEventListener('mouseover', handler, { capture: true });
    };
  }, []);

  return (
    <DictContext.Provider value={{ error, isLoading }}>
      <div className="app">
        {updateAvailable && (
          <div className="update-banner">
            A new version is available.{' '}
            <button
              onClick={() => {
                globalThis.location.reload();
              }}
            >
              Reload
            </button>
          </div>
        )}
        <meta content={description} name="description" />
        <link href={siteUrl(tab.path)} rel="canonical" />
        <header className="header">
          <div className="header-title">
            <Link className="logo-link" to="/">
              <img alt="Ingglish logo" className="logo" height={56} src="/logo.svg" width={56} />
              <h1>Ingglish</h1>
            </Link>
            <Link
              className="btn-reset subtitle-link"
              style={isLoading ? { visibility: 'hidden' } : undefined}
              to="/guide/"
            >
              What if English spelling made sense?
            </Link>
            <div className="header-right">
              <button aria-label="Toggle theme" className="theme-toggle" onClick={cycleTheme}>
                {themeIcon}
              </button>
            </div>
          </div>
        </header>

        {!(activeTab === 'tutorial' && isFirstVisit) && (
          <nav
            className="tabs hide-scrollbar"
            style={isLoading ? { visibility: 'hidden' } : undefined}
          >
            {TABS.map(({ id, label, path }) => (
              <NavLink
                className={({ isActive }) => `tab ${isActive ? 'active' : ''}`}
                end={id === 'tutorial'}
                key={id}
                ref={
                  activeTab === id
                    ? (node) => {
                        node?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'nearest',
                          inline: 'center',
                        });
                      }
                    : undefined
                }
                // The trailing slash lands crawlers on the page instead of a
                // GitHub Pages 301 (see sitePath in routes.ts)
                to={sitePath(path)}
              >
                {label}
              </NavLink>
            ))}
          </nav>
        )}

        <main className="main">
          <Outlet />
        </main>

        <footer className="footer">
          <p>
            {/* Plain anchors (not react-router Links): /words and /rhymes are
                build-time static pages, not SPA routes, and these links make the
                pages under them crawlable from every page rather than the
                sitemap alone. */}
            Browse the phonetic spelling of <a href="/words/">common English words</a>, or find{' '}
            <a href="/rhymes/">words that rhyme</a>.
          </p>
          <p>
            Ingglish uses the{' '}
            <a
              href="https://github.com/cmusphinx/cmudict"
              rel="noopener noreferrer"
              target="_blank"
            >
              CMU Pronouncing Dictionary
            </a>{' '}
            (126,000+ words) to look up how each English word is pronounced, then spells it by
            sound.{' '}
            <a href="https://github.com/ptarjan/ingglish" rel="noopener noreferrer" target="_blank">
              View on GitHub
            </a>
          </p>
        </footer>
      </div>
    </DictContext.Provider>
  );
}

/** The tab a page belongs to; anything unknown shows the tutorial. */
function getTab(pathname: string): (typeof TABS)[number] {
  const segment = pathname.split('/', 2)[1];
  const id = segment === 'challenge' ? 'games' : segment;
  return TABS.find((tab) => tab.id === id) ?? TABS[0];
}
