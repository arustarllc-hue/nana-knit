// Draws a sweater stitch by stitch from the rows Nana has knitted.
import { MOTIFS, wellDrawn } from './motifs.js';

const SW = 6.4, SH = 5.6;                       // one stitch, in stage pixels
const COLS = 62, ROWS = 104, RIB = 8;
export const BOX = { x: 590, y: 58, w: 840, h: 790 };
const CX = 420, TOP = 74;                       // middle of the neck inside the box

const rnd = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const css = (c, a = 1) => `rgba(${c.map((v) => Math.round(Math.max(0, Math.min(255, v)))).join(',')},${a})`;

const sprites = new Map();
function stitch(colour, scale) {                // a single "V" of wool, lit from the upper left
  const key = colour + scale + (globalThis.__v || '');
  if (sprites.has(key)) return sprites.get(key);
  const c = document.createElement('canvas'), w = SW * scale, h = SH * scale * 1.75;
  c.width = Math.ceil(w + 2); c.height = Math.ceil(h + 2);
  const g = c.getContext('2d'), base = hex(colour); g.lineCap = 'round';
  for (const side of [-1, 1]) {
    const x0 = w / 2 + 1 + side * w * 0.33, y0 = h * 0.20, x1 = w / 2 + 1 + side * w * 0.07, y1 = h * 0.80;
    const leg = (dx, dy, width, col) => { g.strokeStyle = col; g.lineWidth = width; g.beginPath(); g.moveTo(x0 + dx, y0 + dy); g.quadraticCurveTo(x0 + dx - side * w * 0.02, (y0 + y1) / 2 + dy, x1 + dx, y1 + dy); g.stroke(); };
    leg(0, h * 0.05, w * 0.47, css(mix(base, [18, 8, 20], 0.62)));
    leg(0, 0, w * 0.40, css(mix(base, [30, 14, 30], side > 0 ? 0.20 : 0.06)));
    leg(-w * 0.05, -h * 0.02, w * 0.17, css(mix(base, [255, 246, 226], side > 0 ? 0.14 : 0.30)));
    g.strokeStyle = css(mix(base, [20, 8, 20], 0.35), 0.45); g.lineWidth = w * 0.035;
    for (let i = 1; i < 4; i++) { const u = i / 4, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u; g.beginPath(); g.moveTo(x - w * 0.16, y - side * h * 0.05); g.lineTo(x + w * 0.16, y + side * h * 0.05); g.stroke(); }
  }
  sprites.set(key, c); return c;
}

// ---- the chart: which colour every stitch has -------------------------------------------------
export const HEIGHT = [11, 13, 15, 16, 17];     // rows a band takes, by level of trouble
export function layout(rows) {                  // rows: newest trouble last; returns bands from the hem up
  const room = ROWS - RIB - 12, hs = rows.map((r) => Math.max(HEIGHT[r.level], r.done ? 13 : 0));
  while (hs.reduce((x, y) => x + y, 0) > room) hs[hs.indexOf(Math.max(...hs))]--;       // a bad week makes every row thinner, no row is dropped
  let used = RIB; return rows.map((r, i) => { const b = { ...r, from: used, h: hs[i] }; used += hs[i]; return b; });
}
function bandColour(b, col, j) {                // col counts from the middle of the body
  const [bg, a, c2, d] = b.yarn, m = wellDrawn(b.motif) ? b.motif : Object.hasOwn(MOTIFS, b.motif) ? MOTIFS[b.motif] : MOTIFS.star;
  if (j === 0 || j === b.h - 1) return b.level > 1 && !b.done ? ((col + j) & 1 ? a : d) : c2;
  if (b.level > 2 && !b.done && (j === 1 || j === b.h - 2)) return ((col + (j === 1 ? 0 : 2)) & 3) < 2 ? c2 : bg;
  const mh = Math.min(m.length, b.h), mw = m[0].length, y0 = Math.floor((b.h - mh) / 2), y = j - y0, step = mw + (b.level > 2 ? 3 : b.level > 1 ? 5 : 8);
  const k = Math.floor((col + step / 2) / step), x = col - k * step + Math.floor(mw / 2);
  if (y >= 0 && y < mh && x >= 0 && x < mw) { const ch = m[mh - 1 - y][x]; if (ch !== '.') return ch === 'a' ? a : ch === 'b' ? c2 : d; }
  else if (b.level > 1 && !b.done && (col * 7 + j * 5) % 11 === 0) return d;
  return bg;
}
const holeAt = (b, col, j) => {                 // a missed deadline is a hole, off centre, with a ragged edge
  if (!b.hole || b.done) return 0;
  const cx = (rnd(b.seed) - 0.5) * 34, cy = b.h * 0.52, dx = (col - cx) / 7.2, dy = (j - cy) / (b.h * 0.36);
  return 1 - Math.sqrt(dx * dx + dy * dy) + (rnd(col * 3.1 + j * 7.7 + b.seed) - 0.5) * 0.35;
};

