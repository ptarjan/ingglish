import type { SpellingRuleQuestion } from '../../data/spelling-rule-quiz-data';
import { pickQuiz } from '../../data/spelling-rule-quiz-data';
import { getTierLabel, makeScoreLabel } from '../../games/game-utils';
import '../../styles/spelling-rule-quiz.css';
import type { QuizDefinition } from './QuizGame';
import { questionRows, QuizGame } from './QuizGame';

/**
 * Renders a word with a specific pattern highlighted.
 * Handles patterns like "a_e" (split digraph) where the underscore represents
 * the consonant(s) between the vowel and silent e.
 */
function HighlightedWord({
  pattern,
  patternStart,
  word,
}: {
  pattern: string;
  patternStart: number;
  word: string;
}) {
  // Handle split digraph patterns like "a_e", "i_e", "o_e", "u_e"
  const splitMatch = /^._(.+)$/.exec(pattern);
  if (splitMatch) {
    const lastChars = splitMatch[1]!;
    const endIndex = word.length;
    const lastLen = lastChars.length;
    return (
      <div className="quiz-word">
        {patternStart > 0 && word.slice(0, patternStart)}
        <span className="sr-highlight">{word[patternStart]}</span>
        {word.slice(patternStart + 1, endIndex - lastLen)}
        <span className="sr-highlight">{word.slice(endIndex - lastLen)}</span>
      </div>
    );
  }

  const before = word.slice(0, patternStart);
  const highlighted = word.slice(patternStart, patternStart + pattern.length);
  const after = word.slice(patternStart + pattern.length);
  return (
    <div className="quiz-word">
      {before}
      <span className="sr-highlight">{highlighted}</span>
      {after}
    </div>
  );
}

const definition: QuizDefinition<SpellingRuleQuestion> = {
  badge: getTierLabel,
  cardLabel: () => 'What sound does the highlighted pattern make?',
  explanation: (q) => q.explanation,
  getChoices: (q) => q.choices,
  getScoreLabel: makeScoreLabel({
    good: 'Great job! English spelling is tricky but you handle it well.',
    great: 'Amazing! You really know English spelling rules!',
    low: 'English spelling is wild. Keep practicing!',
    ok: 'Not bad! English spelling trips up even native speakers.',
  }),
  incorrectMessage: (q) => `Not quite — it's ${q.correctSound}`,
  intro: {
    buttonLabel: 'Start Quiz',
    description:
      'In English, the same letters can make different sounds, depending on where the word came from and the letters around them. Can you predict the sound?',
    rules: [
      'See a word with some letters highlighted',
      'Pick the sound those letters make in this word',
      '10 rounds, from common rules to tricky exceptions',
    ],
    title: 'Spelling Rule Quiz',
  },
  isCorrect: (choice, q) => choice === q.correctSound,
  pickItems: pickQuiz,
  prompt: (q) => (
    <HighlightedWord pattern={q.pattern} patternStart={q.patternStart} word={q.word} />
  ),
  resultRows: questionRows((q) => q.word),
  scoreCard: {
    filename: 'spelling-rule-quiz-score.png',
    footerUrl: 'ingglish.com/games/spelling-rules',
    gameTitle: 'ENGLISH SPELLING RULE QUIZ',
  },
  speakFeedback: ({ score }, q) =>
    score === 1
      ? `Correct! ${q.explanation}`
      : `Not quite, it's ${q.correctSound}. ${q.explanation}`,
  speakQuestion: (q) => {
    const choiceList = q.choices.join(' ... ');
    return `What sound does the highlighted pattern make in ... ${q.word}? ... ${choiceList}`;
  },
};

function SpellingRuleQuiz() {
  return <QuizGame definition={definition} />;
}

export default SpellingRuleQuiz;
