import { expect, test, type Page } from '@playwright/test';

/** What the page shows straight after a click on an instant mode toggle. */
interface SwitchReading {
  readonly mode: string | null;
  readonly transitions: number;
  readonly background: string;
  readonly stylesheets: number;
}

/** What the page shows while it fades to a new mode, and once the fade is over. */
interface FadeReading {
  readonly canFade: boolean;
  readonly modeAfterClick: string | null;
  readonly mode: string | null;
  /** Each different length of the browser's fades between its pictures of the page. */
  readonly pictureFadeDurations: number[];
  readonly transitions: number;
}

const storyUrl = '/iframe.html?id=components-color-mode-switch--switch';
const darkBackground = 'rgb(9, 9, 11)';
const lightBackground = 'rgb(255, 255, 255)';
const fadeDuration = 300;
const customFade = 120;

/** Click a toggle and read the page before any time has passed. */
function switchAndRead(toggleId: string): SwitchReading {
  const toggle = document.querySelector<HTMLElement>(`[data-testid="${toggleId}"] button`);
  const probe = document.querySelector('[data-testid="color-mode-slow-probe"]');
  if (!toggle || !probe) throw new Error('The story has not rendered.');
  toggle.click();
  return {
    mode: document.documentElement.getAttribute('data-lui-color-mode'),
    transitions: document.getAnimations().filter(
      /** Keep the animations that a CSS transition started. */
      (animation) => animation instanceof CSSTransition,
    ).length,
    background: getComputedStyle(probe).backgroundColor,
    stylesheets: document.adoptedStyleSheets.length,
  };
}

/** Click the fading toggle and read the page during the fade. */
async function fadeAndRead(): Promise<FadeReading> {
  const root = document.documentElement;
  const toggle = document.querySelector<HTMLElement>('[data-testid="fading-toggle"] button');
  if (!toggle) throw new Error('The story has not rendered.');
  /** Read the mode the page shows. */
  const shownMode = (): string | null => root.getAttribute('data-lui-color-mode');
  const modeChanged = new Promise<void>(
    /** Resolve when the page shows another mode. */
    (resolve) => {
      new MutationObserver(
        /** Report the change without the records. */
        () => resolve(),
      ).observe(root, { attributes: true, attributeFilter: ['data-lui-color-mode'] });
    },
  );
  toggle.click();
  const modeAfterClick = shownMode();
  await modeChanged;
  await new Promise(requestAnimationFrame);
  await new Promise(requestAnimationFrame);
  const running = document.getAnimations();
  const pictureFades = running.filter(
    /** Keep every animation in the browser's fade of the whole page. */
    (animation) =>
      animation.effect instanceof KeyframeEffect &&
      /^::view-transition-(group|old|new)\(root\)$/.test(animation.effect.pseudoElement ?? ''),
  );
  const durations = pictureFades.map(
    /** Read how long one fade takes. */
    (animation) => Number(animation.effect?.getComputedTiming().duration),
  );
  return {
    canFade: typeof document.startViewTransition === 'function',
    modeAfterClick,
    mode: shownMode(),
    pictureFadeDurations: [...new Set(durations)],
    transitions: running.filter(
      /** Keep the animations that a CSS transition started. */
      (animation) => animation instanceof CSSTransition,
    ).length,
  };
}

/** Count the stylesheets that script has added to the page. */
function adoptedStylesheets(): number {
  return document.adoptedStyleSheets.length;
}

/** Open the story in light mode. */
async function openStory(page: Page): Promise<void> {
  await page.goto(storyUrl);
  await expect(page.getByTestId('fading-toggle').getByRole('button')).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByTestId('color-mode-slow-probe')).toHaveCSS(
    'background-color',
    lightBackground,
  );
}

/** Change every color at once when a toggle does not fade, both ways. */
async function expectStillSwitch(page: Page, toggleId: string): Promise<void> {
  expect(await page.evaluate(switchAndRead, toggleId)).toEqual({
    mode: 'dark',
    transitions: 0,
    background: darkBackground,
    stylesheets: 0,
  });
  expect(await page.evaluate(switchAndRead, toggleId)).toEqual({
    mode: 'light',
    transitions: 0,
    background: lightBackground,
    stylesheets: 0,
  });
}

/** Fade the whole page to the new mode, with no element fading on its own. */
async function verifiesFade({ page }: { page: Page }): Promise<void> {
  await openStory(page);

  const reading = await page.evaluate(fadeAndRead);

  expect(reading.mode).toBe('dark');
  expect(reading.transitions).toBe(0);
  // A browser without view transitions changes the mode at once, which is the documented fallback.
  expect(reading.modeAfterClick).toBe(reading.canFade ? 'light' : 'dark');
  expect(reading.pictureFadeDurations).toEqual(reading.canFade ? [fadeDuration] : []);
  await expect
    .poll(
      /** Wait for the fade to end and take its rule out of the page. */
      () => page.evaluate(adoptedStylesheets),
    )
    .toBe(0);
  await expect(page.getByTestId('color-mode-slow-probe')).toHaveCSS(
    'background-color',
    darkBackground,
  );
}

/** Fade for as long as the app's CSS variable says. */
async function verifiesFadeDuration({ page }: { page: Page }): Promise<void> {
  await openStory(page);
  await page.addStyleTag({ content: `:root { --lui-color-mode-fade-duration: ${customFade}ms; }` });

  const reading = await page.evaluate(fadeAndRead);

  expect(reading.mode).toBe('dark');
  expect(reading.pictureFadeDurations).toEqual(reading.canFade ? [customFade] : []);
}

/** Change the mode at once with the fade turned off. */
async function verifiesStillSwitch({ page }: { page: Page }): Promise<void> {
  await openStory(page);
  await expectStillSwitch(page, 'instant-toggle');
}

/** Change the mode at once for a reader who asked for less motion. */
async function verifiesReducedMotion({ page }: { page: Page }): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openStory(page);
  await expectStillSwitch(page, 'fading-toggle');
}

test('Color mode fades the whole page to the new mode', verifiesFade);
test('Color mode fades for as long as the app asks', verifiesFadeDuration);
test('Color mode switches every color at once with the fade off', verifiesStillSwitch);
test('Color mode switches at once for reduced motion', verifiesReducedMotion);
