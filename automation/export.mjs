// Downloads both stock files at the same time:
//   1. products-export from ecommerce.gowelmart.com  -> data/products-export.csv
//   2. 3320 Item List from GoAct                     -> data/item-list.csv (phones only, no prices)
// If one site fails, the other file is still saved and the old copy of the failed one is kept.
// GitHub Secrets used: GWM_EMAIL, GWM_PASSWORD, GOACT_USERNAME, GOACT_PASSWORD
import { chromium } from 'playwright';
import fs from 'node:fs';

const SHOP = 'https://ecommerce.gowelmart.com';
const GOACT = 'https://1537010.true-order.com/WebReporter';
const SYNCS = ['Product Sync', 'Stock Sync'];
const SYNC_WAIT_MS = 90000;             // let syncs finish before exporting
const EXPORT_TIMEOUT_MS = 15 * 60000;
const META = 'data/last-sync.json';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const logger = tag => (...a) => console.log(new Date().toISOString(), `[${tag}]`, ...a);

// Open a page; the sites are sometimes very slow, so retry up to 4 times.
async function go(page, url, waitFor, log) {
  for (let i = 1; i <= 4; i++) {
    try {
      await page.goto(url, { waitUntil: 'commit', timeout: 60000 });
      await page.locator(waitFor).first().waitFor({ state: 'visible', timeout: 60000 });
      await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
      await sleep(2000);
      return;
    } catch (e) {
      log(`page load failed (try ${i}/4): ${url}`);
      if (i === 4) throw e;
      await sleep(15000 * i);
    }
  }
}

/* ------------------------- 1. products-export ------------------------- */

async function openBell(page) {
  const byName = page.locator('main button[aria-label*="otification" i], header button[aria-label*="otification" i], button[title*="otification" i]');
  if (await byName.count()) return byName.first().click();
  const role = page.getByRole('button', { name: /notifications/i });
  if (await role.count()) return role.last().click();
  // fallback: right-most small button near the top of the page
  const btn = await page.evaluateHandle(() => {
    const bs = [...document.querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); return r.top < 80 && r.width < 60 && r.width > 0; });
    return bs.sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right)[0];
  });
  await btn.asElement().click();
}

async function exportProducts(page, log) {
  log('login');
  await go(page, `${SHOP}/login`, 'input[type=password]', log);
  await page.locator('input[type=email], input[name=email], input[name=username]').first().fill(process.env.GWM_EMAIL);
  await page.locator('input[type=password]').first().fill(process.env.GWM_PASSWORD);
  await page.locator('button[type=submit], button:has-text("Login"), button:has-text("Sign in"), button:has-text("Continue")').first().click();
  await page.waitForURL(u => !u.pathname.startsWith('/login'), { timeout: 60000 });

  for (const name of SYNCS) {
    log('sync:', name);
    await go(page, `${SHOP}/sync-history`, 'button', log);
    await page.getByRole('button', { name: /^Sync$/ }).click();
    await page.getByText(name, { exact: true }).click();
    await sleep(3000);
  }
  log(`waiting ${SYNC_WAIT_MS / 1000}s for syncs`);
  await sleep(SYNC_WAIT_MS);

  const startedAt = Date.now();
  log('export');
  await go(page, `${SHOP}/report/products`, 'button', log);
  await page.getByRole('button', { name: /^Export$/ }).first().click();   // opens the drawer
  await sleep(1500);
  await page.getByRole('button', { name: /^Export$/ }).last().click();    // confirm inside the drawer
  await sleep(3000);

  const deadline = Date.now() + EXPORT_TIMEOUT_MS;
  while (Date.now() < deadline) {
    await sleep(20000);
    await go(page, `${SHOP}/report/products`, 'button', log);
    await openBell(page);
    await sleep(3000);
    const text = await page.evaluate(() => document.body.innerText);
    const names = [...new Set(text.match(/\d{13}-products-export\.csv/g) || [])];
    const fresh = names.map(s => ({ s, ts: Number(s.slice(0, 13)) }))
      .filter(x => x.ts >= startedAt - 120000).sort((a, b) => b.ts - a.ts)[0];
    if (!fresh) { log('not ready yet'); continue; }
    log('found', fresh.s);
    const row = page.getByText(fresh.s).last().locator('xpath=ancestor::*[.//button or .//a[@href]][1]');
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), row.locator('button, a[href]').last().click()]);
    const text2 = fs.readFileSync(await dl.path(), 'utf8');
    const rows = text2.split(/\r?\n/).filter(Boolean).length - 1;
    if (rows < 1 || !/available_quantity/i.test(text2.slice(0, 2000))) throw new Error('Downloaded products file looks wrong');
    fs.writeFileSync('data/products-export.csv', text2);
    log(`saved (${rows} rows)`);
    return { rows };
  }
  throw new Error('Export did not appear in Notifications in time');
}

