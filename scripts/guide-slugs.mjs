import { readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const guideDirectory = fileURLToPath(new URL('../docs/components/', import.meta.url));
const guideExtension = '.md';
const guideIndex = 'README.md';
const guidePart = /\.part-\d+\.md$/;

/** List every component guide by the slug in its filename. */
export async function componentGuideSlugs() {
  return (await readdir(guideDirectory))
    .filter(
      /** Keep each guide's own page and leave out the index and continuation files. */
      (name) => name.endsWith(guideExtension) && name !== guideIndex && !guidePart.test(name),
    )
    .map(
      /** Read a guide's slug from its filename. */
      (name) => name.slice(0, -guideExtension.length),
    );
}

/** List the guides to check: those named on the command line, or every component guide. */
export async function requestedGuideSlugs() {
  const named = process.argv.slice(2);
  return named.length ? named : componentGuideSlugs();
}
