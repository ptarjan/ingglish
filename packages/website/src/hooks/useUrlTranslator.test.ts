/**
 * @vitest-environment jsdom
 */
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useUrlTranslator } from './useUrlTranslator';

const translateDOM = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('@ingglish/dom', () => ({ translateDOM }));
vi.mock('ingglish', () => ({
  loadLangDict: vi.fn().mockResolvedValue(undefined),
  translateSyncWithMapping: vi.fn(),
}));

const PAGE = 'https://example.com/path/page.html';
const fetchPage = vi.fn((_url: string) =>
  Promise.resolve(new Response('<html><body><p id="end">Hello</p></body></html>'))
);

/** An iframe that parses its srcdoc and reports the load, which jsdom may not. */
function fakeIframe(): HTMLIFrameElement {
  const iframe = Object.assign(new EventTarget(), { contentDocument: null as Document | null });
  Object.defineProperty(iframe, 'srcdoc', {
    set(html: string) {
      iframe.contentDocument = new DOMParser().parseFromString(html, 'text/html');
      queueMicrotask(() => iframe.dispatchEvent(new Event('load')));
    },
  });
  return iframe as unknown as HTMLIFrameElement;
}

/** The addresses fetched through the proxy, oldest first. */
const fetched = () =>
  fetchPage.mock.calls.map(([url]) => decodeURIComponent(url.split('url=')[1]!));

function clickLink(href: string, origin = 'null'): void {
  act(() => {
    globalThis.dispatchEvent(
      new MessageEvent('message', { data: { href, type: 'ingglish-link-click' }, origin })
    );
  });
}

async function goBackTo(state: unknown): Promise<void> {
  await act(() => {
    globalThis.dispatchEvent(new PopStateEvent('popstate', { state }));
    return Promise.resolve();
  });
}

async function openPage() {
  const onNavigate = vi.fn();
  const { result } = renderHook(() => useUrlTranslator({ onNavigate }));
  result.current.iframeRef.current = fakeIframe();
  await act(() => result.current.translateUrl(PAGE));
  return { onNavigate, result };
}

describe('useUrlTranslator', () => {
  const scrollIntoView = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchPage);
    vi.stubGlobal('CSS', { escape: (id: string) => id });
    Element.prototype.scrollIntoView = scrollIntoView;
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it('loads a page through the proxy and translates it', async () => {
    const { onNavigate, result } = await openPage();
    expect(result.current.error).toBeNull();
    expect(result.current.hasContent).toBe(true);
    expect(fetched()).toEqual([PAGE]);
    expect(translateDOM).toHaveBeenCalledOnce();
    expect(onNavigate).toHaveBeenCalledWith(PAGE, undefined);
  });

  it('follows a link of the page, relative to its address', async () => {
    const { result } = await openPage();
    clickLink('../other.html');
    await waitFor(() => {
      expect(fetched()).toEqual([PAGE, 'https://example.com/other.html']);
    });
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
  });

  it.each([
    ['a message from another site', '/other.html', 'https://evil.com'],
    ['a javascript: link', 'javascript:alert(1)', 'null'],
    ['an address that does not parse', 'https://', 'null'],
  ])('ignores %s', async (_what, href, origin) => {
    await openPage();
    clickLink(href, origin);
    expect(fetched()).toEqual([PAGE]);
  });

  it('scrolls to a heading of the loaded page instead of loading it again', async () => {
    const { onNavigate, result } = await openPage();
    clickLink(`${PAGE}#end`);
    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(result.current.url).toBe(`${PAGE}#end`);
    expect(onNavigate).toHaveBeenLastCalledWith(`${PAGE}#end`);
    expect(fetched()).toEqual([PAGE]);
  });

  it('goes back to an earlier page, and to an empty translator before the first', async () => {
    const { result } = await openPage();
    await goBackTo({ translatorUrl: 'https://example.com/first' });
    await waitFor(() => {
      expect(fetched()).toEqual([PAGE, 'https://example.com/first']);
    });
    await goBackTo(null);
    expect(result.current).toMatchObject({ error: null, hasContent: false, url: '' });
  });
});
