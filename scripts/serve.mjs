// Static server for the demo: serves demo/ and serves /pinz/* from build/. No dependency.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.map': 'application/json', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };
const port = Number(process.env.PORT) || 8787;

createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*"); // like jsDelivr: a page on another origin can import() the lazy modules
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  const dist = path.startsWith('/pinz/');
  const base = dist ? 'build' : 'demo';
  let rel = normalize(dist ? path.slice(5) : path).replace(/^([/\\])+/, '');
  if (!rel || rel.endsWith(sep)) rel += 'index.html';
  const file = join(base, rel);
  if (rel.startsWith('..')) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body);
  } catch { res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`Pinz demo: http://127.0.0.1:${port}/`));
