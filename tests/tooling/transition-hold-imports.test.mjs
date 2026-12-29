import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join, posix } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const distRoot = fileURLToPath(new URL('../../dist/', import.meta.url));
/** The built module that holds transitions while a page's stylesheets load. */
const holdModule = 'style-load/register.js';
const holdFolder = 'style-load/';
const manifestPath = 'styles/manifest.json';
/** Every import a built module makes for its effect alone. */
const bareImport = /^import "([^"]+)";$/gm;

/** Read one built file as text. */
function readBuilt(path) {
  return readFile(join(distRoot, path), 'utf8');
}

/** List the files a built module imports for their effect alone, as paths from the build's root. */
async function bareImports(modulePath) {
  const code = await readBuilt(modulePath);
  return [...code.matchAll(bareImport)].map(
    /** Resolve one specifier from the module that wrote it. */
    ([, specifier]) => posix.join(dirname(modulePath), specifier),
  );
}

/** List the browser build's modules, leaving out the hold's own files. */
async function browserModules() {
  const paths = await readdir(distRoot, { recursive: true });
  return paths.filter(
    /** Keep scripts outside the server build and the hold's folder. */
    (path) => path.endsWith('.js') && !path.startsWith('server/') && !path.startsWith(holdFolder),
  );
}

/** A module that brings a component's styles brings the hold first, and no other module does. */
async function styledModulesImportTheHold() {
  const { modules } = JSON.parse(await readBuilt(manifestPath));
  for (const path of await browserModules()) {
    const imports = await bareImports(path);
    if (!(path in modules)) {
      assert.ok(!imports.includes(holdModule), path);
      continue;
    }
    const firstStylesheet = imports.findIndex(
      /** Find a stylesheet import. */
      (imported) => imported.endsWith('.css'),
    );
    assert.ok(imports.includes(holdModule), path);
    assert.ok(imports.indexOf(holdModule) < firstStylesheet, path);
  }
}

/** The hold reads the page, so it has no place in the build that servers load. */
async function serverModulesLeaveTheHoldOut() {
  for (const path of await readdir(join(distRoot, 'server'), { recursive: true })) {
    if (!path.endsWith('.js')) continue;
    assert.doesNotMatch(await readBuilt(`server/${path}`), /style-load/, path);
  }
}

/** A bundler drops an import it believes has no effect, so the package must say this one has. */
async function packageKeepsTheHold() {
  const manifest = JSON.parse(await readFile(new URL('../../package.json', import.meta.url)));
  assert.ok(manifest.sideEffects.includes(`./dist/${holdModule}`));
  assert.match(await readBuilt(holdModule), /typeof document/);
}

test(
  'each styled module imports the transition hold before its stylesheets',
  styledModulesImportTheHold,
);
test('server modules do not import the transition hold', serverModulesLeaveTheHoldOut);
test('the package marks the transition hold as having an effect', packageKeepsTheHold);
