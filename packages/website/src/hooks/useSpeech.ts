import { useCallback, useEffect, useRef, useState } from 'react';
import { trackSpokenWords } from '../lib/spoken-words';

const CHROME_WORKAROUND_INTERVAL_MS = 10_000;

/**
 * Hook for text-to-speech using the Web Speech API.
 * Returns [speaking, speak, stop, supported, spokenRange, hasVoiceForLang].
 *
 * Chrome has a known bug where speech stalls after ~15s of continuous playback.
 * This hook works around it by pausing/resuming every 10s.
 *
 * On mount, silently probes each language's preferred voice to detect whether
 * onboundary events fire (needed for word highlighting). speak() picks a voice
 * itself only for languages that passed.
 *
 * spokenRange is a [start, end] tuple covering the currently-spoken words. For
 * languages like Chinese where TTS groups multiple characters into one word, the
 * range expands to cover any skipped visual tokens so nothing is missed.
 */
export function useSpeech(): [
  boolean,
  (text: string, lang?: string) => void,
  () => void,
  boolean,
  [number, number] | null,
  (lang: string) => boolean,
] {
  const supported = typeof speechSynthesis !== 'undefined';
  const [speaking, setSpeaking] = useState(false);
  const [spokenRange, setSpokenRange] = useState<[number, number] | null>(null);
  const workaroundRef = useRef<ReturnType<typeof setInterval>>(undefined);
  const endTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [voiceLangs, setVoiceLangs] = useState<Set<string>>(new Set());
  /** Languages whose preferred voice reports word boundaries */
  const boundaryLangsRef = useRef<Set<string>>(new Set());

  // Track available voice languages (Chrome loads them async)
  useEffect(() => {
    if (!supported) {
      return;
    }
    const updateVoices = () => {
      const langs = new Set<string>();
      for (const voice of speechSynthesis.getVoices()) {
        // voice.lang is like "en-US", "fr-FR", "zh-CN" — store both full and prefix
        langs.add(voice.lang.toLowerCase());
        langs.add(voice.lang.split('-')[0]!.toLowerCase());
      }
      setVoiceLangs(langs);
    };
    updateVoices();
    speechSynthesis.addEventListener('voiceschanged', updateVoices);
    return () => {
      speechSynthesis.removeEventListener('voiceschanged', updateVoices);
    };
  }, [supported]);

  // Probe boundary support for each unique preferred voice
  useEffect(() => {
    if (!supported || voiceLangs.size === 0) {
      return;
    }

    // Region codes share their language's voice. English is the default voice.
    const langs = [...voiceLangs].filter((lang) => !lang.includes('-'));
    const voices = new Map<string, SpeechSynthesisVoice>();
    for (const lang of [...langs, 'en']) {
      const voice = findPreferredVoice(lang);
      if (voice && !voices.has(voice.name)) {
        voices.set(voice.name, voice);
      }
    }
    const boundaryVoices = new Set<string>();
    let remaining = voices.size;

    const settle = () => {
      remaining--;
      if (remaining === 0) {
        boundaryLangsRef.current = new Set(
          langs.filter((lang) => boundaryVoices.has(findPreferredVoice(lang)?.name ?? ''))
        );
      }
    };

    for (const [name, voice] of voices) {
      const utterance = new SpeechSynthesisUtterance('a b');
      if (!trySetVoice(utterance, voice)) {
        settle();
        continue;
      }
      utterance.volume = 0;
      utterance.rate = 5;

      let gotBoundary = false;
      utterance.onboundary = () => {
        gotBoundary = true;
      };
      utterance.onend = () => {
        if (gotBoundary) {
          boundaryVoices.add(name);
        }
        settle();
      };
      utterance.addEventListener('error', settle);

      speechSynthesis.speak(utterance);
    }
  }, [supported, voiceLangs]);

  const hasVoiceForLang = useCallback(
    (lang: string) => voiceLangs.has(lang.toLowerCase()),
    [voiceLangs]
  );

  const clearTimers = useCallback(() => {
    clearInterval(workaroundRef.current);
    clearTimeout(endTimerRef.current);
  }, []);

  const stop = useCallback(() => {
    if (!supported) {
      return;
    }
    speechSynthesis.cancel();
    clearTimers();
    setSpeaking(false);
    setSpokenRange(null);
  }, [supported, clearTimers]);

  const speak = useCallback(
    (text: string, lang?: string) => {
      if (!supported) {
        return;
      }

      speechSynthesis.cancel();
      clearTimers();

      const utterance = new SpeechSynthesisUtterance(text);
      if (lang) {
        utterance.lang = lang;
        // Only set an explicit voice if the boundary probe confirmed it works.
        // Otherwise let the browser choose — avoids broken/unavailable voices
        // on platforms where voices are listed but can't actually synthesize.
        if (boundaryLangsRef.current.has(lang.toLowerCase())) {
          const voice = findPreferredVoice(lang);
          if (voice) {
            trySetVoice(utterance, voice);
          }
        }
      }

      const { onWord, wordCount } = trackSpokenWords(text);
      let heardWord = false;
      utterance.onboundary = (event) => {
        if (event.name === 'word') {
          heardWord = true;
          setSpokenRange([0, onWord(event)]);
        }
      };
      utterance.onend = () => {
        clearTimers();
        // Some voices stop firing boundary events before the last word.
        // Flash-highlight all words so nothing is missed.
        if (heardWord) {
          setSpokenRange([0, wordCount - 1]);
        }
        // Brief delay so the all-words highlight renders before clearing
        endTimerRef.current = setTimeout(() => {
          setSpeaking(false);
          setSpokenRange(null);
        }, 50);
      };
      utterance.addEventListener('error', () => {
        clearTimers();
        setSpeaking(false);
        setSpokenRange(null);
      });

      speechSynthesis.speak(utterance);
      setSpeaking(true);

      // Chrome workaround: pause/resume every 10s to prevent 15s stall
      workaroundRef.current = setInterval(() => {
        speechSynthesis.pause();
        speechSynthesis.resume();
      }, CHROME_WORKAROUND_INTERVAL_MS);
    },
    [supported, clearTimers]
  );

  // Cancel speech on unmount and page unload (refresh/navigate)
  useEffect(() => {
    if (!supported) {
      return;
    }
    const handleUnload = () => {
      speechSynthesis.cancel();
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      speechSynthesis.cancel();
      clearTimers();
    };
  }, [supported, clearTimers]);

  return [speaking, speak, stop, supported, spokenRange, hasVoiceForLang];
}

/**
 * Find the preferred voice for a language. Prefers non-Google voices because
 * Google TTS voices don't fire onboundary events (needed for word highlighting).
 */
function findPreferredVoice(lang: string): SpeechSynthesisVoice | undefined {
  const voices = speechSynthesis.getVoices();
  const matching = voices.filter(
    (v) => v.lang.startsWith(lang + '-') || v.lang.toLowerCase() === lang.toLowerCase()
  );
  return matching.find((v) => !v.name.startsWith('Google')) ?? matching[0];
}

/**
 * Assign a voice, reporting whether the browser accepted it. Brave on iOS lists
 * voices that its own setter then rejects with a TypeError; an uncaught throw
 * here takes down the whole page, so a rejected voice falls back to the default.
 */
function trySetVoice(utterance: SpeechSynthesisUtterance, voice: SpeechSynthesisVoice): boolean {
  try {
    utterance.voice = voice;
    return true;
  } catch {
    return false;
  }
}
