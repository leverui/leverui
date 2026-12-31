import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installConsumer, prepareConsumer, run, runTypecheck } from './packed-consumer-setup.mjs';
import { runBatchedConsumerTypecheck } from './packed-consumer-bounded-typecheck.mjs';
import { packedServerChecks } from './packed-consumer-server-checks.mjs';

const projectDirectory = fileURLToPath(new URL('../', import.meta.url));

/** Exercise strict types, bundling, SSR, and Chromium outside the repository. */
async function verifyPackedConsumer(directory) {
  await prepareConsumer(directory, { ignoreScripts: true });
  await installConsumer(directory);

  /** Check component examples separately; the aggregate entry is bundled and browser tested below. */
  runBatchedConsumerTypecheck(directory);
  runTypecheck(['--noEmit', '-p', 'tsconfig.alert.json'], directory);
  runTypecheck(['--noEmit', '-p', 'tsconfig.checkmark.json'], directory);
  runTypecheck(['--noEmit', '-p', 'tsconfig.empty-state.json'], directory);
  runTypecheck(['--noEmit', '-p', 'tsconfig.progress.json'], directory);
  runTypecheck(['--noEmit', '-p', 'tsconfig.progress-circle.json'], directory);
  runTypecheck(['--noEmit', '-p', 'tsconfig.radiomark.json'], directory);
  runTypecheck(['--noEmit', '-p', 'tsconfig.skeleton.json'], directory);
  runTypecheck(['--noEmit', '-p', 'tsconfig.toast.json'], directory);
  runTypecheck(['--noEmit', '-p', 'tsconfig.strict.json'], directory);
  run('pnpm', ['exec', 'vite', 'build'], directory);
  for (const check of packedServerChecks) run('node', [`src/${check}`], directory);
  run(
    'node',
    [join(projectDirectory, 'scripts/packed-consumer-browser.mjs'), directory],
    projectDirectory,
  );
}

const consumerDirectory = await mkdtemp(join(tmpdir(), 'leverui-packed-consumer-'));
try {
  await verifyPackedConsumer(consumerDirectory);
  console.log('Packed Solid consumer: strict types, browser bundle, SSR, and CSS passed.');
} finally {
  await rm(consumerDirectory, { recursive: true, force: true });
}
