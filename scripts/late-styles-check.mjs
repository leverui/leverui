import assert from 'node:assert/strict';
import { withPackedPreview } from './packed-consumer-preview.mjs';

/** The built page to load, and how long its stylesheets take to arrive. */
const pagePath = '/split-styles.html';
const stylesheetDelay = 300;
/** A stylesheet link as the bundler writes it, and the address inside it. */
const stylesheetLink = /<link rel="stylesheet"[^>]*>/g;
const linkAddress = /href="([^"]+)"/;
/** A component on the page whose styles carry a transition. */
const transitioningElement = '.lui-button';

/**
 * Rewrite the page so a script adds its stylesheets. No browser then waits for them before it
 * runs the page's script, which is how Safari treats every page.
 */
function withLateStylesheets(html) {
  const addresses = (html.match(stylesheetLink) ?? []).map(
    /** Read one link's address. */
    (link) => linkAddress.exec(link)?.[1],
  );
  assert.ok(addresses.length > 0 && addresses.every(Boolean), 'The page links no stylesheet.');
  const script = `<script>for (const address of ${JSON.stringify(addresses)}) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = address;
    document.head.append(link);
  }</script>`;
  return html.replace(stylesheetLink, '').replace('<head>', `<head>${script}`);
}

/**
 * Record, inside the page, whether a component mounted before the stylesheets and how many
 * transitions were running once they had loaded.
 */
function recordStyleLoad(selector) {
  const record = { mountedBeforeStyles: false, transitionsAtLoad: 0 };
  window.leveruiLateStyles = record;
  const mounted = new MutationObserver(
    /** Measure the first component as soon as it mounts, as a component of the page would. */
    () => {
      const element = document.querySelector(selector);
      if (!element) return;
      mounted.disconnect();
      record.mountedBeforeStyles = [...document.head.querySelectorAll('link')].some(
        /** Find a stylesheet that has not loaded. */
        (link) => !link.sheet,
      );
      element.getBoundingClientRect();
    },
  );
  mounted.observe(document, { childList: true, subtree: true });
  window.addEventListener(
    'load',
    /** Count the transitions that the arriving stylesheets started. */
    () => {
      record.transitionsAtLoad = document.getAnimations().filter(
        /** Keep transitions and leave out keyframe animations. */
        (animation) => animation instanceof CSSTransition,
      ).length;
    },
  );
}

/** Serve the page with late stylesheets and record how it loads. */
async function serveLateStylesheets(page) {
  await page.route(
    `**${pagePath}`,
    /** Send the rewritten page. */
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, body: withLateStylesheets(await response.text()) });
    },
  );
  await page.route(
    '**/*.css',
    /** Hold each stylesheet back until the page's script has run. */
    async (route) => {
      await new Promise(
        /** Wait before answering. */
        (resolve) => setTimeout(resolve, stylesheetDelay),
      );
      await route.continue();
    },
  );
  await page.addInitScript(recordStyleLoad, transitioningElement);
}

/** Change, inside the page, a color the component animates and report whether a transition starts. */
function startsTransition(selector) {
  const element = document.querySelector(selector);
  element.getBoundingClientRect();
  element.style.backgroundColor = 'rgb(1, 2, 3)';
  return element.getAnimations().length > 0;
}

/** Check the recorded load, then that a component's transition runs once the styles are in. */
async function verifyLoad(page) {
  const record = await page.evaluate(
    /** Read the record with the stylesheets the page still holds from script. */
    () => ({ ...window.leveruiLateStyles, held: document.adoptedStyleSheets.length }),
  );
  assert.equal(record.mountedBeforeStyles, true, 'The page did not mount before its styles.');
  assert.equal(record.transitionsAtLoad, 0, 'Arriving stylesheets started transitions.');
  assert.equal(record.held, 0, 'Transitions are still held after the stylesheets loaded.');
  const running = await page.evaluate(startsTransition, transitioningElement);
  assert.equal(running, true, 'A component does not animate after the stylesheets loaded.');
}

/**
 * Check that components which mount before their stylesheets do not animate from the browser's
 * own styles when the stylesheets arrive, and that their transitions work afterwards.
 */
export async function verifyLateStyles(directory) {
  await withPackedPreview(directory, pagePath, verifyLoad, serveLateStylesheets);
}
