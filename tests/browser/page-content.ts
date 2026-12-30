import type { Page } from '@playwright/test';

/** Storybook's last render phase, reached once a story and its checks have run. */
const finishedPhase = 'finished';

/** The part of Storybook's preview that reports how far the current story has got. */
interface StorybookWindow extends Window {
  __STORYBOOK_PREVIEW__?: { currentRender?: { phase?: string } };
}

/** Report whether the page is not a Storybook page or its story has finished. */
function storybookHasFinished(phase: string): boolean {
  const preview = (window as StorybookWindow).__STORYBOOK_PREVIEW__;
  return !preview || preview.currentRender?.phase === phase;
}

/** Report whether the document and its resources have loaded. */
function documentHasLoaded(): boolean {
  return document.readyState === 'complete';
}

/**
 * Replace the page's document and wait until the new document has loaded.
 *
 * A Storybook page keeps importing modules after its load event. Replacing it at that moment can
 * leave the new document loading forever in Firefox, so the story finishes first. The wait for
 * the new document reads its own state, because Playwright's load wait sometimes never ends in
 * Firefox although the document has loaded.
 */
export async function setPageContent(page: Page, html: string): Promise<void> {
  await page.waitForFunction(storybookHasFinished, finishedPhase);
  await page.setContent(html, { waitUntil: 'commit' });
  await page.waitForFunction(documentHasLoaded);
}
