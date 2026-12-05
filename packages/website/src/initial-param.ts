/**
 * Read a route parameter from the query string, then from the fragment.
 *
 * robots.txt blocks the `?text=`, `?url=`, `?word=` and `?lang=` forms, because
 * they render whatever is passed in and so expose an unbounded set of
 * contentless URLs. A blocked URL that is still linked gets indexed anyway
 * ("Indexed, though blocked by robots.txt"), so internal links use the `#text=`
 * form instead: a fragment is not a URL to a crawler. Query forms keep working
 * for the share links already in the wild.
 */
export function initialParam(name: string): string | undefined {
  const fromSearch = new URLSearchParams(globalThis.location.search).get(name);
  if (fromSearch !== null) {
    return fromSearch;
  }
  return new URLSearchParams(globalThis.location.hash.slice(1)).get(name) ?? undefined;
}
