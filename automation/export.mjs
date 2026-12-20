// Downloads both stock files at the same time:
//   1. products-export from ecommerce.gowelmart.com  -> data/products-export.csv
//   2. 3320 Item List from GoAct                     -> data/item-list.csv (phones only, no prices)
//   3. at the end of the day: 3112 Sales Detail (today) -> data/sales-actual.json (item code + units sold per day only)
// If one site fails, the other file is still saved and the old copy of the failed one is kept.
// GitHub Secrets used: GWM_EMAIL, GWM_PASSWORD, GOACT_USERNAME, GOACT_PASSWORD
import { chromium } from 'playwright';
import fs from 'node:fs';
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
    fs.writeFileSync('data/products-export.csv', slimProducts(text2));   // only the columns the site and the Sheet use (no image links / descriptions): ~85% smaller
    log(`saved (${rows} rows)`);
    return { rows };
  }
  throw new Error('Export did not appear in Notifications in time');
}

/* ------------------------- 2. 3320 Item List -------------------------- */

//<pure>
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
const SHEET_URL = 'https://script.google.com/macros/s/AKfycbw8ZfvVeCVqO99yPXI4w342lR_VQvorTMoAsF4I-aCyi5z1kxP20RKWpY84xTpWZZ21yw/exec';
async function sheetPost(body) {
  const r = await fetch(SHEET_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...body, key: process.env.SALES_UPLOAD_KEY }), redirect: 'follow', signal: AbortSignal.timeout(120000) });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { throw new Error(`Sheet answered ${r.status}: ${t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 120)}`); }
  if (!j.ok) throw new Error(`Sheet said: ${j.error}`); return j;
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
  const out = {}, names = {}, vals = {}, fp = {}, fpv = {}; let lines = 0, units = 0;
  // PRV: the full sale line for the private Sheet files (customer, cost, margin, IMEI) - never written to the repo.
  const dIdx = DETAIL_COLS.map(c => h.findIndex(x => x.toLowerCase().replace(/\s+/g, ' ').trim() === c.toLowerCase())), dHeads = DETAIL_COLS.filter((c, i) => dIdx[i] >= 0), detail = {};
  const ni = find(/^item\s*name$/i), coi = find(/^colou?r$/i), mi = find(/^model$/i), ti = find(/^type\s*of\s*material$/i), pi = find(/^priority$/i), ai = find(/^item\s*net\s*amount$/i), cci = find(/^customer\s*category$/i);
  const g = (r, i) => i >= 0 ? String(r[i] || '').trim() : '';
  rows.slice(hi + 1).forEach(r => {
    const code = String(r[ci] || '').trim(); if (!/^\d+$/.test(code)) return;             // skips NetTotal / blank rows
    lines++;
    names[code] = [g(r, ni), g(r, coi), g(r, mi), g(r, ti), g(r, pi)];                   // name, colour, model, type, priority - no prices
    const d = di >= 0 ? day(r[di]) : ''; if (!d) return;
    (detail[d] = detail[d] || []).push(dIdx.filter(i => i >= 0).map(i => String(r[i] == null ? '' : r[i]).trim()));
    const q = qi >= 0 ? Number(String(r[qi]).replace(/,/g, '')) : 1; if (!isFinite(q) || !q) return;   // no Qty column = one unit per line
    (out[d] = out[d] || {})[code] = (out[d][code] || 0) + q; units += q;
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
  return { detail, dHeads, days: out, lines, units, qtyCol: qi >= 0 ? h[qi] : '', heads: h.filter(Boolean), from, to, names, vals, fp, fpv, hasVals: ai >= 0, hasFp: cci >= 0 };
}
// data/categories.json: every category pair GoAct has, and which ones are new since the check started (the site shows a notice for them)
function newCats(types, log) {
  const F = 'data/categories.json', now = new Date().toISOString();
  let old = null; try { old = JSON.parse(fs.readFileSync(F, 'utf8')); } catch {}
  const first = !old || !old.seen, seen = first ? {} : old.seen;
  const where = t => t.cat === '' ? 'not on any page' : t.odd ? 'Accessories page (All groups only - no group chip of its own)' :
    (MAIN_NAMES[t.cat] || (MAP.x[t.cat] && MAP.x[t.cat].n) || t.cat) + (t.web && t.web.g ? ' / ' + t.web.g : '');
  const list = Object.keys(types).sort().map(k => { const t = types[k]; if (!seen[k]) seen[k] = first ? 'start' : now;
    return { mat: t.mat, mob: t.mob, items: t.n, stock: Math.round(t.s), where: where(t), placed: t.cat !== '' && !t.odd, cat: t.cat, web: t.web, key: mapKey(t.mat, t.mob), first: seen[k] === 'start' ? '' : seen[k] }; });
  const fresh = list.filter(t => t.first && !t.placed);
  fresh.forEach(t => log(`NEW CATEGORY in GoAct: TYPE OF MOBILE "${t.mob}" (TYPE OF MATERIAL "${t.mat}") - ${t.items} item(s), ${t.stock} in stock - ${t.where}`));
  fs.writeFileSync(F, JSON.stringify({ at: now, start: first ? now : old.start, note: 'GoAct categories (TYPE OF MATERIAL | TYPE OF MOBILE). first = when a pair first appeared after the check started; placed = false means it has no proper place on the site yet', seen, types: list }));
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
  const pri = rows[h].findIndex(c => norm(c) === 'priority');
  const fpCsv = [[...KEEP, 'PRIORITY'], ...fps.map(r => [...idx.map(i => r[i] || ''), pri < 0 ? '' : (r[pri] || '')])].map(r => r.map(q).join(',')).join('\n') + '\n';
    const accCsv = [[...KEEP, 'MODEL', 'PRIORITY'], ...accs.map(r => [...idx.map(i => r[i] || ''), mi < 0 ? '' : (r[mi] || ''), pi < 0 ? '' : (r[pi] || '')])].map(r => r.map(q).join(',')).join('\n') + '\n';
  const fpgCsv = [[...KEEP, 'MODEL', 'PRIORITY'], ...fpgs.map(r => [...idx.map(i => r[i] || ''), mi < 0 ? '' : (r[mi] || ''), pi < 0 ? '' : (r[pi] || '')])].map(r => r.map(q).join(',')).join('\n') + '\n';
  const xCsv = list => [[...KEEP, 'MODEL', 'PRIORITY'], ...list.map(r => [...idx.map(i => r[i] || ''), mi < 0 ? '' : (r[mi] || ''), pi < 0 ? '' : (r[pi] || '')])].map(r => r.map(q).join(',')).join('\n') + '\n';
  // Overview page: every live (non-EOL) smartphone, feature phone and accessory (incl. storage + personal care) with brand + priority. Still no prices or costs.
  const bi = rows[h].findIndex(c => norm(c) === 'brand');
  const grp = r => { const c = catOf(r); return c === 'EOL' ? (Number(String(r[idx[4]] || '0').replace(/,/g, '')) !== 0 ? 'EOL' : '') : c; };   // EOL rows (with stock) are marked EOL - pages keep them separate
  const ovCsv = [['CAT', 'TYPE OF MOBILE', 'BRAND', 'PRIORITY', 'Item Code', 'Item Name', 'Total Stock', 'MODEL', 'COLOUR'],
    ...items.filter(grp).map(r => [grp(r), r[idx[1]] || '', bi < 0 ? '' : (r[bi] || ''), pi < 0 ? '' : (r[pi] || ''), r[idx[2]] || '', r[idx[3]] || '', r[idx[4]] || '', mi < 0 ? '' : (r[mi] || ''), r[idx[5]] || ''])]
    .map(r => r.map(q).join(',')).join('\n') + '\n';
  // stock value at purchase price (Overview): only totals per category / accessory group / priority - never a cost per item
  const ppi = rows[h].findIndex(c => norm(c) === 'purchase price');
  const free = {}; try { const pr = parseCsv(productsText || ''), ph = (pr[0] || []).map(norm), si = ph.indexOf('sku'), ai = ph.indexOf('available_quantity');
    if (si >= 0 && ai >= 0) pr.slice(1).forEach(r => { const a = Number(String(r[ai] || '').replace(/,/g, '')); if (r[si] && !isNaN(a)) free[String(r[si]).trim()] = a; }); } catch {}
  const accGrp = r => accGrpMap(MAP, r[idx[0]], r[idx[1]]);
  const val = {}; let noPrice = 0;
  if (ppi >= 0) items.forEach(r => { const c = grp(r); if (!c) return;   // EOL too (EOL rows here always hold stock) - the Overview keeps it apart from the total
    const tot = Math.max(0, Number(String(r[idx[4]] || '0').replace(/,/g, '')) || 0); if (!tot) return;
    const price = Number(String(r[ppi] || '0').replace(/,/g, '')) || 0, code = String(r[idx[2]] || '').trim();
    const f = free[code] === undefined || free[code] < 0 ? tot : Math.min(tot, free[code]);
    const pr = String(pi < 0 ? '' : r[pi] || '').trim().toUpperCase(), k = c + '|' + (c === 'ACC' ? accGrp(r) : '') + '|' + (['HP', 'MP', 'LP'].includes(pr) ? pr : 'OTHER');
    const x = val[k] || (val[k] = [0, 0, 0, 0, 0]); x[0] += tot; x[1] += tot * price; x[2] += f; x[3] += f * price; if (!price) { x[4] += tot; noPrice += tot; } });
  Object.values(val).forEach(x => { x[1] = Math.round(x[1]); x[3] = Math.round(x[3]); });
  const valJson = ppi < 0 ? null : JSON.stringify({ at: new Date().toISOString(), note: 'stock value at Purchase Price (3320) - totals only: [units in hand, value in hand, units free to sell, value free to sell, units without a purchase price]', g: val });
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

async function goactLogin(page, log) {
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
async function exportItemList(page, log) {
  await goactLogin(page, log);

  log('open report 3320');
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
    const frame = await page.locator('#reprortFrame').count();
    throw new Error(`Report 3320 did not load (report frame ${frame ? 'present' : 'missing'}, page ${new URL(page.url()).hash.split('?')[0] || '/'})`);
  }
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
  const out = slimItemList(fs.readFileSync(await dl.path(), 'utf8'), fs.existsSync('data/products-export.csv') ? fs.readFileSync('data/products-export.csv', 'utf8') : '');
  if (out.total < total) throw new Error(`GoAct file is incomplete: ${out.total} of ${total} items`);
  if (!out.phones) throw new Error('No smartphones found in the 3320 file');
  fs.writeFileSync('data/item-list.csv', out.csv);            // smartphones only (the Sheet reads this one)
  fs.writeFileSync('data/item-list-fp.csv', out.fpCsv);      // feature phones only
  fs.writeFileSync('data/item-list-acc.csv', out.accCsv);    // accessories only
  fs.writeFileSync('data/item-list-fpg.csv', out.fpgCsv);    // Factory Price only
  fs.writeFileSync('data/item-list-fps.csv', out.fpsCsv);    // FP Stock (our Factory Price store stock)
  fs.writeFileSync('data/item-list-ea.csv', out.eaCsv);      // Electronics & Appliances (tabs, TVs, electronics, home appliances)
  fs.writeFileSync('data/item-list-eol.csv', out.eolCsv);    // EOL models that still hold stock
  fs.writeFileSync('data/overview.csv', out.ovCsv);          // overview page (all groups)
  if (out.valJson) fs.writeFileSync('data/stock-value.json', out.valJson);   // stock value at purchase price, totals only (Overview)
  if (out.blank) log(`${out.blank} item(s) have no TYPE OF MOBILE - not on any page`);
  fs.writeFileSync('data/item-list-unc.csv', out.unc);   // Uncategorized page
  for (const f of fs.readdirSync('data')) { const m = f.match(/^item-list-(c\d+)\.csv$/); if (m && !out.custom[m[1]]) fs.unlinkSync('data/' + f); }   // a new main category that was taken off again
  Object.keys(out.custom).forEach(k => fs.writeFileSync(`data/item-list-${k}.csv`, out.custom[k]));   // new main categories added on the website
  try { newCats(out.types, log); } catch (e) { log('category check failed:', e.message); }
  log(`saved (${out.phones} smartphones + ${out.fps} feature phones out of ${out.total} items)`);
  // end of the day (or SALES=1): today's real sales from report 3112, to correct the sales worked out from stock changes
  let sales = null;
  if (true) {                                                  // every sync downloads today's 3112 sales report
    try { sales = { ok: true, ...(await exportSales(page, log)) }; } catch (e) { log('sales report 3112 FAILED (stock files are still saved):', e.message); sales = { ok: false, err: String(e.message || e).slice(0, 160) }; }
  }
  return { sales, rows: out.phones, fp: out.fps, acc: out.accs, fpg: out.fpgs, fps: out.fpss, ea: out.eas, eol: out.eols, all: out.all };   // counts for each page's Sync status
}

const URL3112 = () => `${GOACT}/gfc/index.html#/reports/3112?reportName=Sales%20Detail%20-%20Categorywise&uiVersion=2`;
let last3112 = '';
async function waitTotal(report, ms, before = -2) {          // waits for 3112's "Total: N Record(s)" (and for it to change when before is given)
  for (const end = Date.now() + ms; Date.now() < end; await sleep(2000)) {
    const text = await report.locator('body').innerText({ timeout: 10000 }).catch(() => ''); last3112 = text;
    // the report ran but nobody was billed yet (early morning): GoAct shows "No Records Found!" instead of the table - that is 0 sale lines, not a failure
    if (/3112\s*:\s*Sales Detail/i.test(text) && /No\s*Records\s*Found/i.test(text) && !/Main\s*Filters/i.test(text)) { if (before === -2 || before !== 0) return 0; continue; }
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
async function export3112Range(page, report, from, to, log) {
  log(`3112 catch-up: Bill Date ${from} to ${to}`);
  const before = -1;
  const vis = l => l.filter({ visible: true }).first();
  const shown = async l => await vis(l).isVisible().catch(() => false);
  const popup = () => report.getByText(/^\s*Start Date\s*$/i);
  const tryClick = async (l, why) => { if (await shown(l)) { await vis(l).click().catch(() => {}); await sleep(1500); const ok = await shown(popup()); log(`3112 calendar: clicked ${why} -> ${ok ? 'open' : 'not open'}`); return ok; } return false; };
  // the page opens on Main Filters with "Bill Date" and a calendar icon next to it
  const bd = report.getByText(/^\s*Bill\s*Date\s*$/i);
  const opened = await shown(popup())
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
  const pick = async (cal, iso) => {                               // greyed 29/30 at top = last month, 1..10 at bottom = next month
    const d = Number(iso.slice(8)); const cells = cal.getByText(String(d), { exact: true });
    const n = await cells.count(); if (!n) throw new Error(`day ${d} not in calendar`);
    await cells.nth(d < 15 ? 0 : n - 1).click(); await sleep(700);
  };
  await pick(cals.nth(0), from); await pick(cals.nth(1), to);
  const applies = () => report.getByRole('button', { name: /^\s*apply\s*$/i }).filter({ visible: true });
  if (!(await applies().count())) throw new Error('no Apply button found');
  await applies().first().click(); await sleep(1500);                                  // the calendar's Apply
  if (await applies().count()) { await applies().first().click().catch(() => {}); }    // the Main Filters panel's Apply
  let total = await waitTotal(report, 180000, before);
  if (total < 0) total = await waitTotal(report, 5000);
  if (total < 0) throw new Error('report did not reload');
  log(`3112 ${from} to ${to} shows ${total} sale line(s)`);
  const res = await export3112(page, report, total, log);
  if (res.from !== from || res.to !== to) throw new Error(`file covers ${res.from || '?'} to ${res.to || '?'}, not ${from} to ${to} - not trusting it`);
  return res;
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
  A.man = A.man || {}; A.mseen = A.mseen || {};
  if (process.env.SALES_UPLOAD_KEY) {
    try {
      let got = 0, skip = 0;
      for (let round = 0; round < 6; round++) {
        const j = await sheetPost({ action: 'salessum', known: A.mseen, have: Object.keys(A.days), max: 60 });
        const ds = Object.keys(j.days || {}); if (!ds.length) break;
        ds.forEach(d => { const S = j.days[d]; A.mseen[d] = S.at || '1';
          if (A.days[d] && !A.man[d]) { skip++; return; }                       // GoAct's own sync of that day wins
          A.days[d] = S.u || {}; A.vals[d] = S.v || {}; A.fp[d] = S.f || {}; A.fpv[d] = S.fv || {}; A.full[d] = 1; A.man[d] = S.up ? 'up' : 'saved';
          Object.keys(S.n || {}).forEach(c => { if (!A.names[c]) A.names[c] = S.n[c]; }); got++; });
        if (!j.more) break;
      }
      if (got || skip) log(`sales history from the private Sheet: ${got} day(s) added${skip ? `, ${skip} skipped (already synced from GoAct)` : ''}`);
    } catch (e) { log(`sales history from the private Sheet not read (the rest of the sync is fine): ${e.message}`); }
  }
  const put = r => { Object.keys(r.days).forEach(d => { all[d] = r.days[d]; allV[d] = (r.vals || {})[d] || {}; allF[d] = (r.fp || {})[d] || {}; allFV[d] = (r.fpv || {})[d] || {}; }); Object.assign(A.names, r.names || {}); };

  log('open report 3112 (today)');
  let report = await open3112(page, log);
  const total = await waitTotal(report, 150000);
  if (total < 0) throw new Error(`report 3112 did not load (page ${new URL(page.url()).hash.split('?')[0] || '/'}, shows: ${last3112.replace(/\s+/g, ' ').slice(0, 120)})`);
  log(`3112 shows ${total} sale line(s) today`);
  const res = await export3112(page, report, total, log);
  put(res); if (!all[today]) all[today] = {};
  const PRV = {}, prvPut = r => Object.keys(r.detail || {}).forEach(d => { PRV[d] = { h: r.dHeads, r: r.detail[d] }; });
  prvPut(res); if (!PRV[today]) PRV[today] = { h: DETAIL_COLS, r: [] };                   // a day with no sales is still a checked day

  // missed days: the last 31 days before today with no saved report (from the first saved day; the very first time, from 14 Dec 2026 when sync went live)
  const first = '2026-12-14';                                  // the site's first day of history
  const missing = [];
  for (let i = 31; i >= 1; i--) { const d = new Date(Date.parse(today + 'T00:00:00Z') - i * 864e5).toISOString().slice(0, 10); if (d >= first && (!A.days[d] || !A.full[d])) missing.push(d); }   // full: the day was fetched again after it ended (so bills made after the last sync of that day are in, with names, billed amounts and FP), once per day
  let fixed = [], fixInfo = [], fixErr = '';
  const unitsOf = o => Object.values(o || {}).reduce((x, y) => x + y, 0);
  if (missing.length) {
    log(`3112 missed day(s): ${missing.join(', ')}`);
    const mine = missing.filter(d => d.slice(0, 7) === today.slice(0, 7));
    if (mine.length < missing.length) log(`3112 catch-up: ${missing.length - mine.length} day(s) are in last month - the calendar only covers this month, skipped`);
    if (mine.length) {
      const yday = new Date(Date.parse(today + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
      try {
        await page.reload({ waitUntil: 'commit', timeout: 60000 });     // fresh 3112 page, Main Filters open
        report = page.frameLocator('#reprortFrame');
        for (const end = Date.now() + 120000; Date.now() < end; await sleep(2000)) if (/Bill\s*Date/i.test(await report.locator('body').innerText({ timeout: 10000 }).catch(() => ''))) break;
        await sleep(2000);
        const r = await export3112Range(page, report, mine[0], yday, log);
        prvPut(r); Object.assign(A.names, r.names || {}); mine.forEach(d => { all[d] = r.days[d] || {}; allV[d] = (r.vals || {})[d] || {}; allF[d] = (r.fp || {})[d] || {}; allFV[d] = (r.fpv || {})[d] || {}; A.full[d] = 1; fixed.push(d); fixInfo.push({ d, b: unitsOf(A.days[d]), a: unitsOf(r.days[d]) }); });   // every day of the range is complete now, a day with no sales included
      } catch (e) { fixErr = String(e.message || e).slice(0, 120); log(`3112 catch-up failed (today's report is still saved): ${e.message}`); }
    }
    log(fixed.length ? `3112 catch-up fixed: ${fixed.join(', ')}` : '3112 catch-up fixed nothing');
  }
  // PRV: send what this sync has, then fill days of this month the Sheet does not have yet (up to 7 days per sync)
  const held = await sendDetail(PRV, log);
  if (held && !fixErr) {
    const yday = new Date(Date.parse(today + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10), have = new Set(held.days), v2 = held.v2 ? new Set(held.v2) : null, gap = [];   // v2 = saved with IMEI; older days are fetched again once
    for (let t = Date.parse(today.slice(0, 8) + '01T00:00:00Z'); t <= Date.parse(yday + 'T00:00:00Z'); t += 864e5) { const d = new Date(t).toISOString().slice(0, 10); if (!have.has(d) || (v2 && !v2.has(d))) gap.push(d); }
    if (gap.length && yday.slice(0, 7) === today.slice(0, 7)) {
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

  Object.keys(all).forEach(d => { A.days[d] = all[d]; delete A.man[d]; if (allV[d]) A.vals[d] = allV[d]; if (allF[d]) { A.fp[d] = allF[d]; A.fpv[d] = allFV[d]; } });
  const keep = Object.keys(A.days).sort().slice(-3700), K = {}, KV = {}, KF = {}, KFV = {}, KU = {}, KM = {}; keep.forEach(d => { K[d] = A.days[d]; if (A.man[d]) KM[d] = A.man[d]; if (A.full[d]) KU[d] = 1; if (A.vals[d]) KV[d] = A.vals[d]; if (A.fp[d]) { KF[d] = A.fp[d]; KFV[d] = A.fpv[d] || {}; } });
  fs.writeFileSync(F, JSON.stringify({ at: new Date().toISOString(), source: 'GoAct 3112 Sales Detail', full: KU, days: K, vals: KV, fp: KF, fpv: KFV, names: A.names, man: KM, mseen: A.mseen }));   // man: day came from the private Sheet ('up' = uploaded report)
  log(`saved real sales for ${Object.keys(all).sort().join(', ')}`);
  return { day: today, units: Object.values(all[today] || {}).reduce((a, b) => a + b, 0), lines: res.lines, days: Object.keys(K).slice(-31), ...(missing.length ? { missed: missing, fixed, fix: fixInfo, fixErr } : {}) };
}

/* ------------------------- run both together -------------------------- */

fs.mkdirSync('data', { recursive: true });
const browser = await chromium.launch();

let lastIp = '';
// this GitHub server's internet address, logged on every sync (shows whether failures come from one group of servers)
const myIp = await fetch('https://api.ipify.org', { signal: AbortSignal.timeout(8000) }).then(r => r.text()).then(t => t.trim()).catch(() => '');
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
    if (r.ok || t === tries) return r;
    logger(tag)(`opening a fresh browser window and trying again in 60s (${t + 1}/${tries})`);
    await sleep(FINAL ? 30000 : 60000);
  }
}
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
    return { ok: false };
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
let ONLY = process.env.ONLY || (GOACT_OPEN ? '' : 'products');
// SALES=only: just the 3112 sales report - unless the last stock sync is 1 hour old or more, then a full sync
if (process.env.SALES === 'only' && GOACT_OPEN && !process.env.ONLY) {
  let m = {}; try { m = JSON.parse(fs.readFileSync(META, 'utf8')); } catch {}
  const age = m.items && m.items.syncedAt ? (Date.now() - Date.parse(m.items.syncedAt)) / 60000 : 1e9;
  if (age < 60) { ONLY = 'sales'; console.log(`Sales report only (last stock sync ${Math.round(age)} min ago)`); }
  else console.log(`Sales report only was asked, but the last stock sync is ${age > 1e8 ? 'unknown' : Math.round(age) + ' min'} old - doing a full sync`);
}
if (!process.env.ONLY && !GOACT_OPEN) console.log('GoAct is closed now - syncing products-export only');
const SKIP = { skipped: true, ok: true };
const [products, items] = await Promise.all([
  ONLY === 'items' || ONLY === 'sales' ? SKIP : run('products', exportProducts, true),
  ONLY === 'products' ? SKIP : ONLY === 'sales' ? run('itemlist', salesOnly, false) : run('itemlist', exportItemList, false),   // no screenshots: that page shows purchase prices
]);
// The sales report matters most (the 8:20 PM one fixes the whole day): if it was not saved - 3320 failed before it,
// or 3112 itself failed - log in again in a brand-new window and get just the sales report (2 tries).
if (ONLY !== 'products' && GOACT_OPEN && !(items.sales && items.sales.ok)) {
  console.log('sales report not saved yet - trying it alone in a fresh window');
  const s2 = await run('sales', async (p, l) => { await goactLogin(p, l); return { sales: { ok: true, ...(await exportSales(p, l)) } }; }, false);
  if (s2.ok && s2.sales) { items.sales = s2.sales; items.salesAt = s2.syncedAt; }
}
await browser.close();

let old = {};
try { old = JSON.parse(fs.readFileSync(META, 'utf8')); } catch {}
// earlier days fetched again this morning (yesterday's late bills): shown on Sync status for the rest of the day
function fixMeta(now, before) {
  const day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  if (now.missed && now.missed.length) return { fix: now.fix || [], fixErr: now.fixErr || '', fixAt: new Date().toISOString(), fixOn: day };
  return before && before.fixOn === day ? { fix: before.fix, fixErr: before.fixErr, fixAt: before.fixAt, fixOn: before.fixOn } : {};
}
const keep = (now, before) => now.skipped ? (before || null) : now.ok ? { ...now, ok: true } : (before ? { ...before, ok: false } : null);
const oldProducts = old.products || (old.syncedAt ? { syncedAt: old.syncedAt, rows: old.rows } : null);
fs.writeFileSync(META, JSON.stringify({
  ranAt: new Date().toISOString(),
  products: keep(products, oldProducts),
  items: keep({ ...items, sales: undefined, salesAt: undefined }, old.items),
  // 3112 sales report (end of the day, or Refresh + sales report): last good copy is kept when a try fails
  sales: items.sales ? (items.sales.ok ? { ok: true, syncedAt: items.salesAt || items.syncedAt, day: items.sales.day, units: items.sales.units, lines: items.sales.lines, days: items.sales.days, ...fixMeta(items.sales, old.sales) }
    : { ...(old.sales || {}), ok: false, failedAt: new Date().toISOString(), err: items.sales.err }) : (old.sales || null),
  // RETRY_IN=3: a part failed and the workflow tries again in 3 minutes (the pages show this)
  ...((!products.ok || !items.ok) && lastIp ? { failIp: lastIp } : {}),
  ...((!products.ok || !items.ok) && process.env.RETRY_IN ? { retryAt: new Date(Date.now() + Number(process.env.RETRY_IN) * 60000).toISOString() } : {}),
}, null, 2));

// sync log for the Sync status tab: last 7 days, one line per try (the retry is marked)
try {
  const LOG = 'data/sync-log.json'; let L = [];
  try { L = JSON.parse(fs.readFileSync(LOG, 'utf8')); } catch {}
  const st = x => x.skipped ? 'skip' : x.ok ? 'ok' : 'fail';
  L.push({ t: new Date().toISOString(), p: st(products), i: st(items), ...(items.sales ? { s: items.sales.ok ? 'ok' : 'fail' } : {}), ...(process.env.RETRY_RUN ? { r: 1 } : {}), ...(ONLY === 'sales' ? { o: 1 } : {}), ...(lastIp ? { ip: lastIp } : {}), ...(myIp ? { sv: myIp } : {}) });
  const cut = new Date(Date.now() - 7 * 864e5).toISOString();
  fs.writeFileSync(LOG, JSON.stringify(L.filter(x => x.t >= cut).slice(-400)));
} catch (e) { console.log('sync log not saved:', e.message); }
console.log(`products-export: ${products.ok ? 'OK' : 'FAILED'} | item list: ${items.ok ? 'OK' : 'FAILED'}`);
if (!products.ok || !items.ok) process.exitCode = 1;
if (items.sales && !items.sales.ok) { console.log('sales report 3112: FAILED - the retry tries it on a new server'); process.exitCode = 1; }
