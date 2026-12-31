// Where did arrived stock come from? (juhain, 31 Dec 2026) Every rise of an item's stock between two syncs is explained by the returns (3004), the purchases (3138) and the opening stock (3332) of
// that item; what none of them explains is "Not in any report". Runs after every stock sync (after-sync.sh), so a purchase entered late clears its warning by itself.
// data/bought.json: { at, from, rows: [[day, day first seen or '', item code, units]] }, units only - no supplier, MR or price (purprv.mjs writes it). data/opening.json: opening.mjs.
// data/pur-returns.json: { at, from, days: { day: { code: units } }, items: { code: name } } = units sent back to the supplier (3239), written by purprv.mjs; passed on as "out" so pages read one file.
// -> data/arrivals.json: { at, from, start, out, days: { day: { code: [arrived, returned, purchased, opening stock, in no report, not checked yet, only known from the reports] } } }
// The 7th number (left out when 0) = units the stock history cannot show: days before it began, and a new item that was on the list with stock from its first sync. The pages add them to Arrived.
import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const DAY = 864e5, dayAt = t => new Date(Date.parse(t) + 330 * 60000).toISOString().slice(0, 10), add = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
export const CARRY = '2026-12-01';   // the day the whole stock was put into GoAct
export const KEEP = 100, AGAIN = 28;   // days in the file; days worked out again each time (older syncs are folded into one a day, so their result stays as it was)

