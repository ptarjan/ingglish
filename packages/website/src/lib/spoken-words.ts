const WORD_RE = /[\p{L}\p{N}]/u;
const CJK_RE = /[\u4E00-\u9FFF\u3400-\u4DBF\u3040-\u309F\u30A0-\u30FF\uAC00-\uD7AF]/;

/** What a speech synthesizer reports as it starts a word. Not every voice gives a length. */
interface WordBoundary {
  charIndex: number;
  charLength?: number;
}

/**
 * Follows a voice through `text`: call the returned function at each word
 * boundary for the index of the furthest word spoken so far.
 *
 * Voices split words their own way (contractions, numbers, CJK compounds), so
 * boundaries are matched to words by character position rather than counted.
 */
export function trackSpokenWords(text: string): {
  onWord: (boundary: WordBoundary) => number;
  wordCount: number;
} {
  const spacedStarts = getWordStarts(text, true);
  // CJK voices may drop spaces internally, making charIndex a position in the
  // spaceless text. Both are possible until an index fits only one of them.
  const spacelessStarts = CJK_RE.test(text) ? getWordStarts(text, false) : null;
  let wordStarts = spacedStarts;
  let decided = spacelessStarts === null;

  let boundaries = 0;
  let everAdvanced = false;
  // Never goes back, so no word is skipped even if React batches rapid updates
  let furthest = -1;

  const onWord = ({ charIndex, charLength = 1 }: WordBoundary): number => {
    boundaries++;
    everAdvanced ||= charIndex > 0;

    if (!everAdvanced && boundaries >= 4) {
      // Some voices (mostly on Windows) report 0 for every word, so count
      // instead. Wait for a fourth 0 first: agglutinative languages can fire
      // several boundaries within the first word.
      furthest = Math.max(furthest, Math.min(boundaries, spacedStarts.length) - 1);
      return furthest;
    }

    if (!decided && charIndex > 0) {
      const inSpaced = spacedStarts.includes(charIndex);
      const inSpaceless = spacelessStarts!.includes(charIndex);
      decided = inSpaced !== inSpaceless;
      if (decided && inSpaceless) {
        wordStarts = spacelessStarts!;
      }
    }

    // charLength covers compounds the text shows as several words. It leaves out
    // spaces ("荒 唐" is 2 long but spans 3 positions), so walk to the real end.
    let end = charIndex;
    for (let remaining = charLength - 1; remaining > 0 && end + 1 < text.length;) {
      end++;
      if (!/\s/.test(text[end]!)) {
        remaining--;
      }
    }

    furthest = Math.max(furthest, findWord(wordStarts, end));
    return furthest;
  };

  return { onWord, wordCount: spacedStarts.length };
}

/** The index of the word covering a position: the last one starting at or before it. */
function findWord(wordStarts: number[], position: number): number {
  return Math.max(
    0,
    wordStarts.findLastIndex((start) => start <= position)
  );
}

/**
 * Where each word starts. Runs of punctuation alone aren't words, matching how
 * OverlayTextarea counts them.
 */
function getWordStarts(text: string, countSpaces: boolean): number[] {
  const starts: number[] = [];
  let position = 0;
  for (const segment of text.split(/(\s+)/)) {
    if (WORD_RE.test(segment)) {
      starts.push(position);
    }
    if (countSpaces || segment.trim() !== '') {
      position += segment.length;
    }
  }
  return starts;
}
