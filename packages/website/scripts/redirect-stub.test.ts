import { describe, expect, it } from 'vitest';
import { applyRedirectStub } from './redirect-stub';

const PAGE = [
  '<html><head>',
  '<link rel="canonical" href="https://ingglish.com/docs/old/" />',
  '<meta property="og:url" content="https://ingglish.com/docs/old/" />',
  '</head><body></body></html>',
].join('\n');

describe('applyRedirectStub', () => {
  const html = applyRedirectStub(PAGE, 'https://ingglish.com/docs/metrics/#what-the-search-found');

  it.each([
    '<link rel="canonical" href="https://ingglish.com/docs/metrics/#what-the-search-found"',
    '<meta property="og:url" content="https://ingglish.com/docs/metrics/#what-the-search-found"',
    '<meta http-equiv="refresh" content="0; url=https://ingglish.com/docs/metrics/#what-the-search-found" />',
  ])('contains %s', (expected) => {
    expect(html).toContain(expected);
  });

  it('no longer names its own address', () => {
    expect(html).not.toContain('/docs/old/');
  });

  it('puts the refresh in the head, first', () => {
    expect(html.indexOf('http-equiv="refresh"')).toBeLessThan(html.indexOf('<link rel="canonical"'));
  });

  it('escapes characters that would end an attribute', () => {
    expect(applyRedirectStub(PAGE, 'https://x.test/?a=1&b="2"')).toContain(
      'url=https://x.test/?a=1&amp;b=&quot;2&quot;'
    );
  });
});
