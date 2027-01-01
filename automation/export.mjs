// Downloads both stock files at the same time:
//   1. products-export from ecommerce.gowelmart.com  -> data/products-export.csv
//   2. 3320 Item List from GoAct                     -> data/item-list.csv (phones only, no prices)
//   3. at the end of the day: 3112 Sales Detail (today) -> data/sales-actual.json (item code + units sold per day only)
// If one site fails, the other file is still saved and the old copy of the failed one is kept.
// GitHub Secrets used: GWM_EMAIL, GWM_PASSWORD, GOACT_USERNAME, GOACT_PASSWORD
import { loadReturns, saveReturns, noteReturns, badDay } from './returns.mjs';
import { itemsFromReport, imeisFromReport, imeiLines, purchasesFromReport, purchaseDays, returnsFromReport, purchasePost, nextSync } from './purchases.mjs';
import { makeSteps } from './progress.mjs';
import { take, stash } from './purprv.mjs'; import { SHEET_URL } from './sheet-url.mjs';
import { OUT as MOUT, span as monthSpan, STATE as MSTATE } from './month-check.mjs';
import { shape, openingFromReport, mergeOpening, openingRanges } from './opening.mjs';   // 3332
import { chromium } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import zlib from 'node:zlib';
import { readMap, catOfMap, accGrpMap, accNamed, mapKey, MAIN_NAMES } from './catmap.mjs';

const SHOP = 'https://ecommerce.gowelmart.com';
const GOACT = 'https://1537010.true-order.com/WebReporter';
const SYNCS = ['Product Sync', 'Bill Orders Sync', 'Canceled Orders Sync', 'Stock Sync'];   // billed + cancelled orders first (they release booked stock), then stock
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
      await page.goto('about:blank').catch(() => {});   // drop the stuck load, like closing the error before trying again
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

// Opens Notifications and returns the products-export file names listed there
async function listExports(page, log) {
  await go(page, `${SHOP}/report/products`, 'button', log);
  await openBell(page);
  await sleep(3000);
  const text = await page.evaluate(() => document.body.innerText);
  return [...new Set(text.match(/\d{13}-products-export\.csv/g) || [])];
}

async function shopLogin(page, log) {
  log('login');
  await go(page, `${SHOP}/login`, 'input[type=password]', log);
  await page.locator('input[type=email], input[name=email], input[name=username]').first().fill(process.env.GWM_EMAIL);
  await page.locator('input[type=password]').first().fill(process.env.GWM_PASSWORD);
  await page.locator('button[type=submit], button:has-text("Login"), button:has-text("Sign in"), button:has-text("Continue")').first().click();
  await page.waitForURL(u => !u.pathname.startsWith('/login'), { timeout: 60000 });
}
async function exportProducts(page, log) {
  await shopLogin(page, log);

  for (const name of SYNCS) {
    log('sync:', name);
    await go(page, `${SHOP}/sync-history`, 'button', log);
    await page.getByRole('button', { name: /^Sync$/ }).click();
    await page.getByText(name, { exact: true }).click();
    await sleep(3000);
  }
  log(`waiting ${SYNC_WAIT_MS / 1000}s for syncs`);
  await sleep(SYNC_WAIT_MS);

  // Remember what is already listed, so only the file made by this export is accepted
  const before = await listExports(page, log);
  const newest = Math.max(0, ...before.map(s => Number(s.slice(0, 13))));
  log(`${before.length} older export(s) listed, these are ignored`);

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
    const names = await listExports(page, log);
    const fresh = names.map(s => ({ s, ts: Number(s.slice(0, 13)) }))
      .filter(x => !before.includes(x.s) && x.ts > newest && x.ts >= startedAt - 120000)
      .sort((a, b) => b.ts - a.ts)[0];
    if (!fresh) { log('not ready yet'); continue; }
    log('found', fresh.s);
    const row = page.getByText(fresh.s).last().locator('xpath=ancestor::*[.//button or .//a[@href]][1]');
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), row.locator('button, a[href]').last().click()]);
    const text2 = fs.readFileSync(await dl.path(), 'utf8');
    const rows = text2.split(/\r?\n/).filter(Boolean).length - 1;
    if (rows < 1 || !/available_quantity/i.test(text2.slice(0, 2000))) throw new Error('Downloaded products file looks wrong');
    lowCheck('products', rows);
    fs.writeFileSync('data/products-export.csv', slimProducts(text2));   // only the columns the site and the Sheet use (no image links / descriptions): ~85% smaller
    log(`saved (${rows} rows)`);
    return { rows };
  }
  throw new Error('Export did not appear in Notifications in time');
}

/* ------------------------- 2. 3320 Item List -------------------------- */

//<pure>
// A file that downloads fine but suddenly holds far fewer rows than the last good one (under 70%) is not trusted: it counts as a
// failed try, so the last good copy of THAT file stays and the other files are still updated. The same smaller size 3 tries in a row = real, taken.
function shrunk(before, now) {
  const b = before || {}, was = Number(b.all || b.rows) || 0;
  if (was < 300 || now >= was * 0.7) return null;
  const same = b.low && Math.abs(b.low - now) <= Math.max(3, b.low * 0.02), n = same ? (b.lowN || 1) + 1 : 1;
  return n >= 3 ? null : { low: now, lowN: n };
}
function lowCheck(part, now) {
  let b = null; try { b = JSON.parse(fs.readFileSync(META, 'utf8'))[part]; } catch {}
  const x = shrunk(b, now); if (x) throw Object.assign(new Error(`only ${now} rows, the last good file had ${b.all || b.rows} - not used, the older copy stays`), { low: x });
}
const PRODUCT_COLS = ['sku', 'variant_name', 'product_name', 'status', 'stocked_quantity', 'reserved_quantity', 'available_quantity', 'price_in_inr'];
function slimProducts(text) {
  try {
    const rows = parseCsv(text), h = (rows[0] || []).map(c => String(c).trim().toLowerCase()), ix = PRODUCT_COLS.map(c => h.indexOf(c)).filter(i => i >= 0);
    if (h.indexOf('sku') < 0 || h.indexOf('available_quantity') < 0) return text;          // unexpected file: keep it as it is
    const q = v => { v = String(v ?? ''); return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
    return rows.filter(r => r.length > 1 || (r[0] || '').trim()).map(r => ix.map(i => q(r[i])).join(',')).join('\n') + '\n';
  } catch { return text; }
}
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

// The repo is public: keep only phones and only the columns the report uses (no prices or costs).
// 3112 Sales Detail -> { 'YYYY-MM-DD': { code: units } }. Only code, date and quantity are kept (no prices, bills or customers).
const DETAIL_COLS = ['Bill Date', 'Bill End Time', 'Bill No', 'GST Bill No', 'Item Code', 'Item Name', 'BRAND', 'TYPE OF MOBILE', 'TYPE OF MATERIAL', 'BUSINESS TYPE', 'PRIORITY',
  'MODEL', 'COLOUR', 'SPECIFICATION', 'Barcode Value', 'MRP', 'Customer Name', 'Cust Name (During Billing)', 'Customer Category', 'Customer GST No', 'Bill Remarks',
  'Item Rate', 'Sold Qty', 'Item Gross', 'Item Discount Amount', 'Bill Discount Amount', 'Item Amount Before GST', 'GST %', 'CGST Amount', 'SGST _UGST Amount', 'IGST Amount', 'GST Amount',
  'Item Net Amount', 'Purchase Price', 'Landing Cost', 'Margin', 'Actual Selling Price', 'Rate Inclusive Tax', 'Distributor Name', 'Distributor GST No', 'Inward Transaction No', 'Inward Transaction Date',
  'SalesMan Name', 'User Name', 'Manufacturer Name', 'HSN_SAC Code', 'Units', 'IMEI NO 1', 'IMEI NO 2'];   // IMEI: owner asked (private Sheet files only, never the repo)
// PRV upload: the private Sheet keeps these lines (hidden tab SALES DETAIL). Needs the GitHub secret SALES_UPLOAD_KEY; without it nothing is sent.
async function sheetPost(body) {
  const r = await fetch(SHEET_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...body, key: process.env.SALES_UPLOAD_KEY }), redirect: 'follow', signal: AbortSignal.timeout(120000) });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { throw new Error(`Sheet answered ${r.status}: ${t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 120)}`); }
  if (!j.ok) throw new Error(`Sheet said: ${j.error}`); return j;
}
// Auto EMI upload live progress for the EMI page (text only, never IMEIs); never holds up the sync for more than 8 s
const RUN_START = new Date().toISOString();
let STEP_DONE = false, EMI_NOTE = '';
function emiStep(n, s, x = {}) {
  if (!process.env.SALES_UPLOAD_KEY) return Promise.resolve();
  if (x.done) STEP_DONE = true;
  return Promise.race([sheetPost({ action: 'emistep', n, s: noNums(s), run: process.env.GITHUB_RUN_ID || '', start: RUN_START, ...x }).catch(() => {}), sleep(8000)]);
}
async function sendDetail(D, log) {   // D = { day: { h, r } } - only counts are logged, never the lines
  if (!process.env.SALES_UPLOAD_KEY) { log('PRV sales detail: no SALES_UPLOAD_KEY secret - not sent'); return null; }
  const ds = Object.keys(D).sort(); if (!ds.length) return null;
  try { const j = await sheetPost({ action: 'salesdetail', days: D, v: 2 }); log(`PRV sales detail sent to the Sheet: ${ds.join(', ')} (${ds.reduce((s, d) => s + D[d].r.length, 0)} lines); the Sheet holds ${j.days.length} day(s)`); return { days: j.days, v2: j.v2 || null }; }
  catch (e) { log(`PRV sales detail NOT sent (the rest of the sync is fine): ${e.message}`); return null; }
}
function salesFromReport(text) {
  const rows = parseCsv(text).filter(r => r.some(c => String(c).trim() !== ''));
  const hi = rows.findIndex(r => r.some(c => /^item\s*code$/i.test(String(c).trim())));
  if (hi < 0) throw new Error('3112 file has no Item Code column');
  const h = rows[hi].map(c => String(c).trim()), find = re => h.findIndex(c => re.test(c));
  const ci = find(/^item\s*code$/i), di = find(/^bill\s*date$/i), qi = find(/^(sale(s)?\s*)?(qty|quantity)$|^(net\s*)?(qty|quantity)$|^sold\s*qty$/i);
  const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  const day = v => { const iso = String(v).trim().match(/^(\d{4})-(\d{2})-(\d{2})/); if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
    const m = String(v).trim().match(/^(\d{1,2})[-\/ ]([A-Za-z]{3})[A-Za-z]*[-\/ ](\d{4})/); if (m && MON[m[2].toLowerCase()] !== undefined) return `${m[3]}-${String(MON[m[2].toLowerCase()] + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    const n = String(v).trim().match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/); return n ? `${n[3]}-${n[2].padStart(2, '0')}-${n[1].padStart(2, '0')}` : ''; };
  const out = {}, names = {}, vals = {}, fp = {}, fpv = {}, one = {}, big = {}; let lines = 0, units = 0;   // big: most units of an item on one bill (units only, no bill number) - for the Returns page
  // PRV: the full sale line for the private Sheet files (customer, cost, margin, IMEI) - never written to the repo.
  const dIdx = DETAIL_COLS.map(c => h.findIndex(x => x.toLowerCase().replace(/\s+/g, ' ').trim() === c.toLowerCase())), dHeads = DETAIL_COLS.filter((c, i) => dIdx[i] >= 0), detail = {};
  const ni = find(/^item\s*name$/i), coi = find(/^colou?r$/i), mi = find(/^model$/i), ti = find(/^type\s*of\s*material$/i), pi = find(/^priority$/i), ai = find(/^item\s*net\s*amount$/i), cci = find(/^customer\s*category$/i), bni = find(/^bill\s*no$/i);
  const g = (r, i) => i >= 0 ? String(r[i] || '').trim() : '';
  rows.slice(hi + 1).forEach(r => {
    const code = String(r[ci] || '').trim(); if (!/^\d+$/.test(code)) return;             // skips NetTotal / blank rows
    lines++;
    names[code] = [g(r, ni), g(r, coi), g(r, mi), g(r, ti), g(r, pi)];                   // name, colour, model, type, priority - no prices
    const d = di >= 0 ? day(r[di]) : ''; if (!d) return;
    (detail[d] = detail[d] || []).push(dIdx.filter(i => i >= 0).map(i => String(r[i] == null ? '' : r[i]).trim()));
    const q = qi >= 0 ? Number(String(r[qi]).replace(/,/g, '')) : 1; if (!isFinite(q) || !q) return;   // no Qty column = one unit per line
    (out[d] = out[d] || {})[code] = (out[d][code] || 0) + q; units += q;
    if (bni >= 0 && g(r, bni)) { const k = d + '|' + g(r, bni) + '|' + code; one[k] = (one[k] || 0) + q; if (one[k] > 1 && one[k] > ((big[d] || {})[code] || 0)) (big[d] = big[d] || {})[code] = one[k]; }
    const a = ai >= 0 ? Number(String(r[ai]).replace(/,/g, '')) : NaN;
    if (isFinite(a)) (vals[d] = vals[d] || {})[code] = Math.round(((vals[d][code] || 0) + a) * 100) / 100;
    if (cci >= 0 && /factory\s*price/i.test(g(r, cci))) {   // billed to our own Factory Price store (a transfer) - quantity + amount only, no customer details
      (fp[d] = fp[d] || {})[code] = (fp[d][code] || 0) + q;
      if (isFinite(a)) (fpv[d] = fpv[d] || {})[code] = Math.round(((fpv[d][code] || 0) + a) * 100) / 100; }   // billed amount (Item Net Amount, incl. GST) - asked for by the owner
  });
  // "DATE : from 01-Dec-2026 17-Dec-2026" = the days this file covers; a covered day with no sales is still a checked day (0 sold)
  const rg = String(text).match(/DATE\s*:\s*from\s+([0-9A-Za-z\-\/]+)\s+(?:to\s+)?([0-9A-Za-z\-\/]+)/i);
  let from = rg ? day(rg[1]) : '', to = rg ? day(rg[2]) : '';
  if (from && to && from <= to) for (let t = Date.parse(from + 'T00:00:00Z'); t <= Date.parse(to + 'T00:00:00Z'); t += 864e5) { const k = new Date(t).toISOString().slice(0, 10); out[k] = out[k] || {}; }
  else from = to = '';
  Object.keys(out).forEach(k => { detail[k] = detail[k] || []; });   // a checked day with no sales is still sent (0 lines)
  return { detail, dHeads, days: out, lines, units, qtyCol: qi >= 0 ? h[qi] : '', heads: h.filter(Boolean), from, to, names, vals, fp, fpv, big, hasVals: ai >= 0, hasFp: cci >= 0 };
}
// data/categories.json: every category pair GoAct has, and which ones are new since the check started (the site shows a notice for them)
function newCats(types, log) {
  const F = 'data/categories.json', now = new Date().toISOString();
  let old = null; try { old = JSON.parse(fs.readFileSync(F, 'utf8')); } catch {}
  const first = !old || !old.seen, seen = first ? {} : old.seen;
  const none = t => !t.mat && !t.mob;   // no category at all in GoAct = Others on the reports, nothing to place
  const where = t => none(t) ? 'Others' : t.cat === '' ? 'not on any page' : t.odd ? 'Accessories page (All groups only - no group chip of its own)' :
    (MAIN_NAMES[t.cat] || (MAP.x[t.cat] && MAP.x[t.cat].n) || t.cat) + (t.web && t.web.g ? ' / ' + t.web.g : '');
  const list = Object.keys(types).sort().map(k => { const t = types[k]; if (!seen[k]) seen[k] = first ? 'start' : now;
    return { mat: t.mat, mob: t.mob, items: t.n, stock: Math.round(t.s), where: where(t), placed: none(t) || (t.cat !== '' && !t.odd), cat: t.cat, web: t.web, key: mapKey(t.mat, t.mob), first: seen[k] === 'start' ? '' : seen[k] }; });
  const fresh = list.filter(t => t.first && !t.placed);
  fresh.forEach(t => log(`NEW CATEGORY in GoAct: TYPE OF MOBILE "${t.mob}" (TYPE OF MATERIAL "${t.mat}") - ${t.items} item(s), ${t.stock} in stock - ${t.where}`));
  fs.writeFileSync(F, JSON.stringify({ at: now, start: first ? now : old.start, note: 'GoAct categories (TYPE OF MATERIAL | TYPE OF MOBILE). first = when a pair first appeared after the check started; placed = false means it has no proper place on the site yet', seen, types: list }));
  const wait = new Set(list.filter(t => !t.placed).map(t => t.key)).size;   // the menu shows Uncategorized only while something waits
  fs.writeFileSync('data/cat-map.js', 'window.GW_CATMAP=' + JSON.stringify({ ...JSON.parse(fs.readFileSync('data/cat-map.json', 'utf8')), wait }) + ';\n');
}
function slimItemList(text, productsText) {
  const KEEP = ['TYPE OF MATERIAL', 'TYPE OF MOBILE', 'Item Code', 'Item Name', 'Total Stock', 'COLOUR'];
  const norm = s => String(s || '').trim().toLowerCase();
  const rows = parseCsv(text);
  const h = rows.findIndex(r => r.some(c => norm(c) === 'item code'));
  if (h < 0) throw new Error('Item Code column not found in the 3320 file');
  const idx = KEEP.map(k => rows[h].findIndex(c => norm(c) === norm(k)));
  idx.forEach((v, i) => { if (v < 0) throw new Error(`Column "${KEEP[i]}" not found in the 3320 file`); });
  const items = rows.slice(h + 1).filter(r => norm(r[idx[2]]));
  const phones = items.filter(r => catOfMap(MAP, r[idx[0]], r[idx[1]]) === 'SP');
  // accessories (TYPE OF MOBILE = A-Accessories; old ones say EOL MODELS there, so they are left out)
  const mi = rows[h].findIndex(c => norm(c) === 'model');
  const pi = rows[h].findIndex(c => norm(c) === 'priority');
  // one category per item, by TYPE OF MOBILE (EOL MODELS only ever go to EOL)
  const catOf = r => catOfMap(MAP, r[idx[0]], r[idx[1]]);   // built-in rules + the website's own choices (automation/catmap.mjs)
  const accs = items.filter(r => catOf(r) === 'ACC');   // accessories, battery, IT utilities, mobile utilities, spares, storage, personal care
  const fpss = items.filter(r => catOf(r) === 'FPS'), eas = items.filter(r => catOf(r) === 'EA');
  const eols = items.filter(r => catOf(r) === 'EOL' && Number(String(r[idx[4]] || '0').replace(/,/g, '')) !== 0);   // EOL: only codes that still hold stock
  const fps = items.filter(r => catOf(r) === 'FP');   // no old (EOL) models
  const fpgs = items.filter(r => catOf(r) === 'FPG');   // Factory Price range (TYPE OF MOBILE = FACTORY PRICE)
  const q = s => /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  const toCsv = list => [KEEP, ...list.map(r => idx.map(i => r[i] || ''))].map(r => r.map(q).join(',')).join('\n') + '\n';
  const csv = toCsv(phones);   // smartphones: same columns as always (the Sheet reads this file)
    const accCsv = [[...KEEP, 'MODEL', 'PRIORITY'], ...accs.map(r => [...idx.map(i => r[i] || ''), mi < 0 ? '' : (r[mi] || ''), pi < 0 ? '' : (r[pi] || '')])].map(r => r.map(q).join(',')).join('\n') + '\n';
  const fpgCsv = [[...KEEP, 'MODEL', 'PRIORITY'], ...fpgs.map(r => [...idx.map(i => r[i] || ''), mi < 0 ? '' : (r[mi] || ''), pi < 0 ? '' : (r[pi] || '')])].map(r => r.map(q).join(',')).join('\n') + '\n';
  const xCsv = list => [[...KEEP, 'MODEL', 'PRIORITY'], ...list.map(r => [...idx.map(i => r[i] || ''), mi < 0 ? '' : (r[mi] || ''), pi < 0 ? '' : (r[pi] || '')])].map(r => r.map(q).join(',')).join('\n') + '\n';
  const fpCsv = xCsv(fps);   // feature phones: MODEL joins colours glued to the name
  // Overview page: every live (non-EOL) smartphone, feature phone and accessory (incl. storage + personal care) with brand + priority. Still no prices or costs.
  const bi = rows[h].findIndex(c => norm(c) === 'brand');
  const grp = r => { const c = catOf(r); return c === 'EOL' ? (Number(String(r[idx[4]] || '0').replace(/,/g, '')) !== 0 ? 'EOL' : '') : c; };   // EOL rows (with stock) are marked EOL - pages keep them separate
  const ovCsv = [['CAT', 'TYPE OF MOBILE', 'BRAND', 'PRIORITY', 'Item Code', 'Item Name', 'Total Stock', 'MODEL', 'COLOUR'],
    ...items.filter(grp).map(r => [grp(r), r[idx[1]] || '', bi < 0 ? '' : (r[bi] || ''), pi < 0 ? '' : (r[pi] || ''), r[idx[2]] || '', r[idx[3]] || '', r[idx[4]] || '', mi < 0 ? '' : (r[mi] || ''), r[idx[5]] || ''])]
    .map(r => r.map(q).join(',')).join('\n') + '\n';
  // stock value at purchase price (Overview): only totals per category / accessory group / priority - never a cost per item
  const ppi = rows[h].findIndex(c => norm(c) === 'purchase price'), lci = rows[h].findIndex(c => /landing/.test(norm(c)));   // "Landing Cost", "LANDING COST (INCL GST)", ...
  console.log(`3320 columns: ${rows[h].filter(Boolean).join(' | ')}`);   // names only - never values
  console.log(lci >= 0 ? `3320 has "${rows[h][lci]}" - stock value at landing cost saved too` : '3320 has no landing cost column - stock value at purchase price only');
  const free = {}; try { const pr = parseCsv(productsText || ''), ph = (pr[0] || []).map(norm), si = ph.indexOf('sku'), ai = ph.indexOf('available_quantity');
    if (si >= 0 && ai >= 0) pr.slice(1).forEach(r => { const a = Number(String(r[ai] || '').replace(/,/g, '')); if (r[si] && !isNaN(a)) free[String(r[si]).trim()] = a; }); } catch {}
  const accGrp = r => accGrpMap(MAP, r[idx[0]], r[idx[1]]);
  const val = {}; let noPrice = 0;
  if (ppi >= 0) items.forEach(r => { const c = grp(r); if (!c) return;   // EOL too (EOL rows here always hold stock) - the Overview keeps it apart from the total
    const tot = Math.max(0, Number(String(r[idx[4]] || '0').replace(/,/g, '')) || 0); if (!tot) return;
    const price = Number(String(r[ppi] || '0').replace(/,/g, '')) || 0, code = String(r[idx[2]] || '').trim();
    const f = free[code] === undefined || free[code] < 0 ? tot : Math.min(tot, free[code]);
    const pr = String(pi < 0 ? '' : r[pi] || '').trim().toUpperCase(), k = c + '|' + (c === 'ACC' ? accGrp(r) : '') + '|' + (['HP', 'MP', 'LP'].includes(pr) ? pr : 'OTHER');
    const x = val[k] || (val[k] = lci >= 0 ? [0, 0, 0, 0, 0, 0, 0] : [0, 0, 0, 0, 0]); x[0] += tot; x[1] += tot * price; x[2] += f; x[3] += f * price; if (!price) { x[4] += tot; noPrice += tot; }
    if (lci >= 0) { const lc = Number(String(r[lci] || '0').replace(/,/g, '')) || 0; x[5] += tot * (lc || price); if (!lc) x[6] += tot; } });   // no landing cost on a code: its purchase price is used
  Object.values(val).forEach(x => { x[1] = Math.round(x[1]); x[3] = Math.round(x[3]); if (x.length > 5) x[5] = Math.round(x[5]); });
  const valJson = ppi < 0 ? null : JSON.stringify({ at: new Date().toISOString(), note: 'stock value at Purchase Price (3320) - totals only: [units in hand, value in hand, units free to sell, value free to sell, units without a purchase price' + (lci >= 0 ? ', value in hand at landing cost, units without a landing cost]' : ']'), g: val });
  // every TYPE OF MATERIAL / TYPE OF MOBILE pair and where it goes on the site (so a new GoAct category is noticed)
  const types = {};
  items.forEach(r => { const mat = String(r[idx[0]] || '').trim().toUpperCase(), mob = String(r[idx[1]] || '').trim().toUpperCase(), c = catOf(r), mo = MAP.t[mapKey(mat, mob)];
    const k = mat + '|' + mob, t = types[k] || (types[k] = { mat, mob, cat: c, odd: c === 'ACC' && !accNamed(mob) && !(mo && mo.m === 'ACC'), web: mo ? { m: mo.m, g: mo.g || '' } : null, n: 0, s: 0 });
    t.n++; t.s += Math.max(0, Number(String(r[idx[4]] || '0').replace(/,/g, '')) || 0); });
  const custom = {}; Object.keys(MAP.x).forEach(k => { custom[k.toLowerCase()] = xCsv(items.filter(r => catOf(r) === k)); });
  const unc = xCsv(items.filter(r => { const c = catOf(r); return !c || (c === 'ACC' && !accNamed(r[idx[1]]) && !MAP.t[mapKey(r[idx[0]], r[idx[1]])]); }));   // Uncategorized page: not on any page, or on Accessories without a group
  return { types, custom, unc, valJson, csv, fpCsv, accCsv, fpgCsv, fpsCsv: xCsv(fpss), eaCsv: xCsv(eas), eolCsv: xCsv(eols), fpss: fpss.length, eas: eas.length, eols: eols.length, blank: items.filter(r => !catOf(r)).length, fpgs: fpgs.length, ovCsv, all: items.filter(grp).length, accs: accs.length, total: items.length, phones: phones.length, fps: fps.length };
}
//</pure>

// Is GoAct closed today? (owner, 25 Dec 2026) GO.ok = one of its reports opened in this run; GO.why = it could not be used at all:
// gateway (gateway error page), noopen (the login page did not open), login (login not accepted), captcha. A slow or incomplete report is neither.
const GO = { ok: false, why: '' };
const goErr = (why, msg) => { GO.why = why; return new Error(msg); };
const GATEWAY = /bad gateway|gateway time-?\s?out|gateway error|service (is )?(temporarily )?unavailable|\b(HTTP|error)\b[^0-9a-z]{0,4}50[234]\b|^\s*50[234]\b/i;
async function atGateway(page) {
  const t = [await page.title().catch(() => '')];
  for (const f of page.frames()) t.push((await f.locator('body').innerText({ timeout: 5000 }).catch(() => '')).slice(0, 600));
  return t.some(x => GATEWAY.test(x));
}
async function goactLogin(page, log) {
  const { GOACT_USERNAME: user, GOACT_PASSWORD: pass } = process.env;
  if (!user || !pass) throw new Error('Add the GOACT_USERNAME and GOACT_PASSWORD secrets on GitHub');

  log('login');
  try { await go(page, `${GOACT}/index.do`, 'input[name=uname]', log); }
  catch (e) { throw await atGateway(page) ? goErr('gateway', 'GoAct shows a gateway error - its server is off') : goErr('noopen', `GoAct did not open: ${String(e.message).split('\n')[0]}`); }
  // One attempt only, and never past a captcha, so the account cannot get locked.
  const captcha = page.locator('input[name=j_captcha]:visible, #ImgCaptcha:visible');
  if (await captcha.count()) throw goErr('captcha', 'GoAct is asking for a captcha - log in once by hand, then run again');
  await page.locator('input[name=uname]').fill(user);
  await page.locator('input[name=j_password]').fill(pass);
  await page.locator('input[type=button][value=Login]').click();
  await page.waitForFunction(() => document.readyState === 'complete' && document.body && document.body.children.length > 0
    && !document.querySelector('input[name=j_password]'), null, { timeout: 60000 })
    .catch(async () => {
      if (await captcha.count()) throw goErr('captcha', 'GoAct is asking for a captcha - log in once by hand, then run again');
      if (await atGateway(page)) throw goErr('gateway', 'GoAct shows a gateway error - its server is off');
      throw goErr('login', 'GoAct login did not work - check GOACT_USERNAME and GOACT_PASSWORD');
    });
  await sleep(3000);
  if (await atGateway(page)) throw goErr('gateway', 'GoAct shows a gateway error after the login - its server is off');
}
// "Sales report only" button: log in and download just today's 3112 (stock files stay as they are)
async function salesOnly(page, log) {
  await goactLogin(page, log);
  let sales; try { sales = { ok: true, ...(await exportSales(page, log)) }; } catch (e) { log('sales report 3112 FAILED:', e.message); sales = { ok: false, err: String(e.message || e).slice(0, 160) }; }
  return { skipped: true, sales };
}
// categories added on the website's Uncategorized page: kept on the Sheet, copied here (public: only category names)
let MAP = readMap();
async function loadCatMap(log) {
  try {
    const r = await fetch(SHEET_URL + '?action=catmap&t=' + Date.now(), { redirect: 'follow', signal: AbortSignal.timeout(30000) });
    const j = await r.json(); if (!j.ok || !j.map) throw new Error(j.error || 'no map');
    MAP = { t: j.map.t || {}, x: j.map.x || {} };
    const txt = JSON.stringify({ at: new Date().toISOString(), t: MAP.t, x: MAP.x });
    fs.writeFileSync('data/cat-map.json', txt);
    fs.writeFileSync('data/cat-map.js', 'window.GW_CATMAP=' + txt + ';\n');
    const n = Object.keys(MAP.t).length; if (n) log(`website categories: ${n} added type(s), ${Object.keys(MAP.x).length} new main categor${Object.keys(MAP.x).length === 1 ? 'y' : 'ies'}`);
  } catch (e) { log('website categories not read (the last copy is used):', e.message); MAP = readMap(); }
}
let RAW3320 = '';
async function exportItemList(page, log) {
  const pur = take();                                          // Purchase rep PRV: the purchases known before 3320 is read (automation/purprv.mjs)
  await goactLogin(page, log);

  log('open report 3320');
  const readAt = Date.now();
  await page.goto(`${GOACT}/gfc/index.html#/reports/3320?reportName=Item%20List&uiVersion=2`, { waitUntil: 'commit', timeout: 60000 });
  // The report sits in an iframe inside the GoAct page ("reprortFrame" is GoAct's own spelling).
  const report = page.frameLocator('#reprortFrame');
  let total = 0;
  for (const end = Date.now() + 180000; !total && Date.now() < end; await sleep(2000)) {
    const text = await report.locator('body').innerText({ timeout: 10000 }).catch(() => '');
    const m = text.match(/Total:\s*([\d,]+)\s*Record/i);
    if (m) total = Number(m[1].replace(/,/g, ''));
  }
  if (!total) {
    if (await atGateway(page)) throw goErr('gateway', 'GoAct shows a gateway error instead of report 3320 - its server is off');
    const frame = await page.locator('#reprortFrame').count();
    throw new Error(`Report 3320 did not load (report frame ${frame ? 'present' : 'missing'}, page ${new URL(page.url()).hash.split('?')[0] || '/'})`);
  }
  GO.ok = true;
  log(`report shows ${total} items`);

  log('export csv');
  await report.locator('li#export').click();
  const btn = report.locator('.sr-exportDiv').filter({ hasText: /export as csv/i }).locator('button.sr-export');
  await btn.waitFor({ state: 'visible', timeout: 30000 });
  // The file can come from this tab or from a popup, so listen on both.
  const download = new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('GoAct did not send the CSV in time')), 5 * 60000);
    const got = d => { clearTimeout(t); res(d); };
    page.on('download', got);
    page.context().on('page', p => p.on('download', got));
  });
  const [dl] = await Promise.all([download, btn.click()]);
  await loadCatMap(log);
  RAW3320 = fs.readFileSync(await dl.path(), 'utf8');   // only in memory: it holds the purchase prices
  const out = slimItemList(RAW3320, fs.existsSync('data/products-export.csv') ? fs.readFileSync('data/products-export.csv', 'utf8') : '');
  if (out.total < total) throw new Error(`GoAct file is incomplete: ${out.total} of ${total} items`);
  if (!out.phones) throw new Error('No smartphones found in the 3320 file');
  lowCheck('items', out.all);
  fs.writeFileSync('data/item-list.csv', out.csv);            // smartphones only (the Sheet reads this one)
  fs.writeFileSync('data/item-list-fp.csv', out.fpCsv);      // feature phones only
  fs.writeFileSync('data/item-list-acc.csv', out.accCsv);    // accessories only
  fs.writeFileSync('data/item-list-fpg.csv', out.fpgCsv);    // Factory Price only
  fs.writeFileSync('data/item-list-fps.csv', out.fpsCsv);    // FP Stock (our Factory Price store stock)
  fs.writeFileSync('data/item-list-ea.csv', out.eaCsv);      // Electronics & Appliances (tabs, TVs, electronics, home appliances)
  fs.writeFileSync('data/item-list-eol.csv', out.eolCsv);    // EOL models that still hold stock
  fs.writeFileSync('data/overview.csv', out.ovCsv);          // overview page (all groups)
  if (out.valJson) fs.writeFileSync('data/stock-value.json', out.valJson);   // stock value at purchase price, totals only (Overview)
  if (out.blank) log(`${out.blank} item(s) have no place on a page (no TYPE OF MOBILE: Others)`);
  fs.writeFileSync('data/item-list-unc.csv', out.unc);   // Uncategorized page
  for (const f of fs.readdirSync('data')) { const m = f.match(/^item-list-(c\d+)\.csv$/); if (m && !out.custom[m[1]]) fs.unlinkSync('data/' + f); }   // a new main category that was taken off again
  Object.keys(out.custom).forEach(k => fs.writeFileSync(`data/item-list-${k}.csv`, out.custom[k]));   // new main categories added on the website
  try { newCats(out.types, log); } catch (e) { log('category check failed:', e.message); }
  stash(pur, readAt, log);
  log(`saved (${out.phones} smartphones + ${out.fps} feature phones out of ${out.total} items)`);
  // end of the day (or SALES=1): today's real sales from report 3112, to correct the sales worked out from stock changes
  let sales = null;
  if (true) {                                                  // every sync downloads today's 3112 sales report
    try { sales = { ok: true, ...(await exportSales(page, log)) }; } catch (e) { log('sales report 3112 FAILED (stock files are still saved):', e.message); sales = { ok: false, err: String(e.message || e).slice(0, 160) }; }
  }
  return { sales, rows: out.phones, fp: out.fps, acc: out.accs, fpg: out.fpgs, fps: out.fpss, ea: out.eas, eol: out.eols, all: out.all, readAt: new Date(readAt).toISOString() };   // counts for each page's Sync status
}

