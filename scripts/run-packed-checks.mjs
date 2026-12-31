import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { listPackedChecks, scriptsDirectory } from './packed-checks.mjs';

const millisecondsPerSecond = 1000;

/** Run one check with its output shown, and report whether it passed. */
function passes(check) {
  const started = Date.now();
  const result = spawnSync('node', [join(scriptsDirectory, check)], { stdio: 'inherit' });
  const seconds = Math.round((Date.now() - started) / millisecondsPerSecond);
  const passed = result.status === 0;
  console.log(`${passed ? 'passed' : 'FAILED'}: ${check} (${seconds}s)`);
  return passed;
}

/** Run every packed check, so one failure does not hide the others. */
async function main() {
  const checks = await listPackedChecks();
  const failed = checks.filter(
    /** Keep a check that did not pass. */
    (check) => !passes(check),
  );
  if (failed.length === 0) {
    console.log(`All ${checks.length} packed checks passed.`);
    return;
  }
  console.error(`${failed.length} of ${checks.length} packed checks failed: ${failed.join(', ')}`);
  process.exitCode = 1;
}

await main();
