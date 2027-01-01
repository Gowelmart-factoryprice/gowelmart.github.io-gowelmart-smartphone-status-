// The test's stand-in for the website and the purchase script: serves the page as it is, only the script's address points here. Made-up numbers only.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(process.argv[2]), out = process.argv[3], T = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.txt': 'text/plain' }, B = {}, nap = ms => new Promise(r => setTimeout(r, ms)), tok = 'a'.repeat(40);
http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://localhost:8123'); let d = ''; for await (const c of q) d += c;
  const say = (o, t = 'application/json') => { r.writeHead(200, { 'content-type': t }); r.end(typeof o === 'string' || Buffer.isBuffer(o) ? o : JSON.stringify(o)); };
  if (u.pathname === '/code') { if (d) { fs.writeFileSync(out + '/code.txt', d); return say({}); } return say(fs.existsSync(out + '/code.txt') ? fs.readFileSync(out + '/code.txt', 'utf8') : '', 'text/plain'); }
  if (u.pathname === '/off') { globalThis.off = Date.now() + 1000 * u.searchParams.get('s'); return say({}); }
  if (u.pathname.startsWith('/s/')) {
    if (Date.now() < (globalThis.off || 0)) { r.writeHead(503); return r.end(); }
    const b = JSON.parse(d); if (b.tok !== tok) return say({ ok: false, error: 'bad link' }); if (b.action === 'claim') return say({ ok: true, side: 'p' });
    const L = B[b.r + (b.me === 'a' ? 'b' : 'a')] ||= []; for (const x of b.put || []) L.push([Math.max(Date.now(), L.length ? L.at(-1)[0] + 1 : 0), x]);
    for (const end = Date.now() + (b.wait || 0) * 1000; ;) { const N = (B[b.r + b.me] || []).filter(x => x[0] > (b.from || 0)); if (N.length || Date.now() > end) return say({ ok: true, m: N, now: Date.now() }); await nap(100); }
  }
  if (/^\/scanner\/(version\.json|.*\.exe)$/.test(u.pathname)) { const n = out + '/new/' + path.basename(u.pathname); if (!fs.existsSync(n)) { r.writeHead(404); return r.end(); } return say(fs.readFileSync(n), 'application/octet-stream'); }          // the made-up new versions of the program
  const f = path.join(root, u.pathname); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  let s = fs.readFileSync(f); if (/pipe\.js$/.test(f)) s = s.toString().replace('https://script.google.com/macros/s/', 'http://localhost:8123/s/');
  if (/pc\.html$/.test(f)) s = s.toString().replace('</body>', `<script>setInterval(function(){ var c = localStorage.getItem('gwq_pcc'); if (c && c!==window.C0) fetch('/code', { method:'POST', body:window.C0 = c }); }, 300);</script></body>`);
  say(s, T[path.extname(f)] || 'application/octet-stream');
}).listen(8123, () => console.log('server ready'));
