# Tailwind CSS

Use Tailwind 4 classes on Lever UI components and their parts. Tailwind needs
one `@layer` line in the page's `head`:

```html
<!-- index.html -->
<head>
  <style>
    @layer theme, base, lui, components, utilities;
  </style>
</head>
```

The `@layer` line puts Lever UI's styles between Tailwind's `base` and
`components` layers. Keep it in a `style` element in the `head`, so it is the
first CSS the browser reads.

Do not put the `@layer` line in a stylesheet the app imports. A build may link
a package's styles before that stylesheet, and the `@layer` line would then
load too late.

With [server rendering](server-rendering.md), the `head` is in
`src/Document.tsx`. Put the `style` element first in it.

Import Tailwind in a stylesheet as usual, for example `app.css`. There is no
Lever UI stylesheet to import.

```css
/* app.css */
@import 'tailwindcss';
```

Lever UI puts all of its rules in layers inside `lui`. With this order:

- Tailwind's base styles come first, so they do not remove component padding,
  borders, or backgrounds.
- Lever UI comes before Tailwind's utilities, so a class on a component takes
  precedence over the component's own styles.

## Add classes

Pass Tailwind classes with `class`, on a component or on any of its parts.

```tsx
import { Button, Card } from '@leverui/components';

<Card.Root class="shadow-lg">
  <Card.Body class="flex flex-col gap-4">
    <Button class="rounded-full bg-emerald-600 px-8 hover:bg-emerald-700">Save</Button>
  </Card.Body>
</Card.Root>;
```

Use props for documented sizes, variants, and color palettes, and classes for
everything else.

## Import order

Without the `@layer` line, the load order decides which styles win. The same
happens when the `@layer` line comes after the first component's styles. Both
orders break something:

| Order                   | Result                                                       |
| ----------------------- | ------------------------------------------------------------ |
| Lever UI first          | Tailwind's base styles remove component padding and borders. |
| Tailwind first          | Component styles override Tailwind classes on components.    |
| The `@layer` line first | Components keep their styles, and Tailwind classes apply.    |
