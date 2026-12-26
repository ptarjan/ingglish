import { AutoFocusButton } from './AutoFocusButton';
import type { RoundData } from './lib/render-score-card';
import { renderScoreCard } from './lib/render-score-card';
import { useGameShare } from './lib/useGameShare';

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
  rounds: RoundData[];
  /** The result as the card shows it, such as '80%' or '1:15'. */
  score: string;
  scoreCard: ScoreCardText;
  /** Seed of the game just played. */
  seed: number;
}

/** What to do with a finished game: replay it, start another, or share the score card. */
export function GameResultActions({
  newGameLabel,
  onStart,
  rounds,
  score,
  scoreCard: { filename, footerUrl, gameTitle },
  seed,
}: GameResultActionsProps) {
  const { copied, handleSave, handleShare } = useGameShare(
    () =>
      renderScoreCard(
        rounds.map((round) => ({ score: round.score, timeTaken: round.timeTaken })),
        score,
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
