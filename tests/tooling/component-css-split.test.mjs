import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join, posix } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  layerOrderFile,
  readSheetOrder,
  sharedComponents,
} from '../../scripts/component-css-sheets.mjs';
import { styledServerEntry } from '../../scripts/write-styled-server-entry.mjs';

const distRoot = fileURLToPath(new URL('../../dist/', import.meta.url));
const sheetFolder = 'styles';
const layerOrderSource = new URL(`../../src/styles/${layerOrderFile}`, import.meta.url);
const sharedSheets = ['layers', 'shared'];
const cssImport = /^import "([^"]+\.css)";$/gm;
const layerBlock = /@layer ([a-z0-9.-]+)\{/g;

/** Read a built file as text. */
function readBuilt(path) {
  return readFile(join(distRoot, path), 'utf8');
}

/** Read which stylesheets the build recorded for each module. */
async function readManifest() {
  return JSON.parse(await readBuilt(`${sheetFolder}/manifest.json`));
}

/** Name the layers whose blocks a stylesheet holds. */
function layersIn(css) {
  const layers = new Set();
  for (const [, layer] of css.matchAll(layerBlock)) layers.add(layer);
  return [...layers];
}

/** List the stylesheets a built module imports, by sheet name. */
async function importedSheets(modulePath) {
  const sheets = [];
  for (const [, specifier] of (await readBuilt(modulePath)).matchAll(cssImport)) {
    const target = posix.normalize(posix.join(dirname(modulePath), specifier));
    assert.ok(target.startsWith(`${sheetFolder}/`), `${modulePath} imports ${specifier}`);
    sheets.push(target.slice(sheetFolder.length + 1, -'.css'.length));
  }
  return sheets;
}

/** The complete stylesheet is the pieces in order: nothing missing and nothing twice. */
async function completeStylesheetIsThePieces() {
  const { sheets } = await readManifest();
  let pieces = '';
  for (const sheet of [...sharedSheets, ...sheets]) {
    pieces += await readBuilt(`${sheetFolder}/${sheet}.css`);
  }
  assert.equal(await readBuilt('styles.css'), pieces);
}

/** The folder holds one stylesheet per listed component and no stray one. */
async function folderMatchesTheList() {
  const { sheets } = await readManifest();
  const built = [];
  for (const name of await readdir(join(distRoot, sheetFolder))) {
    if (name.endsWith('.css')) built.push(name.slice(0, -'.css'.length));
  }
  assert.deepEqual(built.sort(), [...sharedSheets, ...sheets].sort());
}

/** Each component stylesheet holds only its own sublayer, so load order cannot matter. */
async function sheetsHoldOnlyTheirSublayer() {
  const { sheets } = await readManifest();
  for (const sheet of sheets) {
    const css = await readBuilt(`${sheetFolder}/${sheet}.css`);
    assert.deepEqual(layersIn(css), [`lui.recipes.${sheet}`], `${sheet}.css`);
  }
}

/**
 * The layer stylesheet declares every sublayer in the listed order. The shared stylesheet holds
 * the shared layers and the shared components, and no other recipe.
 */
async function sharedSheetsHoldNoRecipe() {
  const { sheets } = await readManifest();
  const order = readSheetOrder(await readFile(layerOrderSource, 'utf8'));
  const layers = await readBuilt(`${sheetFolder}/layers.css`);
  assert.ok(layers.includes(`@layer lui.recipes{@layer ${order.join(',')};}`));
  assert.deepEqual(layersIn(layers), ['lui.recipes']);
  assert.deepEqual(
    sheets,
    order.filter(
      /** Leave out the components that ship in the shared stylesheet. */
      (sheet) => !sharedComponents.includes(sheet),
    ),
  );
  const shared = await readBuilt(`${sheetFolder}/shared.css`);
  const sharedRecipes = sharedComponents.map(
    /** Name the sublayer of one shared component. */
    (component) => `lui.recipes.${component}`,
  );
  assert.deepEqual(
    layersIn(shared).sort(),
    ['lui.base', 'lui.reset', 'lui.tokens', 'lui.utilities', ...sharedRecipes].sort(),
  );
}

/** Every recorded module imports the layer order, the shared layers, and its own sheets. */
async function modulesImportTheirSheets() {
  const { sheets, modules } = await readManifest();
  const imported = new Set();
  for (const [modulePath, expected] of Object.entries(modules)) {
    assert.deepEqual(await importedSheets(modulePath), [...sharedSheets, ...expected], modulePath);
    for (const sheet of expected) imported.add(sheet);
  }
  assert.deepEqual([...imported].sort(), [...sheets].sort(), 'Every sheet has a module.');
}

/** A module outside the record imports no stylesheet. */
async function otherModulesImportNoCss() {
  const { modules } = await readManifest();
  for (const path of await readdir(distRoot, { recursive: true })) {
    if (!path.endsWith('.js') || path.startsWith('server/') || path in modules) continue;
    assert.doesNotMatch(await readBuilt(path), /\.css["']/, path);
  }
}

/** The server entry must load in Node, which cannot import CSS. Only the styled entry may. */
async function serverModulesImportNoCss() {
  for (const path of await readdir(join(distRoot, 'server'), { recursive: true })) {
    if (!path.endsWith('.js') || `server/${path}` === styledServerEntry) continue;
    assert.doesNotMatch(await readBuilt(`server/${path}`), /\.css["']/, path);
  }
}

test(
  'styles.css is exactly the layer, shared, and component stylesheets',
  completeStylesheetIsThePieces,
);
test('the stylesheet folder matches the listed components', folderMatchesTheList);
test('each component stylesheet holds only its own sublayer', sheetsHoldOnlyTheirSublayer);
test('the layer and shared stylesheets hold no recipe', sharedSheetsHoldNoRecipe);
test('built modules import the stylesheets recorded for them', modulesImportTheirSheets);
test('modules without styled hooks import no stylesheet', otherModulesImportNoCss);
test('server modules import no stylesheet', serverModulesImportNoCss);
