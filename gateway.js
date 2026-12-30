// Everything outside this Sprite goes through the Sprites connectors gateway. No key or token is ever in here.
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

// A connector's address looks like http://sprite.internal/v1/gateway/github/<connection id>. `curl http://sprite.internal/v1/gateway/list` on the Sprite shows yours.
export function base(name) {
  const b = process.env[`NANA_${name.toUpperCase()}_BASE`] || (process.env.NANA_GATEWAY && `${process.env.NANA_GATEWAY}/${name}`);
  if (!b) throw new Error(`NANA_${name.toUpperCase()}_BASE is not set`); return b.replace(/\/$/, '');
}

async function call(url, opt = {}) {
  const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(opt.ms || 30000) });
  if (!r.ok) throw new Error(`the answer was ${r.status}`);
  if (opt.bytes) return Buffer.from(await r.arrayBuffer());
  return (r.headers.get('content-type') || '').includes('json') ? r.json() : r.text();
}
const json = (body, method = 'POST') => ({ method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

// Scans and PDFs are read on the Sprite itself: it is a whole computer, so pdftotext and tesseract live there.
const run = (cmd, args) => new Promise((ok, no) => execFile(cmd, args, { timeout: 90000, maxBuffer: 4e6 }, (e, out) => (e ? no(new Error(e.code === 'ENOENT' ? `${cmd} is not installed here` : `${cmd} could not read it`)) : ok(out))));
async function toText(bytes, ext) {
  if (!['pdf', 'png', 'jpg', 'jpeg'].includes(ext)) return bytes.toString('utf8');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'letter-')), file = path.join(dir, `in.${ext}`);
  try {
    await fs.writeFile(file, bytes); if (ext !== 'pdf') return await run('tesseract', [file, '-']);
    const text = await run('pdftotext', ['-layout', file, '-']); if (text.trim().length > 20) return text;
    await run('pdftoppm', ['-r', '150', '-png', '-l', '5', file, path.join(dir, 'page')]);          // a scan has pictures of words, not words
    const pages = (await fs.readdir(dir)).filter((f) => f.startsWith('page')).sort(), out = []; for (const f of pages) out.push(await run('tesseract', [path.join(dir, f), '-'])); return out.join('\n');
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
}

// ---- Box: the drawer where you put letters, bills and notes
const ext = (name) => name.split('.').pop().toLowerCase();
export const box = {
  on: () => !!process.env.NANA_BOX_FOLDER,
  items: () => call(`${base('box')}/2.0/folders/${encodeURIComponent(process.env.NANA_BOX_FOLDER)}/items?fields=id,name,modified_at,sha1,size&limit=1000`).then((j) => j.entries),
  async list() { return (await this.items()).filter((e) => e.type === 'file' && /\.(txt|md|pdf|png|jpe?g)$/i.test(e.name) && !/^nana/i.test(e.name) && e.size < 8e6).map((e) => ({ id: `box:${e.id}`, name: e.name, version: e.sha1 || e.modified_at })); },
  async read(id, name) { return toText(await call(`${base('box')}/2.0/files/${encodeURIComponent(id.slice(4))}/content`, { bytes: true }), ext(name)); },
  async save(name, text) {
    const f = new FormData(); f.append('attributes', JSON.stringify({ name, parent: { id: process.env.NANA_BOX_FOLDER } })); f.append('file', new Blob([text], { type: 'text/plain' }), name);
    return call(`${process.env.NANA_BOX_UPLOAD || base('box')}/api/2.0/files/content`, { method: 'POST', body: f });
  },
  async putAway(id) {                               // a finished letter goes into a folder called Mended, nothing is deleted
    const old = (await this.items()).find((e) => e.type === 'folder' && e.name === 'Mended'), to = old || await call(`${base('box')}/2.0/folders`, json({ name: 'Mended', parent: { id: process.env.NANA_BOX_FOLDER } }));
    return call(`${base('box')}/2.0/files/${encodeURIComponent(id.slice(4))}`, json({ parent: { id: to.id } }, 'PUT'));
  },
};

// ---- GitHub: a to-do list kept as issues. A due date is the milestone's, or a line "due: 2026-12-31"
export const github = {
  on: () => !!process.env.NANA_GITHUB_REPO,
  async tasks() {
    const url = `${base('github')}/repos/${process.env.NANA_GITHUB_REPO}/issues?per_page=100&sort=updated`, all = await call(`${url}&state=closed`);
    for (let page = 1; page <= 5; page++) { const part = await call(`${url}&state=open&page=${page}`); all.push(...part); if (part.length < 100) break; }
    return all.filter((i) => !i.pull_request).flatMap((i) => {
      const line = /\bdue:?\s*(\d{4}-\d{2}-\d{2})\b/i.exec(`${i.title}\n${i.body || ''}`), due = line?.[1] || i.milestone?.due_on?.slice(0, 10);
      return due ? [{ id: `gh:${i.number}`, title: i.title.replace(/\s*\(?\bdue:?\s*\d{4}-\d{2}-\d{2}\)?/i, ''), due, done: i.state === 'closed', doneOn: i.closed_at?.slice(0, 10), detail: (i.body || '').slice(0, 1200), url: i.html_url }] : [];
    });
  },
  comment: (id, body) => call(`${base('github')}/repos/${process.env.NANA_GITHUB_REPO}/issues/${id.slice(3)}/comments`, json({ body })),
  close: (id) => call(`${base('github')}/repos/${process.env.NANA_GITHUB_REPO}/issues/${id.slice(3)}`, json({ state: 'closed' }, 'PATCH')),
};

// ---- any chat model with an OpenAI-style address: one running on this Sprite, or one behind a connector (OpenRouter, Mistral, Cerebras ...)
export const model = {
  on: () => !!process.env.NANA_MODEL,
  async ask(system, user) {
    const j = await call(`${process.env.NANA_MODEL_BASE || `${base('openrouter')}/v1`}/chat/completions`, { ...json({ model: process.env.NANA_MODEL, temperature: 0.7, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], response_format: { type: 'json_object' } }), ms: +process.env.NANA_MODEL_MS || 90000 });
    const t = j.choices?.[0]?.message?.content || '', a = t.indexOf('{'), z = t.lastIndexOf('}'); return JSON.parse(t.slice(a, z + 1));
  },
};
