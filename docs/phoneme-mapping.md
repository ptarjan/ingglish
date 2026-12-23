# English Phoneme Chart

What are the sounds of English, and how is each one written in ARPAbet, in IPA and in Ingglish?

American English has 39 phonemes, 15 vowels and 24 consonants, in the count used by the [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict). A phoneme is a sound that can tell two words apart: "bat" and "pat" differ by one. The two charts below list all 39, each with its ARPAbet code, its IPA symbol, its Ingglish spelling and example words. The pronunciations are General American; [Which Accent](dialect-assumptions.md) covers other accents.

## Vowels

| ARPAbet | IPA | Ingglish | Example Words | Notes |
|---------|-----|----------|---------------|-------|
| AA | ɑ | o | f**a**ther, h**o**t, r**o**ck | |
| AE | æ | a | c**a**t, b**a**t | |
| AH | ʌ, ə | uh | b**u**t, c**u**p; **a**bout, sof**a** | Stressed /ʌ/ and unstressed /ə/ (schwa) are spelled alike |
| AO | ɔ | aw | th**ou**ght, l**aw** | |
| AW | aʊ | ou | c**ow**, h**ow** | Diphthong |
| AY | aɪ | ai | m**y**, t**i**me | Diphthong |
| EH | ɛ | e | b**e**d, r**e**d | |
| ER | ɝ | er | b**ir**d, h**er**, t**ur**n | Vowel and R as one sound |
| EY | eɪ | ay | s**ay**, d**ay** | Diphthong |
| IH | ɪ | i | b**i**t, s**i**t | |
| IY | i | ee | b**ee**, s**ee** | Also written /iː/ |
| OW | oʊ | oh | g**o**, sh**ow** | Diphthong |
| OY | ɔɪ | oi | b**oy**, t**oy** | Diphthong |
| UH | ʊ | u | b**oo**k, p**u**t | |
| UW | u | oo | t**oo**, bl**ue** | Also written /uː/ |

