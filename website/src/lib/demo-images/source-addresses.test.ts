import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { demoImagePrefix, rewriteDemoImageAddresses } from './fingerprint';
import { readDemoImages, scriptFile } from './fingerprint-plugin';

const projectRoot = resolve(import.meta.dirname, '../../../..');
const images = readDemoImages(join(projectRoot, 'website/public'));
/** The folders whose modules the site builds into its pages. */
const sourceFolders = ['demos', 'website/src'];
/** Folders the site build does not read as page code: generated code text, and this check. */
const skippedFolders = ['website/src/generated', 'website/src/lib/demo-images'];

/** List every module under a folder that names a demo image. */
function modulesWithDemoImages(folder: string): readonly string[] {
  return readdirSync(join(projectRoot, folder), { recursive: true, withFileTypes: true })
    .filter(
      /** Keep page code only. */
      (entry) => entry.isFile() && scriptFile.test(entry.name),
    )
    .map(
      /** Give each module's full path. */
      (entry) => join(entry.parentPath, entry.name),
    )
    .filter(
      /** Keep modules outside the skipped folders that name a demo image. */
      (file) =>
        !skippedFolders.some(
          /** Whether the module sits in this skipped folder. */
          (skipped) => file.startsWith(join(projectRoot, skipped)),
        ) && readFileSync(file, 'utf8').includes(demoImagePrefix),
    );
}

describe('demo image addresses in the examples and the site', () => {
  const modules = sourceFolders.flatMap(modulesWithDemoImages);

  it('finds the modules that use demo images', () => {
    expect(modules.length).toBeGreaterThan(0);
  });

  it.each(modules)('%s writes each address whole and names a real file', (file) => {
    const code = readFileSync(file, 'utf8');
    expect(() => rewriteDemoImageAddresses(code, images, file)).not.toThrow();
  });
});
