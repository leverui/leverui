import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from '@playwright/test';

/** The engines a check can run in, by the name LEVERUI_BROWSER gives. */
const engines = { chromium, firefox, webkit };

/** The engine the checks use when LEVERUI_BROWSER is not set. */
const defaultEngine = 'chromium';

/**
 * Launch the browser a check runs in. LEVERUI_BROWSER names the engine.
 * LEVERUI_BROWSER_CHANNEL names an installed build of it, such as
 * "moz-firefox" for the Firefox on this machine.
 */
export function launchBrowser() {
  const name = process.env.LEVERUI_BROWSER ?? defaultEngine;
  const engine = engines[name];
  assert.ok(engine, `LEVERUI_BROWSER must be one of ${Object.keys(engines).join(', ')}.`);
  const channel = process.env.LEVERUI_BROWSER_CHANNEL;
  return engine.launch(channel ? { channel } : {});
}

/** The engine whose clicks leave focus where it was, as macOS controls do. */
const clickKeepsFocusEngine = 'webkit';

/** Report whether clicking a checkbox, or its label, moves focus to it in the page's browser. */
export function clickFocusesControls(page) {
  return page.context().browser()?.browserType().name() !== clickKeepsFocusEngine;
}