const URL3112 = () => `${GOACT}/gfc/index.html#/reports/3112?reportName=Sales%20Detail%20-%20Categorywise&uiVersion=2`;
let last3112 = '';
async function waitTotal(report, ms, before = -2) {          // waits for 3112's "Total: N Record(s)" (and for it to change when before is given)
  let noRec = 0;
  for (const end = Date.now() + ms; Date.now() < end; await sleep(2000)) {
    const text = await report.locator('body').innerText({ timeout: 10000 }).catch(() => ''); last3112 = text;
    // the report ran but nobody was billed yet (early morning): GoAct shows "No Records Found!" instead of the table - that is 0 sale lines, not a failure.
    // The Main Filters panel text can stay on the page too, so "No Records Found" that holds for 40 s after Apply also counts as 0 (19 Dec: 9:35 AM sync failed on this).
    if (/3112\s*:\s*Sales Detail/i.test(text) && /No\s*Records\s*Found/i.test(text)) {
      if (!/Main\s*Filters/i.test(text) || (noRec && Date.now() - noRec >= 40000)) { if (before === -2 || before !== 0) return 0; continue; }
      if (!noRec) noRec = Date.now(); continue;
    }
    noRec = 0;
    if (!/Bill\s*(No|Date)/i.test(text)) continue;             // still the old 3320 page (it shows "Total:" too)
    const m = text.match(/Total:\s*([\d,]+)\s*Record/i);
    if (m) { const n = Number(m[1].replace(/,/g, '')); if (before === -2 || n !== before) return n; }
  }
  return -1;
}
async function export3112(page, report, total, log) {
  if (total <= 0) return { days: {}, lines: 0, units: 0, qtyCol: '', heads: [], from: '', to: '' };
  await report.locator('li#export').click();
  const btn = report.locator('.sr-exportDiv').filter({ hasText: /export as csv/i }).locator('button.sr-export');
  await btn.waitFor({ state: 'visible', timeout: 30000 });
  const download = new Promise((res2, rej) => {
    const t = setTimeout(() => rej(new Error('GoAct did not send the 3112 CSV in time')), 5 * 60000);
    const got = d => { clearTimeout(t); res2(d); };
    page.on('download', got); page.context().on('page', p => p.on('download', got));
  });
  const [dl] = await Promise.all([download, btn.click()]);
  const res = salesFromReport(fs.readFileSync(await dl.path(), 'utf8'));
  log(`3112 columns: ${res.heads.join(' | ')}`);
  log(`3112: ${res.lines} line(s), ${res.units} unit(s)${res.qtyCol ? ` (quantity column "${res.qtyCol}")` : ' (no quantity column - 1 unit per line)'}${res.from ? `, dates ${res.from} to ${res.to}` : ''}`);
  if (res.lines < total) throw new Error(`3112 file is incomplete: ${res.lines} of ${total} lines`);
  return res;
}
// Catch-up: opens Main Filters > Date > Bill Date calendar, clicks the start day (left calendar) and end day (right calendar),
// Apply, Apply, then exports. Only days of the current month (the calendars open on it); a short range so GoAct does not freeze.
async function setRange(report, from, to, log0, label = /^\s*Bill\s*Date\s*$/i, tag = '3112') {
  const log = m => log0(String(m).replace(/^3112/, tag));
  const vis = l => l.filter({ visible: true }).first();
  const shown = async l => await vis(l).isVisible().catch(() => false);
  const popup = () => report.getByText(/^\s*Start Date\s*$/i);
  const tryClick = async (l, why) => { if (await shown(l)) { await vis(l).click().catch(() => {}); await sleep(1500); const ok = await shown(popup()); log(`3112 calendar: clicked ${why} -> ${ok ? 'open' : 'not open'}`); return ok; } return false; };
  // the page opens on Main Filters with "Bill Date" and a calendar icon next to it
  const bd = report.getByText(label);
  const opened = await shown(popup())
    || (tag !== '3112' && await tryClick(bd.locator('xpath=../following-sibling::*[1]'), 'box after Bill Date'))
    || await tryClick(bd.locator('xpath=following-sibling::*[1]'), 'icon after Bill Date')
    || await tryClick(bd.locator('xpath=../*[self::i or self::img or self::span or self::button or self::a][last()]'), 'icon in Bill Date box')
    || await tryClick(bd.locator('xpath=../following-sibling::*[1]'), 'box after Bill Date')
    || await tryClick(bd.locator('xpath=../..').locator('i, img, [class*="calendar" i], [class*="date" i]'), 'icon near Bill Date')
    || await tryClick(report.locator('[class*="calendar" i], .fa-calendar, img[src*="calendar" i]'), 'calendar icon')
    || await tryClick(bd, 'Bill Date text');
  if (!opened) {
    const html = await vis(bd.locator('xpath=../..')).evaluate(e => e.outerHTML).catch(() => 'Bill Date not found');
    log('3112 calendar not found - near Bill Date: ' + html.replace(/\s+/g, ' ').slice(0, 900));
    throw new Error('could not open the Bill Date calendar');
  }
  const cals = report.locator('table').filter({ hasText: /Su\s*Mo\s*Tu/ }).filter({ visible: true });
  if (await cals.count() < 2) throw new Error('start/end calendars not found');
  const todayI = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), thisMon = todayI.slice(0, 7);
  if (from.slice(0, 7) === thisMon && to.slice(0, 7) === thisMon) {      // this month: click the days (the calendars open on it)
    const pick = async (cal, iso) => {                               // greyed 29/30 at top = last month, 1..10 at bottom = next month
      const d = Number(iso.slice(8)); const cells = cal.getByText(String(d), { exact: true });
      const n = await cells.count(); if (!n) throw new Error(`day ${d} not in calendar`);
      await cells.nth(d < 15 ? 0 : n - 1).click(); await sleep(700);
    };
    await pick(cals.nth(0), from); await pick(cals.nth(1), to);
  } else {
    // other months: pencil next to Start / End Date, type DD MM YYYY, tick. Not the "Last Month" button: it closes the calendar and the dates cannot be checked (1 Jan 2027)
    if (!(await shown(popup()))) await tryClick(bd.locator('xpath=following-sibling::*[1]'), 'icon after Bill Date');
    await typeDate(report, 0, from, log); await typeDate(report, 1, to, log);
    if (!(await dateShown(report, from, to))) throw new Error(`calendar did not take ${from} to ${to}`);
  }
  const applies = () => report.getByRole('button', { name: /^\s*apply\s*$/i }).filter({ visible: true });
  if (!(await applies().count())) throw new Error('no Apply button found');
  await applies().first().click(); await sleep(1500);                                  // the calendar's Apply
  if (await applies().count()) { await applies().first().click().catch(() => {}); }    // the Main Filters panel's Apply
}
// none(day) = true: that day may really have had no sales (shop closed), so an empty report of it is an answer, not an error. Without it an empty report is never trusted.
async function export3112Range(page, report, from, to, log, none = () => false) {
  log(`3112 catch-up: Bill Date ${from} to ${to}`);
  const before = -1;
  await setRange(report, from, to, log);
  let total = await waitTotal(report, 180000, before);
  if (total < 0) total = await waitTotal(report, 5000);
  if (total < 0) throw new Error('report did not reload');
  log(`3112 ${from} to ${to} shows ${total} sale line(s)`);
  const span = (a, b) => { const o = []; for (let t = Date.parse(a + 'T00:00:00Z'); t <= Date.parse(b + 'T00:00:00Z'); t += 864e5) o.push(new Date(t).toISOString().slice(0, 10)); return o; };
  if (total === 0) {                                                       // the report opened properly and says "No Records Found"
    const odd = span(from, to).filter(d => !none(d)); if (odd.length) throw new Error(`the 3112 report came back empty for ${odd.join(', ')} - not trusting it`);
    const days = {}, detail = {}; span(from, to).forEach(d => { days[d] = {}; detail[d] = []; });
    return { days, detail, dHeads: DETAIL_COLS, lines: 0, units: 0, qtyCol: '', heads: [], from, to, names: {}, vals: {}, fp: {}, fpv: {}, big: {} };
  }
  const res = await export3112(page, report, total, log);
  const sun = d => new Date(d + 'T00:00:00Z').getUTCDay() === 0;          // a Sunday at the edge may simply have no sales
  const edge = (a, b) => sun(a) || span(a, b).slice(0, -1).every(none), edgeEnd = (a, b) => sun(b) || span(a, b).slice(1).every(none);
  if (!res.from || res.from < from || res.to > to || (res.from !== from && !edge(from, res.from)) || (res.to !== to && !edgeEnd(res.to, to))) throw new Error(`file covers ${res.from || '?'} to ${res.to || '?'}, not ${from} to ${to} - not trusting it`);
  return res;
}
const MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dmyOf = iso => `${iso.slice(8)}-${MON3[+iso.slice(5, 7) - 1]}-${iso.slice(0, 4)}`;        // 2026-11-01 -> 01-Nov-2026 (how the calendar shows it)
const dateTexts = report => report.getByText(/^\s*\d{1,2}-[A-Za-z]{3}-\d{4}\s*$/).filter({ visible: true });
async function dateShown(report, from, to) {                       // the calendar's Start / End Date text, or the Bill Date box ("01-Nov-2026 to 30-Nov-2026")
  const t = await dateTexts(report).allInnerTexts().catch(() => []);
  if (t.length >= 2) return t[0].trim().toLowerCase() === dmyOf(from).toLowerCase() && t[1].trim().toLowerCase() === dmyOf(to).toLowerCase();
  const body = await report.locator('body').innerText({ timeout: 5000 }).catch(() => '');
  return body.toLowerCase().includes(`${dmyOf(from)} to ${dmyOf(to)}`.toLowerCase());
}
// pencil next to Start Date (i = 0) or End Date (i = 1): DD / MM / YYYY boxes appear, typed, then the tick
async function typeDate(report, i, iso, log) {
  const want = dmyOf(iso), which = i ? 'End' : 'Start';
  let t = dateTexts(report).nth(i);
  if (((await t.innerText().catch(() => '')).trim()).toLowerCase() === want.toLowerCase()) return;
  const par = t.locator('xpath=..');
  const pens = [t.locator('xpath=following-sibling::*[1]'), par.locator('[class*="pencil" i], [class*="edit" i], svg, i').filter({ visible: true }).last(), par.locator('xpath=following-sibling::*[1]')];
  const dd = () => report.getByPlaceholder(/^\s*DD\s*$/i).filter({ visible: true });
  for (const p of pens) { if (await dd().count()) break; if (await p.isVisible().catch(() => false)) { await p.click().catch(() => {}); await sleep(900); } }
  if (!(await dd().count())) {
    const html = await par.evaluate(e => e.outerHTML).catch(() => '?');
    log(`3112 calendar: ${which} Date pencil not found - near it: ` + html.replace(/\s+/g, ' ').slice(0, 600));
    throw new Error(`could not open the ${which} Date typing boxes`);
  }
  const box = async (ph, v) => { const b = report.getByPlaceholder(ph).filter({ visible: true }).first(); await b.click(); await b.fill(''); await b.pressSequentially(v, { delay: 60 }); };
  await box(/^\s*DD\s*$/i, iso.slice(8)); await box(/^\s*MM\s*$/i, iso.slice(5, 7)); await box(/^\s*YYYY\s*$/i, iso.slice(0, 4));
  const yy = report.getByPlaceholder(/^\s*YYYY\s*$/i).filter({ visible: true }).first();
  const ticks = [yy.locator('xpath=following-sibling::*[1]'), yy.locator('xpath=..').getByText('\u2713'), yy.locator('xpath=..').locator('[class*="check" i], [class*="tick" i]'), report.getByText(/^\s*[\u2713\u2714]\s*$/).filter({ visible: true })];
  for (const k of ticks) { if (!(await dd().count())) break; if (await k.first().isVisible().catch(() => false)) { await k.first().click().catch(() => {}); await sleep(1000); } }
  if (await dd().count()) { await yy.press('Enter').catch(() => {}); await sleep(1000); }
  const now = ((await dateTexts(report).nth(i).innerText().catch(() => '')).trim());
  log(`3112 calendar: ${which} Date typed ${want} -> shows ${now || '?'}`);
  if (now.toLowerCase() !== want.toLowerCase()) throw new Error(`${which} Date shows ${now || 'nothing'}, not ${want}`);
}
async function open3112(page, log) {                        // same way as 3320: straight to the report address; reload once if it does not show
  await page.goto(URL3112(), { waitUntil: 'commit', timeout: 60000 });
  const report = page.frameLocator('#reprortFrame');
  // 3112 opens on its Main Filters panel (Bill Date = Today) and only runs after Apply is pressed
  for (let k = 0; k < 4; k++) {
    if (await waitTotal(report, k ? 40000 : 25000) >= 0) return report;
    const ap = report.getByRole('button', { name: /^\s*apply\s*$/i }).filter({ visible: true });
    const ap2 = report.getByText(/^\s*Apply\s*$/).filter({ visible: true });
    if (await ap.count()) { log('3112: pressing Apply on Main Filters'); await ap.last().click().catch(() => {}); }
    else if (await ap2.count()) { log('3112: pressing Apply on Main Filters'); await ap2.last().click().catch(() => {}); }
  }
  log(`3112 not showing yet (page ${new URL(page.url()).hash.split('?')[0] || '/'}, frame ${await page.locator('#reprortFrame').count() ? 'present' : 'missing'}, shows: ${last3112.replace(/\s+/g, ' ').slice(0, 150)}) - reloading`);
  await page.reload({ waitUntil: 'commit', timeout: 60000 }).catch(() => {});
  return page.frameLocator('#reprortFrame');
}

