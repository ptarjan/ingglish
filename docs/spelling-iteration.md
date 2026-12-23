# Spelling History: Every Change and Why

When did each Ingglish spelling change, and what was wrong with the one before it? This page lists every change to how Ingglish spells a sound, in the order it happened, with the date and the commit. Each entry gives the reason in a line or two. The full case for each spelling is on [Vowels, Sound by Sound](vowel-spellings.md).

Every change so far has been to a vowel. The consonant spellings are the ones the first version had; [Consonants, Sound by Sound](consonant-spellings.md) explains each.

Sounds are named two ways below. Capitalized names such as PRICE and GOAT are the names linguists give English vowels, each after a word that contains the vowel. IPA symbols between slashes give the same sounds: /aɪ/ is the vowel of "my".

## Summary of Changes

| Sound | IPA | Spelling | History |
|-------|-----|----------|---------|
| my, time (PRICE) | /aɪ/ | **ai** | ai → ii → ie → ai |
| cow, out (MOUTH) | /aʊ/ | **ou** | ow → ou |
| go, show (GOAT) | /oʊ/ | **oh** | oh → o → oh |
| father, hot (LOT) | /ɑ/ | **o** | ah → o |
| thought, law (THOUGHT) | /ɔ/ | **aw** | aw → o → aw |
| book, put (FOOT) | /ʊ/ | **u** | uu → oo → u |
| too, blue (GOOSE) | /uː/ | **oo** | oo → uu → oo |
| but, cup (STRUT) | /ʌ/ | **uh** | u → uh |
| about, sofa (schwa) | /ə/ | **uh** | u → a → uh |
| vowel + R | | **ar, or, air, eer, ur, uhr** | added one at a time; the vowel of "arrow" went aar → arr → air |

The other vowels (sit, bed, cat, see, say, boy, and the er of "her") have kept their first spelling.

## The Log

### 5 January 2026: the first spellings

Commit ea62835b. The first version spelled the vowels ah (father), a (cat), u (but and about), aw (law), ow (cow), ai (my), e (bed), er (her), ay (say), i (sit), ee (see), oh (go), oi (boy), uu (book) and oo (too), with no special spellings before R.

### /oʊ/ (go): oh → o

5 January 2026, commit 57efb393. Shortened so that "go" stayed "go". Reversed five days later; see below.

### /aɪ/ (my): ai → ii

10 January 2026, commit 32482523. A doubled letter for a long sound. Replaced the next day:

**Problem:** "fiit" (fight) looked like "feet".

### /ɔ/ (law): aw → o, and /oʊ/ (go): o → oh

10 January 2026, commit 0f883440. Many Americans say "caught" and "cot" alike (the cot–caught merger), so this change tried spelling them alike too: the THOUGHT vowel took o, and GOAT moved back to oh to make room.

