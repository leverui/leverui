import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { packedServerChecks } from '../../scripts/packed-consumer-server-checks.mjs';

const checksFolder = fileURLToPath(new URL('../packed-consumer/src/', import.meta.url));
const scriptsFolder = fileURLToPath(new URL('../../scripts/', import.meta.url));
/** The name every server check ends with. */
const serverCheckName = /(?:^|-)server\.mjs$/;

/** List the server checks in the packed app's source folder. */
async function serverCheckFiles() {
  const names = await readdir(checksFolder);
  return names.filter(
    /** Keep the server checks. */
    (name) => serverCheckName.test(name),
  );
}

/** List the server checks that a script other than the packed-app check runs by name. */
async function checksRunByOtherScripts(files) {
  const scripts = (await readdir(scriptsFolder)).filter(
    /** Keep the script modules. */
    (name) => name.endsWith('.mjs'),
  );
  const sources = await Promise.all(
    scripts.map(
      /** Read one script. */
      (name) => readFile(join(scriptsFolder, name), 'utf8'),
    ),
  );
  return files.filter(
    /** Keep a check that some script names as a file to run. */
    (file) =>
      sources.some(
        /** Look for the check's path in one script. */
        (source) => source.includes(`'src/${file}'`),
      ),
  );
}

/** A server check that no script runs proves nothing, so every one must be run somewhere. */
async function everyServerCheckIsRun() {
  const files = await serverCheckFiles();
  const run = new Set([...packedServerChecks, ...(await checksRunByOtherScripts(files))]);
  const unused = files.filter(
    /** Keep a check that nothing runs. */
    (file) => !run.has(file),
  );
  assert.deepEqual(unused, [], 'Add each to scripts/packed-consumer-server-checks.mjs.');
}

/** The packed-app check runs each listed file once, and each listed file exists. */
async function listedChecksExistOnce() {
  const files = new Set(await serverCheckFiles());
  const missing = packedServerChecks.filter(
    /** Keep a listed check that has no file. */
    (check) => !files.has(check),
  );
  assert.deepEqual(missing, []);
  assert.equal(new Set(packedServerChecks).size, packedServerChecks.length);
}

test('every packed-app server check is run by a script', everyServerCheckIsRun);
test('the packed-app check lists each server check once', listedChecksExistOnce);
