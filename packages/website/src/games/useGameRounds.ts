import { useEffect, useState } from 'react';
import type { GameSpeech } from '../hooks/useGameSpeech';
import { useGameSpeech } from '../hooks/useGameSpeech';

export interface GameRoundsConfig<Item, Answer extends { score: number }> {
  pickItems: (seed: number) => Item[];
  /** What is said once a round is answered. Must be a stable function. */
  speakFeedback: (answer: Answer, item: Item) => string;
  /** What is said when a round begins. Must be a stable function. */
  speakQuestion: (item: Item) => string;
}

export interface RoundResult<Item, Answer> {
  answer: Answer;
  item: Item;
  /** When the round began, in milliseconds. */
  startedAt: number;
  /** Seconds taken to answer. */
  timeTaken: number;
}

interface GameRounds<Item, Answer> {
  /** The current round's answer, once there is one. */
  answer: Answer | undefined;
  isLast: boolean;
  item: Item | undefined;
  items: Item[];
  next: () => void;
  /** Average score, out of 100. */
  overallPct: number;
  phase: Phase;
  results: RoundResult<Item, Answer>[];
  round: number;
  seed: number;
  speech: GameSpeech;
  start: (seed: number) => void;
  /** When the current round began, or when the game ended, in milliseconds. */
  startedAt: number;
  /** Answers the current round. `timeTaken` defaults to the seconds since it began. */
  submit: (answer: Answer, timeTaken?: number) => void;
}

type Phase = 'intro' | 'playing' | 'results';

/**
 * The flow of every game that asks one thing at a time: intro, then rounds that
 * are each answered and moved on from, then results. A game adds only how an
 * answer is given.
 */
export function useGameRounds<Item, Answer extends { score: number }>({
  pickItems,
  speakFeedback,
  speakQuestion,
}: GameRoundsConfig<Item, Answer>): GameRounds<Item, Answer> {
  const [phase, setPhase] = useState<Phase>('intro');
  const [seed, setSeed] = useState(() => Date.now());
  const [items, setItems] = useState<Item[]>([]);
  const [round, setRound] = useState(0);
  const [results, setResults] = useState<RoundResult<Item, Answer>[]>([]);
  const [startedAt, setStartedAt] = useState(0);
  const speech = useGameSpeech();
  const { speak, stop } = speech;

  const item = items[round];
  const answer = results[round]?.answer;
  const isLast = round + 1 >= items.length;
  const totalScore = results.reduce((sum, r) => sum + r.answer.score, 0);

  useEffect(() => {
    if (phase === 'playing' && item !== undefined) {
      speak(answer === undefined ? speakQuestion(item) : speakFeedback(answer, item));
    }
  }, [phase, item, answer, speak, speakQuestion, speakFeedback]);

  return {
    answer,
    isLast,
    item,
    items,
    next: () => {
      if (isLast) {
        setPhase('results');
      } else {
        setRound(round + 1);
      }
      setStartedAt(Date.now());
    },
    overallPct: results.length > 0 ? Math.round((totalScore / results.length) * 100) : 0,
    phase,
    results,
    round,
    seed,
    speech,
    start: (newSeed: number) => {
      stop();
      setSeed(newSeed);
      setItems(pickItems(newSeed));
      setRound(0);
      setResults([]);
      setStartedAt(Date.now());
      setPhase('playing');
    },
    startedAt,
    submit: (newAnswer: Answer, timeTaken = Math.round((Date.now() - startedAt) / 1000)) => {
      if (item !== undefined && answer === undefined) {
        setResults([...results, { answer: newAnswer, item, startedAt, timeTaken }]);
      }
    },
  };
}
