# cmudict-corrected

A copy of the [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict) (CMUdict) with some of its inconsistent pronunciations corrected.

CMUdict gives the pronunciation of about 126,000 English words. It was built up over many years, so the same sound is sometimes written differently from one word to the next: `sunday` ends in "day" but `monday` ends in "dee", and `mansion` has an "sh" where `mansions` has a "ch". This copy fixes cases like those and leaves everything else alone.

It has the same {{words}} words as the original, in the same order and the same format. {{changedWords}} of them have different pronunciations.

This is an independent project. It is not made, reviewed or endorsed by Carnegie Mellon University.

## What was corrected

| Correction | Words | Example | CMUdict | Here |
| --- | ---: | --- | --- | --- |
| Weak endings (-ed, -es, -est, -ist, -age, -ice, -it, -et, -ical, -ity, -ness, -less) get one vowel each | {{weak ending}} | `needed` | `N IY1 D AH0 D` | `N IY1 D IH0 D` |
| The vowel of "caught" or the vowel of "cot", matching the spelling and related words | {{cot or caught}} | `falling` | `F AA1 L IH0 NG` | `F AO1 L IH0 NG` |
| N before K or G inside a word is NG | {{n before k or g}} | `pancreas` | `P AE1 N K R IY0 AH0 S` | `P AE1 NG K R IY0 AH0 S` |
| Words starting with re- that had the vowel of "about" | {{re- prefix}} | `recital` | `R AH0 S AY1 T AH0 L` | `R IH0 S AY1 T AH0 L` |
| Days of the week end in "day" | {{weekday}} | `monday` | `M AH1 N D IY0` | `M AH1 N D EY2` |
| Single words, found by AI models reading every word | {{read-through}} | `gibberish` | `G IH1 B ER0 IH0 SH` | `JH IH1 B ER0 IH0 SH` |
| Single words, found in a second look at words other dictionaries disagree about | {{second look}} | | | |
| Single words, corrected by hand | {{hand}} | `thyme` | `TH AY1 M` | `T AY1 M` |

More single words:

| Word | CMUdict | Here |
| --- | --- | --- |
| `forgings` | `F AO1 JH IH0 NG Z` | `F AO1 R JH IH0 NG Z` |
| `valium` | `V EY1 L IY0 AH0 M` | `V AE1 L IY0 AH0 M` |
| `touche` | `T UW1 SH` | `T UW0 SH EY1` |
| `privatize` | `P R IH1 V AH0 T AY2 Z` | `P R AY1 V AH0 T AY2 Z` |

[`changes.tsv`](changes.tsv) lists every word that differs, with the original pronunciations, the corrected ones and the reason.

Some things to know:

- Most of the changes are to weak endings. Both vowels are heard in American English, so the original was not wrong there, only inconsistent.
- Many words have more than one pronunciation in CMUdict: `monday`, `monday(2)`. If the better one was already listed second, the two swap places and neither is lost.
- The corrections follow General American, keeping "cot" and "caught" apart.
- The rules mostly leave names as they were, because their spelling says little about how they are said. The single words include many names.
- No words were added or removed, and mistakes remain.

## How to use it

Use [`cmudict.dict`](cmudict.dict) in place of the original file of the same name:

```sh
curl -LO https://raw.githubusercontent.com/ptarjan/cmudict-corrected/main/cmudict.dict
```

Each line is a word, a space, and its sounds in [ARPAbet](https://en.wikipedia.org/wiki/ARPABET). The digits mark stress: 1 is primary, 2 is secondary and 0 is none. A few lines end in a comment starting with `#`. To read it in Python:

```python
import re

pronunciations = {}
with open("cmudict.dict", encoding="utf-8") as file:
    for line in file:
        entry, *sounds = line.split("#")[0].split()
        word = re.sub(r"\(\d+\)$", "", entry)
        pronunciations.setdefault(word, []).append(sounds)

print(pronunciations["monday"][0])  # ['M', 'AH1', 'N', 'D', 'EY2']
```

`cmudict.phones`, `cmudict.symbols` and `cmudict.vp` are unchanged from the original.

## Found a wrong word?

[Open an issue](https://github.com/ptarjan/cmudict-corrected/issues/new) with the word and how it should sound. A link to a dictionary entry helps.

Please don't edit `cmudict.dict` by hand, because it is generated. The corrections are part of [Ingglish](https://github.com/ptarjan/ingglish), which spells English the way it sounds, and [this script](https://github.com/ptarjan/ingglish/blob/main/packages/dictionary/scripts/export-cmudict.ts) applies them to CMUdict. This copy was made from CMUdict commit [`{{commit}}`](https://github.com/cmusphinx/cmudict/commit/{{commit}}).

## Credit and licence

The dictionary is the work of Carnegie Mellon University and its many contributors. It is Copyright (C) 1993-2015 Carnegie Mellon University and is shared under CMU's licence, which is in [`LICENSE`](LICENSE) and covers this modified copy too.