async function exportSales(page, log) {
  const F = 'data/sales-actual.json'; let A = { days: {} };
  try { A = JSON.parse(fs.readFileSync(F, 'utf8')); } catch {}
  A.days = A.days || {};
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const all = {};
  A.names = A.names || {}; A.full = A.full || {}; A.vals = A.vals || {}; A.fp = A.fp || {}; A.fpv = A.fpv || {}; const allV = {}, allF = {}, allFV = {};
  // days saved on the private Sheet that this public file does not have yet (uploaded old 3112 reports, early December):
  // only item code / qty / billed amount / FP transfers / item names come back - never customers, bills, costs or IMEI
  A.emi0 = A.emi0 || {}; A.man = A.man || {}; A.mseen = A.mseen || {};
  if (process.env.SALES_UPLOAD_KEY) {
    try {
      let got = 0, skip = 0, gone = 0;
      for (let round = 0; round < 6; round++) {
        const j = await sheetPost({ action: 'salessum', known: A.mseen, have: Object.keys(A.days).filter(d => A.man[d] !== 'sr'), max: 60 });   // sr = only the 3004 file of that day is there: its 3112 report still replaces it
        if (round === 0 && j && j.ok && Array.isArray(j.all) && !(j.all.length === 0 && Object.values(A.man).filter(x => x !== 'sr').length > 7)) {   // an empty answer with many uploaded days is more likely a read problem than a delete: keep them   // a day deleted on the PRV page (or replaced by fewer days) drops off here too - only days that came from the Sheet, never GoAct's own
          const on = new Set(j.all);
          Object.keys(A.man).forEach(d => { if (on.has(d) || A.man[d] === 'sr') return; delete A.days[d]; delete A.vals[d]; delete A.fp[d]; delete A.fpv[d]; delete A.full[d]; delete A.man[d]; delete A.mseen[d]; gone++; });
          Object.keys(A.mseen).forEach(d => { if (!on.has(d)) delete A.mseen[d]; });
        }
        const ds = Object.keys(j.days || {}); if (!ds.length) break;
        ds.forEach(d => { const S = j.days[d]; A.mseen[d] = S.at || '1';
          if (A.days[d] && !A.man[d]) { skip++; return; }                       // GoAct's own sync of that day wins
          A.days[d] = S.u || {}; A.vals[d] = S.v || {}; A.fp[d] = S.f || {}; A.fpv[d] = S.fv || {}; A.full[d] = 1; A.man[d] = S.up ? 'up' : 'saved';
          Object.keys(S.n || {}).forEach(c => { if (!A.names[c]) A.names[c] = S.n[c]; }); got++; });
        if (!j.more) break;
      }
      if (got || skip || gone) log(`sales history from the private Sheet: ${got} day(s) added${skip ? `, ${skip} skipped (already synced from GoAct)` : ''}${gone ? `, ${gone} removed (deleted on the Sheet)` : ''}`);
    } catch (e) { log(`sales history from the private Sheet not read (the rest of the sync is fine): ${e.message}`); }
  }
  if (process.env.SALES_UPLOAD_KEY) try { await srUploaded(A, today, log); } catch (e) { log(`uploaded 3004 reports not read (the rest of the sync is fine): ${e.message}`); }
  const RT = loadReturns();
  const put = r => { Object.keys(r.days).forEach(d => { all[d] = r.days[d]; allV[d] = (r.vals || {})[d] || {}; allF[d] = (r.fp || {})[d] || {}; allFV[d] = (r.fpv || {})[d] || {}; }); Object.assign(A.names, r.names || {}); };

  log('open report 3112 (today)');
  let report = await open3112(page, log);
  const total = await waitTotal(report, 150000);
  if (total < 0 && await atGateway(page)) throw goErr('gateway', 'GoAct shows a gateway error instead of report 3112 - its server is off');
  if (total < 0) throw new Error(`report 3112 did not load (page ${new URL(page.url()).hash.split('?')[0] || '/'}, shows: ${last3112.replace(/\s+/g, ' ').slice(0, 120)})`);
  GO.ok = true;
  log(`3112 shows ${total} sale line(s) today`);
  const res = await export3112(page, report, total, log);
  put(res); if (!all[today]) all[today] = {};
  const PRV = {}, prvPut = r => Object.keys(r.detail || {}).forEach(d => { PRV[d] = { h: r.dHeads, r: r.detail[d] }; });
  prvPut(res); if (!PRV[today]) PRV[today] = { h: DETAIL_COLS, r: [] };                   // a day with no sales is still a checked day

  // missed days: the last 31 days before today with no saved report (from the first saved day; the very first time, from 14 Dec 2026 when sync went live)
  const first = '2026-12-14';                                  // the site's first day of history
  const missing = [];   // also: days of this month that came from the private Sheet (uploaded / saved) - GoAct still has them, so its own copy replaces them
  for (let i = 31; i >= 1; i--) { const d = new Date(Date.parse(today + 'T00:00:00Z') - i * 864e5).toISOString().slice(0, 10); if ((d >= first && (!A.days[d] || !A.full[d])) || (A.man[d] && d.slice(0, 7) === today.slice(0, 7))) missing.push(d); }   // full: the day was fetched again after it ended (so bills made after the last sync of that day are in, with names, billed amounts and FP), once per day
  let fixed = [], fixInfo = [], fixErr = '';
  const unitsOf = o => Object.values(o || {}).reduce((x, y) => x + y, 0);
  let offDays = []; try { offDays = (JSON.parse(fs.readFileSync(META, 'utf8')).goact || {}).off || []; } catch {}
  const saw0 = d => A.days[d] ? !unitsOf(A.days[d]) : new Date(d + 'T00:00:00Z').getUTCDay() === 0 || offDays.includes(d);   // that day's own syncs worked and saw no sales (closed day), or no syncs then: a Sunday, or GoAct was down all day
  const noSales = d => !(unitsOf(A.days[d]) > 0);            // no sync of that day saw a sale
  if (missing.length) {
    log(`3112 missed day(s): ${missing.join(', ')}`);
    // this month first (as always); last month's days on their own try afterwards - GoAct deletes old months, so that one may find nothing and never blocks the rest
    const yday = new Date(Date.parse(today + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
    const parts = [missing.filter(d => d.slice(0, 7) === today.slice(0, 7)), missing.filter(d => d.slice(0, 7) !== today.slice(0, 7))].filter(x => x.length);
    for (const mine of parts) {
      const old = mine[0].slice(0, 7) !== today.slice(0, 7), end = old ? mine[mine.length - 1] : yday;
      if (old) { if (A.oldTry === today) { log(`3112 catch-up of last month: already tried today, skipped`); continue; } A.oldTry = today; }   // once a day, not every sync
      try {
        await page.reload({ waitUntil: 'commit', timeout: 60000 });     // fresh 3112 page, Main Filters open
        report = page.frameLocator('#reprortFrame');
        for (const t = Date.now() + 120000; Date.now() < t; await sleep(2000)) if (/Bill\s*Date/i.test(await report.locator('body').innerText({ timeout: 10000 }).catch(() => ''))) break;
        await sleep(2000);
        const r = await export3112Range(page, report, mine[0], end, log, saw0);
        prvPut(r); Object.assign(A.names, r.names || {}); mine.forEach(d => { all[d] = r.days[d] || {}; allV[d] = (r.vals || {})[d] || {}; allF[d] = (r.fp || {})[d] || {}; allFV[d] = (r.fpv || {})[d] || {}; A.full[d] = 1; fixed.push(d); fixInfo.push({ d, b: unitsOf(A.days[d]), a: unitsOf(r.days[d]) }); });   // every day of the range is complete now, a day with no sales included
      } catch (e) {
        if (old) log(`3112 catch-up of last month (${mine[0]} to ${end}) failed - GoAct may have deleted those days already (upload the saved report on the PRV page): ${e.message}`);
        else { fixErr = String(e.message || e).slice(0, 120); log(`3112 catch-up failed (today's report is still saved): ${e.message}`); }
      }
    }
    log(fixed.length ? `3112 catch-up fixed: ${fixed.join(', ')}` : '3112 catch-up fixed nothing');
  }
  fixed.forEach(d => { RT.chk[d] = new Date().toISOString(); });
  // PRV: send what this sync has, then fill days of this month the Sheet does not have yet (up to 7 days per sync)
  const held = await sendDetail(PRV, log);
  if (held && !fixErr) {
    const yday = new Date(Date.parse(today + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10), have = new Set(held.days), v2 = held.v2 ? new Set(held.v2) : null, gap = [];   // v2 = saved with IMEI; older days are fetched again once
    for (let t = Date.parse(yday.slice(0, 8) + '01T00:00:00Z'); t <= Date.parse(yday + 'T00:00:00Z'); t += 864e5) { const d = new Date(t).toISOString().slice(0, 10); if (!have.has(d) || (v2 && !v2.has(d))) gap.push(d); }   // on the 1st: last month (typed into the calendar)
    const oldGap = yday.slice(0, 7) !== today.slice(0, 7);          // the 1st: last month, once a day (GoAct may have deleted it)
    if (gap.length && !(oldGap && A.prvOldTry === today)) {
      if (oldGap) A.prvOldTry = today;
      const to = new Date(Math.min(Date.parse(gap[0] + 'T00:00:00Z') + 6 * 864e5, Date.parse(yday + 'T00:00:00Z'))).toISOString().slice(0, 10);
      try {
        log(`PRV backfill: ${gap.length} day(s) this month missing or saved without IMEI - fetching ${gap[0]} to ${to}`);
        await page.reload({ waitUntil: 'commit', timeout: 60000 });
        report = page.frameLocator('#reprortFrame');
        for (const end = Date.now() + 120000; Date.now() < end; await sleep(2000)) if (/Bill\s*Date/i.test(await report.locator('body').innerText({ timeout: 10000 }).catch(() => ''))) break;
        await sleep(2000);
        const r = await export3112Range(page, report, gap[0], to, log), B = {};
        for (let t = Date.parse(gap[0] + 'T00:00:00Z'); t <= Date.parse(to + 'T00:00:00Z'); t += 864e5) { const d = new Date(t).toISOString().slice(0, 10); B[d] = { h: r.dHeads || DETAIL_COLS, r: (r.detail || {})[d] || [] }; }
        await sendDetail(B, log);
      } catch (e) { log(`PRV backfill failed (the rest of the sync is fine): ${e.message}`); }
    }
  }

  // Auto EMI upload: yesterday's (and any missed day's) EMI IMEIs - only when switched on on the website, in the morning syncs (or Try again)
  if (process.env.SALES_UPLOAD_KEY) {
    try {
      const st = await sheetPost({ action: 'emistate' });
      const yday = new Date(Date.parse(today + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
      const nowMin = (() => { const d = new Date(Date.now() + 330 * 60000); return d.getUTCHours() * 60 + d.getUTCMinutes(); })();
      // Monday's last sync only: Sunday once more (Sunday orders are often billed later on Monday) - always, once Monday morning has done Sunday. Never older days.
      // Rows uploaded in the morning come back as skipped on the site, so only the newly billed ones are imported.
      const sunJob = (() => { if (!st.on || !FINAL || new Date(today + 'T00:00:00Z').getUTCDay() !== 1) return false;
        const R = st.recent || [];
        if (R.some(r => r.why === 'sunday' && r.ok && (r.days || []).includes(yday))) return false;
        return R.some(r => r.ok && (r.days || []).includes(yday)); })();
      if (sunJob) {
        {
          const mr = (st.recent || []).filter(r => r.ok && r.why !== 'sunday' && (r.days || []).includes(yday) && r.pd && yday in r.pd).pop();
          EMI_JOB = { days: [yday], why: 'sunday', rows: [], bad: 0, morning: mr ? Number(mr.pd[yday]) || 0 : null };
          await page.reload({ waitUntil: 'commit', timeout: 60000 });
          report = page.frameLocator('#reprortFrame');
          for (const end = Date.now() + 120000; Date.now() < end; await sleep(2000)) if (/Bill\s*Date/i.test(await report.locator('body').innerText({ timeout: 10000 }).catch(() => ''))) break;
          await sleep(2000);
          await emiStep(2, `Getting the 3112 sales report for ${yday} (Sunday check)`);
          const r = await export3112Range(page, report, yday, yday, log, noSales), P = { h: r.dHeads || DETAIL_COLS, r: (r.detail || {})[yday] || [] };
          const e = emiRows(P.h, P.r.map(x => { const y = x.slice(); y._d = yday; return y; })); EMI_JOB.rows = e.rows; EMI_JOB.pd = { [yday]: e.rows.length };
          const mo = EMI_JOB.morning; EMI_JOB.note = `Sunday check: ${e.rows.length} EMI order(s) now` + (mo == null ? '' : `, morning had ${mo} (${e.rows.length - mo >= 0 ? e.rows.length - mo + ' more' : mo - e.rows.length + ' fewer'})`);
          log(`Auto EMI upload: ${EMI_JOB.note}`); await emiStep(3, `Converted to the EMI file: ${EMI_JOB.note}`);
        }
      }
      // owner asked once (21 Dec): 18 Dec again, the whole day - orders billed after the 7 pm manual import go up, the rest are skipped by the site. One try (a 'site not reachable' try does not count), after 19-20 Dec are done.
      else if (st.on && st.last >= yday && Date.now() < Date.parse('2026-12-24T00:00:00+05:30') && !(st.recent || []).some(r => r.why === 'redo' && (r.ok || !r.net))) {
        const RD = '2026-12-18';
        EMI_JOB = { days: [RD], why: 'redo', rows: [], bad: 0 };
        { const pf = (st.recent || []).filter(r => !r.ok && !r.net && r.why === 'redo').pop(); if (pf) EMI_JOB.prevAt = Date.parse(pf.at); }
        if (!PRV[RD]) {
          await page.reload({ waitUntil: 'commit', timeout: 60000 });
          report = page.frameLocator('#reprortFrame');
          for (const end = Date.now() + 120000; Date.now() < end; await sleep(2000)) if (/Bill\s*Date/i.test(await report.locator('body').innerText({ timeout: 10000 }).catch(() => ''))) break;
          await sleep(2000);
          await emiStep(2, 'Getting the 3112 sales report for 18 Dec');
          const r = await export3112Range(page, report, RD, RD, log);
          PRV[RD] = { h: r.dHeads || DETAIL_COLS, r: (r.detail || {})[RD] || [] };
        }
        const P = PRV[RD];
        if (!(P.r && P.r.length)) throw new Error('the 3112 report came back empty for 18 Dec - nothing uploaded');
        const e = emiRows(P.h, P.r.map(x => { const y = x.slice(); y._d = RD; return y; })); EMI_JOB.rows = e.rows; EMI_JOB.bad = e.bad; EMI_JOB.pd = { [RD]: e.rows.length };
        EMI_JOB.note = `18 Dec once more (whole day): ${e.rows.length} EMI order(s) - the ones already on the site are skipped`;
        log(`Auto EMI upload: ${EMI_JOB.note}`); await emiStep(3, `3112 sales report ready - converted to the EMI file: ${e.rows.length} EMI order(s) for 18 Dec`);
      }
      else if (!st.on) log(EMI_NOTE = 'Auto EMI upload: off');
      else if (st.last >= yday && !st.force) log(EMI_NOTE = `Auto EMI upload: done up to ${st.last}`);
      // the shop site could not be reached at all today (not a real upload problem): keep trying at every sync of the day, not only before 12 noon
      else if (!st.force && !EMI_HANDED && nowMin >= 12 * 60 && !(st.recent || []).some(r => !r.ok && r.net && Date.parse(r.at) >= Date.parse(today + 'T00:00:00+05:30'))) log(EMI_NOTE = 'Auto EMI upload: not done today - it runs in the morning syncs only (use Try again on the EMI upload page)');
      else if (false)   // the 18 Dec Dry run test is no longer used (owner's way: Dry run always OFF)
        log('Auto EMI upload: the test upload (18 Dec) failed - nothing more until Try again on the EMI upload page');
      else if (!st.force && !EMI_HANDED && st.triesToday >= 2) log(EMI_NOTE = 'Auto EMI upload: tried twice this morning - waiting for Try again');
      else {
        const first = '2026-12-19';   // the very first run starts here: 18 Dec and earlier were uploaded by hand (owner)
        const days = []; let t = st.last ? Date.parse(st.last + 'T00:00:00Z') + 864e5 : Math.min(Date.parse(first + 'T00:00:00Z'), Date.parse(yday + 'T00:00:00Z'));
        for (; t <= Date.parse(yday + 'T00:00:00Z'); t += 864e5) days.push(new Date(t).toISOString().slice(0, 10));
        const want = days.slice(-7), TD = '2026-12-18', test = false, need = (test ? [TD] : []).concat(want).filter(d => !PRV[d]);
        // Before the very first real upload: 18 Dec again (already uploaded by hand, so the site should skip it all) as a test. Only if it passes do the real days go up.
        EMI_JOB = { days: want, why: st.force ? 'retry' : 'auto', rows: [], bad: 0 };
        const fetchDays = async ds => {
          await page.reload({ waitUntil: 'commit', timeout: 60000 });
          report = page.frameLocator('#reprortFrame');
          for (const end = Date.now() + 120000; Date.now() < end; await sleep(2000)) if (/Bill\s*Date/i.test(await report.locator('body').innerText({ timeout: 10000 }).catch(() => ''))) break;
          await sleep(2000);
          return export3112Range(page, report, ds[0], ds[ds.length - 1], log, noSales);   // did not load, incomplete, or empty although sales were seen that day = error, tried again
        };
        if (need.length) {
          await emiStep(2, `Getting the 3112 sales report for ${need.join(', ')}`);
          const r = await fetchDays(need);
          need.forEach(d => { PRV[d] = { h: r.dHeads || DETAIL_COLS, r: (r.detail || {})[d] || [] }; });
        }
        // A day without a single bill (holiday) counts as done and never holds up the other days (owner, 25 Dec 2026). In case GoAct was wrong,
        // it is looked at again on the next 3 mornings with an upload (A.emi0); bills found then go up with that morning's file. Sundays have their own check on Monday evening.
        const has = d => !!(PRV[d] && PRV[d].r && PRV[d].r.length), E0 = A.emi0;
        Object.keys(E0).forEach(d => { if (Date.parse(today) - Date.parse(d) > 14 * 864e5 || (st.recent || []).some(r => r.ok && r.pd && r.pd[d] > 0)) delete E0[d]; });   // too old, or found and uploaded
        want.forEach(d => { if (has(d)) delete E0[d]; else if (new Date(d + 'T00:00:00Z').getUTCDay() !== 0) { log(`Auto EMI upload: no bills at all on ${d} - counted as done, looked at again on the next mornings`); E0[d] = E0[d] || { n: 0, on: today }; } });
        const again = Object.keys(E0).filter(d => !want.includes(d)).sort().slice(-3), found = [];
        if (again.length) try {
          await emiStep(2, `Looking once more at ${again.join(', ')} (no bills before)`);
          const r = await fetchDays(again);
          again.forEach(d => {
            const P = { h: r.dHeads || DETAIL_COLS, r: (r.detail || {})[d] || [] };
            if (!P.r.length) { if (E0[d].on !== today) { E0[d].on = today; E0[d].n++; } if (E0[d].n >= 3) delete E0[d]; return; }
            if (emiRows(P.h, P.r).rows.length) { PRV[d] = P; found.push(d); } else delete E0[d];   // bills, but none with EMI
          });
          log(`Auto EMI upload: looked again at ${again.join(', ')} - ${found.length ? 'bills found for ' + found.join(', ') : 'nothing to add'}`);
        } catch (e) { log(`Auto EMI upload: could not look again at ${again.join(', ')} (the other days go on): ${noNums(e.message)}`); }
        const upDays = found.concat(want); EMI_JOB.days = upDays;
        { const pf = (st.recent || []).filter(r => !r.ok && !r.net && (r.days || []).join() === upDays.join()).pop(); if (pf) EMI_JOB.prevAt = Date.parse(pf.at); }   // a try that failed after the click may have imported after all
        if (test) {
          const P = PRV[TD] || { h: DETAIL_COLS, r: [] }, e = emiRows(P.h, P.r);
          EMI_TEST = { days: [TD], why: 'test', rows: e.rows, bad: 0, pd: { [TD]: e.rows.length }, note: `Test (Dry run, nothing saved): 18 Dec - ${e.rows.length} EMI order(s)` };
          log(`Auto EMI upload: test first - 18 Dec, ${e.rows.length} EMI row(s)`);
          if (!e.rows.length) { EMI_TEST.fail = 'Test: no EMI rows found for 18 Dec - real days not uploaded'; }
        }
        const lines = []; let heads = null;
        upDays.forEach(d => { const P = PRV[d]; if (!has(d)) return; if (!heads) heads = P.h; if (P.h.join('|') !== heads.join('|')) { const m = heads.map(h => P.h.indexOf(h)); P.r.forEach(x => { const y = m.map(i => i >= 0 ? x[i] : ''); y._d = d; lines.push(y); }); } else P.r.forEach(x => { const y = x.slice(); y._d = d; lines.push(y); }); });
        const e = emiRows(heads || DETAIL_COLS, lines); EMI_JOB.rows = e.rows; EMI_JOB.bad = e.bad; EMI_JOB.pd = {}; upDays.forEach(d => { EMI_JOB.pd[d] = e.pd[d] || 0; }); EMI_JOB.note = 'EMI orders found: ' + upDays.map(d => `${d.slice(8)}/${d.slice(5, 7)} ${EMI_JOB.pd[d]}`).join(', ');
        log(`Auto EMI upload (${EMI_JOB.why}): ${upDays.join(', ')} - ${e.rows.length} EMI row(s)${e.dup ? `, ${e.dup} duplicate IMEI(s) (left as is)` : ''}`);
        await emiStep(3, `3112 sales report ready - converted to the EMI file: ${e.rows.length} EMI order(s) for ${upDays.join(', ')}`);
      }
    } catch (e) { log(`Auto EMI upload: could not get the lines - ${noNums(e.message)}`); if (EMI_JOB) EMI_JOB.fail = noNums(e.message); else EMI_JOB = { days: [], fail: noNums(e.message), rows: [] }; }
  }
  try {   // Returns page: what 3112 took off again since the last download
    const back = noteReturns(RT, A, all, allV, A.names, new Date().toISOString(), today); saveReturns(RT);
    if (back.length) log(`returns / late bills: ${back.length} item(s) changed in 3112: ${back.slice(0, 10).map(x => `${x.c} (${x.d}) ${x.b} -> ${x.a}`).join(', ')}`);
  } catch (e) { log(`returns not noted (the rest of the sync is fine): ${e.message}`); }
  Object.keys(all).forEach(d => { A.days[d] = all[d]; delete A.man[d]; if (allV[d]) A.vals[d] = allV[d]; if (allF[d]) { A.fp[d] = allF[d]; A.fpv[d] = allFV[d]; } });
  const keep = Object.keys(A.days).sort().slice(-3700), K = {}, KV = {}, KF = {}, KFV = {}, KU = {}, KM = {}; keep.forEach(d => { K[d] = A.days[d]; if (A.man[d]) KM[d] = A.man[d]; if (A.full[d]) KU[d] = 1; if (A.vals[d]) KV[d] = A.vals[d]; if (A.fp[d]) { KF[d] = A.fp[d]; KFV[d] = A.fpv[d] || {}; } });
  fs.writeFileSync(F, JSON.stringify({ at: new Date().toISOString(), source: 'GoAct 3112 Sales Detail', full: KU, days: K, vals: KV, fp: KF, fpv: KFV, names: A.names, man: KM, mseen: A.mseen, rseen: A.rseen, oldTry: A.oldTry, prvOldTry: A.prvOldTry, rechk: A.rechk, emi0: A.emi0 }));   // man: day came from the private Sheet ('up' = uploaded report)
  log(`saved real sales for ${Object.keys(all).sort().join(', ')}`);
  return { day: today, units: Object.values(all[today] || {}).reduce((a, b) => a + b, 0), lines: res.lines, days: Object.keys(K).slice(-31), ...(missing.length ? { missed: missing, fixed, fix: fixInfo, fixErr } : {}) };
}

/* ---- 3004 Sales and SR Summary: what was really returned (SR = sales return), per day ---- */
//<pure>
// Works with a type column (Sales / Sales Return), with separate sales and return columns, or with minus quantities.
// Gives per bill day { sold: {code: units}, ret: {code: {q, v, n}} } - only item codes / names, units and the returned amount; never costs, customers or bills.
// one = the day, when only one day was asked and the file has no dates.
function srFromReport(text, codeOf = () => '', one = '') {
  const rows = parseCsv(text), num = v => { const t = String(v ?? '').replace(/[,\s\u20b9]/g, ''), n = parseFloat(t.replace(/[()]/g, '')); return isFinite(n) ? (/^\(.*\)$/.test(t) ? -n : n) : 0; };
  const hi = rows.findIndex(r => r.some(c => /item\s*(code|name)/i.test(c)) && r.some(c => /qty|quantity/i.test(c))); if (hi < 0) throw new Error('3004 file has no item / quantity columns');
  const H = rows[hi].map(c => String(c).trim()), R = rows.slice(hi + 1).filter(r => r.some(c => String(c).trim())), at = (yes, no) => H.findIndex(h => yes.test(h) && !(no && no.test(h)));
  const RET = /\bs\.?r\.?\b|return/i, QTY = /qty|quantity/i, AMT = /amount|amt|value/i, COST = /cost|purchase|margin|profit|landing|tax|gst|disc/i;
  const iC = at(/item\s*code/i), iN = at(/item\s*name/i);
  const code = r => { const c = iC >= 0 ? String(r[iC] || '').trim() : ''; return /^\d+$/.test(c) ? c : iC < 0 && iN >= 0 ? codeOf(String(r[iN] || '').trim()) : ''; };
  const L = R.filter(r => code(r)); if (R.length && !L.length) throw new Error('3004 file: no item codes found');
  const kind = v => { v = String(v || '').trim(); return /^(s\.?r\.?|(sales?\s*)?returns?|credit\s*note)$/i.test(v) ? 'r' : /^(sales?|sold|(sales?\s*)?(bill|invoice))$/i.test(v) ? 's' : ''; };
  const iT = H.findIndex((h, i) => L.length && !QTY.test(h) && !AMT.test(h) && L.filter(r => kind(r[i])).length >= L.length * 0.9);
  const pickA = (yes, no) => { const net = H.findIndex(h => /net/i.test(h) && AMT.test(h) && yes.test(h) && !COST.test(h) && !(no && no.test(h))); return net >= 0 ? net : H.findIndex(h => AMT.test(h) && yes.test(h) && !COST.test(h) && !(no && no.test(h))); };
  const iD = at(/^bill\s*date$/i), days = {}, dayOf = r => { const v = iD >= 0 ? srDay(r[iD]) : ''; if (!v && !one) throw new Error('3004 file has no bill dates'); const d = v || one; return days[d] = days[d] || { sold: {}, ret: {} }; };
  const addS = (r, q) => { if (!q) return; const o = dayOf(r).sold, c = code(r); o[c] = (o[c] || 0) + q; }, addR = (r, q, v) => { if (!q) return; const R0 = dayOf(r).ret, c = code(r), o = R0[c] = R0[c] || { q: 0, v: 0, ...(iN >= 0 ? { n: String(r[iN] || '').trim() } : {}) }; o.q += q; o.v = Math.round((o.v + v) * 100) / 100; };
  const rq = at(new RegExp(`(${RET.source}).*(${QTY.source})|(${QTY.source}).*(${RET.source})`, 'i')); let how;
  if (iT >= 0) { how = 'type column'; const q = at(QTY, RET), a = pickA(/./); L.forEach(r => { const n = num(r[q]), k = kind(r[iT]); if (k === 'r') addR(r, Math.abs(n), a < 0 ? 0 : Math.abs(num(r[a]))); else if (k === 's') addS(r, n); }); }
  else if (rq >= 0) { how = 'separate columns'; const sq = at(/(sales?|sold|bill).*(qty|quantity)|(qty|quantity).*(sales?|sold|bill)/i, new RegExp(RET.source + '|net', 'i')), a = pickA(RET);
    L.forEach(r => { addR(r, Math.abs(num(r[rq])), a < 0 ? 0 : Math.abs(num(r[a]))); if (sq >= 0) addS(r, num(r[sq])); }); }
  else { how = 'minus quantities'; const q = at(QTY), a = pickA(/./); L.forEach(r => { const n = num(r[q]); if (n < 0) addR(r, -n, a < 0 ? 0 : Math.abs(num(r[a]))); else addS(r, n); }); }
  return { heads: H, how, lines: R.length, items: L.length, days };
}
function srDay(v) {   // 22-Dec-2026, 22/12/2026, 2026-12-22 (a time after it is fine) -> 2026-12-22
  v = String(v || '').trim(); let m = v.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = v.match(/^(\d{1,2})[-\/ .]([A-Za-z]{3,}|\d{1,2})[-\/ .,]+(\d{4}|\d{2})\b/); if (!m) return '';
  const mo = /\d/.test(m[2]) ? +m[2] : ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m[2].slice(0, 3).toLowerCase()) + 1;
  return mo >= 1 && mo <= 12 ? `${m[3].length === 2 ? '20' + m[3] : m[3]}-${String(mo).padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
}
// PRV: the return lines with customer, bill and salesman for the private Sheet file (never written to the repo, never logged).
// { day: { h, r } } with the 3112 column names; units and amounts are minus. Landing Cost is per unit (GoAct may give it per line: found out from the sale lines).
const SR_PRV = [['Bill Date', /^bill\s*date$/i], ['Bill No', /^bill\s*no$/i], ['Item Code', /^item\s*code$/i], ['Item Name', /^item\s*name$/i], ['BRAND', /^brand$/i], ['TYPE OF MOBILE', /^type of mobile$/i], ['TYPE OF MATERIAL', /^type of material$/i],
  ['BUSINESS TYPE', /^business type$/i], ['PRIORITY', /^priority$/i], ['MODEL', /^model$/i], ['COLOUR', /^colou?r$/i], ['SPECIFICATION', /^specification$/i], ['Customer Name', /^customer\s*name$/i], ['Cust Name (During Billing)', /^cust name/i], ['Sold Qty', /^qty$/i],
  ['Item Net Amount', /^item net amount$/i], ['Item Amount Before GST', /^item amount before (vat|gst)$/i], ['GST Amount', /^(vat|gst) amount$/i], ['Landing Cost', /^landing cost$/i], ['MRP', /^mrp$/i], ['SalesMan Name', /^salesman name$/i], ['User Name', /^user name$/i], ['HSN_SAC Code', /^hsn_sac code$/i]];
function srPrivate(text, one = '') {
  const rows = parseCsv(text), hi = rows.findIndex(r => r.some(c => /^item\s*code$/i.test(String(c).trim())) && r.some(c => /^qty$/i.test(String(c).trim()))); if (hi < 0) return {};
  const H = rows[hi].map(c => String(c).trim()), ix = SR_PRV.map(([, re]) => H.findIndex(h => re.test(h))), iT = H.findIndex(h => /^transaction type$|^type$/i.test(h)); if (iT < 0) return {};
  const num = v => { const n = parseFloat(String(v ?? '').replace(/[,\s]/g, '')); return isFinite(n) ? n : 0; }, at = n => ix[SR_PRV.findIndex(x => x[0] === n)], L = rows.slice(hi + 1).filter(r => /^\d+$/.test(String(r[at('Item Code')] || '').trim()));
  let per = 0, line = 0; L.forEach(r => { const q = Math.abs(num(r[at('Sold Qty')])), v = Math.abs(num(r[at('Item Net Amount')])), c = num(r[at('Landing Cost')]); if (q < 2 || !v || !c) return; if (Math.abs(c - v / q) <= Math.abs(c - v)) per++; else line++; });
  const out = {}, MINUS = ['Sold Qty', 'Item Net Amount', 'Item Amount Before GST', 'GST Amount'];
  L.filter(r => /return|^sr$/i.test(String(r[iT] || '').trim())).forEach(r => { const d = (at('Bill Date') >= 0 && srDay(r[at('Bill Date')])) || one, q = Math.abs(num(r[at('Sold Qty')])) || 1; if (!d) return;
    (out[d] = out[d] || { h: SR_PRV.map(x => x[0]), r: [] }).r.push(SR_PRV.map(([n], i) => { const v = ix[i] >= 0 ? String(r[ix[i]] ?? '').trim() : ''; return MINUS.includes(n) ? (v === '' ? '' : String(-Math.abs(num(v)))) : n === 'Landing Cost' && line > per && v ? String(Math.round(num(v) / q * 100) / 100) : v; })); });
  return out;
}
//</pure>
async function sendReturns(D, log) {   // only counts are logged, never the lines
  const ds = Object.keys(D).sort(); if (!process.env.SALES_UPLOAD_KEY || !ds.length) return null;
  try { const j = await sheetPost({ action: 'salesret', days: D }); log(`PRV returns sent to the Sheet: ${ds.length} day(s), ${ds.reduce((s, d) => s + D[d].r.length, 0)} line(s); the Sheet holds ${j.days.length} day(s)`); return j.days; }
  catch (e) { log(`PRV returns NOT sent (the rest of the sync is fine): ${e.message}`); return null; }
}
// Old 3004 reports uploaded on the PRV page: the private Sheet gives item code / qty / amount per day only (never customers or bills).
// The returns go to sr3004.json, and a day without any 3112 report also gets its sold units from the 3004 file (man 'sr') until the 3112 report is there.
// A day the sync read from GoAct itself always wins; a day deleted on the PRV page drops off here too.
async function srUploaded(A, today, log) {
  let S = { days: {} }; try { S = JSON.parse(fs.readFileSync(SRF, 'utf8')); } catch (e) { if (fs.existsSync(SRF)) throw e; } S.days = S.days || {}; A.rseen = A.rseen || {};
  let got = 0, skip = 0, gone = 0, fill = 0;
  Object.keys(A.rseen).forEach(d => { if (!A.days[d] || (!S.days[d])) delete A.rseen[d]; });          // its 3112 report was deleted, or it was never written: ask for it again
  for (let round = 0; round < 6; round++) {
    const j = await sheetPost({ action: 'retsum', known: A.rseen, max: 60 });
    if (round === 0 && Array.isArray(j.up)) {
      const mine = Object.keys(S.days).filter(d => S.days[d].up), on = new Set(j.up), all = new Set(j.all || []);
      if (j.all && j.all.length || mine.length <= 7) { mine.forEach(d => { if (!on.has(d)) { delete S.days[d]; delete A.rseen[d]; gone++; } });
        Object.keys(A.man).forEach(d => { if (A.man[d] === 'sr' && !S.days[d]) ['days', 'vals', 'fp', 'fpv', 'full', 'man'].forEach(k => { delete A[k][d]; }); }); }
      const t0 = new Date(Date.parse(today) - 31 * 864e5).toISOString().slice(0, 10);   // a synced day deleted on the PRV page: its lines are fetched again (GoAct still has the last month)
      if (all.size) Object.keys(S.days).forEach(d => { if (d >= t0 && d < today && S.days[d].p && !S.days[d].up && !all.has(d)) delete S.days[d].p; });
    }
    const ds = Object.keys(j.days || {}); if (!ds.length) break;
    ds.forEach(d => { const x = j.days[d], s = x.s || {}; A.rseen[d] = x.at || '1'; if (d >= today) return;
      if (S.days[d] && !S.days[d].up) { skip++; return; }
      const had = (S.days[d] || {}).ret || {}, ret = {}; Object.keys(x.ret || {}).forEach(c => { ret[c] = { ...(had[c] || {}), ...x.ret[c] }; delete ret[c].x; delete ret[c].e; });
      S.days[d] = { at: new Date().toISOString(), sold: Object.values(s.u || {}).reduce((a, b) => a + b, 0), ret, full: 1, p: 1, up: 1 }; got++;
      if (!A.days[d] || A.man[d] === 'sr') { A.days[d] = s.u || {}; A.vals[d] = s.v || {}; A.fp[d] = s.f || {}; A.fpv[d] = s.fv || {}; A.full[d] = 1; A.man[d] = 'sr'; fill++; }
      Object.keys(s.n || {}).forEach(c => { if (!A.names[c]) A.names[c] = s.n[c]; }); });
    if (!j.more) break;
  }
  fs.writeFileSync(SRF, JSON.stringify(S));
  if (got || skip || gone) log(`uploaded 3004 reports: ${got} day(s) added${fill ? `, ${fill} of them without a 3112 report (sold units taken from 3004)` : ''}${skip ? `, ${skip} skipped (already synced from GoAct)` : ''}${gone ? `, ${gone} removed (deleted on the PRV page)` : ''}`);
}
const SRF = 'data/sr3004.json', DATE_LAB = /^\s*(Bill|Invoice|Trans(action)?|Txn|Doc(ument)?|Voucher|Sales?)?\s*Date\s*(Range)?\s*:?\s*$/i;
async function sr3004Get(page, from, to, log, names) {
  await page.goto('about:blank').catch(() => {});
  await page.goto(`${GOACT}/gfc/index.html#/reports/3004?reportName=Sales%20and%20SR%20Summary%20-%20Category%20and%20Itemwise&uiVersion=2`, { waitUntil: 'commit', timeout: 60000 });
  const report = page.frameLocator('#reprortFrame'), body = () => report.locator('body').innerText({ timeout: 10000 }).catch(() => ''), plain = t => t.replace(/\d+/g, '#').replace(/\s+/g, ' ').slice(0, 260);
  let t = ''; for (const end = Date.now() + 90000; Date.now() < end; await sleep(2000)) { t = await body(); if (await report.getByText(DATE_LAB).filter({ visible: true }).count().catch(() => 0)) break; }
  await sleep(2000);
  try { await setRange(report, from, to, log, DATE_LAB, '3004'); } catch (e) { log(`3004 page shows: ${plain(t)}`); throw e; }
  let total = -1, none = 0;
  for (const end = Date.now() + 90000; Date.now() < end; await sleep(2000)) {
    t = await body(); const m = t.match(/Total:\s*([\d,]+)\s*Record/i); if (m) { total = Number(m[1].replace(/,/g, '')); break; }
    if (/No\s*Records\s*Found/i.test(t)) { if (!none) none = Date.now(); else if (Date.now() - none > 20000) { total = 0; break; } } else none = 0;
  }
  if (total < 0) { log(`3004 page shows: ${plain(t)}`); throw new Error('report 3004 did not load'); }
  if (!total) return { heads: [], how: '', lines: 0, items: 0, days: {} };
  await report.locator('li#export').click();
  const btn = report.locator('.sr-exportDiv').filter({ hasText: /export as csv/i }).locator('button.sr-export'); await btn.waitFor({ state: 'visible', timeout: 30000 });
  const [dl] = await Promise.all([new Promise((ok, no) => { const w = setTimeout(() => no(new Error('GoAct did not send the 3004 CSV in time')), 90000), got = x => { clearTimeout(w); ok(x); }; page.once('download', got); page.context().once('page', p => p.once('download', got)); }), btn.click()]);
  const by = {}; Object.keys(names).forEach(c => { const n = (names[c] || [])[0]; if (n) by[n] = n in by ? '' : c; });
  const csv = fs.readFileSync(await dl.path(), 'utf8'), r = srFromReport(csv, n => by[n] || '', from === to ? from : '');
  r.prv = srPrivate(csv, from === to ? from : '');
  if (r.lines < total) throw new Error(`3004 file is incomplete: ${r.lines} of ${total} lines`);
  return r;
}
// After everything else, in its own window: today, and every earlier day not yet fetched after it ended (from 1 Dec 2026, a week at a time).
// On the first sync of a new week the days since last Monday are read once more (like the 3112 Monday check). A failure changes nothing else.
async function sync3004(page, log, mc = null) {   // mc = the month of the full check: its days are read again, only what differs is counted and sent on
  const RG = mc ? mc.r : RG0;
  let S = { days: {} }; try { S = JSON.parse(fs.readFileSync(SRF, 'utf8')); } catch {} S.days = S.days || {};
  const iso = t => new Date(t).toISOString().slice(0, 10), units = o => Object.values(o || {}).reduce((a, b) => a + b, 0);
  const A = JSON.parse(fs.readFileSync('data/sales-actual.json', 'utf8')), today = iso(Date.now() + 330 * 60000), T0 = Date.parse(today + 'T00:00:00Z'), W = wkNow(), mon = Date.parse(W.mon + 'T00:00:00Z'), parts = [];
  const pv = !!process.env.SALES_UPLOAD_KEY && !(S.pno && S.pno.on === today && S.pno.n >= 3);   // the Sheet refused 3 times today: not again before tomorrow
  if (!FINAL && (RG || ONLY !== 'sales')) for (let t = Math.max(Date.parse('2026-12-01T00:00:00Z'), RG ? 0 : T0 - 31 * 864e5); t < T0; t += 864e5) {
    const d = iso(t); if (RG && (d < RG[0] || d > RG[1])) continue; const x = S.days[d] || {}, again = !!RG || W.wd !== 0 && t >= mon - 7 * 864e5 && t < mon && Date.parse(x.at) < mon - 330 * 60000, L = parts[parts.length - 1];
    if (x.full && !again && (x.p || !pv)) continue;                                         // p: the private return lines of the day are on the Sheet
    if (L && Date.parse(d) - Date.parse(L[1]) === 864e5 && Date.parse(d) - Date.parse(L[0]) < 7 * 864e5 && L[0].slice(0, 7) === d.slice(0, 7)) L[1] = d; else parts.push([d, d]);
  }
  if (!mc) parts.push([today, today]); parts.reverse(); await goactLogin(page, log); const t0 = Date.now(); let heads = '';
  for (const [from, to] of parts) {
    if (Date.now() - t0 > (mc ? 14 : RG ? 9 : 4) * 60000) { log('3004: the other days follow in the next sync'); if (mc) mc.bad = 1; else if (RG && RGR) RGR.bad = 1; break; }
    const r = await sr3004Get(page, from, to, log, A.names || {}); if (r.heads.length && !heads) { heads = r.heads.join(' | '); log(`3004 columns: ${heads}`); }
    if (Object.keys(r.days).some(d => d < from || d > to)) throw new Error(`3004 file has days outside ${from} to ${to} - not trusting it`);
    const send = {};
    for (let t = Date.parse(from); t <= Date.parse(to); t += 864e5) {
      const d = iso(t), x = r.days[d] || { sold: {}, ret: {} }, a = (A.days || {})[d] || {}, u = units(x.sold), w = units(a), rq = Object.values(x.ret).reduce((n, y) => n + y.q, 0);
      if (d < today && w >= 20 && (u < w * 0.5 || u > w * 1.5)) { log(`3004 ${d}: ${u} sold, 3112 has ${w} - not trusting it, day left out`); if (mc) mc.bad = 1; continue; }
      const diff = [...new Set([...Object.keys(a), ...Object.keys(x.sold)])].filter(c => (a[c] || 0) !== (x.sold[c] || 0));
      log(`3004 ${d}: sold ${u} (3112: ${w}, ${diff.length} item(s) differ${diff.length ? ': ' + diff.slice(0, 8).map(c => `${c} ${x.sold[c] || 0}/${a[c] || 0}`).join(', ') : ''}), returned ${rq}: ${Object.entries(x.ret).slice(0, 12).map(([c, y]) => `${c} -${y.q}`).join(', ') || 'nothing'}`);
      if (mc) { const o = S.days[d] || {}, R = o.ret || {}, k = [...new Set([...Object.keys(R), ...Object.keys(x.ret)])].filter(c => !R[c] || !x.ret[c] || R[c].q !== x.ret[c].q || Math.abs((R[c].v || 0) - (x.ret[c].v || 0)) > 0.5); mc.fix += k.length; if (k.length) mc.days++; if (!k.length && o.full && o.p) { o.sold = u; continue; } }
      const had = Object.keys((S.days[d] || {}).ret || {}).length; S.days[d] = { at: new Date().toISOString(), sold: u, ret: x.ret, ...(d < today ? { full: 1 } : {}) };
      if (d < today || had || r.prv && r.prv[d]) send[d] = (r.prv || {})[d] || { h: SR_PRV.map(y => y[0]), r: [] };
    }
    if (process.env.SALES_UPLOAD_KEY && Object.keys(send).length) { const ok = await sendReturns(send, log); if (ok) { Object.keys(send).forEach(d => { S.days[d].p = 1; }); delete S.pno; } else S.pno = { on: today, n: (S.pno && S.pno.on === today ? S.pno.n : 0) + 1 }; }
    S.at = new Date().toISOString(); S.source = 'GoAct 3004 Sales and SR Summary'; fs.writeFileSync(SRF, JSON.stringify(S));
  }
  return {};
}
let R4 = null;   // how the 3004 returns report went in this sync: for the Sync status history and the note on the pages
async function step3004() { const ip0 = lastIp; R4 = { ok: false, t0: Date.now() }; try { await run1('3004', (p, l) => { let w; return Promise.race([sync3004(p, l), new Promise((_, no) => { w = setTimeout(() => no(new Error('took too long')), (RG ? 12 : 7) * 60000); })]).finally(() => clearTimeout(w)); }, false, 1, 1); } catch (e) { console.log('3004 failed (nothing else is affected):', e.message); } lastIp = ip0;
  try { const S = JSON.parse(fs.readFileSync(SRF, 'utf8')), t = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), x = (S.days || {})[t]; if (x && Date.parse(x.at) >= R4.t0) { R4.ok = true; R4.q = Object.values(x.ret || {}).reduce((a, y) => a + y.q, 0); } } catch {} }

/* ---- 3137 Purchase R(e) Register -> the owner's separate purchase QC Sheet. Public log: counts and dates only, never suppliers ---- */
const PDATE = /^\s*(Purchase|Inward|Trans(action)?|Created|Entry|Doc(ument)?)?\s*Date\s*(Range)?\s*:?\s*$/i;
const R3137 = { no: '3137', name: 'Purchase%20R(e)%20Register', read: purchasesFromReport }, R3138 = { no: '3138', name: 'Purchase%20Detail%20-%20Itemwise', read: itemsFromReport };
async function get3137(page, from, to, log, R = R3137) {
  const PDATE_LAB = R.lab || PDATE;
  const qlog = m => log(String(m).replace(/>[^<]+</g, '><'));                              // page code without its texts
  await page.goto('about:blank').catch(() => {});
  await page.goto(`${GOACT}/gfc/index.html#/reports/${R.no}?reportName=${R.name}&uiVersion=2`, { waitUntil: 'commit', timeout: 60000 });
  const report = page.frameLocator('#reprortFrame'), body = () => report.locator('body').innerText({ timeout: 10000 }).catch(() => '');
  let shown = false; for (const end = Date.now() + 35000; !shown && Date.now() < end; await sleep(2000)) shown = await report.getByText(PDATE_LAB).filter({ visible: true }).count().catch(() => 0) > 0;
  if (!shown) {   // with nothing bought today the report can open as an empty page with its filter panel closed: open the panel from the filter icon
    const icons = report.locator('li[id*="filter" i], [class*="fa-filter" i], [class*="icon-filter" i], [title*="filter" i], [id*="filter" i]').filter({ visible: true });
    for (let k = 0, n = Math.min(await icons.count().catch(() => 0), 5); !shown && k < n; k++) { await icons.nth(k).click({ timeout: 5000 }).catch(() => {}); await sleep(2500); shown = await report.getByText(PDATE_LAB).filter({ visible: true }).count().catch(() => 0) > 0; if (shown) log(`${R.no}: filter panel opened from icon ${k + 1}`); }
  }
  if (!shown) { const t = await body(), ids = await report.locator('li[id], button[id], a[id]').evaluateAll(L => L.slice(0, 40).map(e => e.id).join(' ')).catch(() => ''); log(`${R.no} page parts: ${ids}`); throw new Error(`report ${R.no} did not show its date filter (frame ${await page.locator('#reprortFrame').count() ? 'present' : 'missing'}, page ${new URL(page.url()).hash.split('?')[0] || '/'}, ${t.length} letters, ${/Main\s*Filters/i.test(t) ? 'filters' : 'no filters'}, ${/Total:/i.test(t) ? 'list' : 'no list'})`); }
  await setRange(report, from, to, qlog, PDATE_LAB, R.no);
  let total = -1, none = 0;
  for (const end = Date.now() + 90000; Date.now() < end; await sleep(2000)) {
    const t = await body(), m = t.match(/Total:\s*([\d,]+)\s*Record/i); if (m) { total = Number(m[1].replace(/,/g, '')); break; }
    if (/No\s*Records\s*Found/i.test(t)) { if (!none) none = Date.now(); else if (Date.now() - none > 20000) { total = 0; break; } } else none = 0;
  }
  if (total < 0) throw new Error(`report ${R.no} did not load`);
  if (!total) return { from, to, rows: [] };
  await report.locator('li#export').click();
  const btn = report.locator('.sr-exportDiv').filter({ hasText: /export as csv/i }).locator('button.sr-export'); await btn.waitFor({ state: 'visible', timeout: 30000 });
  const [dl] = await Promise.all([new Promise((ok, no) => { const w = setTimeout(() => no(new Error(`GoAct did not send the ${R.no} CSV in time`)), 90000), got = x => { clearTimeout(w); ok(x); }; page.once('download', got); page.context().once('page', p => p.once('download', got)); }), btn.click().then(async () => { if (!R.ask) return;   // these reports can ask something before they send the file
    const ok = report.locator('.sr-confirm').filter({ hasText: /^\s*Ok\s*$/i }).filter({ visible: true }).first(); await sleep(3000); if (!await ok.count().catch(() => 0)) return;
    if (R.show) { const x = await ok.evaluate(e => { let m = e; while (m.parentElement && m.innerText.length < 60 && m.tagName !== 'BODY') m = m.parentElement; const c = m.closest('[class*=modal]') || m; return `${c.className} | ${c.innerText.replace(/\s+/g, ' ').slice(0, 700)} | ${[...c.querySelectorAll('input, select')].filter(i => i.offsetParent).slice(0, 12).map(i => `${i.type} ${i.name || i.id} ${i.checked === undefined ? '' : i.checked}`).join('; ')}`; }).catch(e => 'not readable'); log(`${R.no} asks before the export: ${x}`); }
    // "Select the group level to be exported": the last one = every line, not only totals
    const dd = ok.locator('xpath=ancestor::*[.//button[contains(@class,"dropdown-toggle")]][1]').locator('button.dropdown-toggle').filter({ visible: true }).last(); await dd.click({ timeout: 5000 }).catch(() => {}); await sleep(800);
    const li = dd.locator('xpath=..').locator('li').filter({ visible: true }), lv = (await li.allInnerTexts().catch(() => [])).map(x => x.trim()); if (R.show) log(`${R.no} group levels: ${lv.join(' / ').slice(0, 200) || 'none listed'}`);
    if (lv.length) { const l = li.nth(lv.length - 1); await (await l.locator('a').count() ? l.locator('a').first() : l).click({ timeout: 5000 }).catch(() => {}); await sleep(500); }
    await ok.click({ timeout: 5000 }).catch(() => {}); })]);
  const r = R.read(parseCsv(fs.readFileSync(await dl.path(), 'utf8')));
  if (r.from !== from || r.to !== to) throw new Error(`${R.no} file covers ${r.from || '?'} to ${r.to || '?'}, not ${from} to ${to} - not trusting it`);
  if (r.rows.length !== total && !r.sure) throw new Error(`${R.no} file is incomplete: ${r.rows.length} of ${total} ${R === R3137 ? 'purchases' : 'items'}`);   // sure = the file's own totals line fits its lines
  return r;
}
// SALES=pur:<from>:<to> (the Purchases only button, or the purchase Sheet's menu): just those days of 3137
const PRG = (() => { const m = String(process.env.SALES || '').match(/^pur:(\d{4}-\d\d-\d\d):(\d{4}-\d\d-\d\d)$/); if (!m) return null; const T = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), f = m[1] < '2026-12-01' ? '2026-12-01' : m[1], t = m[2] > T ? T : m[2];
  return isNaN(Date.parse(f)) || isNaN(Date.parse(t)) || f > t || Date.parse(t) - Date.parse(f) > 62 * 864e5 ? null : [f, t]; })();
// 3137 runs on its own, never inside a stock sync (juhain, 29 Dec 2026): SALES=auto = the automatic one, every 15 minutes (started by the All in one Sheet), fin:1 / fin:2 = the two compulsory
// ones of the day, pur = by hand. They run beside a stock sync, write nothing into this repo, and tell the All in one Sheet each step and how it went (Sync status shows that history)
const FIN = /^fin:[12]$/.test(process.env.SALES || '') ? Number(process.env.SALES.slice(4)) : 0, KIND = FIN ? String(FIN) : process.env.SALES === 'auto' ? 'a' : /^pur(:|$)/.test(process.env.SALES || '') ? 'h' : '';
// the step this sync is at, for the time left on the phone page and in the purchase Sheet
const PG = makeSteps({ kind: FIN ? 'fin' : KIND === 'a' ? 'auto' : 'pur', run: process.env.GITHUB_RUN_ID || '', again: process.env.RETRY_RUN === '1',
  post: process.env.SALES_UPLOAD_KEY && process.env.GITHUB_RUN_ID ? sheetPost : null, tell: process.env.PURCHASE_SHEET_URL ? purchasePost : null });
const Q37 = {};   // { first day: pieces of each purchase in 3137 }, to compare 3138 with; only the number of differences is logged
// the days each report still needs (action needs of the purchase Sheet); without an answer the whole month is read, as always before
let NEED = {};
async function readNeeds(log) { if (PRG || !process.env.PURCHASE_SHEET_URL) return; try { NEED = await purchasePost({ action: 'needs' }); log(`days still to read: 3137 ${NEED.p || 'all'}, 3138 ${NEED.i || 'all'}, 3239 ${NEED.r || 'all'}`); } catch (e) { log(`purchase Sheet did not say which days it needs - reading the whole month (${String(e.message).slice(0, 60)})`); } }
let PU = null;   // how the purchases went in this sync, for Sync status: { ok, added, why }, counts only
// when 3137 is read next, for the Sheet's note
function purNext() { const x = PG.info(); try { return nextSync(Date.now(), x.next === undefined ? Date.parse(RUN_START) + 15 * 60000 : x.next, x.times); } catch { return ''; } }
async function sync3137(page, log) {
  PG.step('login'); await goactLogin(page, log); await readNeeds(log); PG.step('open');
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const ranges = PRG ? [PRG] : purchaseDays(today, NEED.p), last = ranges[ranges.length - 1][1];
  let n = 0;
  for (const [from, to] of ranges) {
    let r; try { r = await get3137(page, from, to, log).catch(e => { log(`3137: ${String(e.message).split('\n')[0]} - opening the report once more`); return get3137(page, from, to, log); }); } catch (e) { if (to === last) throw e; log(`3137 ${from} to ${to} not read (this month still is): ${String(e.message).split('\n')[0]}`); continue; }
    log(`3137 ${from} to ${to}: ${r.rows.length} purchase(s) in GoAct${Object.keys(r.late || {}).length ? '; entered on another day than their date (days later: purchases): ' + Object.entries(r.late).map(x => x.join(': ')).join(', ') : ''}`); n += r.rows.length; Q37[from] = new Map(r.rows.map(x => [String(x.s), Number(x.q)])); if (to === last) { PG.step('enter'); }
    if (!process.env.PURCHASE_SHEET_URL) { log('no PURCHASE_SHEET_URL secret - nothing sent'); continue; }
    const j = await purchasePost({ action: 'purchases', from, to, rows: r.rows, run: PG.id, next: purNext(), ...(FIN ? { fin: FIN } : {}) });
    if (!j.fin) log(j.finErr ? `compulsory syncs NOT booked: ${String(j.finErr).slice(0, 80)}` : 'purchase Sheet: this script version has no compulsory syncs yet');
    if (j.fin) { PU.fin = j.fin; log(`compulsory syncs at ${j.fin.t.join(' and ')}, booked: ${j.fin.next.join(', ')}`); }
    for (const x of j.finLog || []) if (x) log(`compulsory sync, last try by the purchase Sheet: ${String(x).slice(0, 200)}`);
    PU.added += j.added || 0; log(j.added ? `purchase Sheet: ${j.added} new purchase(s) entered` : 'purchase Sheet: no new purchase to enter'); log(j.back === undefined ? 'purchase Sheet: older script version' : `purchase Sheet: ${j.back} changed cell(s) put back to GoAct`);
  }
  PG.step('done'); return {};
}
// a failure here changes nothing else: the next sync reads the whole month again, so nothing is missed
async function step3137() {
  const ip0 = lastIp; let err = ''; PU = { ok: false, added: 0 };
  await run1('3137', async (p, l) => { let w; try { return await Promise.race([sync3137(p, l), new Promise((_, no) => { w = setTimeout(() => no(new Error('took too long')), 6 * 60000); })]); } catch (e) { err = String(e.message).split('\n')[0]; throw new Error(err); } finally { clearTimeout(w); } }, false, 1, 1);
  lastIp = ip0; PU.ok = !err; if (err) PU.why = /^purchase Sheet/.test(err) ? 'sheet' : 'goact';
  if (err && process.env.PURCHASE_SHEET_URL && !/^purchase Sheet/.test(err)) await purchasePost({ action: 'fail', next: purNext() }).catch(() => {});   // the Sheet's note says GoAct could not be read
}

// 3138 Purchase Detail - Itemwise (juhain, 31 Dec 2026): the items of each purchase, for the QC check on the phone page. Read after 3137 is finished, with a login of its own, so neither can harm the other.
// Its lines (supplier, prices) go straight into a hidden tab of the purchase Sheet; here only counts
let IT = '';   // how it went, for the history: the number of new lines, or g / s = GoAct / the purchase Sheet did not answer
async function sync3138(page, log) {
  await goactLogin(page, log);
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), ranges = PRG ? [PRG] : purchaseDays(today, NEED.i), last = ranges[ranges.length - 1][1]; let add = 0;
  for (const [from, to] of ranges) {
    let r; try { r = await get3137(page, from, to, log, R3138).catch(e => { log(`3138: ${String(e.message).split('\n')[0]} - opening the report once more`); return get3137(page, from, to, log, R3138); }); } catch (e) { if (to === last) throw e; log(`3138 ${from} to ${to} not read (this month still is): ${String(e.message).split('\n')[0]}`); continue; }
    log(`3138 ${from} to ${to}: ${r.rows.length} item line(s) of ${new Set(r.rows.map(x => x.s)).size} purchase(s) in GoAct`);
    if (Q37[from]) {
      if (!r.rows.length && Q37[from].size) throw new Error('3138 is empty although 3137 has purchases - not trusting it');
      const got = new Map(), no = k => r.rows.filter(x => !x[k]).length; for (const x of r.rows) got.set(String(x.s), (got.get(String(x.s)) || 0) + x.q);
      log(`3138 against 3137: ${[...Q37[from]].filter(([k, q]) => got.has(k) && Math.abs(got.get(k) - q) > 0.01).length} purchase(s) with other pieces, ${[...Q37[from].keys()].filter(k => !got.has(k)).length} without items; lines without code ${no('c')}, name ${no('n')}, purchase price ${no('pp')}, selling price ${no('sell')}, MRP ${no('mrp')}`);
    }
    if (!process.env.PURCHASE_SHEET_URL) { log('no PURCHASE_SHEET_URL secret - nothing sent'); continue; }
    const j = await purchasePost({ action: 'items', from, to, rows: r.rows }); add += j.added || 0; log(j.same ? 'purchase Sheet: no change in the items' : `purchase Sheet: ${j.added} new item line(s), ${j.changed} changed, ${j.gone} gone`);
  }
  IT = add; return {};
}
async function step3138() {
  const ip0 = lastIp; IT = 'g';
  await run1('3138', async (p, l) => { let w; try { return await Promise.race([sync3138(p, l), new Promise((_, no) => { w = setTimeout(() => no(new Error('took too long')), 5 * 60000); })]); } catch (e) { const m = String(e.message).split('\n')[0]; IT = /^purchase Sheet/.test(m) ? 's' : 'g'; throw new Error(m); } finally { clearTimeout(w); } }, false, 1, 1);
  lastIp = ip0;
}

/* ---- 3332 Opening Stock Purchase Entry -> data/opening.json: only day, item code, name, units and the website price. The very last part of a stock sync, with a login and window of its own and one try of at
   most 3 minutes: when it fails or is slow the stock, sales and returns are saved as always, the last good copy stays, and the next sync reads the missed days again ---- */
const ANYDATE = /^\s*([A-Za-z]+\s+){0,3}Date\s*(Range)?\s*:?\s*$/i;
const OPF = 'data/opening.json', R3332 = { no: '3332', name: 'Opening%20Stock%20Purchase%20Entry', lab: ANYDATE, ask: 1, read: openingFromReport };
let R5 = null;   // how it went in this sync, for Sync status
async function sync3332(page, log) {
  let O = {}; try { O = JSON.parse(fs.readFileSync(OPF, 'utf8')); } catch {}
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), price = {}, P = parseCsv(fs.readFileSync('data/products-export.csv', 'utf8')), si = P[0].indexOf('sku'), pi = P[0].indexOf('price_in_inr');
  P.slice(1).forEach(r => { if (r[si]) price[r[si].trim()] = Number(r[pi]) || 0; });
  await goactLogin(page, log);
  let off = []; try { off = (JSON.parse(fs.readFileSync(META, 'utf8')).goact || {}).off || []; } catch {}
  for (const [from, to] of openingRanges(today, { read: O.read, off, all: process.env.SALES === 'op' })) {
    const r = await get3137(page, from, to, log, R3332); if (!r.rows.length && Object.keys(O.days || {}).reduce((a, d) => a + (d >= from && d <= to ? Object.keys(O.days[d]).length : 0), 0) >= 20) throw new Error('3332 came back empty although it had entries before - not trusting it'); O = mergeOpening(O, { ...r, from, to }, price, new Date().toISOString()); if (to === today) O.read = today;
    log(`3332 ${from} to ${to}: ${r.rows.length} line(s), ${r.rows.reduce((a, x) => a + x.q, 0)} unit(s) put in as opening stock`);
  }
  return { O };
}
async function step3332() {
  const ip0 = lastIp; R5 = { ok: false };
  const r = await run1('3332', async (p, l) => { let w; try { return await Promise.race([sync3332(p, l), new Promise((_, no) => { w = setTimeout(() => no(new Error('took too long')), 3 * 60000); })]); } finally { clearTimeout(w); } }, false, 1, 1);
  if (r.ok) try { fs.writeFileSync(OPF, JSON.stringify(r.O)); const t = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), u = d => Object.values(r.O.days[d] || {}).reduce((a, x) => a + x, 0); R5 = { ok: true, q: u(t), mq: Object.keys(r.O.days).filter(d => d.slice(0, 7) === t.slice(0, 7)).reduce((a, d) => a + u(d), 0) }; } catch (e) { console.log('3332 not saved:', e.message); }
  lastIp = ip0;
}

