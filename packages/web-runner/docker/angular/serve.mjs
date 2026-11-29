// Static file server for a built Angular application (inside the untrusted
// container, on 127.0.0.1 only). Serves dist/app/browser with the usual SPA
// fallback (unknown paths without a file extension get index.html), and the
// preview bundle at /__pracstack/preview.json. Only GET and HEAD.
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const [root, portText] = process.argv.slice(2);
const site = join(root, 'app', 'browser');
const port = Number(portText);
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

function file(path) {
  try {
    const s = statSync(path);
    return s.isFile() ? readFileSync(path) : undefined;
  } catch {
    return undefined;
  }
}

createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end();
    return;
  }
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');
  if (url.pathname === '/__pracstack/preview.json') {
    const body = file(join(root, 'preview.json'));
    res.writeHead(body ? 200 : 404, { 'content-type': 'application/json' }).end(body);
    return;
  }
  let rel;
  try {
    rel = normalize(decodeURIComponent(url.pathname)).replace(/^[/\\]+/, '');
  } catch {
    res.writeHead(400).end();
    return;
  }
  if (rel.startsWith('..')) {
    res.writeHead(400).end();
    return;
  }
  let body = rel ? file(join(site, rel)) : undefined;
  let type = TYPES[extname(rel)] ?? 'application/octet-stream';
  if (!body && !extname(rel)) {
    body = file(join(site, 'index.html'));
    type = TYPES['.html'];
  }
  if (!body) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(req.method === 'HEAD' ? undefined : body);
}).listen(port, '127.0.0.1', () => console.log(`Serving the application on port ${port}`));
