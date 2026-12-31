/**
 * A Vite plugin that gives the demo images fingerprinted names in the built site.
 *
 * The examples write plain addresses such as `/demo-images/avatars/avatar-1.webp`, which the dev
 * server and Storybook serve from `website/public/`. The build rewrites each address the pages
 * use to a file named after its contents, and leaves the plain copies out. The code a guide
 * shows to readers keeps the plain address.
 */
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import type { Plugin } from 'vite';
import {
  demoImagePrefix,
  fingerprintedFileName,
  rewriteDemoImageAddresses,
  type DemoImages,
  type FingerprintedImage,
} from './fingerprint';

/** Modules that run in the page. JSON, Markdown, and styles hold no address the pages use. */
export const scriptFile = /\.[cm]?[jt]sx?$/;
/** An example's source, loaded as text for a guide's code panel. */
const rawQuery = '?raw';
/** The build that writes the site's files; the server build only renders pages. */
const clientEnvironment = 'client';

/** Read every demo image and name it after its contents. */
export function readDemoImages(publicDirectory: string): DemoImages {
  const folder = join(publicDirectory, demoImagePrefix);
  const images = new Map<string, FingerprintedImage>();
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || entry.name.startsWith('.')) continue;
    const file = join(entry.parentPath, entry.name);
    const path = relative(folder, file).split(sep).join('/');
    const source = readFileSync(file);
    images.set(`${demoImagePrefix}${path}`, {
      fileName: fingerprintedFileName(path, source),
      source,
    });
  }
  return images;
}

/** Whether a module's code runs in the page, where a demo image address is a request. */
function runsInPage(id: string): boolean {
  const [file = ''] = id.split('?');
  return scriptFile.test(file) && !id.endsWith(rawQuery) && !file.includes('/node_modules/');
}

/** Fingerprint the demo images under `publicDirectory` in the built site. */
export function demoImageFingerprintPlugin(publicDirectory: string): Plugin {
  let images: DemoImages | undefined;
  /** Read the images once for both builds, so each gives a picture the same name. */
  const demoImages = (): DemoImages => (images ??= readDemoImages(publicDirectory));
  return {
    name: 'leverui-demo-image-fingerprint',
    apply: 'build',
    /** Point each module at the fingerprinted files. */
    transform(code, id) {
      if (!code.includes(demoImagePrefix) || !runsInPage(id)) return null;
      return { code: rewriteDemoImageAddresses(code, demoImages(), id), map: null };
    },
    /** Add the fingerprinted files to the site's output. */
    generateBundle() {
      if (this.environment.name !== clientEnvironment) return;
      for (const { fileName, source } of demoImages().values()) {
        this.emitFile({ type: 'asset', fileName, source });
      }
    },
    /** Leave out the plain copies Vite took from `public/`, which no page asks for. */
    closeBundle() {
      if (this.environment.name !== clientEnvironment) return;
      const { root, build } = this.environment.config;
      rmSync(join(resolve(root, build.outDir), demoImagePrefix), { recursive: true, force: true });
    },
  };
}