// 3239 (juhain, 31 Dec 2026): the purchase returns, for Purchase rep PRV and the stock pages. Read last, own login, own time limit. Supplier and amounts go only into the closed box of the purchase Sheet
let RT = '';   // how it went, for the history: the number of new return lines, or g / s
async function sync3239(page, log) {
  await goactLogin(page, log);
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), ranges = PRG ? [PRG] : purchaseDays(today, NEED.r), last = ranges[ranges.length - 1][1], R3239 = { no: '3239', name: NAMES[3239], lab: ANYDATE, ask: 1, read: returnsFromReport }; let add = 0;
  for (const [from, to] of ranges) {
    let r; try { r = await get3137(page, from, to, log, R3239).catch(e => { log(`3239: ${String(e.message).split('\n')[0]} - opening the report once more`); return get3137(page, from, to, log, R3239); }); } catch (e) { if (to === last) throw e; log(`3239 ${from} to ${to} not read (the newer days still are): ${String(e.message).split('\n')[0]}`); continue; }
    if (r.rows.some(x => x.d < from || x.d > to)) throw new Error(`3239 file has days outside ${from} to ${to} - not trusting it`);
    log(`3239 ${from} to ${to}: ${r.rows.length} purchase return line(s), ${r.rows.reduce((a, x) => a + x.q, 0)} unit(s)`);
    if (!process.env.PURCHASE_SHEET_URL) { log('no PURCHASE_SHEET_URL secret - nothing sent'); continue; }
    const j = await purchasePost({ action: 'returns', from, to, rows: r.rows }); add += j.added || 0; log(j.same ? 'purchase Sheet: no change in the returns' : `purchase Sheet: ${j.added} new return line(s), ${j.changed} changed, ${j.gone} gone`);
  }
  RT = add; return {};
}
async function step3239() {
  const ip0 = lastIp; RT = 'g';
  await run1('3239', async (p, l) => { let w; try { return await Promise.race([sync3239(p, l), new Promise((_, no) => { w = setTimeout(() => no(new Error('took too long')), 4 * 60000); })]); } catch (e) { const m = String(e.message).split('\n')[0]; RT = /^purchase Sheet/.test(m) ? 's' : 'g'; throw new Error(m); } finally { clearTimeout(w); } }, false, 1, 1);
  lastIp = ip0;
}

