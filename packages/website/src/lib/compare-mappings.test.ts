import { expect, it, vi } from 'vitest';
import { createCustomConverter, registerFormat } from '@ingglish/phonemes';
import { compareMappings } from './compare-mappings';

vi.mock('@ingglish/dictionary', () => {
  const dict: Record<string, string[]> = {
    cat: ['K', 'AE1', 'T'],
    "cat's": ['K', 'AE1', 'T', 'S'],
    caught: ['K', 'AO1', 'T'],
    cot: ['K', 'AA1', 'T'],
    kat: ['K', 'AE1', 'T'],
    see: ['S', 'IY1'],
  };
  const freqs: Record<string, number> = { cat: 30, caught: 40, cot: 10, see: 20 };
  return { getDictionary: () => dict, getWordFrequency: (word: string) => freqs[word] };
});

const compareWith = (phonemeMap: Record<string, string>) => {
  registerFormat('experiment', {
    forward: createCustomConverter({ phonemeMap, rColoredPrefixes: {} }),
    isLatinScript: true,
    label: 'Experiment',
    preservesCase: true,
  });
  return compareMappings();
};

it('finds nothing to report when the experiment is standard Ingglish', () => {
  const { experiment, ingglish, topChanges, topCollisions } = compareWith({});
  expect(experiment).toEqual(ingglish);
  expect(topChanges).toEqual([]);
  // "cat" and "kat" already share a spelling
  expect(topCollisions).toEqual([]);
  expect(ingglish.uniquePct).toBe(70);
});

it('lists changed words by use, and only the collisions the experiment adds', () => {
  const { experiment, topChanges, topCollisions } = compareWith({ AA: 'q', AE: 'q', AO: 'q' });
  expect(topChanges.map(({ experiment: spelling, word }) => [word, spelling])).toEqual([
    ['caught', 'kqt'],
    ['cat', 'kqt'],
    ['cot', 'kqt'],
    ['kat', 'kqt'],
  ]);
  expect(topChanges[1]!.standard).toBe('kat');
  expect(topCollisions).toEqual([{ spelling: 'kqt', words: ['cat', 'caught', 'cot', 'kat'] }]);
  expect(experiment.uniquePct).toBe(20);
});
