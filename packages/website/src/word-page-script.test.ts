// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const SCRIPT = readFileSync(path.join(__dirname, '../public/word.js'), 'utf8');

describe('word.js', () => {
  const gtag = vi.fn();
  let location: { href: string };
  let handlers: Record<string, (event: unknown) => void>;

  beforeEach(() => {
    gtag.mockClear();
    location = { href: '' };
    handlers = {};
    runInNewContext(SCRIPT, {
      document: {
        addEventListener: (type: string, handler: (event: unknown) => void) => {
          handlers[type] = handler;
        },
      },
      location,
      window: { gtag },
    });
  });

  function submit(className: string, text: string) {
    document.body.innerHTML = `<form class="${className}" data-event="sent"><input name="t"></form>`;
    const form = document.querySelector('form')!;
    form.querySelector('input')!.value = text;
    handlers.submit!({ preventDefault: vi.fn(), target: form });
  }

  it.each([
    ['find', ' Clasps ', '/word/clasps/'],
    ['find', 'two words', '/text/#text=two%20words'],
    ['try', 'colonel', '/text/#text=colonel'],
  ])('%s box: "%s" opens %s', (className, text, expected) => {
    submit(className, text);
    expect(location.href).toBe(expected);
    expect(gtag).toHaveBeenCalledWith('event', 'sent', expect.anything());
  });

  it('ignores an empty box', () => {
    submit('find', '  ');
    expect(location.href).toBe('');
    expect(gtag).not.toHaveBeenCalled();
  });
});
