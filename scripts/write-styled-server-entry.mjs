import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

/** The server entry that bundlers load in development, relative to `dist`. */
export const styledServerEntry = 'server/index.styled.js';

/**
 * The styled server entry: every style, then the server entry itself.
 *
 * A dev server builds the styles of a server-rendered page from what the server code imports.
 * Plain Node never loads this file, because Node cannot import CSS.
 */
export const styledServerEntrySource = [
  '// Bundlers load this entry in development, so a dev server can put the styles in the page.',
  'import "../styles.css";',
  'export * from "./index.js";',
  '',
].join('\n');

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await writeFile(
    new URL(`../dist/${styledServerEntry}`, import.meta.url),
    styledServerEntrySource,
  );
  console.log(`Wrote the styled server entry to dist/${styledServerEntry}.`);
}
