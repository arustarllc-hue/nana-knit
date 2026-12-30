import { Sweater, BOX } from '/sweater.js';

const $ = (id) => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOODS = ['calm', 'peer', 'shock', 'proud', 'you', 'sleep'], FRAMES = 8;
const sweater = new Sweater($('sweater')), glow = $('glow').getContext('2d'), granny = $('granny').getContext('2d');
let state = null, mood = 'calm', hold = 0, frame = 0;

// ---- Nana's radio: Jingle Bells (1857, free for everyone), badly out of tune. It plays only when asked
const TUNE = '4 4 4- 4 4 4- 4 6 2 3 4-- 5 5 5 5 5 4 4 4 4 3 3 4 3- 6-'.split(' '), PITCH = { 2: 262, 3: 294, 4: 330, 5: 349, 6: 392 };
let air = null, next = 0;
function radio(on) {
  clearTimeout(next); air?.close(); air = null; $('radio').setAttribute('aria-pressed', on); $('radio').textContent = on ? 'Make it stop' : "Nana's radio"; if (!on) return; air = new AudioContext(); let i = 0;
  const note = () => { const n = TUNE[i++ % TUNE.length], len = .24 * n.length, t = air.currentTime; [[1, 'square', .035], [1.022, 'sawtooth', .03], [.497, 'triangle', .09]].forEach(([k, type, v]) => { const o = air.createOscillator(), g = air.createGain(); o.type = type; o.frequency.value = PITCH[n[0]] * k * (1 + (Math.random() - .5) * .035); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len * .95); o.connect(g).connect(air.destination); o.start(t); o.stop(t + len); }); next = setTimeout(note, len * 1000 + (i % TUNE.length ? 0 : 900)); }; note();
}
$('radio').onclick = () => radio(!air);

// ---- Nana's film: eight pictures for each mood, shown eight times a second like stop motion
const film = Object.fromEntries(MOODS.map((m) => [m, Array.from({ length: FRAMES }, (_, i) => Object.assign(new Image(), { src: `/nana/${m}_${i}.webp` }))]));
// at ugliness 80 the whole room gives up: another set of the same pictures, loaded only when needed
let party = null;
const giveUp = (yes) => { document.body.classList.toggle('party', yes); $('radio').hidden = !yes; if (!yes) radio(false); if (yes) party ??= Object.fromEntries(MOODS.map((m) => [m, Array.from({ length: FRAMES }, (_, i) => Object.assign(new Image(), { src: `/ugly/${m}_${i}.webp` }))])); };
const act = (m, ms = 0) => { mood = m; frame = 0; hold = ms ? performance.now() + ms : 0; };
const resting = () => 'calm';
const seen = {};
function draw(now) {
  if (hold && now > hold) { hold = 0; mood = resting(); frame = 0; }
  const im = (document.body.classList.contains('party') ? party : film)[mood][frame % FRAMES]; if (im.complete && im.naturalWidth) granny.drawImage(im, 0, 0, 752, 720);
  if (!still) frame++;
}

// ---- the lights on the worst rows blink on their own small canvas, so the wool is not redrawn
function blink(now) {
  const s = sweater.scale; if (!s) return; glow.setTransform(1, 0, 0, 1, 0, 0); glow.clearRect(0, 0, glow.canvas.width, glow.canvas.height); glow.setTransform(s, 0, 0, s, 0, 0);
  (sweater.lights || []).forEach(([x, y, c], i) => { const on = still || (Math.floor(now / 520) + i) % 3 !== 0, r = on ? 17 : 7, g = glow.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, '#fff'); g.addColorStop(.22, c); g.addColorStop(1, 'rgba(0,0,0,0)'); glow.globalAlpha = on ? 1 : .55; glow.fillStyle = g; glow.fillRect(x - r, y - r, 2 * r, 2 * r); });
}

