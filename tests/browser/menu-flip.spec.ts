import { expect, test, type Locator, type Page } from '@playwright/test';

const storyUrl = '/iframe.html?id=components-menu-nested--edge-submenu';
/** A window with no room for the submenu on the right of its menu. */
const narrowWindow = { width: 640, height: 480 };
/** A window with room for the submenu on the right of its menu. */
const wideWindow = { width: 1000, height: 480 };
/** Longer than the open animation, so a replayed animation would have started. */
const afterOpenAnimation = 300;

/** What the page records about the submenu. */
interface SubmenuRecord {
  /** The name of every animation that started on the submenu. */
  animations: string[];
  /** The submenu's opacity and animation each time it was open but not yet placed. */
  unplaced: { opacity: string; animation: string }[];
}

declare global {
  interface Window {
    submenuRecord: SubmenuRecord;
  }
}

/** Record the submenu's animations, and how it looks while it waits for the positioner. */
function recordSubmenu(): void {
  const submenu = '[data-testid="edge-child-content"]';
  const record: SubmenuRecord = (window.submenuRecord = { animations: [], unplaced: [] });
  document.addEventListener(
    'animationstart',
    /** Keep the animations that start on the submenu itself. */
    (event) => {
      if (event.target instanceof Element && event.target.matches(submenu)) {
        record.animations.push(event.animationName);
      }
    },
    true,
  );
  new MutationObserver(
    /** Look at the submenu right after it opens, before the positioner has run. */
    () => {
      const unplaced = document.querySelector(
        `${submenu}[data-state="open"]:not([data-open-placement])`,
      );
      if (!unplaced) return;
      const style = getComputedStyle(unplaced);
      record.unplaced.push({ opacity: style.opacity, animation: style.animationName });
    },
  ).observe(document, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['data-state', 'data-open-placement'],
  });
}

/** Read what the page recorded, and start a fresh record. */
async function takeRecord(page: Page): Promise<SubmenuRecord> {
  return page.evaluate(
    /** Hand back the record and empty it for the next step. */
    () => {
      const taken = { ...window.submenuRecord };
      window.submenuRecord.animations = [];
      window.submenuRecord.unplaced = [];
      return taken;
    },
  );
}

/** Wait until no animation is running on the submenu. */
async function animationsFinished(submenu: Locator): Promise<void> {
  await expect
    .poll(
      /** Count the animations still running on the submenu. */
      () =>
        submenu.evaluate(
          /** Read the running animations in the page. */
          (element) => element.getAnimations().length,
        ),
    )
    .toBe(0);
}

/** Open the menu and its submenu in a window of the given size. */
async function openSubmenu(page: Page, size: { width: number; height: number }): Promise<Locator> {
  await page.setViewportSize(size);
  await page.addInitScript(recordSubmenu);
  await page.goto(storyUrl);
  await page.getByTestId('edge-menu-trigger').click();
  await expect(page.getByTestId('edge-parent-content')).toBeVisible();
  await page.getByTestId('edge-menu-item').hover();
  const submenu = page.getByTestId('edge-child-content');
  await expect(submenu).toBeVisible();
  return submenu;
}

/** Slide in once, from the side the submenu lands on, and stay unseen until it is placed. */
async function verifiesFlipOnOpen({ page }: { page: Page }): Promise<void> {
  const submenu = await openSubmenu(page, narrowWindow);
  await expect(submenu).toHaveAttribute('data-placement', 'left-start');
  await expect(submenu).toHaveAttribute('data-open-placement', 'left-start');
  await animationsFinished(submenu);

  const record = await takeRecord(page);
  expect(record.animations.sort()).toEqual(['fade-in', 'slide-from-right']);
  expect(record.unplaced.length).toBeGreaterThan(0);
  for (const seen of record.unplaced) expect(seen).toEqual({ opacity: '0', animation: 'none' });
}

test('Menu submenu that flips at the window edge slides in once', verifiesFlipOnOpen);

/** Keep the open animation finished when the submenu changes sides, and choose again next time. */
async function verifiesFlipWhileOpen({ page }: { page: Page }): Promise<void> {
  const submenu = await openSubmenu(page, narrowWindow);
  await animationsFinished(submenu);
  await takeRecord(page);

  await page.setViewportSize(wideWindow);
  await expect(submenu).toHaveAttribute('data-placement', 'right-start');
  await page.waitForTimeout(afterOpenAnimation);
  await expect(submenu).toHaveAttribute('data-open-placement', 'left-start');
  expect((await takeRecord(page)).animations).toEqual([]);

  await page.getByTestId('edge-sibling-item').hover();
  await expect(submenu).toBeHidden();
  await takeRecord(page);
  await page.getByTestId('edge-menu-item').hover();
  await expect(submenu).toBeVisible();
  await expect(submenu).toHaveAttribute('data-open-placement', 'right-start');
  await animationsFinished(submenu);
  expect((await takeRecord(page)).animations.sort()).toEqual(['fade-in', 'slide-from-left']);
}

test('Menu submenu that flips while open does not replay its animation', verifiesFlipWhileOpen);
