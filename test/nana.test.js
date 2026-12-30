import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { Nana, levelOf, daysLeft, quoted } from '../nana.js';
import { layout } from '../public/sweater.js';

const setup = async (o = {}) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'nana-')), saved = [], comments = [], away = [], closed = [], clock = { t: Date.parse('2026-12-28T18:00:00Z') }, calls = [];
  const files = o.files || [{ id: 'box:1', name: 'dentist.txt', version: 'a', text: 'Please confirm your visit by 2026-12-29 or we give the chair away.' }];
  const n = new Nana({
    file: path.join(dir, 'm.json'), now: () => new Date(clock.t),
    box: { on: () => true, list: async () => files, read: async (id) => { calls.push(id); return files.find((f) => f.id === id).text; }, save: async (...a) => saved.push(a), putAway: async (id) => { away.push(id); files.splice(files.findIndex((f) => f.id === id), 1); } },
    github: { on: () => !!o.issues, tasks: async () => o.issues, comment: async (...a) => comments.push(a), close: async (id) => closed.push(id) },
    model: o.model ? { on: () => true, ask: o.model } : { on: () => false },
  });
  return { n, files, saved, comments, away, closed, clock, calls };
};
const visit = { title: 'Confirm the dentist visit', due: '2026-12-29', quote: 'by 2026-12-29' }, DRAFT = 'Dear office, I would like to confirm my visit please. Thank you, [name]';
// a stand-in model: fixed deadlines, and a list of steps for the helping loop
const reader = (deadlines, steps = []) => { let i = 0; return async (sys, u) => (sys.startsWith('You read') ? { deadlines: typeof deadlines === 'function' ? deadlines(u) : deadlines } : sys.startsWith('You are Nana, a') ? { rows: [], speech: 'Hm.' } : steps[i++] || { tool: 'finish' }); };
const task = (id, due, more = {}) => ({ id: `gh:${id}`, title: `Task ${id}`, due, done: false, ...more });

