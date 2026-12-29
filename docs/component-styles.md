# Component styles

Importing a component loads its styles. A page that uses 20 components carries
the styles of those 20, not of all 128 components.

```tsx
import { Button } from '@leverui/components'; // Button's styles come with it
```

## How styles load

No CSS import is needed. The bundler adds the styles of the imported components
to the app's CSS and leaves out the rest.

The two shared stylesheets are added once, however many components the app
uses. Together they are about 9 KB compressed.

In an app that uses a bundler, do not import `@leverui/components/styles.css`
as well. That file has every component's styles, so the page would load all of
them on top of the ones it already has.

In development, the browser may load each stylesheet as a separate file. A built
app does not.

Each component module imports the two stylesheets every component shares, and
the stylesheets with its own rules:

| Stylesheet               | Holds                                                |
| ------------------------ | ---------------------------------------------------- |
| `styles/layers.css`      | The order of the cascade layers.                     |
| `styles/shared.css`      | The reset, base styles, tokens, and utility classes. |
| `styles/<component>.css` | The component's own rules.                           |

## When to use `styles.css`

Link `@leverui/components/styles.css` when a server renders the HTML and no
bundler builds a browser app for the page. The file holds every component's
styles.

In the browser, Lever UI needs a bundler. Its modules import `.css` files, and a
browser cannot load a `.css` file that a script imports.

## Layers

A cascade layer is a named group of CSS rules, written as `@layer name { ... }`.
When two rules set the same property on an element, the rule in the later layer
wins, whatever their selectors. A rule outside any layer wins over every rule in
a layer. See
[`@layer` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@layer).

Every Lever UI rule is in a layer. The layers come in this order:

```css
@layer lui.reset, lui.base, lui.tokens, lui.recipes, lui.utilities;
```

Each component has its own layer inside `lui.recipes`, such as
`lui.recipes.button`. `styles/layers.css` sets the order of those layers too.
When two components style the same element, the component later in that order
wins.

The result does not depend on which stylesheet loads first. Loading a
stylesheet twice changes nothing.

## Custom CSS

Write CSS as usual. A rule that is not inside an `@layer` block overrides Lever
UI's rule. It does not matter whether that CSS loads before or after Lever
UI's.

```css
.lui-button {
  border-radius: 0;
}
```

Two cases need one more step.

### A rule inside `@layer lui.recipes`

A rule can go inside one of Lever UI's layers. CSS outside any layer still
overrides it.

```css
/* theme.css */
@layer lui.recipes {
  .lui-button {
    border-radius: 0;
  }
}
```

Import the layer order before a stylesheet like this one:

```tsx
import '@leverui/components/styles/layers.css';
import './theme.css';
```

Without that import, the browser can put the layers in the wrong order, and
Lever UI's reset then overrides its component styles.

A rule written directly in `lui.recipes` overrides every component's own rule.

### With Tailwind CSS

Tailwind CSS needs one line that puts Lever UI's styles between Tailwind's own
layers. Write it in a `style` element in the page's `head`:

```html
<style>
  @layer theme, base, lui, components, utilities;
</style>
```

The line must be the first CSS the browser reads. In an imported stylesheet it
can load after the component styles, because a build may put packages in a
separate file. See [Tailwind CSS](tailwind.md).

Any other CSS that lists `lui` in an `@layer` line needs the same placement.

## Lever UI classes on other elements

A Lever UI class has styles only on a page that imports its component. For
example, `class="lui-button"` does nothing on a page that never imports
`Button`.

`.lui-visually-hidden` is a utility class. It works on any page that uses a
Lever UI component.

## Server rendering

Server rendering needs one setting, and only in development. Add `css.devInline`
to Solid's Vite plugin:

```ts
// vite.config.ts
solid({ ssr: true, css: { devInline: { include: /@leverui\/components/ } } });
```

Without it, the page shows unstyled content for a moment after each reload in
development. A built app does not need it.

See [Server rendering](server-rendering.md) for the full setup.

## Page load in Safari

Lever UI stops its components from fading in while a page loads in Safari. No
setup is needed.

Safari can run a page's script before its stylesheets have loaded. A component
would then fade from the browser's default look to its styled look. Lever UI
keeps its transitions off until the stylesheets have loaded.

The fade can still appear in three places:

- Safari older than 16.4.
- Components inside a shadow root.
- Elements outside a Lever UI component.

## Tests and other tools

In Vitest, list the package under `server.deps.inline`:

```ts
// vitest.config.ts
export default defineConfig({
  test: { server: { deps: { inline: ['@leverui/components'] } } },
});
```

Lever UI's browser modules import `.css` files. This setting sends the package
through Vite, which handles them. Any other tool that loads the browser build
needs its own way to handle `.css` imports.
