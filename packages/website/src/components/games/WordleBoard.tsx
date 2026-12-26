import { useEffect, useEffectEvent, useState } from 'react';
import type { LetterResult } from '../../data/daily-challenge-data';
import { useFlash } from '../../hooks/useFlash';

export const MAX_GUESSES = 6;
const WORD_LENGTH = 5;
const FLIP_DELAY_MS = 300;

// Ingglish doesn't use q or x — omit from keyboard (c is needed for 'ch' digraph)
const KEYBOARD_ROWS = [
  ['w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'c', 'v', 'b', 'n', 'm', 'Backspace', 'Enter'],
];
const KEYS = new Set(KEYBOARD_ROWS.flat());

/** Lowest to highest: a key keeps the best result its letter has had. */
const RESULT_ORDER: LetterResult[] = ['absent', 'present', 'correct'];

interface WordleBoardProps {
  guesses: string[];
  /** While the last guess is being turned over, keys do nothing. */
  isRevealing: boolean;
  /** Takes a full-length guess, or returns false if it is not a word. */
  onGuess: (guess: string) => boolean;
  /** Per guess, how each letter did. */
  results: LetterResult[][];
}

function bestResults(guesses: string[], results: LetterResult[][]): Map<string, LetterResult> {
  const best = new Map<string, LetterResult>();
  for (const result of RESULT_ORDER) {
    for (const [i, guess] of guesses.entries()) {
      for (const [j, letterResult] of results[i]!.entries()) {
        if (letterResult === result) {
          best.set(guess[j]!, result);
        }
      }
    }
  }
  return best;
}

/** How long turning over a guess takes. */
export const REVEAL_MS = WORD_LENGTH * FLIP_DELAY_MS + 200;

/** The grid of guesses and the keyboard under it. */
export function WordleBoard({ guesses, isRevealing, onGuess, results }: WordleBoardProps) {
  const [input, setInput] = useState('');
  const [toast, showToast] = useFlash();
  const [shaking, shake] = useFlash(500);
  const keyResults = bestResults(guesses, results);

  const pressKey = (key: string) => {
    if (isRevealing) {
      return;
    }
    if (key === 'Backspace') {
      setInput((prev) => prev.slice(0, -1));
    } else if (key !== 'Enter') {
      setInput((prev) => (prev.length < WORD_LENGTH ? prev + key : prev));
    } else if (input.length === WORD_LENGTH) {
      if (onGuess(input)) {
        setInput('');
      } else {
        showToast();
        shake();
      }
    }
  };

  const handleKeyDown = useEffectEvent((e: KeyboardEvent) => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!e.ctrlKey && !e.metaKey && !e.altKey && !isRevealing && KEYS.has(key)) {
      e.preventDefault();
      pressKey(key);
    }
  });
  useEffect(() => {
    globalThis.addEventListener('keydown', handleKeyDown);
    return () => {
      globalThis.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <>
      {toast && <div className="wordle-toast">Not in word list</div>}

      <div className="wordle-board">
        {Array.from({ length: MAX_GUESSES }, (_, row) => {
          const isCurrent = row === guesses.length;
          const letters = guesses[row] ?? (isCurrent ? input : '');
          const flipping = isRevealing && row === guesses.length - 1;
          return (
            <div
              className={`wordle-row${isCurrent && shaking ? ' wordle-row-shake' : ''}`}
              key={row}
            >
              {Array.from({ length: WORD_LENGTH }, (_letter, col) => {
                const letter = letters[col];
                const result = results[row]?.[col];
                const state = result ?? (letter === undefined ? undefined : 'filled');
                return (
                  <div
                    className={`wordle-tile${flipping ? ' wordle-tile-flip' : ''}${state ? ` wordle-tile-${state}` : ''}`}
                    key={col}
                    style={flipping ? { animationDelay: `${col * FLIP_DELAY_MS}ms` } : undefined}
                  >
                    {letter}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      <div className="wordle-keyboard">
        {KEYBOARD_ROWS.map((row, i) => (
          <div className="wordle-keyboard-row" key={i}>
            {row.map((key) => {
              const result = keyResults.get(key);
              return (
                <button
                  className={`wordle-key${key.length > 1 ? ' wordle-key-wide' : ''}${result ? ` wordle-key-${result}` : ''}`}
                  key={key}
                  onClick={() => {
                    pressKey(key);
                  }}
                  tabIndex={-1}
                >
                  {key === 'Backspace' ? '⌫' : key}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </>
  );
}