**Problem:** "dawn" and "don", "taught" and "tot" merged, losing a distinction many speakers make. See [THOUGHT](vowel-spellings.md#thought-law-taught-aw).

### /ɑ/ (hot): ah → o, and /ɔ/ (law): o → aw

11 January 2026, commit a16f7a4c, less than a day after the change above. "Haht" (hot) and "rahk" (rock) looked foreign, so LOT took o and THOUGHT went back to aw. GOAT stayed oh, since o was taken again. See [LOT and PALM](vowel-spellings.md#lot-and-palm-hot-father-o).

**Examples:**
- hot → hot
- rock → rok
- law → law
- thought → thawt

### Vowel + R: ar, or, air and aar added

11 January 2026, commits 976c7824, 72ba3227 and da12c032. Without them, "star" was spelled like "store", "air" like "her", and "barrow" like "borrow". Each vowel before R got its own spelling. See [R-Colored Vowels](vowel-spellings.md#r-colored-vowels).

**Examples:**
- star → star
- store → stor
- air → air
- care → kair

### /aɪ/ (my): ii → ie

11 January 2026, commit ddae380f. ie matches English "tie", "pie" and "die", and fixed the "fiit" problem.

### /ʊ/ (book) and /uː/ (too): uu/oo swapped to oo/uu

11 January 2026, commit b7804b92. FOOT took oo so that book, good and look matched English, and GOOSE took uu, a longer spelling for the longer sound, as Finnish writes it. Replaced six weeks later by the chain shift.

### /æ/ + R (arrow): aar → arr

11 January 2026, commit 0cd69063. "Aaroh" (arrow) looked strange. English already doubles the consonant after a short vowel (carrot, barrel).

Replaced by air in December 2026; see the last entry in this log.

### /aɪ/ (my): ie → ai

11 January 2026, commit 72cea61c. ai shows the glide from a to i, matches the IPA symbol /aɪ/, and is how Pinyin, Italian and Vietnamese spell the sound. English ai spells the vowel of "rain", but Ingglish spells that vowel ay, so ai was free. See [PRICE](vowel-spellings.md#price-my-time-ai).

**Examples:**
- my → mai
- time → taim
- night → nait

### /aʊ/ (cow, out): ow → ou

12 January 2026, commit c08cb52e. ou keeps out, loud, sound and found spelled as in English, and Dutch uses it too. The trade-off: "cow" becomes "kou". See [MOUTH](vowel-spellings.md#mouth-cow-out-ou).

**Examples:**
- out → out
- loud → loud
- cow → kou

### /ɪ/ + R (beer): eer added

9 February 2026, commit 6d27d497.

**Before:** "beard" was spelled "bird", and "beer" was "bir".

**After:**
- beard → beerd
- beer → beer
- fear → feer

### /ə/ (about, sofa): u → a

16 February 2026, commit eac63596. Ingglish's pronunciations come from the CMU Pronouncing Dictionary, which writes the weak vowel of "about" (schwa) and the stressed vowel of "but" with one symbol, AH, followed by a digit for stress: AH0 is unstressed, AH1 and AH2 are stressed. Ingglish split them: unstressed AH0 became a, and stressed AH stayed u. The words it made the same as in English (a, and, about) are far more common than the ones that stopped matching (until, upset), and no other change in this log gained as much: it was worth 41.8K words in every million words of text ("/M" below). The same commit spelled AH before R as ur. Reversed ten months later; see the first entry for 22 December 2026.

**Before:** "the" was "dhu", "about" was "ubout", and "nation" was "nayshun". The change made them "dha", "about" and "nayshan".

### /ʌ/, /ʊ/, /uː/: the chain shift, u/oo/uu → uh/u/oo

20 February 2026, commit 7602382b. STRUT (but) took uh, the English interjection for that sound. That freed u for FOOT (book), the letter most languages use, which freed oo for GOOSE (too), its usual English spelling. uu, which English never uses, was retired. Only spelling schwa uh, in December 2026, cost more: the three old spellings would make 22.5K /M more text match English, because just, but, up, good and look would be unchanged. It was made for readability and precedent. See [the chain shift](vowel-spellings.md#the-three-vowel-chain-shift).

**Examples:**
- but → buht
- book → buk
- too → too
- food → food

### Vowel + R: ur and uhr

21 February 2026, commit 599e20a1. After the chain shift, STRUT + R moved from ur to uhr (curry → kuhree), and the vowel of "tour" and "cure" (FOOT + R) took ur. The y in kyur is the y sound English says in "cure".

**Examples:**
- curry → kuhree
- tour → tur
- cure → kyur

### /ə/ (about, sofa): a → uh

22 December 2026, commit 616d3dcb. The weak vowel took the spelling of the vowel of "but", in every word and at any stress, and before R it became uhr. The trigger was "awhile", then spelled "awail", which reads as the aw of "law" followed by "ail". The fault was general: a was also the vowel of "cat", so any a could be either sound. Two judgments decided it. A spelling that is clear on sight outranks one that matches English, and a plain rule outranks one with special cases. See [Schwa and STRUT](vowel-spellings.md#schwa-and-strut).

The two spellings had been compared before, in September 2026 (commit b0a1a3e6). That comparison measured only matching words and collisions, and a won it.

**Before:** "the" was "dha", "about" was "about", "around" was "around", and "problem" was "problam".

**After:**
- the → dhuh
- about → uhbout
- around → uhround
- awhile → uhwail
- problem → probluhm

**Evidence:**

| Measure | a | uh |
|---------|---|----|
| Running text misread by a reader who gives each spelling its most common sound | 1 word in 12 | 1 word in 4,000 |
| Words with a schwa (leaving out the, a, and) in which a pronunciation model gets every sound right | 44% | 65% |
| Running text spelled exactly as in English | 20.6% | 17.8% |
| Dictionary words spelled exactly as in English | 9,412 | 7,175 |
| Letters per running word (English: 3.70) | 3.90 | 4.03 |
| Collisions | 19,514 | 19,350 |

The first row counts air and eer, which each cover two sounds, as read correctly either way. A reader who can guess which syllables are weak, and knows the commonest short words by sight, would misread far less with a, about 1 word in 60. But Ingglish does not mark stress, so that reader is guessing. The first two rows are a rule and a program, not people: no human reader has tested either spelling.

**What it cost:** 28.2K /M fewer words match English, the largest loss of any change here. Nearly all of it is "a", "about", "around" and "away". "And" would have been lost too, but the same commit stores it with its full vowel, as "an", "at" and "than" already were, so it stays and.

**Rejected:**
- A hyphen where two spellings run together, as in "a-way": a special rule, and a would still have two sounds everywhere else.
- Reading aw before a vowel as a + w, and hyphenating "draw-ing" to stop it: two special rules.
- uh only before w, and a elsewhere: a special rule.
- u for both vowels, with "book" spelled "buuk": as unambiguous as uh and shorter (3.83 letters a word), with 19.8% of text matching English. It was offered as the alternative and not picked. The pronunciation model gets 35% of the schwa words right with it.

### /aɪ/ and /aʊ/ + R, and word families: one pronunciation each

22 December 2026, commits ea18e48e and 4944ee66. No sound changed its spelling here. The CMU dictionary writes some sounds two ways, so words that rhyme or belong together were spelled differently. The dictionary build now settles each on one:

| Problem | Before | After |
|---------|--------|-------|
| "dire" did not match "fire" (faier) | dire → dair | dire → daier |
| "hourly" did not match "hour" (ouer) | hourly → ourlee | hourly → ouerlee |
| "tickets" did not match "ticket" (tikit) | tickets → tikuhts | tickets → tikits |
| "officer" did not match "office" (awfis) | officer → awfuhser | officer → awfiser |
| the n of "rain" became ng before the k of "coat" | raincoat → rayngkoht | raincoat → raynkoht |

It also separated words that sound different: "pirate" and "parrot" had both been pairuht, and "tyre" had been spelled like "tear" (tair).

**Rejected:** haiist for "highest". The ending -est is spelled ist after a consonant (cheapest → cheepist), but a double i is hard to read, so "highest" stays haiuhst.

### /æ/ + R (carry): arr → air

22 December 2026, commit dc363aa5. "Carry" was karree while "marry" was mairee, though General American says them as a rhyme. The CMU dictionary gives one the vowel of "cat" and the other the vowel of "bed". The dictionary build now gives both the vowel of "bed". See [R-Colored Vowels](vowel-spellings.md#r-colored-vowels).

**Examples:**
- carry → kairee
- arrow → airoh
- carrot → kairuht

**Rejected:**
- marree for "marry", to match karree: it reads as "mar-ee".
- dhayr for "there" (dhair): the y feels foreign.
- dher for "there": it does not read as "there". It was the spelling until air was added on 11 January 2026.

With both changes the collision count went from 19,350 to 19,486, because more words that sound alike now share a spelling, such as "parish" and "perish" (pairish) or "carrot" and "carat" (kairuht). Words spelled exactly as in English stayed at 7,178.

## What the History Shows

The principles each spelling is judged by are on [How It Was Designed](design-decisions.md) and [How Spellings Were Scored and Tested](metrics.md). Four things came out of the changes themselves:

1. **Collisions get fixed, even at the cost of simple rules.** Without the R rules, "air" and "her", which sound different, would share a spelling, so each vowel before R got a spelling of its own.
2. **A total can hide a collision.** A candidate spelling passes the collision test if the total count of collisions doesn't rise. Spelling the unstressed vowel at the end of "happy" as y passes, because it removes more collisions than it adds. But it would still spell the name "Gillian" and "jillion" the same (jilyuhn), since y also spells the consonant in the middle of "jillion".
3. **Reverting is fine.** THOUGHT went aw → o → aw, and GOAT oh → o → oh. The goal is the best final system, not loyalty to earlier decisions.
4. **A score sees only what it counts.** Spelling schwa a was the biggest single gain in words that match English, and it added few collisions. Neither measure showed that readers could no longer tell which sound an a stood for. Counting misreadings did, and the split was undone. Whether any other vowel should have its own unstressed spelling is [still open](vowel-spellings.md#still-open-unstressed-vowels).

## Changes Not Made

Each of these was measured or argued and rejected. The linked section gives the reasoning.

- a, e or u for /ə/ (about), and hyphens or special rules to rescue a: [Schwa and STRUT](vowel-spellings.md#schwa-and-strut)
- arr for both "carry" and "marry", and ayr or er for the vowel of "there": see the last entry in the log above
- ow for /aʊ/ (cow): [MOUTH](vowel-spellings.md#mouth-cow-out-ou)
- y or ei for /aɪ/ (my): [PRICE](vowel-spellings.md#price-my-time-ai)
- oy for /ɔɪ/ (boy): [CHOICE](vowel-spellings.md#choice-boy-coin-oi)
- o or ow for /oʊ/ (go): [GOAT](vowel-spellings.md#goat-go-show-oh)
- au for /ɔ/ (law): [THOUGHT](vowel-spellings.md#thought-law-taught-aw)
- au for /aʊ/ (cow): [MOUTH](vowel-spellings.md#mouth-cow-out-ou)
- eu for /uː/ (too): [GOOSE](vowel-spellings.md#goose-too-food-oo)
- e for /iː/ (see): [FLEECE](vowel-spellings.md#fleece-see-ee)
- Dropping the vowel + R spellings: [R-Colored Vowels](vowel-spellings.md#r-colored-vowels)
- Vowel letters with their European values (a as in "father" and i as in "machine", the values they have in Spanish and in the IPA): more consistent with other languages, but Ingglish is written for English readers
- Separate spellings for more unstressed vowels, which is still open: [Still Open: Unstressed Vowels](vowel-spellings.md#still-open-unstressed-vowels)
- s for the sound of "zip", and c for the sound of "cat": [Letters Kept As They Are](consonant-spellings.md#letters-kept-as-they-are)

## Version History

The spelling of each sound lives in `packages/phonemes/src/ingglish-maps.ts`. Before 16 February 2026 it lived in `packages/core/src/`. To see every change:

```bash
git log --oneline --all --grep="spelling\|phoneme\|vowel\|diphthong"
```
