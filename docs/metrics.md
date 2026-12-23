# How Spellings Were Scored and Tested

How do you tell a good spelling of a sound from a bad one, and what happens when every alternative is tried? This page defines the measures used to compare spellings, shows where each one misleads, and reports what a search over every sound and every candidate spelling found. The [experiment page](https://ingglish.com/experiment) lets you change any spelling and scores the result with the same measures.

For the goals the measures serve, see [How It Was Designed](design-decisions.md). For the argument behind each sound's final spelling, see [Vowels, Sound by Sound](vowel-spellings.md) and [Consonants, Sound by Sound](consonant-spellings.md).

## Terms

- **Mapping:** the set of rules that says how each sound is spelled.
- **Grapheme:** the letters that spell one sound. "sh" is the grapheme for the first sound in "ship".
- **CMU dictionary:** the [CMU Pronouncing Dictionary](https://en.wikipedia.org/wiki/CMU_Pronouncing_Dictionary) from Carnegie Mellon University, a free list of American English pronunciations. Ingglish is built on it, and every count on this page is over its 126,052 entries.
- **SUBTLEX:** the [SUBTLEX-US corpus](https://doi.org/10.3758/BRM.41.4.977), a count of the words in 49.7 million words of American film and TV subtitles. It says how often each word is met in everyday English.
- **/M (per million):** how often a word occurs per million words of SUBTLEX. "My" occurs about 6,900 times per million, written 6.9K /M.
- **Identical word:** a word Ingglish spells exactly as English does, like "bit". "Boat" is spelled boht, so it is not identical.
- **Net /M:** what a change of spelling is worth. It is the frequency of the words the change makes identical minus the frequency of the identical words it breaks.
- **Collision:** two English words that end up with the same Ingglish spelling. Some are unavoidable: "right" and "write" sound the same, so a spelling built from sound must merge them. The ones to avoid are between words that sound different. Three words sharing one spelling count as two collisions. The current spellings have 19,481; [Homophones & False Friends](false-friends.md) goes through them.
- **Sound notation:** sounds are written in IPA between slashes with an example word: /aɪ/ is the vowel in "my". Tables add the dictionary's own code for the sound, in a plain-letter alphabet called ARPAbet (AY for /aɪ/). A 0 after a vowel code means the vowel is unstressed, so IY0 is the weak "ee" at the end of "happy". The [Phoneme Chart](phoneme-mapping.md) lists every code.

Every measure counts each word by its frequency. Most dictionary entries are rare: surnames, place names, borrowed words. A raw count treats "einstein" the same as "my", so a change that gained 200 surnames and lost "say", "day" and "way" would look like a win. Weighting by frequency measures what a reader actually sees.

## Primary Metrics

These three appear as the large numbers at the top of the experiment page's results.

### Text Preserved

**What it measures:** the share of everyday text that translation leaves unchanged, weighted by word frequency. A word is preserved if its Ingglish spelling matches its English spelling exactly, ignoring case.

**Why it matters:** the more text is preserved, the more Ingglish looks like the English a reader already knows.

**Range:** 0–100%. Higher is better.

### Unambiguous Text

**What it measures:** the share of everyday text, weighted by frequency, whose spelling belongs to only one word. A word fails if any other word gets the same Ingglish spelling.

**Why it matters:** when two words share a spelling, only context tells the reader which one is meant. Homophones cannot be helped, but a mapping that merges words that *sound different* is simply worse. This is the check behind the search's rule that a new spelling must not add collisions.

**Range:** 0–100%. Higher is better.

### Pronounceability

**What it measures:** whether an English reader would say the spelling correctly. Each Ingglish spelling goes through a [G2P (grapheme-to-phoneme) model](https://github.com/ptarjan/ingglish/tree/main/packages/g2p), a program that guesses a pronunciation from a spelling the way an English reader would. It uses about 970 letter-to-sound rules that look at the surrounding letters, based on rules published by the US Naval Research Laboratory (Elovitz et al., 1976, NRL Report 7948). The guess is compared with the word's real pronunciation in the CMU dictionary. The score is the frequency-weighted share of sounds the model gets right.

**Formula:** Levenshtein distance counts how many sounds must be added, removed or swapped to turn one sequence into the other. Per word, the score is `1 - levenshtein(predicted_phonemes, original_phonemes) / max(len(predicted), len(original))`. Stress (which syllable is emphasized) is ignored, because guessing stress is a separate problem. The total is the frequency-weighted average over all dictionary words.

**Why it helps:** it checks which letters a reader will match to which sounds, called **grapheme-phoneme alignment**. So it tests whether a spelling will be *read correctly*, not just whether it looks like English. For example:

| Mapping | Ingglish | G2P predicts | Original | Score |
|---------|----------|-------------|----------|-------|
| /s/→"s" | "sit" | /sɪt/ | /sɪt/ | 1.0 (perfect) |
| /j/→"c" | "coo" (for "you") | /ku/ | /ju/ | low (bad) |
| /z/→"ck" | "ick" (for "is") | /ɪk/ | /ɪz/ | low (bad) |

**Limitation:** the model knows only the habits of English spelling, so it marks down any spelling English does not already read that way, including ones Ingglish chose on purpose. The current spellings score 83.13%. The words "oh" and "eye" (spelled oh and ai) score 0%. A search that maximized this score put "uy", "ei" and "ie" ahead of "ai" for the vowel of "my" (88.1% to 89.0% overall), and it also ranked "ck" for the first sound of "the" as an improvement over "dh". The score measures how a reader who knows only English will fare on first sight. It says nothing about how quickly a new spelling is learned.

**Range:** 0–100%. Higher is better.

## Additional Metrics

These three were tried during development and appear under "More metrics" on the experiment page. Each captures something real, but a search that tries to maximize any of them ends up with unreadable spellings. [Why surface-level metrics can't optimize mappings](#why-surface-level-metrics-cant-optimize-mappings) explains the shared flaw.

### Edit Similarity

**What it measures:** how much the spelling changes. It is the Levenshtein similarity between the English word and its Ingglish spelling: one minus the number of single-letter edits needed, divided by the longer word's length.

**Formula:** per word, `1 - charEditDistance(english, ingglish) / max(len(english), len(ingglish))`, where `charEditDistance` is the Levenshtein distance counted in letters. The total is the frequency-weighted average.

**Limitation:** it rewards shared letters, not readability. A hill-climbing search repeatedly tries small changes and keeps whichever scores better. When edit similarity drove one, its top suggestion was /ʌ/→"uo", giving "buot" for "but" and "uop" for "up". Those share many letters with English and are unreadable. It also suggested /k/→"ck", giving "ckat" for "cat".

**Range:** 0–100%. Higher means spellings are closer to English.

### Spelling Familiarity

**What it measures:** whether a sound's Ingglish grapheme already appears in the English spellings of words with that sound. For each sound in a word, it checks whether the grapheme appears anywhere in the English spelling.

**Formula:** per word, `(number of graphemes found in english word) / (total graphemes)`. The total is the frequency-weighted average. The current spellings score 61.11%.

**Limitation:** finding the letters somewhere in the word says nothing about *why* they are there. A search that maximized familiarity made /ʌ/→"wh" its top suggestion. "Wh" appears in words with that vowel, such as "what", but there it spells /w/, not /ʌ/. Its next suggestion was /aɪ/→"gh", because of the "igh" in "right" and "high". That spelling would give "mgh" for "my".

**Range:** 0–100%. Higher means the graphemes appear more often in English words with those sounds.

### Naturalness

**What it measures:** how English-looking the respelled words are, known as orthotactic probability. It is judged by how often each pair of adjacent letters (a bigram) occurs in English.

**Formula:** per word, the average log bigram probability, with markers for the start and end of the word (^word$), so the model also learns which letters tend to begin and end words. The bigram model is trained on all CMU dictionary words, each weighted by `log(frequency + 1)`. A small count (k=0.01) is added to every letter pair so that pairs never seen in English score low rather than impossible (add-k smoothing). The total is the frequency-weighted average across all words.

**Limitation:** it rewards common letter sequences whether or not they spell the right sounds. Its top suggestions include /j/→"c", giving "coo" for "you", which scores well because "co" and "oo" are common bigrams. Others are /z/→"ck" and /ð/→"ph", giving "pha" for "the". These really are common English sequences. The model just can't tell which *sound* they should stand for. Reading research does find that orthotactic probability predicts how hard an unfamiliar word is to read, but only for words spelled the usual English way.

**Range:** negative numbers (log probabilities). Closer to zero is more English-looking.

## Why Surface-Level Metrics Can't Optimize Mappings

All three additional metrics fail for the same reason. They measure the surface of the text: shared letters, letters found somewhere in a word, pairs of letters. None of them models grapheme-phoneme alignment, which letters in a word spell which sounds, so each is fooled by letters that merely turn up near a sound.

Pronounceability models alignment directly. It asks, "If an English reader sees this spelling, what will they say?" That makes it the best of the four at catching a spelling that looks right and reads wrong. It is still not a target to maximize, for the reason given under [its limitation](#pronounceability): pushed to the top, it also trades Ingglish's new spellings for English-looking ones that stand for the wrong sound.

### Summary table

| Metric | What it measures | What goes wrong when it is maximized |
|--------|-----------------|------------------------------|
| Edit similarity | Letters shared with the English word | "buot" for "but" scores well |
| Spelling familiarity | Grapheme found anywhere in the word | "wh" for /ʌ/ because of "what" |
| Naturalness | English-looking letter pairs | "coo" for "you" scores well |
| Pronounceability | Sounds the G2P model recovers | Models alignment, but "ck" for the first sound of "the" beats "dh" |

## How the Metrics Were Used

No single number chose the spellings. Each measure did a different job:

- **Text preserved** ranks the candidates. The search below scores every alternative spelling by its net /M.
- **Unambiguous text** is a filter, not a score. A candidate that makes different-sounding words share a spelling is rejected, however much text it preserves.
- **Pronounceability** is a warning, read alongside a plain reading of the words. /k/ → "c" keeps more text and adds one collision, but it would make "kid" read as "sid". /aʊ/ → "ow" keeps more text (+3.3K /M) and adds no collisions, but "ow" also reads as in "snow". Where the score and the chosen spelling disagree, as with "ai" and "oh", the sound's own section argues the choice: [PRICE](vowel-spellings.md#price-my-time-ai), [GOAT](vowel-spellings.md#goat-go-show-oh).
- **Edit similarity, spelling familiarity and naturalness** were each tried as search targets and dropped. Familiarity is still useful as a description: the [table below](#per-sound-familiarity) shows which Ingglish spellings will look new to an English reader.

Spellings that can be read two ways, such as the "air" of "chair" (chair) and of "skyrocket" (skairokit), are measured on a different scale: see [How Transparent Is It?](orthographic-transparency.md)

## What the Search Found

The current spellings leave **7,175 words identical** to English, 5.69% of the dictionary. Two scripts asked whether a different spelling for any one sound would do better. In short: the changes that would keep the most text identical nearly all merge words that sound different; five changes pass the search's filters, and none of them gains text; and the one direction still open is a separate spelling for some unstressed vowels.

### Changes That Win Only by Colliding

Several changes would keep many more common words identical. Every one gives the same spelling to some pair of words that Ingglish keeps apart. Each row is the change measured on its own, with the most frequent pair it would merge:

| Change | Net /M | Words that would share a spelling |
|--------|--------|-----------------------------------|
| /ð/: dh → th | +32.3K | "thy" and "thigh" would both become "thai" |
| /iː/: ee → e | +28.3K | "here" and "her" would both become "her" |
| /ʌ, ə/: uh → a | +26.2K | "us" and "ass" would both become "as" |
| /ʌ, ə/: uh → u | +20.9K | "luck" and "look" would both become "luk" |
| /oʊ/: oh → o | +20.5K | "own" and "on" would both become "on" |
| /z/: z → s | +19.0K | "as" and "ass" would both become "as" |
| /aɪ/: ai → y | +10.1K | "ironing" and "yearning" would both become "yerning" |
| /ʊ/: u → oo | +5.3K | "full" and "fool" would both become "fool" |
| /ʌ, ə/: uh → o | +4.9K | "done" and "don" would both become "don" |
| /ɔ/: aw → o | +651 | "law" would become "lo", which is already Ingglish for "la" |

The table spells the stressed vowel of "cup" (/ʌ/) and the weak one of "sofa" (/ə/) together, as Ingglish does. Spelling only the weak one "a" would gain more, +28.2K /M; [Schwa and STRUT](vowel-spellings.md#schwa-and-strut) says why it was rejected.

Three more changes add almost no collisions but fail on reading. English "c" reads as /s/ before e, i and y, so /k/ → "c" (+5.4K /M) would turn "kid" and "keep" into "cid" and "ceep". /aʊ/ → "ow" (+3.3K /M) would keep "now" and "how", but "ow" also spells the vowel of "snow" ([MOUTH](vowel-spellings.md#mouth-cow-out-ou)). /k/ → "ck" (+1.1K /M) would put "ck" at the start of words, where English never uses it.

Five changes applied at once (/oʊ/ → o, /ʌ, ə/ → a, /z/ → s and /ɔ/ → o from the table, plus /ɑ/ → a, which loses text on its own at −23.8K /M) would raise identical words to 12,201 (9.68%). The price is merging many pairs of common words, so all five were rejected.

### The Five Survivors

The search tries every sound with every spelling in a fixed list of 70 options: 26 single letters and 44 two-letter combinations. That makes 39 × 70 = 2,730 pairs. Skipping each sound's current spelling leaves 2,693 to test. (Two current spellings, "uh" and "oh", are not in the list of 70, so there is nothing to skip for them.) A candidate survives only if:

1. it makes more dictionary words identical than it breaks (a raw count), and
2. it does not raise the total number of collisions.

2,667 candidates failed the first test, 21 failed the second, and five passed both. Here they are, ranked by net /M, with frequencies in parentheses:

| Sound | Current | Candidate | Words gained | Words lost | Net /M | Top gains | Top losses | Verdict |
|-------|---------|-----------|--------------|------------|--------|-----------|------------|---------|
| /aɪ/ (AY) | ai | ei | 371 | 52 | **−2** | einstein (5), heist (3), heil (3) | shanghai (5), saigon (4), ai (4) | Rejected: surnames only |
| /ɔ/ (AO) | aw | au | 189 | 147 | **−585** | fault (107), paul (97), launch (20) | saw (413), law (119), lawyer (82) | Rejected: net loss ([THOUGHT](vowel-spellings.md#thought-law-taught-aw)) |
| /oʊ/ (OW) | oh | ow | 214 | 81 | **−1.4K** | show (501), own (471), throw (132) | oh (3.4K) | Rejected: net loss, and "know" would be spelled "now" ([GOAT](vowel-spellings.md#goat-go-show-oh)) |
| /oʊ/ (OW) | oh | oa | 137 | 81 | **−2.8K** | road (115), boat (98), throat (37) | oh (3.4K) | Rejected: net loss |
| /oʊ/ (OW) | oh | oe | 132 | 81 | **−3.2K** | (rare words) | oh (3.4K) | Rejected: net loss |

All five gain words by raw count and still lose in everyday text. "ei" gains the most words of all, 319 net, nearly all of them German surnames like Einstein and Stein.

### The Search's Two Blind Spots

- **The first test counts dictionary words, not text.** A change that helps everyday text but breaks more (mostly rare) dictionary words than it fixes is dropped before frequency is considered, as /aʊ/ → "ow" (+3.3K /M) and /aɪ/ → "ie" (+892 /M) are. The table of colliding changes above comes from two other scripts, which measure a change whether or not it passes the filters.
- **The second test compares totals.** A change passes if it removes at least as many collisions as it adds. Spelling only the unstressed "ee" of "happy" as "y" removes 199 and adds 25, so it passes, yet the name "Gillian" and "jillion" would both become "jilyuhn".

Neither test says anything about reading. A change can keep words identical and add no collisions and still lead readers to the wrong sound, which is why /aʊ/ → "ow", /oʊ/ → "ow" and /k/ → "c" fail.

### Unstressed Vowels

The dictionary uses one code, AH, for two sounds: the unstressed schwa at the end of "sofa" and the stressed vowel in "cup". Ingglish spells both "uh" (see [Schwa and STRUT](vowel-spellings.md#schwa-and-strut)), and no Ingglish spelling depends on stress. But several vowels weaken when unstressed: the "ee" at the end of "happy" is shorter and lighter than the "ee" in "bee". So the search's second phase tries a new spelling for the unstressed form of each vowel alone, leaving the stressed form as it is.

It tested the 15 unstressed vowels against the same 70 options: 1,037 combinations after skipping each vowel's current spelling. 996 failed the first test, 14 failed the second, and 27 passed both. These are the top five:

| Unstressed sound | Current | Candidate | Net /M | Top gains | Top losses |
|------------------|---------|-----------|--------|-----------|------------|
| IY0 (the "ee" in "happy") | ee | y | **+2.4K** | every (563), party (239), story (226), body (201) | godspeed (1), chimpanzee (1) |
| IY0 | ee | e | **+1.0K** | maybe (950), pretend (41), pretending (16) | godspeed (1), chimpanzee (1) |
| AH0 (the "a" in "sofa") | uh | u | **+259** | awful (65), upon (64), status (15), helpful (12) | debruhl (<1) |
| OW0 (the "o" in "hotel") | oh | o | **+228** | hotel (106), noel (19), motel (19), november (9) | none |
| IY0 | ee | ie | **+199** | charlie (114), sweetie (55) | godspeed (1), chimpanzee (1) |

The other 22 are worth +131 /M or less each. AH0 as "a" is not among them: it gains the most text of all (+28.2K /M) but fails the second test, with 163 more collisions.

"u" for schwa fails because "u" is the vowel of "book". Two candidates stand out, and both match how English already spells the sound. English writes the unstressed "ee" as "y" in "every", "party" and "body", and the unstressed /oʊ/ as "o" in "hotel". Many phoneticians treat the "happy" vowel as a sound of its own ([happy tensing](https://en.wikipedia.org/wiki/Happy-tensing)).

Neither has been adopted. A split by stress is a rule a reader cannot see on the page, and Ingglish has none. The difference in sound is slight, and "y" for the unstressed "ee" would give "y" a second sound beside the consonant in "yes". [Still open: unstressed vowels](vowel-spellings.md#still-open-unstressed-vowels) weighs these.

### The Combined Upper Bound

When the search applies every survivor from both phases that doesn't clash with one already applied, identical words rise from 7,175 (5.69%) to 9,018 (7.15%), and collisions fall from 19,481 to 19,153. That set includes the rejected /aɪ/ → "ei", /ɔ/ → "au" and /oʊ/ → "ow", which lose everyday text, so it is an upper bound on what the search could offer, not a proposal.

## Reading It Cold

The measures above compare spellings with English. This test asks a different question: does someone who has never seen a word in Ingglish say it correctly on sight?

Four readers, each a language model that was not shown the English, read 2,800 common words. They guessed 82 wrong, many of them homophones no spelling could separate, and either hesitated over or missed 898 in all. Language models are a stand-in for people, so the results show where to look, not how often a person would stumble.

| What slowed readers | Example | Why |
|---|---|---|
| ai for the vowel of "my" | taim (time) | English "rain". It slowed readers on 247 of the 249 words that have it |
| One consonant after a short vowel | diner (dinner) | English doubles the consonant, and "diner" is another word |
| u for the vowel of "book" | buk (book) | English "buck" |
| dh | dhis (this) | Not an English spelling |
| air | dhair (there) | It slowed readers on 60 of 90 words |
| Vowel letters side by side | dooing (doing) | Hard to see where one sound ends |

Because ai slowed readers most, it was tested against the three nearest alternatives on 117 words, each reader seeing only one spelling. Readers guessed real words, then sounded out made-up ones, where there is no familiar word to guess from.

| Spelling | Real words right | Right and sure | Made-up words said with the vowel of "my" |
|---|---|---|---|
| **ai** | 100% | 98% | 0% |
| **y** | 99% | 96% | 85% |
| **ii** | 99% | 90% | 0% |
| **ie** | 99% | 82% | 4% |

An untaught reader recognizes real words spelled with ai but does not sound the letters out: the spelling has to be learned. ii and ie have the same weakness and do no better on real words. y is the only one readers sound out, but in a list that also had words like "you" and "music", where y is a consonant, they got 10 of 30 right. Its other costs are under [PRICE](vowel-spellings.md#price-my-time-ai).

## Per-Sound Familiarity

This table scores each current spelling on [Spelling Familiarity](#spelling-familiarity) alone: the share of words containing the sound, weighted by frequency, whose English spelling contains the Ingglish grapheme. It shows the lowest and highest scores, with a few in between:

| Sound | Ingglish | Familiarity | Notes |
|-------|----------|-------------|-------|
| /ð/ (the, this) | dh | 0.0% | "dh" never appears in English words |
| /ʒ/ (measure) | zh | 0.0% | Nor does "zh" |
| /aɪ/ (my, time) | ai | 0.1% | English spells it "i", "y", "igh"; "ai" almost never |
| /ʌ/, /ə/ (cup, sofa) | uh | 0.6% | English writes "uh" only in "uh", "huh" and the like |
| /ɔ/ (law, thought) | aw | 2.5% | Most words use "o", "au" or "ough" |
| /z/ (zoo, is) | z | 3.0% | Most /z/ words use "s": is, was, his |
| /uː/ (too, food) | oo | 5.3% | "u", "o", "ew" and "ue" are more common |
| /oʊ/ (go, show) | oh | 6.4% | English uses "o", "ow" and "oa" |
| /iː/ (see) | ee | 9.7% | Most /iː/ words use "e", "ea" or "y" |
| /k/ (cat, back) | k | 47.1% | Many /k/ words use "c": cat, come |
| /ʃ/ (she) | sh | 63.3% | Others use "ti" or "ci": nation, special |
| /ɪ/ (bit) | i | 87.4% | Most /ɪ/ words have "i" |
| /s/ (sit) | s | 91.2% | Most /s/ words have "s" |
| /t/ (top) | t | 98.1% | Nearly every /t/ word has "t" |
| /æ/ (cat) | a | 100.0% | Every /æ/ word has "a" |
| /θ/ (think) | th | 100.0% | Every /θ/ word has "th" |

The low scores are the price of one sound, one spelling. English spreads most vowel sounds over several spellings, so whichever single spelling Ingglish picks, most words with that sound were spelled some other way.

## Rerunning the Figures

Every figure on this page except those in [Reading It Cold](#reading-it-cold), a one-time test, is printed by a script in `packages/core/scripts/analysis/`. Each one rebuilds every spelling from the dictionary with the translator's own rules. Run them from `packages/core`:

```bash
npx vite-node --script scripts/analysis/exhaustive-search.ts        # counts, the five survivors, unstressed vowels, upper bound
npx vite-node --script scripts/analysis/analyze-identical-words.ts  # net /M of named alternatives, the five-change total
npx vite-node --script scripts/analysis/collision-deltas.ts         # collisions each change adds and removes; dh → th
npx vite-node --script scripts/analysis/familiarity-search.ts       # familiarity scores, and the search that maximizes them
npx vite-node --script scripts/analysis/g2p-roundtrip-search.ts     # pronounceability, and the search that maximizes it
npx vite-node --script scripts/analysis/orthotactic-search.ts       # the search that maximizes naturalness
```

The experiment page computes its own scores in [`packages/website/src/lib/mapping-metrics.ts`](https://github.com/ptarjan/ingglish/blob/main/packages/website/src/lib/mapping-metrics.ts): `computeWeightedMetrics` (text preserved, spelling familiarity), `g2pRoundtripScore`, `editSimilarity` and `scoreWordOrthotactic`. Unambiguous text is counted in [`MappingStats.tsx`](https://github.com/ptarjan/ingglish/blob/main/packages/website/src/components/MappingStats.tsx).
