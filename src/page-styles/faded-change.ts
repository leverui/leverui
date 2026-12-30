import { adoptRules, canAdoptStylesheets, removeRules } from './adopted-rules';
import { changeWithoutTransitions } from './still-change';

/** The setting of a reader who asked the device for less motion. */
const reducedMotionQuery = '(prefers-reduced-motion: reduce)';

/** The document state in which the browser draws the page. */
const drawnState = 'visible';

/** The CSS variable an app sets to change how long the fade takes. */
const fadeDurationVariable = '--lui-color-mode-fade-duration';

/** How long the fade takes when the app sets no duration. */
const defaultFadeDuration = '300ms';

/**
 * Every part of the browser's fade: the pictures before and after the change, and the box that
 * holds each pair. `*` covers the whole page and any element the app's CSS fades on its own, so
 * all of them take the same time.
 */
const fadeParts = [
  '::view-transition-group(*)',
  '::view-transition-old(*)',
  '::view-transition-new(*)',
];

/** The rule that sets how long the browser takes to fade from one picture to the other. */
const fadeRule = `${fadeParts.join(',')}{animation-duration:var(${fadeDurationVariable},${defaultFadeDuration})}`;

/** Report whether the reader asked the device for less motion. */
function prefersReducedMotion(view: Window): boolean {
  return typeof view.matchMedia === 'function' && view.matchMedia(reducedMotionQuery).matches;
}

/** Report whether the browser can fade the page from one look to another, and the reader wants it. */
function canFade(page: Document, view: Window & typeof globalThis): boolean {
  return (
    typeof page.startViewTransition === 'function' &&
    canAdoptStylesheets(page, view) &&
    page.visibilityState === drawnState &&
    !prefersReducedMotion(view)
  );
}

/** Do nothing with a fade the browser gave up on, because the change is still made. */
function ignoreSkippedFade(): void {
  // The browser makes the change at once when it skips a fade, for example in a hidden tab.
}

/**
 * Make a change that recolors the whole page, and fade from the old look to the new one.
 *
 * The browser takes a picture of the page, makes the change, and fades the picture out over the
 * changed page, so every element changes together. The change is made a moment after this
 * returns. Without browser support, in a hidden tab, or for a reader who asked for less motion,
 * the change is made at once.
 */
export function changeWithFade(page: Document, change: () => void): void {
  const view = page.defaultView;
  if (!view || !canFade(page, view)) {
    changeWithoutTransitions(page, change);
    return;
  }
  const fade = adoptRules(page, view, fadeRule);
  const transition = page.startViewTransition(
    /** Make the change once the browser has its picture of the old look. */
    () => changeWithoutTransitions(page, change),
  );
  /** Take the fade's rule out once the fade is over. */
  const end = (): void => removeRules(page, fade);
  transition.ready.catch(ignoreSkippedFade);
  void transition.finished.then(end, end);
}
