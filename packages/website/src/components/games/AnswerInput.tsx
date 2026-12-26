import { useEffect, useRef } from 'react';
import type { GameSpeech } from '../../hooks/useGameSpeech';

/** The box a typed answer goes in. Takes focus each time it opens for an answer. */
export function AnswerInput({
  answered,
  onChange,
  onEnter,
  placeholder,
  speech,
  value,
}: {
  answered: boolean;
  onChange: (value: string) => void;
  onEnter: () => void;
  placeholder: string;
  speech: GameSpeech;
  value: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!answered) {
      ref.current?.focus();
    }
  }, [answered]);
  return (
    <div className="game-input-area">
      <input
        className="game-input"
        disabled={answered}
        onChange={(e) => {
          onChange(e.target.value);
        }}
        onKeyDown={(e) => {
          if (!speech.handleMuteKey(e) && e.key === 'Enter') {
            onEnter();
          }
        }}
        placeholder={placeholder}
        ref={ref}
        type="text"
        value={value}
      />
    </div>
  );
}
