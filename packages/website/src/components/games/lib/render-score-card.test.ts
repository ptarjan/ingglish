/**
 * @vitest-environment jsdom
 */

import { expect, it, vi } from 'vitest';
import { renderScoreCard } from './render-score-card';

it.each(['80%', '30s', '1:15'])('writes the score %s as given', (score) => {
  const fillText = vi.fn();
  const methods = ['beginPath', 'closePath', 'fill', 'fillRect', 'lineTo', 'moveTo', 'stroke'];
  const context = {
    ...Object.fromEntries([...methods, 'quadraticCurveTo'].map((name) => [name, vi.fn()])),
    fillText,
  };
  const getContext = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue(context as unknown as null);

  renderScoreCard([{ score: 0.5, timeTaken: 10 }], score);

  expect(fillText.mock.calls.map(([text]) => text as string)).toEqual([
    'INGGLISH READING CHALLENGE',
    score,
    '1',
    '50%',
    '10s',
    'ingglish.com/games/reading',
  ]);
  getContext.mockRestore();
});
