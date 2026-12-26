/**
 * Writes one index.html per route into dist/: the app shell vite built, with the
 * route's server-rendered markup inside #root and the route's own <head>.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import react from '@vitejs/plugin-react-swc';
import { build, type UserConfig } from 'vite';

import { ALL_ROUTES, ROUTE_META } from '../src/route-meta.ts';
import {
  docIdFromRoute,
  docRedirectRoutes,
  docRedirectTarget,
  SITE,
  siteUrl,
} from '../src/routes.ts';
import markdown from '../vite-plugin-md.ts';
import { ROUTE_OG } from './generate-og-images.ts';

interface PageHead {
  title: string;
  description: string;
  /** The canonical address. */
  url: string;
  /** Social-card image. */
  image: string;
  /** Where to send the visitor, for a page that has moved. */
  refresh?: string;
}

/**
 * The <head> of a route. A removed doc id is a redirect stub: hosting cannot send
 * a 301, so its canonical names the page that replaced it and a meta refresh takes
 * visitors there. The `#heading` goes in the refresh only — a canonical names a
 * page, and search engines ignore one that carries a fragment.
 */
export function pageHead(route: string): PageHead {
  // 'docs/faq' shares the 'docs' image.
  const section = route.split('/')[0]!;
  const image = `${SITE}/${section in ROUTE_OG ? `og/${section}` : 'og-image'}.png`;
  const moved = docRedirectTarget(docIdFromRoute(route));
  if (moved === undefined) {
    return { ...ROUTE_META[route]!, image, url: siteUrl(route) };
  }
  const url = siteUrl(moved.route);
  return {
    title: ROUTE_META[moved.route]!.title,
    description: `This page has moved to ${url}.`,
    image,
    refresh: url + moved.hash,
    url,
  };
}

/** Replaces the homepage's <head> values, which index.html ships with, by a route's own. */
export function setHead(html: string, head: PageHead): string {
  const { description, image, refresh, title, url } = head;
  const values: [start: string, value: string][] = [
    ['<title>', title],
    ['<meta name="description" content="', description],
    ['<link rel="canonical" href="', url],
    ['<meta property="og:title" content="', title],
    ['<meta property="og:description" content="', description],
    ['<meta property="og:url" content="', url],
    ['<meta property="og:image" content="', image],
    ['<meta name="twitter:title" content="', title],
    ['<meta name="twitter:description" content="', description],
    ['<meta name="twitter:image" content="', image],
  ];
  let result = html;
  for (const [start, value] of values) {
    result = result.replace(new RegExp(`${start}[^"<]*`), () => start + value);
  }
  return refresh === undefined
    ? result
    : result.replace(
        '<head>',
        `<head>\n    <meta http-equiv="refresh" content="0; url=${refresh}" />`
      );
}

/** Puts `appHtml` inside #root, in place of the static loading shell. */
export function fillRoot(html: string, appHtml: string): string {
  const open = '<div id="root">';
  const start = html.indexOf(open);
  // #root's own closing tag is the last </div> before the first inline script after it.
  const end = html.lastIndexOf('</div>', html.indexOf('<script>', start));
  if (start === -1 || end < start) {
    throw new Error('index.html has no <div id="root"> followed by an inline script');
  }
  return html.slice(0, start) + open + appHtml + html.slice(end);
}

/**
 * 404.html, which GitHub Pages serves for every unknown URL. It keeps the app
 * shell so client routing still boots, but it must not present itself as the
 * homepage: the homepage's title and canonical would read as a soft 404 no matter
 * what status code the server sends.
 */
export function notFoundPage(homepage: string): string {
  return homepage
    .replace(/<title>[^<]*<\/title>/, '<title>Page not found | Ingglish</title>')
    .replace(
      /<meta name="description" content="[^"]*"[^>]*>/,
      '<meta name="description" content="This page does not exist." />' +
        '<meta name="robots" content="noindex" />'
    )
    .replace(/<link rel="canonical" href="[^"]*"[^>]*>/, '');
}

/* v8 ignore start -- runs the bundler and writes files; the pure parts above are unit-tested */
export async function prerenderRoutes(root: string, define: UserConfig['define']): Promise<void> {
  const distDir = join(root, 'dist');
  const ssgDir = join(distDir, '.ssg');
  await build({
    build: {
      outDir: ssgDir,
      rolldownOptions: { output: { format: 'esm' } },
      ssr: join(root, 'src/entry-ssg.tsx'),
    },
    configFile: false,
    define,
    logLevel: 'error',
    plugins: [react(), markdown()],
    root,
    ssr: { resolve: { conditions: ['source'] } },
  });
  const { render } = (await import(pathToFileURL(join(ssgDir, 'entry-ssg.js')).href)) as {
    render: (url: string) => Promise<string>;
  };

  const shell = readFileSync(join(distDir, 'index.html'), 'utf-8');
  // The homepage keeps the <head> index.html ships with.
  const homepage = fillRoot(shell, await render('/'));
  writeFileSync(join(distDir, 'index.html'), homepage);
  writeFileSync(join(distDir, '404.html'), notFoundPage(homepage));
  for (const route of [...ALL_ROUTES, ...docRedirectRoutes()]) {
    const appHtml = await render(`/${route}`);
    mkdirSync(join(distDir, route), { recursive: true });
    writeFileSync(
      join(distDir, route, 'index.html'),
      setHead(fillRoot(shell, appHtml), pageHead(route))
    );
  }
  rmSync(ssgDir, { force: true, recursive: true });
}
/* v8 ignore stop */
