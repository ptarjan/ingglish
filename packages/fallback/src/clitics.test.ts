import { describe, expect, it } from 'vitest';
import { type Clitic, translateUnknown } from './index';

describe('translateUnknown with an apostrophe ending', () => {
  it.each<[string, Clitic, string]>([
    // custom, initialism, British spelling, compound, stemming and letter rules
    ['netflix', 's', 'netfliksiz'],
    ['omg', 's', 'ohemjeez'],
    ['colour', 's', 'kuhlerz'],
    ['github', 's', 'githuhbz'],
    ['ghosting', 'll', 'gohstinguhl'],
    ['gardiner', 'd', 'gardinerd'],
    ['gardiner', 've', 'gardineruhv'],
    ['frodo', 're', 'frohdoher'],
    ['frodo', 'm', 'frohdohm'],
    // a word without a sound of its own
    ['hh', 's', ''],
  ])("%s'%s → %s", (word, clitic, expected) => {
    expect(translateUnknown(word, 'ingglish', undefined, undefined, clitic)).toBe(expected);
  });
});