// 3119 Current Stock - IMEI No wise (juhain, 1 Jan 2027: "imei match first"): which IMEI or serial number belongs to which MR, for Scan QC on the phone page. The very last part of a 3137 sync, own login, own time limit, one try:
// when it fails nothing else is affected and the phones keep the list they had. It knows no dates and shows only what is in stock now. IMEIs go only into the closed box of the purchase Sheet; here only counts
let IMALL = [];   // every piece in stock: { item code, name, IMEI }
async function read3119(page, log) {
  await page.goto('about:blank').catch(() => {}); await page.goto(`${GOACT}/gfc/index.html#/reports/3119?reportName=3119&uiVersion=2`, { waitUntil: 'commit', timeout: 60000 });
  const report = page.frameLocator('#reprortFrame'); let total = 0;
  for (const end = Date.now() + 40000; !total && Date.now() < end; await sleep(1500)) { const m = (await report.locator('body').innerText({ timeout: 10000 }).catch(() => '')).match(/Total:\s*([\d,]+)\s*Record/i); if (m) total = Number(m[1].replace(/,/g, '')); }
  if (!total) throw new Error('report 3119 did not load'); await report.locator('li#export').click();
  const btn = report.locator('.sr-exportDiv').filter({ hasText: /export as csv/i }).locator('button.sr-export'); await btn.waitFor({ state: 'visible', timeout: 30000 });
  const dl = new Promise((ok, no) => { const w = setTimeout(() => no(new Error('GoAct did not send the 3119 CSV in time')), 80000), got = x => { clearTimeout(w); ok(x); }; page.once('download', got); page.context().once('page', p => p.once('download', got)); }); dl.catch(() => {}); await btn.click();
  const ok = report.locator('.sr-confirm').filter({ hasText: /^\s*Ok\s*$/i }).filter({ visible: true }).first(); await sleep(3000);
  if (await ok.count().catch(() => 0)) {   // "Select the group level to be exported": the last one = every piece
    const dd = ok.locator('xpath=ancestor::*[.//button[contains(@class,"dropdown-toggle")]][1]').locator('button.dropdown-toggle').filter({ visible: true }).last(); await dd.click({ timeout: 5000 }).catch(() => {}); await sleep(800);
    const li = dd.locator('xpath=..').locator('li').filter({ visible: true }), n = await li.count().catch(() => 0); if (n) { const l = li.nth(n - 1); await (await l.locator('a').count() ? l.locator('a').first() : l).click({ timeout: 5000 }).catch(() => {}); await sleep(500); } await ok.click({ timeout: 5000 }).catch(() => {});
  }
  const r = imeisFromReport(parseCsv(fs.readFileSync(await (await dl).path(), 'utf8'))); if (r.all < total * 0.9) throw new Error(`3119 file is incomplete: ${r.all} of ${total}`); log(`3119: ${r.all} piece(s) in stock, ${r.rows.length} of them from purchases`); IMALL = r.any; return r.rows;
}
// Which model the first 8 digits of an IMEI stand for, by what the pieces in stock say, and the pieces that do not fit (juhain's check without scanning, 1 Jan 2027).
// tac = [[8 digits, an item code of that model]]: only beginnings of at least 4 pieces that (nearly) all say the same model; one that several models share is left out.
// odd = [[MR number, day, item code, item code of the model it looks like, pieces, last 5 digits, 'o' = by our own pieces / 'w' = by the public list of IMEI beginnings]]. Better none than a wrong one: two models that share a beginning anywhere never accuse each other.
// The log is public: numbers only, no model, no MR
export async function imeiModels(all, rows, log) {
  await import('../lib/scan/core.js'); await import('../lib/scan/name.js'); const { GWScan: S, GWName: N } = globalThis, CN = {}, T = new Map(), W = {}, same = (a, b) => /^(same|net)$/.test(N.cmp(a, b)), mod = c => { const p = CN[c] && S.parts(CN[c].replace(/^-/, '')); return p && p.v ? p.m.trim() : ''; };
  for (const f of ['item-list', 'item-list-fp', 'item-list-fps']) fs.readFileSync(`data/${f}.csv`, 'utf8').split('\n').forEach(l => { const x = l.match(/^M-[^,]*,[^,]*,(\d+),(?:"([^"]*)"|([^,]*)),/); if (x) CN[x[1]] = x[2] || x[3]; });
  fs.readFileSync('scantest/models.txt', 'utf8').split('\n').forEach(l => { const q = l.lastIndexOf('|'); let a = 0; l.slice(q + 1).split(',').forEach(h => { a += parseInt(h, 16); W[String(a).padStart(8, '0')] = l.slice(0, q); }); });
  const ONE = {}; Object.keys(CN).forEach(c => { const m = mod(c); if (m && !ONE[m]) ONE[m] = c; }); const MM = Object.keys(ONE), mrOf = {}; rows.forEach(r => { mrOf[r.i] = [(String(r.mr).match(/\d+(?=\D*$)/) || [''])[0], r.d]; });
  let n = 0, plain = 0; all.forEach(x => { const m = mod(x.c); if (!m) return; if (!S.luhn(x.i)) return void plain++; n++; const t = x.i.slice(0, 8); if (!T.has(t)) T.set(t, []); T.get(t).push({ m, c: x.c, i: x.i }); });
  const tac = [], odd = {}, PAIR = [], big = new Map(); let shared = 0, web = 0, wgroups = 0, seen = 0;
  const put = (p, c, how) => { const r = mrOf[p.i] || ['', '']; const k = [r[0], r[1], p.c, c, how].join('|'); (odd[k] = odd[k] || []).push(p.i.slice(-5)); };
  T.forEach((L, t) => { const G = []; L.forEach(p => { const g = G.find(g => same(g.m, p.m)); g ? g.L.push(p) : G.push({ m: p.m, c: p.c, L: [p] }); }); G.sort((a, b) => b.L.length - a.L.length); big.set(t, G); if (L.length < 4) return; if (G[0].L.length < L.length * .9) { shared++; G.forEach((a, i) => G.slice(i + 1).forEach(b => PAIR.push([a.m, b.m]))); } else tac.push([t, G[0].c]); });
  const pair = (a, b) => PAIR.some(([x, y]) => same(x, a) && same(y, b) || same(x, b) && same(y, a)), no = (a, b, w) => (w ? N.cmp(a, b) === 'other' : !same(a, b)) && !pair(a, b);
  const own = new Set(tac.map(x => x[0])); big.forEach((G, t) => { const w = W[t], Y = w ? MM.filter(m => N.cmp(m, w) === 'same')[0] : '';
    if (own.has(t)) { seen += G.reduce((a, g) => a + g.L.length, 0); G.slice(1).forEach(g => { if (no(g.m, G[0].m) && !(Y && same(Y, g.m))) g.L.forEach(p => put(p, G[0].c, 'o')); }); }
    // the public list names a model that we sell too, and it is another one: counts only when all such pieces came with one purchase, a mistake at entry; the same answer in several purchases is the list's mistake
    if (Y && no(G[0].m, Y, 1)) { const M = new Set(G[0].L.map(p => (mrOf[p.i] || ['?'])[0])); web += G[0].L.length; wgroups++; if (M.size === 1 && !M.has('?')) G[0].L.forEach(p => put(p, ONE[Y], 'w')); } else if (Y && !own.has(t)) seen += G[0].L.length; });
  const O = Object.keys(odd).map(k => { const x = k.split('|'); return [x[0], x[1], x[2], x[3], odd[k].length, odd[k].slice(0, 12).join(' '), x[4]]; }), sum = h => O.filter(x => x[6] === h).reduce((a, x) => a + x[4], 0);
  log(`3119: ${n} phone(s) with an IMEI, ${plain} with another number, ${seen} could be compared; ${tac.length} beginnings mean one model, ${shared} are shared by several. Looks wrong: ${sum('o')} by our own pieces, ${sum('w')} by the public list (${web} in ${wgroups} beginning(s) before the one purchase rule)`);
  return { tac: tac.sort((a, b) => a[0] < b[0] ? -1 : 1), odd: O, all: n, seen };
}
async function sync3119(page, log) {
  await goactLogin(page, log); const from = new Date(Date.now() + 330 * 60000 - 45 * 864e5).toISOString().slice(0, 10), R = await read3119(page, log).catch(e => { log(`3119: ${String(e.message).split('\n')[0]} - opening the report once more`); return read3119(page, log); }), rows = imeiLines(R, from);
  if (!rows.length) throw new Error('3119 has no piece of the last days - not trusting it');
  let I = null; try { I = await imeiModels(IMALL, R, log); } catch (e) { log('IMEI beginnings not worked out: ' + String(e.message).slice(0, 80)); }
  const j = await purchasePost({ action: 'imeis', from, rows, ...(I && I.tac.length ? { tac: I.tac, odd: I.odd, seen: [I.all, I.seen] } : {}) }); log(`purchase Sheet: ${j.n} piece(s) of ${new Set(rows.map(r => r[0] + r[1])).size} MR(s) ${j.months ? 'saved' : 'checked, nothing new'}`); return {};
}
// after new purchases, and at least once an hour (the purchase Sheet's answer g)
async function step3119() {
  if (!process.env.PURCHASE_SHEET_URL || NEED.g === undefined || !(NEED.g || PU.added)) return; const ip0 = lastIp;
  await run1('3119', async (p, l) => { let w; try { return await Promise.race([sync3119(p, l), new Promise((_, no) => { w = setTimeout(() => no(new Error('took too long')), 4 * 60000); })]); } finally { clearTimeout(w); } }, false, 1, 1);
  lastIp = ip0;
}

/* ---- first test of a report nobody has opened from here yet: the log is public, so never a value of the file, only its shape ---- */
const NAMES = { 3332: 'Opening%20Stock%20Purchase%20Entry', 3239: 'Purchase%20and%20PR%20Summary%20-%20Categorywise' };
async function testReports(list) {
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), from = today.slice(0, 8) + '01';
  for (const no of list) await run1(no, async (page, log) => {
    let keep = null; const t0 = Date.now(), R = { no, name: NAMES[no] || no, lab: ANYDATE, ask: 1, show: 1, read: rows => { keep = rows; const s = shape(rows); return { from, to: today, rows: rows.slice(s.hi + 1), sure: 1 }; } };
    await goactLogin(page, log); log(`logged in after ${Math.round((Date.now() - t0) / 1000)} s`);
    const net = [], path = u => { try { const x = new URL(u); return x.protocol + '//' + x.host + x.pathname.replace(/[0-9a-f-]{16,}/gi, '#').slice(0, 110); } catch { return '?'; } };   // paths only, never the part after ?
    page.context().on('response', async r => { const q = r.request(); if (/^(image|font|stylesheet|script|media)$/.test(q.resourceType())) return; const h = r.headers(), o = { t: Date.now(), s: `${q.method()} ${path(r.url())} ${r.status()} ${(h['content-type'] || '').split(';')[0]} ${h['content-length'] || ''}` }; net.push(o);
      if (/\/(reportdata|meta\/|settings)$/.test(path(r.url()).replace(/\?.*/, ''))) { const j = await r.json().catch(() => null), K = new Set(); (function w(x, d) { if (!x || typeof x !== 'object' || d > 7) return; if (Array.isArray(x)) return x.slice(0, 80).forEach(y => w(y, d + 1)); for (const k in x) { if (!/^\d+$/.test(k)) K.add(k); w(x[k], d + 1); } })(j, 0); log(`${no} ${path(r.url()).split('/').pop() || 'meta'} fields: ${[...K].join(', ').slice(0, 2500)}`);
        if (/meta\/$/.test(path(r.url()))) { const H = new Set(); (function w(x, d) { if (!x || typeof x !== 'object' || d > 8) return; for (const k in x) { const v = x[k]; if (typeof v === 'string' && /^(columnName|displayName|header|headerName|title|label|caption|name|alias)$/i.test(k) && v.length < 45) H.add(v); else w(v, d + 1); } })(j, 0); log(`${no} meta names: ${[...H].join(' | ').slice(0, 3300)}`); } }
      if (/json|text\/plain/.test(h['content-type'] || '')) { const b = await r.text().catch(() => ''); o.s += ` ${b.length} letters`; const m = b.length < 600 && b.match(/"(message|msg|error|errorMessage|status|statusMessage)"\s*:\s*"([^"]{1,120})"/i); if (m) o.s += ` ${m[1]}: ${m[2]}`; } });
    page.context().on('requestfailed', q => net.push({ t: Date.now(), s: `${q.method()} ${path(q.url())} FAILED ${(q.failure() || {}).errorText || ''}` })); page.on('dialog', d => log(`message box: ${d.type()}`)); page.context().on('page', p => log(`new window ${path(p.url())}`));
    try { await get3137(page, from, today, log, R); } catch (e) {
      const fr = page.frameLocator('#reprortFrame'), T = await fr.locator('body').innerText({ timeout: 5000 }).catch(() => ''); log(`${no} records: ${(T.match(/Total:\s*[\d,]+\s*Record/i) || ['?'])[0]}`);
      for (const [nm, l] of [['frame', fr], ['page', page]]) { const x = await l.locator('button, [class*="modal" i] label, [class*="modal" i] h4, [class*="dialog" i] h4, .sr-exportDiv, [class*="toast" i], [class*="alert" i], [class*="loader" i]').filter({ visible: true }).evaluateAll(L => L.slice(0, 40).map(e => `${e.tagName}.${String(e.className).slice(0, 40)}: ${e.innerText.replace(/\s+/g, ' ').slice(0, 90)}`)).catch(() => []); x.forEach(y => log(`${no} ${nm} shows ${y}`)); }
      net.slice(-25).forEach(o => log(`${no} -${Math.round((Date.now() - o.t) / 1000)} s ${o.s}`)); throw e; }
    log(`file here after ${Math.round((Date.now() - t0) / 1000)} s`);
    if (!keep) return log(`${no}: no records from ${from} to ${today}`), {};
    const s = shape(keep); log(`${no}: ${s.lines} line(s), column names in line ${s.hi + 1}, the file says ${s.from || '?'} to ${s.to || '?'}`);
    s.cols.forEach((c, i) => log(`${no} column ${i + 1}: ${c.name} | filled ${c.full} | different ${c.different} | ${c.kinds}`));
    if (no === '3332') { const r = openingFromReport(keep), D = {}; r.rows.forEach(x => { const d = D[x.d] = D[x.d] || [0, 0]; d[0]++; d[1] += x.q; }); log(`3332 read: ${r.rows.length} entries, ${r.rows.reduce((a, x) => a + x.q, 0)} units, ${r.rows.filter(x => x.n).length} with a name, total fits: ${!!r.sure}`); log(`3332 by day (entries, units): ${Object.keys(D).sort().map(d => `${d.slice(8)}: ${D[d].join(', ')}`).join(' | ')}`); }
    if (no === '3239') { const ci = s.cols.findIndex(c => /^item code$/i.test(c.name)), q = s.cols.findIndex(c => /^total qty$/i.test(c.name)); let t = ''; const D = {}; keep.slice(s.hi + 1).forEach(r => { if (!String(r[ci] || '').trim()) { t = String(r[0]).trim().slice(0, 30); D[t] = [0, r[q]]; } else (D[t] = D[t] || [0, 0])[0]++; }); log(`3239 kinds (lines, units): ${Object.keys(D).map(k => `${k}: ${D[k].join(', ')}`).join(' | ')}`); }
    return {};
  }, false, 1, 1);
}

// Monday check (owner): every bill day from last Monday up to yesterday is downloaded from 3112 again, because a returned / cancelled / late bill changes
// its own bill day later. Runs in its own window AFTER the daily report, the previous-day report and the EMI upload, so it can never hold them up or change them.
// Once a week: Monday, or the next day it works (never Sunday), up to 3 tries a day. A failed or odd download keeps the saved days.
const wkNow = () => { const T = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), t = Date.parse(T + 'T00:00:00Z'), wd = new Date(t).getUTCDay(); return { today: T, wd, mon: new Date(t - ((wd + 6) % 7) * 864e5).toISOString().slice(0, 10) }; };
function weekDue() {
  const W = wkNow(); let A = {}; try { A = JSON.parse(fs.readFileSync('data/sales-actual.json', 'utf8')); } catch { return false; }
  const k = A.rechk && A.rechk.w === W.mon ? A.rechk : {}; return W.wd !== 0 && !k.ok && !(k.on === W.today && k.n >= 3);
}
async function weekCheck(page, log, rg = null, mc = null) {   // rg = [from, to]: the days picked on the website's Sales report only button
  const NM = mc ? '3112 full month' : rg ? '3112 check of the picked days' : '3112 Monday check';
  const F = 'data/sales-actual.json', A = JSON.parse(fs.readFileSync(F, 'utf8')), W = wkNow(), RT = loadReturns(), iso = t => new Date(t).toISOString().slice(0, 10), T0 = Date.parse(W.today + 'T00:00:00Z');
  ['vals', 'fp', 'fpv', 'full', 'man', 'names'].forEach(k => { A[k] = A[k] || {}; });
  const rk = !rg && A.rechk && A.rechk.w === W.mon ? A.rechk : { w: W.mon, done: [], chg: 0 }; if (rk.on !== W.today) { rk.on = W.today; rk.n = 0; } rk.n++; if (!rg) A.rechk = rk;
  const units = o => Object.values(o || {}).reduce((x, y) => x + y, 0), first = rg ? rg[0] : iso(Date.parse(W.mon + 'T00:00:00Z') - 7 * 864e5), last = rg && rg[1] < iso(T0 - 864e5) ? rg[1] : iso(T0 - 864e5), want = [], PRV = {}, changed = []; let bad = 0, n0 = 0;
  fs.writeFileSync(F, JSON.stringify(A));                                  // the try is counted even if this step is cut off
  for (let t = Date.parse(first + 'T00:00:00Z'); t < T0; t += 864e5) { const d = iso(t); if (rg ? d <= last : A.days[d] && A.full[d] && !A.man[d] && !rk.done.includes(d)) want.push(d); }
  log(`${NM}: ${first} to ${last}, ${want.length} day(s) to check`);
  const same = (a, b) => { const k = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]); for (const x of k) if (Math.abs(((a || {})[x] || 0) - ((b || {})[x] || 0)) > 0.005) return false; return true; };
  if (want.length) { await goactLogin(page, log); await open3112(page, log); }
  const t0 = Date.now();
  while (want.length && Date.now() - t0 < (mc ? 18 : 8) * 60000) {
    const from = want[0], lim = iso(Date.parse(from + 'T00:00:00Z') + 6 * 864e5), mine = []; while (want.length && want[0] <= lim && want[0].slice(0, 7) === from.slice(0, 7)) mine.push(want.shift());
    try {
      await page.reload({ waitUntil: 'commit', timeout: 60000 });
      const report = page.frameLocator('#reprortFrame');
      for (const end = Date.now() + 120000; Date.now() < end; await sleep(2000)) if (/Bill\s*Date/i.test(await report.locator('body').innerText({ timeout: 10000 }).catch(() => ''))) break;
      await sleep(2000);
      const r = await export3112Range(page, report, from, mine[mine.length - 1], log, mc ? d => !units(A.days[d]) : undefined), all = {}, allV = {};
      Object.assign(A.names, r.names || {});
      mine.forEach(d => { const n = (r.days || {})[d] || {}, was = units(A.days[d]), is = units(n);
        if (badDay(A.days[d], n)) { bad++; log(`${NM} ${d}: ${is} units instead of ${was} - not believable, the saved day is kept`); return; }
        rk.done.push(d); RT.chk[d] = new Date().toISOString(); if (rg) { A.days[d] = A.days[d] || {}; A.full[d] = 1; delete A.man[d]; }
        if (same(A.days[d], n) && same(A.vals[d], (r.vals || {})[d]) && same(A.fp[d], (r.fp || {})[d]) && same(A.fpv[d], (r.fpv || {})[d])) return;
        if (mc) { const a = A.days[d] || {}, v = A.vals[d] || {}, w = (r.vals || {})[d] || {}; mc.days++; mc.fix += Math.max(1, [...new Set([...Object.keys(a), ...Object.keys(n)])].filter(c => (a[c] || 0) !== (n[c] || 0) || Math.abs((v[c] || 0) - (w[c] || 0)) > 0.005).length); }
        all[d] = n; allV[d] = (r.vals || {})[d] || {}; if ((r.detail || {})[d]) PRV[d] = { h: r.dHeads, r: r.detail[d] }; changed.push(`${d} ${was} -> ${is} units`); });
      n0 += noteReturns(RT, A, all, allV, A.names, new Date().toISOString(), W.today).length;
      Object.keys(all).forEach(d => { A.days[d] = all[d]; A.vals[d] = allV[d]; A.fp[d] = (r.fp || {})[d] || {}; A.fpv[d] = (r.fpv || {})[d] || {}; });
    } catch (e) { bad++; log(`${NM} ${mine[0]} to ${mine[mine.length - 1]} failed (the saved days are kept): ${e.message}`); }
  }
  // the private sale lines first: when the Sheet does not take them nothing is saved here either, so the next try finds the same differences again
  if (mc && Object.keys(PRV).length && process.env.SALES_UPLOAD_KEY) { let ok = null; for (let k = 0; !ok && k < 3; k++) { if (k) await sleep(20000); ok = await sendDetail(PRV, log); } if (!ok) throw new Error('the private Sheet file did not take the corrected days'); }
  if (!bad && !want.length) rk.ok = 1; rk.chg += n0;
  if (!rg) RT.week = { at: new Date().toISOString(), w: W.mon, from: first, to: iso(T0 - 864e5), days: rk.done.length, chg: rk.chg, ok: rk.ok || 0 };
  fs.writeFileSync(F, JSON.stringify(A)); saveReturns(RT);
  log(`${NM}: ${rk.done.length} day(s) checked, ${n0} item line(s) corrected${changed.length ? ' (' + changed.join(', ') + ')' : ''}${rk.ok ? '' : ' - not complete, tried again later'}`);
  if (!mc && Object.keys(PRV).length) await sendDetail(PRV, log);
  return { days: rk.done.length, chg: n0, bad: bad || want.length ? 1 : 0 };
}

