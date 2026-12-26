/**
 * @vitest-environment jsdom
 */

import { renderHook } from '@testing-library/react';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useQuizGame } from './useQuizGame';

const speak = vi.hoisted(() => vi.fn());

vi.mock('./useSpeech', () => {
  const stop = vi.fn();
  return { useSpeech: () => [false, speak, stop, true] };
});
vi.mock('../challenge/render-score-card', () => ({ renderScoreCard: vi.fn() }));

const setup = (questions: string[]) =>
  renderHook(() =>
    useQuizGame<string>({
      getChoices: () => ['a', 'b'],
      isCorrect: (choice, question) => choice === question,
      pickQuiz: () => questions,
      scoreCard: { filename: 'f.png', footerUrl: 'u', gameTitle: 't' },
      speakQuestion: (question) => question,
    })
  );

describe('useQuizGame', () => {
  it('ignores a choice made before the game starts', () => {
    const { result } = setup(['a']);
    act(() => {
      result.current.handleChoiceClick('a');
    });
    expect(result.current.results).toEqual([]);
    expect(result.current.answered).toBe(false);
  });

  it('keeps the first answer when a second choice follows', () => {
    const { result } = setup(['a']);
    act(() => {
      result.current.handleStart();
    });
    act(() => {
      result.current.handleChoiceClick('a');
    });
    act(() => {
      result.current.handleChoiceClick('b');
    });
    expect(result.current.selectedChoice).toBe('a');
    expect(result.current.correctCount).toBe(1);
    expect(result.current.results).toHaveLength(1);
  });

  it('says nothing when there is no question', () => {
    localStorage.setItem('gameSpeechMuted', '0');
    const { result } = setup([]);
    act(() => {
      result.current.handleStart();
    });
    expect(result.current.currentQuestion).toBeUndefined();
    expect(speak).not.toHaveBeenCalled();
  });
});
