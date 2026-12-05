# cmudict-corrected

A copy of the [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict) (CMUdict) with thousands of pronunciations corrected.

CMUdict gives the pronunciation of about 126,000 English words and names. Some are wrong: `backstreet` has no R, and `endurance` is stressed on "en". Others are inconsistent: `mansion` has an "sh" where `mansions` has a "ch".

This copy has the same {{words}} words, in the same order and format. {{changedWords}} of them have different pronunciations. [`changes.tsv`](changes.tsv) lists each one with the reason.

This is an independent project. It is not made, reviewed or endorsed by Carnegie Mellon University.

## How to use it

Use [`cmudict.dict`](cmudict.dict) in place of the original file of the same name:

```sh
curl -LO https://raw.githubusercontent.com/ptarjan/cmudict-corrected/main/cmudict.dict
```

Each line is a word, a space, and its sounds in [ARPAbet](https://en.wikipedia.org/wiki/ARPABET). The digits mark stress: 1 is primary, 2 is secondary and 0 is none. A second pronunciation of `monday` is listed as `monday(2)`. A few lines end in a comment starting with `#`. To read it in Python:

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

## What was corrected

| Reason in `changes.tsv` | What it means | Words | Example | CMUdict | Here |
| --- | --- | ---: | --- | --- | --- |
| `read-through` | AI models read every word | {{read-through}} | `endurance` | `EH1 N D ER0 AH0 N S` | `EH0 N D UH1 R AH0 N S` |
| `second look` | AI models looked again at words other dictionaries disagree about | {{second look}} | `backstreet` | `B AE1 K S T IY2 T` | `B AE1 K S T R IY2 T` |
| `review` | An AI model went through fixes first turned down for ordinary words | {{review}} | `wearily` | `W EH1 R AH0 L IY0` | `W IH1 R AH0 L IY0` |
| `hand` | Corrected by hand | {{hand}} | `thyme` | `TH AY1 M` | `T AY1 M` |
| `weak ending` | Rule: endings such as -ed, -est and -ness get one vowel each | {{weak ending}} | `cheapest` | `CH IY1 P AH0 S T` | `CH IY1 P IH0 S T` |
| `n before k or g` | Rule: N before K or G inside a word is NG | {{n before k or g}} | `pancreas` | `P AE1 N K R IY0 AH0 S` | `P AE1 NG K R IY0 AH0 S` |
| `cot or caught` | Rule: the vowel of "cot" or of "caught", whichever fits the spelling | {{cot or caught}} | `falling` | `F AA1 L IH0 NG` | `F AO1 L IH0 NG` |
| `re- prefix` | Rule: re- has the vowel of "it", not of "about" | {{re- prefix}} | `recital` | `R AH0 S AY1 T AH0 L` | `R IH0 S AY1 T AH0 L` |
| `weekday` | Rule: days of the week end in "day" | {{weekday}} | `monday` | `M AH1 N D IY0` first | `M AH1 N D EY2` first |

A few words have more than one reason and are counted under each.

## How the fixes were made

1. **Rules** made CMUdict consistent, and some words were fixed by hand.
2. **A first AI reader** (Claude Opus) read every word and proposed fixes from what it knows, without looking anything up.
3. **A second AI reader** (Claude Fable) compared the old and new pronunciations without being told which was which.
4. **A fixed rule** accepted a fix or not. A wrong pronunciation is replaced only if the second reader said the new one alone is right and none of four other dictionaries has the old one. If both are said, the new one goes first only if more of those dictionaries have it than have the old one, and the old one is kept.
5. **A second look** repeated steps 2 to 4 for words left alone although the other dictionaries disagree with them.
6. **A review**, by Claude Opus alone, went through the fixes the rule had turned down for ordinary words, and used most of them.

[`method/`](method/README.md) explains every step exactly. It has the AI instructions, the scripts, how accuracy was measured, and the [proposed fixes that were not accepted](method/not-accepted.tsv).

## Limits

- **Some fixes are wrong.** Of 148 replacements from the read-through that could be checked, 130 were right and 10 were closer than before. For the other 8 the evidence was mixed or matched neither, and none was clearly worse. The fixes of the second look, the review and the rules were not measured this way.
- **Mistakes remain.** Of 60 clear mistakes picked out of a sample beforehand, 51 have been changed.
- **Rare names are the least certain.** Few dictionaries have them, and families say the same name differently.
- **Rule fixes are mostly a matter of consistency.** Both vowels of `cheapest` are heard, so CMUdict was not wrong there.
- **The accent is General American**, with "cot" and "caught" kept apart.
- **Line numbers differ.** No words were added or removed, but alternate pronunciations were: there are {{entries}} lines, where CMUdict has {{upstreamEntries}}.

## Found a wrong word?

[Open an issue](https://github.com/ptarjan/cmudict-corrected/issues/new) with the word and how it should sound. A link to a dictionary entry helps.

Please don't edit `cmudict.dict`, `changes.tsv` or this page by hand, because they are generated. The corrections are part of [Ingglish](https://github.com/ptarjan/ingglish), which spells English the way it sounds, and [this script](https://github.com/ptarjan/ingglish/blob/main/packages/dictionary/scripts/export-cmudict.ts) applies them to CMUdict. This copy was made from CMUdict commit [`{{commit}}`](https://github.com/cmusphinx/cmudict/commit/{{commit}}).

## Credit and licence

The dictionary is the work of Carnegie Mellon University and its many contributors. It is Copyright (C) 1993-2015 Carnegie Mellon University and is shared under CMU's licence, which is in [`LICENSE`](LICENSE) and covers this modified copy too.