/* ------------------------- Auto EMI upload ---------------------------- */
// Same rules as the website's EMI upload page (manual converter): M-SMARTPHONE lines whose Bill Remarks start with the
// order number -> Order Number, Item Code, IMEI (IMEI NO 1). The file only lives in a temp folder and is never saved to the repo,
// and the log only ever shows counts (the repo and its logs are public).
let EMI_JOB = null, EMI_TEST = null, EMI_HAND = false;
// this run is the retry that a failed EMI upload handed over (then it may run after 12 noon and after 2 tries)
const EMI_HANDED = (() => { try { return !!process.env.RETRY_RUN && !!JSON.parse(fs.readFileSync('data/last-sync.json', 'utf8')).emiRetry; } catch { return false; } })();
function emiRows(heads, lines) {   // exactly the manual converter (emi/index.html): same filter, same values, duplicates left as they are
  const ix = n => heads.findIndex(h => String(h).toLowerCase() === n.toLowerCase());
  const M = ix('TYPE OF MATERIAL'), B = ix('Bill Remarks'), C = ix('Item Code'), I = ix('IMEI NO 1');
  if (M < 0 || B < 0 || C < 0 || I < 0) throw new Error('3112 lines have no TYPE OF MATERIAL / Bill Remarks / Item Code / IMEI NO 1');
  const rows = [], seen = new Set(), pd = {}; let cut = 0, dup = 0;
  for (const r of lines) {
    if (String(r[M] || '').trim() !== 'M-SMARTPHONE') continue;
    const o = String(r[B] || '').match(/^\s*(\d{4,6})\b/); if (!o) continue;
    const im = String(r[I] || '').trim(); if (/e\+/i.test(im)) cut++;
    const row = [+o[1], +String(r[C] || '').trim(), +im.replace(/\D/g, '')];
    if (seen.has(row[2])) dup++; seen.add(row[2]); rows.push(row);
    if (r._d) pd[r._d] = (pd[r._d] || 0) + 1;
  }
  if (cut) throw new Error(`Stopped: ${cut} IMEI(s) are cut short (like 8.67478E+14) in the 3112 report - nothing uploaded`);
  return { rows, bad: 0, dup, pd };
}
// the same .xlsx as the manual converter: sheet "Sheet1", header Order Number | Item Code | IMEI. Every value is a plain number
// shown in full (number format "0", so an IMEI shows as 860713081092741, never 8.60713E+14) - same as the manual converter
function emiXlsx(rows) {
  const x = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cell = (ref, v, st) => typeof v === 'number' && isFinite(v) ? `<c r="${ref}" s="1"><v>${v}</v></c>` : `<c r="${ref}" t="inlineStr"><is><t>${x(v)}</t></is></c>`;
  const all = [['Order Number', 'Item Code', 'IMEI'], ...rows];
  const sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="14" customWidth="1"/><col min="2" max="2" width="11" customWidth="1"/><col min="3" max="3" width="18" customWidth="1"/></cols><sheetData>'
    + all.map((r, i) => `<row r="${i + 1}">` + r.map((v, j) => cell('ABC'[j] + (i + 1), v, i ? 1 : 2)).join('') + '</row>').join('') + '</sheetData></worksheet>';
  const files = {
    '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    '_rels/.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    'xl/styles.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs></styleSheet>',
    'xl/worksheets/sheet1.xml': sheet };
  return zipFiles(files);
}
function zipFiles(files) {   // plain zip writer (deflate), enough for an .xlsx
  const T = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
  const crc = b => { let c = 0xFFFFFFFF; for (const v of b) c = T[(c ^ v) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const parts = [], cen = []; let off = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text, 'utf8'), data = zlib.deflateRawSync(raw), nm = Buffer.from(name, 'utf8'), c = crc(raw);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0, 6); h.writeUInt16LE(8, 8); h.writeUInt32LE(0, 10);
    h.writeUInt32LE(c, 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(nm.length, 26); h.writeUInt16LE(0, 28);
    const ce = Buffer.alloc(46); ce.writeUInt32LE(0x02014b50, 0); ce.writeUInt16LE(20, 4); ce.writeUInt16LE(20, 6); ce.writeUInt16LE(0, 8); ce.writeUInt16LE(8, 10); ce.writeUInt32LE(0, 12);
    ce.writeUInt32LE(c, 16); ce.writeUInt32LE(data.length, 20); ce.writeUInt32LE(raw.length, 24); ce.writeUInt16LE(nm.length, 28); ce.writeUInt32LE(off, 42);
    parts.push(h, nm, data); cen.push(ce, nm); off += 30 + nm.length + data.length;
  }
  const cd = Buffer.concat(cen), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(cen.length / 2, 8); end.writeUInt16LE(cen.length / 2, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, end]);
}
const noNums = t => String(t || '').replace(/\d{12,}/g, '#').replace(/\s+/g, ' ').trim();   // never log or store an IMEI
// EZY EMI (was EMI POS) > IMEI imports on the ecommerce site: Dry run off, upload, Import IMEIs, then read the newest Import history row
// the IMEI Imports page by its address (as always); if the shop site ever moves it, through its menu (EZY EMI, called EMI POS before) - never a page without the file box and the Dry run switch
async function openImeiImports(page, log) {
  try { await go(page, `${SHOP}/minipos/imports`, 'text=Import device IMEIs', log); return; }
  catch (e) {
    log('IMEI Imports did not open by its address - looking for it in the menu');
    try {
      const ready = () => page.locator('input[type=file]').first().waitFor({ state: 'attached', timeout: 30000 }).then(() => page.getByText(/^\s*Dry run\s*$/i).first().waitFor({ timeout: 10000 })).then(() => true, () => false);
      if (await ready()) return;   // the page is there, only its heading text changed
      const link = () => page.getByRole('link', { name: /^\s*IMEI imports?\s*$/i }).filter({ visible: true }).first();
      if (!(await link().count())) await page.getByRole('link', { name: /^\s*(EZY|EASY|MINI)?\s*(EMI|POS)(\s*POS)?\s*$/i }).filter({ visible: true }).first().click({ timeout: 20000 });
      await link().click({ timeout: 20000 });
      if (await ready()) { log('IMEI Imports opened from the menu'); return; }
    } catch (e2) {}
    throw e;
  }
}
async function emiUpload(page, log) {
  const J = EMI_JOB;
  const tmp = fs.mkdtempSync(os.tmpdir() + '/emi-'), f = `${tmp}/${J.days[J.days.length - 1]}_EMI_upload.xlsx`;
  fs.writeFileSync(f, emiXlsx(J.rows));
  try {
    await emiStep(4, 'Logging in to the shop site - EZY EMI > IMEI Imports');
    await shopLogin(page, log);
    await openImeiImports(page, log);
    const histRow = () => page.locator('tr').filter({ hasText: /Completed|Failed|Processing|Pending|Running|Queued|Error/i }).first();
    const before = noNums(await histRow().innerText({ timeout: 15000 }).catch(() => ''));
    // Import history rows: "21/12/2026, 12:12:25 pm | Completed | Import | 68 | 29 | 39 | 0" (India time)
    const hist = async () => (await page.locator('tr').allInnerTexts().catch(() => [])).map(t => {
      const m = t.match(/(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?/i); if (!m) return null;
      let h = +m[4]; if (m[7]) h = h % 12 + (/pm/i.test(m[7]) ? 12 : 0);
      const n = t.match(/(\d+)\D+(\d+)\D+(\d+)\D+(\d+)\s*$/);
      return { at: Date.UTC(+m[3], +m[2] - 1, +m[1], h, +m[5], +(m[6] || 0)) - 330 * 60000, t: noNums(t), done: /Completed/i.test(t), bad: /Failed|Error/i.test(t) && !/Completed/i.test(t), dry: /Dry\s*run/i.test(t), n: n ? [+n[1], +n[2], +n[3], +n[4]] : null };
    }).filter(Boolean);
    const resOf = h => ({ total: h.n ? h.n[0] : 0, imported: h.n ? h.n[1] : 0, skipped: h.n ? h.n[2] : 0, errors: h.n ? h.n[3] : 0 });
    // an earlier try of these days clicked Import but did not see the result: if the site has that import, it counts - nothing is sent again
    if (J.prevAt) {
      const hit = (await hist()).find(h => h.done && !h.dry && h.n && h.n[0] === J.rows.length && h.at >= J.prevAt - 20 * 60000 && h.at <= J.prevAt + 5 * 60000);
      if (hit) { await emiStep(6, 'Found the earlier try\'s import in Import history - not sent again'); const res = resOf(hit); log(`already imported by the earlier try (${new Date(hit.at + 330 * 60000).toISOString().slice(11, 16)} India time): total ${res.total}, imported ${res.imported}, skipped ${res.skipped}, errors ${res.errors} - not sent again`); res.dry = 0; res.found = 1; return { emi: res }; }
    }
    // Dry run must be OFF (it would only check the rows, not save them)
    const box = page.getByText(/^\s*Dry run\s*$/i).first().locator('xpath=ancestor::*[.//*[@role="switch"] or .//input[@type="checkbox"]][1]');
    const sw = box.locator('[role="switch"], input[type="checkbox"]').first();
    const isOn = async () => { const a = await sw.getAttribute('aria-checked').catch(() => null), d = await sw.getAttribute('data-state').catch(() => null);
      if (a !== null) return a === 'true'; if (d) return d === 'checked'; return await sw.isChecked().catch(() => null); };
    // the 18 Dec test runs as a Dry run (the site only checks the rows and saves nothing); real days need Dry run OFF
    const dry = false;   // owner's way: EMI POS > IMEI Imports, Dry run OFF, upload, check Dry run is still OFF, Import IMEIs, wait for Completed in Import history
    let on = await isOn(); if (on === null) throw new Error('Dry run switch not found');
    if (on !== dry) { await sw.click(); await sleep(800); on = await isOn(); if (on !== dry) throw new Error(`could not turn Dry run ${dry ? 'on' : 'off'}`); log(`Dry run turned ${dry ? 'on (test)' : 'off'}`); }
    else log(`Dry run is ${dry ? 'on (test)' : 'off'}`);
    await page.locator('input[type=file]').first().setInputFiles(f);
    await sleep(2500);
    const fname = f.split('/').pop(), seen = await page.getByText(fname).count().catch(() => 0);
    log(`file picked: ${seen ? 'the page shows ' + fname : 'the page does not show the file name'}`);
    if ((await isOn()) !== dry) throw new Error(`Dry run switched ${dry ? 'off' : 'on'} by itself - stopped`);
    // the button reads "Import IMEIs"; with Dry run on the site may name it differently (check / validate / dry run ...)
    const names = dry ? /^\s*(import\s*imeis?|(start|run)?\s*dry\s*run|check(\s*imeis?|\s*file|\s*rows)?|validate(\s*imeis?|\s*file)?|preview(\s*import)?|test(\s*import)?|import)\s*$/i : /^\s*Import IMEIs?\s*$/i;
    let btn = page.getByRole('button', { name: names }).filter({ visible: true }).first();
    if (!(await btn.waitFor({ state: 'visible', timeout: 30000 }).then(() => true).catch(() => false))) {
      const all = await page.getByRole('button').filter({ visible: true }).allInnerTexts().catch(() => []);
      log(`no ${dry ? 'Dry run / Import' : 'Import IMEIs'} button - buttons on the page: ${noNums(all.map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | ')).slice(0, 400)}`);
      throw new Error(`the ${dry ? 'Dry run / Import IMEIs' : 'Import IMEIs'} button was not found`);
    }
    log(`button: ${noNums((await btn.innerText().catch(() => '')).replace(/\s+/g, ' ').trim()).slice(0, 40)}`);
    for (let i = 0; i < 20 && await btn.isDisabled().catch(() => false); i++) await sleep(1000);
    log(`uploading ${J.rows.length} row(s) for ${J.days.join(', ')}`);
    J.clicked = true;   // from here on a retry could send the file twice - so no automatic retry after this point
    await emiStep(5, `Dry run off - file uploaded (${J.rows.length} rows) - Dry run still off`);
    const clickAt = Date.now();
    await btn.click();
    emiStep(6, 'Import IMEIs clicked - waiting for Completed in Import history (up to 10 min)');
    await sleep(3000);
    // a confirm box after Import IMEIs: log it and confirm
    const dlg = page.locator('[role=dialog], [role=alertdialog]').filter({ visible: true }).first();
    if (await dlg.count()) {
      log(`after Import IMEIs a box opened: ${noNums(await dlg.innerText().catch(() => '')).slice(0, 300)}`);
      const yes = dlg.getByRole('button', { name: /^\s*(import(\s*imeis?)?|confirm|yes|continue|ok|proceed|upload)\s*$/i }).first();
      if (await yes.count()) { await yes.click().catch(() => {}); log('confirmed'); await sleep(3000); }
    }
    { const msg = noNums((await page.locator('[role=alert], [role=status], .toast, [data-sonner-toast]').allInnerTexts().catch(() => [])).join(' | ')).slice(0, 300); if (msg) log(`page says: ${msg}`); }
    // wait for a new history row that is finished
    const end = Date.now() + 10 * 60000; let row = '', lastTop = '', lastRl = 0;
    while (Date.now() < end) {
      await sleep(5000);
      const t = noNums(await histRow().innerText({ timeout: 10000 }).catch(() => ''));
      if (t) lastTop = t;
      const nw = (await hist()).filter(h => h.at >= clickAt - 3 * 60000 && (h.done || h.bad)).sort((a, b) => b.at - a.at)[0];   // the row made by this click (site clock may differ a little)
      if (nw) { row = nw.t; break; }
      if (t && t !== before && /Completed|Failed|Error/i.test(t)) { row = t; break; }
      if (Date.now() > end - 8 * 60000 && Date.now() - lastRl > 60000) { lastRl = Date.now(); await page.reload({ waitUntil: 'commit', timeout: 60000 }).catch(() => {}); await page.getByText('Import history').first().waitFor({ timeout: 60000 }).catch(() => {}); }
    }
    if (!row) { const msg = noNums(await page.locator('[role=alert], .toast, [data-sonner-toast]').allInnerTexts().catch(() => [])).slice(0, 200); log(`newest Import history row before: ${before.slice(0, 160)} | now: ${lastTop.slice(0, 160)}`); throw new Error('no new Import history row after 10 minutes' + (msg ? ' - page says: ' + msg : '') + ' - check Import history on the site before trying again'); }
    // Date | Status | Mode | Total rows | Imported | Skipped | Errors
    const n = row.match(/(\d+)\D+(\d+)\D+(\d+)\D+(\d+)\s*$/), mode = /Dry\s*run/i.test(row) ? 'dry' : 'import';
    const res = { total: n ? +n[1] : 0, imported: n ? +n[2] : 0, skipped: n ? +n[3] : 0, errors: n ? +n[4] : 0 };
    log(`Import history: ${/Completed/i.test(row) ? 'Completed' : 'NOT completed'}, mode ${mode}, total ${res.total}, imported ${res.imported}, skipped ${res.skipped}, errors ${res.errors}`);
    if (!/Completed/i.test(row)) throw Object.assign(new Error('the import did not complete (' + (row.match(/Failed|Error/i) || ['?'])[0] + ')'), { res });
    if (mode === 'dry' && !dry) throw Object.assign(new Error('it ran as a Dry run - nothing was saved'), { res });
    if (mode !== 'dry' && dry) log('the test was meant as a Dry run but the site shows Import');
    res.dry = mode === 'dry' ? 1 : 0;
    if (n && res.total !== J.rows.length) throw Object.assign(new Error(`the site counted ${res.total} rows, the file had ${J.rows.length}`), { res });
    return { emi: res };
  } finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {} }
}

