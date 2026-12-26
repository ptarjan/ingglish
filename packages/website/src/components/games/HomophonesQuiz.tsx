import type { QuizQuestion } from '../../data/homophone-quiz-data';
import { pickQuiz } from '../../data/homophone-quiz-data';
import { getTierLabel, makeScoreLabel } from '../../games/game-utils';
import '../../styles/homophones-quiz.css';
import type { QuizDefinition } from './QuizGame';
import { questionRows, QuizGame } from './QuizGame';

const isCorrect = (choice: string, question: QuizQuestion) =>
  question.correctAnswers.some((a) => a.toLowerCase() === choice.toLowerCase());

const definition: QuizDefinition<QuizQuestion> = {
  badge: getTierLabel,
  cardLabel: () => 'What English word is this?',
  explanation: (q) => (
    <>
      <strong>{q.correctAnswers.join(', ')}</strong>{' '}
      {q.correctAnswers.length > 1 ? 'are all' : 'is'} spelled &ldquo;
      {q.ingglish}&rdquo; in Ingglish.
    </>
  ),
  getChoices: (q) => q.choices,
  getScoreLabel: makeScoreLabel({
    good: 'Great job! You understand Ingglish well!',
    great: 'Perfect ear! You know your homophones!',
    low: "Keep practicing. You'll get there!",
    ok: 'Not bad! Homophones are tricky.',
  }),
  intro: {
    buttonLabel: 'Start Quiz',
    description:
      'In Ingglish, words that sound the same are spelled the same. Can you tell which English word an Ingglish spelling stands for?',
    rules: [
      'See an Ingglish word',
      'Pick the English word it could be',
      '10 rounds, from easy to tricky',
    ],
    title: 'Homophones Quiz',
  },
  isCorrect,
  pickItems: pickQuiz,
  prompt: (q) => <div className="homophones-prompt">{q.ingglish}</div>,
  resultRows: questionRows((q) => q.ingglish),
  scoreCard: {
    filename: 'ingglish-homophones-score.png',
    footerUrl: 'ingglish.com/games/homophones',
    gameTitle: 'INGGLISH HOMOPHONES QUIZ',
  },
  speakFeedback: ({ score }, q) => {
    const answers = q.correctAnswers.join(', ');
    const verb = q.correctAnswers.length > 1 ? 'are all' : 'is';
    return score === 1
      ? `Correct! ${answers} ${verb} spelled the same in Ingglish.`
      : `Not quite! The answer is ${answers}.`;
  },
  speakQuestion: (q) => {
    const choiceList = q.choices.join(' ... ');
    return `What English word is this? ... ${q.correctAnswers[0]} ... ${choiceList}`;
  },
};

function HomophonesQuiz() {
  return <QuizGame definition={definition} />;
}

export default HomophonesQuiz;
