import type { RuleOrExceptionQuestion } from '../../data/rule-or-exception-data';
import { pickQuiz } from '../../data/rule-or-exception-data';
import { getTierLabel, makeScoreLabel } from '../../games/game-utils';
import type { QuizDefinition } from './QuizGame';
import { questionRows, QuizGame } from './QuizGame';

const definition: QuizDefinition<RuleOrExceptionQuestion> = {
  badge: getTierLabel,
  cardLabel: (q) => `Rule: ${q.rule}`,
  explanation: (q) => q.explanation,
  getChoices: () => ['false', 'true'],
  getScoreLabel: makeScoreLabel({
    good: 'Great instincts for English patterns!',
    great: 'You really know your spelling rules!',
    low: 'English spelling is full of surprises!',
    ok: 'English has a lot of exceptions. Nice effort!',
  }),
  incorrectMessage: (q) =>
    `Not quite: ${q.isException ? 'it breaks the rule.' : 'it follows the rule.'}`,
  intro: {
    buttonLabel: 'Start Quiz',
    description:
      'English spelling has rules, and lots of words that break them. Can you tell which is which?',
    rules: [
      'See a word and a spelling rule',
      'Decide whether the word follows the rule or breaks it',
      '10 rounds, from obvious to tricky',
    ],
    title: 'Rule or Exception?',
  },
  isCorrect: (choice, q) => (choice === 'true') === q.isException,
  pickItems: pickQuiz,
  prompt: (q) => <div className="quiz-word">{q.word}</div>,
  renderChoice: (choice) => (choice === 'true' ? 'Exception!' : 'Follows Rule'),
  resultRows: questionRows((q) => q.word),
  scoreCard: {
    filename: 'rule-or-exception-score.png',
    footerUrl: 'ingglish.com/games/rule-or-exception',
    gameTitle: 'RULE OR EXCEPTION?',
  },
  speakFeedback: ({ score }, q) =>
    score === 1
      ? `Correct! ${q.explanation}`
      : `Not quite, ${q.isException ? 'it breaks the rule' : 'it follows the rule'}. ${q.explanation}`,
  speakQuestion: (q) => `${q.word} ... Rule: ${q.rule} ... Follows Rule ... or Exception.`,
};

function RuleOrException() {
  return <QuizGame definition={definition} />;
}

export default RuleOrException;
