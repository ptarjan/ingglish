#!/usr/bin/env -S npx vite-node --script
/**
 * Times each phase of translating a page, on a saved Wikipedia article in jsdom.
 * `npm run bench` times the walk over the text nodes alone.
 *
 * Run from packages/dom: npx vite-node --script scripts/profile-page.ts
 */
import { readFileSync } from 'fs';
import { JSDOM } from 'jsdom';
import { applyTranslationsMap } from '../src/translate/apply-map';
import { extractWordsFromNodes } from '../src/traversal/extract';
import { collectTextNodes } from '../src/traversal/text-nodes';

const WARMUP = 5;

const html = readFileSync(new URL('wikipedia.html', import.meta.url), 'utf-8');

/** A fresh copy of the article, made the global document. */
function loadPage(): Element {
  const { window } = new JSDOM(html);
  Object.assign(globalThis, {
    document: window.document,
    Document: window.Document,
    Node: window.Node,
    NodeFilter: window.NodeFilter,
    requestAnimationFrame: (callback: () => void) => setTimeout(callback, 0),
    window,
  });
  return window.document.body;
}

/** Time `phase` on a fresh page each time. */
async function time(
  name: string,
  iterations: number,
  phase: (body: Element) => unknown
): Promise<void> {
  const times: number[] = [];
  for (let i = 0; i < WARMUP + iterations; i++) {
    const body = loadPage();
    const start = performance.now();
    await phase(body);
    if (i >= WARMUP) times.push(performance.now() - start);
  }
  const average = times.reduce((a, b) => a + b, 0) / times.length;
  const ms = (value: number) => `${value.toFixed(2).padStart(8)}ms`;
  console.log(
    `${name.padEnd(28)} avg ${ms(average)}  min ${ms(Math.min(...times))}  max ${ms(Math.max(...times))}`
  );
}

export async function main(iterations = 20) {
  const nodes = collectTextNodes(loadPage());
  const words = extractWordsFromNodes(nodes);
  const translations = Object.fromEntries(words.map((word) => [word, `${word}-tr`]));
  console.log(
    `${(html.length / 1024).toFixed(1)} KB of HTML, ${nodes.length} text nodes, ` +
      `${words.length} different words\n`
  );

  await time('Collect the text nodes', iterations, (body) => collectTextNodes(body));
  await time('Collect, then list the words', iterations, (body) =>
    extractWordsFromNodes(collectTextNodes(body))
  );
  await time('Apply the translations', iterations, (body) =>
    applyTranslationsMap(body, translations, { showTooltips: false })
  );
  await time('Apply them with tooltips', iterations, (body) =>
    applyTranslationsMap(body, translations, { showTooltips: true })
  );
}

if (process.argv[1]?.includes('profile-page')) main().catch(console.error);
