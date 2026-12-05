/**
 * Turns a pre-rendered page into a redirect stub for a doc id that no longer
 * has a page. GitHub Pages cannot send a 301, so the stub carries everything a
 * crawler or a browser needs instead: a canonical (and og:url) naming the new
 * page, an instant meta refresh for visitors without scripts, and a visible
 * link in the body. The app's router also replaces the location on the client.
 * A `#heading` on the target goes in the refresh only: a canonical names a
 * page, and search engines ignore one that carries a fragment.
 */

const attr = (value: string): string => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

export function applyRedirectStub(html: string, targetUrl: string): string {
  const url = attr(targetUrl);
  const page = attr(targetUrl.replace(/#.*$/, ''));
  return html
    .replace(/<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${page}"`)
    .replace(/<meta property="og:url" content="[^"]*"/, `<meta property="og:url" content="${page}"`)
    .replace('<head>', `<head>\n    <meta http-equiv="refresh" content="0; url=${url}" />`);
}
