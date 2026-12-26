import type { OriginDetectiveQuestion } from '../../data/origin-detective-data';
import { pickQuiz } from '../../data/origin-detective-data';
import { getTierLabel, makeScoreLabel } from '../../games/game-utils';
import type { QuizDefinition } from './QuizGame';
import { questionRows, QuizGame } from './QuizGame';

const definition: QuizDefinition<OriginDetectiveQuestion> = {
  badge: getTierLabel,
  cardLabel: (q) => `Clue: ${q.spellingClue}`,
  explanation: (q) => q.explanation,
  getChoices: (q) => q.choices,
  getScoreLabel: makeScoreLabel({
    good: 'Great instincts for word origins!',
    great: 'True etymology detective!',
    low: 'English borrowed from everywhere!',
    ok: 'Word origins are fascinating but tricky!',
  }),
  incorrectMessage: (q) => (
    <>
      Not quite — it{'\u2019'}s <strong>{q.correctOrigin}</strong>
    </>
  ),
  intro: {
    buttonLabel: 'Start Quiz',
    description:
      'English borrowed words from many languages, and an odd spelling is often a clue to where a word came from. Can you guess the source?',
    rules: [
      'See a word and a clue about its spelling',
      'Guess whether it came from Germanic, French, Latin, or Greek',
      '10 rounds, from obvious to surprising',
    ],
    title: 'Origin Detective',
  },
  isCorrect: (choice, q) => choice === q.correctOrigin,
  pickItems: pickQuiz,
  prompt: (q) => <div className="quiz-word">{q.word}</div>,
  resultRows: questionRows((q) => q.word),
  resultsHeading: 'Case Closed!',
  scoreCard: {
    filename: 'origin-detective-score.png',
    footerUrl: 'ingglish.com/games/origin-detective',
    gameTitle: 'ORIGIN DETECTIVE',
  },
  speakFeedback: ({ score }, q) =>
    score === 1
      ? `Correct! ${q.explanation}`
      : `Not quite, it's ${q.correctOrigin}. ${q.explanation}`,
  speakQuestion: (q) => {
    const choiceList = q.choices.join(' ... ');
    return `${q.word} ... Clue: ${q.spellingClue} ... ${choiceList}`;
  },
};

function OriginDetective() {
  return <QuizGame definition={definition} />;
}

export default OriginDetective;
