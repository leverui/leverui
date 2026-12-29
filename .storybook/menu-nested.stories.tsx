import { type JSX } from '@solidjs/web';
import type { Meta, StoryObj } from 'storybook-solidjs-vite';
import {
  MenuContent,
  MenuContextTrigger,
  MenuItem,
  MenuPositioner,
  MenuRoot,
  MenuTrigger,
  MenuTriggerItem,
  Portal,
} from '../src';

/** Exercise nested primitive menu machines with independently scoped appearance. */
function NestedMenuExample(): JSX.Element {
  return (
    <>
      <MenuRoot>
        <MenuTrigger data-testid="nested-menu-trigger">Actions</MenuTrigger>
        <Portal>
          <MenuPositioner>
            <MenuContent data-testid="nested-parent-content">
              <MenuItem value="rename">Rename</MenuItem>
              <MenuRoot size="sm">
                <MenuTriggerItem data-testid="nested-menu-item">More actions</MenuTriggerItem>
                <Portal>
                  <MenuPositioner>
                    <MenuContent data-testid="nested-child-content">
                      <MenuItem value="duplicate" data-testid="nested-child-item">
                        Duplicate
                      </MenuItem>
                    </MenuContent>
                  </MenuPositioner>
                </Portal>
              </MenuRoot>
            </MenuContent>
          </MenuPositioner>
        </Portal>
      </MenuRoot>
    </>
  );
}

/** Exercise context-menu activation without a standard trigger. */
function ContextMenuExample(): JSX.Element {
  return (
    <>
      <MenuRoot>
        <MenuContextTrigger data-testid="context-menu-trigger">Right click here</MenuContextTrigger>
        <Portal>
          <MenuPositioner>
            <MenuContent data-testid="context-menu-content">
              <MenuItem value="inspect" data-testid="context-menu-item">
                Inspect
              </MenuItem>
            </MenuContent>
          </MenuPositioner>
        </Portal>
      </MenuRoot>
    </>
  );
}

/** How far from the left edge the menu sits, so a narrow window has no room to its right. */
const edgeMenuOffset = '400px';

/** Exercise a submenu that asks for the right side where a narrow window has no room for it. */
function EdgeSubmenuExample(): JSX.Element {
  return (
    <div style={{ 'padding-left': edgeMenuOffset }}>
      <MenuRoot>
        <MenuTrigger data-testid="edge-menu-trigger">Actions</MenuTrigger>
        <Portal>
          <MenuPositioner>
            <MenuContent data-testid="edge-parent-content">
              <MenuItem value="rename" data-testid="edge-sibling-item">
                Rename
              </MenuItem>
              <MenuRoot positioning={{ placement: 'right-start', gutter: 2 }}>
                <MenuTriggerItem data-testid="edge-menu-item">More actions</MenuTriggerItem>
                <Portal>
                  <MenuPositioner>
                    <MenuContent data-testid="edge-child-content">
                      <MenuItem value="duplicate">Duplicate</MenuItem>
                      <MenuItem value="archive">Archive</MenuItem>
                    </MenuContent>
                  </MenuPositioner>
                </Portal>
              </MenuRoot>
            </MenuContent>
          </MenuPositioner>
        </Portal>
      </MenuRoot>
    </div>
  );
}

const meta = {
  title: 'Components/Menu Nested',
  component: NestedMenuExample,
} satisfies Meta<typeof NestedMenuExample>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Nested: Story = {};
export const Context: Story = { render: ContextMenuExample };
export const EdgeSubmenu: Story = { render: EdgeSubmenuExample };