export class Sweater {
  constructor(canvas) { this.c = canvas; this.rows = []; this.progress = 0; this.hot = null; this.scale = 0; }
  size(scale) { if (Math.abs(scale - this.scale) < 0.01) return; this.scale = scale; sprites.clear(); this.c.width = BOX.w * scale; this.c.height = BOX.h * scale; this.redraw(); }
  set(rows, grown) { this.bands = layout(rows); this.top = this.bands.length ? this.bands.at(-1).from + this.bands.at(-1).h : RIB; if (!grown) this.progress = ROWS; this.redraw(); }
  // body: straight; sleeves hang a little outwards and are knitted from the cuff up, sharing the body's bands
  place(part, col, row) {
    if (part === 0) { const y = TOP + (ROWS - row) * SH, waist = 1 + 0.02 * Math.sin((row / ROWS) * 3.1); return [CX + col * SW * waist, y + 1.6 * Math.cos(col * 0.12), 0]; }
    const L = ROWS - 4, u = (L - row) * SH, a = part * 0.27, sx = CX + part * (COLS / 2 * SW - 62), sy = TOP + 30, bend = 1 + 0.0002 * u;
    return [sx + part * 24 + Math.cos(a) * col * SW * 1 - Math.sin(-a) * u * 0.80 * bend * 0.86, sy + Math.cos(a) * u * 0.97 - Math.sin(-a) * col * SW * -1, -a];
  }
  inside(part, col, row) {
    if (part === 0) {
      const r = ROWS - row, neck = 10.5 - r * 0.92, slope = Math.max(0, Math.abs(col) - 11) * 0.36;
      if (Math.abs(col) < 11 && r < 9 * Math.sqrt(1 - (col / 11) ** 2)) return false;
      return Math.abs(col) <= COLS / 2 && r >= slope;
    }
    const w = 8.4 + 5.4 * (row / ROWS), out = part * col; return Math.abs(col) <= w && row <= ROWS - 5 - Math.max(0, out + 9) * 0.34 - Math.max(0, out - 5) ** 2 * 0.16;
  }
  colour(part, col, row) {
    const cream = '#efe3cb', trim = '#a3262f', r = part ? row + 0 : row;
    if (row < RIB) return row > RIB - 2 ? '#e8c04a' : ((col % 2) + 2) % 2 ? trim : '#7e1b24';
    const b = this.bands.find((q) => r >= q.from && r < q.from + q.h);
    if (!b) return row >= ROWS - 1 ? trim : (row % 6 === 3 && ((col % 4) + 4) % 4 === (row % 12 === 3 ? 0 : 2)) ? '#d9a2a0' : cream;
    if (part === 0 && holeAt(b, col, r - b.from) > 0) return null;
    return bandColour(b, part ? col + 3 * part : col, r - b.from);
  }
  redraw() {
    if (!this.scale || !this.bands) return;
    const s = this.scale, g = this.c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.c.width, this.c.height); this.holes = [];
    // hanger
    g.setTransform(s, 0, 0, s, 0, 0); g.lineCap = 'round'; g.lineJoin = 'round';
    const wire = (w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(CX, TOP - 4); g.lineTo(CX, 46); g.bezierCurveTo(CX, 34, CX + 17, 34, CX + 16, 22); g.arc(CX + 1, 22, 15, 0, Math.PI, true); g.stroke(); };
    wire(5, '#3a2a1c'); wire(2.4, '#c9a24c');
    const inner = document.createElement('canvas'); inner.width = this.c.width; inner.height = this.c.height; const q = inner.getContext('2d');
    // the back of the neck, seen through the opening
    q.setTransform(s, 0, 0, s, 0, 0); q.fillStyle = '#5c1a20'; q.beginPath(); q.ellipse(CX, TOP - 2, 11.4 * SW, 15, 0, Math.PI, 0); q.ellipse(CX, TOP - 2, 11.4 * SW, 62, 0, 0, Math.PI); q.fill(); q.save(); q.clip();
    q.strokeStyle = '#3f1116'; q.lineWidth = 2; for (let i = -10; i <= 10; i++) { q.beginPath(); q.moveTo(CX + i * SW, TOP - 20); q.lineTo(CX + i * SW * 0.9, TOP + 9); q.stroke(); } const deep = q.createLinearGradient(0, TOP - 14, 0, TOP + 46); deep.addColorStop(0, 'rgba(20,2,8,0)'); deep.addColorStop(1, 'rgba(20,2,8,.75)'); q.fillStyle = deep; q.fillRect(CX - 90, TOP - 20, 180, 90); q.restore();
    q.globalCompositeOperation = 'source-over';
    for (const part of [-1, 1, 0]) this.part(q, part, s);
    this.collar(q, s);
    // wall shadow, then the wool
    g.setTransform(1, 0, 0, 1, 0, 0); g.save(); g.shadowColor = 'rgba(30,10,4,.62)'; g.shadowBlur = 26 * s; g.shadowOffsetX = 20 * s; g.shadowOffsetY = 16 * s; g.drawImage(inner, 0, 0); g.restore();
    g.drawImage(inner, 0, 0);
    this.trim(g, s);
  }
  part(q, part, s) {
    const half = part ? 13 : COLS / 2, layer = document.createElement('canvas'); layer.width = this.c.width; layer.height = this.c.height; const p = layer.getContext('2d');
    const low = Math.max(0, ROWS - this.progress);          // knitted from the neck down
    for (let row = ROWS; row >= low; row--) for (let col = -Math.floor(half); col <= half; col++) {
      if (!this.inside(part, col, row)) continue;
      let k = this.colour(part, col, row); if (!k) { if (part === 0) this.holes.push([col, row]); continue; }
      const im = stitch(k, s), [x, y, a] = this.place(part, col, row), j = (rnd(col * 13.7 + row * 3.3 + part) - 0.5) * 0.7;
      if (a) { p.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), x * s, y * s); p.drawImage(im, -im.width / 2 + j * s, -im.height / 2); } else { p.setTransform(1, 0, 0, 1, 0, 0); p.drawImage(im, (x + j) * s - im.width / 2, (y + j * 0.6) * s - im.height / 2); }
    }
    // folds and rounding, only on the wool itself
    p.setTransform(s, 0, 0, s, 0, 0); p.globalCompositeOperation = 'source-atop';
    if (part === 0) {
      const w = COLS / 2 * SW, side = p.createLinearGradient(CX - w, 0, CX + w, 0); [[0, .50], [.10, .16], [.24, 0], [.72, 0], [.90, .20], [1, .56]].forEach(([u, a]) => side.addColorStop(u, `rgba(34,8,26,${a})`)); p.fillStyle = side; p.fillRect(0, 0, BOX.w, BOX.h);
      [[-128, 26, .20], [-62, 34, .12], [24, 40, .15], [96, 30, .18], [150, 22, .2]].forEach(([dx, wd, a], i) => { const f = p.createLinearGradient(CX + dx - wd, 0, CX + dx + wd, 0); f.addColorStop(0, 'rgba(30,8,26,0)'); f.addColorStop(.42, `rgba(30,8,26,${a})`); f.addColorStop(.62, `rgba(255,236,200,${a * .55})`); f.addColorStop(1, 'rgba(255,236,200,0)'); p.save(); p.translate(CX, 0); p.transform(1, 0, (i - 2) * -0.035, 1, 0, 0); p.translate(-CX, 0); p.fillStyle = f; p.fillRect(0, TOP + 120, BOX.w, BOX.h); p.restore(); });
      const v = p.createLinearGradient(0, TOP, 0, TOP + ROWS * SH); v.addColorStop(0, 'rgba(255,238,206,.16)'); v.addColorStop(.35, 'rgba(255,238,206,0)'); v.addColorStop(1, 'rgba(30,6,22,.30)'); p.fillStyle = v; p.fillRect(0, 0, BOX.w, BOX.h);
    } else {
      const [ax, ay] = this.place(part, -10, 60), [bx, by] = this.place(part, 10, 60), f = p.createLinearGradient(ax, ay, bx, by); f.addColorStop(0, `rgba(30,8,26,${part < 0 ? .42 : .62})`); f.addColorStop(.4, 'rgba(255,238,206,.05)'); f.addColorStop(.75, 'rgba(30,8,26,.10)'); f.addColorStop(1, `rgba(30,8,26,${part < 0 ? .58 : .50})`); p.fillStyle = f; p.fillRect(0, 0, BOX.w, BOX.h);
    }
    q.setTransform(1, 0, 0, 1, 0, 0); if (part === 0) { q.save(); q.shadowColor = 'rgba(26,6,16,.7)'; q.shadowBlur = 12 * s; q.shadowOffsetY = 3 * s; q.drawImage(layer, 0, 0); q.restore(); } else q.drawImage(layer, 0, 0);
    if (part === 0 && this.holes.length) {       // you see the dark inside through a hole
      q.save(); q.globalCompositeOperation = 'destination-over'; q.setTransform(s, 0, 0, s, 0, 0); q.fillStyle = '#26080f'; for (const [col, row] of this.holes) { const [x, y] = this.place(0, col, row); q.fillRect(x - SW, y - SH, SW * 2, SH * 2); } q.restore();
    }
  }
  collar(q, s) {
    q.setTransform(s, 0, 0, s, 0, 0); q.lineCap = 'round';
    for (let i = 0; i <= 44; i++) { const a = Math.PI * (i / 44), x = CX + Math.cos(a) * 11.4 * SW, y = TOP - 1 + Math.sin(a) * 9.6 * SH, nx = Math.cos(a), ny = Math.sin(a) * 1.05; q.strokeStyle = i % 2 ? '#7e1b24' : '#b52c37'; q.lineWidth = 6.4; q.beginPath(); q.moveTo(x - nx * 3, y - ny * 3); q.lineTo(x + nx * 12, y + ny * 12); q.stroke(); if (!(i % 2)) { q.strokeStyle = 'rgba(255,220,200,.28)'; q.lineWidth = 1.6; q.beginPath(); q.moveTo(x - nx * 2 - 1.2, y - ny * 2); q.lineTo(x + nx * 11 - 1.2, y + ny * 11); q.stroke(); } }
  }
  // everything Nana sews on: loose threads, pompoms, tinsel, patches; lights are returned so the page can blink them
  trim(g, s) {
    this.lights = []; g.setTransform(s, 0, 0, s, 0, 0); g.lineCap = 'round';
    for (const b of this.bands) {
      if (b.from < ROWS - this.progress) continue;
      const mid = b.from + b.h / 2, r0 = b.seed;
      if (b.done) { this.patch(g, (rnd(r0) - .5) * 26, mid); continue; }
      if (b.hole) {
        const edge = this.holes.filter(([c, r]) => r >= b.from && r < b.from + b.h).filter(([c, r]) => holeAt(b, c, r - b.from) < 0.30);
        edge.forEach(([c, r], i) => { if (i % 3) return; const [x, y] = this.place(0, c, r), k = b.yarn[1 + (i % 3)], len = 10 + 26 * rnd(i + r0), sw = (rnd(i * 5 + r0) - .5) * 26; for (const [w, col] of [[3.4, 'rgba(30,6,14,.5)'], [2.3, k], [.8, 'rgba(255,240,220,.35)']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + sw * .2, y + len * .4, x + sw, y + len * .5, x + sw * .8, y + len); g.stroke(); } });
      }
      if (b.level === 4) this.tinsel(g, b.from + b.h - 0.5, r0);
      if (b.level >= 3) for (let i = 0; i < 9; i++) { const c = -28 + i * 7, row = b.from + b.h - 1 + Math.sin(i * 1.9 + r0) * 1.1, [x, y] = this.place(0, c, row); this.lights.push([x, y, ['#ff4a3c', '#ffd23e', '#4be06a', '#4ab4ff', '#ff6ad2'][(i + r0) % 5], i + r0]); }
      if (b.level >= 2) for (let i = 0; i < (b.level > 2 ? 5 : 3); i++) { const c = (rnd(r0 + i * 9.1) - .5) * 54, row = b.from + 2 + rnd(r0 * 3 + i * 4.7) * (b.h - 4); if (b.hole && holeAt(b, c, row - b.from) > -0.8) continue; this.pompom(g, ...this.place(0, c, row).slice(0, 2), 8 + 5 * rnd(i + r0), b.yarn[1 + (i % 3)], i + r0); }
    }
    if (this.hot) { const b = this.bands.find((q) => q.id === this.hot); if (b) { const a = this.place(0, -COLS / 2, b.from), z = this.place(0, COLS / 2, b.from + b.h); g.strokeStyle = '#fff6dc'; g.lineWidth = 2.5; g.setLineDash([7, 6]); g.strokeRect(a[0] - 4, z[1] - 1, z[0] - a[0] + 8, a[1] - z[1] + 2); g.setLineDash([]); } }
  }
  pompom(g, x, y, r, col, seed) {
    const c = hex(col); g.fillStyle = 'rgba(24,6,14,.40)'; g.beginPath(); g.arc(x + 3, y + 5, r * 1.02, 0, 7); g.fill();
    for (let i = 0; i < 230; i++) { const a = rnd(i * 1.7 + seed) * 6.283, d = Math.sqrt(rnd(i * 3.9 + seed)) * r, l = 3.5 + 3 * rnd(i + seed), dx = Math.cos(a), dy = Math.sin(a), lit = .5 - .5 * ((dx * d) * .6 + (dy * d) * .8) / r; g.strokeStyle = css(mix(mix(c, [28, 8, 24], .5), mix(c, [255, 248, 230], .38), lit * .75 + rnd(i * 7) * .25)); g.lineWidth = 1.25; g.beginPath(); g.moveTo(x + dx * d * .8, y + dy * d * .8); g.lineTo(x + dx * (d * .8 + l), y + dy * (d * .8 + l)); g.stroke(); }
  }
  tinsel(g, row, seed) {
    for (let i = 0; i < 620; i++) { const u = rnd(i * 2.3 + seed), c = -30 + 60 * u, [x, y] = this.place(0, c, row + Math.sin(u * 19 + seed) * 1.2), a = rnd(i * 5.1) * 6.283, l = 5 + 7 * rnd(i * 9.7), v = rnd(i * 4.4); g.strokeStyle = v > .8 ? '#fffbe6' : v > .45 ? '#c9d3da' : v > .2 ? '#7f8b96' : '#e0b13e'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  }
  patch(g, col, row) {                          // a kept promise is mended with gold
    const [x, y] = this.place(0, col, row), w = 25; g.save(); g.translate(x, y); g.rotate((rnd(row) - .5) * .3); g.shadowColor = 'rgba(24,6,14,.6)'; g.shadowBlur = 8; g.shadowOffsetY = 3; g.fillStyle = '#e9b52e'; const star = (R) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * .52 : R; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); }; g.lineJoin = 'round'; star(w); g.fill(); g.shadowColor = 'transparent'; g.lineWidth = 6; g.strokeStyle = '#e9b52e'; g.stroke();
    const f = g.createLinearGradient(-w, -w, w, w); f.addColorStop(0, 'rgba(255,250,214,.75)'); f.addColorStop(.5, 'rgba(255,240,180,0)'); f.addColorStop(1, 'rgba(120,60,0,.45)'); g.fillStyle = f; star(w + 2); g.fill(); g.strokeStyle = '#8f5a0c'; g.lineWidth = 1.8; g.setLineDash([5, 4]); star(w - 2); g.stroke(); g.restore();
  }
  bandAt(x, y) { const row = ROWS - (y - TOP) / SH; const inBody = Math.abs(x - CX) < COLS / 2 * SW, wide = Math.abs(x - CX) < 330; return wide && row > 0 ? this.bands?.find((b) => row >= b.from && row < b.from + b.h + .5 && (inBody || true)) : null; }
}
