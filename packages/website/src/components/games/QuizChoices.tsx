import type { ReactNode } from 'react';

interface QuizChoicesProps<C extends string> {
  /** Whether an answer has been selected. */
  answered: boolean;
  /** List of choice strings to display. */
  choices: readonly C[];
  /** Function to determine if a choice is a correct answer. */
  isCorrectAnswer: (choice: C) => boolean;
  /** Called when a choice is clicked. */
  onChoiceClick: (choice: C) => void;
  /** Optional custom render function for choice content. */
  renderContent?: (choice: C) => ReactNode;
  /** The currently selected choice (null if unanswered). */
  selectedChoice: C | null;
}

/** Reusable multiple-choice buttons for quiz games. */
export function QuizChoices<C extends string>({
  answered,
  choices,
  isCorrectAnswer,
  onChoiceClick,
  renderContent,
  selectedChoice,
}: QuizChoicesProps<C>): ReactNode {
  return (
    <div className="quiz-choices">
      {choices.map((choice) => {
        let className = 'quiz-choice';
        if (answered) {
          if (isCorrectAnswer(choice)) {
            className += ' quiz-choice-correct';
          } else if (choice === selectedChoice) {
            className += ' quiz-choice-incorrect';
          } else {
            className += ' quiz-choice-dimmed';
          }
        }
        return (
          <button
            className={className}
            disabled={answered}
            key={choice}
            onClick={() => {
              onChoiceClick(choice);
            }}
          >
            {renderContent ? renderContent(choice) : choice}
          </button>
        );
      })}
    </div>
  );
}
