import { expect, test, type Page } from '@playwright/test';

/** What the page shows straight after a click on the mode toggle. */
interface SwitchReading {
  readonly mode: string | null;
  readonly transitions: number;
  readonly background: string;
  readonly stylesheets: number;
}

const darkBackground = 'rgb(9, 9, 11)';
const lightBackground = 'rgb(255, 255, 255)';

/** Click the toggle and read the page before any time has passed. */
function switchAndRead(): SwitchReading {
  const toggle = document.querySelector<HTMLElement>('[aria-label="Toggle color mode"]');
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

/** Change every color at once when the mode changes, both ways. */
async function verifiesStillSwitch({ page }: { page: Page }): Promise<void> {
  await page.goto('/iframe.html?id=components-color-mode-switch--switch');
  const toggle = page.getByRole('button', { name: 'Toggle color mode' });
  await expect(toggle).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('color-mode-slow-probe')).toHaveCSS(
    'background-color',
    lightBackground,
  );

  expect(await page.evaluate(switchAndRead)).toEqual({
    mode: 'dark',
    transitions: 0,
    background: darkBackground,
    stylesheets: 0,
  });
  expect(await page.evaluate(switchAndRead)).toEqual({
    mode: 'light',
    transitions: 0,
    background: lightBackground,
    stylesheets: 0,
  });
}

test('Color mode switches every color at once, with no transition', verifiesStillSwitch);
