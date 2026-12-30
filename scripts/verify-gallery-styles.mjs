import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { groupSources, layersSheet, readCssSources, sharedSheet } from './component-css-sheets.mjs';
import { sheetsByHook } from './component-css-triggers.mjs';
import {
  exampleHasRendered,
  openFirstClosedControl,
  readPageHooks,
} from './gallery-styles-page.mjs';
import { galleryPath, readExamples } from './gallery-examples.mjs';
import { compareFreshLoads } from './gallery-fresh-comparison.mjs';
import { installStyleComparison } from './split-styles-page.mjs';
import { serveDirectory } from './static-server.mjs';
import { launchBrowser } from './launch-browser.mjs';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const viewport = { width: 1100, height: 800 };
const pageCount = 6;
const renderDelay = 350;
const openDelay = 450;
const progressInterval = 200;
const shownDifferences = 5;
const renderedState = 'as rendered';
const openedState = 'opened';
/** The examples that had to be compared across separate page loads. */
const freshLoads = [];

/** Read a built stylesheet of the package. */
function readSheet(name) {
  return readFile(join(projectRoot, 'dist', name), 'utf8');
}

/** Read every stylesheet the package ships, and which of them each component hook needs. */
async function readStyles() {
  const { sheets } = groupSources(await readCssSources());
  const byHook = await sheetsByHook(sheets);
  const texts = new Map();
  for (const sheet of sheets.keys()) texts.set(sheet, await readSheet(`styles/${sheet}.css`));
  return {
    all: await readSheet('styles.css'),
    always: [
      await readSheet(`styles/${layersSheet}.css`),
      await readSheet(`styles/${sharedSheet}.css`),
    ],
    byHook,
    texts,
  };
}

/** Give the stylesheets a host loads for the components now on the page, and their names. */
async function ownStyles(page, styles) {
  const names = new Set();
  for (const hook of await page.evaluate(readPageHooks)) {
    for (const sheet of styles.byHook.get(hook) ?? []) names.add(sheet);
  }
  const texts = [...names].map(
    /** Read one component stylesheet. */
    (name) => styles.texts.get(name),
  );
  return { names: [...names].sort(), sheets: [...styles.always, ...texts] };
}

/**
 * Compare the page under its components' own stylesheets with the page under `styles.css`.
 * An example that also differs from itself under `styles.css` is still moving, not wrong.
 */
async function compareState(page, styles, state) {
  /** Compare one stylesheet set with the recorded reference. */
  const compare = (sheets) =>
    page.evaluate(
      /** Run the comparison in the page. */
      (css) => window.leveruiStyleComparison.compare(css),
      sheets,
    );
  await page.evaluate(
    /** Record the page under the whole stylesheet. */
    (css) => window.leveruiStyleComparison.recordReference(css),
    [styles.all],
  );
  const own = await ownStyles(page, styles);
  const differences = await compare(own.sheets);
  if (!differences.length) return undefined;
  const moving = (await compare([styles.all])).length > 0;
  return { state, moving, sheets: own.names, ownSheets: own.sheets, differences };
}

/** Check one example as it renders, and again with its first closed control opened. */
async function verifyExample(page, url, styles) {
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(exampleHasRendered);
  await page.waitForTimeout(renderDelay);
  await page.evaluate(installStyleComparison, { keepPageStyles: true });
  const results = [await compareState(page, styles, renderedState)];
  if (await page.evaluate(openFirstClosedControl)) {
    await page.waitForTimeout(openDelay);
    results.push(await compareState(page, styles, openedState));
  }
  return results.filter(Boolean);
}

/**
 * Settle an example that kept changing while its stylesheets were swapped: compare it again
 * across separate page loads.
 */
async function settleMoving(page, url, result, styles) {
  if (!result.moving) return result;
  freshLoads.push(url);
  const opened = result.state === openedState;
  const fresh = await compareFreshLoads(page, url, result.ownSheets, [styles.all], opened);
  if (fresh.same) return undefined;
  return { ...result, moving: false, differences: [], unrepeatable: !fresh.repeatable };
}

/** Take examples from the shared list until none is left. */
async function verifyExamples(browser, origin, pending, styles, found) {
  const page = await browser.newPage({ viewport });
  for (let id = pending.shift(); id; id = pending.shift()) {
    const url = `${origin}/iframe.html?id=${id}&viewMode=story`;
    try {
      for (const result of await verifyExample(page, url, styles)) {
        const settled = await settleMoving(page, url, result, styles);
        if (settled) found.push({ id, ...settled });
      }
    } catch (error) {
      found.push({ id, state: 'error', sheets: [], differences: [], error });
    }
    if (pending.length && pending.length % progressInterval === 0) {
      console.log(`${pending.length} examples left`);
    }
  }
  await page.close();
}

/** Print each example that differs or failed. */
function report(found) {
  for (const { id, state, sheets, differences, error, unrepeatable } of found) {
    const kind = unrepeatable ? 'renders differently on every load' : 'differs';
    console.log(`${id} (${state}): ${error ?? kind} | sheets: ${sheets.join(', ')}`);
    for (const { name, property } of differences.slice(0, shownDifferences)) {
      console.log(`  ${name} | ${property}`);
    }
  }
}

const styles = await readStyles();
const directory = galleryPath();
const examples = await readExamples(directory);
const total = examples.length;
const server = await serveDirectory(directory);
const browser = await launchBrowser();
const found = [];
try {
  await Promise.all(
    Array.from({ length: pageCount }, () =>
      verifyExamples(browser, server.origin, examples, styles, found),
    ),
  );
} finally {
  await browser.close();
  server.stop();
}
report(found);
assert.equal(found.length, 0, `${found.length} of ${total} examples render differently.`);
console.log(
  `${total} examples render the same under their components' own stylesheets ` +
    `(${freshLoads.length} compared across separate page loads).`,
);
