import { bench, describe } from 'vitest';
import { reverseTranslateSync } from './reverse';

describe('reverseTranslateSync', () => {
  bench('single word', () => {
    reverseTranslateSync('huhloh');
  });

  bench('sentence', () => {
    reverseTranslateSync('Dhuh kwik brown foks juhmps ohver dhuh layzee dawg');
  });
});
