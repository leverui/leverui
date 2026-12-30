import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/dom';
import { flush } from 'solid-js';
import { afterAll, beforeAll, expect, inject } from 'vitest';
import { sheetsLoadedBy, watchHooks } from './support/hook-coverage';

// Solid 2 applies signal writes on its next flush. Flush after each dispatched
// event so assertions see the DOM the event produced.
configure({
  /** Apply Solid's queued writes after the event dispatch. */
  eventWrapper(dispatch) {
    const result = dispatch();
    flush();
    return result;
  },
  /** Apply Solid's queued writes after an async wait settles. */
  async asyncWrapper(run) {
    const result = await run();
    flush();
    return result;
  },
});

// A host gets a component's styles through the modules it bundles. Check that every styled
// class a test puts on the page belongs to a stylesheet that the modules it imports load.
let stopWatchingHooks: (() => Set<string>) | undefined;

beforeAll(() => {
  stopWatchingHooks = watchHooks(document);
});

afterAll(() => {
  const { testPath } = expect.getState();
  const hooks = stopWatchingHooks?.() ?? new Set<string>();
  if (!testPath || !hooks.size) return;
  const styledHooks = inject('styledHooks');
  const loaded = sheetsLoadedBy(testPath, styledHooks);
  const missing = new Set<string>();
  for (const hook of hooks) {
    for (const sheet of styledHooks[hook] ?? []) if (!loaded.has(sheet)) missing.add(sheet);
  }
  expect([...missing], 'Stylesheets of rendered classes that no imported module loads').toEqual([]);
});
