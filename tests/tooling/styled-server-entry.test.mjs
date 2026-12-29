import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  styledServerEntry,
  styledServerEntrySource,
} from '../../scripts/write-styled-server-entry.mjs';

const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
const plainServerEntry = 'server/index.js';
const browserEntry = 'index.js';
const resolveEntry = "console.log(import.meta.resolve('@leverui/components').split('/dist/')[1])";

/** Ask Node which entry the package name resolves to under the given conditions. */
function resolvedEntry(conditions) {
  const flags = conditions.map(
    /** Turn one condition into its Node flag. */
    (condition) => `--conditions=${condition}`,
  );
  const output = execFileSync(
    process.execPath,
    [...flags, '--input-type=module', '--eval', resolveEntry],
    { cwd: projectRoot, encoding: 'utf8' },
  );
  return output.trim();
}

/** The styled entry loads every style and then the server entry, and nothing else. */
async function styledEntryIsBuilt() {
  const built = await readFile(new URL(`../../dist/${styledServerEntry}`, import.meta.url), 'utf8');
  assert.equal(built, styledServerEntrySource);
}

/** Node cannot import CSS, so it must get the plain entry even in development. */
function nodeLoadsThePlainEntry() {
  assert.equal(resolvedEntry([]), plainServerEntry);
  assert.equal(resolvedEntry(['development']), plainServerEntry);
  assert.equal(resolvedEntry(['module']), plainServerEntry);
}

/** A bundler sets `module`, and a dev server also sets `development`. */
function devBundlersLoadTheStyledEntry() {
  assert.equal(resolvedEntry(['development', 'module']), styledServerEntry);
  assert.equal(resolvedEntry(['worker', 'development', 'module']), styledServerEntry);
}

/** An edge runtime also sets `browser`, and must still get the server build, as Solid gives it. */
function edgeRuntimesLoadTheServerEntry() {
  assert.equal(resolvedEntry(['worker', 'browser']), plainServerEntry);
  assert.equal(resolvedEntry(['deno']), plainServerEntry);
  assert.equal(resolvedEntry(['browser']), browserEntry);
}

test('the styled server entry is built as written', styledEntryIsBuilt);
test('Node loads the server entry without styles', nodeLoadsThePlainEntry);
test('a bundler in development loads the styled server entry', devBundlersLoadTheStyledEntry);
test(
  'an edge runtime loads the server entry, and a browser the browser entry',
  edgeRuntimesLoadTheServerEntry,
);
