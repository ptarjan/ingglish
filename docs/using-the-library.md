# Using the Library

How to translate text between English and Ingglish in your own code. The translator is published on npm as `ingglish`; a second package, `@ingglish/dom`, translates a live web page.

## Install

```bash
npm install ingglish          # translate text
npm install @ingglish/dom     # translate a web page (needs ingglish too)
```

Both packages ship ES modules and CommonJS, with TypeScript types. `ingglish` runs in Node.js and in the browser; `@ingglish/dom` needs a browser.

## Translate Text

```typescript
import { translate, reverseTranslate } from 'ingglish';

await translate('Hello, world!'); // 'Huhloh, werld!'
await reverseTranslate('Huhloh, werld!'); // 'Hello, world!'
```

Both functions return a promise, because the first call loads the pronunciation dictionary. Later calls reuse it.

Capitals, punctuation and spacing are kept. A word the dictionary lacks is still translated: the library tries British spellings, compound words and word endings, then falls back to rules that guess the pronunciation from the spelling.

Translate text whole, not word by word. Some English words are said two ways, and the words around them choose the spelling: `translate('I have read it')` gives `'Ai hav red it'`, but `translate('read')` gives `'reed'`. [Common Questions](faq.md) says which words this covers and how often it is right.

Going back to English, several words can share one Ingglish spelling, because they sound the same. `reverseTranslate` returns the most common one: `dhair` comes back as `there`, never `their`. One spelling is decided by the sentence instead: `red` comes back as `read` where a verb fits.

## Output Formats

Pass `format` to choose what comes out, or what goes in when translating back:

```typescript
await translate('Hello, world!', { format: 'ipa' }); // 'həˈloʊ, ˈwɝld!'
await reverseTranslate('həˈloʊ, ˈwɝld!', { format: 'ipa' }); // 'hello, world!'
```

`'ingglish'` (the default) and `'ipa'`, the International Phonetic Alphabet, are built in. Two more alphabets become available once you import their package:

```typescript
import '@ingglish/shavian'; // adds format: 'shavian'
import '@ingglish/deseret'; // adds format: 'deseret'

await translate('Hello, world!', { format: 'shavian' }); // '𐑣𐑩𐑤𐑴, 𐑢𐑻𐑤𐑛!'
```

## Sync Functions and Dictionary Loading

`translateSync` and `reverseTranslateSync` take the same arguments and return a string at once. They throw if the dictionary has not been loaded, so await one async call first:

```typescript
import { translate, translateSync } from 'ingglish';

await translate(''); // loads the dictionary
translateSync('Hello, world!'); // 'Huhloh, werld!'
```

`reverseTranslateSync` needs more data (the reverse dictionary and word frequencies), which `await reverseTranslate('')` loads.

The dictionaries are large: about 1 MB gzipped for English to Ingglish, and about 1.2 MB more for the way back. A bundler that supports dynamic `import()` puts them in their own chunks, fetched on the first call and not before.

To see which word became which, use `translateSyncWithMapping` (or `reverseTranslateSyncWithMapping`). It returns one token per word and per gap between words:

```typescript
import { translateSyncWithMapping } from 'ingglish';

translateSyncWithMapping('Good morning');
// [
//   { isWord: true, matched: true, original: 'Good', translated: 'Gud' },
//   { isWord: false, matched: true, original: ' ', translated: ' ' },
//   { isWord: true, matched: true, original: 'morning', translated: 'morning' },
// ]
```

## Translate a Web Page

```typescript
import { translateDOM, restoreDOM } from '@ingglish/dom';

await translateDOM(document.body, {
  showTooltips: true, // hover a word to see the original
  chunked: true, // spread the work across frames on large pages
});

restoreDOM(document.body); // put the English back
```

`translateDOM` rewrites the text under the element you give it, along with the `title`, `alt`, `placeholder` and `aria-label` attributes. It leaves code, form fields and scripts alone, and skips any element with the class `no-translate` or `notranslate`.

| Option                | Default      | What it does                                               |
| --------------------- | ------------ | ---------------------------------------------------------- |
| `showTooltips`        | `false`      | Wraps each word in a span that shows the original on hover |
| `chunked`             | `false`      | Translates a batch of text nodes per animation frame       |
| `chunkSize`           | `100`        | Text nodes per frame when `chunked` is on                  |
| `onProgress`          | none         | Called with `(processed, total)` as the work proceeds      |
| `outputFormat`        | `'ingglish'` | Any format from [Output Formats](#output-formats)          |
| `skipTags`            | see above    | Tag names to leave untranslated                            |
| `skipClasses`         | see above    | Class names to leave untranslated                          |
| `translateAttributes` | `true`       | Set to `false` to translate text only                      |

`translateDOM` handles the page as it is when you call it. To catch content added later, call it again on the new elements; the [Chrome extension](https://ingglish.com/extension/) does this with a `MutationObserver`.

## Command Line

There is no installed command. From a clone of the repository (set up as in [Working on Ingglish](contributing.md#setup)), run the translator in `packages/core`:

```bash
npm run translate -- "Hello, world!"     # English to Ingglish, word by word
npm run translate -- -r "Huhloh, werld!" # Ingglish to English
```

## Packages

`ingglish` and `@ingglish/dom` are the two you install. The rest are the parts `ingglish` is built from, published separately for anyone who needs only one of them.

| Package                | What it does                                                                 |
| ---------------------- | ---------------------------------------------------------------------------- |
| `ingglish`             | Translation API: English to Ingglish and back                                |
| `@ingglish/dom`        | Translates a web page in place (browser only)                                |
| `@ingglish/normalize`  | Text cleanup, case handling, splitting text into words                       |
| `@ingglish/phonemes`   | The sounds of English and their Ingglish spellings                           |
| `@ingglish/dictionary` | The CMU Pronouncing Dictionary, word lookup and word frequency               |
| `@ingglish/g2p`        | Rules that guess a pronunciation from a spelling                             |
| `@ingglish/fallback`   | What to do with a word the dictionary lacks                                  |
| `@ingglish/ipa`        | Conversion between IPA and ARPAbet, the dictionary's notation for sounds     |
| `@ingglish/shavian`    | The Shavian alphabet as an output format                                     |
| `@ingglish/deseret`    | The Deseret alphabet as an output format                                     |

Three more packages in the repository are applications, not libraries: the website, the Chrome extension and the proxy that fetches pages for the site.

## Read On

- [API Reference](generated/README.md): every function, option and type, generated from the source.
- [Architecture](architecture.md): how the packages fit together and how a word travels through them.
