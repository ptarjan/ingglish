import type { RoundData } from '../../challenge/render-score-card';
import { renderScoreCard } from '../../challenge/render-score-card';
import { useGameShare } from '../../games/useGameShare';
import { AutoFocusButton } from './AutoFocusButton';

/** The fixed text on a game's score card, and the name of the saved picture. */
export interface ScoreCardText {
  filename: string;
  footerUrl: string;
  gameTitle: string;
}

interface GameResultActionsProps {
  newGameLabel: string;
  /** Starts a game from a seed: this one again, or a new one. */
  onStart: (seed: number) => void;
  overallPct: number;
  rounds: RoundData[];
  scoreCard: ScoreCardText;
  /** Seed of the game just played. */
  seed: number;
}

/** What to do with a finished game: replay it, start another, or share the score card. */
export function GameResultActions({
  newGameLabel,
  onStart,
  overallPct,
  rounds,
  scoreCard: { filename, footerUrl, gameTitle },
  seed,
}: GameResultActionsProps) {
  const { copied, handleSave, handleShare } = useGameShare(
    () =>
      renderScoreCard(
        rounds.map(({ score, timeTaken }) => ({ score, timeTaken })),
        overallPct,
        { footerUrl, gameTitle }
      ),
    filename
  );
  return (
    <div className="game-result-actions">
      <button
        className="btn-secondary"
        onClick={() => {
          onStart(seed);
        }}
      >
        Try Again
      </button>
      <button
        className="btn-secondary"
        onClick={() => {
          onStart(Date.now());
        }}
      >
        {newGameLabel}
      </button>
      <AutoFocusButton
        className={`btn-primary ${copied ? 'btn-copied' : ''}`}
        onClick={handleShare}
      >
        {copied ? 'Copied!' : 'Share Result'}
      </AutoFocusButton>
      <button className="btn-secondary" onClick={handleSave}>
        Save Image
      </button>
    </div>
  );
}
