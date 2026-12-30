import type { Locator, Page } from '@playwright/test';

/** Paste text into a field through the clipboard path each browser allows in tests. */
export async function pasteText(page: Page, target: Locator, text: string): Promise<void> {
  if (page.context().browser()?.browserType().name() === 'chromium') {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.evaluate(
      /** Put the text onto the browser clipboard for a real paste. */
      (value) => navigator.clipboard.writeText(value),
      text,
    );
    await target.press('ControlOrMeta+V');
    return;
  }

  await target.focus();
  await target.evaluate(
    /** Dispatch the same browser paste event where clipboard grants are unavailable. */
    (element, value) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain', value);
      const pasteEvent = new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        clipboardData,
      });
      if (pasteEvent.clipboardData?.getData('text/plain') !== value) {
        Object.defineProperty(pasteEvent, 'clipboardData', { value: clipboardData });
      }
      element.dispatchEvent(pasteEvent);
    },
    text,
  );
}
