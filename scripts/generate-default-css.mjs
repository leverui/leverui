import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { transform } from 'esbuild';
import { verifyAuthoredCssContract } from './authored-css-contract.mjs';
import { defaultCssFiles } from './default-css-sources.mjs';
import { groupSources, layersSheet, readCssSources, sharedSheet } from './component-css-sheets.mjs';

const outputDirectory = new URL('../dist/', import.meta.url);
const sourceDirectory = new URL('../src/styles/', import.meta.url);
/** The whole stylesheet, for an app that does not bundle the component modules. */
const completeStylesheet = 'styles.css';
/** The folder of the stylesheets that the component modules import. */
const sheetFolder = 'styles';
const maximumSourceLines = 200;

// The same widths as the `--lui-breakpoints-*` variables and `breakpoint-thresholds.ts`.
const breakpointWidths = ['480px', '768px', '1024px', '1280px', '1536px'];

/** Keep the ordered bundle list synchronized with every authored CSS file. */
async function verifySourceList() {
  const unlisted = [];
  for (const name of await readdir(sourceDirectory)) {
    if (name.endsWith('.css') && !defaultCssFiles.includes(name)) unlisted.push(name);
  }
  if (unlisted.length) {
    throw new Error(`CSS source is absent from the bundle list: ${unlisted.join(', ')}`);
  }
}

/** Reject a width query that is not one of the five pixel breakpoints. */
function verifyBreakpoints(name, css) {
  for (const [query] of css.matchAll(/@media[^{]*width[^{]*/g)) {
    for (const [width] of query.matchAll(/[\d.]+[a-z]+/g)) {
      if (!breakpointWidths.includes(width)) {
        throw new Error(
          `CSS source uses a width that is not a breakpoint: ${name}: ${query.trim()}`,
        );
      }
    }
  }
}

/** Reject an authored CSS fragment that breaks a project limit. */
function verifySource(name, css) {
  verifyBreakpoints(name, css);
  if (css.split('\n').length > maximumSourceLines) {
    throw new Error(`CSS source exceeds ${maximumSourceLines} lines: ${name}`);
  }
  if (!css.startsWith('@layer lui.')) {
    throw new Error(`CSS source must declare a Lever UI layer: ${name}`);
  }
}

/**
 * Remove only whitespace and comments. Rewriting values would change what code reads back from
 * a variable, such as `150ms` becoming `.15s`.
 */
async function minify(css) {
  return (await transform(`${css}\n`, { loader: 'css', minifyWhitespace: true })).code;
}

/** Build each stylesheet, and the complete one from the same pieces in the same order. */
async function buildStylesheets(sources) {
  const { layers, shared, sheets } = groupSources(sources);
  const files = new Map();
  files.set(`${sheetFolder}/${layersSheet}.css`, await minify(layers));
  files.set(`${sheetFolder}/${sharedSheet}.css`, await minify(shared.join('\n')));
  for (const [sheet, parts] of sheets) {
    files.set(`${sheetFolder}/${sheet}.css`, await minify(parts.join('\n')));
  }
  files.set(completeStylesheet, [...files.values()].join(''));
  return files;
}

await verifySourceList();
const sources = await readCssSources();
for (const [name, css] of sources) verifySource(name, css);
verifyAuthoredCssContract(sources);
const files = await buildStylesheets(sources);
if (!files.get(completeStylesheet)?.includes('--lui-colors-bg:')) {
  throw new Error('The default stylesheet is missing semantic color tokens.');
}

if (process.argv.includes('--check')) {
  for (const [path, css] of files) {
    const current = await readFile(new URL(path, outputDirectory), 'utf8');
    if (current !== css) throw new Error(`Default CSS is stale; run pnpm build: ${path}`);
  }
  console.log('Default stylesheets match authored Lever UI CSS.');
} else {
  await mkdir(new URL(`${sheetFolder}/`, outputDirectory), { recursive: true });
  for (const [path, css] of files) await writeFile(new URL(path, outputDirectory), css);
  console.log(`Bundled authored Lever UI CSS into ${files.size} stylesheets in dist.`);
}
