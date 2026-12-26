import type { ReactNode } from 'react';
import { AutoFocusButton } from './AutoFocusButton';

/** The parts of an intro that are fixed text, set per game. */
export interface GameIntroText {
  /** Label for the start button. Defaults to "Start Game". */
  buttonLabel?: string;
  description: string;
  rules: string[];
  title: string;
}

interface GameIntroProps extends GameIntroText {
  /** Shown between the rules and the start button. */
  children?: ReactNode;
  /** Holds the start button, e.g. while data loads. */
  disabled?: boolean;
  onStart: () => void;
}

/** The screen a game opens on. */
export function GameIntro({
  buttonLabel = 'Start Game',
  children,
  description,
  disabled,
  onStart,
  rules,
  title,
}: GameIntroProps) {
  return (
    <div className="game-page">
      <div className="game-intro">
        <h2>{title}</h2>
        <p>{description}</p>
        <ol className="card game-rules">
          {rules.map((rule, i) => (
            <li key={i}>{rule}</li>
          ))}
        </ol>
        {children}
        <AutoFocusButton disabled={disabled} onClick={onStart}>
          {buttonLabel}
        </AutoFocusButton>
      </div>
    </div>
  );
}
