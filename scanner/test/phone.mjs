// The test's phone: qc/pipe.js in Chrome. Sends each line of <folder>/say.txt as pcscan.js would
import { chromium } from 'playwright'; import fs from 'node:fs';
const D = process.argv[2], nap = ms => new Promise(r => setTimeout(r, ms)), b = await chromium.launch(process.platform === 'win32' ? { channel: 'chrome' } : {}), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://localhost:8123/scanner/README.txt'); await p.evaluate(() => localStorage.setItem('gwq_link', 'AKfycbTESTTESTTESTTEST.' + 'a'.repeat(40))); await p.addScriptTag({ url: '/qc/pipe.js' });
let st = ''; await p.exposeFunction('St', s => { st = s; fs.writeFileSync(D + '/state.txt', s); }); let code = ''; for (let i = 0; i < 120 && !code; i++) { code = await p.evaluate(() => fetch('/code').then(r => r.text())); if (!code) await nap(500); }
await p.evaluate(c => { window.P = new GWPipe.Pipe({ side: 'b', code: c, on() {}, state(s) { window.S = s; window.St(String(s)); } }); }, code); await p.waitForFunction(() => window.S === 'direct', null, { timeout: 40000 }); fs.writeFileSync(D + '/up.txt', '1');
for (let n = 0; ;) { const L = fs.readFileSync(D + '/say.txt', 'utf8').split('\n').filter(x => x.trim()); if (L.length > n) { const m = JSON.parse(L[n++]); if (m.end) break; await p.evaluate(m => { P.send(m.b, m); }, m); } else await nap(30); }
await b.close();
