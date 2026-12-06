import { readFileSync } from 'node:fs';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const SCRIPT = readFileSync(path.join(__dirname, '../public/ga.js'), 'utf8');

function visit({ referrer = '', webdriver = false }) {
  const handlers = new Map<string, (event: { isTrusted: boolean }) => void>();
  const appendChild = vi.fn();
  const window: Record<string, unknown> & { dataLayer?: unknown[] } = {
    addEventListener: (type: string, handler: (event: { isTrusted: boolean }) => void) => {
      handlers.set(type, handler);
    },
    removeEventListener: (type: string) => {
      handlers.delete(type);
    },
  };
  runInNewContext(SCRIPT, {
    document: { createElement: () => ({}), head: { appendChild }, referrer },
    navigator: { webdriver },
    window,
  });
  return { appendChild, handlers, window };
}

describe('ga.js', () => {
  it('counts a visit from a link or search at once', () => {
    const { appendChild } = visit({ referrer: 'https://www.google.com/' });
    expect(appendChild).toHaveBeenCalledWith({
      async: true,
      src: 'https://www.googletagmanager.com/gtag/js?id=G-2RPKS54P74',
    });
  });

  it('counts a visit with no referrer once, when someone first does something', () => {
    const { appendChild, handlers } = visit({});
    const pointermove = handlers.get('pointermove')!;
    expect(appendChild).not.toHaveBeenCalled();
    pointermove({ isTrusted: false });
    expect(appendChild).not.toHaveBeenCalled();
    pointermove({ isTrusted: true });
    expect(appendChild).toHaveBeenCalledTimes(1);
    expect(handlers.size).toBe(0);
  });

  it('never counts an automated browser', () => {
    const { appendChild, handlers } = visit({ referrer: 'https://x.test/', webdriver: true });
    expect(appendChild).not.toHaveBeenCalled();
    expect(handlers.size).toBe(0);
  });

  it('queues the page view until Google Analytics loads', () => {
    expect(visit({}).window.dataLayer).toHaveLength(2);
  });
});
