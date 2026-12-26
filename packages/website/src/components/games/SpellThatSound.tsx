import type { SpellThatSoundQuestion } from '../../data/spell-that-sound-data';
import { pickQuiz } from '../../data/spell-that-sound-data';
import { getTierLabel, makeScoreLabel } from '../../games/game-utils';
import '../../styles/spelling-rule-quiz.css';
import type { QuizDefinition } from './QuizGame';
import { questionRows, QuizGame } from './QuizGame';

const definition: QuizDefinition<SpellThatSoundQuestion> = {
  badge: getTierLabel,
  cardLabel: (q) => `Fill in the ${q.soundDescription}`,
  explanation: (q) => q.explanation,
  getChoices: (q) => q.choices,
  getScoreLabel: makeScoreLabel({
    good: 'Great spelling instincts!',
    great: 'Spelling champion!',
    low: 'English has too many ways to spell the same sound!',
    ok: 'English spelling is tough. Nice work!',
  }),
  incorrectMessage: (q) => (
    <>
      Not quite — it{'\u2019'}s <strong>{q.correctSpelling}</strong>
    </>
  ),
  intro: {
    buttonLabel: 'Start Quiz',
    description:
      'English often has several ways to spell the same sound. Can you pick the right spelling for each word?',
    rules: [
      'See a word with letters missing, and the sound they make',
      'Pick the letters that complete the word',
      '10 rounds, from common spellings to tricky ones',
    ],
    title: 'Spell That Sound',
  },
  isCorrect: (choice, q) => choice === q.correctSpelling,
  pickItems: pickQuiz,
  prompt: (q, answered) => (
    <div className="quiz-word">
      {q.wordBefore}
      <span className="sr-highlight">{answered ? q.correctSpelling : '___'}</span>
      {q.wordAfter}
    </div>
  ),
  renderChoice: (choice, q) => (
    <>
      {q.wordBefore}
      <strong>{choice}</strong>
      {q.wordAfter}
    </>
  ),
  resultRows: questionRows((q) => `${q.wordBefore}_${q.wordAfter}`),
  scoreCard: {
    filename: 'spell-that-sound-score.png',
    footerUrl: 'ingglish.com/games/spell-that-sound',
    gameTitle: 'SPELL THAT SOUND',
  },
  speakFeedback: ({ score }, q) =>
    score === 1
      ? `Correct! ${q.explanation}`
      : `Not quite, it's ${q.correctSpelling}. ${q.explanation}`,
  speakQuestion: (q) => {
    const choiceList = q.choices.map((c) => `${q.wordBefore}${c}${q.wordAfter}`).join(' ... ');
    return `Fill in the ${q.soundDescription} ... ${q.wordBefore} blank ${q.wordAfter} ... ${choiceList}`;
  },
};

function SpellThatSound() {
  return <QuizGame definition={definition} />;
}

export default SpellThatSound;
