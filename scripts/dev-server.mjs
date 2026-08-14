/**
 * Local dev server: serves the static site AND runs /api/* handlers.
 *
 * `python3 -m http.server` cannot execute the serverless function, so the API
 * route would 404 locally and the capture form would appear broken for the
 * wrong reason. This mounts the real handler so the whole path is testable
 * before deploying.
 *
 * Run: npm run dev    (then http://127.0.0.1:8080)
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const ROOT = process.cwd();
const PORT = Number(process.env.PORT || 8080);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.ico': 'image/x-icon'
};

/** Minimal shim of the request/response shape Vercel handlers expect. */
function shim(req, res, body) {
  req.body = body;
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (obj) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(obj));
    return res;
  };
  return { req, res };
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname.startsWith('/api/')) {
    const name = url.pathname.replace('/api/', '').replace(/\.js$/, '');
    let chunks = '';
    for await (const c of req) chunks += c;
    try {
      const mod = await import(`../api/${name}.js?t=${Date.now()}`);
      shim(req, res, chunks);
      await mod.default(req, res);
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ ok: false, error: 'handler_error', message: err.message }));
    }
    return;
  }

  let p = normalize(decodeURIComponent(url.pathname));
  if (p === '/' || p.endsWith('/')) p += 'index.html';
  const file = join(ROOT, p);
  if (!file.startsWith(ROOT)) { res.statusCode = 403; return res.end('forbidden'); }

  try {
    await stat(file);
    const data = await readFile(file);
    res.setHeader('Content-Type', TYPES[extname(file)] || 'application/octet-stream');
    res.end(data);
  } catch {
    res.statusCode = 404;
    res.end('not found');
  }
}).listen(PORT, '0.0.0.0', () => {
  console.log(`dev server on http://127.0.0.1:${PORT}  (api routes live)`);
});
