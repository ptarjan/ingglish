# Architecture Overview

How the Ingglish code is organized: the packages, how they depend on each other, and how a word travels through them. To call the translator from your own code, see [Using the Library](using-the-library.md); to change it, see [Working on Ingglish](contributing.md).

Two terms come up throughout. Pronunciations come from the CMU Pronouncing Dictionary (Carnegie Mellon University's pronunciation list), which writes sounds in **ARPAbet**, a plain-ASCII phoneme notation. **G2P** (grapheme-to-phoneme) means guessing a word's pronunciation from its spelling.

## Packages

Everything lives in one repository, under `packages/`. Ten packages are libraries published to npm; three are applications.

```
packages/
├── normalize/      # Text cleanup, case handling, splitting text into words
├── phonemes/       # The sounds, their Ingglish spellings, the registry of output formats
├── dictionary/     # CMU dictionary, lookup in both directions, word frequency
├── g2p/            # Rules that guess a pronunciation from a spelling
├── ipa/            # IPA ↔ ARPAbet, dictionaries for other languages
├── shavian/        # Shavian alphabet as an output format
├── deseret/        # Deseret alphabet as an output format
├── fallback/       # What to do with a word the dictionary lacks
├── core/           # The `ingglish` package: translate and reverseTranslate
├── dom/            # Translates a web page in place
├── website/        # React site (ingglish.com)
├── extension/      # Chrome extension
└── cors-proxy/     # Cloudflare Worker that fetches pages for the site
```

## Package Dependencies

An arrow points from a package to the packages it imports.

```
@ingglish/normalize   (none)
@ingglish/phonemes    (none)
@ingglish/dictionary ──► phonemes
@ingglish/g2p        ──► phonemes
@ingglish/ipa        ──► normalize, phonemes
@ingglish/fallback   ──► phonemes, ipa, dictionary, g2p
@ingglish/shavian    ──► normalize, phonemes, dictionary
@ingglish/deseret    ──► normalize, phonemes, dictionary

ingglish             ──► normalize, phonemes, ipa, dictionary, fallback, g2p

@ingglish/dom        ──► normalize, phonemes, ipa   (peer: ingglish)

@ingglish/website    ──► ingglish, dom, and the libraries above
@ingglish/extension  ──► ingglish, dom, normalize, phonemes, ipa, shavian, deseret
@ingglish/cors-proxy  (none)
```

`ingglish` is a thin layer: it ties the libraries together and exports the public API. Shavian and Deseret are not among its dependencies. Each registers itself as an output format when imported, so only the applications that offer those alphabets pay for them.

## Translation Flow

English to Ingglish, or to any other output format:

```
English text
     │
     ▼
┌──────────────────┐
│  translateSync   │  set URLs and email addresses aside, split into words and gaps
└────────┬─────────┘
         │ each word
         ▼
┌──────────────────┐
│ dictionary lookup│  custom pronunciations first, then the CMU dictionary
└────────┬─────────┘
         │
    ┌────┴─────┐
  found     not found
    │          │
    │          ▼
    │   ┌──────────────────┐
    │   │ translateUnknown │  initialism, British spelling, compound,
    │   │ (fallback)       │  word ending, then G2P rules
    │   └──────┬───────────┘
    │          │
    └────┬─────┘
         ▼
   ARPAbet phonemes          e.g. HH AH0 L OW1
         │
         ▼
┌──────────────────┐
│ arpabetToFormat  │  the output format's converter, from the registry
└────────┬─────────┘
         │
    ┌────┴─────────┬───────────────┐
    ▼              ▼               ▼
 Ingglish         IPA        Shavian, Deseret
 "huhloh"      "həˈloʊ"
         │
         ▼
  restore the word's capitals, rejoin words and gaps
```

Every path ends in an array of ARPAbet phonemes before anything is spelled. That is what lets one translator serve several output formats, and other languages too: a language is a dictionary from its words to these phonemes.

Contractions ("don't", "I'm") and camelCase words are split and handled inside the same pipeline; there is no separate module for them. A word with an apostrophe ending the dictionary doesn't list ("Frodo's", "cat'll") is translated without the ending, and the ending's sound is added after it: "Frohdohz", not the letter name "es".

### Words the Dictionary Lacks

A word that is in neither the custom pronunciations nor the CMU dictionary goes to `translateUnknown` in `@ingglish/fallback`. It tries these in order, and the first that produces an answer wins:

1. Initialisms: `URL` is spelled out letter by letter.
2. British spellings: `colour` is looked up as `color`.
3. Compound words: `github` is split into `git` and `hub`.
4. Word endings: a known word plus a prefix or suffix.
5. G2P rules, which guess the pronunciation from the letters. This step always answers.

The custom pronunciations are a hand-kept list of Ingglish's own choices, such as which reading of "tears" to use, and of words the CMU dictionary lacks, such as technical terms. Mistakes in the CMU dictionary are corrected when the dictionary files are built, from the list in `packages/dictionary/scripts/corrections.tsv`. [cmudict-corrected](https://github.com/ptarjan/cmudict-corrected) publishes the corrected dictionary and explains each correction.

### Words With Two Pronunciations

Sixty-three English words, such as "read" and "close", have two pronunciations. For these the dictionary lookup also looks at the neighbouring words. Each neighbour adds or subtracts a small weight, learned ahead of time from labelled sentences, and the sign of the total picks the reading. The words are listed in `packages/dictionary/src/heteronyms.ts` and the weights in `heteronym-cues.ts` beside it; `packages/core/scripts/heteronyms/train.ts` produces the weights. [Common Questions](faq.md) gives the accuracy.

## Reverse Translation Flow

Ingglish, or text in another format, back to English:

```
Ingglish text                    IPA text
     │                               │
     ▼                               ▼
┌───────────────────┐       ┌───────────────────┐
│ ingglishToArpabet │       │   ipaToArpabet    │
└─────────┬─────────┘       └─────────┬─────────┘
          │                           │
          ▼                           │
┌──────────────────────────┐          │
│ expandArpabetAlternatives│          │
└─────────┬────────────────┘          │
          └─────────────┬─────────────┘
                        ▼
              ┌──────────────────┐
              │ lookupPhonemeKey │  reverse dictionary: phonemes → words
              └────────┬─────────┘
                       ▼
              ┌──────────────────┐
              │ sortByFrequency  │  rank the words that sound the same
              └────────┬─────────┘
                       ▼
        English text (the best match for each word)
```

An Ingglish spelling can sometimes be read as more than one sequence of sounds (`sh` is one sound in "ship" and two where "exhumed" becomes `ekshyoomd`), so the reverse translator looks up each reading. Among the words found, it prefers one that the forward translator spells exactly as the input, then the most common.

## Key Data Structures

**Forward dictionary**, generated when the dictionary package is built:

```typescript
// Word → phonemes, already split into an array
{
  "hello": ["HH", "AH0", "L", "OW1"],
  "world": ["W", "ER1", "L", "D"],
  ...
}
```

The digit on a vowel is its stress: 1 for the main stress, 0 for none.

**Reverse dictionary**, generated at the same time:

```typescript
// Phonemes, without stress → English words, most common first
{
  "T UW": ["to", "too", "two"],
  "DH EH R": ["there", "their", "they're"],
  ...
}
```

**Phoneme map**, in `@ingglish/phonemes`:

```typescript
// ARPAbet → Ingglish spelling
{
  "HH": "h",
  "AH": "uh",   // at any stress
  "L": "l",
  "OW": "oh",
  ...
}
```

The [Phoneme Chart](phoneme-mapping.md) lists the whole map.

## DOM Library (`@ingglish/dom`)

Browser-only tools for translating the text of a live web page (its DOM).

Public API: `translateDOM`, `restoreDOM` and `applyTranslationsMap`, plus the helpers `collectTextNodes`, `extractWordsFromNodes`, `injectTooltipStyles` and `injectTooltipBehavior`.

- **Chunked translation**: spreads the work across frames with `requestAnimationFrame`, so large pages stay smooth
- **Tooltips**: wraps each translated word in a span that shows the original text on hover
- **Attribute translation**: also translates `title`, `alt`, `placeholder` and `aria-label`
- **Skip rules**: leaves `<code>`, `<pre>`, form fields, `.no-translate` and `contenteditable` content untouched
- **Translations from elsewhere**: `applyTranslationsMap` applies a word-to-translation map produced somewhere else, such as the extension's background worker

Translating content that appears after the page loads (with a `MutationObserver`) happens in the Chrome extension's content script, not in this package.

## Website (`@ingglish/website`)

A React single-page application. Each page is its own route; the route table is `src/routes-config.tsx`, and every page except the home page is loaded on demand. The build also renders every route to static HTML, so each page can be read and indexed without JavaScript.

### URL Translation

```
┌─────────────┐     ┌─────────────┐     ┌──────────────┐
│   Browser   │────>│ CORS Proxy  │────>│ Target Site  │
│   (iframe)  │     │  (Worker)   │     │              │
└─────────────┘     └─────────────┘     └──────────────┘
       │
       ▼
┌─────────────┐
│ translateDOM│  changes the page in place
└─────────────┘
```

1. The user enters a URL
2. The website fetches the page through the CORS proxy
3. The HTML is written into a sandboxed iframe
4. `translateDOM` from `@ingglish/dom` walks the page's text and translates it
5. Clicked links are intercepted so navigation stays inside the iframe

## Chrome Extension (`@ingglish/extension`)

The extension keeps the script injected into each page small by passing messages to a background worker that does the heavy lifting.

```
┌──────────────┐     ┌──────────────┐
│   Popup UI   │────>│   Message    │
│  (popup.ts)  │     │   Passing    │
└──────────────┘     └──────┬───────┘
                            │
                            ▼
┌──────────────────────────────────────────────────┐
│         Content script (content-script.ts)       │
│  • Walks the page, collects text nodes           │
│  • Sends batches of words to the background      │
│  • Applies translations in chunks, per frame     │
│  • Watches for new content (MutationObserver)    │
│  • Updates spans in place when the format changes│
└──────────────────────┬───────────────────────────┘
                       │ chrome.runtime.sendMessage
                       ▼
┌──────────────────────────────────────────────────┐
│           Background (background.ts)             │
│  • Loads the dictionary once                     │
│  • Caches up to 50,000 translations              │
│  • Returns translated words                      │
│  • Remembers which tabs are translated           │
└──────────────────────────────────────────────────┘
```

The content script sends the background single words, without their sentences, so in the extension a word with two pronunciations always gets its usual reading.

Four choices keep it responsive:

1. **Debounced observer**: waits until page changes have been quiet for 100ms before translating them, so sites that update constantly (infinite scroll) don't freeze
2. **In-place format switching**: switching between Ingglish and IPA updates the existing spans instead of restoring and re-translating the page
3. **Chunked updates**: applies translations a batch at a time with `requestAnimationFrame`
4. **One walk**: passes the text nodes it already collected to `applyTranslationsMap`, so the page is not walked twice

## CORS Proxy (`@ingglish/cors-proxy`)

A Cloudflare Worker that fetches pages on the website's behalf. Browsers block a site from reading most other sites' pages directly (CORS restrictions); the proxy adds the headers that allow it.

- Accepts requests only from allowlisted origins
- Refuses private and reserved IP addresses (127.\*, 10.\*, 172.16-31.\*, 192.168.\*, ::1 and others), on every redirect hop, so it can't be used to reach internal servers (server-side request forgery, SSRF)
- Fetches only HTTP and HTTPS URLs
- Returns only HTML (checks Content-Type)
- Sets a cache lifetime of at least 5 minutes

## Build Time and Run Time

```
┌──────────────────────────────────────────────────────────────────┐
│                           Build time                             │
├──────────────────────────────────────────────────────────────────┤
│  CMU dictionary ──► corrected, phonemes split ──► forward dict   │
│                 └─► grouped by pronunciation  ──► reverse dict   │
│  SUBTLEX word frequencies ──► sorts each reverse entry           │
└──────────────────────────────────────────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────────┐
│                            Run time                              │
├──────────────────────────────────────────────────────────────────┤
│  first translate()        ──► loads the forward dictionary       │
│  first reverseTranslate() ──► loads reverse dict and frequencies │
│  every call after         ──► hash lookups, no parsing           │
└──────────────────────────────────────────────────────────────────┘
```

The dictionary data is generated when the dictionary package is built and is not committed to the repository. [Bundle Splitting](contributing.md#bundle-splitting) gives the size of each part and how a bundler keeps it out of the first download, and [Profiling](contributing.md#profiling) has the scripts that measure the run-time costs.
