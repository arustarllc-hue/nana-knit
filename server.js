import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Nana } from './nana.js';

const nana = new Nana(), ROOT = path.resolve('public'), PORT = process.env.PORT || 8080, DATA = process.env.NANA_DATA || './data';
// Only the owner may read or press. NANA_SHOW=1 lets everyone read: use it with made-up letters only.
const SHOW = process.env.NANA_SHOW === '1', KEY = process.env.NANA_KEY || await savedKey();
async function savedKey() { const f = path.join(DATA, 'key'); try { return (await fs.readFile(f, 'utf8')).trim(); } catch { const k = randomBytes(18).toString('base64url'); await fs.mkdir(DATA, { recursive: true }); await fs.writeFile(f, k, { mode: 0o600 }); return k; } }
const same = (a, b) => { const x = Buffer.from(String(a || '')), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
const owner = (req) => same(req.headers['x-nana-key'], KEY);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const send = (res, code, body, type = 'application/json') => { res.writeHead(code, { 'content-type': type, 'cache-control': type.startsWith('image') || type.startsWith('font') ? 'public, max-age=86400' : 'no-cache', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:" }); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
let lastLook = 0;

http.createServer(async (req, res) => {
  try {
    const url = new URL('http://x' + req.url), p = url.pathname;
    if (p === '/api/state') {
      if (owner(req)) { await nana.beat(); return send(res, 200, { ...await nana.greet(), owner: true }); }
      if (!SHOW) return send(res, 401, { error: 'I only show my knitting to family' }); const seen = await nana.state();   // visitors get no links: the letters and issues stay private
      return send(res, 200, { ...seen, rows: seen.rows.map(({ url, ...row }) => row), offers: [], owner: false });
    }
    if (p.startsWith('/api/') && req.method === 'POST') {
      const parts = []; let size = 0; for await (const c of req) { parts.push(c); if ((size += c.length) > 2e6) return send(res, 413, { error: 'Too long' }); } const raw = Buffer.concat(parts);
      if (p === '/api/github') {                   // GitHub's own doorbell: a changed issue wakes the Sprite, and she looks before you do
        const secret = process.env.NANA_HOOK_SECRET; if (!secret || !same(req.headers['x-hub-signature-256'], `sha256=${createHmac('sha256', secret).update(raw).digest('hex')}`)) return send(res, 403, { error: 'Wrong signature' });
        await nana.beat(); await nana.look(); return send(res, 200, { ok: true });
      }
      if (!owner(req)) return send(res, 403, { error: 'Only the owner can do that' });
      const { id, text } = size && size < 20000 ? JSON.parse(raw) : {};
      if (p === '/api/look') { if (Date.now() - lastLook < 10000) return send(res, 200, { ...await nana.state(), owner: true }); lastLook = Date.now(); await nana.beat(); return send(res, 200, { ...await nana.look(), owner: true }); }
      if (p === '/api/yes') return send(res, 200, { ...await nana.accept(id, text), owner: true });
      if (p === '/api/no') return send(res, 200, { ...await nana.refuse(id), owner: true });
    }
    const file = path.join(ROOT, p === '/' ? 'index.html' : path.normalize(p)); if (!file.startsWith(ROOT + path.sep)) return send(res, 404, { error: 'Not found' });
    return send(res, 200, await fs.readFile(file), TYPES[path.extname(file)] || 'application/octet-stream');
  } catch (e) { send(res, e.code === 'ENOENT' || e.code === 'EISDIR' ? 404 : 500, { error: e.code ? 'Not found' : e.message }); }
}).listen(PORT, () => console.log(`Nana is knitting. Open http://localhost:${PORT}/${process.env.NANA_KEY ? '#key=<your NANA_KEY>' : `#key=${KEY}`}`));

await nana.beat(); nana.look().catch((e) => console.error(e.message));
setInterval(() => nana.beat().catch(() => {}), 60e3);
setInterval(() => nana.look().catch((e) => console.error(e.message)), 20 * 60e3);
