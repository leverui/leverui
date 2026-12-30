import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installConsumer, packArchive, run } from './packed-consumer-setup.mjs';

const projectDirectory = fileURLToPath(new URL('../', import.meta.url));
const starterDirectory = join(projectDirectory, 'examples/solid-starter');
const packageName = '@leverui/components';
const archiveExtension = '.tgz';
/** What a local run leaves in the starter, which a fresh copy must not carry. */
const localFiles = new Set(['node_modules', 'dist', 'pnpm-lock.yaml']);

/** Report whether a file belongs to the starter itself. */
function isStarterFile(path) {
  return !localFiles.has(basename(path)) && !path.endsWith(archiveExtension);
}

/** Read the archive the starter's manifest installs the package from. */
async function expectedArchive(directory) {
  const manifest = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'));
  return manifest.dependencies[packageName];
}

/** Install this checkout's package into a fresh copy of the starter, then build and open it. */
async function verifyPackedStarter(directory) {
  await cp(starterDirectory, directory, { recursive: true, filter: isStarterFile });
  const archive = await packArchive(directory, { ignoreScripts: true });
  assert.equal(
    await expectedArchive(directory),
    `file:./${archive}`,
    "The starter's package.json must name the archive of the current version.",
  );
  await installConsumer(directory);
  run('pnpm', ['typecheck'], directory);
  run('pnpm', ['build'], directory);
  console.log(
    run('node', [join(projectDirectory, 'scripts/verify-solid-starter.mjs'), directory], directory),
  );
}

const starterCopy = await mkdtemp(join(tmpdir(), 'leverui-packed-starter-'));
try {
  await verifyPackedStarter(starterCopy);
} finally {
  await rm(starterCopy, { recursive: true, force: true });
}
