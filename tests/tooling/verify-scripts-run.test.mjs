import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { listPackedChecks } from '../../scripts/packed-checks.mjs';

const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
const workflowFolders = ['.github/workflows', '.github/actions/install'];
/** A script that checks the package, which proves nothing unless CI runs it. */
const verifyScript = /^verify-.+\.mjs$/;
/** The script that runs the packed checks it finds, without naming them. */
const packedCheckRunner = 'run-packed-checks.mjs';

/** Read every file in a project folder as text. */
async function readFolder(folder) {
  const names = await readdir(join(projectRoot, folder));
  return Promise.all(
    names.map(
      /** Read one file. */
      (name) => readFile(join(projectRoot, folder, name), 'utf8'),
    ),
  );
}

/** Read each script module's text by its filename. */
async function readScripts() {
  const names = (await readdir(join(projectRoot, 'scripts'))).filter(
    /** Keep the script modules. */
    (name) => name.endsWith('.mjs'),
  );
  const entries = await Promise.all(
    names.map(
      /** Pair one script's name with its text. */
      async (name) => [name, await readFile(join(projectRoot, 'scripts', name), 'utf8')],
    ),
  );
  return new Map(entries);
}

/** Report whether a command line runs a package script by name. */
function runsPackageScript(text, name) {
  return new RegExp(`pnpm (?:run )?${name}(?![\\w:-])`).test(text);
}

/**
 * List the script modules CI runs: those a workflow names, those a package script it runs names,
 * and those another such module imports or runs.
 */
async function scriptsRunByCi() {
  const manifest = JSON.parse(await readFile(join(projectRoot, 'package.json'), 'utf8'));
  const packageScripts = new Map(Object.entries(manifest.scripts));
  const scripts = await readScripts();
  const packedChecks = await listPackedChecks();
  const pending = (await Promise.all(workflowFolders.map(readFolder))).flat();
  const seenCommands = new Set();
  const run = new Set();
  /** Follow one script module, once. */
  const follow = (name) => {
    if (run.has(name)) return;
    run.add(name);
    pending.push(scripts.get(name) ?? '');
    if (name === packedCheckRunner) packedChecks.forEach(follow);
  };
  while (pending.length > 0) {
    const text = pending.pop();
    for (const [name, command] of packageScripts) {
      if (seenCommands.has(name) || !runsPackageScript(text, name)) continue;
      seenCommands.add(name);
      pending.push(command);
    }
    for (const name of scripts.keys()) if (text.includes(`/${name}`)) follow(name);
  }
  return run;
}

/** A check that CI never runs can fail for months without anyone knowing. */
async function everyVerifyScriptRunsInCi() {
  const run = await scriptsRunByCi();
  const names = await readdir(join(projectRoot, 'scripts'));
  const unrun = names.filter(
    /** Keep a verify script that CI does not reach. */
    (name) => verifyScript.test(name) && !run.has(name),
  );
  assert.deepEqual(unrun, [], 'Run each from a workflow in .github/workflows.');
}

test('CI runs every verify script', everyVerifyScriptRunsInCi);
