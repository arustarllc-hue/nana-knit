// For trying Nana on your own computer without any account. Every letter and task here is made up.
//   node tools/pretend-gateway.js            then, in another window:
//   NANA_GATEWAY=http://localhost:8090 NANA_BOX_FOLDER=1 NANA_GITHUB_REPO=sample/list NANA_DATA=/tmp/nana NANA_MODEL=pretend npm start
import http from 'node:http';
const day = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
const letters = { 11: ['Dentist letter (sample).txt', `Confirm the dentist visit due: ${day(1)}`], 12: ['Library notice (sample).txt', `Take back the library books due: ${day(9)}`], 13: ['Water bill (sample).txt', `Pay the water bill due: ${day(-3)}`], 14: ['Parking fine (sample).txt', `Pay the parking fine due: ${day(-1)}`], 15: ['Receipt 0088 (sample).txt', 'Parking fine 0088: paid in full. Thank you.'] };
const issues = [{ number: 1, title: 'Order the birthday cake', body: `due: ${day(3)}`, state: 'open', html_url: 'https://example.com/1' }, { number: 2, title: 'Repot the plant', body: `due: ${day(24)}`, state: 'open', html_url: 'https://example.com/2' }, { number: 3, title: 'Write the thank you card', body: `due: ${day(6)}`, state: 'closed', closed_at: new Date().toISOString(), html_url: 'https://example.com/3' }];
http.createServer((q, r) => { const j = (o) => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); }; const f = /files\/(\d+)\/content/.exec(q.url);
  if (q.url.includes('/chat/completions')) {        // a stand-in for the model: fixed answers, no thinking. Turn it on with NANA_MODEL=pretend
    let t = ''; q.on('data', (c) => { t += c; }).on('end', () => { const [sys, user] = JSON.parse(t).messages.map((m) => m.content); let a;
      if (sys.startsWith('You read')) a = { deadlines: [...user.matchAll(/^(.*?) due: (\d{4}-\d{2}-\d{2})/gm)].map((x) => ({ title: x[1], due: x[2], quote: x[0] })) };
      else if (sys.startsWith('You are Nana, a')) a = { rows: [], speech: '(Sample) The water bill is three days late, and I have run out of tasteful wool.' };
      else { const row = (t) => JSON.parse(/^Rows: (.*)$/m.exec(user)[1]).find((r) => r.title.includes(t))?.id, n = (user.match(/^Result:/gm) || []).length; a = [{ tool: 'read', letter: 'box:15' }, { tool: 'offer_mend', row: row('parking'), letter: 'box:15', quote: 'Parking fine 0088: paid in full.' }, { tool: 'offer_draft', row: row('water'), text: '(Sample) Hello,\n\nI am sorry, my water bill is a few days late. I will pay it on [day]. Could you please confirm that no late fee applies, or tell me the amount?\n\nThank you,\n[your name]' }, { tool: 'finish' }][n] || { tool: 'finish' }; }
      j({ choices: [{ message: { content: JSON.stringify(a) } }] }); }); return; }
  if (q.url.includes('/folders/')) j({ entries: Object.entries(letters).map(([id, [name, t]]) => ({ type: 'file', id, name, sha1: t, size: t.length })) });
  else if (f) { r.writeHead(200, { 'content-type': 'text/plain' }); r.end(letters[f[1]][1]); } else if (q.url.includes('/issues?')) j(issues.filter((i) => q.url.includes(`state=${i.state}`))); else { q.resume(); q.on('end', () => { console.log(q.method, q.url); j({}); }); }
}).listen(8090);
