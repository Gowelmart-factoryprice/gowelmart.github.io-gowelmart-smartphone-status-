// Adds the category, mini category and names to every return in data/sr3004.json (from data/overview.csv), so the pages can list returns
// by category without loading the big item list. Runs after every sync, so a changed category is picked up by old returns too.
import fs from 'node:fs';
import { parseCsv } from './returns-csv.mjs';
const F = 'data/sr3004.json', S = JSON.parse(fs.readFileSync(F, 'utf8')), R = parseCsv(fs.readFileSync('data/overview.csv', 'utf8')), H = R[0].map(x => x.trim()), ix = n => H.indexOf(n), I = {};
let N = {}, B = {}; try { const A = JSON.parse(fs.readFileSync('data/sales-actual.json', 'utf8')); N = A.names || {}; B = A.days || {}; } catch {}
if (ix('Item Code') < 0 || ix('CAT') < 0) throw new Error('overview.csv has no Item Code / CAT column');
R.slice(1).forEach(r => { const g = n => String(r[ix(n)] ?? '').trim(); if (g('Item Code')) I[g('Item Code')] = { n: g('Item Name'), k: g('CAT'), m: g('TYPE OF MOBILE'), b: g('BRAND'), mo: g('MODEL'), o: g('COLOUR') }; });
let n = 0, x = 0;
for (const d in S.days || {}) for (const c in S.days[d].ret || {}) {
  const t = S.days[d].ret[c], i = I[c], s = N[c] || []; n++; if (!i) x++;
  S.days[d].ret[c] = { q: t.q, v: t.v, n: (i && i.n) || t.n || s[0] || '', k: i ? i.k : t.k || 'X', m: i ? i.m : t.m || '', b: i ? i.b : t.b || '', mo: (i && i.mo) || t.mo || s[2] || '', o: (i && i.o) || t.o || s[1] || '' };
}
// Which sale does a return belong to? (3004 does not say.) Billed units of the same item: same day first, then earlier days; every billed unit is used once.
// e = units billed on an earlier day, x = old return: no sale of it anywhere in our 3112 data. A day without its 3112 report is not judged.
const av = {}, first = Object.keys(B).sort()[0]; let old = 0; if (first) S.since = first;
for (const d of [...new Set([...Object.keys(B), ...Object.keys(S.days || {})])].sort()) {
  for (const c in B[d] || {}) av[c] = (av[c] || 0) + Math.max(0, B[d][c]);
  const L = (S.days[d] || {}).ret || {}; if (!B[d]) continue;
  for (const c in L) { const q = L[c].q, m = Math.min(q, av[c] || 0), s = Math.min(m, Math.max(0, B[d][c] || 0)); av[c] = (av[c] || 0) - m; if (m > s) L[c].e = m - s; if (q > m) { L[c].x = q - m; old += q - m; } }
}
fs.writeFileSync(F, JSON.stringify(S)); console.log(`returns: ${old} unit(s) are old returns (no sale of the item in our data since ${first || '-'})`); console.log(`returns: ${n} line(s) got their category${x ? `, ${x} not on the item list` : ''}`);
