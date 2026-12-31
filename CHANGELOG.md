# Changelog

All notable changes to `@leverui/components` are recorded here. The project
follows [Semantic Versioning](https://semver.org/). Prereleases are numbered
`-next.N` and may still include breaking changes.

## Unreleased

### Changed

- Avatar shows its picture as soon as the browser has it. On a page rendered on
  the server, the picture stayed hidden until the component's script ran, so
  the fallback showed first. `Avatar.Image` now stays in the page while it
  loads, over the fallback, and is hidden only when it fails or has no `src`.
  Its `data-state` is `visible` while it loads. The root's `data-status` still
  reads `loading`, `loaded`, or `error`. An `unstyled` Avatar needs its own
  CSS to lay the picture over the fallback. See
  [While the picture loads](https://leverui.com/docs/components/avatar#while-the-picture-loads).

## 1.0.0-next.2

### Changed

- **Breaking:** Importing a component now loads its styles. Remove the
  stylesheet import from an app that uses a bundler:

  ```diff
  - import '@leverui/components/styles.css';
    import { Button } from '@leverui/components';
  ```

  With the import left in, the page loads every component's styles on top of
  the ones it already has. See
  [Component styles](https://leverui.com/docs/component-styles).

- **Breaking:** In the browser, the components now need a bundler, because
  their modules import `.css` files. `styles.css` stays for HTML that a server
  renders with no browser build.

- **Breaking:** With Tailwind CSS, remove the `@import` of `styles.css` and
  move the `@layer` line to a `style` element in the page's `head`. See
  [Tailwind CSS](https://leverui.com/docs/tailwind).

- Each component's rules are now in their own layer inside `lui.recipes`, such
  as `lui.recipes.button`. The layers have one fixed order. When two components
  style the same element, the component later in that order wins. Before, some
  of these cases depended on the position of a rule in `styles.css`.
  - A rule written directly in `@layer lui.recipes` now overrides every
    component's own rule.
  - CSS with a rule inside a Lever UI layer needs
    `@leverui/components/styles/layers.css` imported before it.
  - Every example in the gallery renders as before. A combination of
    components that the gallery does not show may differ where two components
    style the same element.

- With server rendering, add
  `css: { devInline: { include: /@leverui\/components/ } }` to the `solid()`
  plugin options. Without it, the page shows unstyled content for a moment
  after each reload in development.

- A Lever UI class, such as `lui-button`, has styles only on a page that
  imports its component. `.lui-visually-hidden` works on any page that uses a
  Lever UI component.

- Worker and Deno runtimes now load the server build. They loaded the browser
  build before, which cannot render on a server.

- New export: `@leverui/components/styles/layers.css`, which sets the order of
  the layers.

- **Breaking:** HoverCard's classes are now written with a hyphen, like every
  other component's: `.lui-hover-card__content`, not
  `.lui-hoverCard__content`. Rename `.lui-hoverCard__*` selectors in CSS.

- `setColorMode`, `toggleColorMode`, and `ColorModeButton` fade the whole page
  from one mode to the other, where the browser can. The page shows the new
  mode one frame after the call, not during it. To change the mode at once,
  pass `fade: false` to `createColorMode` or `fade={false}` to
  `ColorModeButton`. To change how long the fade takes, set
  `--lui-color-mode-fade-duration`.

### Fixed

- Menu, Select, Combobox, HoverCard, and ColorPicker no longer shake when they
  change sides. The open animation started again each time the popup moved to
  another side. It now runs once. CSS that chooses an open animation by
  `data-placement` must use the new `data-open-placement` attribute instead.
  See
  [Customize with CSS](https://leverui.com/docs/theme-guide#animate-a-popup-by-its-side).
- Safari no longer fades components in from the browser's default styles when
  a page loads.
- Switching the color mode no longer flickers. An element with a transition
  faded to its new color while the rest of the page had already changed. Every
  color now changes together.

## 1.0.0-next.1

### Changed

- **Breaking:** CSS variables, classes, data attributes, and layer names use
  the short `lui` prefix instead of `leverui`. Rename them in your own CSS and
  code:

  | Before                | After             |
  | --------------------- | ----------------- |
  | `--leverui-colors-bg` | `--lui-colors-bg` |
  | `.leverui-button`     | `.lui-button`     |
  | `data-leverui-theme`  | `data-lui-theme`  |
  | `leverui.recipes`     | `lui.recipes`     |

  With Tailwind, the layer line is now
  `@layer theme, base, lui, components, utilities;`. The default SkipNav target
  id is now `lui-skip-nav`. The `leverui-color-mode` storage key and the
  package name are unchanged.

- `@leverui/components/styles.css` ships without whitespace or comments, which
  makes it about 16% smaller. Rules and values are unchanged.

### Fixed

- Stack, Wrap, and Bleed resolve custom spacing tokens whose names start with
  a digit, such as `2xs` and `2xl`. They wrote the name as raw CSS before, so
  the gap was lost.
- Spacing and size props pass every CSS length through unchanged, including
  less common units such as `2cap` and uppercase units such as `10PX`.
- Every component now switches at the same widths. Some breakpoints were
  written in `rem` and others in pixels, so they drifted apart when the
  browser's font size was not 16px. All of them now use pixels.
- DatePicker and Command applied their `lg` styles from 992px. They now start
  at 1024px, like every other component.

## 1.0.0-next.0

First public alpha.

### Requirements

- Solid 2: `solid-js` and `@solidjs/web` peer range `>=2.0.0 <3`. See
  [Installation](https://leverui.com/docs/getting-started).
- Built on Zag `2.0.0-next.4` (exact prerelease pins).
- Props follow Solid 2's JSX types: lowercase attribute names, `class` arrays
  and objects, string ARIA booleans, and no `on:`, `attr:`, or `classList`.

### Added

- The user guides for this version in `dist/docs`, with an `llms.txt` index
  for AI coding agents.
- More than 100 SolidJS component families covering layout, typography, forms,
  overlays, navigation, feedback, disclosure, data display, and collections.
- Compound components with named parts, plus `as`, `asChild`, and the
  `render` prop for composition.
- Eight charts: area, bar, line, radar, radial bar, radial, scatter, and
  sparkline. Donut, pie, bar list, and bar segment charts are also included.
- Twelve hooks, including `useBreakpointValue`, `useDisclosure`,
  `useMediaQuery`, controlled-state helpers, and an overlay manager.
- Ready-made `Tooltip`, `ToggleTip`, `InfoTip`, and `Toaster` components, plus
  color mode helpers: `ColorModeScript`, `ColorModeButton`, `ColorModeIcon`,
  `LightMode`, `DarkMode`, `createColorMode`, and `getColorModeScript`.
- A `useChart` hook with series, aggregation, formatting, sorting, and
  highlighting helpers, plus axis and grid options for the cartesian charts.
- A `textStyle` prop on `Text`, `Span`, `Box`, and the layout components for the
  named text sizes.
- The `createContext` and `mergeProps` utilities.
- A default stylesheet at `@leverui/components/styles.css` with light and dark
  modes. Every component can be themed through public `--leverui-*` CSS
  variables and stable `leverui-<component>__<part>` classes. The stylesheet
  styles only Lever UI elements and has no page-wide reset or base styles.
- Server rendering and hydration through a Node.js build that the `node` export
  condition selects automatically.
- Guides for every component at
  [leverui.com](https://leverui.com/docs/getting-started).
