import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { findBrokenLinks, internalTargets } from './check-links';

describe('internalTargets', () => {
  it.each([
    ['<a href="/text/#text=a">', ['text/index.html']],
    ['<a download href="app.zip">', ['extension/app.zip']],
    ['<script defer src="/word.js">', ['word.js']],
    ['<link rel="canonical" href="https://ingglish.com/">', ['index.html']],
    ['<a href="https://example.com/x">', []],
  ])('%s', (html, expected) => {
    expect(internalTargets(html, 'extension/index.html')).toEqual(expected);
  });
});

describe('findBrokenLinks', () => {
  let dist: string;

  beforeEach(() => {
    dist = mkdtempSync(join(tmpdir(), 'links-'));
    mkdirSync(join(dist, 'docs'));
    writeFileSync(join(dist, 'docs', 'index.html'), '<a href="/"></a><a href="app.zip"></a>');
    writeFileSync(join(dist, 'app.zip'), '');
    writeFileSync(join(dist, 'index.html'), '<a href="/docs"></a><a href="/app.zip"></a>');
  });

  afterEach(() => {
    rmSync(dist, { recursive: true });
  });

  it('reports a target the build did not produce, with the page linking to it', () => {
    expect([...findBrokenLinks(dist)]).toEqual([['docs/app.zip', join('docs', 'index.html')]]);
  });
});