Four of these vowels change spelling when an R follows them; see [Vowels Before R](#vowels-before-r). Why each vowel got its spelling is in [Vowels, Sound by Sound](vowel-spellings.md).

## Consonants

| ARPAbet | IPA | Ingglish | Example Words | Type |
|---------|-----|----------|---------------|------|
| B | b | b | **b**at, ca**b** | Stop |
| D | d | d | **d**og, be**d** | Stop |
| G | ɡ | g | **g**o, bi**g** | Stop |
| K | k | k | **c**at, ba**ck** | Stop |
| P | p | p | **p**at, cu**p** | Stop |
| T | t | t | **t**op, ca**t** | Stop |
| CH | tʃ | ch | **ch**at, ba**tch** | Affricate |
| JH | dʒ | j | **j**ust, e**dge** | Affricate |
| DH | ð | dh | **th**e, fa**th**er | Fricative |
| F | f | f | **f**at, lau**gh** | Fricative |
| HH | h | h | **h**at, a**h**ead | Fricative |
| S | s | s | **s**at, mi**ss** | Fricative |
| SH | ʃ | sh | **sh**e, pu**sh** | Fricative |
| TH | θ | th | **th**ink, ba**th** | Fricative |
| V | v | v | **v**an, lo**ve** | Fricative |
| Z | z | z | **z**oo, i**s** | Fricative |
| ZH | ʒ | zh | mea**s**ure, bei**ge** | Fricative |
| M | m | m | **m**an, co**m**e | Nasal |
| N | n | n | **n**o, pe**n** | Nasal |
| NG | ŋ | ng | si**ng**, thi**ng** | Nasal |
| L | l | l | **l**et, we**ll** | Liquid |
| R | ɹ | r | **r**un, ca**r** | Liquid |
| W | w | w | **w**et, a**w**ay | Glide |
| Y | j | y | **y**es, **y**ou | Glide |

A stop blocks the air and releases it, a fricative forces it through a narrow gap, an affricate does one and then the other, and a nasal sends it through the nose. Liquids and glides barely narrow the air at all. Why each consonant got its spelling is in [Consonants, Sound by Sound](consonant-spellings.md).

## ARPAbet vs IPA

**IPA**, the [International Phonetic Alphabet](https://en.wikipedia.org/wiki/International_Phonetic_Alphabet), was devised by the International Phonetic Association, starting in the late 19th century, to write the sounds of any language. Linguists, dictionary makers, and language teachers and students use it. Many of its symbols, such as ʃ, ŋ and ə, are not on a keyboard. A symbol between slashes, like /ʌ/, names a phoneme.

**ARPAbet** (also written ARPABET) covers only American English. It was developed in the 1970s for the [Speech Understanding Research project](https://en.wikipedia.org/wiki/ARPABET) of the United States' Advanced Research Projects Agency. It writes each sound with one or two ASCII letters, so a pronunciation is plain text, and sounds are separated by spaces: "think" is `TH IH NG K`. The CMU Pronouncing Dictionary uses it, as do the TIMIT speech corpus (in a revised version) and several speech synthesizers.

The two line up almost one to one. The differences:

- **Stress.** ARPAbet puts a digit after each vowel: 0 for no stress, 1 for primary stress, 2 for secondary. IPA puts a mark before the stressed syllable: ˈ for primary, ˌ for secondary. So "hello" is `HH AH0 L OW1` and /həˈloʊ/.
- **AH is two IPA symbols.** The CMU dictionary writes both the vowel of "cup" (/ʌ/) and schwa, the weak vowel of "about" (/ə/), as AH, and only the stress digit tells them apart: AH1 or AH2 is /ʌ/, AH0 is /ə/. Ingglish spells both "uh". Full ARPAbet has a separate code for schwa, AX, which the dictionary does not use.
- **ER is one or two IPA symbols.** Many transcriptions write the stressed vowel of "bird" as /ɝ/ and the unstressed one at the end of "father" as /ɚ/. The dictionary writes ER1 and ER0. This chart, and the translator's IPA output, use /ɝ/ for both.
- **Diphthongs.** A diphthong is a vowel that glides from one position to another. English has five, AW, AY, EY, OW and OY, and IPA writes each with two symbols (/aʊ/, /aɪ/, /eɪ/, /oʊ/, /ɔɪ/). Each is still one phoneme and one ARPAbet code. The same goes for the affricates CH (/tʃ/) and JH (/dʒ/).

## Vowels Before R

Four vowels change spelling when an R comes right after them in the pronunciation: AA, AO, EH and IH. The table lists the common vowel + R pairs, including UH and AH, whose spellings do not change. ER, the vowel of "bird", is a single phoneme; every other row is a vowel followed by a separate R.

| ARPAbet | IPA | Ingglish | Example Words | English → Ingglish |
|---------|-----|----------|---------------|--------------------|
| AA + R | ɑɹ | ar | st**ar**, c**ar**, f**ar** | car → kar |
| AO + R | ɔɹ | or | st**ore**, m**ore**, f**or** | more → mor |
| EH + R | ɛɹ | air | **air**, c**are**, th**ere**, c**arr**ot | care → kair, carrot → kairuht |
| IH + R | ɪɹ | eer | b**eer**, b**ear**d, f**ear** | fear → feer |
| UH + R | ʊɹ | ur | t**our**, c**ure**, p**ure** | tour → tur |
| AH1 or AH2 + R | ʌɹ | uhr | c**urr**y | curry → kuhree |
| AH0 + R | əɹ | uhr | **ar**ound, **arr**ive, h**urr**ay | arrive → uhraiv |
| ER | ɝ | er | b**ir**d, h**er**, t**ur**n | bird → berd |

Two sounds that the CMU dictionary writes more than one way have one form in Ingglish's corrected copy of it, so words that rhyme are spelled alike:

- **AE + R becomes EH + R.** CMU writes "carry" with AE and "marry" with EH, but General American says them alike: kairee and mairee. The converter does have a spelling for AE + R, arr, but no English dictionary word uses it. It appears only when the translator has to guess the sounds of a word the dictionary lacks, and in translations from other languages.
- **AY or AW + R becomes AY or AW + ER0.** CMU writes "fire" as `F AY1 ER0` and "dire" as `D AY1 R`. Both end in ER0 here, so they are faier and daier, and "hourly" is ouerlee like "hour" (ouer). The R stays a separate R only where it starts the next part of a word, as in "skyrocket" (skairokit).

Why each R spelling exists is in [R-Colored Vowels](vowel-spellings.md#r-colored-vowels).

## Stress

### In Ingglish

Ingglish spellings carry no stress marks, and stress never changes a spelling. Each phoneme is written the same whether its syllable is stressed or not. That includes AH, where IPA has two symbols: the strong vowel of "cup" (/ʌ/) and the weak one of "sofa" (/ə/, schwa) are both "uh". Why they share a spelling is in [Schwa and STRUT](vowel-spellings.md#schwa-and-strut).

### In IPA output

The translator can also write IPA, and there it keeps the stress, with ˈ (U+02C8) for primary and ˌ (U+02CC) for secondary.

A mark goes at the start of its syllable, not directly before the vowel. The translator finds syllable starts with the Maximal Onset Principle: consonants between two vowels go to the later syllable wherever English allows that group to start a syllable (such as /bl/, /str/ or /skw/).

- "hello" /həˈloʊ/: the mark goes before "l", which opens the stressed syllable, not before "oʊ"
- "examination" /ɪɡˌzæməˈneɪʃən/: secondary stress before "z", which opens the second syllable, and primary before "n", which opens the fourth

## Worked Examples

| English | ARPAbet | IPA | Ingglish |
|---------|---------|-----|----------|
| hello | HH AH0 L OW1 | /həˈloʊ/ | huhloh |
| world | W ER1 L D | /ˈwɝld/ | werld |
| beautiful | B Y UW1 T AH0 F AH0 L | /ˈbjutəfəl/ | byootuhfuhl |
| think | TH IH1 NG K | /ˈθɪŋk/ | thingk |
| the | DH AH0 | /ðə/ | dhuh |
| around | AH0 R AW1 N D | /əˈɹaʊnd/ | uhround |
| curry | K AH1 R IY0 | /ˈkʌɹi/ | kuhree |
| English | IH1 NG G L IH0 SH | /ˈɪŋɡlɪʃ/ | Ingglish |

Each Ingglish word is its ARPAbet codes spelled one after another from the charts: "think" is th + i + ng + k.

Words that sound the same are spelled the same; see [Homophones & False Friends](false-friends.md). The few places where a letter pair such as "th" can be misread are listed in [Reading Ambiguities](orthographic-transparency.md#reading-ambiguities).
