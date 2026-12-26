/**
 * @vitest-environment jsdom
 */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { loadLangDict } from 'ingglish';
import { afterEach, beforeAll, expect, it } from 'vitest';
import { useCustomMapping } from '../hooks/useCustomMapping';
import MappingEditor from './MappingEditor';

function Editor() {
  return <MappingEditor mapping={useCustomMapping()} />;
}

beforeAll(() => loadLangDict('en'), 60_000);

afterEach(() => {
  cleanup();
  localStorage.clear();
});

/** The row for the sound written `ipa`. */
const row = (ipa: string) => {
  const cells = [...document.querySelectorAll('.ipa-cell')];
  return cells.find((cell) => cell.textContent === ipa)!.parentElement!;
};
const box = (ipa: string) => row(ipa).querySelector('input')!;
const type = (ipa: string, value: string) => {
  fireEvent.focus(box(ipa));
  fireEvent.change(box(ipa), { target: { value } });
};
const isChanged = (ipa: string) => row(ipa).querySelector('.cell-changed') !== null;
const stressLabels = () =>
  [...document.querySelectorAll('.stress-variant-row .default-cell')].map((el) => el.textContent);

it('respells a sound and its examples, and restores the default when cleared', () => {
  render(<Editor />);
  expect(row('æ').textContent).toContain('bad\u00A0(bad)');
  type('æ', 'q');
  expect(row('æ').textContent).toContain('bad\u00A0(bqd)');
  expect(isChanged('æ')).toBe(true);

  type('æ', '');
  expect(box('æ').value).toBe('');
  fireEvent.blur(box('æ'));
  expect(box('æ').value).toBe('a');
  expect(isChanged('æ')).toBe(false);
});

it('warns when two sounds share a spelling', () => {
  render(<Editor />);
  expect(document.querySelector('.duplicate-warnings')).toBeNull();
  type('æ', 'e');
  expect(screen.getByText(/^"e" spells/).textContent).toBe('"e" spells æ, ɛ');
  expect(document.querySelectorAll('.cell-duplicate')).toHaveLength(2);
});

it('keeps the r after a vowel before R', () => {
  render(<Editor />);
  const before = document.querySelectorAll('.r-colored-input');
  expect(before).toHaveLength(7);
  const inputs = [...before].map((cell) => cell.querySelector('input')!);
  expect(inputs.map((input) => input.value)).toEqual(['ai', 'ee', 'a', 'u', 'o', 'uh', 'e']);
  for (const input of [inputs[0]!, inputs[6]!]) {
    fireEvent.change(input, { target: { value: 'x' } });
  }
  expect(JSON.parse(localStorage.getItem('experimentMapping')!)).toEqual({
    phonemeMap: { ER: 'xr' },
    rColoredPrefixes: { EH: 'x' },
  });
});

it('adds a row per stress in advanced mode, with only the schwa shown otherwise', () => {
  render(<Editor />);
  expect(stressLabels()).toEqual(['unstressed']);
  fireEvent.click(screen.getByRole('checkbox'));
  expect(stressLabels().slice(0, 3)).toEqual(['unstressed', 'primary stress', 'secondary stress']);
  expect(localStorage.getItem('advancedMode')).toBe('true');
});
