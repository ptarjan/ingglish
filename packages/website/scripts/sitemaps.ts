/**
 * The word and rhyme sitemaps and the sitemap index: dist/sitemap-words[-N].xml,
 * dist/sitemap-rhymes[-N].xml and dist/sitemap.xml, plus the renderer behind
 * dist/sitemap-pages.xml, which ./after-build writes.
 *
 * This lives apart from the word-page generator on purpose. WORD_PAGE_SOURCES
 * in ./lastmod dates all 48,831 word URLs from the commit history of the files
 * that decide what those pages say, and build-word-pages.ts is one of them.
 * While the sitemap renderers sat in that file, editing a sitemap re-dated
 * every word page whose HTML had not changed. Sitemap code belongs where
 * touching it cannot claim a freshness the pages do not have.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { SITE, siteUrl } from '../src/routes.ts';

import {
  type GitDateReader,
  LASTMOD_FALLBACK,
  lastmodForRoute,
  newestLastmodIn,
  readGitDate,
  rhymePagesLastmod,
  wordPagesLastmod,
} from './lastmod.ts';

// A sitemap may hold at most 50,000 URLs, and crossing the line does not drop
// the overflow — Google rejects the whole file, so every word page would go
// dark at once. The dictionary had reached 48,831. Chunk well below the cap so
// the next few thousand words are a non-event.
export const SITEMAP_CHUNK_SIZE = 25_000;

interface Sitemap {
  filename: string;
  xml: string;
}

function urlset(urls: string[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

/** Splits `locs` into <name>.xml, <name>-2.xml, … of at most SITEMAP_CHUNK_SIZE URLs each. */
function chunkedSitemaps(name: string, locs: string[], lastmod: string): Sitemap[] {
  const urls = locs.map((loc) => `  <url><loc>${loc}</loc><lastmod>${lastmod}</lastmod></url>`);
  return Array.from({ length: Math.ceil(urls.length / SITEMAP_CHUNK_SIZE) }, (_, i) => ({
    filename: i === 0 ? `${name}.xml` : `${name}-${i + 1}.xml`,
    xml: urlset(urls.slice(i * SITEMAP_CHUNK_SIZE, (i + 1) * SITEMAP_CHUNK_SIZE)),
  }));
}

/**
 * sitemap-pages.xml: the homepage, the app routes and the docs. No changefreq
 * or priority — Google ignores both, so they are pure noise.
 */
export function renderPagesSitemap(routes: readonly string[], read: GitDateReader = readGitDate) {
  return urlset(
    routes.map(
      (r) =>
        `  <url>\n    <loc>${siteUrl(r)}</loc>\n` +
        `    <lastmod>${lastmodForRoute(r, read)}</lastmod>\n  </url>`
    )
  );
}

/**
 * Builds the words sitemaps: the hub, each letter page, and every word, split
 * into files of at most SITEMAP_CHUNK_SIZE URLs.
 *
 * Every URL shares one `lastmod` because every page here is regenerated as a
 * batch from the same generator and dictionaries — see wordPagesLastmod, which
 * reads that date out of git rather than off the clock.
 *
 * The first chunk keeps the historical `sitemap-words.xml` name. Google has
 * that URL on file from earlier submissions, and renaming it would 404 a
 * sitemap it is still fetching — an avoidable Search Console error for no gain.
 */
export function renderWordsSitemaps(words: string[], letters: string[], lastmod: string) {
  const locs = [
    `${SITE}/words/`,
    ...letters.map((l) => `${SITE}/words/${l}/`),
    ...words.map((w) => `${SITE}/word/${w}/`),
  ];
  return chunkedSitemaps('sitemap-words', locs, lastmod);
}

/**
 * Builds the rhyme sitemaps: the /rhymes/ hub, its letter pages and every
 * /rhymes/<word>/ page, chunked like the word sitemaps. Today's pages fit in one file — the
 * chunking is here so growth past the cap is a non-event rather than a rejected
 * sitemap, exactly as for the words.
 */
export function renderRhymesSitemaps(rhymeWords: string[], letters: string[], lastmod: string) {
  const names = [...letters, ...rhymeWords];
  const locs = [`${SITE}/rhymes/`, ...names.map((name) => `${SITE}/rhymes/${name}/`)];
  return chunkedSitemaps('sitemap-rhymes', locs, lastmod);
}

/** Builds the sitemap index referencing the page sitemap and every word sitemap. */
export function renderSitemapIndex(sitemaps: { filename: string; lastmod: string }[]): string {
  const maps = sitemaps
    .map(
      ({ filename, lastmod }) =>
        `  <sitemap><loc>${SITE}/${filename}</loc><lastmod>${lastmod}</lastmod></sitemap>`
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${maps}\n</sitemapindex>\n`;
}

/* v8 ignore start -- filesystem orchestration; the pure builders above are unit-tested */
/**
 * Writes the word sitemaps and the sitemap index into `distDir`, and returns
 * how many word sitemaps were written.
 */
export function writeSitemaps(
  distDir: string,
  words: string[],
  letters: string[],
  rhymeWords: string[],
  rhymeLetters: string[]
): number {
  const wordsLastmod = wordPagesLastmod();
  const wordSitemaps = renderWordsSitemaps(words, letters, wordsLastmod);
  for (const { filename, xml } of wordSitemaps) {
    writeFileSync(join(distDir, filename), xml);
  }
  // Dated from their own generator: a rhyme page changes when the rhyme model
  // or its renderer changes, which is not when a word page changes.
  const rhymesLastmod = rhymePagesLastmod();
  const rhymeSitemaps = renderRhymesSitemaps(rhymeWords, rhymeLetters, rhymesLastmod);
  for (const { filename, xml } of rhymeSitemaps) {
    writeFileSync(join(distDir, filename), xml);
  }
  // The index entry for sitemap-pages.xml is dated from the file vite already
  // wrote, so the two can never disagree about what is in it.
  const pagesSitemap = join(distDir, 'sitemap-pages.xml');
  const pagesLastmod = existsSync(pagesSitemap)
    ? newestLastmodIn(readFileSync(pagesSitemap, 'utf-8'))
    : LASTMOD_FALLBACK;
  writeFileSync(
    join(distDir, 'sitemap.xml'),
    renderSitemapIndex([
      { filename: 'sitemap-pages.xml', lastmod: pagesLastmod },
      ...wordSitemaps.map((s) => ({ filename: s.filename, lastmod: wordsLastmod })),
      ...rhymeSitemaps.map((s) => ({ filename: s.filename, lastmod: rhymesLastmod })),
    ])
  );
  return wordSitemaps.length;
}
/* v8 ignore stop */
