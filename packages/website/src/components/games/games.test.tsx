/**
 * @vitest-environment jsdom
 */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { loadLangDict } from 'ingglish';
import type { ComponentType } from 'react';
import { act } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadReverseDictionary } from '@ingglish/dictionary';
import { pickChallenge } from '../../data/challenge-data';
import HomophonesQuiz from './HomophonesQuiz';
import LearnToRead from './LearnToRead';
import OriginDetective from './OriginDetective';
import PatternSort from './PatternSort';
import ReadingChallenge from './ReadingChallenge';
import ReverseSpelling from './ReverseSpelling';
import RuleOrException from './RuleOrException';
import SpellThatSound from './SpellThatSound';
import SpellingRuleQuiz from './SpellingRuleQuiz';
import { pickQuiz as pickHomophones } from './data/homophone-quiz-data';
import { LESSONS } from './data/learn-to-read-data';
import { pickQuiz as pickOrigins } from './data/origin-detective-data';
import { pickRounds } from './data/pattern-sort-data';
import { pickReverseSpelling } from './data/reverse-spelling-data';
import { pickQuiz as pickRules } from './data/rule-or-exception-data';
import { pickQuiz as pickSounds } from './data/spell-that-sound-data';
import { pickQuiz as pickSpellingRules } from './data/spelling-rule-quiz-data';

const { copyImage, renderScoreCard, saveImage, speak } = vi.hoisted(() => ({
  copyImage: vi.fn((_canvas: unknown, onCopied: () => void) => {
    onCopied();
  }),
  renderScoreCard: vi.fn(),
  saveImage: vi.fn(),
  speak: vi.fn(),
}));

vi.mock('../../hooks/useSpeech', () => {
  const stop = vi.fn();
  return { useSpeech: () => [false, speak, stop, true] };
});
vi.mock('./lib/render-score-card', () => ({ renderScoreCard }));
vi.mock('./lib/share-helpers', () => ({
  copyCanvasToClipboard: copyImage,
  downloadCanvas: saveImage,
}));

const SEED = 1_000_003;

beforeAll(() => Promise.all([loadLangDict('en'), loadReverseDictionary()]), 60_000);

beforeEach(() => {
  vi.useFakeTimers({ now: SEED });
  vi.clearAllMocks();
  localStorage.setItem('gameSpeechMuted', '0');
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});

const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const text = (selector: string) => find(selector).textContent;
const texts = (selector: string) =>
  [...document.querySelectorAll(selector)].map((el) => el.textContent);
/** Let async loads and deferred focus calls finish, then move the clock on. */
const wait = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

/** What one multiple-choice question must show and say. */
interface QuizRound {
  /** Button texts, in order. */
  buttons: string[];
  explanation: string;
  /** Label above the prompt. */
  label: string;
  prompt: string;
  /** Prompt once answered, when the answer fills a blank. */
  promptAnswered?: string;
  /** Text of the right button. */
  right: string;
  /** How the results list names this question. */
  row: string;
  spokenQuestion: string;
  spokenRight: string;
  spokenWrong: string;
  tier: number;
  wrongMessage: string;
}

