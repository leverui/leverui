import { cleanup, render, screen, waitFor } from '@solidjs/testing-library';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { MenuContent, MenuItem, MenuPositioner, MenuRoot, MenuTrigger } from './menu-exports';

/** Supply the layout observer the positioner uses, which jsdom does not have. */
class TestResizeObserver implements ResizeObserver {
  /** Ignore layout changes. */
  observe(): void {}
  /** Ignore removed elements. */
  unobserve(): void {}
  /** Release all observed elements. */
  disconnect(): void {}
}

beforeAll(
  /** Install the observer before a popup is positioned. */
  () => vi.stubGlobal('ResizeObserver', TestResizeObserver),
);
afterEach(cleanup);
afterAll(
  /** Restore the DOM environment after these checks. */
  () => vi.unstubAllGlobals(),
);

/** Mount an open menu and read the placement its content opened with. */
async function verifiesMenuContent(): Promise<void> {
  render(
    /** Mount a menu that is open from the start. */
    () => (
      <MenuRoot defaultOpen positioning={{ placement: 'right-start' }}>
        <MenuTrigger>Open</MenuTrigger>
        <MenuPositioner>
          <MenuContent data-testid="content">
            <MenuItem value="rename">Rename</MenuItem>
          </MenuContent>
        </MenuPositioner>
      </MenuRoot>
    ),
  );
  const content = screen.getByTestId('content');
  expect(content).not.toHaveAttribute('data-open-placement');
  await waitFor(
    /** Wait for the positioner to finish its first update. */
    () => expect(content).toHaveAttribute('data-open-placement'),
  );
  expect(content.getAttribute('data-open-placement')).toBe(content.getAttribute('data-placement'));
}

it(
  'Menu content gains its opening placement once the positioner has placed it',
  verifiesMenuContent,
);
