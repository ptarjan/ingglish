import { describe, expect, it } from 'vitest';
import {
  rhymeDescription,
  rhymeTitle,
  renderRhymeLetterPage,
  renderRhymePage,
  renderRhymesHub,
  type RhymePageData,
} from './build-rhyme-pages';
import { renderWordPage, type WordData } from './build-word-pages';
import { DESCRIPTION_LIMIT, TITLE_LIMIT } from './page-parts';
import { AUDIO_CLAIM } from './seo-claims';

const len = (s: string): number => [...s].length;

/** Headwords across the length range that really get rhyme pages, with their counts. */
const SAMPLE: { word: string; examples: string[]; n: number; near: number }[] = [
  { word: 'cat', examples: ['that', 'at', 'bat', 'hat', 'flat', 'rat'], n: 29, near: 40 },
  { word: 'day', examples: ['they', 'okay', 'hey', 'way', 'say', 'away'], n: 167, near: 0 },
  { word: 'colonel', examples: ['journal', 'eternal', 'internal'], n: 9, near: 1 },
  {
    word: 'celebration',
    examples: [
      'information',
      'situation',
      'conversation',
      'operation',
      'vacation',
      'investigation',
    ],
    n: 655,
    near: 16,
  },
  {
    word: 'responsibility',
    examples: ['ability', 'possibility', 'facility', 'utility', 'stability', 'humility'],
    n: 41,
    near: 0,
  },
];
const titleOf = (s: (typeof SAMPLE)[number]): string => rhymeTitle(s.word, s.n, s.near);
const descriptionOf = (s: (typeof SAMPLE)[number]): string =>
  rhymeDescription(s.word, s.examples, s.n, s.near);

const CAT: RhymePageData = {
  word: 'cat',
  ipa: 'ˈkæt',
  rime: 'æt',
  rimeIngglish: 'at',
  examples: ['that', 'hat'],
  rhymes: [
    { word: 'hat', ingglish: 'hat', syllables: 1 },
    { word: 'combat', ingglish: 'kambat', syllables: 2 },
    { word: 'that', ingglish: 'dhat', syllables: 1 },
  ],
  endRhymes: [{ word: 'acrobat', ingglish: 'akrabat', syllables: 3 }],
  nearRhymes: [
    { word: 'back', ingglish: 'bak', syllables: 1, hasPage: true },
    { word: 'yak', ingglish: 'yak', syllables: 1, hasPage: false },
  ],
};

describe('rhymeTitle and rhymeDescription', () => {
  it.each(SAMPLE.map((s) => [s.word, s] as const))('%s fits the SERP limits', (_word, s) => {
    expect(len(titleOf(s))).toBeLessThanOrEqual(TITLE_LIMIT);
    expect(len(descriptionOf(s))).toBeLessThanOrEqual(DESCRIPTION_LIMIT);
    // Degrades by dropping a whole clause, never by truncating one.
    expect(titleOf(s)).not.toMatch(/[&:]\s*$/);
    expect(descriptionOf(s).endsWith('.')).toBe(true);
    expect(titleOf(s)).toContain(`${s.n}`);
  });

  it.each([
    ['cat', 29, 40, 'Words that rhyme with Cat: 29 rhymes & 40 near rhymes'],
    ['day', 167, 0, 'Words that rhyme with Day: 167 rhymes'],
    ['colonel', 9, 1, 'Words that rhyme with Colonel: 9 rhymes & 1 near rhyme'],
  ])('titles the page for %s with what it lists', (word, n, near, expected) => {
    expect(rhymeTitle(word, n, near)).toBe(expected);
  });

  it.each([
    [
      'names the commonest rhymes and counts the rest',
      descriptionOf(SAMPLE[0]!),
      'Cat rhymes with that, at, bat, hat, flat, rat and 23 more. ' +
        'Every rhyme by syllable count, plus 40 near rhymes.',
    ],
    [
      'names fewer when they are long',
      rhymeDescription('celebration', SAMPLE[3]!.examples, 655, 16),
      'Celebration rhymes with information, situation, conversation and 652 more. ' +
        'Every rhyme by syllable count, plus 16 near rhymes.',
    ],
    [
      'counts no rest when it names them all, and promises no near rhymes it lacks',
      rhymeDescription('cat', ['hat', 'bat'], 2, 0),
      'Cat rhymes with hat and bat. Every rhyme by syllable count, most common first.',
    ],
  ])('%s', (_what, description, expected) => {
    expect(description).toBe(expected);
  });

  it('gives every headword its own title and description', () => {
    expect(new Set(SAMPLE.map(titleOf)).size).toBe(SAMPLE.length);
    expect(new Set(SAMPLE.map(descriptionOf)).size).toBe(SAMPLE.length);
  });

  // The page has no recording, and neither do the pages it links to.
  it.each(SAMPLE.map((s) => [s.word, s] as const))('%s promises no audio', (_word, s) => {
    expect(`${titleOf(s)} ${descriptionOf(s)}`).not.toMatch(AUDIO_CLAIM);
  });
});