const quizzes: {
  filename: string;
  footerUrl: string;
  Game: ComponentType;
  gameTitle: string;
  heading: string;
  rounds: () => QuizRound[];
  title: string;
}[] = [
  {
    filename: 'ingglish-homophones-score.png',
    footerUrl: 'ingglish.com/games/homophones',
    Game: HomophonesQuiz,
    gameTitle: 'INGGLISH HOMOPHONES QUIZ',
    heading: 'Quiz Complete!',
    rounds: () =>
      pickHomophones(SEED).map((q) => {
        const answers = q.correctAnswers.join(', ');
        const verb = q.correctAnswers.length > 1 ? 'are all' : 'is';
        return {
          buttons: q.choices,
          explanation: `${answers} ${verb} spelled “${q.ingglish}” in Ingglish.`,
          label: 'What English word is this?',
          prompt: q.ingglish,
          right: q.choices.find((c) => q.correctAnswers.includes(c))!,
          row: q.ingglish,
          spokenQuestion: `What English word is this? ... ${q.correctAnswers[0]} ... ${q.choices.join(' ... ')}`,
          spokenRight: `Correct! ${answers} ${verb} spelled the same in Ingglish.`,
          spokenWrong: `Not quite! The answer is ${answers}.`,
          tier: q.tier,
          wrongMessage: 'Not quite!',
        };
      }),
    title: 'Homophones Quiz',
  },
  {
    filename: 'origin-detective-score.png',
    footerUrl: 'ingglish.com/games/origin-detective',
    Game: OriginDetective,
    gameTitle: 'ORIGIN DETECTIVE',
    heading: 'Case Closed!',
    rounds: () =>
      pickOrigins(SEED).map((q) => ({
        buttons: q.choices,
        explanation: q.explanation,
        label: `Clue: ${q.spellingClue}`,
        prompt: q.word,
        right: q.correctOrigin,
        row: q.word,
        spokenQuestion: `${q.word} ... Clue: ${q.spellingClue} ... ${q.choices.join(' ... ')}`,
        spokenRight: `Correct! ${q.explanation}`,
        spokenWrong: `Not quite, it's ${q.correctOrigin}. ${q.explanation}`,
        tier: q.tier,
        wrongMessage: `Not quite — it’s ${q.correctOrigin}`,
      })),
    title: 'Origin Detective',
  },
  {
    filename: 'rule-or-exception-score.png',
    footerUrl: 'ingglish.com/games/rule-or-exception',
    Game: RuleOrException,
    gameTitle: 'RULE OR EXCEPTION?',
    heading: 'Quiz Complete!',
    rounds: () =>
      pickRules(SEED).map((q) => {
        const verdict = q.isException ? 'it breaks the rule.' : 'it follows the rule.';
        return {
          buttons: ['Follows Rule', 'Exception!'],
          explanation: q.explanation,
          label: `Rule: ${q.rule}`,
          prompt: q.word,
          right: q.isException ? 'Exception!' : 'Follows Rule',
          row: q.word,
          spokenQuestion: `${q.word} ... Rule: ${q.rule} ... Follows Rule ... or Exception.`,
          spokenRight: `Correct! ${q.explanation}`,
          spokenWrong: `Not quite, ${verdict} ${q.explanation}`,
          tier: q.tier,
          wrongMessage: `Not quite: ${verdict}`,
        };
      }),
    title: 'Rule or Exception?',
  },
  {
    filename: 'spelling-rule-quiz-score.png',
    footerUrl: 'ingglish.com/games/spelling-rules',
    Game: SpellingRuleQuiz,
    gameTitle: 'ENGLISH SPELLING RULE QUIZ',
    heading: 'Quiz Complete!',
    rounds: () =>
      pickSpellingRules(SEED).map((q) => ({
        buttons: q.choices,
        explanation: q.explanation,
        label: 'What sound does the highlighted pattern make?',
        prompt: q.word,
        right: q.correctSound,
        row: q.word,
        spokenQuestion: `What sound does the highlighted pattern make in ... ${q.word}? ... ${q.choices.join(' ... ')}`,
        spokenRight: `Correct! ${q.explanation}`,
        spokenWrong: `Not quite, it's ${q.correctSound}. ${q.explanation}`,
        tier: q.tier,
        wrongMessage: `Not quite — it's ${q.correctSound}`,
      })),
    title: 'Spelling Rule Quiz',
  },
  {
    filename: 'spell-that-sound-score.png',
    footerUrl: 'ingglish.com/games/spell-that-sound',
    Game: SpellThatSound,
    gameTitle: 'SPELL THAT SOUND',
    heading: 'Quiz Complete!',
    rounds: () =>
      pickSounds(SEED).map((q) => {
        const fill = (middle: string) => `${q.wordBefore}${middle}${q.wordAfter}`;
        return {
          buttons: q.choices.map((c) => fill(c)),
          explanation: q.explanation,
          label: `Fill in the ${q.soundDescription}`,
          prompt: fill('___'),
          promptAnswered: fill(q.correctSpelling),
          right: fill(q.correctSpelling),
          row: fill('_'),
          spokenQuestion: `Fill in the ${q.soundDescription} ... ${q.wordBefore} blank ${q.wordAfter} ... ${q.choices.map((c) => fill(c)).join(' ... ')}`,
          spokenRight: `Correct! ${q.explanation}`,
          spokenWrong: `Not quite, it's ${q.correctSpelling}. ${q.explanation}`,
          tier: q.tier,
          wrongMessage: `Not quite — it’s ${q.correctSpelling}`,
        };
      }),
    title: 'Spell That Sound',
  },
];