/* ---- the full check of last month (automation/month-check.mjs, SALES=month:2026-12 or month:2026-12:sales,returns = these are done already). Each report with a login and window of its own and two tries.
   Only what differs is counted, saved and sent. The Sheets get few and small messages: the All in one Sheet none, the private sales files only corrected days, the purchase Sheet one a report, as from a normal sync ---- */
async function monthRun(m, skip) {
  const [from, to] = monthSpan(m), res = {}, mine = new Set(), T = (p, min) => { let w; return Promise.race([p, new Promise((_, no) => { w = setTimeout(() => no(new Error('took too long')), min * 60000); })]).finally(() => clearTimeout(w)); }, J = (f, z) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return z; } };
  const put = () => fs.writeFileSync(MOUT, JSON.stringify({ m, res, mine: [...mine] })); put();
  const part = async (k, min, fn) => { if (skip.includes(k)) return;
    for (let t = 1; t <= 2; t++) { let x = null; const r = await run1(`month-${k}`, async (p, l) => { x = await T(fn(p, l), min); return x; }, false, t, 2); const o = res[k] || { fix: 0, days: 0 }; res[k] = { ok: r.ok && !(x && x.bad), fix: o.fix + ((x && x.fix) || 0), days: o.days + ((x && x.days) || 0) }; put(); if (res[k].ok) break; if (t < 2) await sleep(30000); } };
  await part('sales', 22, async (p, l) => { const mc = { fix: 0, days: 0 }, r = await weekCheck(p, l, [from, to], mc); mine.add('sales').add('marks'); return { ...mc, bad: r.bad }; });
  await part('returns', 16, async (p, l) => { const mc = { r: [from, to], fix: 0, days: 0 }; mine.add('returns'); await sync3004(p, l, mc); return mc; });   // saved day by day
  await part('opening', 8, async (p, l) => {
    const O = J('data/opening.json', {}), price = {}, P = parseCsv(fs.readFileSync('data/products-export.csv', 'utf8')), si = P[0].indexOf('sku'), pi = P[0].indexOf('price_in_inr'); P.slice(1).forEach(r => { if (r[si]) price[r[si].trim()] = Number(r[pi]) || 0; });
    await goactLogin(p, l); const r = await get3137(p, from, to, l, R3332), inM = Object.keys(O.days || {}).filter(d => d >= from && d <= to), sum = D => D.reduce((a, d) => a + Object.keys(d || {}).length, 0), had = sum(inM.map(d => O.days[d])), N = mergeOpening(O, { ...r, from, to }, price, new Date().toISOString()), D = Object.keys(N.days).filter(d => d >= from && d <= to);
    if (had >= 20 && sum(D.map(d => N.days[d])) < had / 2) throw new Error('3332 has less than half of the entries it had - not trusting it');
    let fix = 0, days = 0; for (const d of new Set([...inM, ...D])) { const a = (O.days || {})[d] || {}, b = N.days[d] || {}, k = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(c => (a[c] || 0) !== (b[c] || 0)).length; fix += k; if (k) days++; }
    fs.writeFileSync('data/opening.json', JSON.stringify(N)); mine.add('opening'); l(`3332 ${from} to ${to}: ${r.rows.length} line(s), ${fix} item(s) on ${days} day(s) differ`); return { fix, days };
  });
  // purchases: first read all of 3137 and compare the items with it, then send. What staff typed in the purchase Sheet is never written over (its own rules)
  let R37 = null; const url = process.env.PURCHASE_SHEET_URL;
  await part('pur', 9, async (p, l) => { await goactLogin(p, l); const r = await get3137(p, from, to, l), known = new Set((J('data/bought.json', {}).rows || []).filter(x => x[0] >= from && x[0] <= to).map(x => x[0])).size, dn = new Set(r.rows.map(x => x.d)).size;
    if (!r.rows.length || dn < known * 0.7) throw new Error(`3137 has purchases on ${dn} day(s), ${known} are known - not trusting it`);
    R37 = r; if (!url) return {}; const j = await purchasePost({ action: 'purchases', from, to, rows: r.rows }); l(`3137 ${from} to ${to}: ${r.rows.length} purchase(s), ${j.added || 0} new, ${j.changed || 0} corrected`); return { fix: (j.added || 0) + (j.changed || 0) }; });
  await part('items', 9, async (p, l) => { await goactLogin(p, l); const r = await get3137(p, from, to, l, R3138), known = (J('data/bought.json', {}).rows || []).filter(x => x[0] >= from && x[0] <= to).length;
    if (r.rows.length < known * 0.7) throw new Error(`3138 has ${r.rows.length} line(s), ${known} are known - not trusting it`);
    if (R37) { const got = new Map(); r.rows.forEach(x => got.set(String(x.s), (got.get(String(x.s)) || 0) + x.q)); const odd = R37.rows.filter(x => !got.has(String(x.s)) || Math.abs(got.get(String(x.s)) - x.q) > 0.01).length; l(`3138 against 3137: ${odd} of ${R37.rows.length} purchase(s) differ`); if (odd > R37.rows.length * 0.1) throw new Error('3138 does not fit 3137 - not trusting it'); }
    if (!url) return {}; const j = await purchasePost({ action: 'items', from, to, rows: r.rows }); l(j.same ? 'no change in the items' : `${j.added} new item line(s), ${j.changed} changed, ${j.gone} gone`); return { fix: j.same ? 0 : (j.added || 0) + (j.changed || 0) + (j.gone || 0) }; });
  await part('pret', 9, async (p, l) => { await goactLogin(p, l); const r = await get3137(p, from, to, l, { no: '3239', name: NAMES[3239], lab: ANYDATE, ask: 1, read: returnsFromReport }); if (r.rows.some(x => x.d < from || x.d > to)) throw new Error('3239 file has other days - not trusting it');
    if (!url) return {}; const j = await purchasePost({ action: 'returns', from, to, rows: r.rows }); l(j.same ? 'no change in the purchase returns' : `${j.added} new return line(s), ${j.changed} changed, ${j.gone} gone`); return { fix: j.same ? 0 : (j.added || 0) + (j.changed || 0) + (j.gone || 0) }; });
  console.log(`full check of ${m}: ${Object.entries(res).map(([k, x]) => `${k} ${x.ok ? 'ok' : 'FAILED'}, ${x.fix} correction(s)`).join('; ')}`);
}

/* ------------------------- run both together -------------------------- */

fs.mkdirSync('data', { recursive: true });
const browser = await chromium.launch();

