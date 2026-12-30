import { type JSX } from '@solidjs/web';
import type { Meta, StoryObj } from 'storybook-solidjs-vite';
import { Button, ColorModeButton } from '../src';
import './color-mode-switch.css';

/** Render a fading and an instant mode toggle beside elements that animate their colors. */
function SwitchStory(): JSX.Element {
  return (
    <>
      <div data-testid="fading-toggle">
        <ColorModeButton />
      </div>
      <div data-testid="instant-toggle">
        <ColorModeButton fade={false} />
      </div>
      <Button>Save</Button>
      <div class="color-mode-slow-probe" data-testid="color-mode-slow-probe">
        Panel
      </div>
    </>
  );
}

const meta = {
  title: 'Components/Color Mode Switch',
  component: SwitchStory,
} satisfies Meta<typeof SwitchStory>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Switch: Story = { render: SwitchStory };
