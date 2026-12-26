/**
 * Everything dist/ needs beyond what vite bundles, in the order it is made.
 * vite.config.ts runs this once the bundle is on disk.
 */
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { build } from 'esbuild';
import type { UserConfig } from 'vite';

import { ALL_ROUTES } from '../src/route-meta.ts';
import { generateOgImages } from './generate-og-images.ts';
import { prerenderRoutes } from './prerender.ts';
import { renderPagesSitemap } from './sitemaps.ts';

/**
 * @param root packages/website
 * @param buildId written to build-id.txt, which the app polls to notice a new deploy
 * @param define the constants vite compiles into the app
 */
export async function afterBuild(
  root: string,
  buildId: string,
  define: Record<string, string> & UserConfig['define']
): Promise<void> {
  const distDir = join(root, 'dist');

  // Two scripts that load on their own, outside the app: the service worker, and
  // the bookmarklet with its dictionary inside.
  for (const [source, target] of [
    ['src/sw.ts', 'sw.js'],
    ['src/bookmarklet.ts', 'bookmarklet.js'],
  ] as const) {
    await build({
      bundle: true,
      conditions: ['source'],
      define,
      entryPoints: [join(root, source)],
      format: 'iife',
      logLevel: 'error',
      minify: true,
      outfile: join(distDir, target),
    });
  }

  generateOgImages(distDir, join(distDir, 'og-image.svg'));
  await prerenderRoutes(root, define);
  writeFileSync(join(distDir, 'sitemap-pages.xml'), renderPagesSitemap(['', ...ALL_ROUTES]));

  // The word and rhyme pages, their sitemaps, and the index that lists every
  // sitemap. A process of its own, so the workspace packages it translates with
  // resolve to their TypeScript source. WORD_PAGES=0 skips it.
  if (process.env.WORD_PAGES !== '0') {
    execSync('npx tsx --conditions=source scripts/build-word-pages.ts', {
      cwd: root,
      stdio: 'inherit',
    });
  }

  writeFileSync(join(distDir, 'build-id.txt'), `${buildId}\n`);
}
