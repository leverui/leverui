import {
  Button,
  CloseButton,
  ColorPicker,
  DatePicker,
  Dialog,
  Drawer,
  Select,
} from '@leverui/components';
import { For } from 'solid-js';
import { type JSX } from '@solidjs/web';
import { SampleIcon } from './split-styles-controls';

const frameworks = Select.createListCollection({
  items: [
    { label: 'React', value: 'react' },
    { label: 'Solid', value: 'solid' },
  ],
});

/** Keep a Select open with an icon in every item. */
function OpenSelect(): JSX.Element {
  return (
    <Select.Root collection={frameworks} open>
      <Select.Label>Framework</Select.Label>
      <Select.Control>
        <Select.Trigger>
          <Select.ValueText placeholder="Choose framework" />
        </Select.Trigger>
        <Select.IndicatorGroup>
          <Select.Indicator />
        </Select.IndicatorGroup>
      </Select.Control>
      <Select.Positioner>
        <Select.Content>
          <For each={frameworks.items}>
            {
              /** Render one item with its icon. */
              (item) => (
                <Select.Item item={item}>
                  <SampleIcon />
                  {item.label}
                </Select.Item>
              )
            }
          </For>
        </Select.Content>
      </Select.Positioner>
    </Select.Root>
  );
}

/** Keep a date picker open on its day view. */
function OpenDatePicker(): JSX.Element {
  return (
    <DatePicker.Root open>
      <DatePicker.Label>Date</DatePicker.Label>
      <DatePicker.Control>
        <DatePicker.Input />
        <DatePicker.IndicatorGroup>
          <DatePicker.Trigger>
            <SampleIcon />
          </DatePicker.Trigger>
        </DatePicker.IndicatorGroup>
      </DatePicker.Control>
      <DatePicker.Positioner>
        <DatePicker.Content>
          <DatePicker.View view="day">
            <DatePicker.Header />
            <DatePicker.DayTable />
          </DatePicker.View>
        </DatePicker.Content>
      </DatePicker.Positioner>
    </DatePicker.Root>
  );
}

/** Keep a color picker open with its area and sliders. */
function OpenColorPicker(): JSX.Element {
  return (
    <ColorPicker.Root open defaultValue={ColorPicker.parseColor('#eb5e41')}>
      <ColorPicker.Label>Color</ColorPicker.Label>
      <ColorPicker.Control>
        <ColorPicker.Input />
        <ColorPicker.Trigger />
      </ColorPicker.Control>
      <ColorPicker.Positioner>
        <ColorPicker.Content>
          <ColorPicker.Area />
          <ColorPicker.Sliders />
        </ColorPicker.Content>
      </ColorPicker.Positioner>
    </ColorPicker.Root>
  );
}

/** Keep every overlay of the sample open at once. */
export function SplitStylesOverlays(): JSX.Element {
  return (
    <section data-section="direct">
      <OpenSelect />
      <OpenDatePicker />
      <OpenColorPicker />
      <Dialog.Root open modal={false} closeOnInteractOutside={false}>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>Sharing settings</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>Anyone you invite can view this project.</Dialog.Body>
            <Dialog.Footer>
              <Button variant="outline">Cancel</Button>
              <Button>Save</Button>
            </Dialog.Footer>
            <Dialog.CloseTrigger
              asChild={
                /** Keep close behavior on the close button. */
                (getProps) => <CloseButton {...getProps()} size="sm" />
              }
            />
          </Dialog.Content>
        </Dialog.Positioner>
      </Dialog.Root>
      <Drawer.Root open modal={false} closeOnInteractOutside={false}>
        <Drawer.Backdrop />
        <Drawer.Positioner>
          <Drawer.Content>
            <Drawer.Header>
              <Drawer.Title>Save this filter</Drawer.Title>
            </Drawer.Header>
            <Drawer.Body>This filter shows open orders.</Drawer.Body>
            <Drawer.Footer>
              <Button>Save</Button>
            </Drawer.Footer>
          </Drawer.Content>
        </Drawer.Positioner>
      </Drawer.Root>
    </section>
  );
}
