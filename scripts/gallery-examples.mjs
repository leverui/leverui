import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from './packed-consumer-setup.mjs';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const galleryDirectory = join(projectRoot, '.tmp/gallery-styles');
const directoryFlag = '--gallery';
const examplesFlag = '--examples';

/** Build the gallery without the package stylesheet, unless a built one was given. */
export function galleryPath() {
  const position = process.argv.indexOf(directoryFlag);
  if (position !== -1) return resolve(process.argv[position + 1]);
  run('pnpm', ['exec', 'storybook', 'build', '--output-dir', galleryDirectory], projectRoot, {
    ...process.env,
    LEVERUI_STORYBOOK_WITHOUT_STYLES: '1',
  });
  return galleryDirectory;
}

/** List the example ids of a built gallery. */
export async function readExamples(directory) {
  const position = process.argv.indexOf(examplesFlag);
  const only = position === -1 ? undefined : process.argv[position + 1].split(',');
  const index = JSON.parse(await readFile(join(directory, 'index.json'), 'utf8'));
  return Object.values(index.entries)
    .filter(
      /** Keep the examples and leave the documentation pages out. */
      (entry) => entry.type === 'story',
    )
    .map(
      /** Keep the id of one example. */
      (entry) => entry.id,
    )
    .filter(
      /** Keep the examples named with the flag, or all of them. */
      (id) => !only || only.includes(id),
    );
}