describe('renderRhymePage', () => {
  const html = renderRhymePage(CAT);

  it('is a complete document that is its own canonical', () => {
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('<link rel="canonical" href="https://ingglish.com/rhymes/cat/">');
    // Pointing the canonical at /word/cat/ would hand the whole experiment back
    // to the page that already exists.
    expect(html).not.toContain('href="https://ingglish.com/word/cat/">');
    expect(html).toContain('<h1>Words that rhyme with cat</h1>');
  });

  it('answers the question before the lists', () => {
    expect(html).toContain('<p>“Cat” rhymes with that, hat and 1 more.</p>');
    expect(html.indexOf('“Cat” rhymes with')).toBeLessThan(html.indexOf('<h2>'));
    expect(html).toContain('Ingglish spells it\n“at”');
  });

  it('lists the rhymes by syllable count, with the Ingglish spelling where it differs', () => {
    expect(html).toContain(
      '<h2>1-syllable rhymes for “cat”</h2>\n<ul class="words">' +
        '<li><a href="/word/hat/">hat</a></li><li><a href="/word/that/">that</a> dhat</li></ul>\n' +
        '<h2>2-syllable rhymes for “cat”</h2>\n<ul class="words">' +
        '<li><a href="/word/combat/">combat</a> kambat</li></ul>'
    );
    expect(html).toContain('<a href="/word/cat/">');
  });

  // A perfect rhyme's own rhyme page lists the same words over again; a near
  // rhyme's lists different ones.
  it('links near rhymes, and only those, to their rhyme pages', () => {
    expect(html).toContain('<a href="/word/acrobat/">acrobat</a> akrabat');
    expect(html).toContain('<a href="/rhymes/back/">back</a> bak');
    expect(html).toContain('<a href="/word/yak/">yak</a>');
    expect(html.match(/href="\/rhymes\/[a-z]{2,}\/"/g)).toEqual(['href="/rhymes/back/"']);
  });

  it('leaves out the sections it has nothing for', () => {
    const bare = renderRhymePage({ ...CAT, endRhymes: [], nearRhymes: [] });
    expect(html).toContain('Other words that end like “cat”');
    expect(html).toContain('Near rhymes for “cat”');
    expect(bare).not.toContain('Other words that end like');
    expect(bare).not.toContain('Near rhymes');
  });

  it('leads back to the index, for readers and for search results', () => {
    expect(html).toContain('<a href="/rhymes/">Rhymes</a> › <a href="/rhymes/c/">C</a>');
    expect(html).toContain('"@type":"BreadcrumbList"');
    expect(html).toContain(
      '{"@type":"ListItem","position":2,"name":"C","item":"https://ingglish.com/rhymes/c/"}'
    );
  });

  it('carries the Google Analytics tag so rhyme landings are measured', () => {
    expect(html).toContain('<script defer src="/ga.js"></script>');
  });

  // ~6.4k more generated pages share the word pages' stylesheet.
  it('links the shared stylesheet instead of inlining CSS', () => {
    expect(html).toContain('<link rel="stylesheet" href="/word.css">');
    expect(html).not.toContain('<style>');
  });

  /**
   * A rhyme page that repeated the word page's tables would be a duplicate of
   * it, and the two would compete for the same query.
   */
  it('shares no letter-by-letter or frequency table with the word page', () => {
    expect(html).not.toContain('is spelled in Ingglish');
    expect(html).not.toContain('SUBTLEX');
    expect(html).not.toContain('class="facts"');
  });
});