const TIER_LABELS = ['', 'Easy', 'Medium', 'Hard'];

/** Index of the right button, or of the first wrong one. */
const pickButton = ({ buttons, right }: QuizRound, correctly: boolean) =>
  correctly ? buttons.indexOf(right) : buttons.findIndex((b) => b !== right);

describe.each(quizzes)('$title', ({ Game, rounds, title, ...expected }) => {
  it('plays to the results by mouse and keyboard', async () => {
    render(<Game />);
    await wait();
    expect(text('h2')).toBe(title);
    expect(document.activeElement).toBe(button('Start Quiz'));
    fireEvent.click(button('Start Quiz'));

    const questions = rounds();
    expect(questions).toHaveLength(10);
    for (const [i, q] of questions.entries()) {
      const correctly = i % 2 === 0;
      const picked = pickButton(q, correctly);

      expect(text('.game-progress > span')).toBe(`${i + 1} / 10`);
      expect(text('.game-tier-badge')).toBe(TIER_LABELS[q.tier]);
      expect(text('.game-card-label')).toBe(q.label);
      expect(text('.game-card-label + div')).toBe(q.prompt);
      expect(texts('.quiz-choice')).toEqual(q.buttons);
      expect(speak).toHaveBeenLastCalledWith(q.spokenQuestion);

      await wait(3000);
      const choices = document.querySelectorAll('.quiz-choice');
      if (i % 3 === 0) {
        fireEvent.click(choices[picked]!);
      } else {
        fireEvent.keyDown(choices[0]!, { key: String(picked + 1) });
      }
      await wait();

      expect(speak).toHaveBeenLastCalledWith(correctly ? q.spokenRight : q.spokenWrong);
      expect(text('.quiz-feedback > div')).toBe(correctly ? 'Correct!' : q.wrongMessage);
      expect(text('.quiz-explanation')).toBe(q.explanation);
      expect(text('.game-card-label + div')).toBe(q.promptAnswered ?? q.prompt);
      expect(texts('.quiz-choice-correct')).toEqual([q.right]);
      expect(texts('.quiz-choice-incorrect')).toEqual(correctly ? [] : [q.buttons[picked]]);
      const next = button(i === 9 ? 'See Results' : 'Next');
      expect(document.activeElement).toBe(next);
      if (i % 3 === 0) {
        fireEvent.keyDown(next, { key: 'Enter' });
      } else {
        fireEvent.click(next);
      }
    }

    await wait();
    expect(text('h2')).toBe(expected.heading);
    expect(text('.game-overall-score')).toBe('5/10');
    expect(texts('.quiz-round-word')).toEqual(questions.map((q) => q.row));
    expect(texts('.game-round-time')).toEqual(questions.map(() => '3s'));
    expect(document.activeElement).toBe(button('Share Result'));

    fireEvent.click(button('Save Image'));
    expect(renderScoreCard).toHaveBeenCalledWith(
      questions.map((_, i) => ({ score: i % 2 === 0 ? 1 : 0, timeTaken: 3 })),
      '50%',
      { footerUrl: expected.footerUrl, gameTitle: expected.gameTitle }
    );
    expect(saveImage).toHaveBeenCalledWith(undefined, expected.filename);

    fireEvent.click(button('Try Again'));
    expect(text('.game-card-label + div')).toBe(questions[0]!.prompt);
  });

  it('offers a new quiz from the results', () => {
    render(<Game />);
    fireEvent.click(button('Start Quiz'));
    for (let i = 0; i < 10; i++) {
      fireEvent.keyDown(find('.quiz-choices'), { key: '1' });
      fireEvent.keyDown(find('.quiz-choices'), { key: 'Enter' });
    }
    fireEvent.click(button('New Quiz'));
    expect(text('.game-progress > span')).toBe('1 / 10');
  });

  it('toggles sound with the M key and remembers it', () => {
    render(<Game />);
    fireEvent.click(button('Start Quiz'));
    expect(button('Mute').title).toBe('Sound off (m)');
    fireEvent.keyDown(find('.quiz-choices'), { key: 'm' });
    expect(button('Unmute')).toBeTruthy();
    expect(localStorage.getItem('gameSpeechMuted')).toBe('1');
  });
});

