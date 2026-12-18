// Keeps data/history.json: a compact record of smartphone stock after every sync, used by the
// website's Analysis tab to work out sales (stock going down) and arrivals (stock going up).
// Only changes are stored: snaps[0] holds every item, later snaps only the items that changed.
// On the first run it rebuilds the history from the earlier syncs saved in git.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

// CAT=fp / CAT=acc node automation/history.mjs keeps the feature phone / accessories history instead.
// CAT=fpg / fps / ea / eol: Factory Price, FP Stock, Electronics & Appliances, EOL - all kept like accessories
const C = String(process.env.CAT || '').toLowerCase(), FP = C === 'fp', FPG = C === 'fpg', XC = ['fpg', 'fps', 'ea', 'eol'].includes(C) ? C : '', ACC = C === 'acc' || !!XC;
const WANT = { '': 'SP', fp: 'FP', acc: 'ACC', fpg: 'FPG', fps: 'FPS', ea: 'EA', eol: 'EOL' }[C] || 'SP';
const FILE = XC ? `data/history-${XC}.json` : ACC ? 'data/history-acc.json' : FP ? 'data/history-fp.json' : 'data/history.json';
const ITEMS = XC ? `data/item-list-${XC}.csv` : ACC ? 'data/item-list-acc.csv' : FP ? 'data/item-list-fp.csv' : 'data/item-list.csv';
// same rule as export.mjs: one category per item, by TYPE OF MOBILE
function catOf(mat, mob) { mat = mat.toLowerCase(); mob = mob.toLowerCase();
  if (mob.includes('eol')) return 'EOL'; if (mob === 'factory price') return 'FPG'; if (mob === 'fp stock') return 'FPS';
  if (['m-tabs', 'o-electronics', 'o-home appliances', 'o-televisions'].includes(mob)) return 'EA';
  if (mat === 'm-smartphone' && mob === 'm-smartphone') return 'SP'; if (mat === 'm-featurephone') return 'FP';
  if (mob.startsWith('a-') || mob.includes('personal care')) return 'ACC'; return ''; }
const KEEP_DAYS = 400;                 // a full year of history, plus a little spare

function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  text = String(text || '').replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
function table(text, key) {
  const rows = parseCsv(text);
  for (let r = 0; r < Math.min(rows.length, 15); r++) {
    const h = rows[r].map(c => String(c).trim().toLowerCase());
    if (h.includes(key)) {
      const col = {}; h.forEach((c, i) => { if (c && !(c in col)) col[c] = i; });
      return rows.slice(r + 1).map(x => (name) => col[name] === undefined ? '' : String(x[col[name]] ?? '').trim());
    }
  }
  return [];
}
const num = v => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return isNaN(n) ? null : n; };

// item code -> { n: name, c: colour, p: price, q: [in hand, free to sell] }
function snapshot(itemsCsv, productsCsv) {
  const srv = {};
  for (const g of table(productsCsv, 'sku')) {
    const sku = g('sku'); if (!sku) continue;
    srv[sku] = { a: num(g('available_quantity')), p: num(g('price_in_inr')) };
  }
  const out = {};
  for (const g of table(itemsCsv, 'item code')) {
    if (catOf(g('type of material'), g('type of mobile')) !== WANT) continue;
    const code = g('item code'); if (!code) continue;
    const total = num(g('total stock')) || 0, s = srv[code] || {};
    const free = (s.a === null || s.a === undefined || s.a < 0) ? total : s.a;
    const prev = out[code];
    out[code] = { n: g('item name'), c: g('colour').toUpperCase(), p: s.p || null, ...(ACC ? { m: g('model').toUpperCase(), t: g('type of material').toUpperCase().replace(/^A-/, ''), g: g('type of mobile').toUpperCase() } : {}), ...((ACC || FP) && g('priority') ? { pr: g('priority').toUpperCase() } : {}),
      q: prev ? [prev.q[0] + total, prev.q[1] + free] : [total, free] };
  }
  return out;
}

