import { sameRows } from './gallery-fresh-comparison.mjs';
import { installStyleComparison } from './split-styles-page.mjs';

const renderDelay = 800;
const stylesheetRequest = '**/*.css';
const differsAcrossLoads = 'renders differently under styles.css on a fresh load';
const neverTheSame = 'never renders the same way twice, so it cannot be compared';

/** Wait until the examples have mounted and had time to settle. */
async function waitForExamples(page) {
  // An example can have no height, such as an absolutely placed one, so wait for it to exist.
  await page.locator('[data-guide]').first().waitFor({ state: 'attached' });
  await page.waitForTimeout(renderDelay);
  await page.evaluate(installStyleComparison);
}

/** Load the page again and read every computed style, under its bundle or the given CSS. */
async function readFreshRows(page, css) {
  /** Answer each stylesheet request with the given CSS. */
  const useCss = (route) => route.fulfill({ contentType: 'text/css', body: css });
  if (css) await page.route(stylesheetRequest, useCss);
  try {
    await page.reload({ waitUntil: 'load' });
    await waitForExamples(page);
    return await page.evaluate(
      /** Read the computed styles of the whole page. */
      () => window.leveruiStyleComparison.rows(),
    );
  } finally {
    if (css) await page.unroute(stylesheetRequest, useCss);
  }
}

/**
 * Compare a page that keeps changing across separate loads: one under its bundle and one
 * under `styles.css`. A second load under the bundle tells a page that differs from one
 * that never renders the same way twice.
 */
async function compareFreshLoads(page, allStyles) {
  const expected = await readFreshRows(page, allStyles);
  const actual = await readFreshRows(page);
  if (sameRows(expected, actual)) return { differences: [] };
  const repeatable = sameRows(actual, await readFreshRows(page));
  return { differences: [], error: repeatable ? differsAcrossLoads : neverTheSame };
}

/**
 * Compare the page as its bundle styled it with the page under the whole `styles.css`. A page
 * that also differs from itself is still moving, so it is compared across separate loads.
 */
export async function comparePage(page, allStyles) {
  await waitForExamples(page);
  /** Compare one stylesheet set with the page as the bundle styled it. */
  const compare = (sheets) =>
    page.evaluate(
      /** Run the comparison in the page. */
      (css) => window.leveruiStyleComparison.compare(css),
      sheets,
    );
  await page.evaluate(
    /** Record the page as the bundle styled it. */
    () => window.leveruiStyleComparison.recordReference(),
  );
  const differences = await compare([allStyles]);
  const moving = differences.length > 0 && (await compare(null)).length > 0;
  return moving ? compareFreshLoads(page, allStyles) : { differences };
}