/** What one typed-answer round must show, and the answers to try on it. */
interface TypedRound {
  answer: string;
  label: string;
  prompt: string;
  row: string;
  spokenQuestion: string;
  tier: 1 | 2 | 3;
}

const typedGames: {
  feedback: string;
  filename: string;
  footerUrl: string;
  Game: ComponentType;
  gameTitle: string;
  newGame: string;
  placeholder: string;
  rounds: () => TypedRound[];
  spokenRight: RegExp;
  spokenWrong: RegExp;
  start: string;
  title: string;
}[] = [
  {
    feedback: '.game-feedback',
    filename: 'ingglish-reading-score.png',
    footerUrl: 'ingglish.com/games/reading',
    Game: ReadingChallenge,
    gameTitle: 'INGGLISH READING CHALLENGE',
    newGame: 'New Sentences',
    placeholder: 'Type the English here...',
    rounds: () =>
      pickChallenge(SEED).map((s, i) => ({
        answer: s.english,
        label: 'Read this Ingglish sentence:',
        prompt: s.tokens.map((t) => t.translated).join(''),
        row: `Round ${i + 1}`,
        spokenQuestion: s.english,
        tier: s.tier,
      })),
    spokenRight: /^(\d+) of \1 words correct$/,
    spokenWrong: /^0 of \d+ words correct$/,
    start: 'Start Challenge',
    title: 'Reading Challenge',
  },
  {
    feedback: '.reverse-feedback-comparison',
    filename: 'ingglish-reverse-score.png',
    footerUrl: 'ingglish.com/games/reverse',
    Game: ReverseSpelling,
    gameTitle: 'INGGLISH REVERSE SPELLING',
    newGame: 'New Words',
    placeholder: 'Type the Ingglish spelling...',
    rounds: () =>
      pickReverseSpelling(SEED).map((w) => ({
        answer: w.ingglish,
        label: 'Spell this word in Ingglish:',
        prompt: w.english,
        row: w.english,
        spokenQuestion: `Spell this word in Ingglish: ${w.english}`,
        tier: w.tier,
      })),
    spokenRight: /^Correct!$/,
    spokenWrong: /^Not quite\. The correct spelling is shown on screen\.$/,
    start: 'Start Game',
    title: 'Reverse Spelling',
  },
];

const TIME_LIMITS = { 1: 30, 2: 25, 3: 20 };

