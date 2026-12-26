/**
 * What the generated word and rhyme pages share: the HTML shell and its <head>,
 * escaping, link lists, the A–Z grouping, and the length limits a search result
 * puts on a title and a description. Their stylesheet and script are the static
 * files public/word.css and public/word.js.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { SITE } from '../src/routes';

export type TranslateSync = (text: string, opts?: { format?: 'ipa' | 'pronunciation' }) => string;

const WORD_JOINERS = /[⁠.]/g;
const STRESS_AND_JOINERS = /[⁠ˈˌ.]/g;

/** Strips word-joiners and syllable dots but keeps IPA stress marks (word-level display). */
export function cleanIpa(ipa: string): string {
  return ipa.replace(WORD_JOINERS, '');
}

/** Strips IPA stress marks, word-joiners, and syllable dots (per-sound display). */
export function cleanIpaSymbol(ipa: string): string {
  return ipa.replace(STRESS_AND_JOINERS, '');
}

/** A word's IPA without the slashes the translator puts around it. */
export function wordIpa(word: string, translateSync: TranslateSync): string {
  return cleanIpa(translateSync(word, { format: 'ipa' })).replace(/^\/|\/$/g, '');
}

/** Google shows about this much of a <title> before it truncates. */
export const TITLE_LIMIT = 60;
/** Google shows about this much of a meta description before it truncates. */
export const DESCRIPTION_LIMIT = 155;

/**
 * First candidate that fits `limit` code points, else the last one. Candidates
 * must run richest-to-shortest, so a long word loses a whole clause rather than
 * being cut mid-fact by the search engine.
 */
export function fitText(candidates: string[], limit: number): string {
  for (const c of candidates) {
    if ([...c].length <= limit) {
      return c;
    }
  }
  return candidates.at(-1)!;
}

/** Sentence-cases a headword: every competitor on the SERP starts with a capital. */
export function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]!);
}

/** Same Google Analytics script as index.html, so static pages fire a page_view too. */
const GA_SNIPPET = '<script defer src="/ga.js"></script>';

/** The stylesheet and script every generated page shares. */
const PAGE_ASSETS = `<link rel="stylesheet" href="/word.css">
<script defer src="/word.js"></script>`;

/** Top bar of every generated page, with a box to look up another word (see public/word.js). */
const SITE_HEADER = `<header><a href="/">Ingglish</a>
<form class="find" action="/words/" data-event="word_search"><input name="t" type="search" placeholder="Find a word" aria-label="Look up a word" autocapitalize="none" maxlength="200"></form>
<a href="/text/">Translator</a></header>`;

/** Bottom of every generated page. */
const SITE_FOOTER = `<footer>
<a href="/">Ingglish</a> respells English so that each spelling always makes the same sound.
<a href="/words/">Words A–Z</a> · <a href="/rhymes/">Rhymes</a>
</footer>`;

/** Everything that differs between two generated pages. */
interface Page {
  title: string;
  description: string;
  /** Site path with both slashes, e.g. "/word/cat/". */
  path: string;
  /** Adds the social-card tags, with this as their title. */
  ogTitle?: string;
  /** schema.org markup. */
  jsonLd?: unknown;
  main: string;
}

export function renderPage({ title, description, path, ogTitle, jsonLd, main }: Page): string {
  const url = SITE + path;
  const desc = escapeHtml(description);
  const head = [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${desc}">`,
    `<link rel="canonical" href="${url}">`,
  ];
  if (ogTitle !== undefined) {
    head.push(
      '<meta property="og:type" content="article">',
      `<meta property="og:title" content="${escapeHtml(ogTitle)}">`,
      `<meta property="og:description" content="${desc}">`,
      `<meta property="og:url" content="${url}">`,
      '<meta name="twitter:card" content="summary">'
    );
  }
  if (jsonLd !== undefined) {
    head.push(`<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`);
  }
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${head.join('\n')}
${GA_SNIPPET}
${PAGE_ASSETS}
</head>
<body>
${SITE_HEADER}
<main>
${main}
</main>
${SITE_FOOTER}
</body>
</html>
`;
}

/** A browsable index page: a page that ends by sending the reader to the translator. */
export function renderIndexPage(page: Page): string {
  return renderPage({
    ...page,
    main: `${page.main}\n<p><a class="cta" href="/text/">Translate any text →</a></p>`,
  });
}

/**
 * "Try your own sentence" box; public/word.js handles the submit. The plain link inside is the
 * no-JS fallback.
 */
export function tryBox(word: string): string {
  const w = escapeHtml(word);
  const sentence = `I said “${w}” out loud.`;
  return `<form class="try" action="/text/" data-event="word_page_try" data-word="${w}">
<label>Try your own sentence<br><input name="t" value="${sentence}" maxlength="200"></label><button>Translate</button>
<p><a href="/text/#text=${encodeURIComponent(word)}">Or open the full translator</a></p>
</form>`;
}

/** Links to one page per name ("cat" → <a href="/word/cat/">cat</a>). */
export function linkList(section: 'rhymes' | 'word', names: string[]): string {
  return names.map((n) => `<a href="/${section}/${n}/">${escapeHtml(n)}</a>`).join('');
}

/** The URL-safe index letter for a word ('a'–'z'). */
export function letterOf(word: string): string {
  return word[0]!.toLowerCase();
}

/** Groups words by their first letter, each list sorted alphabetically. */
export function groupByLetter(words: string[]): Map<string, string[]> {
  const byLetter = new Map<string, string[]>();
  for (const w of [...words].sort()) {
    const letter = letterOf(w);
    let list = byLetter.get(letter);
    if (!list) {
      list = [];
      byLetter.set(letter, list);
    }
    list.push(w);
  }
  return byLetter;
}

/* v8 ignore start -- filesystem */
/** Writes a page where the site serves `path` (e.g. "word/cat") from. */
export function writePage(distDir: string, path: string, html: string): void {
  const dir = join(distDir, path);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), html);
}
/* v8 ignore stop */
