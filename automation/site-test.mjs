// Opens every page of the website, presses every menu button, toolbar button and page tab, and fails on anything broken.
// Run by .github/workflows/check-site.yml after every change of the website's code. Nothing is sent to the Sheet or to GitHub (blocked below).
//   node automation/site-test.mjs [folder of the site]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(process.cwd() + '/')('playwright');
const ROOT = path.resolve(process.argv[2] || '.'), TYPE = { html: 'text/html', js: 'text/javascript', json: 'application/json', csv: 'text/csv', css: 'text/css', svg: 'image/svg+xml', png: 'image/png' };
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); } if (f.endsWith('/') || (fs.existsSync(f) && fs.statSync(f).isDirectory())) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE[path.extname(f).slice(1)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const B = `http://127.0.0.1:${srv.address().port}/`;
const MENU = { 'Overview': 'overview/', 'Simple stock report': 'simple/', 'Sales report': 'sales/', 'Purchase rep PRV': 'purchaseprv/', 'Sales report PRV': 'salesprv/', 'Analysis': 'analysis/', 'Stock summary': 'summary/', 'Quick search': 'search/', 'Reorder': 'reorder/', 'Buy plan': 'buy/', 'Sold & arrived': 'moves/', 'Opening stock report': 'opening/', 'My watchlist': 'watchlist/', 'Unbilled stock drops': 'unbilled/', 'Uncategorized': 'uncategorized/', 'EMI upload': 'emi/', '3320 converter': 'itemlist/', 'Stock mismatch': 'mm', 'Sales fixes': 'sf', 'Returns': 'returns/', 'Smartphones': '?sp', 'Feature phones': 'featurephone/', 'Accessories': 'accessories/', 'Factory Price': 'factoryprice/', 'FP Stock': 'fpstock/', 'Electronics & Appliances': 'electronics/', 'EOL': 'eol/', 'Others': 'others/' };
// the page's own title: catches a heading that lands on the wrong page
const HEAD = { '?sp': /SMARTPHONE STOCK/, 'featurephone/': /FEATURE PHONE/, 'accessories/': /ACCESSORIES/, 'factoryprice/': /FACTORY PRICE/, 'fpstock/': /FP STOCK REPORT/, 'electronics/': /ELECTRONICS/, 'eol/': /EOL/, 'others/': /OTHERS STOCK/, 'overview/': /OVERVIEW/, 'reorder/': /AVERAGE SALES/, 'watchlist/': /WATCHLIST/, 'search/': /QUICK SEARCH/, 'sales/': /SALES REPORT/, 'moves/': /SOLD & ARRIVED/, 'opening/': /OPENING STOCK/, 'analysis/': /ANALYSIS/, 'unbilled/': /UNBILLED/, 'summary/': /STOCK SUMMARY/, 'buy/': /BUY PLAN/, 'purchaseprv/': /PURCHASE REPORT .*PRV/, 'salesprv/': /SALES REPORT .*PRV/, 'uncategorized/': /UNCATEGORIZED/, 'returns/': /RETURNS/, 'emi/': /EMI/, 'itemlist/': /3320/, 'simple/': /SIMPLE STOCK REPORT/ };
const BOX = { 'sales/': /SALES REPORT/i, 'analysis/': /ANALYSIS/i, 'unbilled/': /UNBILLED/i, 'returns/': /^RETURNS/i, 'opening/': /^OPENING STOCK/i, 'summary/': /STOCK SUMMARY/i };
const WAIT = /"wait":[1-9]/.test(fs.readFileSync(path.join(ROOT, 'data/cat-map.js'), 'utf8'));
const PAGES = process.env.PAGES ? process.env.PAGES.split(' ') : Object.keys(HEAD), bad = [], n = { menu: 0, bar: 0, tab: 0, side: 0 }, F = m => { bad.push(m); console.log('FAIL', m); };
const cl = t => t.replace(/\d+ new$/, '').replace(/^[^A-Za-z0-9]+/, '').replace(/\s+/g, ' ').trim();
// every long table or list of models must have its own search box (owner's rule). Sync logs are left out; a list that really needs none gets data-nosearch
const noSearch = p => p.evaluate(() => [...document.querySelectorAll('.wrap table, .wrap .an-l, .wrap .list, .wrap .rb-list, .wrap .ovlist, .wrap .islist')].filter(e => e.offsetParent && !e.closest('#slogBox,#syncPanel,[data-nosearch]') && !e.parentElement.closest('table')).map(e => {
  const rows = e.tagName === 'TABLE' ? [...e.tBodies].reduce((a, b) => a + b.rows.length, 0) : e.children.length; if (rows <= 25) return '';
  let x = e, ok = false; do { x = x.parentElement; ok = [...x.querySelectorAll('input')].some(i => i.offsetParent && /search/i.test(i.type + i.placeholder)); } while (!ok && !x.matches('.panel,.wrap,.an-3>*'));
  return ok ? '' : `${(x.querySelector('h3,h4') || x).innerText.split('\n')[0].trim()} (${e.id || e.className}, ${rows} rows)`; }).filter(Boolean));
const browser = await chromium.launch();
async function one(u, phone) {
  const w = `${u}${phone ? ' (phone)' : ''}`, c = await browser.newContext(phone ? { viewport: { width: 393, height: 850 }, isMobile: true, hasTouch: true, timezoneId: 'Asia/Kolkata' } : { viewport: { width: 1500, height: 900 }, timezoneId: 'Asia/Kolkata' });
  const p = await c.newPage(); if (!phone) await p.addInitScript(() => { if (!localStorage.gwm_settings) localStorage.gwm_settings = '{"menu":"top","mv":1,"wv":2}' });   // PC run = Top style; phone run = as a new visitor sees it (Side)
  const seen = new Set(), find = async () => { for (const t of await noSearch(p)) if (!seen.has(t)) { seen.add(t); F(`${w} long list without a search box: ${t}`); } };
  let er = [], nav = null, lock = false; p.on('pageerror', e => er.push(e.message)); p.on('dialog', d => d.dismiss());
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());   // no Sheet, no GitHub, no outside site
  await p.route(B + '**', r => { const q = r.request(); if (lock && q.isNavigationRequest() && q.frame() === p.mainFrame()) { nav = q.url().replace(B, ''); return r.fulfill({ status: 204 }); } return r.fallback(); });
  try {
    await p.goto(B + u); await p.waitForTimeout(3000); lock = true;
    const h1 = (await p.innerText('h1')).trim(), errs = where => { if (er.length) F(`${w} ${where}: ${er[0]}`); er = []; }; errs('opening');
    if (!HEAD[u].test(h1.toUpperCase())) F(`${w} title is "${h1}"`);
    const st = await p.evaluate(() => { const v = e => e.offsetParent, h = [...document.querySelectorAll('.panel:not(#syncPanel) h3')].filter(v).map(e => e.innerText.trim()); const n = document.querySelector('#gwNote [data-n="js"],#gwNote [data-n="net"]'); return { h, junk: h.filter(t => /undefined|NaN|\[object/.test(t)), len: document.body.innerText.length, wide: document.documentElement.scrollWidth, win: innerWidth, note: n ? n.innerText : '', mm: typeof toggleMM === 'function' && !!document.getElementById('mmPanel') }; });
    if (st.junk.length) F(`${w} heading says "${st.junk[0]}"`); if (st.len < (phone ? 300 : 400)) F(`${w} is nearly empty`); if (phone && st.win > 400) F(`${w} opens the desktop layout`); if (phone && st.wide > st.win + 2) F(`${w} is wider than the screen`); if (st.note) F(`${w} shows: ${st.note.slice(0, 160)}`); if (BOX[u] && !BOX[u].test(st.h[0] || '')) F(`${w} first box is "${st.h[0]}"`);
    await find();
    const L = await p.evaluate(() => [...document.querySelectorAll('.navgrp a')].map((a, i) => { a.setAttribute('data-tt', i); return [a.textContent, a.classList.contains('on'), a.getAttribute('data-c') || '']; })), names = L.map(x => cl(x[0])); if (names.indexOf('Opening stock report') !== names.indexOf('Simple stock report') + 1) F(`${w} Opening stock report is not under Simple stock report`);
    for (const k in MENU) if (!names.includes(k) && k !== 'Uncategorized') F(`${w} menu item missing: ${k}`);   // Uncategorized shows only while a category waits
    if (/^(simple|itemlist|emi|uncategorized)\/$/.test(u) ? names.includes('Uncategorized') !== (u === 'uncategorized/') : names.includes('Uncategorized') !== WAIT) F(`${w} Uncategorized in the menu: ${names.includes('Uncategorized')}, waiting: ${WAIT}`);
    const on = L.filter(x => x[1]).map(x => cl(x[0])), want = Object.keys(MENU).find(k => MENU[k] === u); if (on.length !== 1 || on[0] !== want) F(`${w} lit in the menu: ${on.join(', ') || 'nothing'}`);
    for (let i = 0; i < L.length; i++) {
      const k = MENU[names[i]]; if (!k) continue; nav = null; n.menu++;
      await p.evaluate(i => document.querySelector(`[data-tt="${i}"]`).click(), i); await p.waitForTimeout(40); if ((k !== 'mm' && k !== 'sf' || !st.mm) && k !== u) for (let w = 0; w < 40 && nav === null; w++) await p.waitForTimeout(50);   // a busy computer needs longer than 40 ms
      if (k === 'mm' || k === 'sf') { if (st.mm) { await find(); const o = await p.evaluate(k => { const e = document.getElementById(k + 'Panel'), v = !!e.offsetParent; if (v) window[k === 'mm' ? 'toggleMM' : 'toggleSF'](); return v; }, k); if (!o) F(`${w} ${names[i]} did not open`); } else if (nav !== 'overview/') F(`${w} ${names[i]} goes to ${nav}`); continue; }
      if (nav === null ? k !== u : nav.split('?v=')[0] !== k) F(`${w} ${names[i]} goes to ${nav}`);
    }
    errs('menu');
    for (const t of ['Sync status', 'Settings', 'Dark', 'Light', 'Fit window', 'Font size', 'Stock →', 'Per day →', 'Needed →']) { const q = p.locator('.top button,#gwSide button', { hasText: t }).first(); if (!await q.count() || !await q.isVisible()) continue; n.bar++; await q.evaluate(e => e.click()); await p.waitForTimeout(80); errs('button ' + t); await p.evaluate(() => { const e = document.getElementById('smBox'); if (e) e.style.display = 'none'; }); await p.keyboard.press('Escape'); }
    // Refresh asks first; Cancel starts nothing (not on Sundays and 8:30 - 8:45 PM, when it is locked)
    const rf = await p.evaluate(() => { const b = document.getElementById('topRefresh'); if (!b || b.disabled || GWO.sunday() || finalLock()) return ''; b.click(); const g = document.getElementById('rfGo'); if (!g || !g.offsetParent) return 'Refresh does not ask first'; g.previousElementSibling.click(); return g.offsetParent ? 'Cancel does not close the Refresh question' : ''; }); if (rf) F(`${w} ${rf}`); errs('Refresh');
    for (let k = 0; k < 3 && await p.evaluate(() => { const b = document.querySelector('.gwcur .gwback'); if (b) b.click(); return !!b; }); k++) await p.waitForTimeout(80);   // Sync status / mismatch / fixes open alone: Back first
    if (await p.evaluate(() => document.documentElement.classList.contains('gwsolo'))) F(u + ': Back does not close the open part');
    const T = await p.evaluate(() => [...document.querySelectorAll('button.navbtn,#rtTabs button')].filter(x => x.offsetParent).map(x => x.innerText.trim()));
    for (let i = 0; i < T.length; i++) { n.tab++; await p.evaluate(i => { const e = [...document.querySelectorAll('button.navbtn,#rtTabs button')].filter(x => x.offsetParent)[i]; if (e) e.click(); }, i); await p.waitForTimeout(200); errs('tab ' + T[i]); await find(); }
    // Last year = up to 31 Dec of the year before, never from before the first day with data, and never more than All
    const ly = await p.evaluate(() => { const q = window.setQuick && SR.daily ? k => { setQuick(k); return [SR.from, SR.to]; } : null; if (!q) return ''; const y = new Date(Date.now() + 198e5).getUTCFullYear() - 1, a = q('lyear'), b = q('all'); return a[1] === y + '-12-31' && a[0].slice(0, 4) == y && a[0] >= b[0] ? '' : 'Last year shows ' + a.join(' to '); }); if (ly) F(`${w} ${ly}`); errs('Last year');
    const late = await p.evaluate(() => { const e = document.querySelector('#gwNote [data-n="js"]'); return e ? e.innerText : ''; }); if (late && !st.note) F(`${w} shows: ${late.slice(0, 160)}`);
  } catch (e) { F(`${w} ${String(e.message).split('\n')[0]}`); }
  await c.close();
}
// the Side menu style: every link there once, one lit, nothing cut off, and the switch goes there and back without a reload
async function side(u) {
  const w = u + ' (side menu)', c = await browser.newContext({ viewport: { width: 1500, height: 900 }, timezoneId: 'Asia/Kolkata' }), p = await c.newPage(), er = []; await p.addInitScript(() => { if (!localStorage.gwm_settings) localStorage.gwm_settings = '{"menu":"top","mv":1,"wv":2}' }); p.on('pageerror', e => er.push(e.message)); await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  try {
    await p.goto(B + u); await p.waitForTimeout(2500);
    const look = () => p.evaluate(() => ({ L: [...document.querySelectorAll('.navgrp a')].map(a => [a.textContent.replace(/\s*\d+ new$/, ''), a.classList.contains('on'), a.getAttribute('href') || '', !!a.offsetParent]), bar: [...document.querySelectorAll('.topbar-actions > *')].map(e => e.id || e.textContent).join('|'), side: document.documentElement.classList.contains('gwside'), b: document.getElementById('gwsMenuBtn').textContent, over: document.documentElement.scrollWidth - document.documentElement.clientWidth, cut: [...document.querySelectorAll('#gwSide button, #gwSide a')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent)[0] || '', in: !!document.querySelector('#gwSide .navgrp') }));
    const a = await look(); await p.evaluate(() => { window._same = 1; document.querySelector('#gwsMenuPop [data-use=side]').click(); }); await p.waitForTimeout(400); const s = await look(); n.side += s.L.length;
    if (a.side || !/Top/.test(a.b)) F(`${w} Top style is not on`); if (!s.side || !s.in || !/Side/.test(s.b)) F(`${w} did not switch`); if (s.over > Math.max(1, a.over)) F(`${w} is ${s.over}px too wide`); if (s.cut) F(`${w} cut off: ${s.cut}`);
    if (JSON.stringify(s.L.map(x => x.slice(0, 3))) !== JSON.stringify(a.L.map(x => x.slice(0, 3)))) F(`${w} links differ from the top menu`); if (s.L.some(x => !x[3])) F(`${w} has hidden links`); if (s.L.filter(x => x[1]).length !== 1) F(`${w} lit: ${s.L.filter(x => x[1]).length}`);
    await p.reload(); await p.waitForTimeout(2500); const r = await look(); if (!r.side || !r.in || r.L.length !== s.L.length) F(`${w} is not kept after a reload`);
    // the same page names and tabs work here too
    const h = await p.evaluate(() => { const e = document.querySelector('h1'); return e.offsetParent ? e.innerText : ''; }); if (!HEAD[u].test(h.toUpperCase())) F(`${w} title is "${h}"`);
    const nt = await p.evaluate(() => [...document.querySelectorAll('button.navbtn,#rtTabs button')].filter(x => x.offsetParent).length); for (let i = 0; i < nt; i++) { n.tab++; await p.evaluate(i => { const e = [...document.querySelectorAll('button.navbtn,#rtTabs button')].filter(x => x.offsetParent)[i]; if (e) e.click(); }, i); await p.waitForTimeout(150); if (er.length) { F(`${w} tab ${i + 1}: ${er[0]}`); er.length = 0; } }
    // quick change = this visit only; default = every visit
    const again = async () => { const q = await c.newPage(); await q.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); await q.goto(B + u); await q.waitForTimeout(600); const v = await q.evaluate(() => GWMENU.side()); await q.close(); return v; };
    if (await again()) F(`${w} quick change changed the default`); await p.evaluate(() => document.querySelector('#gwsMenuPop [data-def=side]').click()); if (!await again()) F(`${w} default Side is not kept`);
    await p.evaluate(() => document.querySelector('#gwsMenuPop [data-def=top]').click()); if (await again()) F(`${w} default Top is not kept`);
    await p.waitForTimeout(300); const z = await look(); if (z.side || z.in || z.bar !== a.bar || z.L.length !== a.L.length) F(`${w} does not go back to the top menu as it was`);
    if (er.length) F(`${w}: ${er[0]}`);
  } catch (e) { F(`${w} ${String(e.message).split('\n')[0]}`); }
  await c.close();
}
// Quick search: a model by its name, one item code by its number, and the browser's Back
async function quick() {
  const c = await browser.newContext({ viewport: { width: 1500, height: 900 }, timezoneId: 'Asia/Kolkata' }), p = await c.newPage(); p.on('pageerror', e => F(`Quick search: ${e.message}`)); await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  try {
    await p.goto(B + 'search/'); await p.waitForFunction(() => HX.h && QS.models.length, null, { timeout: 30000 });
    const [name, code] = await p.evaluate(() => { const m = QS.models.filter(x => x.codes.length > 1 && x.codes.every(c => /^\d{5}$/.test(c))).sort((a, b) => b.s30 - a.s30)[0]; return [m.name, m.codes[0]]; }), at = () => p.evaluate(() => [QS.by[QS.key]?.name, QS.c, !!document.querySelector('#qsBody .qs-t h4')].join('|'));
    for (const [q, want] of [[name, `${name}||true`], [code, `${name}|${code}|true`]]) { await p.fill('#qsQ', q); await p.press('#qsQ', 'Enter'); await p.waitForTimeout(300); if (await at() !== want) F(`Quick search: "${q}" opened ${await at()}, not ${want}`); }
    await p.goBack(); await p.waitForTimeout(300); if (await at() !== `${name}||true`) F(`Quick search: Back opened ${await at()}`);
  } catch (e) { F(`Quick search: ${e.message.split('\n')[0]}`); }
  await c.close();
}
// Analysis, Sales probably lost: it is the last box, and its search finds models that are not among the first ones shown
async function lost() {
  const c = await browser.newContext({ viewport: { width: 1500, height: 900 }, timezoneId: 'Asia/Kolkata' }), p = await c.newPage(); p.on('pageerror', e => F(`Lost sales: ${e.message}`)); await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  try {
    await p.goto(B + 'analysis/'); await p.waitForFunction(() => document.querySelector('#lsPanel').offsetParent && document.querySelector('#lsTop').innerText, null, { timeout: 30000 });
    if (!await p.evaluate(() => [...document.querySelectorAll('.wrap>.panel')].filter(e => e.offsetParent).pop().id === 'lsPanel')) F('Lost sales is not the last box of Analysis');
    const [name, code] = await p.evaluate(() => { const r = GWDAY.lsBody(), m = r[r.length - 1][0]; return r.length < 14 ? [] : [m, SR.items.find(i => i.model === m).code]; });
    for (const q of name ? [name, code] : []) { await p.fill('#lsBodyQ', q); await p.waitForTimeout(400); if (!(await p.innerText('#lsBody')).includes(name)) F(`Lost sales: "${q}" does not find ${name}`); }
  } catch (e) { F(`Lost sales: ${e.message.split('\n')[0]}`); }
  await c.close();
}
// 3320 converter: a small made-up 3320 gives an Excel file, 0 stock is left out and colours count once
async function convert() {
  const c = await browser.newContext({ viewport: { width: 1500, height: 900 } }), p = await c.newPage(); p.on('pageerror', e => F(`3320 converter: ${e.message}`)); await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  try {
    await p.goto(B + 'itemlist/'); const csv = 'X\nItem List\nS.No,PRIORITY,BRAND,TYPE OF MOBILE,MODEL,SPECIFICATION,Item Code,Item Name,Total Stock\n ,,,,,,,,\n1,LP,AA,A-Accessories,TEST ONE,,1,TEST ONE RED,"1,000.00"\n2,LP,AA,A-Accessories,TEST ONE,,2,TEST ONE BLUE,2.00\n3,LP,AA,A-Accessories,,,3,TEST TWO,0.00\n';
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.setInputFiles('#pick', { name: '3320.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) })]);
    if (!/^3320 Report .*\.xlsx$/.test(d.suggestedFilename()) || fs.readFileSync(await d.path()).subarray(0, 2).toString() !== 'PK') F('3320 converter: no Excel file'); await p.waitForSelector('#out:not([hidden])');
    const got = await p.evaluate(() => document.getElementById('tm').textContent + '|' + document.getElementById('ts').textContent); if (got !== '1|1,002') F(`3320 converter: counted ${got}, not 1|1,002`);
  } catch (e) { F(`3320 converter: ${e.message.split('\n')[0]}`); }
  await c.close();
}
// Simple stock report: the boxes fill up, Factory Price is off until ticked, All Stock adds up, and every download gives a file
async function simple() {
  const c = await browser.newContext({ viewport: { width: 1500, height: 900 } }), p = await c.newPage(); p.on('pageerror', e => F(`Simple stock report: ${e.message}`)); await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  try {
    await p.goto(B + 'simple/'); await p.waitForFunction(() => document.querySelector('#lsT tbody tr') && document.getElementById('pvQ').textContent, null, { timeout: 20000 });
    const s = await p.evaluate(() => ({ t: [...document.querySelectorAll('#pvRows tr')].map(r => r.cells[1].textContent), b: document.querySelectorAll('#smA .bx').length, g: document.querySelectorAll('#smB .bt').length }));
    if (!s.t.length || s.t.includes('FACTORY PRICE')) F(`Simple stock report: rows are ${s.t}`); if (s.b !== 7 || s.g !== 3) F(`Simple stock report: ${s.b} boxes and ${s.g} brand tables, not 7 and 3`);
    // EOL MODELS follows the ticked categories; All EOL counts every one
    const eol = () => p.evaluate(() => { const r = [...document.querySelectorAll('#pvRows tr')].find(x => /^EOL MODELS$/i.test(x.cells[1].textContent)); return r ? +r.cells[2].textContent.replace(/,/g, '') : 0; }), tick = t => p.evaluate(t => { const l = [...document.querySelectorAll('#cats label')].find(x => x.textContent === t); if (l) l.querySelector('input').click(); return !!l; }, t);
    if (await eol()) { const e0 = await eol(); if (await tick('A-Mobile utilities')) { const e1 = await eol(); await p.click('#eol button:nth-child(2)'); const e2 = await eol(); if (!(e1 < e0 && e2 >= e0)) F(`Simple stock report: EOL ${e0}, without mobile utilities ${e1}, all EOL ${e2}`); await p.click('#eol button:nth-child(1)'); await tick('A-Mobile utilities'); if (await eol() !== e0) F('Simple stock report: EOL does not come back'); } }
    // Others is off until ticked; with everything counted this report and the Overview show the same stock
    const full = await p.evaluate(() => { [...document.querySelectorAll('#prs button')].pop().click(); const o = [...document.querySelectorAll('#cats label')].find(x => x.textContent === 'Others'), on = o && o.querySelector('input').checked; for (let l; (l = [...document.querySelectorAll('#cats label')].find(x => !x.querySelector('input').checked));) l.querySelector('input').click(); const e = document.querySelector('#eol button:nth-child(2)'); if (e) e.click(); return { on, q: document.getElementById('pvQ').textContent }; });
    if (full.on) F('Simple stock report: Others is on by default');
    const o = await c.newPage(); await o.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); await o.goto(B + 'overview/'); await o.waitForFunction(() => document.querySelector('#incQ button') && document.querySelector('#ttKpis .num'), null, { timeout: 20000 });
    const ov = await o.evaluate(() => { const q = () => document.querySelector('#ttKpis .num').textContent, a = q(), all = () => document.querySelector('#incQ button').click(); all(); const b = q(), f = document.querySelector('#ttKpis .gr') ? document.querySelector('#ttKpis .gr').textContent : ''; all(); return [a, b, q(), f]; }); await o.close();
    if (ov[1] !== full.q || ov[0] !== ov[2]) F(`Overview counts ${ov[1]} with All and the Simple stock report ${full.q}; ${ov[0]} before All, ${ov[2]} after`);
    // In hand / Free to sell / Both: free to sell is the Overview's own free to sell, the gap is the fully booked models, and the downloads say the same as the page
    await p.waitForSelector('#ssM button:nth-child(3):not(:disabled)', { timeout: 20000 });
    const read = () => p.evaluate(() => { const N = e => +e.textContent.replace(/,/g, '').replace('\u2212', '-'), t = id => N(document.getElementById(id)), fp = [...document.querySelectorAll('#smA .bx')].find(x => x.caption.textContent === 'All Stock').querySelectorAll('tr:not(.bxh)'); return { q: t('pvQ'), q2: document.getElementById('pvQ2') ? t('pvQ2') : null, a: N(fp[0].cells[1]), u: N(fp[1].cells[1]), a2: fp[0].cells[2] ? N(fp[0].cells[2]) : null, k: +document.getElementById('lsB').textContent.replace(/\D/g, ''), on: [...document.querySelectorAll('#ssM .on')].map(b => b.textContent).join() }; });
    const mode = async i => { await p.click(`#ssM button:nth-child(${i})`); return read(); }, all = async () => { const o = []; for (const b of await p.$$('[data-dl]')) { await p.waitForTimeout(250);   // Chrome drops the 11th download of a quick burst
      const [d] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), b.click()]), f = await d.path(); if (fs.statSync(f).size < 100) F(`Simple stock report: empty ${d.suggestedFilename()}`); o.push([d.suggestedFilename(), fs.readFileSync(f, 'utf8')]); } return o; };
    const h = await read(), f = await mode(2), fd = await all(), t = await mode(3), td = await all(), csvOf = (L, n) => ((L.find(x => x[0].includes(' - ' + n + ' - ') && x[0].endsWith('.csv')) || ['', ''])[1].match(/Grand Total,,(.*)/) || [])[1];
    if (h.on !== 'In hand' || f.on !== 'Free to sell' || t.on !== 'Both') F(`Simple stock report: pressed ${[h.on, f.on, t.on]}`);
    if (h.a - f.a !== h.k || f.u - h.u !== h.k || t.a !== h.a || t.a2 !== f.a || t.q !== h.q || t.q2 !== f.q) F(`Simple stock report: in hand, free and both do not fit: ${JSON.stringify([h, f, t])}`);
    if (String(f.q) !== ov[3].replace(/,/g, '')) F(`Simple stock report: ${f.q} free to sell, the Overview ${ov[3]}`);
    if (!(csvOf(fd, 'Pivot') || '').endsWith(',' + f.q) || !(csvOf(td, 'Pivot') || '').endsWith(',' + f.q) || fd.concat(td).some(x => !/Free to sell|In hand and free/.test(x[0]))) F('Simple stock report: the downloads do not follow the choice at the top');
    await p.click('#ssDef'); await p.reload(); await p.waitForSelector('#ssM button:nth-child(3).on', { timeout: 20000 }); await p.waitForSelector('#pvQ2'); await mode(1); await all();
  } catch (e) { F(`Simple stock report: ${e.message.split('\n')[0]}`); }
  await c.close();
}
// Full screen: stays on when other pages open from the menu, Back works, and after it the next click opens a normal page
async function fullscreen() {
  const c = await browser.newContext({ viewport: { width: 1500, height: 900 }, timezoneId: 'Asia/Kolkata' }), p = await c.newPage(); p.on('pageerror', e => F(`Full screen: ${e.message}`)); await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const cur = () => p.frames().filter(f => f.name() === 'gwfs').pop() || p.mainFrame(), is = async (what, u, on, over) => { const ok = await p.waitForFunction(([u, on, over]) => { const f = [...document.querySelectorAll('iframe[name=gwfs]')]; return location.pathname === '/' + u && !!document.fullscreenElement === on && f.length === over && (!over || f[0].contentWindow.location.pathname === '/' + u && f[0].contentDocument.querySelector('#gwSide .navgrp a.on')); }, [u, on, over], { timeout: 15000 }).catch(() => 0); if (!ok) F(`Full screen: ${what}`); };
  const go = t => cur().locator('#gwSide .navgrp a', { hasText: t }).first().click();
  try {
    await p.goto(B + 'overview/'); await p.click('#gwFs'); await is('the button does not turn it on', 'overview/', true, 0);
    await go('Stock summary'); await is('ends when another page opens', 'summary/', true, 1); await go('Returns'); await is('ends at the second page', 'returns/', true, 1);
    await p.goBack(); await is('Back does not open the page before', 'summary/', true, 1); await p.goBack(); await is('Back does not open the first page', 'overview/', true, 0);
    await go('Returns'); await is('does not go on after Back', 'returns/', true, 1); await cur().click('#gwFs'); await is('the button does not end it', 'returns/', false, 1); await go('Stock summary'); await is('no normal page after it', 'summary/', false, 0);
  } catch (e) { F(`Full screen: ${e.message.split('\n')[0]}`); }
  await c.close();
}
// Priority on Smartphones and Feature phones: the buttons add up, and HP leaves only HP items in the stock, the sales and the lists
async function prio(u, cat) {
  const c = await browser.newContext({ viewport: { width: 1500, height: 900 }, timezoneId: 'Asia/Kolkata' }), p = await c.newPage(); p.on('pageerror', e => F(`Priority ${u}: ${e.message}`)); await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  try {
    await p.goto(B + u); await p.waitForFunction(() => document.querySelectorAll('#prioBar .pchip').length > 3 && AN.hist && STATE.models, null, { timeout: 30000 });
    const r = await p.evaluate(async cat => {
      const num = e => +e.innerText.replace(/\D/g, ''), chip = k => +document.querySelector(`#prioBar .pchip[onclick*="'${k}'"] i`).textContent.replace(/,/g, '').match(/\d+/)[0], all = chip(''), sum = ['HP', 'MP', 'LP', 'OTHER'].reduce((a, k) => a + (document.querySelector(`#prioBar .pchip[onclick*="'${k}'"]`) ? chip(k) : 0), 0);
      const list = Papa.parse(await (await fetch(CAT.dir + 'data/overview.csv')).text(), { header: true }).data.filter(x => x.CAT === cat), hp = new Set(list.filter(x => x.PRIORITY === 'HP').map(x => x['Item Code']));
      const t0 = num(document.getElementById('hTotal')); setPrio('HP'); const t1 = num(document.getElementById('hTotal')), codes = STATE.allRows.flatMap(x => x.items.map(i => i.code)), ev = realEv([], Date.now() - 20 * 864e5, Date.now(), AN.hist).ev.map(e => e.code);
      setPrio(''); return { all, sum, t0, t1, hp: chip('HP'), n: codes.length, other: codes.filter(x => !hp.has(x)).length, sold: ev.length, soldOther: ev.filter(x => !hp.has(x)).length, back: num(document.getElementById('hTotal')) }; }, cat);
    if (r.all !== r.sum || r.all !== r.t0 || r.t1 !== r.hp || r.back !== r.t0 || !r.n || r.other || !r.sold || r.soldOther) F(`Priority ${u}: ${JSON.stringify(r)}`);
  } catch (e) { F(`Priority ${u}: ${e.message.split('\n')[0]}`); }
  await c.close();
}
// Reorder: the pressed button above the list is the green one, its number is the number of models shown, and "low only" has nothing above the limit
async function rdButtons() {
  const c = await browser.newContext({ viewport: { width: 1500, height: 900 }, timezoneId: 'Asia/Kolkata' }), p = await c.newPage(); p.on('pageerror', e => F(`Reorder buttons: ${e.message}`)); await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  try {
    await p.goto(B + 'reorder/'); await p.waitForFunction(() => /\d/.test((document.querySelector('#rdGrp button b') || {}).textContent || ''), null, { timeout: 30000 });
    const r = await p.evaluate(() => Object.keys(RDGRP).reverse().map((g, i, K) => { const q = () => [...document.querySelectorAll('#rdGrp button')], x = K.length - 1 - i; q()[x].click(); const L = HX.L0.filter(m => !m.done && fltOk(m, FLT.rd));
      const lit = q().map((b, j) => b.classList.contains('on') ? j : -1).filter(j => j >= 0).join(), n = +q()[x].querySelector('b').textContent.replace(/,/g, ''); return lit !== String(x) ? `${q()[x].innerText.split('\n')[0]} pressed, lit: ${lit}` : n !== L.length ? `${g} says ${n}, shows ${L.length}` : g === 'lo' && L.some(m => m.free > gwLowLim(m.cat)) ? 'low only has a model above the limit' : ''; }).filter(Boolean));
    r.forEach(t => F(`Reorder buttons: ${t}`));
  } catch (e) { F(`Reorder buttons: ${e.message.split('\n')[0]}`); }
  await c.close();
}
if (PAGES.includes('?sp')) await prio('?sp', 'SP');
if (PAGES.includes('reorder/')) await rdButtons();
if (PAGES.includes('featurephone/')) await prio('featurephone/', 'FP');
if (PAGES.includes('overview/')) await fullscreen();
if (PAGES.includes('simple/')) await simple();
if (PAGES.includes('itemlist/')) await convert();
if (PAGES.includes('search/')) await quick();
if (PAGES.includes('analysis/')) await lost();
const Q = PAGES.flatMap(u => [[u, false], [u, true], [u, 'side']]), work = async () => { for (let x; (x = Q.shift());) await (x[1] === 'side' ? side(x[0]) : one(...x)); };
await Promise.all(Array.from({ length: 5 }, work)); await browser.close(); srv.close();
console.log(`${PAGES.length} pages, ${n.menu} menu clicks, ${n.bar} buttons, ${n.tab} tabs, ${n.side} side menu links: ${bad.length ? bad.length + ' FAILED' : 'ALL OK'}`);
process.exit(bad.length ? 1 : 0);