describe.each(typedGames)('$title', ({ Game, rounds, title, ...expected }) => {
  const input = () => screen.getByPlaceholderText<HTMLInputElement>(expected.placeholder);

  const start = async () => {
    render(<Game />);
    await wait();
    fireEvent.click(button(expected.start));
    await wait();
  };

  it('plays to the results, scoring typed answers and running out of time', async () => {
    render(<Game />);
    await wait();
    expect(text('h2')).toBe(title);
    fireEvent.click(button(expected.start));

    const items = rounds();
    expect(items).toHaveLength(10);
    for (const [i, item] of items.entries()) {
      await wait();
      const correctly = i % 2 === 0;
      const limit = TIME_LIMITS[item.tier];

      expect(document.activeElement).toBe(input());
      expect(text('.game-progress > span')).toBe(`${i + 1} / 10`);
      expect(text('.game-tier-badge')).toBe(TIER_LABELS[item.tier]);
      expect(text('.game-timer')).toBe(`${limit}s`);
      expect(text('.game-card-label')).toBe(item.label);
      expect(text('.game-card-label + div')).toBe(item.prompt);
      expect(button('Check').disabled).toBe(true);
      expect(speak).toHaveBeenLastCalledWith(item.spokenQuestion);

      if (correctly) {
        fireEvent.change(input(), { target: { value: `${item.answer} ` } });
        await wait(3000);
        if (i % 4 === 0) {
          fireEvent.click(button('Check'));
        } else {
          fireEvent.keyDown(input(), { key: 'Enter' });
        }
      } else {
        await wait((limit - 5) * 1000);
        expect(find('.game-timer').className).toBe('game-timer game-timer-warning');
        await wait(5000);
      }
      await wait();

      expect(speak).toHaveBeenLastCalledWith(
        expect.stringMatching(correctly ? expected.spokenRight : expected.spokenWrong)
      );
      expect(find('.game-timer')).toBeNull();
      expect(input().disabled).toBe(true);
      expect(find(expected.feedback)).not.toBeNull();
      const next = button(i === 9 ? 'See Results' : 'Next');
      expect(document.activeElement).toBe(next);
      fireEvent.click(next);
    }

    await wait();
    expect(text('h2')).toBe('Challenge Complete!');
    expect(text('.game-overall-score')).toBe('50%');
    expect(texts('.game-round-label')).toEqual(items.map((item) => item.row));
    expect(texts('.game-round-pct')).toEqual(items.map((_, i) => (i % 2 === 0 ? '100%' : '0%')));
    const times = items.map((item, i) => (i % 2 === 0 ? 3 : TIME_LIMITS[item.tier]));
    expect(texts('.game-round-time')).toEqual(times.map((t) => `${t}s`));
    expect(document.activeElement).toBe(button('Share Result'));

    fireEvent.click(button('Share Result'));
    expect(renderScoreCard).toHaveBeenCalledWith(
      times.map((timeTaken, i) => ({ score: i % 2 === 0 ? 1 : 0, timeTaken })),
      '50%',
      { footerUrl: expected.footerUrl, gameTitle: expected.gameTitle }
    );
    expect(copyImage).toHaveBeenCalledWith(undefined, expect.any(Function), expected.filename);

    expect(button('Copied!').className).toContain('btn-copied');
    await wait(1500);
    expect(button('Share Result')).toBeTruthy();

    vi.setSystemTime(SEED + 999_999_999);
    fireEvent.click(button(expected.newGame));
    expect(text('.game-card-label + div')).not.toBe(items[0]!.prompt);
  });

  it('leaves the sound alone when an answer has an M in it', async () => {
    await start();
    fireEvent.keyDown(input(), { key: 'm' });
    expect(button('Mute').title).toBe('Sound off');
    expect(localStorage.getItem('gameSpeechMuted')).toBe('0');
  });

  it('shows what was typed next to the expected answer', async () => {
    await start();
    fireEvent.change(input(), { target: { value: 'zzz' } });
    fireEvent.click(button('Check'));
    expect(text(expected.feedback)).toContain('zzz');
    expect(text(expected.feedback)).toContain(rounds()[0]!.answer.split(' ')[0]);
  });
});

it('gives a near miss half credit in Reverse Spelling', async () => {
  render(<ReverseSpelling />);
  fireEvent.click(button('Start Game'));
  const [first] = pickReverseSpelling(SEED);
  fireEvent.change(find('.game-input'), { target: { value: `${first!.ingglish}q` } });
  fireEvent.click(button('Check'));
  await wait();
  expect(text('.reverse-feedback-fuzzy')).toBe(`${first!.ingglish}q`);
});

