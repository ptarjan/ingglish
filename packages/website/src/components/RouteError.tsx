import { useEffect } from 'react';
import { isRouteErrorResponse, useRouteError } from 'react-router';

/** Shown for an address no route matches, and for a page that crashed while rendering. */
export default function RouteError() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  const heading = notFound ? 'Page not found' : 'Something went wrong';

  useEffect(() => {
    document.title = `${heading} | Ingglish`;
  }, [heading]);

  // Plain anchors: a full page load is the way out of a crashed app, and /words/
  // is a static page rather than an app route.
  return (
    <div className="app">
      <main className="main">
        <div className="error-screen">
          <h1>{heading}</h1>
          <p>
            {notFound
              ? 'There is nothing at this address.'
              : 'This page stopped working. Reloading usually fixes it.'}
          </p>
          <p>
            <a href="/text/">Translate some text</a> · <a href="/words/">Look up a word</a> ·{' '}
            <a href="/">Home</a>
          </p>
        </div>
      </main>
    </div>
  );
}
