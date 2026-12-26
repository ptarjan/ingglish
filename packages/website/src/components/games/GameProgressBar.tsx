import type { ReactNode } from 'react';
import type { GameSpeech } from './lib/useGameSpeech';
import { GameSoundToggle } from './lib/useGameSpeech';

interface GameProgressBarProps {
  /** Shown in a pill: the difficulty, or what the round is about. */
  badge: string;
  /** Rounds or questions reached, counting this one. */
  current: number;
  /** Whether the M key switches the sound; not where M can be typed in an answer. */
  hasMuteKey?: boolean;
  speech: GameSpeech;
  timer?: ReactNode;
  total: number;
}

/** The strip above a round: how far along the game is, and the sound switch. */
export function GameProgressBar({
  badge,
  current,
  hasMuteKey = false,
  speech,
  timer,
  total,
}: GameProgressBarProps) {
  return (
    <div className="game-progress">
      <span>
        {current} / {total}
      </span>
      <div className="game-progress-bar">
        <div className="game-progress-fill" style={{ width: `${(current / total) * 100}%` }} />
      </div>
      <span className="label-caps game-tier-badge">{badge}</span>
      {timer}
      <GameSoundToggle {...speech} hasMuteKey={hasMuteKey} />
    </div>
  );
}
