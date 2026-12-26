import { isCloseEnough } from '../../challenge/challenge-scoring';
import type { ReverseWord } from '../../data/reverse-spelling-data';
import { pickReverseSpelling } from '../../data/reverse-spelling-data';
import { makeScoreLabel } from '../../games/game-utils';
import '../../styles/reverse-spelling.css';
import type { TypedAnswerDefinition } from './TypedAnswerGame';
import { TypedAnswerGame } from './TypedAnswerGame';

const definition: TypedAnswerDefinition<ReverseWord, { score: number }> = {
  check: (input, { ingglish }) => ({ score: scoreAnswer(input, ingglish) }),
  // An answer has to be sent in to count
  checkExpired: () => ({ score: 0 }),
  getScoreLabel: makeScoreLabel({
    good: 'Great job! You know the rules well!',
    great: 'Amazing! You know Ingglish spelling inside-out!',
    low: 'Keep at it and the patterns will stick!',
    ok: 'Not bad! Phonetic spelling takes practice.',
  }),
  intro: {
    description:
      "Can you spell in Ingglish? You'll see an English word; type its Ingglish spelling. Close misspellings get half credit.",
    rules: [
      'See an English word',
      'Type its Ingglish spelling before time runs out',
      'An exact match gets full credit; a close one gets half',
    ],
    title: 'Reverse Spelling',
  },
  newGameLabel: 'New Words',
  pickItems: pickReverseSpelling,
  placeholder: 'Type the Ingglish spelling...',
  renderCard: (word) => (
    <div className="card game-card" style={{ textAlign: 'center' }}>
      <div className="label-caps game-card-label">Spell this word in Ingglish:</div>
      <div className="reverse-prompt-word">{word.english}</div>
    </div>
  ),
  renderFeedback: ({ score }, word, input) => (
    <div className="card reverse-feedback-comparison">
      <div className="reverse-feedback-item">
        <div className="reverse-feedback-label">Your answer</div>
        <div className={`reverse-feedback-word ${getFeedbackClass(score)}`}>
          {input.trim() || '—'}
        </div>
      </div>
      <div className="reverse-feedback-item">
        <div className="reverse-feedback-label">Correct</div>
        <div className="reverse-feedback-word">{word.ingglish}</div>
      </div>
    </div>
  ),
  roundLabel: (word) => word.english,
  scoreCard: {
    filename: 'ingglish-reverse-score.png',
    footerUrl: 'ingglish.com/games/reverse',
    gameTitle: 'INGGLISH REVERSE SPELLING',
  },
  speakFeedback: ({ score }) =>
    score === 1 ? 'Correct!' : 'Not quite. The correct spelling is shown on screen.',
  speakQuestion: (item) => `Spell this word in Ingglish: ${item.english}`,
};

function getFeedbackClass(score: number): string {
  if (score === 1) {
    return 'reverse-feedback-correct';
  }
  return score === 0.5 ? 'reverse-feedback-fuzzy' : 'reverse-feedback-incorrect';
}

function ReverseSpelling() {
  return <TypedAnswerGame definition={definition} />;
}

/**
 * Score the user's typed Ingglish against the expected translation.
 * exact = 1.0, close enough = 0.5, wrong = 0
 */
function scoreAnswer(userInput: string, expected: string): number {
  const actual = userInput.toLowerCase();
  const exp = expected.toLowerCase();
  if (actual === exp) {
    return 1;
  }
  return isCloseEnough(actual, exp) ? 0.5 : 0;
}

export default ReverseSpelling;
