import { describe, expect, it } from 'vitest';
import { run, type Script } from './run-script.js';

const translate: Script = () => import('./cli/translate.js');
const debugRoundtrip: Script = () => import('./cli/debug-roundtrip.js');
const g2pErrors: Script = () => import('./g2p/errors.js');

describe('scripts', () => {
  it.each<[string, Script, string[], RegExp]>([
    ['translate, no words', translate, [], /Usage:[^]*exit 1$/],
    ['translate', translate, ['hello'], /hello.*->/],
    ['translate -r', translate, ['-r', 'huhloh'], /Ingglish:[^]*English:/],
    ['debug-roundtrip, no words', debugRoundtrip, [], /Usage:[^]*exit 1$/],
    ['debug-roundtrip', debugRoundtrip, ['hello'], /CMU Dictionary Lookup[^]*Round-trip/],
    [
      'spelling-pattern-counts',
      () => import('./spelling-pattern-counts.js'),
      [],
      /\d+ dictionary entries/,
    ],
    ['g2p backtest', () => import('./g2p/backtest.js'), ['--limit=500'], /tested: 500\nExact/],
    ['g2p errors words', g2pErrors, ['words', '10', '--limit=500'], /Total errors: [1-9]/],
    ['g2p errors rules', g2pErrors, ['rules', '--limit=500'], /\[A\]=\/AE\/ → /],
    ['g2p errors contexts', g2pErrors, ['contexts', 'A', '--limit=500'], /\[A\]\w* → /],
    ['g2p errors rule', g2pErrors, ['rule', '[A]=/AE/', '--limit=500'], /WRONG: /],
    ['cpu-profile', () => import('./profile/cpu-profile.js'), [], /Profile saved to/],
  ])(
    '%s',
    async (_name, script, args, expected) => {
      expect(await run(script, args)).toMatch(expected);
    },
    120_000
  );

  it('collision-analysis finds every kind of collision', async () => {
    const output = await run(() => import('./cli/collision-analysis.js'));
    for (const label of [
      'Total words analyzed',
      'Ingglish spellings that match different English words',
      'Homophone groups',
      'Words in homophone groups',
      'False friends involving a common word',
    ]) {
      expect(output).toMatch(new RegExp(`^- ${label}[^:]*: [1-9]`, 'm'));
    }
  });
});