describe('renderRhymesHub', () => {
  const html = renderRhymesHub(
    [
      { rime: 'æt', word: 'cat', size: 40 },
      { rime: 'ɝnəl', word: 'journal', size: 9 },
    ],
    ['c', 'j'],
    ['you']
  );

  it('links the letter pages, the most common words and every rhyme group', () => {
    expect(html).toContain('<a href="/rhymes/c/">c</a><a href="/rhymes/j/">j</a>');
    expect(html).toContain('<a href="/rhymes/you/">you</a>');
    expect(html).toContain('<a href="/rhymes/cat/">/æt/ — cat</a> 40 words');
    expect(html).toContain('<a href="/rhymes/journal/">/ɝnəl/ — journal</a> 9 words');
    expect(html).toContain('<link rel="canonical" href="https://ingglish.com/rhymes/">');
  });
});

describe('renderRhymeLetterPage', () => {
  it('links every rhyme page for the letter, and back to the hub', () => {
    const html = renderRhymeLetterPage('c', ['cat', 'cut']);
    expect(html).toContain('<h1>Rhymes for words starting with C</h1>');
    expect(html).toContain('<a href="/rhymes/cat/">cat</a><a href="/rhymes/cut/">cut</a>');
    expect(html).toContain('<a href="/rhymes/">← All rhymes</a>');
    expect(html).toContain('<link rel="canonical" href="https://ingglish.com/rhymes/c/">');
  });
});

describe('renderWordPage links to rhymes', () => {
  const data: WordData = {
    word: 'colonel',
    ingglish: 'kernal',
    ipa: 'ˈkɝnəl',
    guide: 'KER-nal',
    sounds: [
      { ingglish: 'k', ipa: 'k', vowel: false },
      { ingglish: 'er', ipa: 'ɝ', vowel: true },
      { ingglish: 'n', ipa: 'n', vowel: false },
      { ingglish: 'a', ipa: 'ə', vowel: true },
      { ingglish: 'l', ipa: 'l', vowel: false },
    ],
    syllables: 2,
    frequencyRank: 3,
    corpusSize: 48_000,
    perMillion: 10,
    stressIndex: 0,
    rime: 'ɝnəl',
    spelling: [{ from: 'colonel', to: 'kernal' }],
  };

  it.each([
    ['its own rhyme page', 'colonel'],
    ['the rhyme page of a commoner word', 'journal'],
  ])('links %s, quoting the count that page lists', (_what, word) => {
    const html = renderWordPage(data, ['kernel'], [], { word, total: 9 });
    expect(html).toContain(
      `<a href="/rhymes/${word}/">See all 9 words that rhyme with “${word}” →</a>`
    );
  });

  it('links none when the word has no rhymes or no rhyme page', () => {
    expect(renderWordPage(data, ['kernel'])).not.toMatch(/rhymes\/[a-z]/);
    expect(renderWordPage(data, [], [], { word: 'colonel', total: 9 })).not.toMatch(
      /rhymes\/[a-z]/
    );
  });

  it('links the rhyme index from the footer', () => {
    expect(renderWordPage(data, [])).toContain('<a href="/rhymes/">Rhymes</a>\n</footer>');
  });
});
