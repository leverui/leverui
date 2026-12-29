# Customize Lever UI with CSS

To change how Lever UI looks, override its CSS variables and classes in a CSS
file. The variables start with `--lui-` and the classes start with `.lui-`. For
example:

```css
/* theme.css */
:root {
  --lui-radii-md: 0.75rem;
}

.lui-button {
  border-radius: 0;
}
```

Import the file in the app entry. Any file name works.

```tsx
import './theme.css';
```

No other stylesheet import is needed. Lever UI's own styles load when a
component is imported, and a rule in `theme.css` overrides them. It does not
matter whether the app imports `theme.css` before or after the components. See
[Component styles](component-styles.md#custom-css).

## Change the whole app

Set `--lui-*` variables on `:root`:

```css
:root {
  --lui-colors-blue-500: #6254c7;
  --lui-fonts-body: 'Inter', sans-serif;
  --lui-radii-md: 0.75rem;
}
```

[Theme variables](theme-variables/README.md) lists every variable.

## Change one section

Wrap the section in `Theme`, give it a class, and set the variables on that
class:

```tsx
import { Button, Theme } from '@leverui/components';

<Theme appearance="light" class="marketing-panel">
  <Button colorPalette="blue">Learn more</Button>
  <Button colorPalette="blue" variant="subtle">
    See details
  </Button>
</Theme>;
```

```css
.marketing-panel {
  --lui-colors-bg: #f5f0ff;
  --lui-colors-fg: #281c42;
  --lui-colors-blue-solid: #6254c7;
  --lui-colors-blue-contrast: #fff;
  --lui-colors-blue-subtle: #e9e1ff;
  --lui-colors-blue-fg: #43328c;
  --lui-radii-l2: 12px;
}
```

| In the example             | What it does                                                                         |
| -------------------------- | ------------------------------------------------------------------------------------ |
| `appearance="light"`       | Keeps the section light when the app is dark. Leave it out to follow the app's mode. |
| `--lui-colors-bg`          | Sets the section's background.                                                       |
| `--lui-colors-fg`          | Sets the section's text color.                                                       |
| `--lui-colors-blue-solid`  | Colors the solid blue Button.                                                        |
| `--lui-colors-blue-subtle` | Colors the subtle blue Button.                                                       |

The colors in the example are fixed. They stay the same in light and dark mode.

## Change one component

Add a `class` to the component and write CSS for it:

```tsx
import { Box } from '@leverui/components';

<Box class="outlined-panel">Content</Box>;
```

```css
.outlined-panel {
  box-shadow: 0 0 0 1px var(--lui-colors-red-500);
}
```

For a new variant, add a class in the same way and write the CSS for each of
its states. [Button](components/button.md) has an example.

Some components have variables of their own. For example, set these on the Tabs
root to restyle its indicator:

| Variable                      | Sets                               |
| ----------------------------- | ---------------------------------- |
| `--lui-tabs-indicator-bg`     | The indicator's background.        |
| `--lui-tabs-indicator-shadow` | The indicator's shadow.            |
| `--lui-tabs-trigger-radius`   | The corner radius of each trigger. |

Do not set `--lui-private-*` variables. They are internal.

## Change one part

Every part has a class named after its component and part, such as
`.lui-popover__trigger`:

```css
.lui-popover__trigger[data-state='open'] {
  background: var(--lui-colors-bg-muted);
}
```

Every part also has a `data-` attribute with the same name, such as
`data-popover-trigger`.

A part has an `id` only when another part points to it, as a tab's content
points to its trigger. Pass `id` to a part that needs one.

## Put a popup above other content

Set `z-index` on the element that positions the popup, not on its content:

```css
.lui-menu__positioner {
  z-index: 50;
}
```

| Popup       | Selector                        |
| ----------- | ------------------------------- |
| Popover     | `.lui-popover__positioner`      |
| Menu        | `.lui-menu__positioner`         |
| Select      | `.lui-select__positioner`       |
| Combobox    | `.lui-combobox__positioner`     |
| HoverCard   | `.lui-hoverCard__positioner`    |
| Tooltip     | `.lui-tooltip__positioner`      |
| DatePicker  | `.lui-date-picker__positioner`  |
| ColorPicker | `.lui-color-picker__positioner` |
| Toast       | `.lui-toast__toaster`           |

## Animate a popup by its side

To animate a popup differently on each side, choose the open animation by
`data-open-placement` and the close animation by `data-placement`. For example,
for a Popover that opens above its trigger:

```css
.lui-popover__content[data-state='open'][data-open-placement^='top'] {
  animation-name: slide-from-bottom, fade-in;
}

.lui-popover__content[data-state='closed'][data-placement^='top'] {
  animation-name: slide-to-bottom, fade-out;
}
```

| Attribute             | Holds                                                                   |
| --------------------- | ----------------------------------------------------------------------- |
| `data-open-placement` | The side the popup opened on. It stays the same until the popup closes. |
| `data-placement`      | The side the popup is on now. It changes when the popup changes sides.  |

A popup moves to another side when its side runs out of room, for example when
the page scrolls. An open animation chosen by `data-placement` would start again
each time.

Popover, Menu, Select, Combobox, HoverCard, Tooltip, DatePicker, and
ColorPicker have both attributes.
