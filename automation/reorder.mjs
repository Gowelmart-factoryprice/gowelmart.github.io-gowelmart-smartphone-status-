// Writes data/reorder-sp.json: sales speed of every smartphone model, for the Google Sheet's
// "Fill NEEDED from website" menu. Same speed rule as the website's Reorder list:
// units sold over the model's last 14 days WITH STOCK (looking back up to 90 days, so a model that ran out keeps
// the speed it had before), divided by those days (at least 7 when there are few). A day counts as with stock if the
// model had stock at any time that day (the day it sold out counts too) or sold that day.
// Model name, priority, in hand, free to sell, per day (7/14/30/90 days), median by trend (md7/14/30/90) and units sold per day - no prices.
import fs from 'node:fs';
import { loadSR, gwNet } from './returns.mjs';

const DAYS = 14, DAY = 864e5;
const now = Date.now();

function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  text = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
const read = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const num = v => { const x = parseFloat(String(v ?? '').replace(/,/g, '')); return isNaN(x) ? 0 : x; };
const prioOf = v => { const p = String(v || '').trim().toUpperCase(); return ['HP', 'MP', 'LP'].includes(p) ? p : 'OTHER'; };
const PRANK = { HP: 0, MP: 1, LP: 2, OTHER: 3 };
// smartphone model = "BRAND MODEL(ram/rom)" (colour dropped), the same rule as the website
function modelOf(name, colour) {
  const raw = String(name || '').replace(/^[\s-]+/, '').replace(/\s+/g, ' ').trim().toUpperCase();
  const m = raw.match(/^(.*?\([^()]*\))/); if (m) return m[1].trim();
  let s = raw.replace(/\s*-\s*(FR|ACT)$/, '').trim(), c = String(colour || '').trim().toUpperCase();
  if (c && c.length < s.length && s.endsWith(c)) s = s.slice(0, -c.length).replace(/[\s-]+$/, '');
  return s || raw;
}
const istDay0 = ms => { const d = new Date(ms + 330 * 60000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - 330 * 60000; };

// items: overview.csv smartphone rows
const ov = parseCsv(read('data/overview.csv')), h = ov[0] || [], ix = k => h.indexOf(k);
if (ix('Item Code') < 0) { console.log('reorder: no overview.csv - skipped'); process.exit(0); }
const pe = parseCsv(read('data/products-export.csv')), ph = pe[0] || [], si = ph.indexOf('sku'), ai = ph.indexOf('available_quantity');
const web = {}; if (si >= 0 && ai >= 0) pe.slice(1).forEach(r => { if (r[si]) web[String(r[si]).trim()] = r[ai]; });

const models = {};
ov.slice(1).forEach(r => {
  if (r[ix('CAT')] !== 'SP' || !r[ix('Item Code')]) return;
  const code = String(r[ix('Item Code')]).trim(), tot = Math.max(0, num(r[ix('Total Stock')])), av = web[code];
  const free = Math.max(0, av === undefined || av === '' || num(av) < 0 ? tot : num(av));
  const n = modelOf(r[ix('Item Name')], ix('COLOUR') >= 0 ? r[ix('COLOUR')] : '');
  const m = models[n] || (models[n] = { n, pr: 'OTHER', codes: [], tot: 0, free: 0 });
  const p = prioOf(r[ix('PRIORITY')]); if (PRANK[p] < PRANK[m.pr]) m.pr = p;
  m.codes.push(code); m.tot += tot; m.free += free;
});

// history: snapshots of in hand per code ({t, d:{code:[in hand, free]}}), oldest first
let snaps = [];
try { snaps = (JSON.parse(read('data/history.json')).snaps || []).map(s => ({ t: Date.parse(s.t), d: s.d })).sort((a, b) => a.t - b.t); } catch {}
let real = {}; try { const S = JSON.parse(read('data/sales-actual.json')); real = S.days || {}; real = gwNet(S, loadSR()).days || real; } catch {}   // returns are not sales speed
const realD0 = Object.keys(real).map(iso => Date.parse(iso + 'T00:00:00Z') - 330 * 60000).filter(d0 => d0 <= istDay0(now));
// a day with a real sales report before the stock history started is a day of data too
const first = Math.min(snaps.length ? snaps[0].t : now, ...realD0);
const have = Math.max(1, (now - first) / DAY);
const MAXD = 365;
// units sold per code in the last D days, only for days without a 3112 report (the report's own units are added below)
function soldIn(D) {
  const from = now - D * DAY, sold = {}, cur = {};
  snaps.forEach(s => { for (const c in s.d) { const was = cur[c], v = s.d[c]; cur[c] = v; if (!was || s.t < from || realDay[istDay0(s.t)]) continue; const diff = v[0] - was[0]; if (diff < 0) sold[c] = (sold[c] || 0) - diff; } });
  return sold;
}
// per IST day (last MAXD days, oldest first): end-of-day stock state + units sold that day
const nDays = Math.min(MAXD, Math.round((istDay0(now) - istDay0(first)) / DAY) + 1);
const day0 = istDay0(now) - (nDays - 1) * DAY, days = [], st = {}, cur = {};
let i = 0;
for (let k = 0; k < nDays; k++) {
  const end = day0 + (k + 1) * DAY, sold = {}, on = {};
  for (const c in cur) if (cur[c] && cur[c][0] > 0) on[c] = 1;   // had stock going into the day
  while (i < snaps.length && snaps[i].t < end) {
    const s = snaps[i];
    for (const c in s.d) { const was = cur[c], v = s.d[c]; cur[c] = v; if (v && v[0] > 0) on[c] = 1; if (was && s.t >= day0 + k * DAY) { const diff = v[0] - was[0]; if (diff < 0) sold[c] = (sold[c] || 0) - diff; } }
    i++;
  }
  days.push({ any: i > 0, on, sold });
}
// real sales (GoAct 3112) replace the stock-change guess on finished days that have a saved report
const realDay = {}; Object.keys(real).forEach(iso => { const d0 = Date.parse(iso + 'T00:00:00Z') - 330 * 60000; if (d0 <= istDay0(now)) realDay[d0] = real[iso]; });
days.forEach((d, k) => { const R = realDay[day0 + k * DAY]; if (R) { d.sold = {}; for (const c in R) if (R[c]) d.sold[c] = R[c]; } });
const WIN = [7, 14, 30, 90], soldW = {}; WIN.forEach(D => { soldW[D] = soldIn(D);
  for (const k in realDay) { const d0 = +k; if (d0 < now - D * DAY) continue; 
    for (const c in realDay[k]) soldW[D][c] = (soldW[D][c] || 0) + realDay[k][c]; }
  for (const c in soldW[D]) if (soldW[D][c] <= 0) delete soldW[D][c]; });
const rows = Object.values(models).map(m => {
  // before the stock history (uploaded old reports) stock is unknown: a model counts as stocked from its first sale on (not only on the days it sold - that made slow sellers look fast)
  let carried = false;
  const inStockDay = days.map((d, k) => { if (m.codes.some(c => (d.sold[c] || 0) > 0)) carried = true; if (d.any) return m.codes.some(c => d.on[c] || (d.sold[c] || 0) > 0) ? 1 : 0; if (!realDay[day0 + k * DAY]) return 0; return carried ? 1 : 0; });
  const row = { n: m.n, pr: m.pr, tot: m.tot, free: m.free };
  const daySold = days.map(d => m.codes.reduce((a, c) => a + (d.sold[c] || 0), 0)), n = days.length, raw = {};
  WIN.forEach(D => {   // same rule as the website: sold over the last D days with stock (looking back up to max(90, D) days) / those days
    const lb = Math.max(0, n - Math.max(90, D)); let got = 0, s = 0;
    for (let k = n - 1; k >= lb && got < D; k--) { if (!inStockDay[k]) continue; got++; s += daySold[k]; }
    let use = Math.max(1, Math.min(D, have, got || D));
    const cap = Math.min(7, D, have); if (s > 0 && got < 7 && use < cap) use = cap;   // too few days with stock to judge speed: divide by the days of history there are, at most 7 (same as the website)
    raw[D] = s / use; row['pd' + D] = Math.round(s / use * 100) / 100; if (D === DAYS) { row.sold = m.codes.reduce((a, c) => a + (soldW[D][c] || 0), 0); row.pd = row['pd' + D]; }
  });
  // the median: the speed halfway between the last D days and the last 7 days with stock, the same rule as Order by: Median on the website (rdMed).
  // Order from it = ceil(md x cover - 0.000001), so rounding never adds a unit
  WIN.forEach(D => { row['md' + D] = Math.round((raw[D] + raw[7]) / 2 * 1e9) / 1e9; });
  row.s = days.map(d => m.codes.reduce((a, c) => a + (d.sold[c] || 0), 0));   // sold each day (oldest first) - for custom day counts
  row.k = inStockDay.join('');                                                  // 1 = had stock at some time that day
  return row;
}).sort((a, b) => a.n < b.n ? -1 : 1);

fs.writeFileSync('data/reorder-sp.json', JSON.stringify({ at: new Date(now).toISOString(), salesDays: DAYS, historyDays: Math.round(have * 10) / 10, day0: new Date(day0).toISOString(), rows }));
console.log(`reorder: ${rows.length} smartphone models, ${Math.round(have * 10) / 10} day(s) of history`);
