import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_ROUTES } from './route-meta';
import {
  DOC_ENTRIES,
  DOC_INDEX_ID,
  DOC_REDIRECTS,
  docFile,
  docIdFromRoute,
  docRedirectRoutes,
  docRedirectTarget,
  docRoute,
} from './routes';

const DOCS_DIR = path.join(import.meta.dirname, '..', '..', '..', 'docs');

describe('DOC_ENTRIES', () => {
  it('lists each doc once', () => {
    const ids = DOC_ENTRIES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('starts with the start page', () => {
    expect(DOC_ENTRIES[0].id).toBe(DOC_INDEX_ID);
  });

  it('keeps each section in one run, so the sidebar shows each heading once', () => {
    const runs = DOC_ENTRIES.map((e) => e.section).filter((s, i, all) => s !== all[i - 1]);
    expect(new Set(runs).size).toBe(runs.length);
  });

  it('has a markdown file behind every entry', () => {
    // docs/generated/ is built by typedoc and is not committed.
    const missing = DOC_ENTRIES.map((e) => docFile(e.id))
      .filter((f) => !f.startsWith('generated/'))
      .filter((f) => !existsSync(path.join(DOCS_DIR, f)));
    expect(missing).toEqual([]);
  });

  it('gives every entry except the start page a route in ALL_ROUTES', () => {
    const expected = DOC_ENTRIES.filter((e) => e.id !== DOC_INDEX_ID).map((e) => `docs/${e.id}`);
    expect(ALL_ROUTES.filter((r) => r.startsWith('docs/'))).toEqual(expected);
  });
});

describe('docRoute and docIdFromRoute', () => {
  it.each([
    ['index', 'docs'],
    ['metrics', 'docs/metrics'],
  ])('doc %s lives at %s', (id, route) => {
    expect(docRoute(id)).toBe(route);
  });

  it.each([
    ['docs', 'index'],
    ['/docs', 'index'],
    ['/docs/', 'index'],
    ['docs/metrics', 'metrics'],
    ['/docs/metrics/', 'metrics'],
  ])('route %s is doc %s', (route, id) => {
    expect(docIdFromRoute(route)).toBe(id);
  });
});

describe('docFile', () => {
  it.each([
    ['index', 'README.md'],
    ['metrics', 'metrics.md'],
    ['how-to-read-english', 'english-spelling-rules.md'],
    ['api-reference', 'generated/README.md'],
    ['not-a-doc', 'not-a-doc.md'],
  ])('doc %s is %s', (id, file) => {
    expect(docFile(id)).toBe(file);
  });
});

describe('doc redirects', () => {
  const redirects = { 'old-page': 'metrics#what-the-search-found', 'older-page': 'index' };

  it.each([
    ['old-page', { hash: '#what-the-search-found', id: 'metrics', route: 'docs/metrics' }],
    ['older-page', { hash: '', id: 'index', route: 'docs' }],
    ['metrics', undefined],
  ])('%s redirects to %j', (id, target) => {
    expect(docRedirectTarget(id, redirects)).toEqual(target);
  });

  it('pre-renders a stub route for each removed id', () => {
    expect(docRedirectRoutes(redirects)).toEqual(['docs/old-page', 'docs/older-page']);
  });

  it('is empty when nothing has been retired', () => {
    expect(docRedirectRoutes({})).toEqual([]);
  });

  it('points every real redirect at a live doc and never at a live doc id', () => {
    const live = new Set<string>(DOC_ENTRIES.map((e) => e.id));
    for (const [id, target] of Object.entries(DOC_REDIRECTS)) {
      expect(live.has(id), `${id} is both retired and listed`).toBe(false);
      expect(live.has(target.split('#')[0]!), `${id} -> ${target}`).toBe(true);
    }
  });

  it('keeps stubs out of the sitemap routes', () => {
    for (const route of docRedirectRoutes()) {
      expect(ALL_ROUTES).not.toContain(route);
    }
  });

  it('defaults to the shared map', () => {
    DOC_REDIRECTS['old-page'] = 'metrics';
    try {
      expect(docRedirectTarget('old-page')?.route).toBe('docs/metrics');
      expect(docRedirectRoutes()).toContain('docs/old-page');
    } finally {
      delete DOC_REDIRECTS['old-page'];
    }
  });
});
