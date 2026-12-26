import { expect, it, vi } from 'vitest';
import { main } from './profile-page';

it('times every phase', async () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  await main(1);
  const output = log.mock.calls.join('\n');
  log.mockRestore();
  for (const phase of ['Collect the text nodes', 'Apply them with tooltips']) {
    expect(output).toMatch(new RegExp(`${phase} +avg +\\d`));
  }
}, 60_000);
