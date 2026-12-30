import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, expect, it } from 'vitest';
import {
  ColorModeButton,
  DarkMode,
  LightMode,
  colorModeStorageKey,
  type ColorModeControls,
  createColorMode,
  createColorModeValue,
} from '../index';
import { restoreBrowserParts, stubFades, stubScriptedSheets } from '../../tests/support/fake-fade';

afterEach(
  /** Reset the document and storage between tests. */
  () => {
    cleanup();
    restoreBrowserParts();
    document.documentElement.removeAttribute('data-lui-color-mode');
    document.documentElement.className = '';
    localStorage.clear();
  },
);

/** Apply, remember, and report the document mode. */
async function verifiesColorModeControls(): Promise<void> {
  let controls: ReturnType<typeof createColorMode> | undefined;
  let label: (() => string) | undefined;
  render(
    /** Read the mode controls from a component. */
    () => {
      controls = createColorMode();
      label = createColorModeValue('light copy', 'dark copy');
      return <p>{label()}</p>;
    },
  );
  controls?.setColorMode('dark');
  expect(document.documentElement.getAttribute('data-lui-color-mode')).toBe('dark');
  expect(document.documentElement.classList.contains('dark')).toBe(true);
  expect(localStorage.getItem(colorModeStorageKey)).toBe('dark');
  expect(await screen.findByText('dark copy')).toBeTruthy();
  controls?.toggleColorMode();
  expect(document.documentElement.getAttribute('data-lui-color-mode')).toBe('light');
  expect(await screen.findByText('light copy')).toBeTruthy();
}

/** Toggle the document mode from the ready-made button. */
async function verifiesColorModeButton(): Promise<void> {
  render(
    /** Mount the button. */
    () => <ColorModeButton />,
  );
  const button = await screen.findByRole('button', { name: 'Toggle color mode' });
  fireEvent.click(button);
  expect(document.documentElement.getAttribute('data-lui-color-mode')).toBe('dark');
}

/** Scope a fixed mode without adding a layout box. */
function verifiesForcedModes(): void {
  render(
    /** Mount both forced scopes. */
    () => (
      <>
        <LightMode data-testid="light">Light</LightMode>
        <DarkMode data-testid="dark">Dark</DarkMode>
      </>
    ),
  );
  const light = screen.getByTestId('light');
  const dark = screen.getByTestId('dark');
  expect(light.getAttribute('data-lui-color-mode')).toBe('light');
  expect(dark.getAttribute('data-lui-color-mode')).toBe('dark');
  expect(light.classList.contains('lui-color-mode-scope')).toBe(true);
}

/** Read the mode the document shows. */
function shownMode(): string | null {
  return document.documentElement.getAttribute('data-lui-color-mode');
}

/** Mount a component and hand back its mode controls. */
function mountControls(options?: Parameters<typeof createColorMode>[0]): ColorModeControls {
  let controls: ColorModeControls | undefined;
  render(
    /** Read the mode controls from a component. */
    () => {
      controls = createColorMode(options);
      return <p>Mode</p>;
    },
  );
  if (!controls) throw new Error('The component did not mount.');
  return controls;
}

/** Fade to the new mode, and save the choice without waiting for the fade. */
function verifiesFadedChange(): void {
  stubScriptedSheets();
  const fades = stubFades();
  const controls = mountControls();

  controls.setColorMode('dark');

  expect(shownMode()).toBeNull();
  expect(localStorage.getItem(colorModeStorageKey)).toBe('dark');
  fades[0]?.takePicture();
  expect(shownMode()).toBe('dark');
}

/** Count a second toggle from the mode the first one asked for, not the mode still shown. */
function verifiesQuickToggles(): void {
  stubScriptedSheets();
  const fades = stubFades();
  const controls = mountControls();

  controls.toggleColorMode();
  controls.toggleColorMode();
  for (const fade of fades) fade.takePicture();

  expect(fades).toHaveLength(2);
  expect(shownMode()).toBe('light');
  expect(localStorage.getItem(colorModeStorageKey)).toBe('light');
}

/** Change the mode at once when the fade is turned off. */
async function verifiesFadeOption(): Promise<void> {
  stubScriptedSheets();
  const fades = stubFades();
  mountControls({ fade: false }).setColorMode('dark');
  expect(shownMode()).toBe('dark');

  render(
    /** Mount the button with its fade turned off. */
    () => <ColorModeButton fade={false} />,
  );
  const button = await screen.findByRole('button', { name: 'Toggle color mode' });
  fireEvent.click(button);
  expect(shownMode()).toBe('light');
  expect(button.hasAttribute('fade')).toBe(false);
  expect(fades).toHaveLength(0);
}

it('applies, remembers, and reports the color mode', verifiesColorModeControls);
it('fades to the new mode where the browser can', verifiesFadedChange);
it('counts quick toggles from the mode asked for last', verifiesQuickToggles);
it('changes the mode at once with the fade turned off', verifiesFadeOption);
it('toggles the color mode from ColorModeButton', verifiesColorModeButton);
it('forces light and dark scopes', verifiesForcedModes);
