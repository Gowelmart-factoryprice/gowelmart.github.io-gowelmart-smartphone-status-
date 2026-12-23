// Adds the category, mini category and names to every return in data/sr3004.json (from data/overview.csv), so the pages can list returns
// by category without loading the big item list. Runs after every sync, so a changed category is picked up by old returns too.
import fs from 'node:fs';
import { parseCsv } from './returns-csv.mjs';
const F = 'data/sr3004.json', S = JSON.parse(fs.readFileSync(F, 'utf8')), R = parseCsv(fs.readFileSync('data/overview.csv', 'utf8')), H = R[0].map(x => x.trim()), ix = n => H.indexOf(n), I = {};
let N = {}; try { N = JSON.parse(fs.readFileSync('data/sales-actual.json', 'utf8')).names || {}; } catch {}
if (ix('Item Code') < 0 || ix('CAT') < 0) throw new Error('overview.csv has no Item Code / CAT column');
R.slice(1).forEach(r => { const g = n => String(r[ix(n)] ?? '').trim(); if (g('Item Code')) I[g('Item Code')] = { n: g('Item Name'), k: g('CAT'), m: g('TYPE OF MOBILE'), b: g('BRAND'), mo: g('MODEL'), o: g('COLOUR') }; });
let n = 0, x = 0;
for (const d in S.days || {}) for (const c in S.days[d].ret || {}) {
  const t = S.days[d].ret[c], i = I[c], s = N[c] || []; n++; if (!i) x++;
  S.days[d].ret[c] = { q: t.q, v: t.v, n: (i && i.n) || t.n || s[0] || '', k: i ? i.k : t.k || 'X', m: i ? i.m : t.m || '', b: i ? i.b : t.b || '', mo: (i && i.mo) || t.mo || s[2] || '', o: (i && i.o) || t.o || s[1] || '' };
}
fs.writeFileSync(F, JSON.stringify(S)); console.log(`returns: ${n} line(s) got their category${x ? `, ${x} not on the item list` : ''}`);
