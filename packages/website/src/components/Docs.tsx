import type { JSX } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import {
  DOC_ENTRIES,
  DOC_INDEX_ID,
  docFile,
  docIdFromRoute,
  docRedirectTarget,
  docRoute,
  sitePath,
  siteUrl,
} from '../routes';

// Every markdown file under docs/ is bundled as HTML (vite-plugin-md converts it
// at build time). Which of them are pages, and in what order, is decided by
// DOC_ENTRIES in routes.ts alone.
const DOC_HTML = import.meta.glob<string>(
  ['../../../../docs/*.md', '../../../../docs/generated/README.md'],
  { eager: true, import: 'default' }
);

// A missing file (an API reference that was not generated) fails the build here.
const docHtml = (id: string): string => DOC_HTML[`../../../../docs/${docFile(id)}`]!;

// Order, section, short label, search-facing title and description of every doc
// live in routes.ts, shared with the build-time HTML so the pre-rendered <head>
// and the SPA's cannot disagree.
const DOC_SEO = new Map<string, { description: string; title: string }>(
  DOC_ENTRIES.map((e) => [e.id, { description: e.seoDescription, title: e.seoTitle }])
);

interface DocEntry {
  content: string;
  id: string;
  section: string;
  title: string;
}

interface HeadingInfo {
  id: string;
  level: number;
  text: string;
}

// Map markdown paths (relative to docs/) to doc ids for link handling
const fileToId = new Map(DOC_ENTRIES.map((e) => [docFile(e.id), e.id]));

const docs: DocEntry[] = DOC_ENTRIES.map((e) => ({
  // Pre-transform so .md links work without JS
  content: transformMdLinks(docHtml(e.id)),
  id: e.id,
  section: e.section,
  title: e.title,
}));

function decodeHtmlEntities(text: string): string {
  if (typeof document === 'undefined') {
    // SSR fallback: decode common HTML entities
    return (
      text
        .replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>')
        .replaceAll('&quot;', '"')
        .replaceAll('&#39;', "'")
        .replaceAll('&nbsp;', ' ')
        // Last, so an escaped entity such as &amp;lt; is decoded once
        .replaceAll('&amp;', '&')
    );
  }
  const textarea = document.createElement('textarea');
  textarea.innerHTML = text;
  return textarea.value;
}

/**
 * The stub for a doc id that no longer has a page. The pre-rendered HTML says
 * where the page went (and the build adds a canonical and a meta refresh); in
 * the browser the location is replaced at once.
 */
function DocRedirect({ hash, route }: { hash: string; route: string }): JSX.Element {
  const navigate = useNavigate();
  const to = `${sitePath(route)}${hash}`;
  useEffect(() => {
    void navigate(to, { replace: true });
  }, [navigate, to]);
  return (
    <div className="docs-container">
      <article className="docs-content">
        <h1>This page has moved</h1>
        <p>
          It is now at <a href={to}>{to}</a>, and your browser is being sent there now.
        </p>
      </article>
    </div>
  );
}

function Docs(): JSX.Element {
  const { docId } = useParams<{ docId?: string }>();
  const redirect = docId === undefined ? undefined : docRedirectTarget(docId);
  return redirect === undefined ? <DocsPage docId={docId} /> : <DocRedirect {...redirect} />;
}

