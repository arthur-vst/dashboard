/* Serves the folder on this computer: node tools/serve.mjs [port] */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', shortcut: 'application/octet-stream', webmanifest: 'application/manifest+json' }, root = new URL('../', import.meta.url);
createServer(async (q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(1) || 'index.html'; const u = new URL(p, root);
  if (!u.href.startsWith(root.href)) { r.writeHead(403).end(); return; }
  try { const b = await readFile(u); r.writeHead(200, { 'content-type': TYPE[p.split('.').pop()] || 'text/plain', 'cache-control': 'no-store' }).end(b); } catch (e) { r.writeHead(404).end(); }
}).listen(+process.argv[2] || 8123);
