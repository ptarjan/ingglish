# Working on Ingglish

How to build, test, profile and ship a change to the translator, the website, the Chrome extension or the proxy. To use the translator in your own code, see [Using the Library](using-the-library.md); for how the packages fit together, see [Architecture](architecture.md).

## Setup

```bash
git clone https://github.com/ptarjan/ingglish.git
cd ingglish
npm install
npx turbo build:fast
npx turbo test
```

CI runs Node.js 24. The pronunciation dictionary is not in the repository: the first build or test run downloads the CMU Pronouncing Dictionary and generates the files the translator reads.

## Commands

```bash
npm run dev -w @ingglish/website   # the site at localhost:3000
npx turbo test                     # every package's tests
npx vitest run packages/core       # one package's tests
npx turbo lint                     # lint every package, types included
npx turbo lint -- --fix            # fix what can be fixed
npx turbo build:fast               # build everything
```

The pre-commit hook lints only the files you staged, so it cannot see a type error your change causes in another package. Run `npx turbo lint` before pushing anything that changes what a package exports.

Browser tests run against the built site, so build it first:

```bash
cd packages/website
npx vite build
npx playwright test
```

After changing `packages/dictionary/scripts/build-dictionary.ts`, regenerate the dictionary files, which are otherwise reused once they exist:

```bash
cd packages/dictionary
node scripts/ensure-dictionaries.cjs --force
```

## Tests

- Write the failing test first where you can.
- Packages hold 100% line coverage; a package's test run fails when it drops.
- Test through the public API (`translateSync`, `reverseTranslateSync`), not internal functions.
- Use an `it.each` table for cases that share an assertion.
- Load the dictionary once per file, not once per test.

The example spellings in these docs' tables and lists are checked against the translator by `packages/core/src/docs-examples.test.ts`, and every link between docs by `packages/website/src/components/Docs.test.ts`. When a spelling changes, the first test lists the examples to update.

## Command-Line Tools

Run these in `packages/core`:

```bash
npm run translate -- "white wait hello"     # each word, its Ingglish, and the word it comes back as
npm run translate -- -r "haloh werld"       # Ingglish to English
npm run translate -- -l fr "bonjour monde"  # another language; no arguments lists the codes
npm run debug:roundtrip -- "exhumed"        # every step of one word's round trip
```

`translate` prints one line per word, translated on its own, and then the whole text. Only the last line shows the reading that the neighbouring words choose for a word such as "read" or "close".

## Commits and Pull Requests

Write the commit subject as one plain sentence saying what changed, such as "Download the CMU dictionary with fetch, not curl". Put the reason in the body when the subject cannot carry it.

To propose a change, open a pull request against `main` with tests for what you changed. CI runs on every pull request and every push to `main`: unit tests with coverage, command-line tool tests, lint, type-check, formatting, a dead-code check, a build, and browser tests in Chromium and WebKit.

## Profiling

Measure before optimizing, so the change lands on the real bottleneck. Each script below runs with `npx vite-node --script <path>` from its package directory.

Translator scripts, in `packages/core/scripts/profile/`:

| Script           | What it measures                                                |
| ---------------- | --------------------------------------------------------------- |
| `benchmark.ts`   | The full suite: 1,000 iterations of each operation, with spread |
| `overview.ts`    | A quick profile of translation                                  |
| `translate.ts`   | `translateSync` alone                                           |
| `convert.ts`     | Turning phonemes into spellings                                 |
| `cpu-profile.ts` | Writes a V8 CPU profile to open as a flame graph                |

Web page scripts, in `packages/dom/scripts/`:

| Script                    | What it measures                                 |
| ------------------------- | ------------------------------------------------ |
| `profile-wikipedia.ts`    | A saved Wikipedia article, phase by phase        |
| `profile-real-html.ts`    | Article-style HTML                               |
| `profile-dom.ts`          | Page translation in general                      |
| `profile-process-node.ts` | The cost of handling one text node               |
| `profile-tree-walker.ts`  | Different ways of walking the page               |
| `profile-walker-only.ts`  | The walk alone, with no translation              |
| `profile-tooltips.ts`     | What hover tooltips add                          |

