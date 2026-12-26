import type React from 'react';
import { useCallback, useState } from 'react';
import { useSpeech } from '../../../hooks/useSpeech';
import { readSetting, writeSetting } from '../../../lib/storage';
import { SpeakerIcon, SpeakerMutedIcon } from '../../Icons';

const STORAGE_KEY = 'gameSpeechMuted';

export type GameSpeech = ReturnType<typeof useGameSpeech>;

/** Mute/unmute toggle button for game progress bars. */
export function GameSoundToggle({
  hasMuteKey,
  muted,
  supported,
  toggleMute,
}: Pick<GameSpeech, 'muted' | 'supported' | 'toggleMute'> & { hasMuteKey: boolean }) {
  if (!supported) {
    return null;
  }
  return (
    <button
      aria-label={muted ? 'Unmute' : 'Mute'}
      className="btn-reset game-sound-toggle"
      onClick={toggleMute}
      title={`Sound ${muted ? 'on' : 'off'}${hasMuteKey ? ' (m)' : ''}`}
    >
      {muted ? <SpeakerMutedIcon /> : <SpeakerIcon />}
    </button>
  );
}

/**
 * Wraps useSpeech with a mute toggle persisted to localStorage.
 * When muted, speak() is a no-op. Default: muted (off).
 */
export function useGameSpeech() {
  const [, speakRaw, stop, supported] = useSpeech();
  const [muted, setMuted] = useState(() => readSetting(STORAGE_KEY) !== '0');

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      writeSetting(STORAGE_KEY, next ? '1' : '0');
      if (next) {
        stop();
      }
      return next;
    });
  }, [stop]);

  const speak = useCallback(
    (text: string) => {
      if (!muted) {
        speakRaw(text);
      }
    },
    [muted, speakRaw]
  );

  /** Call from handleKeyDown to handle 'm' mute toggle. Returns true if handled. */
  const handleMuteKey = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'm' || e.key === 'M') {
        toggleMute();
        return true;
      }
      return false;
    },
    [toggleMute]
  );

  return { handleMuteKey, muted, speak, stop, supported, toggleMute };
}
