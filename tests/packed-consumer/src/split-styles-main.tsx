import { render } from '@solidjs/web';
import { SplitStylesControls } from './split-styles-controls';
import { SplitStylesNested } from './split-styles-nested';
import { SplitStylesOverlays } from './split-styles-overlays';

const root = document.getElementById('app');
if (!root) throw new Error('The packed component styles app has no root element.');

// No stylesheet is imported here: every style on this page comes with a component.
render(
  /** Mount the sample components with the styles their modules import. */
  () => (
    <>
      <SplitStylesControls />
      <SplitStylesNested />
      <SplitStylesOverlays />
    </>
  ),
  root,
);