// ---- knitting new rows: the sweater grows a few stitches at a time
let growing = 0;
function knit(rows, fresh) {
  sweater.set(rows, fresh && !still); clearInterval(growing); if (!fresh || still) return;
  sweater.progress = 12; sweater.redraw(); let gasp = state.rows.some((r) => r.hole);
  growing = setInterval(() => { sweater.progress += 1.5; if (gasp && sweater.progress > 42) { gasp = false; act('shock', 3200); } if (sweater.progress > 130) { sweater.progress = 999; clearInterval(growing); } sweater.redraw(); }, 90);
}

const when = (r) => (r.done ? 'done, mended with gold' : r.left < -1 ? `${-r.left} days late` : r.left === -1 ? 'one day late' : r.left === 0 ? 'today' : r.left === 1 ? 'tomorrow' : `in ${r.left} days`);
const sign = (s) => JSON.stringify(s.rows.map((r) => [r.id, r.level, r.done, r.hole, r.motif]));
function show(s) {
  const before = state && sign(state); state = s;
  if (before !== sign(s)) knit(s.rows, !before || s.rows.length > (seen.count || 0)); seen.count = s.rows.length;
  $('rows').replaceChildren(...[...s.rows].reverse().map((r) => {
    const li = document.createElement('li'), t = document.createElement(r.url ? 'a' : 'span'), d = document.createElement('time'); li.tabIndex = 0; li.className = r.done ? 'done' : r.left < 0 ? 'late' : ''; li.style.setProperty('--wool', r.yarn[0]); li.dataset.id = r.id;
    t.textContent = r.title; if (r.url && /^https:\/\//.test(r.url)) { t.href = r.url; t.target = '_blank'; t.rel = 'noopener'; } d.dateTime = r.due; d.textContent = when(r); const wrap = document.createElement('span'); wrap.append(t); li.append(wrap, d);
    li.onmouseenter = li.onfocus = () => point(r.id); li.onmouseleave = li.onblur = () => point(null); return li;
  }));
  $('score').textContent = s.ugly; $('made').textContent = s.rows.length ? '100% things you are avoiding' : 'Nothing to knit yet';
  $('speech').textContent = s.speech; $('open').hidden = !s.offers.length || !s.owner; $('open').textContent = s.offers.length > 1 ? `I can help with ${s.offers.length} of these` : 'I can help with this'; $('look').hidden = !s.owner; diary(s); giveUp(s.ugly >= 80); $('trouble').textContent = [s.hidden ? `And ${s.hidden} more, later.` : '', ...s.trouble.map((t) => `I could not reach ${t}`)].filter(Boolean).join(' ');
}

function diary(s) {
  const lines = [...s.news.map((t) => [t, 'new']), ...s.steps.map((t) => [t, 'did'])].slice(0, 6); $('diary').hidden = !lines.length; $('diary').firstElementChild.textContent = s.news.length ? 'While you were away' : 'What I did';
  $('news').replaceChildren(...lines.map(([t, c]) => Object.assign(document.createElement('li'), { textContent: t, className: c })));
}

// ---- pointing at a row
function point(id, x, y) {
  const r = state?.rows.find((v) => v.id === id); for (const li of $('rows').children) li.classList.toggle('on', li.dataset.id === id);
  $('tip').hidden = !r; if (!r) return; $('tip').textContent = `${r.title}: ${r.note}`;
  const b = sweater.bands.find((v) => v.id === id); if (!b) return; const mid = sweater.place(0, 0, b.from + b.h); $('tip').style.left = `${x ?? left + mid[0]}px`; $('tip').style.top = `${y ?? BOX.y + mid[1]}px`;
  if (!hold && mood !== 'peer') act('peer', 1800);
}
$('hang').onpointermove = (e) => { const q = $('wall').getBoundingClientRect(), k = q.width / $('wall').offsetWidth, x = (e.clientX - q.left) / k, y = (e.clientY - q.top) / k, b = sweater.bandAt(x - left, y - BOX.y); point(b?.id ?? null, x, y - 6); };
$('hang').onpointerleave = () => point(null);

// ---- asking the Sprite. The owner's key comes once in the address (#key=...) and stays in this browser
const key = new URLSearchParams(location.hash.slice(1)).get('key'); if (key) { localStorage.nanaKey = key; history.replaceState(null, '', '/'); }
const ask = async (p, body) => { const r = await fetch(p, body === undefined ? { headers: { 'x-nana-key': localStorage.nanaKey || '' } } : { method: 'POST', headers: { 'x-nana': '1', 'x-nana-key': localStorage.nanaKey || '', 'content-type': 'application/json' }, body: JSON.stringify(body) }), j = await r.json(); if (!r.ok) throw new Error(j.error || r.status); return j; };
const say = (e) => { $('trouble').textContent = `${e.message}.`; };
async function look() { $('look').disabled = true; $('look').textContent = 'Looking...'; const live = setInterval(async () => { try { const s = await ask('/api/state'); if (s.looking) diary({ news: [], steps: s.steps }); } catch {} }, 1200); try { show(await ask('/api/look', {})); } catch (e) { say(e); } clearInterval(live); $('look').disabled = false; $('look').textContent = 'Nana, look again'; }
$('look').onclick = () => { act('peer', 4000); look(); };
let offer = null;
function propose() {
  offer = state.offers[0]; if (!offer) return $('letter').close(); const mend = offer.kind === 'mend'; act('you', 6000);
  $('for').textContent = mend ? `I think "${offer.title}" is already done` : `For "${offer.title}"`; $('quote').hidden = !mend; $('draft').hidden = mend; $('draft').value = offer.text; $('quote').textContent = mend ? `${offer.about || ''}\n\nBut the letter "${offer.from}" says: \u201c${offer.text}\u201d` : '';
  $('where').textContent = mend ? `If you say yes, I mend that row with gold by ${offer.where}.` : `If you say yes, I save this as ${offer.where}. You send it.`; $('yes').textContent = mend ? 'Yes, mend it' : 'Yes, save it'; if (!$('letter').open) $('letter').showModal();
}
$('open').onclick = propose; $('later').onclick = () => $('letter').close();
const answer = (p, m) => async () => { try { show(await ask(p, { id: offer?.id, text: offer?.kind === 'draft' ? $('draft').value : undefined })); if (state.offers.length) propose(); else { $('letter').close(); act(m, 4500); } } catch (e) { $('letter').close(); say(e); } };
$('yes').onclick = answer('/api/yes', 'proud'); $('no').onclick = answer('/api/no', 'calm');

// ---- the room fits any window: wide shows all of it, tall stacks the sweater above Nana
let left = BOX.x;                                 // where the sweater hangs in the wall's own units
function fit() {
  const w = document.documentElement.clientWidth, h = innerHeight, tall = w / h < 1, wall = $('wall'), room = $('room'); document.body.classList.toggle('tall', tall); left = tall ? 10 : BOX.x;
  const k = tall ? w / 860 : Math.min(w / 1600, h / 900); wall.style.transform = tall ? `scale(${k})` : `translate(${(w - 1600 * k) / 2}px,${(h - 900 * k) / 2}px) scale(${k})`;
  (tall ? room : wall).append($('note'), $('side')); room.style.setProperty('--k', k); wall.append($('tip')); sweater.size(Math.min(2, k * devicePixelRatio));
  glow.canvas.width = $('sweater').width; glow.canvas.height = $('sweater').height;
}
addEventListener('resize', fit); fit(); draw(0); setInterval(() => { const n = performance.now(); draw(n); blink(n); }, 125);

try {
  show(await ask('/api/state'));
  if (state.nap) { const h = Math.round(state.nap.hours); $('speech').textContent = `Oh! I dozed off for ${h < 1 ? 'a little while' : h === 1 ? 'an hour' : h < 48 ? `${h} hours` : `${Math.round(h / 24)} days`}. What did I miss?`; act('sleep', 2600); await new Promise((r) => setTimeout(r, 2600)); }
  if (state.owner) look();
  setInterval(async () => { if (!document.hidden && !$('letter').open) try { show(await ask('/api/state')); } catch {} }, 60e3);
} catch (e) { $('speech').textContent = `${e.message}, dear.`; $('label').hidden = true; act('sleep'); }
