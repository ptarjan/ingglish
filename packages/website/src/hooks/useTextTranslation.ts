import { loadLangDict, reverseTranslate, translateSyncWithMapping } from 'ingglish';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { getLanguage } from '@ingglish/ipa';
import { trackTextTranslate } from '../analytics';

interface TextTranslation {
  /** Empties both panes. */
  clear: () => void;
  /** Text of the source pane, which is English unless another language is picked. */
  english: string;
  ingglish: string;
  /** The pane typed in last; the other one is its translation. */
  lastEdited: 'english' | 'ingglish';
  /** Makes the translation shown in the source pane its own text, ready to edit. */
  takeOverEnglish: (() => void) | undefined;
  /** The same for the Ingglish pane. */
  takeOverIngglish: (() => void) | undefined;
  /** The source text as typed, before any word splitting. */
  typedEnglish: string;
  typeEnglish: (text: string) => void;
  typeIngglish: (text: string) => void;
  /** Words of the source text, by position, that no dictionary knows. */
  unmatchedWords: null | Set<number>;
}

/** Two texts that translate each other: typing in either fills the other. */
export function useTextTranslation(
  initialText: () => string,
  lang: string,
  format: string
): TextTranslation {
  const [englishText, setEnglishText] = useState(initialText);
  const [ingglishText, setIngglishText] = useState('');
  const [lastEdited, setLastEdited] = useState<'english' | 'ingglish'>('english');
  const [dictLoading, setDictLoading] = useState(true);

  // English is preloaded by the layout, so it resolves at once from cache
  useEffect(() => {
    let cancelled = false;
    setDictLoading(true);
    void loadLangDict(lang)
      .catch((error: unknown) => {
        console.error('Failed to load dictionary:', error);
      })
      .then(() => {
        if (!cancelled) {
          setDictLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [lang]);

  // Deferred, to keep typing responsive
  const deferredEnglish = useDeferredValue(englishText);
  const deferredIngglish = useDeferredValue(ingglishText);

  const forward = useMemo(() => {
    if (dictLoading || lastEdited !== 'english' || !deferredEnglish.trim()) {
      return null;
    }
    try {
      const tokens = translateSyncWithMapping(deferredEnglish, { format, lang });
      const words = tokens.filter((t) => t.isWord);
      return {
        text: tokens.map((t) => t.translated).join(''),
        unmatchedWords: new Set(words.flatMap((t, i) => (t.matched ? [] : [i]))),
      };
    } catch (error) {
      console.warn('Translation failed:', error);
      return null;
    }
  }, [deferredEnglish, lastEdited, format, lang, dictLoading]);

  const [reversed, setReversed] = useState<null | string>(null);
  useEffect(() => {
    if (lastEdited !== 'ingglish' || !deferredIngglish.trim()) {
      setReversed(null);
      return;
    }
    // Focusing this pane replaces its text; the deferred value still holds the previous text
    if (deferredIngglish !== ingglishText) {
      return;
    }
    let cancelled = false;
    void reverseTranslate(deferredIngglish, { format, lang })
      .catch((error: unknown) => {
        console.warn('Reverse translation failed:', error);
        return null;
      })
      .then((result) => {
        if (!cancelled) {
          setReversed(result);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [deferredIngglish, ingglishText, lastEdited, format, lang]);

  // Count typed text once typing pauses
  useEffect(() => {
    if (lastEdited !== 'english' || !deferredEnglish.trim()) {
      return;
    }
    const timer = setTimeout(() => {
      trackTextTranslate(deferredEnglish.length, format);
    }, 2000);
    return () => {
      clearTimeout(timer);
    };
  }, [deferredEnglish, lastEdited, format]);

  const typeEnglish = (text: string) => {
    setEnglishText(text);
    setLastEdited('english');
  };
  const typeIngglish = (text: string) => {
    setIngglishText(text);
    setLastEdited('ingglish');
  };

  // A pane keeps its last text (not empty) until the first translation is ready
  const back = lastEdited === 'ingglish' ? reversed : null;
  const english = back ?? englishText;
  const translated = englishText.trim() ? (forward?.text ?? ingglishText) : '';
  // Some languages (Khmer) are split into words first, so that both panes have the same ones
  const splitWords = getLanguage(lang)?.preprocess;

  return {
    clear: () => {
      setEnglishText('');
      setIngglishText('');
    },
    english: splitWords ? splitWords(english) : english,
    ingglish: lastEdited === 'english' ? translated : ingglishText,
    lastEdited,
    takeOverEnglish:
      back === null
        ? undefined
        : () => {
            typeEnglish(back);
          },
    takeOverIngglish: forward
      ? () => {
          typeIngglish(forward.text);
        }
      : undefined,
    typedEnglish: englishText,
    typeEnglish,
    typeIngglish,
    unmatchedWords: forward?.unmatchedWords ?? null,
  };
}