function load() {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return null; }
}
// full stock per item at the end of the history
function current(h) {
  const cur = {};
  for (const s of h.snaps) for (const [k, v] of Object.entries(s.d)) cur[k] = v;
  return cur;
}
function add(h, t, snap) {
  if (h.snaps.length && h.snaps[h.snaps.length - 1].t >= t) return false;   // already have this sync
  const cur = current(h), d = {};
  for (const [code, x] of Object.entries(snap)) {
    h.items[code] = { n: x.n, c: x.c, p: x.p ?? h.items[code]?.p ?? null, ...(x.m ? { m: x.m } : {}), ...(x.t ? { t: x.t } : {}), ...(x.g ? { g: x.g } : {}), ...(x.pr ? { pr: x.pr } : {}) };
    const was = cur[code];
    if (!was || was[0] !== x.q[0] || was[1] !== x.q[1]) d[code] = x.q;
  }
  for (const code of Object.keys(cur)) if (!snap[code] && (cur[code][0] || cur[code][1])) d[code] = [0, 0];
  h.snaps.push({ t, d });
  return true;
}
function trim(h) {
  const cut = new Date(Date.now() - KEEP_DAYS * 864e5).toISOString();
  let i = 0; while (i < h.snaps.length - 1 && h.snaps[i + 1].t < cut) i++;
  if (!i) return;
  const base = {}; for (let k = 0; k <= i; k++) Object.assign(base, h.snaps[k].d);
  h.snaps = [{ t: h.snaps[i].t, d: base }, ...h.snaps.slice(i + 1)];
}

// keeps the files small: syncs older than 31 days are folded into one end-of-day snapshot per day (IST).
// End-of-day stock stays exact; sales for those days come from the saved 3112 reports, and arrivals become the day's net change.
const FULL_DAYS = 31;
function compact(h) {
  const cut = Date.now() - FULL_DAYS * 864e5, day = t => new Date(Date.parse(t) + 330 * 60000).toISOString().slice(0, 10), out = [];
  for (const s of h.snaps) {
    const last = out[out.length - 1];
    if (out.length > 1 && Date.parse(s.t) < cut && day(last.t) === day(s.t)) { Object.assign(last.d, s.d); last.t = s.t; }   // never into snaps[0], the full base
    else out.push({ t: s.t, d: { ...s.d } });
  }
  h.snaps = out;
}

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] });
function backfill(h) {
  try { git('fetch', '--unshallow', '--quiet'); } catch { /* already complete */ }
  const commits = git('log', '--reverse', '--format=%H', '--', 'data/item-list.csv').split('\n').filter(Boolean);
  for (const c of commits) {
    try {
      const meta = JSON.parse(git('show', c + ':data/last-sync.json'));
      const t = meta.items?.syncedAt || meta.ranAt; if (!t) continue;
      let prod = ''; try { prod = git('show', c + ':data/products-export.csv'); } catch {}
      add(h, t, snapshot(git('show', c + ':data/item-list.csv'), prod));
    } catch { /* that commit lacks a file: skip it */ }
  }
}

let h = load();
if (!h || h.v !== 1) { h = { v: 1, items: {}, snaps: [] }; if (!FP && !ACC) backfill(h); }   // older syncs had no feature phones / accessories
let meta = {}; try { meta = JSON.parse(fs.readFileSync('data/last-sync.json', 'utf8')); } catch {}
const t = meta.items?.syncedAt;   // a night products-only Refresh adds no history point, so the morning numbers stay right
if (t && fs.existsSync(ITEMS)) {
  const prod = fs.existsSync('data/products-export.csv') ? fs.readFileSync('data/products-export.csv', 'utf8') : '';
  add(h, t, snapshot(fs.readFileSync(ITEMS, 'utf8'), prod));
}
trim(h);
compact(h);
h.updatedAt = new Date().toISOString();
fs.writeFileSync(FILE, JSON.stringify(h));
console.log(`history: ${h.snaps.length} snapshot(s), ${Object.keys(h.items).length} item(s), ${fs.statSync(FILE).size} bytes`);
