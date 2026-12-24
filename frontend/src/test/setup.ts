import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom has no media queries. A visitor without preferences is the default; a test may put another in its place.
window.matchMedia = (query) => Object.assign(new EventTarget(), {
  matches: false, media: query, onchange: null, addListener: () => undefined, removeListener: () => undefined,
}) as MediaQueryList;

afterEach(cleanup);
