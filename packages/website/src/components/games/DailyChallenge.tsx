import { useEffect, useState } from 'react';
import { loadDictionary, loadFrequencies } from '@ingglish/dictionary';
import { useFlash } from '../../hooks/useFlash';
import { AutoFocusButton } from './AutoFocusButton';
import { MAX_GUESSES, REVEAL_MS, WordleBoard } from './WordleBoard';
import {
  buildAnswerPool,
  buildWordPool,
  checkGuess,
  getDateKey,
  getPreviousDateKey,
  pickDailyWord,
  timeUntilNextChallenge,
} from './data/daily-challenge-data';
import { buildEmojiGrid, renderDailyScoreCard } from './lib/render-daily-score-card';
import { useGameProgress } from './lib/useGameProgress';
import { useGameShare } from './lib/useGameShare';
import { useGameSpeech } from './lib/useGameSpeech';

interface DailyProgress {
  guesses: string[]; // Ingglish guesses made on the last day played
  lastDateKey: null | string;
  streak: number;
}

interface Puzzle {
  /** The word to find, in Ingglish. */
  answer: string;
  /** The day it is for; it stays that day's puzzle past midnight. */
  dateKey: string;
  /** Finished before this visit, so nothing is announced. */
  finishedEarlier: boolean;
  /** Every word that may be guessed. */
  words: Set<string>;
}

function DailyChallenge() {
  const { progress, update: updateProgress } = useGameProgress<DailyProgress>(
    'ingglish-games-daily-wordle',
    { guesses: [], lastDateKey: null, streak: 0 }
  );
  const [puzzle, setPuzzle] = useState<'loading' | null | Puzzle>(null);
  const [isRevealing, reveal] = useFlash(REVEAL_MS);
  const { speak } = useGameSpeech();

  const guessesOn = (dateKey: string) => (progress.lastDateKey === dateKey ? progress.guesses : []);

  const load = async () => {
    setPuzzle('loading');
    await Promise.all([loadDictionary(), loadFrequencies()]);
    const pool = buildWordPool();
    const answer = pickDailyWord(buildAnswerPool(pool)).ingglish;
    const dateKey = getDateKey();
    setPuzzle({
      answer,
      dateKey,
      finishedEarlier: isOver(answer, guessesOn(dateKey)),
      words: new Set(pool.map((w) => w.ingglish)),
    });
  };

  if (puzzle === null) {
    return <DailyIntro onStart={load} />;
  }

  if (puzzle === 'loading') {
    return (
      <div className="daily-page">
        <div className="daily-loading">Loading word list...</div>
      </div>
    );
  }

  const { answer, dateKey, words } = puzzle;
  const guesses = guessesOn(dateKey);
  if (isOver(answer, guesses) && !isRevealing) {
    return (
      <DailyResults guesses={guesses} puzzle={puzzle} speak={speak} streak={progress.streak} />
    );
  }

  // Saved after every guess, so a refresh keeps the board
  const saveGuess = (guess: string) => {
    const newGuesses = [...guesses, guess];
    // Each guess marks the day as played, so a streak also carries on from today
    const carriesOn = [dateKey, getPreviousDateKey(dateKey)].includes(progress.lastDateKey ?? '');
    let streak = carriesOn ? progress.streak : 0;
    if (guess === answer) {
      streak++;
    } else if (isOver(answer, newGuesses)) {
      streak = 0;
    }
    updateProgress(() => ({ guesses: newGuesses, lastDateKey: dateKey, streak }));
  };

  return (
    <div className="daily-page">
      <WordleBoard
        guesses={guesses}
        isRevealing={isRevealing}
        onGuess={(guess) => {
          if (!words.has(guess)) {
            return false;
          }
          saveGuess(guess);
          reveal();
          return true;
        }}
        results={guesses.map((guess) => checkGuess(guess, answer))}
      />
    </div>
  );
}

const isOver = (answer: string, guesses: string[]) =>
  guesses.includes(answer) || guesses.length >= MAX_GUESSES;

