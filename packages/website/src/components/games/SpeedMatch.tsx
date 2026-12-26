import { useEffect, useState } from 'react';
import { pickMatchPairs, shuffleColumns } from '../../data/speed-match-data';
import { useGameProgress } from '../../games/useGameProgress';
import { useGameSpeech } from '../../hooks/useGameSpeech';
import '../../styles/speed-match.css';
import { GameIntro } from './GameIntro';
import { GameResultActions } from './GameResultActions';
import { GameResults } from './GameResults';

const ROUNDS = 3;
const WRONG_PAIR_MS = 300;

/** One round: six pairs, a word of each in either column. */
interface Board {
  left: Word[];
  matched: Set<number>;
  right: Word[];
  round: number;
  selection: null | { id: number; side: Side };
  startedAt: number;
  /** The pair being shaken; clicks wait for it. */
  wrongPair: null | Record<Side, number>;
}

type Side = 'left' | 'right';

interface Word {
  /** Shared by the two words of a pair. */
  id: number;
  text: string;
}

const secondsSince = (startedAt: number) => Math.round((Date.now() - startedAt) / 1000);

function dealBoard(seed: number, round: number): Board {
  return {
    ...shuffleColumns(pickMatchPairs(seed, round), seed + round * 100),
    matched: new Set(),
    round,
    selection: null,
    startedAt: Date.now(),
    wrongPair: null,
  };
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s}s`;
}

function SpeedMatch() {
  const [seed, setSeed] = useState(() => Date.now());
  const [startedAt, setStartedAt] = useState(0);
  const [board, setBoard] = useState<Board | null>(null);
  /** Seconds each finished round took. */
  const [roundTimes, setRoundTimes] = useState<number[]>([]);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const { speak } = useGameSpeech();
  const { progress, update: updateProgress } = useGameProgress<{ bestTime: null | number }>(
    'ingglish-games-speedmatch',
    { bestTime: null }
  );
  const { bestTime } = progress;
  const finished = roundTimes.length === ROUNDS;
  const totalTime = roundTimes.reduce((sum, time) => sum + time, 0);

  const start = (newSeed: number) => {
    setSeed(newSeed);
    setStartedAt(Date.now());
    setBoard(dealBoard(newSeed, 0));
    setRoundTimes([]);
    setIsNewRecord(false);
  };

  // Stop shaking a wrong pair
  const wrongPair = board?.wrongPair;
  useEffect(() => {
    if (wrongPair) {
      const id = setTimeout(() => {
        setBoard((prev) => prev && { ...prev, wrongPair: null });
      }, WRONG_PAIR_MS);
      return () => {
        clearTimeout(id);
      };
    }
  }, [wrongPair]);

  useEffect(() => {
    if (finished) {
      speak(`All matched! Total time: ${formatTime(totalTime)}`);
    }
  }, [finished, totalTime, speak]);

  if (!board) {
    return (
      <GameIntro
        description="Match Ingglish words to their English translations as fast as you can. Click one word in each column to make a pair. 3 rounds of 6 pairs each."
        onStart={() => {
          start(seed);
        }}
        rules={[
          'Click an Ingglish word on the left',
          'Click its English match on the right',
          'Clear all the pairs to finish the round',
        ]}
        title="Speed Match"
      >
        {bestTime !== null && (
          <p style={{ color: 'var(--color-text-muted)', marginBottom: '1rem' }}>
            Best total time: {formatTime(bestTime)}
          </p>
        )}
      </GameIntro>
    );
  }

  if (finished) {
    return (
      <GameResults heading="All Matched!" score={formatTime(totalTime)}>
        {isNewRecord && <div className="speed-match-record">New Record!</div>}

        <div className="game-round-bars">
          {roundTimes.map((time, i) => (
            <div className="game-round-row" key={i}>
              <span className="game-round-label">Round {i + 1}</span>
              <span className="speed-match-round-time">{formatTime(time)}</span>
            </div>
          ))}
        </div>

        <GameResultActions
          newGameLabel="New Words"
          onStart={start}
          overallPct={totalTime}
          // The faster the round, the longer its bar; a minute or more leaves none
          rounds={roundTimes.map((time) => ({
            score: Math.max(0, 1 - time / 60),
            timeTaken: time,
          }))}
          scoreCard={{
            filename: 'ingglish-speedmatch-score.png',
            footerUrl: 'ingglish.com/games/speedmatch',
            gameTitle: 'INGGLISH SPEED MATCH',
          }}
          seed={seed}
        />
      </GameResults>
    );
  }

  const { matched, round, selection } = board;

  const finishRound = () => {
    setRoundTimes([...roundTimes, secondsSince(board.startedAt)]);
    if (round + 1 < ROUNDS) {
      setBoard(dealBoard(seed, round + 1));
      return;
    }
    const time = secondsSince(startedAt);
    if (time < (bestTime ?? Infinity)) {
      updateProgress(() => ({ bestTime: time }));
      setIsNewRecord(true);
    }
  };

  const handleWordClick = (side: Side, id: number) => {
    if (board.wrongPair) {
      return;
    }
    if (selection?.side !== (side === 'left' ? 'right' : 'left')) {
      setBoard({ ...board, selection: { id, side } });
    } else if (selection.id !== id) {
      const pair =
        side === 'left' ? { left: id, right: selection.id } : { left: selection.id, right: id };
      setBoard({ ...board, selection: null, wrongPair: pair });
    } else if (matched.size + 1 === board.left.length) {
      finishRound();
    } else {
      setBoard({ ...board, matched: new Set([...matched, id]), selection: null });
    }
  };

  const renderColumn = (side: Side) => (
    <div className="speed-match-column">
      {board[side].map(({ id, text }) => {
        const isMatched = matched.has(id);
        const isSelected = selection?.side === side && selection.id === id;
        const isWrong = wrongPair?.[side] === id;
        return (
          <button
            className={`speed-match-word${isMatched ? ' speed-match-word-matched' : ''}${isSelected ? ' speed-match-word-selected' : ''}${isWrong ? ' speed-match-word-wrong' : ''}`}
            disabled={isMatched}
            key={id}
            onClick={() => {
              handleWordClick(side, id);
            }}
          >
            {text}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="game-page">
      <div className="speed-match-header">
        <span>
          Round {round + 1} / {ROUNDS}
        </span>
        <Stopwatch startedAt={startedAt} />
        <span>
          {matched.size} / {board.left.length}
        </span>
      </div>

      <div className="speed-match-board">
        <div className="speed-match-column-label">Ingglish</div>
        <div className="speed-match-column-label">English</div>
        {renderColumn('left')}
        {renderColumn('right')}
      </div>
    </div>
  );
}

/** Time since the game began, ticking. */
function Stopwatch({ startedAt }: { startedAt: number }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt) / 1000));
    }, 200);
    return () => {
      clearInterval(id);
    };
  }, [startedAt]);
  return <span className="speed-match-timer">{formatTime(elapsed)}</span>;
}

export default SpeedMatch;
