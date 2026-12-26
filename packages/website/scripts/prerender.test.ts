import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { fillRoot, notFoundPage, pageHead, setHead } from './prerender';

const SHELL = readFileSync(join(import.meta.dirname, '..', 'index.html'), 'utf-8');

describe('pageHead', () => {
  it.each([
    ['text', 'https://ingglish.com/text/', 'https://ingglish.com/og/text.png'],
    ['games/daily', 'https://ingglish.com/games/daily/', 'https://ingglish.com/og-image.png'],
    ['docs/metrics', 'https://ingglish.com/docs/metrics/', 'https://ingglish.com/og/docs.png'],
  ])('%s is its own canonical', (route, url, image) => {
    expect(pageHead(route)).toMatchObject({ image, url });
    expect(pageHead(route).refresh).toBeUndefined();
  });

  it('names the replacement of a removed doc, with the heading in the refresh only', () => {
    expect(pageHead('docs/performance')).toMatchObject({
      description: 'This page has moved to https://ingglish.com/docs/contributing/.',
      refresh: 'https://ingglish.com/docs/contributing/#profiling',
      title: pageHead('docs/contributing').title,
      url: 'https://ingglish.com/docs/contributing/',
    });
  });
});

describe('setHead', () => {
  const head = { description: 'D & $1', image: 'I', title: 'T', url: 'U' };

  it('leaves nothing of the homepage in the shell, and touches nothing else', () => {
    const html = setHead(SHELL, head);
    for (const tag of [
      '<title>T</title>',
      '<meta name="description" content="D & $1" />',
      '<link rel="canonical" href="U" />',
      '<meta property="og:title" content="T" />',
      '<meta property="og:description" content="D & $1" />',
      '<meta property="og:url" content="U" />',
      '<meta property="og:image" content="I" />',
      '<meta name="twitter:title" content="T" />',
      '<meta name="twitter:description" content="D & $1" />',
      '<meta name="twitter:image" content="I" />',
    ]) {
      expect(html).toContain(tag);
    }
    expect(html.split('\n')).toHaveLength(SHELL.split('\n').length);
    expect(html).not.toContain('http-equiv="refresh"');
  });

  it('adds the refresh of a page that has moved', () => {
    expect(setHead(SHELL, { ...head, refresh: 'R#h' })).toContain(
      '<head>\n    <meta http-equiv="refresh" content="0; url=R#h" />'
    );
  });
});

describe('fillRoot', () => {
  it('replaces the loading shell, nested divs and all', () => {
    const html = '<body><div id="root"><div><div>wait</div></div></div><script>x</script></body>';
    expect(fillRoot(html, '<p>$& hi</p>')).toBe(
      '<body><div id="root"><p>$& hi</p></div><script>x</script></body>'
    );
    expect(fillRoot(SHELL, '')).not.toContain('Static shell');
  });

  it('fails on a page without the root element', () => {
    expect(() => fillRoot('<body></body>', 'x')).toThrow('no <div id="root">');
  });
});

describe('notFoundPage', () => {
  it('is not the homepage: its own title, noindex, no canonical', () => {
    const html = notFoundPage(SHELL);
    expect(html).toContain('<title>Page not found | Ingglish</title>');
    expect(html).toContain('<meta name="robots" content="noindex" />');
    expect(html).not.toContain('rel="canonical"');
  });
});
