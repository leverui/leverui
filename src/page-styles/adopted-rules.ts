/** Report whether script can add a stylesheet to the page, which older browsers cannot. */
export function canAdoptStylesheets(page: Document, view: Window & typeof globalThis): boolean {
  return (
    'adoptedStyleSheets' in page &&
    typeof view.CSSStyleSheet === 'function' &&
    'replaceSync' in view.CSSStyleSheet.prototype
  );
}

/** Add a stylesheet with the given rules to the page. */
export function adoptRules(
  page: Document,
  view: Window & typeof globalThis,
  rules: string,
): CSSStyleSheet {
  const sheet = new view.CSSStyleSheet();
  sheet.replaceSync(rules);
  page.adoptedStyleSheets = [...page.adoptedStyleSheets, sheet];
  return sheet;
}

/** Take a stylesheet that script added out of the page. */
export function removeRules(page: Document, sheet: CSSStyleSheet): void {
  page.adoptedStyleSheets = page.adoptedStyleSheets.filter(
    /** Keep every stylesheet but the one being taken out. */
    (adopted) => adopted !== sheet,
  );
}

/**
 * Apply the page's pending styles, then take out a stylesheet that kept transitions off.
 *
 * Measuring the page makes the browser apply the styles now, while the stylesheet is still in
 * place. Taking it out afterwards changes only `transition`, which starts nothing.
 */
export function applyStylesThenRemove(page: Document, sheet: CSSStyleSheet): void {
  page.documentElement.getBoundingClientRect();
  removeRules(page, sheet);
}
