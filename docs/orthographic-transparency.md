# How Transparent Is Ingglish?

A spelling system is transparent when you can tell how a word sounds from how it is written, and how it is written from how it sounds. Linguists call this orthographic transparency: a transparent system is *shallow*, an unpredictable one is *deep*. Finnish and Italian are shallow. English is the deepest spelling system in Europe.

This page explains how transparency is measured, where languages fall, and where Ingglish sits: exact in one direction, and 97% consistent in the other.

## Two Directions

Transparency is measured separately for reading and for spelling, following [Ziegler, Stone & Jacobs (1997)](https://doi.org/10.3758/BF03214423) and [Siegelman & Kearns (2019)](https://doi.org/10.3758/s13428-019-01317-y). Two terms are needed: a *grapheme* is a letter or letter group that spells one sound (like "sh"), and a *phoneme* is one distinct speech sound.

- **Reading (feedforward consistency):** how many ways can a grapheme be pronounced? The measure is how often the grapheme has its most common pronunciation, divided by how often it appears at all. A ratio of 1 means it always makes the same sound.
- **Spelling (feedback consistency):** how many ways can a phoneme be spelled? It is the same ratio turned around: how often the phoneme gets its most common spelling, divided by how often it occurs.

The two need not match. French is fairly predictable to read but hard to spell, because one sound often has several spellings: /o/ can be o, au or eau. (Symbols between slashes are IPA, the International Phonetic Alphabet.)

## Where Languages Fall

In the ranking used by [Seymour, Aro & Erskine (2003)](https://doi.org/10.1348/000712603321661859), Finnish is the shallowest European spelling system, Italian is close behind, German sits in the middle, French is deeper, and English is the deepest of all. The same study found that English-speaking children take far longer to learn to read than children learning shallow spellings.

| System | Reading (feedforward) | Spelling (feedback) |
|--------|----------------------|---------------------|
| Finnish | Almost fully consistent | Almost fully consistent |
| Italian | Very consistent | Consistent, with some sounds spelled more than one way |
| German | Mostly consistent | Less consistent |
| French | Fairly consistent (rule-governed) | Inconsistent |
| **Ingglish** | **Almost fully consistent** (0.97; see [Reading Ambiguities](#reading-ambiguities)) | **Fully consistent**, by design |
| English | Inconsistent ("ough" has six pronunciations) | Very inconsistent (/iː/ can be ee, ea, e, ie, ei, ey, ...) |

The entries for the natural languages are a ranking, not measurements. The Ingglish entries are measured below.

## Four Spelling Systems That Work

Regular spelling is not a thought experiment. These four languages are written almost exactly as they are spoken, and millions of people read them every day.

**Finnish** is the usual example of a transparent spelling system.

- Each sound has close to one spelling, and each spelling one sound (Seymour, Aro & Erskine 2003).
- A doubled letter means a long sound (aa, ee, uu). Ingglish's ee and oo use the same idea.
- Finnish-speaking children learn to read fluently much sooner than English-speaking children (Seymour et al. 2003; [Ziegler et al. 2010](https://doi.org/10.1037/a0019978)).
- Dyslexia is less common in languages with transparent spelling ([Paulesu et al. 2001](https://doi.org/10.1126/science.1057179), "Dyslexia: Cultural Diversity and Biological Unity," *Science*).

**Swahili** is written in Latin letters with nearly one letter per sound and one sound per letter. It uses letter pairs much as Ingglish does: sh for /ʃ/, ng' for /ŋ/, and dh for a dental sound in borrowed words.

**Polish** looks forbidding and is very regular.

- Its letter pairs are consistent: sz is /ʂ/, cz is /tʂ/, rz is /ʐ/, dż is /dʐ/.
- Once you know the pairs and the accented letters (ą, ę, ć, ś, ź, ń, ł, ó, ż), you can say almost any word from its spelling.
- The irregularities run the other way: ó and u both spell /u/, and rz and ż both spell /ʐ/. So Polish is easier to read than to spell.

**Hungarian** gives every letter and letter pair a single sound.

- Accent marks always show vowel length: a/á, e/é, i/í, o/ó, u/ú, ö/ő, ü/ű.
- Its conventions are its own: plain s is /ʃ/ and sz is /s/, the reverse of Polish, and likewise cs is /tʃ/, zs is /ʒ/ and dzs is /dʒ/.
- The one irregularity is ly, a historical spelling said /j/, exactly like the letter j.

None of them is perfect, and none needs to be. [How Other Languages Spell It](orthography-comparison.md) compares these and 33 more languages with Ingglish one sound at a time.

## How English Compares

English spells its sounds in hundreds of ways. Four sounds are enough to show the problem. In the table, "e_e" means an e, one consonant, then a silent e, as in "these".

| Sound | English spellings | Count |
|-------|-------------------|-------|
| /iː/ (see) | ee, ea, e, ie, ei, ey, e_e, i, eo, ae, oe | 11 |
| /ʃ/ (she) | sh, ti, ci, si, ssi, ch, s, ce, sci | 9 |
| /k/ (kit) | c, k, ck, ch, cc, que, qu, kh, cq | 9 |
| /uː/ (too) | oo, u, ue, ew, ou, o, ui, u_e, ough, wo | 10 |

(Examples, in order: see, sea, me, field, receive, key, these, machine, people, Caesar, phoenix; she, nation, special, tension, mission, chef, sure, ocean, conscience; cat, kit, back, school, occur, unique, bouquet, khaki, acquire; too, flu, blue, new, soup, do, fruit, rule, through, two.)

Ingglish spells each of these sounds one way: ee, sh, k and oo.

## Ingglish: From Sound to Spelling

In the spelling direction Ingglish is exact. It spells the 39 sounds of the CMU Pronouncing Dictionary (15 vowels and 24 consonants; see the [Phoneme Chart](phoneme-mapping.md)) with 24 of the 26 letters and no accent marks, and the translator turns each sequence of sounds into exactly one spelling.

A few sounds do have two spellings, but a fixed rule always picks one:

- The vowel of "but" is spelled uh when stressed and a when unstressed (schwa, the weak vowel that begins "about").
- Some vowels get a different spelling before R: the vowel of "hot" is o, but before R it is ar, as in "star".

So knowing how a word sounds, including its stress, always gives one Ingglish spelling. The feedback consistency is 1, and the uncertainty, in the bits of [Shannon entropy](https://en.wikipedia.org/wiki/Entropy_(information_theory)), is 0.

## Reading Ambiguities

In the reading direction Ingglish is close to exact, not exact. Four kinds of spelling can stand for more than one sequence of sounds. The translator's reverse direction, from Ingglish back to English, keeps a list of them and tries both readings.

### 1. "a": the vowel in "cat" or schwa

The letter a stands for both the vowel in "cat" (/æ/) and schwa (/ə/). This is the only ambiguity that comes up often: in running text, a is schwa about 65% of the time and the "cat" vowel about 35%.

Which one is meant is largely predictable: in an unstressed syllable it is schwa, in a stressed syllable the "cat" vowel. [Schwa and STRUT](vowel-spellings.md#schwa-and-strut) explains why schwa is spelled a.

### 2. Letter + "h" across a word part

The pairs sh, th, dh, zh and oh each spell one sound. The same two letters also turn up where one part of a word ends in s, t, d, z or the vowel of "hot" and the next part begins with h. Then they are two separate sounds:

| English | Ingglish | Letters | Not |
|---------|----------|---------|-----|
| mishap | mishap | s + h | the sh of "she" |
| household | houshohld | s + h | the sh of "she" |
| courthouse | korthous | t + h | the th of "think" |
| sweetheart | sweethart | t + h | the th of "think" |
| adhere | uhdheer | d + h | the dh of "this" |
| childhood | chaildhud | d + h | the dh of "this" |
| clotheshorse | klohzhors | z + h | the zh of "measure" |
| aha | oho | o + h | the oh of "go" |

These are rare, and mostly in compounds and names. English has the same problem (compare "hothouse" with "nothing"), and a reader who knows the word parts sees the break.

### 3. "air", "eer" and "ar" before R

Three of the vowel-plus-R spellings cover two sounds each:

- air is the vowel of "chair", and also of "admire" → **admair**.
- eer covers the vowels of both "beer" and "here". The CMU dictionary gives some words of this kind one vowel and some the other, though most American speakers say them the same.
- ar is the vowel of "star", and also schwa before R, as in "around" → **around**. In running text it is the "star" vowel 93% of the time.

### 4. "aw" before a vowel

The pair aw is the vowel in "law", but the same letters appear where schwa meets a W sound: "usual" → **yoozhawal**, "actual" → **akchawal**.

### How Much It Adds Up To

Measured over every dictionary word, Ingglish's reading consistency is **0.973** (0.972 when each word is weighted by how often it is used). Almost all of the missing 3% is the letter a. The uncertainty left about a sound once you see its grapheme is 0.088 bits (0.076 weighted), against 0 in the spelling direction. The ratio counts a, air, eer and ar; the split pairs of kinds 2 and 4 are counted in the next figure.

A second measure reads every word by rule, with no dictionary. Counting either sound of a as right, the rules give the word's own sounds for 98.7% of dictionary words and 99.2% of running text. What is left is kinds 2, 3 and 4.

These figures come from `npx vite-node --script scripts/analysis/round-trip-rate.ts`, run from `packages/core`. Word frequencies are from SUBTLEX-US (see [How Spellings Were Scored and Tested](metrics.md#terms)).

## Compared with Other Reforms

| System | Reading | Spelling | Script | Notes |
|--------|---------|----------|--------|-------|
| Ingglish | Almost fully consistent | Fully consistent | Latin (24 of 26 letters) | Letter pairs for sounds with no letter of their own |
| Shavian | Fully consistent | Fully consistent | New (48 letters) | Requires learning a new alphabet |
| Deseret | Fully consistent | Fully consistent | New (38 letters) | Requires learning a new alphabet |
| IPA | Fully consistent | Fully consistent | Latin plus new symbols | Not designed for everyday writing |
| SoundSpel | Mostly consistent | Less consistent | Latin | Keeps some alternative spellings |
| Cut Spelling | Somewhat better than English | Somewhat better than English | Latin | Drops silent and doubled letters but keeps many irregular spellings |
| Traditional English | Inconsistent | Very inconsistent | Latin | The baseline |

Only the new alphabets and IPA are fully consistent in both directions. Ingglish's few reading ambiguities are the price of spelling every English sound with ordinary keyboard letters. [Spelling Reform History](spelling-reform-comparison.md) covers these reforms in more detail.

Next in the design story: [Spelling History](spelling-iteration.md), every change and why.
