/** The relation that marks a link as a stylesheet, and the one that marks it as an optional theme. */
const stylesheetRelation = 'stylesheet';
const alternateRelation = 'alternate';

/** The document state once every stylesheet has loaded or failed. */
const loadedState = 'complete';

/** The events that end a link's loading. */
const settledEvents = ['load', 'error'] as const;

/** Every element inside a Lever UI component, and the boxes its stylesheets generate. */
const heldElements = ['[class*="lui-"]', '[class*="lui-"] *'].flatMap(
  /** List an element with its generated boxes. */
  (element) => [element, `${element}::before`, `${element}::after`],
);

/** The rule that keeps those elements from starting a transition. */
const holdRule = `${heldElements.join(',')}{transition:none!important}`;

/** Report whether a link is a stylesheet the page still waits for. */
function isLoading(link: HTMLLinkElement, view: Window): boolean {
  if (link.sheet || link.disabled || !link.href) return false;
  if (!link.relList.contains(stylesheetRelation)) return false;
  if (link.relList.contains(alternateRelation)) return false;
  return !link.media || view.matchMedia(link.media).matches;
}

/** List the stylesheets in the page's head that have not loaded yet. */
function loadingStylesheets(page: Document, view: Window): HTMLLinkElement[] {
  return [...page.head.querySelectorAll('link')].filter(
    /** Keep the links that are still loading. */
    (link) => isLoading(link, view),
  );
}

/** Wait until a target fires one of the given events. */
function eventFired(target: EventTarget, names: readonly string[]): Promise<void> {
  return new Promise(
    /** Resolve on the first of the events. */
    (resolve) => {
      /** Resolve without passing the event on. */
      const finish = (): void => resolve();
      for (const name of names) target.addEventListener(name, finish, { once: true });
    },
  );
}

/** Report whether script can add a stylesheet to the page, which older browsers cannot. */
function canAdoptStylesheets(page: Document, view: Window & typeof globalThis): boolean {
  return (
    'adoptedStyleSheets' in page &&
    typeof view.CSSStyleSheet === 'function' &&
    'replaceSync' in view.CSSStyleSheet.prototype &&
    typeof view.matchMedia === 'function'
  );
}

/**
 * Apply the loaded stylesheets, then let transitions run again.
 *
 * Measuring the page makes the browser apply the styles now, while the hold is still in place.
 * Lifting the hold afterwards changes only `transition`, which starts nothing.
 */
function release(page: Document, hold: CSSStyleSheet): void {
  page.documentElement.getBoundingClientRect();
  page.adoptedStyleSheets = page.adoptedStyleSheets.filter(
    /** Keep every stylesheet but the hold. */
    (sheet) => sheet !== hold,
  );
}

/**
 * Keep Lever UI's elements from starting transitions while the page's stylesheets load.
 *
 * Safari runs a page's script before the stylesheets in its head have loaded. If anything then
 * measures the page, Safari gives each element the browser's own style, and once the stylesheets
 * arrive it animates every property with a transition from that style to the real one. Other
 * browsers run the script after the stylesheets, find nothing loading here, and do nothing.
 */
export function holdTransitionsWhileStylesLoad(page: Document): void {
  const view = page.defaultView;
  if (!view || !page.head || page.readyState === loadedState) return;
  if (!canAdoptStylesheets(page, view)) return;
  const loading = loadingStylesheets(page, view);
  if (loading.length === 0) return;
  const hold = new view.CSSStyleSheet();
  hold.replaceSync(holdRule);
  page.adoptedStyleSheets = [...page.adoptedStyleSheets, hold];
  const stylesheetsSettled = Promise.all(
    loading.map(
      /** Wait for one stylesheet to load or fail. */
      (link) => eventFired(link, settledEvents),
    ),
  );
  // A stylesheet that failed before this ran fires no further event, so the window's load ends the wait.
  void Promise.race([stylesheetsSettled, eventFired(view, ['load'])]).then(
    /** Lift the hold once the stylesheets are in. */
    () => release(page, hold),
  );
}
