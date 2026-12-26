import { useEffect, useState } from 'react';
import { loadReverseDictionary } from '@ingglish/dictionary';
import type { SentenceScore } from '../../challenge/challenge-scoring';
import { scoreSentence } from '../../challenge/challenge-scoring';
import type { ChallengeSentence } from '../../data/challenge-data';
import { pickChallenge } from '../../data/challenge-data';
import { makeScoreLabel } from '../../games/game-utils';
import type { TypedAnswerDefinition } from './TypedAnswerGame';
import { TypedAnswerGame } from './TypedAnswerGame';

const getIngglishText = (sentence: ChallengeSentence): string =>
  sentence.tokens.map((t) => t.translated).join('');

const definition: TypedAnswerDefinition<ChallengeSentence, SentenceScore> = {
  getScoreLabel: makeScoreLabel({
    good: 'Great job! You picked it up quickly!',
    great: 'Amazing! You read Ingglish like a pro!',
    low: "Keep practicing. You'll get the hang of it!",
    ok: 'Not bad! Ingglish takes a little practice.',
  }),
  getScoreValue: (feedback) => feedback.score,
  intro: {
    buttonLabel: 'Start Challenge',
    description:
      'Ingglish claims you can learn to read it in 5 minutes. Test that claim: read 10 sentences written in Ingglish and type each one in English.',
    rules: [
      'Read the Ingglish sentence',
      'Type it in English before time runs out',
      'Each word is scored on its own, and homophones count as correct',
    ],
    title: 'Reading Challenge',
  },
  newGameLabel: 'New Sentences',
  pickItems: pickChallenge,
  placeholder: 'Type the English here...',
  renderCard: (sentence) => (
    <div className="card game-card">
      <div className="label-caps game-card-label">Read this Ingglish sentence:</div>
      <div className="game-card-text">{getIngglishText(sentence)}</div>
    </div>
  ),
  renderFeedback: (feedback) => (
    <div className="card game-feedback">
      <div className="game-feedback-score">
        {feedback.correct} / {feedback.total} words correct
      </div>
      <div className="challenge-feedback-words">
        {feedback.words.map((w, i) => (
          <span className="challenge-word" key={i}>
            <span className="challenge-word-ingglish">{w.ingglish}</span>
            <span
              className={`challenge-word-result ${w.correct ? (w.fuzzy === true ? 'challenge-word-fuzzy' : 'challenge-word-correct') : 'challenge-word-incorrect'}`}
            >
              {w.actual || '—'}
            </span>
            {(w.fuzzy === true || !w.correct) && (
              <span className="challenge-word-expected">{w.expected}</span>
            )}
          </span>
        ))}
      </div>
    </div>
  ),
  roundLabel: (_sentence, i) => `Round ${i + 1}`,
  scoreCard: {
    filename: 'ingglish-reading-score.png',
    footerUrl: 'ingglish.com/games/reading',
    gameTitle: 'INGGLISH READING CHALLENGE',
  },
  scoreInput: (input, item) => scoreSentence(item.tokens, input),
  scoreOnExpiry: (input, item) => scoreSentence(item.tokens, input || ''),
  speakFeedback: (feedback) => `${feedback.correct} of ${feedback.total} words correct`,
  speakQuestion: (item) => item.english,
};

function ReadingChallenge() {
  const [reverseDictReady, setReverseDictReady] = useState(false);

  // Load reverse dictionary on mount (needed for homophone scoring)
  useEffect(() => {
    void loadReverseDictionary().then(() => {
      setReverseDictReady(true);
    });
  }, []);

  return <TypedAnswerGame definition={definition} disabled={!reverseDictReady} />;
}

export default ReadingChallenge;
