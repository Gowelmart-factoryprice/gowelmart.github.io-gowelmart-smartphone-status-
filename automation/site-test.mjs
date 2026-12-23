// Opens every page of the website, presses every menu button, toolbar button and page tab, and fails on anything broken.
// Run by .github/workflows/check-site.yml after every change of the website's code. Nothing is sent to the Sheet or to GitHub (blocked below).
//   node automation/site-test.mjs [folder of the site]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(process.cwd() + '/')('playwright');
const ROOT = path.resolve(process.argv[2] || '.'), TYPE = { html: 'text/html', js: 'text/javascript', json: 'application/json', csv: 'text/csv', css: 'text/css', svg: 'image/svg+xml', png: 'image/png' };
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); } if (f.endsWith('/') || (fs.existsSync(f) && fs.statSync(f).isDirectory())) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE[path.extname(f).slice(1)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const B = `http://127.0.0.1:${srv.address().port}/`;
const MENU = { 'Overview': 'overview/', 'Sales report': 'sales/', 'Sales report PRV': 'salesprv/', 'Analysis': 'analysis/', 'Stock summary': 'summary/', 'Reorder': 'reorder/', 'Buy plan': 'buy/', 'Sold & arrived': 'moves/', 'My watchlist': 'watchlist/', 'Unbilled stock drops': 'unbilled/', 'Uncategorized': 'uncategorized/', 'EMI upload': 'emi/', 'Stock mismatch': 'mm', 'Sales fixes': 'sf', 'Returns': 'returns/', 'Smartphones': '?sp', 'Feature phones': 'featurephone/', 'Accessories': 'accessories/', 'Factory Price': 'factoryprice/', 'FP Stock': 'fpstock/', 'Electronics & Appliances': 'electronics/', 'EOL': 'eol/' };
// the page's own title: catches a heading that lands on the wrong page
const HEAD = { '?sp': /SMARTPHONE STOCK/, 'featurephone/': /FEATURE PHONE/, 'accessories/': /ACCESSORIES/, 'factoryprice/': /FACTORY PRICE/, 'fpstock/': /FP STOCK REPORT/, 'electronics/': /ELECTRONICS/, 'eol/': /EOL/, 'overview/': /OVERVIEW/, 'reorder/': /AVERAGE SALES/, 'watchlist/': /WATCHLIST/, 'sales/': /SALES REPORT/, 'moves/': /SOLD & ARRIVED/, 'analysis/': /ANALYSIS/, 'unbilled/': /UNBILLED/, 'summary/': /STOCK SUMMARY/, 'buy/': /BUY PLAN/, 'salesprv/': /PRV/, 'uncategorized/': /UNCATEGORIZED/, 'returns/': /RETURNS/, 'emi/': /EMI/ };
const BOX = { 'sales/': /SALES REPORT/i, 'analysis/': /ANALYSIS/i, 'unbilled/': /UNBILLED/i, 'returns/': /^RETURNS/i, 'summary/': /STOCK SUMMARY/i };
const PAGES = process.env.PAGES ? process.env.PAGES.split(' ') : Object.keys(HEAD), bad = [], n = { menu: 0, bar: 0, tab: 0 }, F = m => { bad.push(m); console.log('FAIL', m); };
const cl = t => t.replace(/\(\d+\)/, '').replace(/^[^A-Za-z]+/, '').replace(/\s+/g, ' ').trim();
const browser = await chromium.launch();
async function one(u, phone) {
  const w = `${u}${phone ? ' (phone)' : ''}`, c = await browser.newContext(phone ? { viewport: { width: 393, height: 850 }, isMobile: true, hasTouch: true, timezoneId: 'Asia/Kolkata' } : { viewport: { width: 1500, height: 900 }, timezoneId: 'Asia/Kolkata' });
  const p = await c.newPage(); let er = [], nav = null, lock = false; p.on('pageerror', e => er.push(e.message)); p.on('dialog', d => d.dismiss());
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());   // no Sheet, no GitHub, no outside site
  await p.route(B + '**', r => { const q = r.request(); if (lock && q.isNavigationRequest() && q.frame() === p.mainFrame()) { nav = q.url().replace(B, ''); return r.fulfill({ status: 204 }); } return r.fallback(); });
  try {
    await p.goto(B + u); await p.waitForTimeout(3000); lock = true;
    const h1 = (await p.innerText('h1')).trim(), errs = where => { if (er.length) F(`${w} ${where}: ${er[0]}`); er = []; }; errs('opening');
    if (!HEAD[u].test(h1.toUpperCase())) F(`${w} title is "${h1}"`);
    const st = await p.evaluate(() => { const v = e => e.offsetParent, h = [...document.querySelectorAll('.panel:not(#syncPanel) h3')].filter(v).map(e => e.innerText.trim()); const n = document.querySelector('#gwNote [data-n="js"],#gwNote [data-n="net"]'); return { h, junk: h.filter(t => /undefined|NaN|\[object/.test(t)), len: document.body.innerText.length, note: n ? n.innerText : '', mm: typeof toggleMM === 'function' && !!document.getElementById('mmPanel') }; });
    if (st.junk.length) F(`${w} heading says "${st.junk[0]}"`); if (st.len < 400) F(`${w} is nearly empty`); if (st.note) F(`${w} shows: ${st.note.slice(0, 160)}`); if (BOX[u] && !BOX[u].test(st.h[0] || '')) F(`${w} first box is "${st.h[0]}"`);
    const L = await p.evaluate(() => [...document.querySelectorAll('.navgrp a')].map((a, i) => { a.setAttribute('data-tt', i); return [a.innerText, a.classList.contains('on'), a.getAttribute('data-c') || '']; })), names = L.map(x => cl(x[0]));
    for (const k in MENU) if (!names.includes(k)) F(`${w} menu item missing: ${k}`);
    const on = L.filter(x => x[1]).map(x => cl(x[0])), want = Object.keys(MENU).find(k => MENU[k] === u); if (on.length !== 1 || on[0] !== want) F(`${w} lit in the menu: ${on.join(', ') || 'nothing'}`);
    for (let i = 0; i < L.length; i++) {
      const k = MENU[names[i]]; if (!k) continue; nav = null; n.menu++;
      await p.evaluate(i => document.querySelector(`[data-tt="${i}"]`).click(), i); await p.waitForTimeout(40); if ((k !== 'mm' && k !== 'sf' || !st.mm) && k !== u) for (let w = 0; w < 40 && nav === null; w++) await p.waitForTimeout(50);   // a busy computer needs longer than 40 ms
      if (k === 'mm' || k === 'sf') { if (st.mm) { const o = await p.evaluate(k => { const e = document.getElementById(k + 'Panel'), v = !!e.offsetParent; if (v) window[k === 'mm' ? 'toggleMM' : 'toggleSF'](); return v; }, k); if (!o) F(`${w} ${names[i]} did not open`); } else if (nav !== 'overview/') F(`${w} ${names[i]} goes to ${nav}`); continue; }
      if (nav === null ? k !== u : nav.split('?v=')[0] !== k) F(`${w} ${names[i]} goes to ${nav}`);
    }
    errs('menu');
    for (const t of ['Sync status', 'Settings', 'Dark', 'Light', 'Fit window', 'Font size', 'Stock →', 'Per day →', 'Needed →']) { const q = p.locator('.top button', { hasText: t }).first(); if (!await q.count() || !await q.isVisible()) continue; n.bar++; await q.evaluate(e => e.click()); await p.waitForTimeout(80); errs('button ' + t); await p.evaluate(() => { const e = document.getElementById('smBox'); if (e) e.style.display = 'none'; }); await p.keyboard.press('Escape'); }
    for (let k = 0; k < 3 && await p.evaluate(() => { const b = document.querySelector('.gwcur .gwback'); if (b) b.click(); return !!b; }); k++) await p.waitForTimeout(80);   // Sync status / mismatch / fixes open alone: Back first
    if (await p.evaluate(() => document.documentElement.classList.contains('gwsolo'))) F(u + ': Back does not close the open part');
    const T = await p.evaluate(() => [...document.querySelectorAll('button.navbtn,#rtTabs button')].filter(x => x.offsetParent).map(x => x.innerText.trim()));
    for (let i = 0; i < T.length; i++) { n.tab++; await p.evaluate(i => { const e = [...document.querySelectorAll('button.navbtn,#rtTabs button')].filter(x => x.offsetParent)[i]; if (e) e.click(); }, i); await p.waitForTimeout(200); errs('tab ' + T[i]); }
    const late = await p.evaluate(() => { const e = document.querySelector('#gwNote [data-n="js"]'); return e ? e.innerText : ''; }); if (late && !st.note) F(`${w} shows: ${late.slice(0, 160)}`);
  } catch (e) { F(`${w} ${String(e.message).split('\n')[0]}`); }
  await c.close();
}
const Q = PAGES.flatMap(u => [[u, false], [u, true]]), work = async () => { for (let x; (x = Q.shift());) await one(...x); };
await Promise.all(Array.from({ length: 5 }, work)); await browser.close(); srv.close();
console.log(`${PAGES.length} pages, ${n.menu} menu clicks, ${n.bar} buttons, ${n.tab} tabs: ${bad.length ? bad.length + ' FAILED' : 'ALL OK'}`);
process.exit(bad.length ? 1 : 0);
