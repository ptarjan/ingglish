/**
 * @vitest-environment jsdom
 */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { loadLangDict } from 'ingglish';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadFrequencies } from '@ingglish/dictionary';
import DailyChallenge from './DailyChallenge';
import type * as dailyData from './data/daily-challenge-data';
import type { WordPair } from './data/daily-challenge-data';
import { buildAnswerPool, buildWordPool, pickDailyWord } from './data/daily-challenge-data';

const { renderDailyScoreCard, saveImage, speak } = vi.hoisted(() => ({
  renderDailyScoreCard: vi.fn(),
  saveImage: vi.fn(),
  speak: vi.fn(),
}));

vi.mock('../../hooks/useSpeech', () => {
  const stop = vi.fn();
  return { useSpeech: () => [false, speak, stop, true] };
});
vi.mock('./lib/render-daily-score-card', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  renderDailyScoreCard,
}));
vi.mock('./lib/share-helpers', () => ({ downloadCanvas: saveImage }));
// Building the pool translates the whole dictionary: do it once for the file.
vi.mock('./data/daily-challenge-data', async (importOriginal) => {
  const actual = await importOriginal<typeof dailyData>();
  let pool: undefined | WordPair[];
  return { ...actual, buildWordPool: () => (pool ??= actual.buildWordPool()) };
});

const NOW = Date.UTC(2026, 0, 2, 23, 58, 57);
const STORAGE_KEY = 'ingglish-games-daily-wordle';

let pool: WordPair[];
let answer: string;
let wrong: string[];

beforeAll(async () => {
  await Promise.all([loadLangDict('en'), loadFrequencies()]);
  pool = buildWordPool();
}, 120_000);

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  vi.clearAllMocks();
  localStorage.setItem('gameSpeechMuted', '0');
  answer = pickDailyWord(buildAnswerPool(pool)).ingglish;
  wrong = pool.map((w) => w.ingglish).filter((w) => w !== answer);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});

const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const text = (selector: string) => document.querySelector(selector)?.textContent;
const texts = (selector: string) =>
  [...document.querySelectorAll(selector)].map((el) => el.textContent);
const classes = (selector: string) =>
  [...document.querySelectorAll(selector)].map((el) => el.className);
const wait = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
const press = (key: string) => {
  fireEvent.keyDown(document.body, { key });
};
const type = (word: string) => {
  for (const key of [...Array.from(word), 'Enter']) {
    press(key);
  }
};
const saved = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!) as unknown;
const save = (progress: object) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
};

const open = async () => {
  render(<DailyChallenge />);
  fireEvent.click(button('Play'));
  expect(text('.daily-loading')).toBe('Loading word list...');
  await wait();
};

it('explains the tile colours before the game', () => {
  render(<DailyChallenge />);
  expect(text('h2')).toBe('Ingglish Wordle');
  expect(texts('.game-intro div p')).toEqual([
    'Green — correct letter, correct spot',
    'Yellow — correct letter, wrong spot',
    'Gray — letter not in the word',
  ]);
});