// the rises, the same way as Sold & arrived counts them: an item in two category files counts with the highest stock any of them holds
export function rises(hist) {
  const first = hist.map(h => (h.snaps || []).reduce((a, s) => !a || s.t < a ? s.t : a, '')), S = hist.flatMap((h, f) => (h.snaps || []).map(s => ({ t: Date.parse(s.t), iso: s.t, d: s.d, f }))).sort((a, b) => a.t - b.t), cur = {}, per = {}, out = [], old = new Set(); out.down = [];
  for (let i = 0; i < S.length;) {
    const { t, iso } = S[i], ch = new Set(); for (; i < S.length && S[i].t === t; i++) { const P = per[S[i].f] = per[S[i].f] || {}; for (const c in S[i].d) { P[c] = S[i].d[c][0]; ch.add(c); if (iso === first[S[i].f]) old.add(c); } }
    for (const c of ch) { let now = null; for (const f in per) { const v = per[f][c]; if (v !== undefined && (now === null || v > now)) now = v; } const was = cur[c]; cur[c] = now; if (was !== undefined && now > was) out.push({ c, d: dayAt(iso), t, n: now - was }); else if (was !== undefined && now < was) out.down.push({ c, t, n: was - now }); else if (was === undefined && now > 0 && !old.has(c)) out.push({ c, d: dayAt(iso), t, n: now, fresh: 1 }); }
  }
  return out;
}
// the day the stock history of each item begins: that of its category file
export function begins(hist) { const o = {}; hist.forEach(h => { const L = h.snaps || []; if (!L.length) return; const d = dayAt(L.reduce((a, s) => s.t < a ? s.t : a, L[0].t)); L.forEach(s => { for (const c in s.d) if (!o[c] || d < o[c]) o[c] = d; }); }); return o; }
export function explain(R, { ret, bought, opening, first, start = {} }) {
  const B = {}, O = {}, T = {}, days = {}, first1 = (bought.rows || []).reduce((a, r) => r[1] && (!a || r[1] < a) ? r[1] : a, '');
  // a purchase explains rises from its own day up to 3 days later, or up to the day after a sync first saw it when it was entered late. The very first 3138 sync saw all of December at once: that says nothing
  for (const [d, seen, c, q] of bought.rows || []) if (q > 0) { const e = add(d, 3), s = seen && seen !== first1 ? add(seen, 1) : ''; (B[c] = B[c] || []).push({ a: d, b: s > e ? s : e, q }); }
  for (const d in opening.days || {}) for (const c in opening.days[d]) if (opening.days[d][c] > 0) (O[c] = O[c] || []).push({ a: d, b: add(d, 3), q: opening.days[d][c] });
  for (const d in ret || {}) for (const c in ret[d].ret || {}) (T[c] = T[c] || []).push({ a: d, b: add(d, 1), q: ret[d].ret[c].q });
  const fits = (L, d) => (L || []).filter(x => x.q > 0 && x.a <= d && x.b >= d).sort((x, y) => x.a < y.a ? 1 : -1);   // the nearest day first
  const take = (L, d, n) => { let k = 0; for (const x of fits(L, d)) { const q = Math.min(x.q, n - k); x.q -= q; k += q; if (k >= n) break; } return k; };
  const from = [bought.from, opening.from, first].filter(Boolean).sort().pop() || '9999', seen = Math.min(Date.parse(bought.at) || 0, Date.parse(opening.at) || 0);
  const got = new Map(), more = (d, c, r, b, o) => { const v = (days[d] = days[d] || {})[c] = (days[d] || {})[c] || [0, 0, 0, 0, 0, 0], n = r + b + o; v[0] += n; v[1] += r; v[2] += b; v[3] += o; v[6] = (v[6] || 0) + n; };
  for (const x of R) {
    if (x.d < (first || '')) continue;
    if (x.fresh) { if (!bought.rows || !opening.days || x.d < from) continue; const b = take(B[x.c], x.d, x.n), o = take(O[x.c], x.d, x.n - b); if (b + o) more(x.d, x.c, 0, b, o); continue; }   // what no report explains may just be an item moved between lists
    const v = (days[x.d] = days[x.d] || {})[x.c] = (days[x.d] || {})[x.c] || [0, 0, 0, 0, 0, 0]; v[0] += x.n; let left = x.n, k, o = 0;
    if (!bought.rows || !opening.days || x.d < from) { v[1] += take(T[x.c], x.d, left); continue; }   // a day without both reports is not judged
    const only = fits(O[x.c], x.d).some(y => y.q === left) && !fits(B[x.c], x.d).some(y => y.q === left);   // exactly this quantity was put in as opening stock
    if (only) { k = take(O[x.c], x.d, left); v[3] += k; left -= k; o = k; }
    k = take(T[x.c], x.d, left); v[1] += k; left -= k; k = take(B[x.c], x.d, left); v[2] += k; left -= k; k = take(O[x.c], x.d, left); v[3] += k; left -= k;
    got.set(x, [v, o + k]); if (left) v[seen > x.t ? 4 : 5] += left;   // a warning only when both reports were read after the stock came
  }
  // an entry that was made, taken out again and entered anew within 3 days (FP NECKBAND FPEDGE, 450 units, 29 and 30 Dec): GoAct shows only the new one, but the first one was the same opening stock
  for (const x of R) { const g = got.get(x); if (!g || g[0][4] !== x.n) continue;   // all that is left of the day is exactly this rise
    if (R.some(z => z.c === x.c && z.n === x.n && z.t > x.t && z.t - x.t <= 3 * DAY && (got.get(z) || [])[1] === z.n && (R.down || []).some(w => w.c === x.c && w.n === x.n && w.t > x.t && w.t < z.t))) { g[0][4] = 0; g[0][3] += x.n; } }
  // days before an item's stock history: what the reports say and no later rise has used. The opening stock of the first day is the whole stock carried over, not an arrival
  if (bought.rows && opening.days) [[T, 0], [B, 1], [O, 2]].forEach(([L, k]) => { for (const c in L) if (start[c]) for (const x of L[c]) if (x.q > 0 && x.a < start[c] && x.a >= from && !(k === 2 && x.a === CARRY)) more(x.a, c, k ? 0 : x.q, k === 1 ? x.q : 0, k === 2 ? x.q : 0); });
  return { from, days };
}
function run() {
  const J = (f, z) => { try { return JSON.parse(fs.readFileSync(`data/${f}`, 'utf8')); } catch { return z; } }, old = J('arrivals.json', { days: {} }), now = new Date().toISOString(), today = dayAt(now), again = add(today, -AGAIN), cut = add(today, -KEEP);
  const bought = J('bought.json', {}), opening = J('opening.json', {}); if (!bought.rows && !opening.days) return console.log('arrivals: 3138 and 3332 were not read yet');
  const files = fs.readdirSync('data').filter(f => /^history(-[a-z0-9]+)?\.json$/.test(f)), H = files.map(f => J(f, {})), start = begins(H), E = explain(rises(H), { start, ret: J('sr3004.json', {}).days, bought, opening, first: '2026-12-01' }), days = {}, u = [0, 0, 0, 0, 0, 0];
  for (const d in old.days) if (d < again && d >= cut) days[d] = old.days[d];
  for (const d in E.days) if (d >= cut && (d >= again || !days[d])) days[d] = E.days[d];
  Object.values(days[today] || {}).forEach(v => v.forEach((n, i) => { u[i] += n; }));
  fs.writeFileSync('data/arrivals.json', JSON.stringify({ at: now, from: old.from && old.from < E.from ? old.from : E.from, start: Object.values(start).sort().pop() || '', out: J('pur-returns.json', null) || undefined, days: Object.fromEntries(Object.entries(days).sort((a, b) => a[0] < b[0] ? -1 : 1)) }));
  console.log(`arrivals today: ${u[0]} unit(s), returned ${u[1]}, purchased ${u[2]}, opening stock ${u[3]}, in no report ${u[4]}, checked in the next sync ${u[5]}`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) run();