/* ------------------------- 2. 3320 Item List -------------------------- */

//<pure>
function parseCsv(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

// The repo is public: keep only smartphones and only the columns the report uses (no prices or costs).
function slimItemList(text) {
  const KEEP = ['TYPE OF MATERIAL', 'TYPE OF MOBILE', 'Item Code', 'Item Name', 'Total Stock', 'COLOUR'];
  const norm = s => String(s || '').trim().toLowerCase();
  const rows = parseCsv(text);
  const h = rows.findIndex(r => r.some(c => norm(c) === 'item code'));
  if (h < 0) throw new Error('Item Code column not found in the 3320 file');
  const idx = KEEP.map(k => rows[h].findIndex(c => norm(c) === norm(k)));
  idx.forEach((v, i) => { if (v < 0) throw new Error(`Column "${KEEP[i]}" not found in the 3320 file`); });
  const items = rows.slice(h + 1).filter(r => norm(r[idx[2]]));
  const phones = items.filter(r => norm(r[idx[0]]) === 'm-smartphone' && norm(r[idx[1]]) === 'm-smartphone');
  const q = s => /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  const csv = [KEEP, ...phones.map(r => idx.map(i => r[i] || ''))].map(r => r.map(q).join(',')).join('\n') + '\n';
  return { csv, total: items.length, phones: phones.length };
}

// Runs inside the page: the "Export" icon in the dark left strip
function findExportIcon() {
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.left < 60 && r.right < 90 && r.top > 60 ? r : null; };
  const els = [...document.querySelectorAll('a,button,li,i,span,div,img,svg')].filter(vis);
  const attr = e => ['title', 'aria-label', 'data-original-title', 'data-title', 'uib-tooltip', 'tooltip', 'ng-click', 'id', 'class', 'href', 'src']
    .map(a => e.getAttribute(a) || '').join(' ');
  const named = els.filter(e => /export/i.test(attr(e)));
  if (named.length) return named[named.length - 1];
  // fallback by position: filter, settings, link, star, EXPORT
  const icons = [];
  els.filter(e => !e.children.length && vis(e).width <= 45 && vis(e).height <= 45 && !/^\d+$/.test((e.textContent || '').trim()))
    .sort((a, b) => vis(a).top - vis(b).top)
    .forEach(e => { const t = vis(e).top; if (!icons.length || t - vis(icons[icons.length - 1]).top > 15) icons.push(e); });
  return icons[4] || null;
}

