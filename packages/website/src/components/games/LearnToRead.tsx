import { useState } from 'react';
import type { Lesson } from '../../data/learn-to-read-data';
import { LESSONS } from '../../data/learn-to-read-data';
import { useGameProgress } from '../../games/useGameProgress';
import type { GameRoundsConfig } from '../../games/useGameRounds';
import { useGameRounds } from '../../games/useGameRounds';
import { AnswerInput } from './AnswerInput';
import { NextButton } from './AutoFocusButton';
import { GameProgressBar } from './GameProgressBar';
import { GameResults } from './GameResults';
import { GameRoundBars } from './GameRoundBars';

import '../../styles/learn-to-read.css';

interface LessonProgress {
  completed: number[]; // lesson IDs
  scores: Record<number, number>; // lessonId → best score (0-5)
}

type QuizWord = Lesson['quiz'][number];

const DEFAULT_PROGRESS: LessonProgress = { completed: [], scores: {} };

const speech: Omit<GameRoundsConfig<QuizWord, { score: number }>, 'pickItems'> = {
  speakFeedback: ({ score }, { english }) =>
    score === 1 ? 'Correct!' : `The answer is ${english}`,
  speakQuestion: ({ english }) => `What English word is this? ${english}`,
};

function LearnToRead() {
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const { progress, update: updateProgress } = useGameProgress<LessonProgress>(
    'ingglish-games-learn',
    DEFAULT_PROGRESS
  );

  if (lesson) {
    return (
      <LessonView
        lesson={lesson}
        onExit={() => {
          setLesson(null);
        }}
        onFinish={(score) => {
          updateProgress(({ completed, scores }) => ({
            completed: completed.includes(lesson.id) ? completed : [...completed, lesson.id],
            scores: { ...scores, [lesson.id]: Math.max(scores[lesson.id] ?? 0, score) },
          }));
        }}
      />
    );
  }

  return (
    <div className="game-page">
      <div className="game-intro">
        <h2>Learn to Read Ingglish</h2>
        <p>
          8 lessons, taken in order, each teaching one rule. Finishing a lesson's quiz marks the
          lesson complete and saves your best score.
        </p>
      </div>
      <div className="learn-lessons">
        {LESSONS.map((l) => {
          const isCompleted = progress.completed.includes(l.id);
          const bestScore = progress.scores[l.id];
          return (
            <button
              className={`card learn-lesson-card ${isCompleted ? 'learn-lesson-completed' : ''}`}
              key={l.id}
              onClick={() => {
                setLesson(l);
              }}
            >
              <div className="learn-lesson-number">{l.id}</div>
              <div className="learn-lesson-info">
                <h3>{l.title}</h3>
                <p>{l.description}</p>
              </div>
              <div className="learn-lesson-status">
                {isCompleted && bestScore !== undefined && (
                  <span className="learn-lesson-score">{bestScore}/5</span>
                )}
                {isCompleted && <span aria-label="completed" className="learn-lesson-check" />}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** One lesson: what it teaches, a quiz on it, then the score. */
function LessonView({
  lesson,
  onExit,
  onFinish,
}: {
  lesson: Lesson;
  onExit: () => void;
  /** Called with the number of right answers. */
  onFinish: (score: number) => void;
}) {
  const quiz = useGameRounds({ ...speech, pickItems: () => lesson.quiz });
  const [input, setInput] = useState('');
  /** Reading the lesson again after its quiz. */
  const [reviewing, setReviewing] = useState(false);
  const { answer, item } = quiz;
  const correctCount = quiz.results.filter((r) => r.answer.score === 1).length;

  const startQuiz = () => {
    setInput('');
    setReviewing(false);
    quiz.start(0);
  };

  if (quiz.phase === 'intro' || reviewing || !item) {
    return (
      <div className="game-page">
        <div className="learn-lesson-header">
          <button className="btn-secondary learn-back-btn" onClick={onExit}>
            Back
          </button>
          <h2>
            Lesson {lesson.id}: {lesson.title}
          </h2>
        </div>

        <div className="card learn-explanation">
          <p>{lesson.explanation}</p>
        </div>

        <div className="learn-examples">
          <h3>Examples</h3>
          <div className="learn-example-grid">
            {lesson.examples.map((ex) => (
              <div className="card learn-example-row" key={ex.english}>
                <span className="learn-example-english">{ex.english}</span>
                <span aria-hidden="true" className="learn-example-arrow" />
                <span className="learn-example-ingglish">{ex.ingglish}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="learn-quiz-prompt">
          <p>Ready to test what you learned?</p>
          <button className="btn-primary" onClick={startQuiz}>
            Take the Quiz
          </button>
        </div>
      </div>
    );
  }

  if (quiz.phase === 'results') {
    return (
      <GameResults
        heading={`Lesson ${lesson.id} Complete!`}
        score={`${correctCount}/${quiz.items.length}`}
        scoreLabel={
          quiz.overallPct >= 80
            ? 'Excellent! You understand this rule well.'
            : quiz.overallPct >= 60
              ? 'Good work! A little more practice will help.'
              : 'Review the lesson and try again.'
        }
      >
        <GameRoundBars
          rows={quiz.results.map(({ answer: { score }, item: word }) => ({
            data: <span className="learn-result-answer">{word.english}</span>,
            label: word.ingglish,
            score,
          }))}
        />

        <div className="game-result-actions">
          <button
            className="btn-secondary"
            onClick={() => {
              setReviewing(true);
            }}
          >
            Review Lesson
          </button>
          <button className="btn-secondary" onClick={startQuiz}>
            Retry Quiz
          </button>
          <button className="btn-primary" onClick={onExit}>
            Back to Lessons
          </button>
        </div>
      </GameResults>
    );
  }

  const typed = input.trim().toLowerCase();
  const submit = () => {
    if (typed) {
      quiz.submit({ score: typed === item.english.toLowerCase() ? 1 : 0 });
    }
  };

  return (
    <div className="game-page">
      <GameProgressBar
        badge={`Lesson ${lesson.id}`}
        current={quiz.round + 1}
        speech={quiz.speech}
        total={quiz.items.length}
      />

      <div className="card game-card">
        <div className="label-caps game-card-label">What English word is this?</div>
        <div className="learn-quiz-word">{item.ingglish}</div>
      </div>

      <AnswerInput
        answered={answer !== undefined}
        onChange={setInput}
        onEnter={submit}
        placeholder="Type the English word..."
        speech={quiz.speech}
        value={input}
      />

      {answer === undefined ? (
        <div className="game-actions">
          <button className="btn-primary" disabled={!typed} onClick={submit}>
            Check
          </button>
        </div>
      ) : (
        <div className="card game-feedback">
          {answer.score === 1 ? (
            <div className="game-feedback-score" style={{ color: 'var(--color-success)' }}>
              Correct!
            </div>
          ) : (
            <div className="game-feedback-score" style={{ color: 'var(--color-error)' }}>
              The answer is: <strong>{item.english}</strong>
            </div>
          )}
          <div className="game-actions">
            <NextButton
              isLast={quiz.isLast}
              onClick={() => {
                if (quiz.isLast) {
                  onFinish(correctCount);
                }
                setInput('');
                quiz.next();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default LearnToRead;
