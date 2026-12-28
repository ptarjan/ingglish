import { test } from 'vitest';
import { dpDecompose } from './compounds';
import { matchStemming } from './stemming';
import { translateUnknown } from './index';

// --- translateUnknown: different fallback paths ---

test('translateUnknown', async ({ bench }) => {
  await bench.compare(
    bench('compound path (nevertheless)', () => {
      translateUnknown('nevertheless');
    }),
    bench('stemming path (unhappiness)', () => {
      translateUnknown('unhappiness');
    }),
    bench('G2P-only path (flurbletrax)', () => {
      translateUnknown('flurbletrax');
    })
  );
});

// --- dpDecompose ---

test('dpDecompose', async ({ bench }) => {
  await bench.compare(
    bench('6-char compound (sunset)', () => {
      dpDecompose('sunset');
    }),
    bench('10-char compound (basketball)', () => {
      dpDecompose('basketball');
    }),
    bench('12-char compound (nevertheless)', () => {
      dpDecompose('nevertheless');
    }),
    bench('no-split case (beautiful)', () => {
      dpDecompose('beautiful');
    })
  );
});

// --- matchStemming ---

test('matchStemming', async ({ bench }) => {
  await bench.compare(
    bench('-ing suffix (running)', () => {
      matchStemming('running');
    }),
    bench('-tion suffix (education)', () => {
      matchStemming('education');
    }),
    bench('un- prefix (unhappy)', () => {
      matchStemming('unhappy');
    }),
    bench('no match (flurbletrax)', () => {
      matchStemming('flurbletrax');
    })
  );
});
