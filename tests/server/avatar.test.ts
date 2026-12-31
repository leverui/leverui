import { createComponent } from 'solid-js';
import { renderToString } from '@solidjs/web';
import { expect, test } from 'vitest';
import type { Avatar as AvatarExport } from '../../src';

type ServerComponents = {
  Avatar: typeof AvatarExport;
};

const serverEntry = '../../dist/server/index.js';
const server = (await import(serverEntry)) as ServerComponents;

/** Render an Avatar with a picture and initials through the published server entry. */
function renderServerAvatar(src: string | undefined): string {
  return renderToString(
    /** Construct the published Avatar as a page rendered on the server does. */
    () =>
      createComponent(server.Avatar.Root, {
        id: 'server-avatar',
        /** Create both parts inside the root's machine context. */
        get children() {
          return [
            createComponent(server.Avatar.Image, { src, alt: 'Grace Hopper' }),
            createComponent(server.Avatar.Fallback, { name: 'Grace Hopper' }),
          ];
        },
      }),
  );
}

/** Read one part's opening tag from the markup. */
function openingTag(markup: string, part: 'image' | 'fallback'): string {
  return markup.match(new RegExp(`<[a-z]+[^>]*lui-avatar__${part}[^>]*>`))?.[0] ?? '';
}

/** Verify the browser can paint the picture before the component's script runs. */
function verifiesPictureInServerMarkup(): void {
  const markup = renderServerAvatar('/portrait.webp');
  const image = openingTag(markup, 'image');
  expect(markup).toContain('data-status="loading"');
  expect(image).toContain('src="/portrait.webp"');
  expect(image).toContain('data-state="visible"');
  expect(image).not.toMatch(/\shidden[\s=>/]/);
  expect(openingTag(markup, 'fallback')).toContain('data-state="visible"');
  expect(markup).toContain('>GH</span>');
}

/** Verify an image with nothing to load stays out of the fallback's way. */
function verifiesImageWithoutSource(): void {
  const image = openingTag(renderServerAvatar(undefined), 'image');
  expect(image).toContain('data-state="hidden"');
  expect(image).toMatch(/\shidden[\s=>/]/);
}

test('published Avatar renders its picture visible on the server', verifiesPictureInServerMarkup);
test('published Avatar hides an image with no source on the server', verifiesImageWithoutSource);
