import type { ReactNode } from 'react';
import { getTierLabel } from '../../games/game-utils';
import type { TimedInputGameConfig } from '../../hooks/useTimedInputGame';
import { useTimedInputGame } from '../../hooks/useTimedInputGame';
import type { GameIntroText } from './GameIntro';
import { GameIntro } from './GameIntro';
import { GameProgressBar } from './GameProgressBar';
import { GameResultActions } from './GameResultActions';
import { GameResults } from './GameResults';
import { GameRoundBars } from './GameRoundBars';

type Tier = 1 | 2 | 3;

/** Seconds allowed per round. */
const TIER_TIME_LIMITS: Record<Tier, number> = { 1: 30, 2: 25, 3: 20 };

const getTier = (item: { tier: Tier }) => item.tier;

/** Everything that tells one typed-answer game from another. */
export interface TypedAnswerDefinition<Item, Feedback> extends Omit<
  TimedInputGameConfig<Item, Feedback>,
  'getTier' | 'tierTimeLimits'
> {
  getScoreLabel: (pct: number) => string;
  intro: GameIntroText;
  newGameLabel: string;
  placeholder: string;
  /** The card asking the player to type something. */
  renderCard: (item: Item) => ReactNode;
  /** The card shown once the answer is checked or time runs out. */
  renderFeedback: (feedback: Feedback, item: Item, input: string) => ReactNode;
  /** How the results list names a round. */
  roundLabel: (item: Item, index: number) => string;
}

/** Plays a typed-answer game against the clock: intro, one item at a time, then results. */
export function TypedAnswerGame<Item extends { tier: Tier }, Feedback>({
  definition,
  disabled,
}: {
  definition: TypedAnswerDefinition<Item, Feedback>;
  /** Holds the start button while the game's data loads. */
  disabled?: boolean;
}): ReactNode {
  const game = useTimedInputGame<Item, Feedback>({
    ...definition,
    getTier,
    tierTimeLimits: TIER_TIME_LIMITS,
  });
  const { currentFeedback, currentItem } = game;
  const tryAgain = () => {
    game.startGame(game.seed);
  };

  if (game.phase === 'intro' || !currentItem) {
    return (
      <div className="game-page">
        <GameIntro
          {...definition.intro}
          disabled={disabled}
          onStart={tryAgain}
          startRef={game.startRef}
        />
      </div>
    );
  }

  if (game.phase === 'results') {
    return (
      <GameResults
        heading="Challenge Complete!"
        score={`${game.overallPct}%`}
        scoreLabel={definition.getScoreLabel(game.overallPct)}
      >
        <GameRoundBars
          rows={game.results.map((r, i) => {
            const pct = Math.round(definition.getScoreValue(r.feedback) * 100);
            return {
              data: <span className="game-round-pct">{pct}%</span>,
              fillPct: pct,
              label: definition.roundLabel(r.item, i),
              time: r.timeTaken,
            };
          })}
        />

        <GameResultActions
          copied={game.copied}
          newGameLabel={definition.newGameLabel}
          onNewGame={() => {
            game.startGame(Date.now());
          }}
          onSave={game.handleSave}
          onShare={game.handleShare}
          onTryAgain={tryAgain}
          shareRef={game.shareRef}
        />
      </GameResults>
    );
  }

  return (
    <div className="game-page">
      <GameProgressBar
        current={game.round + 1}
        muted={game.speech.muted}
        onToggleMute={game.speech.toggleMute}
        supported={game.speech.supported}
        tierLabel={getTierLabel(currentItem.tier)}
        timer={
          currentFeedback === null ? (
            <span className={`game-timer${game.timeLeft <= 5 ? ' game-timer-warning' : ''}`}>
              {game.timeLeft}s
            </span>
          ) : undefined
        }
        total={game.items.length}
      />

      {definition.renderCard(currentItem)}

      <div className="game-input-area">
        <input
          className="game-input"
          disabled={currentFeedback !== null}
          onChange={(e) => {
            game.setInput(e.target.value);
          }}
          onKeyDown={game.handleKeyDown}
          placeholder={definition.placeholder}
          ref={game.inputRef}
          type="text"
          value={game.input}
        />
      </div>

      <div className="game-actions">
        {currentFeedback === null ? (
          <button className="btn-primary" disabled={!game.input.trim()} onClick={game.handleSubmit}>
            Check
          </button>
        ) : (
          <button className="btn-primary" onClick={game.handleNext} ref={game.nextRef}>
            {game.round + 1 >= game.items.length ? 'See Results' : 'Next'}
          </button>
        )}
      </div>

      {currentFeedback !== null &&
        definition.renderFeedback(currentFeedback, currentItem, game.input)}
    </div>
  );
}