/** Time left until the next puzzle, ticking. */
function Countdown() {
  const [timeLeft, setTimeLeft] = useState(timeUntilNextChallenge);
  useEffect(() => {
    const id = setInterval(() => {
      setTimeLeft(timeUntilNextChallenge());
    }, 1000);
    return () => {
      clearInterval(id);
    };
  }, []);
  return <div className="daily-countdown-time">{timeLeft}</div>;
}

function DailyIntro({ onStart }: { onStart: () => void }) {
  return (
    <div className="daily-page">
      <div className="game-intro">
        <h2>Ingglish Wordle</h2>
        <p>
          Guess the 5-letter Ingglish word in 6 tries. Each guess must be a real Ingglish word.
          After each guess, the tiles change color to show how close you are.
        </p>
        <div style={{ margin: '0 auto 1.5rem', maxWidth: '300px', textAlign: 'left' }}>
          <p style={{ marginBottom: '0.5rem' }}>
            <Swatch color="var(--wordle-correct)" />
            Green — correct letter, correct spot
          </p>
          <p style={{ marginBottom: '0.5rem' }}>
            <Swatch color="var(--wordle-present)" />
            Yellow — correct letter, wrong spot
          </p>
          <p>
            <Swatch color="var(--wordle-absent)" />
            Gray — letter not in the word
          </p>
        </div>
        <button className="btn-primary" onClick={onStart}>
          Play
        </button>
      </div>
    </div>
  );
}

function DailyResults({
  guesses,
  puzzle: { answer, dateKey, finishedEarlier },
  speak,
  streak,
}: {
  guesses: string[];
  puzzle: Puzzle;
  speak: (text: string) => void;
  streak: number;
}) {
  const won = guesses.includes(answer);
  const results = guesses.map((guess) => checkGuess(guess, answer));
  const emojiGrid = buildEmojiGrid(results);
  const { copied, handleSave, handleShare, showCopied } = useGameShare(
    () => renderDailyScoreCard({ dateKey, guessResults: results, streak, won }),
    'ingglish-wordle.png'
  );

  useEffect(() => {
    if (!finishedEarlier) {
      speak(won ? 'Well done!' : `Better luck tomorrow. The word was ${answer}`);
    }
  }, [finishedEarlier, won, answer, speak]);

  const handleShareText = () => {
    const text = `Ingglish Wordle ${dateKey} ${won ? guesses.length : 'X'}/6\n\n${emojiGrid}\n\ningglish.com/games/daily`;
    void navigator.clipboard.writeText(text).then(showCopied);
  };

  return (
    <div className="daily-page">
      <div className="game-results">
        <h2>{finishedEarlier ? "Today's Wordle" : won ? 'Well done!' : 'Better luck tomorrow'}</h2>

        <div className="daily-done-answer">
          The word was <strong>{answer}</strong>
        </div>

        {won && <div className="game-overall-score">{guesses.length}/6</div>}

        <div style={{ lineHeight: '1.6', marginBottom: '1rem', whiteSpace: 'pre-line' }}>
          {emojiGrid}
        </div>

        {streak > 0 && <div className="daily-streak">{streak} day streak</div>}

        <div className="daily-countdown">
          <div>Next puzzle in</div>
          <Countdown />
        </div>

        <div className="game-result-actions">
          <AutoFocusButton
            className={`btn-primary ${copied ? 'btn-copied' : ''}`}
            onClick={handleShare}
          >
            {copied ? 'Copied!' : 'Share Image'}
          </AutoFocusButton>
          <button className="btn-secondary" onClick={handleShareText}>
            Share Text
          </button>
          <button className="btn-secondary" onClick={handleSave}>
            Save Image
          </button>
        </div>
      </div>
    </div>
  );
}

function Swatch({ color }: { color: string }) {
  return (
    <span
      style={{
        background: color,
        borderRadius: '3px',
        display: 'inline-block',
        height: '24px',
        marginRight: '0.5rem',
        verticalAlign: 'middle',
        width: '24px',
      }}
    />
  );
}

export default DailyChallenge;