test('the wool gets uglier as the date gets nearer', () => { assert.deepEqual([30, 10, 3, 1, 0, -2].map(levelOf), [0, 1, 2, 3, 3, 4]); assert.equal(daysLeft('2027-01-01', '2026-12-28'), 4); });
test('a date the letter does not name is thrown away', async () => {
  const { n } = await setup({ model: reader([visit, { title: 'Pay a fine', due: '2026-12-30', quote: 'by December 30' }, { title: 'Invented', due: '2026-12-31', quote: 'Please confirm your visit' }]) });
  assert.deepEqual((await n.look()).rows.map((r) => r.title), ['Confirm the dentist visit']);
});
test('dates written in words or numbers are understood', () => {
  const body = 'Pay by January 5, 2027. Or by 1/7/2027. Room 12, December rent.'; assert.ok(quoted('by January 5, 2027', '2027-01-05', body)); assert.ok(quoted('by 1/7/2027', '2027-01-07', body)); assert.ok(!quoted('by January 5, 2027', '2027-02-05', body)); assert.ok(!quoted('Room 12', '2026-12-12', body)); assert.ok(!quoted('by January 5, 2027', '2026-01-05', body)); assert.ok(!quoted('by 1/7/2027', '2027-07-01', body)); assert.ok(quoted('5th of January', '2027-01-05', 'the 5th of January'));
});
test('a letter is read once, and again only when it changes', async () => {
  const s = await setup({ model: reader([]) }); await s.n.look(); await s.n.look(); assert.equal(s.calls.length, 1); s.files[0].version = 'b'; await s.n.look(); assert.equal(s.calls.length, 2);
});
test('a late row gets a hole, a finished one gets mended', async () => {
  const issues = [{ id: 'gh:1', title: 'Pay the car tax', due: '2026-12-27', done: false }], s = await setup({ files: [], issues }), a = await s.n.look();
  assert.equal(a.rows[0].hole, true); assert.equal(a.rows[0].motif, 'dollar'); issues[0] = { ...issues[0], done: true, doneOn: '2026-12-28' }; const b = await s.n.look(); assert.equal(b.rows[0].hole, false); assert.equal(b.rows[0].done, true); assert.equal(b.ugly, 0);
});
test('a badly drawn chart or an odd id from the model is refused', async () => {
  const s = await setup({ model: async (sys, u) => (sys.startsWith('You read') ? { deadlines: [visit] } : sys.startsWith('You are Nana, a') ? { rows: [{ id: '__proto__', note: 'polluted' }, ...JSON.parse(u).rows.map((r) => ({ id: r.id, motif: 'constructor', note: 'Teeth.' }))], speech: 'x' } : { tool: 'finish' }) }), a = await s.n.look();
  assert.equal(a.rows[0].motif, 'tooth'); assert.equal(a.rows[0].note, 'Teeth.'); assert.equal({}.note, undefined);
});
test('nothing is written without a yes, and a yes works once', async () => {
  const s = await setup({ model: reader([visit], [{ tool: 'offer_draft', row: 'box:1:2026-12-29', text: DRAFT }]) }), a = await s.n.look();
  assert.equal(s.saved.length, 0); assert.equal(a.offers.length, 1); await assert.rejects(s.n.accept('other')); await s.n.accept(a.offers[0].id); assert.equal(s.saved.length, 1); await assert.rejects(s.n.accept(a.offers[0].id)); assert.equal(s.saved.length, 1);
});
test('she can only say something is done after reading the proof', async () => {
  const files = () => [{ id: 'box:1', name: 'fine.txt', version: 'a', text: 'Pay by 2026-12-27.' }, { id: 'box:2', name: 'receipt.txt', version: 'a', text: 'Fine 88 paid in full.' }], find = (u) => (u.includes('fine.txt') ? [{ title: 'Pay the fine', due: '2026-12-27', quote: 'by 2026-12-27' }] : []), mend = { tool: 'offer_mend', row: 'box:1:2026-12-27', letter: 'box:2', quote: 'paid in full' };
  assert.equal((await (await setup({ files: files(), model: reader(find, [mend]) })).n.look()).offers.length, 0);
  assert.equal((await (await setup({ files: files(), model: reader(find, [{ tool: 'read', letter: 'box:2' }, { ...mend, quote: 'cancelled for good' }]) })).n.look()).offers.length, 0);
  const s = await setup({ files: files(), model: reader(find, [{ tool: 'read', letter: 'box:2' }, mend]) }), a = await s.n.look(); assert.equal(a.offers[0].kind, 'mend'); assert.equal(s.away.length, 0);
  await s.n.accept(a.offers[0].id); assert.deepEqual(s.away, ['box:1']); const b = await s.n.look(); assert.equal(b.rows[0].done, true); assert.equal(b.rows[0].hole, false);
});
test('a letter named "done ..." is mended too', async () => { const s = await setup({ files: [{ id: 'box:3', name: 'done dentist.md', version: '1', text: 'Dentist due: 2026-12-27' }] }); assert.equal((await s.n.look()).rows[0].done, true); });
test('remarks are fresh every day', async () => { const s = await setup({ files: [], issues: [task(1, '2027-01-09')] }), a = await s.n.look(); assert.match(a.rows[0].note, /^12 days/); s.clock.t += 5 * 864e5; assert.match((await s.n.look()).rows[0].note, /^7 days/); });
test('after the model fails she tries again at the next look', async () => {
  let down = true; const good = reader([visit], [{ tool: 'offer_draft', row: 'box:1:2026-12-29', text: DRAFT }]), s = await setup({ files: [], issues: [{ ...task(1, '2026-12-29'), id: 'box:1:2026-12-29' }], model: (...a) => (down ? Promise.reject(new Error('answered 500')) : good(...a)) });
  assert.equal((await s.n.look()).offers.length, 0); down = false; assert.equal((await s.n.look()).offers.length, 1);
});
test('she tells what changed while you were away', async () => { const issues = [task(1, '2026-12-28')], s = await setup({ files: [], issues }); assert.deepEqual((await s.n.look()).news, []); s.clock.t += 864e5; issues.push(task(2, '2027-01-20')); assert.deepEqual((await s.n.look()).news, ['A hole: Task 1', 'New: Task 2']); });
test('every row fits on the sweater, however bad the week is', () => { for (const level of [0, 2, 4]) { const b = layout(Array.from({ length: 8 }, (_, i) => ({ id: i, level, hole: level === 4 }))); assert.equal(b.length, 8); assert.ok(b.at(-1).from + b.at(-1).h <= 101); } });
test('if a source is down she keeps the sweater she has', async () => {
  const s = await setup({ files: [], issues: [{ id: 'gh:1', title: 'Pay', due: '2026-12-30', done: false }] }); await s.n.look(); s.n.github.tasks = async () => { throw new Error('answered 500'); }; const a = await s.n.look(); assert.equal(a.rows.length, 1); assert.match(a.trouble[0], /500/);
});
test('she tells once how long she slept, however she was woken', async () => { const s = await setup({ files: [] }); await s.n.beat(); s.clock.t += 14 * 36e5; await s.n.beat(); s.clock.t += 36e5 / 2; await s.n.beat(); assert.equal((await s.n.greet()).nap.hours, 14.5); assert.equal((await s.n.greet()).nap, undefined); });
const fine = (u) => (u.includes('fine.txt') ? [{ title: 'Pay the fine', due: '2026-12-27', quote: 'by 2026-12-27' }] : []), FINE = { id: 'box:1', name: 'fine.txt', version: 'a', text: 'Pay by 2026-12-27.' }, RECEIPT = { id: 'box:2', name: 'receipt.txt', version: 'a', text: 'Fine 88 paid in full.' }, MEND = { tool: 'offer_mend', row: 'box:1:2026-12-27', letter: 'box:2', quote: 'paid in full' };
test('a receipt that arrives later the same day is noticed', async () => { const s = await setup({ files: [{ ...FINE }], model: reader(fine, [{ tool: 'finish' }, { tool: 'read', letter: 'box:2' }, MEND]) }); assert.equal((await s.n.look()).offers.length, 0); s.files.push({ ...RECEIPT }); assert.equal((await s.n.look()).offers[0].kind, 'mend'); });
test('the bill itself is no proof that it was paid', async () => { const s = await setup({ files: [{ ...FINE }], model: reader(fine, [{ tool: 'read', letter: 'box:1' }, { ...MEND, letter: 'box:1', quote: 'Pay by 2026-12-27.' }]) }); assert.equal((await s.n.look()).offers.length, 0); });
test('a no is remembered', async () => { const d = { tool: 'offer_draft', row: 'gh:1', text: DRAFT }, s = await setup({ files: [], issues: [task(1, '2026-12-20')], model: reader([], [d, { tool: 'finish' }, d]) }), a = await s.n.look(); await s.n.refuse(a.offers[0].id); s.clock.t += 864e5; assert.equal((await s.n.look()).offers.length, 0); });
test('two quick yeses during a look write once', async () => { const s = await setup({ files: [], issues: [task(1, '2026-12-20')], model: reader([], [{ tool: 'offer_draft', row: 'gh:1', text: DRAFT }]) }), a = await s.n.look(); const r = await Promise.allSettled([s.n.look(), s.n.accept(a.offers[0].id, 'My own words'), s.n.accept(a.offers[0].id)]); assert.deepEqual(r.map((x) => x.status), ['fulfilled', 'fulfilled', 'rejected']); assert.equal(s.comments.length, 1); assert.match(s.comments[0][1], /My own words/); });
test('a reopened issue unravels again', async () => { const issues = [task(1, '2026-12-20')], s = await setup({ files: [], issues, model: reader([], [{ tool: 'offer_draft', row: 'gh:1', text: DRAFT }]) }); await s.n.look(); issues[0].done = true; assert.equal((await s.n.look()).ugly, 0); issues[0].done = false; const a = await s.n.look(); assert.equal(a.rows[0].hole, true); });
test('she says so when she is not sure of a date', async () => { const s = await setup({ model: reader([{ title: 'Pay', due: '2026-12-30', quote: 'by December 30' }]) }); assert.match((await s.n.look()).trouble.join(), /not sure/); });
test('without a model, "due" lines in notes still work', async () => { const s = await setup({ files: [{ id: 'box:2', name: 'list.md', version: '1', text: '- Library books due: 2026-12-31\n- Call the bank due 2027-01-04' }] }); assert.deepEqual((await s.n.look()).rows.map((r) => r.motif).sort(), ['book', 'dollar']); });
test('two rows next to each other never share a wool', async () => { const issues = Array.from({ length: 6 }, (_, i) => ({ id: `gh:${i}`, title: `Task ${i}`, due: `2027-01-0${i + 2}`, done: false })), s = await setup({ files: [], issues }), a = await s.n.look(); a.rows.slice(1).forEach((r, i) => assert.notEqual(r.yarn[0], a.rows[i].yarn[0])); });