In `profile-wikipedia.ts` the phases overlap: applying the translations walks the page itself, so its time already includes collecting the text nodes. Timings vary from run to run; compare runs on the same machine.

### How the Cost Grows

Every path is linear in the size of its input or better.

| Path                            | Cost                                      |
| ------------------------------- | ----------------------------------------- |
| A word in the dictionary        | One hash lookup, then one pass over its sounds |
| A word not in the dictionary    | One pass over its letters                 |
| An Ingglish word back to English | One pass over its letters, then one hash lookup |
| A whole text                    | The sum of its words                      |
| A web page                      | One walk over its nodes                   |

The work that would be slow at run time is done when the dictionary is built: each pronunciation is already split into sounds, and the words that share a pronunciation are already sorted by how common they are.

A word the dictionary lacks goes down this chain, and the first step that produces an answer wins:

1. Custom pronunciations: a hand-kept list of corrections and of words the dictionary lacks, such as technical terms.
2. Initialisms: `URL` is spelled out letter by letter.
3. British spellings: `colour` is looked up as `color`.
4. Compound words: `github` is split into `git` and `hub`.
5. Word endings: a known word plus a prefix or suffix.
6. Spelling rules that guess the pronunciation from the letters. This step always answers.

### Keeping It Fast

- On a web page, most of the time goes to changing the page, not to translating words. Walk the page once: pass the text nodes you collected to `applyTranslationsMap` so it does not collect them again.
- Change large pages in batches, one per animation frame (`chunked: true` in `translateDOM`), so the page stays responsive.
- Translate each distinct word once. The extension's background worker keeps up to 50,000 translations in memory.

### Bundle Splitting

The data is loaded with dynamic `import()`, so a bundler puts each part in its own chunk, fetched only when first needed:

| Chunk              | Loaded by                     | Size, gzipped |
| ------------------ | ----------------------------- | ------------- |
| Forward dictionary | The first translation         | About 1 MB    |
| Reverse dictionary | The first reverse translation | About 0.85 MB |
| Word frequencies   | The first reverse translation | About 0.4 MB  |

The website also keeps the translator code and the React libraries in chunks of their own (`manualChunks` in `packages/website/vite.config.ts`), so a change to the site does not make returning visitors download them again. CI prints the size of every other chunk in the build job's summary.

## Deploying

### Website