function DocsPage({ docId: paramDocId }: { docId: string | undefined }): JSX.Element {
  const navigate = useNavigate();
  const contentRef = useRef<HTMLDivElement>(null);

  // Resolve activeDoc from URL param — default to first doc if param is missing or invalid
  const resolvedDocId =
    paramDocId !== undefined && docs.some((d) => d.id === paramDocId) ? paramDocId : DOC_INDEX_ID;

  const [activeDoc, setActiveDoc] = useState(resolvedDocId);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Sync activeDoc when URL param changes (e.g. browser back/forward)
  useEffect(() => {
    if (resolvedDocId !== activeDoc) {
      setActiveDoc(resolvedDocId);
    }
  }, [resolvedDocId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Scroll the active pill into view in the horizontal nav
  const activePillRef = useCallback((node: HTMLAnchorElement | null) => {
    node?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, []);

  const currentDoc = docs.find((d) => d.id === activeDoc)!;
  const seo = DOC_SEO.get(currentDoc.id)!;

  // Extract headings from current doc for TOC
  const currentHeadings = useMemo(() => extractHeadings(currentDoc.content), [currentDoc.content]);

  // Process links and headings after HTML is rendered
  useEffect(() => {
    const container = contentRef.current;
    if (container === null) {
      return;
    }

    // Add IDs to headings
    container.querySelectorAll('h1, h2, h3, h4').forEach((heading) => {
      const text = heading.textContent ?? '';
      const id = text
        .toLowerCase()
        .replaceAll(/[^\w\s-]/g, '')
        .replaceAll(/\s+/g, '-')
        .replaceAll(/-{2,}/g, '-')
        .replaceAll(/^-|-$/g, '');
      heading.id = id;
    });

    // Add SPA click handlers and target attributes to links
    // (.md links are already transformed to /docs/:id paths at module level)
    container.querySelectorAll('a').forEach((link) => {
      const href = link.getAttribute('href');
      if (href === null || href === '') {
        return;
      }

      // Internal doc links — add SPA navigation click handler
      if (href.startsWith('/docs/')) {
        const url = new URL(href, globalThis.location.origin);
        const docId = docIdFromRoute(url.pathname);
        const section = url.hash ? url.hash.slice(1) : undefined;
        link.addEventListener('click', (e) => {
          e.preventDefault();
          if (section !== undefined && section !== '') {
            void navigate(`${sitePath(docRoute(docId))}#${section}`);
            setTimeout(() => {
              document.querySelector(`#${CSS.escape(section)}`)?.scrollIntoView();
            }, 100);
          } else {
            void navigate(sitePath(docRoute(docId)));
            window.scrollTo(0, 0);
          }
        });
        return;
      }

      // Anchor links - use standard #sectionId (stays on current doc page)
      if (href.startsWith('#')) {
        return;
      }

      // External links open in new tab
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
    });
  }, [activeDoc, currentDoc.content, navigate]);

  // The title is rendered declaratively below (React hoists <title> to <head>),
  // so it stays in lockstep with the description and with the build-time HTML.

  // Scroll to section on initial load
  useEffect(() => {
    const sectionId = globalThis.location.hash ? globalThis.location.hash.slice(1) : null;
    if (sectionId !== null) {
      setTimeout(() => {
        document.querySelector(`#${CSS.escape(sectionId)}`)?.scrollIntoView();
      }, 100);
    }
  }, []);

  const handleDocClick = useCallback(
    (docId: string) => (e: React.MouseEvent) => {
      e.preventDefault();
      void navigate(sitePath(docRoute(docId)));
      window.scrollTo(0, 0);
    },
    [navigate]
  );

  const handleHeadingClick = useCallback(
    (docId: string, headingId: string) => (e: React.MouseEvent) => {
      e.preventDefault();
      document.querySelector(`#${CSS.escape(headingId)}`)?.scrollIntoView();
      void navigate(`${sitePath(docRoute(docId))}#${headingId}`);
    },
    [navigate]
  );

  return (
    <>
      <title>{seo.title}</title>
      <meta content={seo.description} name="description" />
      <link href={siteUrl(docRoute(currentDoc.id))} rel="canonical" />
      <div className="docs-container">
        <button
          aria-label={sidebarOpen ? 'Collapse navigation' : 'Expand navigation'}
          className="docs-sidebar-toggle"
          onClick={() => {
            setSidebarOpen((o) => !o);
          }}
          title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          type="button"
        >
          {sidebarOpen ? '\u00AB' : '\u00BB'}
        </button>
        <nav className={`docs-sidebar ${sidebarOpen ? '' : 'collapsed'}`}>
          <ul className="hide-scrollbar">
            {docs.map((doc, i) => (
              <li
                className={doc.section === docs[i - 1]?.section ? '' : 'docs-section-start'}
                key={doc.id}
              >
                {doc.section !== docs[i - 1]?.section && (
                  <div className="docs-section-header">{doc.section}</div>
                )}
                <a
                  className={`docs-nav-item ${activeDoc === doc.id ? 'active' : ''}`}
                  href={sitePath(docRoute(doc.id))}
                  onClick={handleDocClick(doc.id)}
                  ref={activeDoc === doc.id ? activePillRef : undefined}
                >
                  {doc.title}
                </a>
                {activeDoc === doc.id && currentHeadings.length > 0 && (
                  <ul className="docs-subsections">
                    {currentHeadings.map((heading) => (
                      <li key={heading.id}>
                        <a
                          className={`docs-subsection-link docs-subsection-h${heading.level}`}
                          href={`${sitePath(docRoute(doc.id))}#${heading.id}`}
                          onClick={handleHeadingClick(doc.id, heading.id)}
                        >
                          {heading.text}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </nav>
        <article className="docs-content">
          <div dangerouslySetInnerHTML={{ __html: currentDoc.content }} ref={contentRef} />
        </article>
      </div>
    </>
  );
}

function extractHeadings(html: string): HeadingInfo[] {
  const headings: HeadingInfo[] = [];
  // Match h2 and h3 tags and extract their full content (including nested HTML like links)
  const regex = /<h([23])[^>]*>([\s\S]*?)<\/h[23]>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    const level = Number.parseInt(match[1]!, 10);
    // Strip HTML tags and decode entities to get plain text.
    // Loop until stable to handle nested tags.
    let rawText = match[2]!;
    let prev: string;
    do {
      prev = rawText;
      rawText = rawText.replaceAll(/<[^>]+>/g, '');
    } while (rawText !== prev);
    rawText = rawText.trim();
    const text = decodeHtmlEntities(rawText);
    const id = text
      .toLowerCase()
      .replaceAll(/[^\w\s-]/g, '')
      .replaceAll(/\s+/g, '-')
      .replaceAll(/-{2,}/g, '-')
      .replaceAll(/^-|-$/g, '');
    headings.push({ id, level, text });
  }
  return headings;
}

/**
 * Replace .md file links with /docs/:id paths in HTML content.
 * Runs at module level so SSG output has correct links without JS.
 */
function transformMdLinks(html: string): string {
  return html.replaceAll(
    /href="([^"]*\.md)(?:#([^"]*))?"/g,
    (_match, mdPath: string, section?: string) => {
      // Links are relative to docs/. A bare file name also matches, except
      // README.md, which would otherwise capture any README outside docs/.
      const filename = mdPath.split('/').pop() ?? '';
      const docId =
        fileToId.get(mdPath.replace(/^\.\//, '')) ??
        (filename === 'README.md' ? undefined : fileToId.get(filename));
      if (docId === undefined) {
        return _match;
      }
      const frag = section !== undefined && section !== '' ? `#${section}` : '';
      return `href="${sitePath(docRoute(docId))}${frag}"`;
    }
  );
}

export default Docs;
