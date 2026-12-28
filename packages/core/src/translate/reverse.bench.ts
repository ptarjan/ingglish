import { test } from 'vitest';
import { reverseTranslateSync } from './reverse';

test('reverseTranslateSync', async ({ bench }) => {
  await bench.compare(
    bench('single word', () => {
      reverseTranslateSync('huhloh');
    }),
    bench('sentence', () => {
      reverseTranslateSync('Dhuh kwik brown foks juhmps ohver dhuh layzee dawg');
    })
  );
});
