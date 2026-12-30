import { adoptRules, applyStylesThenRemove, canAdoptStylesheets } from './adopted-rules';

/** Every element on the page, and the boxes its styles generate. */
const everyElement = ['*', '*::before', '*::after'];

/** The rule that keeps every element from starting a transition. */
const stillRule = `${everyElement.join(',')}{transition:none!important}`;

/**
 * Make a change that recolors the whole page without any element animating it.
 *
 * An element with a transition would fade to its new color at its own speed while the rest of
 * the page changes at once, which shows as a flicker. A browser that cannot add a stylesheet
 * from script still gets the change, with its transitions.
 */
export function changeWithoutTransitions(page: Document, change: () => void): void {
  const view = page.defaultView;
  if (!view || !canAdoptStylesheets(page, view)) {
    change();
    return;
  }
  const still = adoptRules(page, view, stillRule);
  try {
    change();
  } finally {
    applyStylesThenRemove(page, still);
  }
}
