import type { ReactNode } from 'react';
import { useEffect, useEffectEvent, useState } from 'react';
import type { Tier } from '../../games/game-utils';
import { getTierLabel } from '../../games/game-utils';
import type { GameRoundsConfig } from '../../games/useGameRounds';
import { useGameRounds } from '../../games/useGameRounds';
import { AnswerInput } from './AnswerInput';
import { NextButton } from './AutoFocusButton';
import type { GameIntroText } from './GameIntro';
import { GameIntro } from './GameIntro';
import { GameProgressBar } from './GameProgressBar';
import type { ScoreCardText } from './GameResultActions';
import { GameResultActions } from './GameResultActions';
import { GameResults } from './GameResults';
import { GameRoundBars } from './GameRoundBars';

/** Seconds allowed per round. */
const TIME_LIMITS: Record<Tier, number> = { 1: 30, 2: 25, 3: 20 };

/** Everything that tells one typed-answer game from another. */
export interface TypedAnswerDefinition<
  Item,
  Feedback extends { score: number },
> extends GameRoundsConfig<Item, Feedback> {
  /** Marks an answer, from 0 to 1. */
  check: (input: string, item: Item) => Feedback;
  /** Marks whatever was typed when time ran out. Defaults to `check`. */
  checkExpired?: (input: string, item: Item) => Feedback;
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
  scoreCard: ScoreCardText;
}

/** Plays a typed-answer game against the clock: intro, one item at a time, then results. */
export function TypedAnswerGame<Item extends { tier: Tier }, Feedback extends { score: number }>({
  definition,
  disabled,
}: {
  definition: TypedAnswerDefinition<Item, Feedback>;
  /** Holds the start button while the game's data loads. */
  disabled?: boolean;
}): ReactNode {
  const { check, checkExpired = check } = definition;
  const game = useGameRounds(definition);
  const [input, setInput] = useState('');
  const { answer: feedback, item } = game;

  const start = (seed: number) => {
    setInput('');
    game.start(seed);
  };

  if (game.phase === 'intro' || item === undefined) {
    return (
      <GameIntro
        {...definition.intro}
        disabled={disabled}
        onStart={() => {
          start(game.seed);
        }}
      />
    );
  }

  if (game.phase === 'results') {
    const rows = game.results.map(({ answer: { score }, item: played, timeTaken }, i) => ({
      data: (
        <>
          <span className="game-round-pct">{Math.round(score * 100)}%</span>
          <span className="game-round-time">{timeTaken}s</span>
        </>
      ),
      label: definition.roundLabel(played, i),
      score,
      timeTaken,
    }));
    return (
      <GameResults
        heading="Challenge Complete!"
        score={`${game.overallPct}%`}
        scoreLabel={definition.getScoreLabel(game.overallPct)}
      >
        <GameRoundBars rows={rows} />
        <GameResultActions
          newGameLabel={definition.newGameLabel}
          onStart={start}
          overallPct={game.overallPct}
          rounds={rows}
          scoreCard={definition.scoreCard}
          seed={game.seed}
        />
      </GameResults>
    );
  }

  const timeLimit = TIME_LIMITS[item.tier];
  const typed = input.trim();
  const submit = () => {
    if (typed) {
      game.submit(check(typed, item));
    }
  };

  return (
    <div className="game-page">
      <GameProgressBar
        badge={getTierLabel(item)}
        current={game.round + 1}
        speech={game.speech}
        timer={
          feedback === undefined && (
            <Countdown
              onExpire={() => {
                game.submit(checkExpired(typed, item), timeLimit);
              }}
              seconds={timeLimit}
            />
          )
        }
        total={game.items.length}
      />

      {definition.renderCard(item)}

      <AnswerInput
        answered={feedback !== undefined}
        onChange={setInput}
        onEnter={submit}
        placeholder={definition.placeholder}
        speech={game.speech}
        value={input}
      />

      <div className="game-actions">
        {feedback === undefined ? (
          <button className="btn-primary" disabled={!typed} onClick={submit}>
            Check
          </button>
        ) : (
          <NextButton
            isLast={game.isLast}
            onClick={() => {
              setInput('');
              game.next();
            }}
          />
        )}
      </div>

      {feedback !== undefined && definition.renderFeedback(feedback, item, input)}
    </div>
  );
}

/** Counts down to zero once, then says so. */
function Countdown({ onExpire, seconds }: { onExpire: () => void; seconds: number }) {
  const [timeLeft, setTimeLeft] = useState(seconds);
  const expire = useEffectEvent(onExpire);
  useEffect(() => {
    const id = setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => {
      clearInterval(id);
    };
  }, []);
  useEffect(() => {
    if (timeLeft === 0) {
      expire();
    }
  }, [timeLeft]);
  return (
    <span className={`game-timer${timeLeft <= 5 ? ' game-timer-warning' : ''}`}>{timeLeft}s</span>
  );
}