let lastIp = '';
// this GitHub server's internet address, logged on every sync (shows whether failures come from one group of servers)
// this server's internet address (only an IP is kept - a busy service answers with an error text, then the next one is asked)
const ipOf = u => fetch(u, { signal: AbortSignal.timeout(8000) }).then(r => r.text()).then(t => { t = t.trim(); return /^(\d{1,3}\.){3}\d{1,3}$|^[0-9a-f:]{3,39}$/i.test(t) ? t : ''; }).catch(() => '');
let myIp = ''; for (const u of ['https://api.ipify.org', 'https://icanhazip.com', 'https://ifconfig.me/ip', 'https://checkip.amazonaws.com']) { myIp = await ipOf(u); if (myIp) break; }
if (myIp) console.log(`this server's address: ${myIp}`);
// Like doing it by hand: if the website does not open, close that window and try once more in a brand-new
// window (fresh cookies and fresh connections) a minute later. Only for products-export.
async function run(tag, fn, shotOnError) {
  // the 8:20 PM final sync must not fail: more fresh-window tries for every part (the retry job then also tries on a new server)
  // final sync: keep trying in fresh windows until 8:45 PM IST
  const nowMin = () => { const d = new Date(Date.now() + 330 * 60000); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
  const tries = FINAL ? 30 : (tag === 'products' || tag === 'sales' ? 2 : 1);
  const prevIp = lastIp;
  for (let t = 1; t <= tries; t++) {
    if (FINAL && t > 1 && nowMin() >= 20 * 60 + 45) { logger(tag)('8:45 PM reached - no more tries'); return { ok: false }; }
    const r = await run1(tag, fn, shotOnError && t === tries, t, tries);
    if (r.ok && t > 1){ lastIp = prevIp; logger(tag)('worked in the fresh window'); }   // not a failure in the end
    if (r.ok || t === tries || (r.low && t > 1)) return r;   // low: the same small file twice - the next sync looks again
    logger(tag)(`opening a fresh browser window and trying again in 60s (${t + 1}/${tries})`);
    await sleep(FINAL ? 30000 : 60000);
  }
}
const NET_ERR = /net::ERR_|ERR_CONNECTION|ERR_TIMED_OUT|ERR_ADDRESS_UNREACHABLE|ERR_NAME_NOT_RESOLVED/;
async function run1(tag, fn, shotOnError, t, tries) {
  const log = logger(tag);
  const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1600, height: 1000 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    locale: 'en-IN', timezoneId: 'Asia/Kolkata' });
  const page = await ctx.newPage();
  try {
    const r = await fn(page, log);
    return { ok: true, syncedAt: new Date().toISOString(), ...r };
  } catch (e) {
    log('FAILED:', e.message);
    // which internet address this GitHub server has (helps prove a site is blocking some addresses)
    const ip = myIp || 'unknown';
    log(`this server's address: ${ip}`);
    lastIp = ip;
    if (shotOnError) await page.screenshot({ path: `debug-${tag}.png`, mask: [page.locator('input')] }).catch(() => {});
    return { ok: false, net: NET_ERR.test(String(e.message)), low: e.low };   // net: the site could not be reached at all from this server
  } finally {
    await ctx.close().catch(() => {});
  }
}

// ONLY=products / ONLY=items: sync just one part (at night only products-export runs)
const istMin = (() => { const d = new Date(Date.now() + 330 * 60000); return d.getUTCHours() * 60 + d.getUTCMinutes(); })();
// the end-of-day sync (the Sheet starts it with sales=1 at 8:20 PM), any sync from 8:10 PM, or its retry on a new server
const FINAL = process.env.SALES === '1' || (istMin >= 20 * 60 + 10 && istMin < 20 * 60 + 30) || (process.env.RETRY_RUN === '1' && istMin >= 20 * 60 + 10 && istMin < 20 * 60 + 45);
// GoAct: 9:30 AM - 8:30 PM; only the final sync keeps retrying until 8:45 PM (manual Refresh closes at 8:30)
const GOACT_OPEN = istMin >= 9 * 60 + 30 && (istMin < 20 * 60 + 30 || (FINAL && istMin < 20 * 60 + 45));
if (FINAL) console.log('final sync of the day - extra tries for every part');
// GoAct is only up 9:30 AM - 8:30 PM IST; a Refresh pressed at night syncs only products-export (the website is up 24/7)
let ONLY = (process.env.ONLY === 'products' || process.env.ONLY === 'items' ? process.env.ONLY : '') || (GOACT_OPEN ? '' : 'products');
// SALES=only (the Sales report only button): just today's 3112 sales report and today's 3004 returns - unless the last stock sync is 1 hour old or more, then a full sync
// SALES=only:<from>:<to> = the same button with dates: those days of 3112 and 3004 are read again (manual report fix), today too
const RG0 = (() => { const m = String(process.env.SALES || '').match(/^only:(\d{4}-\d\d-\d\d):(\d{4}-\d\d-\d\d)$/); if (!m || process.env.ONLY) return null; const T = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), f = m[1] < '2026-12-01' ? '2026-12-01' : m[1], t = m[2] > T ? T : m[2];
  return isNaN(Date.parse(f)) || isNaN(Date.parse(t)) || f > t || Date.parse(t) - Date.parse(f) > 62 * 864e5 ? null : [f, t]; })();
const RG = RG0; let RGR = null;   // how the check of the picked days went (Sync status history)
if (RG && GOACT_OPEN) { ONLY = 'sales'; console.log(`Sales report only, ${RG[0]} to ${RG[1]}`); }
if (process.env.SALES === 'only' && GOACT_OPEN && !process.env.ONLY) {
  let m = {}; try { m = JSON.parse(fs.readFileSync(META, 'utf8')); } catch {}
  const age = m.items && m.items.syncedAt ? (Date.now() - Date.parse(m.items.syncedAt)) / 60000 : 1e9;
  if (age < 60) { ONLY = 'sales'; console.log(`Sales report only (last stock sync ${Math.round(age)} min ago)`); }
  else console.log(`Sales report only was asked, but the last stock sync is ${age > 1e8 ? 'unknown' : Math.round(age) + ' min'} old - doing a full sync`);
}
if (!process.env.ONLY && !GOACT_OPEN) console.log('GoAct is closed now - syncing products-export only');
// SALES=sr: only the 3004 sales return report (a test, or to fill earlier days) - nothing else runs
if (process.env.SALES === 'op') { if (GOACT_OPEN) await step3332(); else console.log('GoAct is closed now'); await browser.close(); process.exit(0); }   // the whole month of 3332, by hand
if (process.env.SALES === 'sr') { if (GOACT_OPEN) await step3004(); else console.log('GoAct is closed now'); await browser.close(); process.exit(0); }
if (/^month:\d{4}-\d\d(:[a-z,]*)?$/.test(process.env.SALES || '')) { if (GOACT_OPEN) await monthRun(process.env.SALES.slice(6, 13), process.env.SALES.slice(14).split(',')); else console.log('GoAct is closed now'); await browser.close(); process.exit(0); }
// SALES=test:3332,3239 (workflow "Test a GoAct report"): opens these reports for this month and logs only what the file looks like - column names, counts, how long it took. Nothing is saved or sent
if (/^test:\d{4}(,\d{4})*$/.test(process.env.SALES || '')) { if (GOACT_OPEN) await testReports(process.env.SALES.slice(5).split(',')); else console.log('GoAct is closed now'); await browser.close(); process.exit(0); }
// SALES=auto / fin:1 / fin:2 / pur: only the 3137 purchases - nothing else runs. A compulsory one tries 3 times; after an automatic one the next comes in 15 minutes anyway
if (KIND) {
  const max = FIN ? 3 : 1; let n = 0, add = 0, fin = null;
  if (!GOACT_OPEN || KIND === 'h' && process.env.SALES !== 'pur' && !PRG) { PU = { ok: false, added: 0, why: 'closed' }; console.log(GOACT_OPEN ? 'these days cannot be read' : 'GoAct is closed now'); }
  else for (; n < max; ) { n++; await step3137(); add += PU.added; fin = PU.fin || fin; if (PU.ok) break; if (n < max) { PG.step('again'); console.log('3137 sync: trying again in 1 minute'); await sleep(60000); } }
  if (PG.last() !== 'done') PG.step('fail'); await PG.flush();
  // the history: at once after 3137, and again with how 3138 and 3239 went (the same run = the same line)
  const hist = async more => { if (process.env.SALES_UPLOAD_KEY) for (let k = 0; k < 3; k++) {
    try { await sheetPost({ action: 'purlog', kind: KIND, start: RUN_START, ok: PU.ok ? 1 : 0, add, ...(PU.ok ? {} : { why: PU.why[0] }), ...(PRG ? { from: PRG[0], to: PRG[1] } : {}), ...(fin ? { fin: fin.t } : {}), ...more }); break; }
    catch (e) { console.log(`history of the 3137 syncs not saved: ${String(e.message).slice(0, 80)}`); await sleep(5000); }
  } };
  await hist({});
  if (PU.why !== 'closed') { try { await step3138(); } catch (e) { console.log('3138 failed (nothing else is affected)'); } await hist({ it: IT });
    try { await step3239(); } catch (e) { console.log('3239 failed (nothing else is affected)'); } await hist({ it: IT, rt: RT });
    try { await step3119(); } catch (e) { console.log('3119 failed (nothing else is affected)'); } }
  await browser.close(); process.exit(0);
}
const SKIP = { skipped: true, ok: true };
if (ONLY !== 'products') await emiStep(1, process.env.RETRY_RUN === '1' ? 'Retry on a fresh server started - GoAct stock + 3112 sales report first' : 'Sync started - GoAct stock + 3112 sales report first (about 5 min)');
const [products, items] = await Promise.all([
  ONLY === 'items' || ONLY === 'sales' ? SKIP : run('products', exportProducts, true),
  ONLY === 'products' ? SKIP : ONLY === 'sales' ? run('itemlist', salesOnly, false) : run('itemlist', exportItemList, false),   // no screenshots: that page shows purchase prices
]);
// the website stock mostly arrives after the 3320, so the stock value table was worked out with the bookings of the sync before (31 Dec 2026: 483 booked there, 535 in the cards above it). Now again with this sync's
if (RAW3320 && items.ok && products.ok && !products.skipped) try {
  const v = JSON.parse(slimItemList(RAW3320, fs.readFileSync('data/products-export.csv', 'utf8')).valJson || 'null'), F = 'data/stock-value.json';
  if (v) { v.at = JSON.parse(fs.readFileSync(F, 'utf8')).at || v.at; fs.writeFileSync(F, JSON.stringify(v)); }
} catch (e) { console.log('stock value keeps the bookings of the sync before'); }
RAW3320 = '';
// The sales report matters most (the 8:20 PM one fixes the whole day): if it was not saved - 3320 failed before it,
// or 3112 itself failed - log in again in a brand-new window and get just the sales report (2 tries).
if (ONLY !== 'products' && GOACT_OPEN && !(items.sales && items.sales.ok)) {
  console.log('sales report not saved yet - trying it alone in a fresh window');
  const s2 = await run('sales', async (p, l) => { await goactLogin(p, l); return { sales: { ok: true, ...(await exportSales(p, l)) } }; }, false);
  if (s2.ok && s2.sales) { items.sales = s2.sales; items.salesAt = s2.syncedAt; }
}
// Auto EMI upload (only when the morning sync above got the lines): to EMI POS > IMEI imports on the ecommerce site, then the result goes to the Sheet
async function emiSend(job) {
  const keep = EMI_JOB; EMI_JOB = job;
  try {
  const L = logger('emi'); let res = { ok: false, days: EMI_JOB.days, rows: EMI_JOB.rows.length, bad: EMI_JOB.bad || 0, why: EMI_JOB.why || 'auto', pd: EMI_JOB.pd || {} };
  if (EMI_JOB.fail) res.msg = EMI_JOB.fail;
  else if (!EMI_JOB.rows.length) { res.ok = true; res.msg = EMI_JOB.why === 'sunday' ? EMI_JOB.note + ' - nothing to upload' : 'no EMI orders on these days - nothing to upload'; L(res.msg); }
  else {
    let err = '';
    const r = await run('emi', async (p, l) => { try { return await emiUpload(p, l); } catch (e) { err = noNums(e.message); if (e.res) Object.assign(res, e.res); throw e; } }, false);
    if (r.ok) { res.ok = true; Object.assign(res, r.emi); if (EMI_JOB.note) res.msg = EMI_JOB.note; } else { res.msg = err || 'upload failed'; if (r.net || NET_ERR.test(err)) res.net = 1;   // net: site not reachable - not a real failure
      // failed before the file was sent (login / page did not load / site not reachable): a fresh server tries again in 3 minutes
      if (!EMI_JOB.clicked && process.env.RETRY_IN) { res.net = 1; res.msg += ' - trying again on a fresh server in 3 minutes'; EMI_HAND = true; } }
  }
  if (res.ok && EMI_JOB.why === 'test' && (res.errors > 0 || !res.total)) { res.ok = false; res.msg = `Test: the site showed ${res.errors || 0} error(s) / ${res.total || 0} total - real days not uploaded`; }
  else if (res.ok && EMI_JOB.why === 'test') res.msg = `${EMI_JOB.note} - the site says ${res.skipped || 0} already there, ${res.imported || 0} would be new`;
  // the exact converted file goes along (packed) - the Sheet keeps it encrypted in the private sales detail file, so it can be downloaded
  // on the EMI upload page to double-check; never saved in this repo or shown in the log
  const file = EMI_JOB.rows.length ? zlib.gzipSync(JSON.stringify({ h: ['Order Number', 'Item Code', 'IMEI'], r: EMI_JOB.rows, days: EMI_JOB.days, why: EMI_JOB.why })).toString('base64') : '';
  try { await sheetPost({ action: 'emiresult', ...res, ...(file ? { file } : {}) }); L(`result sent to the Sheet: ${res.ok ? 'OK' : 'FAILED'}${file ? ' (with the file copy)' : ''}`); } catch (e) { L(`result NOT sent to the Sheet: ${e.message}`); }
  return res;
  } finally { EMI_JOB = keep; }
}
// the ecommerce site could not be reached from this GitHub server at all (products-export failed the same way): the EMI upload
// is left to the retry on a fresh server in 3 minutes (some servers' addresses cannot reach the site; another one usually can)
if (EMI_JOB && process.env.SALES_UPLOAD_KEY && products.ok === false && !products.skipped && process.env.RETRY_IN) {
  logger('emi')('products-export (same shop login) failed on this server - the retry on a fresh server in 3 minutes does the EMI upload'); EMI_JOB = null; EMI_TEST = null; EMI_HAND = true;
  await emiStep(4, 'The shop site could not be reached from this GitHub server - a fresh server does the EMI upload in about 3 minutes');
}
if (EMI_JOB && process.env.SALES_UPLOAD_KEY) {
  if (EMI_TEST && !EMI_JOB.fail) { const t = await emiSend(EMI_TEST); if (!t.ok) { logger('emi')(EMI_HAND ? 'test could not reach the site - the fresh server does it' : t.net ? 'the shop site could not be reached - the next sync tries again by itself' : 'test upload failed - the real days are NOT uploaded (Try again on the EMI upload page)'); EMI_JOB = null; } }
  if (EMI_JOB) await emiSend(EMI_JOB);
}
if (ONLY !== 'products' && !STEP_DONE && !EMI_HAND && !(EMI_JOB && process.env.SALES_UPLOAD_KEY)) await emiStep(9, 'Sync finished - no EMI upload in this sync' + (EMI_NOTE ? ': ' + EMI_NOTE.replace(/^Auto EMI upload: /, '') : ''), { done: 1, ok: 1, emi: 0 });
// Monday check of last week's sales, after everything else (own login and window; a failure here changes nothing)
try { if (ONLY !== 'products' && GOACT_OPEN && !FINAL && !RG && !EMI_HAND && items.sales && items.sales.ok && Date.now() - Date.parse(RUN_START) < 20 * 60000 && weekDue()) { const ip0 = lastIp; await run('weekcheck', weekCheck, false); lastIp = ip0; } } catch (e) { console.log('3112 Monday check failed (nothing else is affected):', e.message); }
// the days picked on the Sales report only button
if (RG && GOACT_OPEN && items.sales && items.sales.ok && RG[0] < new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10)) { const ip0 = lastIp; const r = await run('daycheck', (p, l) => weekCheck(p, l, RG), false); RGR = r && r.ok ? r : { bad: 1, chg: 0 }; lastIp = ip0; }
// 3004 sales returns, last of all
if (ONLY !== 'products' && GOACT_OPEN && items.sales && items.sales.ok && Date.now() - Date.parse(RUN_START) < 25 * 60000) await step3004();
// 3332 opening stock, really the last: not while a retry waits for this run
if (ONLY !== 'products' && ONLY !== 'sales' && GOACT_OPEN && items.ok && !EMI_HAND && Date.now() - Date.parse(RUN_START) < 25 * 60000) try { await step3332(); } catch (e) { console.log('3332 failed (nothing else is affected):', e.message); }
await browser.close();

let old = {};
try { old = JSON.parse(fs.readFileSync(META, 'utf8')); } catch {}
// earlier days fetched again this morning (yesterday's late bills): shown on Sync status for the rest of the day
function fixMeta(now, before) {
  const day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  if (now.missed && now.missed.length) return { fix: now.fix || [], fixErr: now.fixErr || '', fixAt: new Date().toISOString(), fixOn: day };
  return before && before.fixOn === day ? { fix: before.fix, fixErr: before.fixErr, fixAt: before.fixAt, fixOn: before.fixOn } : {};
}
const keep = (now, before) => now.skipped ? (before || null) : now.ok ? { ...now, ok: true } : (before ? { ...before, ok: false, ...(now.low || {}) } : null);
const oldProducts = old.products || (old.syncedAt ? { syncedAt: old.syncedAt, rows: old.rows } : null);
// GoAct server down (owner, 26 Dec 2026): after GO_MAX syncs in a row that could not use GoAct, at any time of the day, the Sheet starts only website stock
// syncs (only=products) for the rest of that day (it reads goact.stop). The next working day tries GoAct again, counting from zero; a Refresh that gets
// through switches it on again at once. A failure of the website part alone never counts. off = the days this happened.
const GO_MAX = 3;
function goactDay(before) {
  const day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), b = before || {}, off = (b.off || []).slice(-9), t = b.day === day ? b : { day, n: 0 };
  if (ONLY === 'products') return before || { day, n: 0, off };   // GoAct was not tried: what is known stays, also over midnight
  if (GO.ok) return { day, n: 0, off: off.filter(d => d !== day) };
  if (!GO.why || ONLY === 'sales') return { ...t, off };
  const n = Math.max(1, t.n + (process.env.RETRY_RUN ? 0 : 1)), stop = t.stop || (n >= GO_MAX && !process.env.RETRY_IN);   // a sync and its retry on a fresh server count once, after the retry
  console.log(`GoAct could not be used (${GO.why}), ${n} sync(s) in a row${stop ? ' - only the website stock is synced for the rest of today' : ''}`);
  return { day, n, why: GO.why, at: new Date().toISOString(), ...(stop ? { stop: 1 } : {}), off: stop && !off.includes(day) ? [...off, day] : off };
}
fs.writeFileSync(META, JSON.stringify({
  ranAt: new Date().toISOString(),
  goact: goactDay(old.goact),
  products: keep(products, oldProducts),
  items: keep({ ...items, sales: undefined, salesAt: undefined }, old.items),
  // 3112 sales report (end of the day, or Refresh + sales report): last good copy is kept when a try fails
  sales: items.sales ? (items.sales.ok ? { ok: true, syncedAt: items.salesAt || items.syncedAt, day: items.sales.day, units: items.sales.units, lines: items.sales.lines, days: items.sales.days, ...fixMeta(items.sales, old.sales) }
    : { ...(old.sales || {}), ok: false, failedAt: new Date().toISOString(), err: items.sales.err }) : (old.sales || null),
  returns: R4 ? (R4.ok ? { ok: true, syncedAt: new Date().toISOString() } : { ...(old.returns || {}), ok: false, failedAt: new Date().toISOString() }) : (old.returns || null),   // 3004
  opening: R5 ? (R5.ok ? { ok: true, syncedAt: new Date().toISOString(), q: R5.q, mq: R5.mq } : { ...(old.opening || {}), ok: false, failedAt: new Date().toISOString() }) : (old.opening || null),   // 3332
  month: (() => { try { return JSON.parse(fs.readFileSync(MSTATE, 'utf8')); } catch { return old.month || undefined; } })(),   // the full check of last month, for its note on Sync status
  // RETRY_IN=3: a part failed and the workflow tries again in 3 minutes (the pages show this)
  ...((!products.ok || !items.ok || EMI_HAND) && lastIp ? { failIp: lastIp } : {}),
  ...(EMI_HAND ? { emiRetry: 1 } : {}),   // the retry job does the EMI upload
  ...((!products.ok || !items.ok || EMI_HAND) && process.env.RETRY_IN ? { retryAt: new Date(Date.now() + Number(process.env.RETRY_IN) * 60000).toISOString() } : {}),
}, null, 2));

// sync log for the Sync status tab: last 7 days, one line per try (the retry is marked)
try {
  const LOG = 'data/sync-log.json'; let L = [];
  try { L = JSON.parse(fs.readFileSync(LOG, 'utf8')); } catch {}
  const st = x => x.skipped ? 'skip' : x.ok ? 'ok' : 'fail';
  L.push({ t: new Date().toISOString(), p: st(products), i: st(items), ...(items.sales ? { s: items.sales.ok ? 'ok' : 'fail' } : GO.why && !GO.ok ? { s: 'fail' } : {}), ...(R4 ? { r4: R4.ok ? 'ok' : 'fail', ...(R4.q ? { rq: R4.q } : {}) } : {}), ...(R5 ? { r5: R5.ok ? 'ok' : 'fail', ...(R5.q ? { oq: R5.q } : {}) } : {}), ...(process.env.RETRY_RUN ? { r: 1 } : {}), ...(ONLY === 'sales' ? { o: 1 } : {}), ...(RG && RGR ? { rg: RG, ...(RGR.chg ? { rc: RGR.chg } : {}), ...(RGR.bad || (R4 && !R4.ok) ? { rb: 1 } : {}) } : {}), ...(lastIp ? { ip: lastIp } : {}), ...(myIp ? { sv: myIp } : {}) });
  const cut = new Date(Date.now() - 7 * 864e5).toISOString();
  fs.writeFileSync(LOG, JSON.stringify(L.filter(x => x.t >= cut).slice(-400)));
} catch (e) { console.log('sync log not saved:', e.message); }
console.log(`products-export: ${products.ok ? 'OK' : 'FAILED'} | item list: ${items.ok ? 'OK' : 'FAILED'}`);
if (!products.ok || !items.ok) process.exitCode = 1;
if (EMI_HAND) { console.log('Auto EMI upload: handed to the retry on a fresh server in 3 minutes'); process.exitCode = 1; }
if (items.sales && !items.sales.ok) { console.log('sales report 3112: FAILED - the retry tries it on a new server'); process.exitCode = 1; }
