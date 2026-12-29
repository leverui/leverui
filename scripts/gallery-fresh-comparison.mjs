import { exampleHasRendered, openFirstClosedControl } from './gallery-styles-page.mjs';
import { installStyleComparison } from './split-styles-page.mjs';

const examplePage = '**/iframe.html*';
const headEnd = '</head>';
/** Long enough for an example that loads its content after a delay. */
const settleDelay = 2500;
const openDelay = 450;

/**
 * Load an example with the given stylesheets already in its page, and read every computed
 * style. The styles are there before the example mounts, as they are for a real visitor.
 */
async function loadRows(page, url, sheets, opened) {
  const styles = sheets
    .map(
      /** Wrap one stylesheet for the page head. */
      (css) => `<style>${css}</style>`,
    )
    .join('');
  /** Answer the example page with the stylesheets added to its head. */
  const addStyles = async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    await route.fulfill({ response, body: html.replace(headEnd, `${styles}${headEnd}`) });
  };
  await page.route(examplePage, addStyles);
  try {
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(exampleHasRendered);
    if (opened && (await page.evaluate(openFirstClosedControl))) {
      await page.waitForTimeout(openDelay);
    }
    await page.waitForTimeout(settleDelay);
    await page.evaluate(installStyleComparison, { keepPageStyles: true });
    return await page.evaluate(
      /** Read the computed styles of the whole page. */
      () => window.leveruiStyleComparison.rows(),
    );
  } finally {
    await page.unroute(examplePage, addStyles);
  }
}

/** Say whether two readings of a page hold the same elements with the same styles. */
export function sameRows(first, second) {
  return (
    first.length === second.length &&
    first.every(
      /** Compare one element's styles. */
      (row, index) => row === second[index],
    )
  );
}

/**
 * Compare an example across separate page loads: once under its components' own stylesheets
 * and once under `styles.css`. This suits an example that keeps changing after it mounts,
 * which cannot be compared by swapping stylesheets in place. A second load under `styles.css`
 * tells an example that differs from one that never renders the same way twice.
 */
export async function compareFreshLoads(page, url, ownSheets, allSheets, opened) {
  const expected = await loadRows(page, url, allSheets, opened);
  const actual = await loadRows(page, url, ownSheets, opened);
  if (sameRows(expected, actual)) return { same: true, repeatable: true };
  const again = await loadRows(page, url, allSheets, opened);
  return { same: false, repeatable: sameRows(expected, again) };
}
