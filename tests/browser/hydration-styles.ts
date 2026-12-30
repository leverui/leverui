import { expect, type Page } from '@playwright/test';

/** One style element: its CSS, and the file the dev server loaded it from, if any. */
interface StyleRecord {
  css: string;
  source: string | null;
}

/** The dev server names the file each imported stylesheet came from. */
const sourceAttribute = 'data-vite-dev-id';
/** A stylesheet that the package's own modules import. */
const packageStylesheet = /\/dist\/styles\/[a-z0-9-]+\.css$/;

/** Read every style element on the page. */
async function readStyles(page: Page): Promise<StyleRecord[]> {
  return page.locator('style').evaluateAll(
    /** Keep each style element's CSS and source file. */
    (elements, attribute) =>
      elements.map(
        /** Record one style element. */
        (element) => ({
          css: element.textContent ?? '',
          source: element.getAttribute(attribute),
        }),
      ),
    sourceAttribute,
  );
}

/** Record the CSS of every style element the server sent, before hydration. */
export async function readServerStyles(page: Page): Promise<string[]> {
  const styles = await readStyles(page);
  return styles.map(
    /** Keep the CSS of one style element. */
    (style) => style.css,
  );
}

/**
 * Check that hydration kept the server's styles as they were. The only styles it may add are
 * the stylesheets the package's modules import, which arrive with the components.
 */
export async function expectHydrationKeptStyles(page: Page, serverStyles: string[]): Promise<void> {
  const styles = await readStyles(page);
  const remaining = styles
    .filter(
      /** Leave out the stylesheets that came with the package's components. */
      (style) => !(style.source && packageStylesheet.test(style.source)),
    )
    .map(
      /** Keep the CSS of one style element. */
      (style) => style.css,
    );
  expect(remaining).toEqual(serverStyles);
}
