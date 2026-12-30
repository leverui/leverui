import { IconButton, createColorMode } from '@leverui/components';
import { type JSX } from '@solidjs/web';
import { SiteIcon } from './site-icon';

/** Let visitors switch the site and Lever UI components together. */
export function SiteThemeToggle(): JSX.Element {
  const { colorMode, toggleColorMode } = createColorMode();

  /** Name the mode a click switches to. */
  function label(): string {
    return `Switch to ${colorMode() === 'dark' ? 'light' : 'dark'} theme`;
  }

  return (
    <IconButton
      class="site-theme-toggle"
      variant="ghost"
      aria-label={label()}
      title={label()}
      onClick={toggleColorMode}
    >
      <SiteIcon name="sun" class="site-theme-sun" />
      <SiteIcon name="moon" class="site-theme-moon" />
    </IconButton>
  );
}
