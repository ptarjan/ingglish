import { expect, it } from 'vitest';

it('does nothing when the dictionaries exist', async () => {
  const { main } = await import('./ensure-dictionaries.cjs');
  expect(() => main()).not.toThrow();
});
