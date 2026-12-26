import { describe, expect, it } from 'vitest';
import { loadData, loadJson } from './load-json';

describe('loadJson', () => {
  it('returns null when the JSON file does not exist', async () => {
    // Exercises the defensive catch: readFileSync throws for a missing file.
    expect(await loadJson('this-file-does-not-exist')).toBeNull();
  });
});

describe('loadData', () => {
  it('reads the JSON file when there is one', async () => {
    const data = await loadData<{ name: string }>('../package', () =>
      Promise.reject(new Error('imported'))
    );
    expect(data.name).toBe('@ingglish/dictionary');
  });

  it('imports the module when there is no JSON file', async () => {
    expect(
      await loadData('this-file-does-not-exist', () => Promise.resolve({ default: 'imported' }))
    ).toBe('imported');
  });
});
