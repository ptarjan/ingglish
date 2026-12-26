/**
 * @vitest-environment jsdom
 */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { loadLangDict } from 'ingglish';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { pickMatchPairs } from '../../data/speed-match-data';
import SpeedMatch from './SpeedMatch';

const { renderScoreCard, speak } = vi.hoisted(() => ({ renderScoreCard: vi.fn(), speak: vi.fn() }));

vi.mock('../../hooks/useSpeech', () => {
  const stop = vi.fn();
  return { useSpeech: () => [false, speak, stop, true] };
});
vi.mock('../../challenge/render-score-card', () => ({ renderScoreCard }));
vi.mock('../../games/share-helpers', () => ({ downloadCanvas: vi.fn() }));

const SEED = 1_000_003;
const STORAGE_KEY = 'ingglish-games-speedmatch';

beforeAll(() => loadLangDict('en'), 60_000);

beforeEach(() => {
  vi.useFakeTimers({ now: SEED });
  localStorage.setItem('gameSpeechMuted', '0');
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
const wait = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
const click = (side: 'left' | 'right', word: string) => {
  const column = document.querySelectorAll('.speed-match-column')[side === 'left' ? 0 : 1]!;
  fireEvent.click([...column.children].find((el) => el.textContent === word)!);
};

/** Plays three rounds of `seconds` each, starting pairs from alternate columns. */
async function playRounds(seconds: number, clocks: string[]) {
  for (const [round, clock] of clocks.entries()) {
    const pairs = pickMatchPairs(SEED, round);
    expect(text('.speed-match-header > span')).toBe(`Round ${round + 1} / 3`);
    await wait(seconds * 1000);
    expect(text('.speed-match-timer')).toBe(clock);
    for (const [i, { english, ingglish }] of pairs.entries()) {
      expect(text('.speed-match-header > span:last-child')).toBe(`${i} / 6`);
      const clicks = [
        () => {
          click('left', ingglish);
        },
        () => {
          click('right', english);
        },
      ];
      for (const doClick of i % 2 === 0 ? clicks : clicks.toReversed()) {
        doClick();
      }
    }
  }
  await wait();
}

it('plays three rounds to the results and saves a record', async () => {
  render(<SpeedMatch />);
  await wait();
  expect(document.activeElement).toBe(button('Start Game'));
  fireEvent.click(button('Start Game'));
  await playRounds(10, ['10s', '20s', '30s']);

  expect(text('h2')).toBe('All Matched!');
  expect(text('.game-overall-score')).toBe('30s');
  expect(text('.speed-match-record')).toBe('New Record!');
  expect(texts('.game-round-row')).toEqual(['Round 110s', 'Round 210s', 'Round 310s']);
  expect(speak).toHaveBeenLastCalledWith('All matched! Total time: 30s');
  expect(document.activeElement).toBe(button('Share Result'));
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual({ bestTime: 30 });

  fireEvent.click(button('Save Image'));
  expect(renderScoreCard).toHaveBeenCalledWith(
    [10, 10, 10].map((timeTaken) => ({ score: 1 - 10 / 60, timeTaken })),
    30,
    { footerUrl: 'ingglish.com/games/speedmatch', gameTitle: 'INGGLISH SPEED MATCH' }
  );

  fireEvent.click(button('Try Again'));
  await playRounds(25, ['25s', '50s', '1:15']);
  expect(text('.game-overall-score')).toBe('1:15');
  expect(text('.speed-match-record')).toBeUndefined();
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual({ bestTime: 30 });

  fireEvent.click(button('New Words'));
  expect(text('.speed-match-header > span')).toBe('Round 1 / 3');
});

it('shows the best time before the game', () => {
  localStorage.setItem(STORAGE_KEY, '{"bestTime":61}');
  render(<SpeedMatch />);
  expect(screen.getByText('Best total time: 1:01')).toBeTruthy();
});

it('moves the selection within a column and shakes a wrong pair', async () => {
  render(<SpeedMatch />);
  fireEvent.click(button('Start Game'));
  const [first, second, third] = pickMatchPairs(SEED, 0);
  click('left', first!.ingglish);
  click('left', second!.ingglish);
  expect(texts('.speed-match-word-selected')).toEqual([second!.ingglish]);

  click('right', first!.english);
  expect(texts('.speed-match-word-selected')).toEqual([]);
  expect(texts('.speed-match-word-wrong')).toEqual([second!.ingglish, first!.english]);
  click('left', third!.ingglish);
  expect(texts('.speed-match-word-selected')).toEqual([]);

  await wait(300);
  expect(texts('.speed-match-word-wrong')).toEqual([]);
  click('right', second!.english);
  click('left', second!.ingglish);
  expect(texts('.speed-match-word-matched')).toEqual([second!.ingglish, second!.english]);
});
