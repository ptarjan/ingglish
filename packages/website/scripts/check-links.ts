/**
 * Fails when a page in dist/ links to, or loads, a file on this site that the build did not
 * produce. Run on the finished build, just before it is deployed:
 *   npx tsx scripts/check-links.ts
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ORIGIN = 'https://ingglish.com';
const LINK = /<(?:a|link|script|img)\b[^>]*?\s(?:href|src)="([^"]+)"/g;

/** The dist-relative files an HTML page at `page` (e.g. "extension/index.html") needs. */
export function internalTargets(html: string, page: string): string[] {
  const base = new URL(posix.join('/', page), ORIGIN);
  const targets = new Set<string>();
  for (const [, href] of html.matchAll(LINK)) {
    const url = new URL(href!.replaceAll('&amp;', '&'), base);
    if (url.origin === ORIGIN) {
      const path = decodeURIComponent(url.pathname).replace(/^\/+/, '');
      targets.add(path === '' || path.endsWith('/') ? `${path}index.html` : path);
    }
  }
  return [...targets];
}

/** Broken targets, each with the first page that links to it. */
export function findBrokenLinks(distDir: string): Map<string, string> {
  const broken = new Map<string, string>();
  const known = new Set<string>();
  for (const page of readdirSync(distDir, { encoding: 'utf8', recursive: true })) {
    if (!page.endsWith('.html')) {
      continue;
    }
    for (const target of internalTargets(readFileSync(join(distDir, page), 'utf8'), page)) {
      if (known.has(target) || broken.has(target)) {
        continue;
      }
      const file = join(distDir, target);
      // A directory without its trailing slash is served by a redirect, so it is not broken.
      const served =
        existsSync(file) && (!statSync(file).isDirectory() || existsSync(join(file, 'index.html')));
      if (served) {
        known.add(target);
      } else {
        broken.set(target, page);
      }
    }
  }
  return broken;
}

/* v8 ignore start -- command-line entry point */
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const broken = findBrokenLinks(join(import.meta.dirname, '..', 'dist'));
  for (const [target, page] of broken) {
    console.error(`${page} links to /${target}, which is not in the build`);
  }
  process.exit(broken.size > 0 ? 1 : 0);
}
/* v8 ignore stop */
