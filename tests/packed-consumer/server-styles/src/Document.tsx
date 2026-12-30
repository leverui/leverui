import { HydrationScript, type JSX } from '@solidjs/web';

/** The layer order a host declares for its own layers, with Lever UI among them. */
const layerOrder = '@layer theme, base, lui, components, utilities;';

/** Render the page around the app, with the layer order first in the head. */
export default function Document(props: { children?: JSX.Element }): JSX.Element {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <style>{layerOrder}</style>
        <title>Lever UI server styles</title>
        <HydrationScript />
      </head>
      <body>{props.children}</body>
    </html>
  );
}
