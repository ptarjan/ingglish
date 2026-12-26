import type { ReactNode } from 'react';
import type { RoundData } from '../../challenge/render-score-card';
import type { GameRoundsConfig, RoundResult } from '../../games/useGameRounds';
import { useGameRounds } from '../../games/useGameRounds';
import { NextButton } from './AutoFocusButton';
import type { GameIntroText } from './GameIntro';
import { GameIntro } from './GameIntro';
import { GameProgressBar } from './GameProgressBar';
import type { ScoreCardText } from './GameResultActions';
import { GameResultActions } from './GameResultActions';
import { GameResults } from './GameResults';
import type { GameRoundBarRow } from './GameRoundBars';
import { GameRoundBars } from './GameRoundBars';

/** Everything that tells one multiple-choice game from another. */
export interface QuizDefinition<Q> extends GameRoundsConfig<Q, QuizAnswer> {
  /** Pill beside the progress bar: the difficulty, or what the question is about. */
  badge: (question: Q) => string;
  /** Small label above the prompt. */
  cardLabel: (question: Q) => string;
  /** Shown under the verdict after every answer. */
  explanation?: (question: Q) => ReactNode;
  getChoices: (question: Q) => readonly string[];
  getScoreLabel: (pct: number) => string;
  /** Verdict on a wrong answer. Defaults to "Not quite!". */
  incorrectMessage?: (question: Q) => ReactNode;
  intro: GameIntroText;
  isCorrect: (choice: string, question: Q) => boolean;
  /** Defaults to "New Quiz". */
  newGameLabel?: string;
  /** The element the question is about. */
  prompt: (question: Q, answered: boolean) => ReactNode;
  /** What a choice's button shows, when that is not the choice itself. */
  renderChoice?: (choice: string, question: Q) => ReactNode;
  /** The bars on the results screen and the score card. */
  resultRows: (
    results: RoundResult<Q, QuizAnswer>[],
    endedAt: number
  ) => (GameRoundBarRow & RoundData)[];
  /** Defaults to "Quiz Complete!". */
  resultsHeading?: string;
  scoreCard: ScoreCardText;
}

interface QuizAnswer {
  choice: string;
  /** 1 when right. */
  score: 0 | 1;
}

/** One results row per question, named by its word. */
export function questionRows<Q>(
  wordLabel: (question: Q) => string
): QuizDefinition<Q>['resultRows'] {
  return (results) =>
    results.map(({ answer, item, timeTaken }, i) => ({
      data: (
        <>
          <span className="quiz-round-word">{wordLabel(item)}</span>
          <span className="game-round-time">{timeTaken}s</span>
        </>
      ),
      label: `Q${i + 1}`,
      score: answer.score,
      timeTaken,
    }));
}

/** Plays a multiple-choice game: intro, one question at a time, then results. */
export function QuizGame<Q>({ definition }: { definition: QuizDefinition<Q> }): ReactNode {
  const game = useGameRounds(definition);
  const { answer, item: question } = game;

  if (game.phase === 'intro' || question === undefined) {
    return (
      <GameIntro
        {...definition.intro}
        onStart={() => {
          game.start(game.seed);
        }}
      />
    );
  }

  if (game.phase === 'results') {
    const rows = definition.resultRows(game.results, game.startedAt);
    return (
      <GameResults
        heading={definition.resultsHeading ?? 'Quiz Complete!'}
        score={`${game.results.filter((r) => r.answer.score === 1).length}/${game.results.length}`}
        scoreLabel={definition.getScoreLabel(game.overallPct)}
      >
        <GameRoundBars rows={rows} />
        <GameResultActions
          newGameLabel={definition.newGameLabel ?? 'New Quiz'}
          onStart={game.start}
          overallPct={game.overallPct}
          rounds={rows}
          scoreCard={definition.scoreCard}
          seed={game.seed}
        />
      </GameResults>
    );
  }

  const choices = definition.getChoices(question);
  const choose = (choice: string) => {
    game.submit({ choice, score: definition.isCorrect(choice, question) ? 1 : 0 });
  };
  const choiceClass = (choice: string) => {
    if (answer === undefined) {
      return 'quiz-choice';
    }
    if (definition.isCorrect(choice, question)) {
      return 'quiz-choice quiz-choice-correct';
    }
    return `quiz-choice quiz-choice-${choice === answer.choice ? 'incorrect' : 'dimmed'}`;
  };

  return (
    <div
      className="game-page"
      onKeyDown={(e) => {
        if (game.speech.handleMuteKey(e)) {
          return;
        }
        const choice = choices[Number.parseInt(e.key, 10) - 1];
        if (choice !== undefined) {
          choose(choice);
        } else if (answer !== undefined && e.key === 'Enter') {
          game.next();
        }
      }}
    >
      <GameProgressBar
        badge={definition.badge(question)}
        current={game.round + 1}
        speech={game.speech}
        total={game.items.length}
      />

      <div className="card game-card">
        <div className="label-caps game-card-label">{definition.cardLabel(question)}</div>
        {definition.prompt(question, answer !== undefined)}
      </div>

      <div className="quiz-choices">
        {choices.map((choice) => (
          <button
            className={choiceClass(choice)}
            disabled={answer !== undefined}
            key={choice}
            onClick={() => {
              choose(choice);
            }}
          >
            {definition.renderChoice?.(choice, question) ?? choice}
          </button>
        ))}
      </div>

      {answer !== undefined && (
        <div className="quiz-feedback">
          {answer.score === 1 ? (
            <div className="quiz-feedback-correct">Correct!</div>
          ) : (
            <div className="quiz-feedback-incorrect">
              {definition.incorrectMessage?.(question) ?? 'Not quite!'}
            </div>
          )}
          {definition.explanation && (
            <div className="quiz-explanation">{definition.explanation(question)}</div>
          )}
          <div className="game-actions">
            <NextButton isLast={game.isLast} onClick={game.next} />
          </div>
        </div>
      )}
    </div>
  );
}
