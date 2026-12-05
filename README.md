# Ingglish

[![CI](https://github.com/ptarjan/ingglish/actions/workflows/ci.yml/badge.svg)](https://github.com/ptarjan/ingglish/actions/workflows/ci.yml)

Ingglish is a phonemic spelling of English: each spelling always stands for the same sound, so you can read any word aloud from how it is written. The long-term goal is for it to replace today's English spelling. This repo holds the translator and the site at **[ingglish.com](https://ingglish.com/)**, which converts text and web pages between English and Ingglish.

**[Try it live →](https://ingglish.com/)** · **[Ingglish in five minutes](https://ingglish.com/docs/)** · **[Spelling Guide](https://ingglish.com/guide/)** · **[Common questions](https://ingglish.com/docs/faq/)**

## Why?

My 5-year-old is learning to read, and I keep saying "sorry, that letter is silent" and "no, those letters make a different sound in this word." English spelling is inconsistent: "ough" alone has at least six pronunciations (though, through, rough, cough, thought, bough). In Ingglish, each spelling makes only one sound.

## Examples

| English | Ingglish | IPA |
|---------|---------|-----|
| hello | haloh | /həˈloʊ/ |
| world | werld | /wɝld/ |
| beautiful | byootafal | /ˈbjutəfəl/ |
| through | throo | /θɹu/ |
| though | dhoh | /ðoʊ/ |
| thought | thawt | /θɔt/ |
| the | dha | /ðə/ |
| English | Ingglish | /ˈɪŋɡlɪʃ/ |

> **About the name:** "Ingglish" is how you spell "English" in Ingglish. To tell them apart out loud, stress the first syllable and pause briefly between the two g's: **ING·glish** vs. English.

## Installation

```bash
npm install ingglish        # text translation
npm install @ingglish/dom   # translate a web page in place (browser)
```

## Usage

```typescript
import { translate, reverseTranslate } from 'ingglish';

// English → Ingglish (loads the dictionary on first use)
const ingglish = await translate('Hello, world!');
console.log(ingglish); // "Haloh, werld!"

// Ingglish → English
const english = await reverseTranslate('haloh, werld!');
console.log(english); // "hello, world!"
```

`@ingglish/dom` translates a web page in place. The [docs for developers](docs/README.md#for-developers) cover the API, the packages in this repo and how the translator is built.

## Contributing

The [Contributing Guide](docs/contributing.md) covers development setup, testing and CLI scripts.

## License

MIT