describe('playing', () => {
  it('types, deletes and limits a guess to five letters', async () => {
    await open();
    for (const key of ['w', 'Q', 'x', '1', 'E', 'r']) {
      press(key);
    }
    fireEvent.keyDown(document.body, { ctrlKey: true, key: 't' });
    expect(texts('.wordle-tile-filled')).toEqual(['w', 'e', 'r']);
    press('Backspace');
    fireEvent.click(button('⌫'));
    for (const key of ['e', 'r', 't', 'y', 'u']) {
      fireEvent.click(button(key));
    }
    expect(texts('.wordle-tile-filled')).toEqual(['w', 'e', 'r', 't', 'y']);
    press('Backspace');
    press('Enter');
    expect(text('.wordle-toast')).toBeUndefined();
  });

  it('turns away a word that is not in the list', async () => {
    await open();
    type('wwww');
    press('w');
    fireEvent.click(button('Enter'));
    expect(text('.wordle-toast')).toBe('Not in word list');
    expect(classes('.wordle-row-shake')).toHaveLength(1);
    await wait(500);
    expect(classes('.wordle-row-shake')).toHaveLength(0);
    await wait(1000);
    expect(text('.wordle-toast')).toBeUndefined();
  });

  it('reveals a guess, colours the keyboard and wins', async () => {
    await open();
    type(wrong[0]!);
    expect(classes('.wordle-tile-flip')).toHaveLength(5);
    press('w');
    fireEvent.click(button('e'));
    expect(classes('.wordle-tile-filled')).toHaveLength(0);
    await wait(1700);
    expect(classes('.wordle-tile-flip')).toHaveLength(0);
    expect(classes('[class*="wordle-key-"]:not(.wordle-key-wide)')).toHaveLength(
      new Set(wrong[0]).size
    );
    expect(saved()).toEqual({ guesses: [wrong[0]], lastDateKey: '2026-01-02', streak: 0 });

    type(answer);
    await wait(1700);
    await wait();
    expect(text('h2')).toBe('Well done!');
    expect(text('.daily-done-answer')).toBe(`The word was ${answer}`);
    expect(text('.game-overall-score')).toBe('2/6');
    expect(text('.daily-streak')).toBe('1 day streak');
    expect(text('.daily-countdown-time')).toMatch(/^00:00:\d\d$/);
    expect(speak).toHaveBeenLastCalledWith('Well done!');
    expect(document.activeElement).toBe(button('Share Image'));
    expect(saved()).toEqual({ guesses: [wrong[0], answer], lastDateKey: '2026-01-02', streak: 1 });

    fireEvent.click(button('Save Image'));
    expect(renderDailyScoreCard).toHaveBeenCalledWith({
      dateKey: '2026-01-02',
      guessResults: [expect.any(Array), Array.from({ length: 5 }, () => 'correct')],
      streak: 1,
      won: true,
    });
    expect(saveImage).toHaveBeenCalledWith(undefined, 'ingglish-wordle.png');
  });

  it('loses after six wrong guesses and shares the grid as text', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    await open();
    for (const word of wrong.slice(0, 6)) {
      type(word);
      await wait(1700);
    }
    await wait();
    expect(text('h2')).toBe('Better luck tomorrow');
    expect(text('.game-overall-score')).toBeUndefined();
    expect(text('.daily-streak')).toBeUndefined();
    expect(speak).toHaveBeenLastCalledWith(`Better luck tomorrow. The word was ${answer}`);

    fireEvent.click(button('Share Text'));
    await wait();
    expect(writeText).toHaveBeenCalledWith(
      expect.stringMatching(
        /^Ingglish Wordle 2026-01-02 X\/6\n\n(?:[🟩🟨⬛]{5}\n){6}\ningglish\.com\/games\/daily$/u
      )
    );
    expect(button('Copied!').className).toContain('btn-copied');
    vi.unstubAllGlobals();
  });
});

describe('coming back the same day', () => {
  it('shows a finished game', async () => {
    save({ guesses: [answer], lastDateKey: '2026-01-02', streak: 4 });
    await open();
    expect(text('h2')).toBe("Today's Wordle");
    expect(text('.game-overall-score')).toBe('1/6');
    expect(text('.daily-streak')).toBe('4 day streak');
  });

  it('carries on with an unfinished game', async () => {
    save({ guesses: [wrong[0]], lastDateKey: '2026-01-02', streak: 0 });
    await open();
    expect(texts('.wordle-row')[0]).toBe(wrong[0]);
    type(answer);
    await wait(1700);
    expect(text('.game-overall-score')).toBe('2/6');
  });

  it('starts afresh on a new day', async () => {
    save({ guesses: [answer], lastDateKey: '2026-01-01', streak: 4 });
    await open();
    expect(texts('.wordle-row').join('')).toBe('');
  });
});

describe('the streak', () => {
  it.each([
    ['grows on a first-guess win', '2026-01-01', 0, true, 5],
    ['grows on a later win', '2026-01-01', 2, true, 5],
    ['starts again after a missed day', '2025-12-31', 2, true, 1],
    ['ends with a loss', '2026-01-01', 6, false, 0],
  ])('%s', async (_, lastDateKey, wrongGuesses, wins, streak) => {
    save({ guesses: [answer], lastDateKey, streak: 4 });
    await open();
    for (const word of [...wrong.slice(0, wrongGuesses), ...(wins ? [answer] : [])]) {
      type(word);
      await wait(1700);
    }
    expect(saved()).toMatchObject({ lastDateKey: '2026-01-02', streak });
    expect(text('.daily-streak')).toBe(streak > 0 ? `${streak} day streak` : undefined);
  });
});
