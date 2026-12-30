# Visually Hidden

Hides content from view but keeps it for screen readers.

```tsx
import { VisuallyHidden } from '@leverui/components';
```

```tsx
<VisuallyHidden>Hidden content</VisuallyHidden>
```

## Guides

### Icon-only controls

Hidden text gives an icon-only button a name for screen readers. Hide the icon
itself from screen readers so the button is not read twice.

```tsx
<button type="button">
  <MenuIcon />
  <VisuallyHidden>Open menu</VisuallyHidden>
</button>
```

### Hiding from everyone

Screen readers still read the content. When nobody should get it, hide it for
real or do not render it.

## Customize with CSS

`VisuallyHidden` renders a `span` by default. It takes `class` and `style`.

To hide another element the same way, give it the `lui-visually-hidden` class:

```tsx
<label class="lui-visually-hidden" for="search">
  Search
</label>
```