Every push to `main` runs CI, and the site is deployed to GitHub Pages only when every check passes ([ci.yml](https://github.com/ptarjan/ingglish/blob/main/.github/workflows/ci.yml) calls [pages.yml](https://github.com/ptarjan/ingglish/blob/main/.github/workflows/pages.yml)). The deploy job builds the libraries, the extension and the site, checks that no page links to a file the build lacks, and publishes `packages/website/dist`.

To host a copy of your own, set the repository's Pages source to "GitHub Actions" and set two variables for the website build:

| Variable              | Value                                                                              |
| --------------------- | ---------------------------------------------------------------------------------- |
| `BASE_URL`            | The path the site is served under: `/`, or `/<repo-name>/` on a project page       |
| `VITE_CORS_PROXY_URL` | Your proxy, ending in `?url=`. When unset, the site uses the public allorigins.win |

### Chrome Extension

```bash
npm run build -w @ingglish/extension
```

The build goes to `packages/extension/dist`. To try it, open `chrome://extensions`, turn on "Developer mode", click "Load unpacked" and choose that folder. The deploy job also zips the extension and serves it from the site as `ingglish-extension.zip`.

To publish to the Chrome Web Store:

1. Build, then zip the contents of `dist`: `cd packages/extension/dist && zip -r ../ingglish-extension.zip .`
2. Open the [Chrome Developer Dashboard](https://chrome.google.com/webstore/devconsole). A new developer account pays a one-time $5 fee.
3. Upload the zip.
4. Fill in the listing: a description, screenshots at 1280x800 or 640x400, and the 128x128 icon.
5. Submit for review.

### CORS Proxy

The site's URL translator fetches other sites' pages through a Cloudflare Worker in `packages/cors-proxy`, because browsers will not let one site read another's pages directly. A push to `main` that changes that folder deploys it ([deploy-cors-proxy.yml](https://github.com/ptarjan/ingglish/blob/main/.github/workflows/deploy-cors-proxy.yml)), using the repository secret `CLOUDFLARE_API_TOKEN`.

To deploy one of your own:

1. Log in to Cloudflare: `npx wrangler login`, run in `packages/cors-proxy`.
2. Set `ALLOWED_ORIGINS` in [wrangler.toml](https://github.com/ptarjan/ingglish/blob/main/packages/cors-proxy/wrangler.toml) to the sites allowed to use it.
3. Deploy: `npm run deploy`.
4. Build the website with `VITE_CORS_PROXY_URL` set to the worker's address followed by `/?url=`.

Any proxy that takes the page address in a `?url=` parameter will do.

### npm Packages

Publishing a GitHub release runs [publish.yml](https://github.com/ptarjan/ingglish/blob/main/.github/workflows/publish.yml), which tests, builds and publishes the library packages to npm.

## Common Problems

### A Word Does Not Survive the Round Trip

A word goes from English to Ingglish and comes back as a different word. In `packages/core`, run:

```bash
npm run debug:roundtrip -- "exhumed"
```

It prints the dictionary's pronunciation, the Ingglish spelling, the sounds that spelling is read back as, and the English words found for them, and it marks each sound that differs. There are three usual causes.

**The spelling can be read two ways.** A pair of letters that spells one sound can also arise where two sounds meet:

| Letters | One sound         | Two sounds                           |
| ------- | ----------------- | ------------------------------------ |
| `sh`    | as in `ship`      | s then h, in `exhumed` (`ekshyoomd`) |
| `dh`    | as in `the`       | d then h, in `adhere` (`adheer`)     |

The second reading is listed in `ARPABET_ALTERNATIVES` in `packages/phonemes/src/from-ingglish.ts`; a pair of letters that is missing there needs an entry. [Reading ambiguities](orthographic-transparency.md#reading-ambiguities) covers how often this happens.

**The word is not in the dictionary.** The tool says so in its first step. The spelling then comes from the chain under [How the Cost Grows](#how-the-cost-grows), and nothing guarantees a way back.

**Another word sounds the same.** The reverse translator returns the most common word for a pronunciation, so the rarer of two homophones never comes back. That is how it is meant to work; [Homophones & False Friends](false-friends.md) explains why.

After a fix, add a test through the public API so the word stays fixed:

```typescript
// packages/core/src/translate/reverse.test.ts
it('round-trips "exhumed"', () => {
  expect(reverseTranslateSync(translateSync('exhumed'))).toBe('exhumed');
});
```

### Type Errors in Another Package

You changed what one package exports, and a package that uses it no longer compiles. The pre-commit hook did not catch it because it lints only staged files. Run `npx turbo lint`, which checks types across every package.

### The Dictionary Does Not Load

The site stays on "Loading dictionary..." or shows a blank page.

- In the browser's Network tab, look for failed requests for `cmudict-*.js` and `word-frequencies-*.js`.
- If the site is served under a path, check that `BASE_URL` matched it when the site was built.
- If the files are served from another domain, check its CORS headers.

In Node.js, a missing dictionary means the generated files are absent: run `npx turbo build:fast`, which creates them.

### The Extension Does Nothing on a Page

Chrome does not let extensions run on the Chrome Web Store or on its own settings pages, and a site with a strict Content Security Policy can block the extension's script. On any other page, open `chrome://extensions`, find Ingglish, and click "service worker" under "Inspect views" to see the background worker's errors.