// Runs inside the page: the "Export" button on the same line as "Export as csv"
function findCsvButton() {
  const box = e => e.getBoundingClientRect();
  const mid = e => box(e).top + box(e).height / 2;
  const txt = e => (e.value || e.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const seen = [...document.querySelectorAll('body *')].filter(e => box(e).width > 0 && box(e).height > 0);
  const label = seen.filter(e => e.textContent.replace(/\s+/g, ' ').trim().toLowerCase() === 'export as csv').pop();
  if (!label) return null;
  return seen.filter(e => txt(e) === 'export' && Math.abs(mid(e) - mid(label)) < 18 && box(e).left > box(label).left)
    .sort((a, b) => box(a).width - box(b).width)[0] || null;
}
//</pure>

async function exportItemList(page, log) {
  const { GOACT_USERNAME: user, GOACT_PASSWORD: pass } = process.env;
  if (!user || !pass) throw new Error('Add the GOACT_USERNAME and GOACT_PASSWORD secrets on GitHub');

  log('login');
  await go(page, `${GOACT}/index.do`, 'input[name=uname]', log);
  // One attempt only, and never past a captcha, so the account cannot get locked.
  const captcha = page.locator('input[name=j_captcha]:visible, #ImgCaptcha:visible');
  if (await captcha.count()) throw new Error('GoAct is asking for a captcha - log in once by hand, then run again');
  await page.locator('input[name=uname]').fill(user);
  await page.locator('input[name=j_password]').fill(pass);
  await page.locator('input[type=button][value=Login]').click();
  await page.waitForFunction(() => document.readyState === 'complete' && document.body && document.body.children.length > 0
    && !document.querySelector('input[name=j_password]'), null, { timeout: 60000 })
    .catch(async () => {
      if (await captcha.count()) throw new Error('GoAct is asking for a captcha - log in once by hand, then run again');
      throw new Error('GoAct login did not work - check GOACT_USERNAME and GOACT_PASSWORD');
    });
  await sleep(3000);

  log('open report 3320');
  await page.goto(`${GOACT}/gfc/index.html#/reports/3320?reportName=Item%20List&uiVersion=2`, { waitUntil: 'commit', timeout: 60000 });
  const total = await (await page.waitForFunction(() => {
    const m = document.body && document.body.innerText.match(/Total:\s*([\d,]+)\s*Record/i);
    return m ? Number(m[1].replace(/,/g, '')) : 0;
  }, null, { timeout: 180000 })).jsonValue();
  log(`report shows ${total} items`);
  await sleep(3000);

  log('export csv');
  let btn = (await page.evaluateHandle(findCsvButton)).asElement();
  if (!btn) {
    const icon = (await page.evaluateHandle(findExportIcon)).asElement();
    if (icon) await icon.click();
    for (let i = 0; i < 10 && !btn; i++) { await sleep(1000); btn = (await page.evaluateHandle(findCsvButton)).asElement(); }
  }
  if (!btn) {
    // Only the icon strip is logged, never report contents: logs of a public repo are public.
    const strip = await page.evaluate(() => [...document.querySelectorAll('a,button,li,i,img')]
      .filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.left < 60 && r.right < 90; })
      .slice(0, 40).map(e => `${e.tagName} class="${e.className}" title="${e.title}" id="${e.id}"`));
    log('left icons:\n' + strip.join('\n'));
    throw new Error('Could not open the GoAct Export panel');
  }
  // The file can come from this tab or from a popup, so listen on both.
  const download = new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('GoAct did not send the CSV in time')), 5 * 60000);
    const got = d => { clearTimeout(t); res(d); };
    page.on('download', got);
    page.context().on('page', p => p.on('download', got));
  });
  const [dl] = await Promise.all([download, btn.click()]);
  const out = slimItemList(fs.readFileSync(await dl.path(), 'utf8'));
  if (out.total < total) throw new Error(`GoAct file is incomplete: ${out.total} of ${total} items`);
  if (!out.phones) throw new Error('No smartphones found in the 3320 file');
  fs.writeFileSync('data/item-list.csv', out.csv);
  log(`saved (${out.phones} phones out of ${out.total} items)`);
  return { rows: out.phones };
}

/* ------------------------- run both together -------------------------- */

fs.mkdirSync('data', { recursive: true });
const browser = await chromium.launch();

async function run(tag, fn, shotOnError) {
  const log = logger(tag);
  const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1600, height: 1000 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    locale: 'en-IN', timezoneId: 'Asia/Kolkata' });
  const page = await ctx.newPage();
  try {
    const r = await fn(page, log);
    return { ok: true, syncedAt: new Date().toISOString(), rows: r.rows };
  } catch (e) {
    log('FAILED:', e.message);
    if (shotOnError) await page.screenshot({ path: `debug-${tag}.png`, mask: [page.locator('input')] }).catch(() => {});
    return { ok: false };
  } finally {
    await ctx.close().catch(() => {});
  }
}

const [products, items] = await Promise.all([
  run('products', exportProducts, true),
  run('itemlist', exportItemList, false),   // no screenshots: that page shows purchase prices
]);
await browser.close();

let old = {};
try { old = JSON.parse(fs.readFileSync(META, 'utf8')); } catch {}
const keep = (now, before) => now.ok ? { syncedAt: now.syncedAt, rows: now.rows, ok: true } : (before ? { ...before, ok: false } : null);
const oldProducts = old.products || (old.syncedAt ? { syncedAt: old.syncedAt, rows: old.rows } : null);
fs.writeFileSync(META, JSON.stringify({
  ranAt: new Date().toISOString(),
  products: keep(products, oldProducts),
  items: keep(items, old.items),
}, null, 2));

console.log(`products-export: ${products.ok ? 'OK' : 'FAILED'} | item list: ${items.ok ? 'OK' : 'FAILED'}`);
if (!products.ok || !items.ok) process.exitCode = 1;
