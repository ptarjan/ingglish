/**
 * @vitest-environment jsdom
 */

import { render, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { GameSoundToggle, useGameSpeech } from './useGameSpeech';

it('hides the sound button where speech is unsupported', () => {
  const { container } = render(
    <GameSoundToggle hasMuteKey={false} muted={false} supported={false} toggleMute={vi.fn()} />
  );
  expect(container.innerHTML).toBe('');
});

it('starts muted when storage is unavailable', () => {
  const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  const { result } = renderHook(() => useGameSpeech());
  expect(result.current.muted).toBe(true);
  getItem.mockRestore();
});
