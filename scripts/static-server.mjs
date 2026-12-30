import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const host = '127.0.0.1';
const contentTypes = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
};
const fallbackType = 'application/octet-stream';
const found = 200;
const notFound = 404;

/** Serve a folder of built files on a free local port, and return its address and a stop function. */
export async function serveDirectory(directory) {
  const server = createServer(
    /** Answer one request with the file it names. */
    async (request, response) => {
      const { pathname } = new URL(request.url ?? '/', `http://${host}`);
      const path = join(directory, normalize(pathname === '/' ? '/index.html' : pathname));
      try {
        const body = await readFile(path);
        response.writeHead(found, { 'content-type': contentTypes[extname(path)] ?? fallbackType });
        response.end(body);
      } catch {
        response.writeHead(notFound);
        response.end();
      }
    },
  );
  server.listen(0, host);
  await once(server, 'listening');
  const { port } = server.address();
  return {
    origin: `http://${host}:${port}`,
    /** Stop the server. */
    stop: () => server.close(),
  };
}
