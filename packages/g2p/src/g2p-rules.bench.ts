import { test } from 'vitest';
import { wordToArpabet } from './g2p-rules';

test('wordToArpabet', async ({ bench }) => {
  await bench.compare(
    bench('short word (cat)', () => {
      wordToArpabet('cat');
    }),
    bench('medium word (beautiful)', () => {
      wordToArpabet('beautiful');
    }),
    bench('long word (extraordinary)', () => {
      wordToArpabet('extraordinary');
    }),
    bench('nonsense word (flurbletrax)', () => {
      wordToArpabet('flurbletrax');
    })
  );
});
