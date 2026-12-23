# How Ingglish Was Designed

What was Ingglish trying to achieve, what limits did it work within, and what spelling came out? This page answers in that order. Ingglish is a spelling of English in which each sound is always written the same way; [Ingglish in Five Minutes](README.md) shows what it looks like. The pages linked from here make the full argument for each choice.

## The Goals

1. **One sound, one spelling.** Each [phoneme](https://en.wikipedia.org/wiki/Phoneme) (a distinct speech sound) has exactly one spelling, and each spelling stands for one sound. There are a few exceptions, listed [below](#the-result-at-a-glance).
2. **Plain keyboard letters.** No accents and no new symbols. Only 24 of the 26 letters appear: q and x are never used, and c appears only in "ch".
3. **Familiar to English readers.** Where English already has a regular spelling for a sound, Ingglish uses it.
4. **Reversible.** English converts to Ingglish the same way every time, and Ingglish converts back to English.
5. **Fit to replace English spelling.** The long-term goal is for Ingglish to become the way English is spelled, for people who read today and for children who will learn. So it has to work as a complete everyday spelling, not as a pronunciation key printed beside the real one.

These goals conflict. Goal 3 says to reuse English spellings, but most English spellings stand for more than one sound, which breaks goal 1. Goal 5 raises the stakes of both: a replacement has to be learnable by people who already read English, and it has to stay regular for people who never will. Most of the design work went into settling that conflict one sound at a time.

Earlier reforms asked readers to learn a new alphabet ([Shavian](https://en.wikipedia.org/wiki/Shavian_alphabet), [Deseret](https://en.wikipedia.org/wiki/Deseret_alphabet)) or taught children a spelling they later had to unlearn (the [Initial Teaching Alphabet](https://en.wikipedia.org/wiki/Initial_Teaching_Alphabet)); goals 2 to 4 are the answer to those, and [Spelling Reform History](spelling-reform-comparison.md) covers what went wrong and what worked.

## The Constraints

Four limits shaped every choice:

- **One accent has to be chosen.** A spelling based on sound must follow a particular accent. Ingglish follows [General American](https://en.wikipedia.org/wiki/General_American_English) as recorded in the [CMU Pronouncing Dictionary](metrics.md#terms), the free pronunciation dictionary it is built on. [Which Accent](dialect-assumptions.md) explains what this means for speakers of other accents.
- **Words that sound alike must be spelled alike, and other words must not be.** "Write" and "right" sound the same, so both are spelled rait. But a spelling rule must not merge words that sound *different*: "star" and "store" must stay apart. [Homophones & False Friends](false-friends.md) covers both cases.
- **Readers must say it right.** A spelling should be clear on sight. One that looks like English but leads an English reader to the wrong sound fails, even if it matches more English words. A plain rule also beats one with special cases.
- **Word families lose some of their visual link.** English often spells related words alike even when they sound different: "sign" and "signal". Spelling by sound gives that up (sain, signal). [Word Families](morphological-analysis.md) shows where family links survive and where they break.

## How a Candidate Spelling Was Judged

Every candidate spelling for a sound was put through five tests. [How Spellings Were Scored and Tested](metrics.md) defines each measure and gives the full results.

1. **Text kept as it is.** How much everyday text would be spelled exactly as English spells it, counting each word by how often it is used. Gaining "my" counts for far more than gaining a rare surname. See [Text Preserved](metrics.md#text-preserved).
2. **No new collisions.** A collision is two words sharing one spelling. Words that sound the same always will; a candidate that makes words that sound different collide is rejected, however much text it keeps. See [Unambiguous Text](metrics.md#unambiguous-text).
3. **Pronounceability.** A program that sounds out spellings by the rules of English reading guesses how each Ingglish word would be said, and the guess is compared with the real pronunciation. The score is a warning about spellings English readers will get wrong, not a ranking to follow blindly. See [Pronounceability](metrics.md#pronounceability).
4. **The mispronunciation check.** Some failures are clearer by reading than by scoring. "ow" for the vowel of "go" would keep "snow" and "show" unchanged, but an English reader would say "howm" (home) to rhyme with "cow". Other candidates fail because the letter already has a job: "y" for the vowel in "my" is rejected because "y" already spells the first sound of "yes".
5. **Precedent.** Whether other languages already use the spelling for that sound. Each spelling is rated by how many of 37 compared languages use it; see the [commonality ratings](orthography-comparison.md#commonality-ratings-summary).

## What the Search Found

A script then tried every alternative: each of the 39 sounds with each of 70 candidate spellings, and each unstressed (weakly said) vowel with the same 70. Against the spellings below, which keep 7,176 of the dictionary's 126,052 words (5.69%) exactly as English spells them, it found three things. [What the Search Found](metrics.md#what-the-search-found) has every candidate and its numbers.

- **The changes that would keep the most text unchanged nearly all merge words.** Frequencies are per million words of everyday text, written /M. Keeping "th" for the sound in "this" would gain 32.3K /M, but "either" and "ether" would be spelled the same. "o" for the vowel of "go" would gain 20.5K /M and merge "own" with "on". "s" for the "z" sound would gain 19.0K /M and merge "eyes" with "ice". "a" for the weak vowel of "about" would gain 28.0K /M, but "a" is already the vowel of "cat", and readers could not tell which was meant.
- **A few changes gain text while adding few collisions or none, and they fail on reading.** "y" for the vowel in "my" would gain 10.1K /M (my, by, try), but "y" already spells another sound, and "iron" would be spelled like "yearn". "ow" for the vowel in "out" would gain 3.3K /M (now, how) and add no collisions, but it also reads as in "snow". "oy" for the vowel in "boy" would gain 227 /M but adds a collision, and it gains "boy" and "enjoy" but gives up "point", "join" and "oil", too small a difference to justify a change.
- **One kind of change is still open: a separate spelling for some unstressed vowels.** "y" for the last sound of "every" and "party" would gain 2.4K /M and lower the number of collisions. It has not been adopted, because it would give "y" a second sound and add a rule based on stress; see [Unstressed Vowels](metrics.md#unstressed-vowels).

The spellings did not arrive in one step: some were changed and later changed back. [Spelling History](spelling-iteration.md) records every change.

## The Result at a Glance

Each row links to the section that argues for that spelling. The "English" column gives an example word, and the "Ingglish" column shows how Ingglish spells it.

| Sound as in | English | Ingglish | Spelling | Why, in one line |
|-------------|---------|----------|----------|------------------|
| [sit](vowel-spellings.md#kit-sit-i) | sit | sit | i | Same as English and nearly every other language |
| [bed](vowel-spellings.md#dress-bed-e) | bed | bed | e | Same as English and nearly every other language |
| [cat](vowel-spellings.md#trap-cat-a) | cat | kat | a | Same as English and nearly every other language |
| [hot, father](vowel-spellings.md#lot-and-palm-hot-father-o) | hot | hot | o | Keeps hot, got and not unchanged |
| [but, cup](vowel-spellings.md#strut-but-cup-uh) | cup | kuhp | uh | The English interjection "uh"; leaves "u" free for "book" |
| [book, put](vowel-spellings.md#foot-book-put-u) | put | put | u | What most languages use "u" for |
| [see](vowel-spellings.md#fleece-see-ee) | see | see | ee | English see, bee, tree |
| [too, food](vowel-spellings.md#goose-too-food-oo) | food | food | oo | English too, food, moon |
| [say](vowel-spellings.md#face-say-ay) | say | say | ay | English say, day, play |
| [go, show](vowel-spellings.md#goat-go-show-oh) | go | goh | oh | "o" already spells "hot"; "ow" would read as in "cow" |
| [law](vowel-spellings.md#thought-law-taught-aw) | law | law | aw | English law, saw; plain "o" would merge "taught" and "tot" |
| [my, time](vowel-spellings.md#price-my-time-ai) | time | taim | ai | Used in Pinyin, Italian and Vietnamese; "y" already spells the first sound of "yes" |
| [cow, out](vowel-spellings.md#mouth-cow-out-ou) | out | out | ou | Keeps out, loud and sound unchanged |
| [boy, coin](vowel-spellings.md#choice-boy-coin-oi) | coin | koin | oi | English coin, oil; "oy" would gain "boy" but lose "point" |
| [about (schwa, the weak unstressed vowel)](vowel-spellings.md#schwa-and-strut) | about | uhbout | uh | Spelled like "cup" everywhere, so "a" always means the vowel of "cat" |
| [vowel + R: star, store, air, beer](vowel-spellings.md#r-colored-vowels) | star store | star stor | ar, or, air, eer, er, ur, uhr | Each vowel said together with R gets its own spelling, so "star" and "store" stay apart |
| [think](consonant-spellings.md#th-and-dh) | think | thingk | th | The English spelling, used only for the "th" of "think" |
| [this](consonant-spellings.md#th-and-dh) | this | dhis | dh | The second "th" sound needs its own spelling; Albanian uses "dh" |
| [measure](consonant-spellings.md#sh-and-zh) | measure | mezher | zh | sh said with the voice on, just as z is s with the voice on |
| [cat, kit](consonant-spellings.md#letters-kept-as-they-are) | cat | kat | k | "c" reads as "s" before e and i (city) |
| [box, quick](consonant-spellings.md#letters-ingglish-never-uses) | box quick | boks kwik | ks, kw | No x or q |
| [sing](consonant-spellings.md#ng) | sing | sing | ng | Same as English |
| [yes](consonant-spellings.md#y-and-w) | yes | yes | y | "y" is always a consonant |

The other consonants (b, ch, d, f, g, h, j, l, m, n, p, r, s, t, v, w, z) keep their usual English sound.

In a few places a spelling can be read two ways: "air" and "eer" each cover two sounds, and a pair such as "sh" can turn up by accident where two word parts meet (mishap). The vowel-plus-R spellings are the other exception: each spells a vowel and an R said together as one sound. For example, star, store, air, arrow, beer, bird, tour and curry become star, stor, air, airoh, beer, berd, tur and kuhree. [R-Colored Vowels](vowel-spellings.md#r-colored-vowels) covers all seven, and the [Reading Ambiguities](orthographic-transparency.md#reading-ambiguities) section of How Transparent Is It? lists every spelling that can be read two ways.
