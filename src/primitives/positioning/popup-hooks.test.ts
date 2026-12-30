import { type Accessor, createRoot } from 'solid-js';
import { expect, it } from 'vitest';
import { createListCollection } from '../components/collection/index';
import { useColorPicker } from '../components/color-picker/use-color-picker';
import { useCombobox } from '../components/combobox/use-combobox';
import { useDatePicker } from '../components/date-picker/use-date-picker';
import { useHoverCard } from '../components/hover-card/use-hover-card';
import { useMenu } from '../components/menu/use-menu';
import { usePopover } from '../components/popover/use-popover';
import { useSelect } from '../components/select/use-select';
import { useTooltip } from '../components/tooltip/use-tooltip';
import { openPlacementAttribute } from './open-placement';

/** The part of a positioned popup's API these checks read. */
type PopupApi = Accessor<{ getContentProps: () => object }>;

/** Every popup the positioner places, with the hook that creates it. */
const popups: readonly (readonly [string, () => PopupApi])[] = [
  [
    'Color Picker',
    /** Create a color picker. */
    () => useColorPicker(),
  ],
  [
    'Combobox',
    /** Create a combobox with no items. */
    () => useCombobox({ collection: createListCollection<string>({ items: [] }) }),
  ],
  [
    'Date Picker',
    /** Create a date picker. */
    () => useDatePicker(),
  ],
  [
    'Hover Card',
    /** Create a hover card. */
    () => useHoverCard(),
  ],
  [
    'Menu',
    /** Create a menu. */
    () => useMenu().api,
  ],
  [
    'Popover',
    /** Create a popover. */
    () => usePopover(),
  ],
  [
    'Select',
    /** Create a select with no items. */
    () => useSelect({ collection: createListCollection<string>({ items: [] }) }),
  ],
  [
    'Tooltip',
    /** Create a tooltip. */
    () => useTooltip(),
  ],
];

/** Find the opening placement among the content props of a closed popup. */
function verifiesContentProps(_name: string, create: () => PopupApi): void {
  createRoot(
    /** Create the popup, read its content props, and release it. */
    (dispose) => {
      const contentProps = create()().getContentProps();
      expect(openPlacementAttribute in contentProps).toBe(true);
      expect((contentProps as Record<string, unknown>)[openPlacementAttribute]).toBeUndefined();
      dispose();
    },
  );
}

it.each(popups)('%s content props carry the opening placement', verifiesContentProps);
