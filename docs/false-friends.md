# Homophones, Collisions and False Friends

If words are spelled by how they sound, won't different words start to look the same? Some do, and this page counts them. The answer has three parts, because three different things get called "words that look the same".

## Three Different Things

- **Homophones** are words that already sound the same in English, such as "there" and "their". Ingglish spells them the same (dhair), because it spells sounds. No system that spells by sound can avoid this.
- **Collisions** are any two words that share a spelling. Homophones collide by definition. The collisions that matter are between words that sound *different*, and a candidate spelling that adds those is rejected, however many words it would leave looking as they do in English.
- **False friends** are Ingglish spellings that happen to be a *different* English word: "white" is spelled wait. Inside Ingglish nothing is ambiguous, because wait is always read as the sound of "white". The risk is only that a reader used to English sees the English word "wait".

## Homophones: The Cost of Spelling by Sound

Of the 117,493 dictionary words checked (every entry made only of letters, with no apostrophes, digits or other symbols), 25,359 share their spelling with at least one other word. They fall into 10,318 groups. Many of these words are rare: names, letters of the alphabet and abbreviations ("c", "sea" and "see" are all see). The groups that matter in everyday text look like this:

| English | Ingglish |
|---------|----------|
| there, their | dhair |
| to, too, two | too |
| no, know | noh |
| right, write | rait |
| one, won | wuhn |
| here, hear | heer |
| new, knew | noo |
| for, four | for |
| by, buy, bye | bai |
| our, hour | ouer |
| whole, hole | hohl |
| would, wood | wud |
| night, knight | nait |
| which, witch | wich |
| piece, peace | pees |
| whether, weather | wedher |

Readers already handle these words in speech, where they sound identical and context tells them apart. Converting Ingglish back to English is the one place the merge costs something: each spelling gives back one word, the most common one, so dhair comes back as "there" even where the original said "their". The one exception is red, which comes back as "read" where the sentence calls for a verb, as in "Ai hav red it".

## Collisions the Design Refused

Every candidate spelling was tested against the whole dictionary before it was adopted; [How Spellings Were Scored and Tested](metrics.md) describes the test. It counts the entries that reuse a spelling another entry already has. Homophones share spellings on purpose, so the count is never zero: it is 18,965 of the dictionary's 126,052 entries. A candidate can only raise it by merging words that sound different, and any candidate that raised it was rejected: 15 of the 2,693 spelling changes tested, and 2 of the 1,036 that apply only to unstressed vowels. This is why the vowel of "go" is oh and not o, though o would leave 21.0K more words in every million spelled as in English ([GOAT](vowel-spellings.md#goat-go-show-oh)): note and not would share a spelling. It is why the sound of "zip" is z and not s, at a cost of 19.2K per million ([Letters Kept As They Are](consonant-spellings.md#letters-kept-as-they-are)): zip and sip would. And it is why vowels before R have their own spellings ([R-Colored Vowels](vowel-spellings.md#r-colored-vowels)): hair and her would.

## False Friends

| Metric | Count |
|--------|-------|
| Words checked | 117,493 |
| Ingglish spellings that are also a different English word | 1,360 |
| ...where at least one of the words is common (20 or more per million words of text) | 176 |
| ...where both words are common | 17 |

Most false friends turn a common word into a rare one. "want" becomes wont (an old word for a habit), and "fine" becomes fain (archaic for "gladly"). Rare words like these seldom appear in text a reader would confuse them with.

### When Both Words Are Common

Frequencies are per million words of text, first for the English word and then for the English word its Ingglish spelling matches. They come from the SUBTLEX-US corpus ([Brysbaert & New 2009](https://doi.org/10.3758/BRM.41.4.977), "Moving beyond Kučera and Francis," *Behavior Research Methods*).

| English | Ingglish | Freq /M |
|---------|----------|---------|
| white | wait | 176 → 852 |
| side | said | 206 → 1.1K |
| mine | main | 257 → 44 |
| place | plays | 618 → 31 |
| ass | as | 232 → 2.3K |
| yeah | ya | 3.1K → 154 |
| file | fail | 45 → 25 |
| mile | mail | 22 → 38 |
| lied | laid | 45 → 31 |
| luke | look | 62 → 2.0K |

The other seven pairs involve interjections and letters: "nah" is spelled no, "ha" is ho, "ah" is o, "da" is do, "eh" is e, "mm" is m, and "yah" is yo.

### When the Look-Alike Is Rare

| English | Ingglish | What the look-alike means | Freq /M |
|---------|----------|--------------------------------|---------|
| want | wont | a habit | 2.8K → 2 |
| else | els | elevated railways | 461 → <1 |
| matter | mater | mother (old slang) | 380 → 2 |
| while | wail | a cry | 358 → 0.9 |
| wife | waif | a neglected child | 358 → 0.3 |
| since | sins | wrongdoings | 323 → 9 |
| turn | tern | a seabird | 314 → <1 |
| fine | fain | gladly (archaic) | 613 → 0.3 |

### Notable False Friends

Grammar settles most of these, because the two words are usually different parts of speech.

**white → wait**: an adjective against a verb. "A wait hors" (a white horse) cannot be read as the verb. And "wait" itself is spelled wayt, so the two never meet inside Ingglish.

**ass → as**: a noun against a preposition. "as" never stands where a noun would.

**place → plays**: both can be nouns, but the noun "plays" means works of theater, so "In dha ferst plays" (in the first place) reads wrongly as English.

**side → said**: a noun against a verb in the past tense. "said" itself is spelled sed.

**mine → main**: the hardest case. The pronoun is easy. "main" almost never stands alone after a verb, so "Dhat wuhn iz main" can only mean "that one is mine". The noun is harder. In Ingglish, "Dha main rohd" can only be "the mine road". But a reader who takes main as the English word also gets a correct phrase, "the main road", so nothing warns them. Only the context does. "main" itself is spelled mayn.

## Running the Analysis

The homophone and false-friend counts come from `npm run analyze-collisions -w ingglish`, which translates every dictionary word and groups the words by their Ingglish spelling. The collision counts come from `scripts/analysis/exhaustive-search.ts` and the per-million figures from `scripts/analysis/collision-deltas.ts`, both in `packages/core`.
