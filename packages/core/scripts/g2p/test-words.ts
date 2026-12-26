import { parseLimit } from '../limit.js';

/** The dictionary words the letter-to-sound rules are tested on: letters only, three or more. */
export function testWords(dict: Record<string, string[]>): string[] {
  return Object.keys(dict)
    .filter((word) => /^[a-z]{3,}$/i.test(word))
    .slice(0, parseLimit());
}