it('Pattern Sort plays to the results by mouse and keyboard', async () => {
  render(<PatternSort />);
  fireEvent.click(button('Start Game'));

  const rounds = pickRounds(SEED);
  const words = rounds.flatMap((round) => round.words.map((word) => ({ round, ...word })));
  for (const [i, { bucket, round, word }] of words.entries()) {
    const names = { a: round.bucketA, b: round.bucketB };
    const correctly = i % 2 === 0;
    const picked = (bucket === 'a') === correctly ? 'a' : 'b';
    expect(text('.game-progress > span')).toBe(`${i + 1} / ${words.length}`);
    expect(text('.quiz-word')).toBe(word);
    expect(texts('.quiz-choice')).toEqual([names.a, names.b]);

    if (i % 3 === 0) {
      fireEvent.click(document.querySelectorAll('.quiz-choice')[picked === 'a' ? 0 : 1]!);
    } else {
      fireEvent.keyDown(find('.quiz-choices'), { key: picked === 'a' ? '1' : '2' });
    }
    await wait();
    expect(texts('.quiz-choice-correct')).toEqual([names[bucket]]);
    expect(texts('.quiz-choice-incorrect')).toEqual(correctly ? [] : [names[picked]]);
    expect(texts('.quiz-choice-dimmed')).toEqual(
      correctly ? [names[bucket === 'a' ? 'b' : 'a']] : []
    );
    expect(document.activeElement).toBe(find('.quiz-feedback .btn-primary'));
    fireEvent.keyDown(find('.quiz-feedback'), { key: 'Enter' });
  }
  expect(text('h2')).toBe('All Sorted!');
  expect(text('.game-overall-score')).toBe(`${Math.ceil(words.length / 2)}/${words.length}`);
});

it('Learn to Read plays a lesson quiz and saves the best score', async () => {
  const lesson = LESSONS[0]!;
  render(<LearnToRead />);
  fireEvent.click(find('.learn-lesson-card'));
  fireEvent.click(button('Take the Quiz'));
  for (const [i, { english, ingglish }] of lesson.quiz.entries()) {
    await wait();
    expect(document.activeElement).toBe(find('.game-input'));
    expect(text('.game-progress > span')).toBe(`${i + 1} / ${lesson.quiz.length}`);
    expect(find('.game-progress-fill').style.width).toBe(
      `${((i + 1) / lesson.quiz.length) * 100}%`
    );
    expect(text('.game-tier-badge')).toBe(`Lesson ${lesson.id}`);
    expect(button('Mute')).toBeTruthy();
    expect(text('.learn-quiz-word')).toBe(ingglish);
    fireEvent.change(find('.game-input'), { target: { value: i === 0 ? 'zzz' : english } });
    fireEvent.click(button('Check'));
    fireEvent.click(find('.game-feedback .btn-primary'));
  }
  const best = lesson.quiz.length - 1;
  expect(text('.game-overall-score')).toBe(`${best}/${lesson.quiz.length}`);
  expect(JSON.parse(localStorage.getItem('ingglish-games-learn')!)).toEqual({
    completed: [lesson.id],
    scores: { [lesson.id]: best },
  });
});

it('accepts a near miss in Reading Challenge and shows the right word', async () => {
  render(<ReadingChallenge />);
  await wait();
  fireEvent.click(button('Start Challenge'));
  const { english } = pickChallenge(SEED)[0]!;
  const word = /[a-z]{3,}/.exec(english)![0];
  fireEvent.change(find('.game-input'), {
    target: { value: english.replace(word, () => `${word}q`) },
  });
  fireEvent.click(button('Check'));
  expect(texts('.challenge-word-fuzzy')).toEqual([`${word}q`]);
  expect(texts('.challenge-word-expected')).toEqual([word]);
});
