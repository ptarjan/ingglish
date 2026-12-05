/**
 * Turns a pre-rendered page into a redirect stub for a doc id that no longer
 * has a page. GitHub Pages cannot send a 301, so the stub carries everything a
 * crawler or a browser needs instead: a canonical (and og:url) naming the new
 * page, an instant meta refresh for visitors without scripts, and a visible
 * link in the body. The app's router also replaces the location on the client.
 */

const attr = (value: string): string => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

export function applyRedirectStub(html: string, targetUrl: string): string {
  const url = attr(targetUrl);
  return html
    .replace(/<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${url}"`)
    .replace(/<meta property="og:url" content="[^"]*"/, `<meta property="og:url" content="${url}"`)
    .replace('<head>', `<head>\n    <meta http-equiv="refresh" content="0; url=${url}" />`);
}
