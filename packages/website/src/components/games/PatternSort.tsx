import type { PatternSortRound } from '../../data/pattern-sort-data';
import { pickRounds } from '../../data/pattern-sort-data';
import { makeScoreLabel } from '../../games/game-utils';
import type { QuizDefinition } from './QuizGame';
import { QuizGame } from './QuizGame';

interface WordToSort {
  bucket: string;
  round: PatternSortRound;
  word: string;
}

const bucketName = (bucket: string, { round }: WordToSort) =>
  bucket === 'a' ? round.bucketA : round.bucketB;

const definition: QuizDefinition<WordToSort> = {
  badge: (q) => q.round.pattern,
  cardLabel: (q) => `Sort by the ${q.round.pattern} sound`,
  getChoices: () => ['a', 'b'],
  getScoreLabel: makeScoreLabel({
    good: 'Great pattern recognition!',
    great: 'Amazing sorting skills!',
    low: 'These patterns take practice!',
    ok: 'English sounds are tricky to sort!',
  }),
  incorrectMessage: (q) =>
    `Not quite — \u201C${q.word}\u201D belongs in ${bucketName(q.bucket, q)}`,
  intro: {
    description:
      'The same letters can make different sounds. Sort each word by how its letter pattern is pronounced.',
    rules: [
      "See a word that contains the round's letter pattern",
      'Pick the sound the pattern makes in that word',
      '3 rounds, each with a different pattern',
    ],
    title: 'Pattern Sort',
  },
  isCorrect: (choice, q) => choice === q.bucket,
  newGameLabel: 'New Words',
  pickItems: (seed) =>
    pickRounds(seed).flatMap((round) => round.words.map((word) => ({ ...word, round }))),
  prompt: (q) => <div className="quiz-word">{q.word}</div>,
  renderChoice: bucketName,
  // One row per pattern, timed from its first word until the player leaves its last
  resultRows: (results, endedAt) => {
    const rounds = [...new Set(results.map((r) => r.item.round))];
    return rounds.map((round, i) => {
      const words = results.filter((r) => r.item.round === round);
      const correct = words.filter((r) => r.answer.score === 1).length;
      const nextRound = results.find((r) => r.item.round === rounds[i + 1]);
      return {
        data: (
          <span className="game-round-pct">
            {correct}/{words.length}
          </span>
        ),
        label: round.pattern,
        score: correct / words.length,
        timeTaken: Math.round(((nextRound?.startedAt ?? endedAt) - words[0]!.startedAt) / 1000),
      };
    });
  },
  resultsHeading: 'All Sorted!',
  scoreCard: {
    filename: 'pattern-sort-score.png',
    footerUrl: 'ingglish.com/games/pattern-sort',
    gameTitle: 'PATTERN SORT',
  },
  speakFeedback: ({ score }, q) =>
    score === 1 ? 'Correct!' : `Not quite, ${q.word} belongs in ${bucketName(q.bucket, q)}`,
  speakQuestion: ({ round, word }) =>
    `Sort by the ${round.pattern} sound. ${word}. 1, ${round.bucketA}. 2, ${round.bucketB}.`,
};

function PatternSort() {
  return <QuizGame definition={definition} />;
}

export default PatternSort;
