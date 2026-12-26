/** The quiz's hand-written spellings must be the ones the translator gives. */
import { loadLangDict, translateSync } from 'ingglish';
import { beforeAll, describe, expect, it } from 'vitest';
import { pickQuiz } from './homophone-quiz-data';

beforeAll(() => loadLangDict('en'), 60_000);

/** Every group and every wrong choice, gathered from enough rounds to show them all. */
const groups = new Map<string, { answers: string[]; wrong: Set<string> }>();
for (let seed = 0; seed < 300; seed++) {
  for (const { choices, correctAnswers, ingglish } of pickQuiz(seed)) {
    const group = groups.get(ingglish) ?? { answers: correctAnswers, wrong: new Set<string>() };
    for (const choice of choices) {
      if (!correctAnswers.includes(choice)) {
        group.wrong.add(choice);
      }
    }
    groups.set(ingglish, group);
  }
}

const spell = (word: string): string => translateSync(word).toLowerCase();

describe('homophones quiz', () => {
  it.each([...groups])(
    '"%s" is how every answer is spelled, and no wrong choice',
    (ingglish, g) => {
      expect(g.answers.map((word) => [word, spell(word)])).toEqual(
        g.answers.map((word) => [word, ingglish])
      );
      expect([...g.wrong].filter((word) => spell(word) === ingglish)).toEqual([]);
    }
  );
});
