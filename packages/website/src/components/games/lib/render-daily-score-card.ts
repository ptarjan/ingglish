/**
 * Canvas score card for the Ingglish Wordle Daily Challenge.
 * Renders the guess grid as colored tiles (green/yellow/gray),
 * attempt count, streak, and date.
 */

import type { LetterResult } from '../data/daily-challenge-data';
import { CARD_TEXT, createCard, drawText, roundRect } from './canvas-utils';

const W = 600;
const H = 420;
const TILE_COLORS: Record<LetterResult, string> = {
  absent: '#3a3a4c',
  correct: '#538d4e',
  present: '#b59f3b',
};
const TILE_EMOJI: Record<LetterResult, string> = { absent: '⬛', correct: '🟩', present: '🟨' };
const TILE_SIZE = 44;
const TILE_GAP = 6;

interface WordleScoreCardOptions {
  dateKey: string;
  guessResults: LetterResult[][]; // each row is 5 LetterResults
  streak: number;
  won: boolean;
}

/** Build the emoji grid string for text sharing. */
export function buildEmojiGrid(guessResults: LetterResult[][]): string {
  return guessResults.map((row) => row.map((r) => TILE_EMOJI[r]).join('')).join('\n');
}

export function renderDailyScoreCard(options: WordleScoreCardOptions): HTMLCanvasElement {
  const { dateKey, guessResults, streak, won } = options;
  const { canvas, ctx } = createCard(W, H);

  // Title
  drawText(ctx, 'INGGLISH WORDLE', W / 2, 36, '600 14px');

  // Date
  drawText(ctx, dateKey, W / 2, 56, '400 13px');

  // Attempt count
  const attemptText = won ? `${guessResults.length}/6` : 'X/6';
  drawText(ctx, attemptText, W / 2, 108, '700 48px', CARD_TEXT);

  // Grid of colored tiles
  const gridW = 5 * TILE_SIZE + 4 * TILE_GAP;
  const gridStartX = (W - gridW) / 2;
  const gridStartY = 130;

  for (const [row, results] of guessResults.entries()) {
    for (const [col, result] of results.entries()) {
      const x = gridStartX + col * (TILE_SIZE + TILE_GAP);
      const y = gridStartY + row * (TILE_SIZE + TILE_GAP);
      ctx.fillStyle = TILE_COLORS[result];
      roundRect(ctx, x, y, TILE_SIZE, TILE_SIZE, 4);
      ctx.fill();
    }
  }

  // Streak
  const streakY = gridStartY + guessResults.length * (TILE_SIZE + TILE_GAP) + 20;
  if (streak > 0) {
    drawText(ctx, `${streak} day streak`, W / 2, streakY, '600 16px', CARD_TEXT);
  }

  // Footer
  drawText(ctx, 'ingglish.com/games/daily', W / 2, H - 20, '400 13px');

  return canvas;
}
