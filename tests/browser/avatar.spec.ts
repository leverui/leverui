import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { createComponent } from 'solid-js';
import { renderToString, type JSX } from '@solidjs/web';
import type {
  AvatarFallback as FallbackExport,
  AvatarImage as ImageExport,
  AvatarRoot as RootExport,
} from '../../src';
import { setPageContent } from './page-content';

type ServerExports = {
  AvatarFallback: typeof FallbackExport;
  AvatarImage: typeof ImageExport;
  AvatarRoot: typeof RootExport;
};

const serverEntry = '../../dist/server/index.js';
const { AvatarFallback, AvatarImage, AvatarRoot } = (await import(serverEntry)) as ServerExports;
const portrait =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><rect width="24" height="24" fill="teal"/></svg>',
  );
const defaultCss = await readFile(new URL('../../dist/styles.css', import.meta.url), 'utf8');

/** Verify fallback, image status, reactive defaults, and group layout in Chromium. */
async function verifiesAvatarBrowserContract({ page }: { page: Page }): Promise<void> {
  await page.goto('/iframe.html?id=content-avatar--contract');
  const root = page.getByTestId('avatar-root');
  const fallback = page.getByTestId('avatar-fallback');
  const image = page.getByTestId('avatar-image');
  await expect(fallback).toHaveText('AL', { timeout: 30_000 });
  await expect(root).toHaveAttribute('data-avatar-root');
  await expect(root).toHaveAttribute('data-ref-tag', 'div');
  await expect(root).toHaveCSS('width', '36px');
  await expect(image).toHaveAttribute('draggable', 'false');
  await expect(image).toHaveAttribute('referrerpolicy', 'no-referrer');
  await expect(page.getByTestId('avatar-status')).toHaveText('error');
  await expect(page.getByTestId('avatar-icon-fallback').locator('svg')).toHaveCount(1);
  await expect(page.getByTestId('avatar-custom-fallback')).toHaveText('Custom');
  await expect(page.getByTestId('avatar-empty-child-fallback')).toHaveText('AL');
  await expect(page.getByTestId('avatar-external-root')).toHaveAttribute('data-avatar-root');
  await expect(page.getByTestId('avatar-child-root')).toHaveJSProperty('tagName', 'SECTION');
  await expect(page.getByTestId('avatar-child-root')).toHaveAttribute('data-avatar-root');
  await expect(page.getByTestId('avatar-child-fallback')).toHaveText('Child fallback');

  await page.getByTestId('avatar-name-toggle').click();
  await expect(fallback).toHaveText('GH');
  await page.getByTestId('avatar-size-toggle').click();
  await expect(root).toHaveCSS('width', '44px');
  await page.getByTestId('avatar-image-toggle').click();
  await expect(image).toBeVisible();
  await expect(page.getByTestId('avatar-status')).toHaveText('loaded');
  await expect(image).toHaveAttribute('alt', 'Grace Hopper');
  await expect(image).toHaveClass(/lui-avatar__image/);
  await expect(image).toHaveCSS('object-fit', 'cover');
  await page.addStyleTag({ content: '.lui-avatar__image { object-fit: contain; }' });
  await expect(image).toHaveCSS('object-fit', 'contain');
  const group = page.getByTestId('avatar-group');
  await expect(group).toHaveCSS('gap', '0px');
  await expect(page.getByTestId('avatar-group-first')).toHaveAttribute('data-lui-group-item', '');
  await expect(page.getByTestId('avatar-group-last')).toHaveCSS('width', '32px');
}

/** Render the published Avatar with initials and styling on the server. */
function renderServerAvatar(): JSX.Element {
  return createComponent(AvatarRoot, {
    id: 'server-avatar',
    size: 'lg' as const,
    variant: 'outline' as const,
    /** Create the fallback inside the primitive's machine context. */
    get children() {
      return createComponent(AvatarFallback, { name: 'Grace Hopper' });
    },
  });
}

/** Verify server markup and authored CSS geometry from the published entry. */
async function verifiesServerAvatar({ page }: { page: Page }): Promise<void> {
  const markup = renderToString(renderServerAvatar);
  expect(markup).toContain('GH');
  expect(markup).toContain('data-avatar-');
  expect(markup).toContain('lui-avatar__root');
  expect(markup).toContain('data-size="lg"');
  expect(markup).toContain('data-variant="outline"');
  expect(markup).not.toMatch(/<div[^>]*\s(?:size|variant|recipe)=/);
  await page.goto('/iframe.html?id=setup-browser-smoke--ready');
  await setPageContent(page, `<style>${defaultCss}</style>${markup}`);
  await expect(page.locator('[data-avatar-root]')).toHaveCSS('width', '44px');
}

/** Render the published Avatar with a picture and initials on the server. */
function renderServerPortrait(): JSX.Element {
  return createComponent(AvatarRoot, {
    id: 'server-portrait',
    /** Create both parts inside the primitive's machine context. */
    get children() {
      return [
        createComponent(AvatarImage, { src: portrait, alt: 'Grace Hopper' }),
        createComponent(AvatarFallback, { name: 'Grace Hopper' }),
      ];
    },
  });
}

/** Verify a server-rendered picture shows over the initials with no script on the page. */
async function verifiesServerPortrait({ page }: { page: Page }): Promise<void> {
  const markup = renderToString(renderServerPortrait);
  await page.goto('/iframe.html?id=setup-browser-smoke--ready');
  await setPageContent(page, `<style>${defaultCss}</style>${markup}`);
  const root = page.locator('[data-avatar-root]');
  const image = root.locator('img');
  await expect(root).toHaveAttribute('data-status', 'loading');
  await expect(image).toBeVisible();
  await expect(image).toHaveJSProperty('complete', true);
  expect(await image.boundingBox()).toEqual(await root.boundingBox());
  const covered = await root.evaluate(
    /** Read whether the picture is the element painted at the Avatar's center. */
    (node) => {
      const box = node.getBoundingClientRect();
      const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      return top === node.querySelector('img');
    },
  );
  expect(covered).toBe(true);
}

test(
  'Avatar preserves the primitive status and Lever UI slots in the browser',
  verifiesAvatarBrowserContract,
);
test('published Avatar renders initials and CSS styling on the server', verifiesServerAvatar);
test(
  'published Avatar shows a server-rendered picture before any script runs',
  verifiesServerPortrait,
);
