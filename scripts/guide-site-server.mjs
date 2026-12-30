import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { run } from './packed-consumer-setup.mjs';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const host = '127.0.0.1';
const siteUrlVariable = 'LEVERUI_SITE_URL';
const readyAttempts = 200;
const readyInterval = 300;

/** Reserve a free local port. */
async function availablePort() {
  const listener = createServer();
  listener.listen(0, host);
  await once(listener, 'listening');
  const { port } = listener.address();
  listener.close();
  await once(listener, 'close');
  return port;
}

/** Wait until the site answers. */
async function waitForSite(server, url) {
  for (let attempt = 0; attempt < readyAttempts; attempt += 1) {
    if (server.exitCode !== null) throw new Error('The documentation site stopped early.');
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // A refused connection is expected while the site starts.
    }
    await delay(readyInterval);
  }
  throw new Error('The documentation site did not start.');
}

/**
 * Make the documentation site available to the guide readers, which take its address from
 * `LEVERUI_SITE_URL`. A site that is already running is used as it is. Returns a function
 * that stops the site if this call started it.
 */
export async function useGuideSite() {
  if (process.env[siteUrlVariable]) return () => {};
  run('node', ['scripts/generate-guide-example-source.mjs'], projectRoot);
  const port = await availablePort();
  const url = `http://${host}:${port}`;
  const server = spawn(
    'pnpm',
    ['-C', 'website', 'exec', 'vite', '--host', host, '--port', String(port), '--strictPort'],
    { cwd: projectRoot, stdio: 'ignore' },
  );
  await waitForSite(server, url);
  process.env[siteUrlVariable] = url;
  return () => server.kill('SIGTERM');
}
