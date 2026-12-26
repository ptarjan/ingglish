import type { ReactNode } from 'react';
import { getTierLabel } from '../../games/game-utils';
import type { QuizGameConfig } from '../../hooks/useQuizGame';
import { useQuizGame } from '../../hooks/useQuizGame';
import type { GameIntroText } from './GameIntro';
import { GameIntro } from './GameIntro';
import { GameProgressBar } from './GameProgressBar';
import { QuizChoices } from './QuizChoices';
import { QuizFeedback } from './QuizFeedback';
import { QuizResults } from './QuizResults';

/** Everything that tells one multiple-choice game from another. */
export interface QuizDefinition<Q> extends QuizGameConfig<Q> {
  /** Small label above the prompt. */
  cardLabel: (question: Q) => string;
  /** Shown under the verdict after every answer. */
  explanation: (question: Q) => ReactNode;
  getScoreLabel: (pct: number) => string;
  /** Verdict on a wrong answer. Defaults to "Not quite!". */
  incorrectMessage?: (question: Q) => ReactNode;
  intro: GameIntroText;
  /** The element the question is about. */
  prompt: (question: Q, answered: boolean) => ReactNode;
  /** What a choice's button shows, when that is not the choice itself. */
  renderChoice?: (choice: string, question: Q) => ReactNode;
  /** Defaults to "Quiz Complete!". */
  resultsHeading?: string;
  /** How the results list names a question. */
  wordLabel: (question: Q) => string;
}

/** Plays a multiple-choice game: intro, one question at a time, then results. */
export function QuizGame<Q extends { tier: 1 | 2 | 3 }>({
  definition,
}: {
  definition: QuizDefinition<Q>;
}): ReactNode {
  const game = useQuizGame<Q>(definition);
  const { renderChoice } = definition;
  const question = game.currentQuestion;

  if (game.phase === 'intro' || !question) {
    return (
      <div className="game-page">
        <GameIntro {...definition.intro} onStart={game.handleStart} startRef={game.startRef} />
      </div>
    );
  }

  if (game.phase === 'results') {
    return (
      <QuizResults
        game={game}
        getScoreLabel={definition.getScoreLabel}
        heading={definition.resultsHeading}
        renderWordLabel={definition.wordLabel}
      />
    );
  }

  return (
    <div className="game-page" onKeyDown={game.handleKeyDown}>
      <GameProgressBar
        current={game.round + 1}
        muted={game.speech.muted}
        onToggleMute={game.speech.toggleMute}
        supported={game.speech.supported}
        tierLabel={getTierLabel(question.tier)}
        total={game.questions.length}
      />

      <div className="card game-card">
        <div className="label-caps game-card-label">{definition.cardLabel(question)}</div>
        {definition.prompt(question, game.answered)}
      </div>

      <QuizChoices
        answered={game.answered}
        choices={definition.getChoices(question)}
        isCorrectAnswer={(choice) => definition.isCorrect(choice, question)}
        onChoiceClick={game.handleChoiceClick}
        renderContent={renderChoice && ((choice) => renderChoice(choice, question))}
        selectedChoice={game.selectedChoice}
      />

      {game.selectedChoice !== null && (
        <QuizFeedback
          correct={definition.isCorrect(game.selectedChoice, question)}
          explanation={definition.explanation(question)}
          incorrectMessage={definition.incorrectMessage?.(question)}
          isLast={game.round + 1 >= game.questions.length}
          nextRef={game.nextRef}
          onNext={game.handleNext}
        />
      )}
    </div>
  );
}
