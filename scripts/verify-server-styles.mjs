import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { installConsumer, prepareConsumer, run } from './packed-consumer-setup.mjs';

const host = '127.0.0.1';
const fixture = 'server-styles';
const readyAttempts = 100;
const readyInterval = 300;
const hostLayerOrder = '@layer theme, base, lui, components, utilities;';
const usedLayer = /@layer lui\.recipes\.button\s*\{/;
const unusedLayer = /@layer lui\.recipes\.dialog\s*\{/;
const stylesheetLink = /<link[^>]+rel="stylesheet"[^>]*href="([^"]+)"/g;

/** Reserve a free localhost port for one server. */
async function availablePort() {
  const listener = createServer();
  listener.listen(0, host);
  await once(listener, 'listening');
  const { port } = listener.address();
  listener.close();
  await once(listener, 'close');
  return port;
}

/** Wait until the server answers, then return the page it renders. */
async function readPage(server, origin) {
  for (let attempt = 0; attempt < readyAttempts; attempt += 1) {
    assert.equal(server.exitCode, null, 'The server exited before it answered.');
    try {
      const response = await fetch(origin);
      if (response.ok) return await response.text();
    } catch {
      // A refused connection is expected while the server starts.
    }
    await delay(readyInterval);
  }
  throw new Error('The server did not answer.');
}

/** Start a server on a free port, hand its page to `verify`, and stop the server afterwards. */
async function withServer(start, cwd, verify) {
  const port = await availablePort();
  const origin = `http://${host}:${port}/`;
  const [command, ...args] = start(port);
  const server = spawn(command, args, {
    cwd,
    env: { ...process.env, PORT: String(port) },
    stdio: 'inherit',
  });
  try {
    return await verify(await readPage(server, origin), origin);
  } finally {
    if (server.exitCode === null && server.signalCode === null) {
      server.kill('SIGTERM');
      await once(server, 'exit');
    }
  }
}

/** Read every stylesheet the page links. */
async function linkedCss(html, origin) {
  const links = [...html.matchAll(stylesheetLink)].map(
    /** Keep the address of one stylesheet. */
    (match) => match[1],
  );
  const sheets = await Promise.all(
    links.map(
      /** Fetch one linked stylesheet. */
      async (href) => (await fetch(new URL(href, origin))).text(),
    ),
  );
  return sheets.join('');
}

/** A layer order the host writes in the page head must come before every stylesheet. */
function verifyLayerOrderIsFirst(html) {
  const position = html.indexOf(hostLayerOrder);
  assert.notEqual(position, -1, "The page lost the host's layer order.");
  const before = html.slice(0, position);
  assert.doesNotMatch(before, /rel="stylesheet"/, "A stylesheet precedes the host's layer order.");
  assert.equal(before.match(/<style/g)?.length, 1, "Styles precede the host's layer order.");
}

/** The dev server's first HTML must already carry the component styles. */
function verifyDevPage(html) {
  verifyLayerOrderIsFirst(html);
  assert.match(html, /lui-button/, 'The dev server did not render the Button.');
  assert.match(html, usedLayer, "The dev server's HTML arrived without the component styles.");
}

/** The built page must link the styles of the components it uses, and only those. */
async function verifyBuiltPage(html, origin) {
  verifyLayerOrderIsFirst(html);
  assert.match(html, /lui-button/, 'The built server did not render the Button.');
  const css = await linkedCss(html, origin);
  assert.match(css, usedLayer, 'The built page does not link the Button styles.');
  assert.doesNotMatch(css, unusedLayer, 'The built page links the styles of an unused component.');
  return css.length;
}

/** Render one server-rendered app with the dev server and with its production build. */
async function verifyServerStyles(directory) {
  await prepareConsumer(directory, {
    ignoreScripts: true,
    tools: ['typescript', 'vite', '@solidjs/vite-plugin'],
  });
  // This check also runs on its own, where no earlier install has cached the registry data an offline install needs.
  await installConsumer(directory);
  const app = join(directory, fixture);
  const vite = join(directory, 'node_modules/vite/bin/vite.js');
  await withServer(
    /** Run the dev server on the given port. */
    (port) => ['node', vite, '--host', host, '--port', String(port), '--strictPort'],
    app,
    verifyDevPage,
  );
  run('node', [vite, 'build'], app, process.env);
  return withServer(
    /** Run the built Node server, which reads its port from `PORT`. */
    () => ['node', 'dist/server/node.js'],
    app,
    verifyBuiltPage,
  );
}

const consumerDirectory = await mkdtemp(join(tmpdir(), 'leverui-server-styles-'));
try {
  const bytes = await verifyServerStyles(consumerDirectory);
  console.log(`Server rendering carries styles in development and in a build (${bytes} bytes).`);
} finally {
  await rm(consumerDirectory, { recursive: true, force: true });
}
