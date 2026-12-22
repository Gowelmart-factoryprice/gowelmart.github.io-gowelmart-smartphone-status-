// Returns page (returns/): data/returns.json
//   conf  - corrected: the 3112 sales report was downloaded again and a bill day now has other units or another amount of an item than before
//           (fewer = returned / cancelled bill; more = billed late, noted for past days only)
//   poss  - possible: the same units that were billed came back into stock, while 3112 still counts them as sold
//   big   - biggest quantity of one item on a single bill, per day (units only) - helps to recognise a returned bulk bill
// Only item code, name, units and billed totals: never customers, bill numbers or IMEI (this file is public).
// noteReturns() is called by export.mjs before the new 3112 days replace the old ones; `node automation/returns.mjs` (after every sync) finds the possible ones.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
export const FILE = 'data/returns.json';
const KEEP = 400, DAY = 864e5, ist = t => new Date(Date.parse(t) + 330 * 60000).toISOString().slice(0, 10), sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0);
export function loadReturns(file = FILE) { let j = {}; try { j = JSON.parse(fs.readFileSync(file, 'utf8')) || {}; } catch {} return { v: 1, at: j.at || '', conf: j.conf || [], poss: j.poss || [], big: j.big || {}, chk: j.chk || {}, week: j.week || null, mk: j.mk || null }; }
export function saveReturns(R, file = FILE) { R.at = new Date().toISOString(); fs.writeFileSync(file, JSON.stringify(R)); }

// a download that lost all sales, or more than half of the different items, of a day is a bad answer from GoAct - one big returned bill lowers the units, not the number of items
export function badDay(was, is) { const a = Object.values(was || {}).filter(x => x > 0).length, b = Object.values(is || {}).filter(x => x > 0).length; return (sum(was) >= 5 && sum(is) <= 0) || (a >= 10 && b < a / 2); }
export function addBig(R, r, ds) { ds.forEach(d => { const o = R.big[d] || {}, n = (r.big || {})[d] || {}; Object.keys(n).forEach(c => { if (!(o[c] >= n[c])) o[c] = n[c]; }); if (Object.keys(o).length) R.big[d] = o; }); }

// A = the saved sales file before the update; all / allV = the freshly downloaded days. Adds what changed to R.conf and returns the new lines.
export function noteReturns(R, A, all, allV, names, at, today) {
  const found = [];
  for (const d of Object.keys(all).sort()) {
    const o = (A.days || {})[d]; if (!o || (A.man || {})[d]) continue;                    // first download of the day, or the old copy was an uploaded file: nothing to compare
    const n = all[d] || {}, ov = (A.vals || {})[d] || {}, nv = (allV || {})[d] || {};
    if (badDay(o, n)) continue;
    for (const c of new Set([...Object.keys(o), ...Object.keys(n)])) {
      const b = o[c] || 0, a = n[c] || 0, hasV = ov[c] !== undefined || (!b && nv[c] !== undefined), vb = hasV ? (ov[c] || 0) : null, va = hasV ? (nv[c] || 0) : null;
      const dv = hasV && nv[c] !== undefined ? va - vb : 0;
      if (a < b || (a === b && a > 0 && dv < -1) || (d < today && (a > b || (a === b && a > 0 && dv > 1)))) found.push({ c, n: ((names || {})[c] || (A.names || {})[c] || [''])[0] || '', d, b, a, vb, va, at });
    }
    // a later download has the units again: that earlier line was not a return (only for past days - today's sales keep going up)
    if (d < today) R.conf = R.conf.filter(x => !(x.d === d && x.a < x.b && (n[x.c] || 0) >= x.b));
  }
  R.conf.push(...found);
  const cut = new Date(Date.parse(today) - KEEP * DAY).toISOString().slice(0, 10); const cutUp = new Date(Date.parse(today) - 100 * DAY).toISOString().slice(0, 10); R.conf = R.conf.filter(x => x.d >= (x.a > x.b ? cutUp : cut));   // late bills are many: kept 100 days
  return found;
}

// hists = [[category, history json]...]. A possible return: 2 or more units came into stock, and exactly that many units left in one go
// (or were on one bill) in the 7 days before, and the 3112 report has at least that many sold on that day.
export function findPossible(R, S, hists) {
  const out = [], days = S.days || {}, vals = S.vals || {}, names = S.names || {};
  for (const [cat, h] of hists) {
    if (!h || !h.snaps) continue; const cur = {}, mv = {};
    h.snaps.forEach((s, i) => { for (const [c, q] of Object.entries(s.d)) { const was = c in cur ? cur[c] : (i ? 0 : q[0]); if (i && q[0] !== was) (mv[c] = mv[c] || []).push({ t: s.t, x: q[0] - was, first: !(c in cur) }); cur[c] = q[0]; } });
    for (const [c, L] of Object.entries(mv)) {
      const used = new Set(), took = {};
      L.forEach((r, i) => {
        if (r.x < 2 || r.first) return;
        // units of that day that can still be a return: billed (with what 3112 has already taken off again) minus earlier possible returns
        const back = d => R.conf.filter(k => k.c === c && k.d === d && k.a < k.b).reduce((a, k) => a + k.b - k.a, 0), billed = d => ((days[d] || {})[c] || 0) + back(d) - (took[d] || 0);
        const put = (d, dt, exact) => { took[d] = (took[d] || 0) + r.x; const q = (days[d] || {})[c] || 0, bk = back(d), v = (vals[d] || {})[c], big = ((R.big || {})[d] || {})[c] || 0, gap = Date.parse(r.t) - Date.parse(dt);
          let was = q + bk, wasV = v === undefined ? null : v + R.conf.filter(k => k.c === c && k.d === d && k.a < k.b && k.vb !== null).reduce((a, k) => a + k.vb - k.va, 0);
          const strong = r.x >= 3 && (big === r.x || (exact && gap <= 2 * DAY && (!R.big[d] || big >= r.x)));
          out.push({ c, cat, n: (h.items[c] || {}).n || (names[c] || [''])[0] || '', q: r.x, d, dt, rt: r.t, sold: q, val: v === undefined ? null : v, est: wasV && was ? Math.round(wasV / was * r.x) : null, ...(big > 1 ? { big } : {}), lv: strong ? 'strong' : 'maybe', ...(bk >= r.x ? { ok: 1 } : {}) }); };
        for (let j = i - 1; j >= 0; j--) { if (Date.parse(r.t) - Date.parse(L[j].t) > 7 * DAY) break; if (used.has(j) || L[j].x !== -r.x) continue; const d = ist(L[j].t); if (billed(d) < r.x) continue; used.add(j); put(d, L[j].t, true); return; }
        for (let k = 0; k <= 7; k++) { const d = ist(new Date(Date.parse(r.t) - k * DAY).toISOString()); if (r.x >= 3 && ((R.big || {})[d] || {})[c] === r.x && billed(d) >= r.x) { const dr = L.filter(m => m.x < 0 && ist(m.t) === d && m.t < r.t).pop(); if (!dr) continue; put(d, dr.t, false); return; } }
      });
    }
  }
  return out.sort((a, b) => a.rt < b.rt ? 1 : a.rt > b.rt ? -1 : b.q - a.q);
}

// Returns on the Returns check page, worked into the 3112 numbers when they are shown (the saved 3112 file itself is never changed).
// marks: { 'code|came back at': { c, d: bill day, q, v: amount, s: 'r' return / 'n' not a return }, 'code|found at|bill day': { s: 'x' } = a 3112 correction somebody reverted }
// conf = what 3112 lowered by itself (data/returns.json). Units 3112 has taken off itself after the stock came back are not taken off a second time.
// S.ret = { day: { code: { q, v } } } = taken off here; S.add = the same for reverted 3112 corrections = put back here.
export function gwNet(S, conf, marks) {
  var G = {}, ret = {}, add = {}, M = marks || {}, live = [], put = [];
  Object.keys(M).forEach(function (k) { var m = M[k]; if (!m || m.s !== 'r' || !(m.q > 0)) return; var rt = k.slice(k.indexOf('|') + 1), g = G[m.d + '|' + m.c] = G[m.d + '|' + m.c] || { d: m.d, c: String(m.c), q: 0, v: 0, rt: rt }; g.q += +m.q; g.v += +m.v || 0; if (rt < g.rt) g.rt = rt; });
  (conf || []).forEach(function (x) { if (!(x.a < x.b)) return; var m = M[x.c + '|' + x.at + '|' + x.d]; (m && m.s === 'x' && (S.days || {})[x.d] ? put : live).push(x); });
  if (!Object.keys(G).length && !put.length) return S;
  var days = Object.assign({}, S.days), vals = Object.assign({}, S.vals), fp = Object.assign({}, S.fp), fpv = Object.assign({}, S.fpv), seen = {}, r2 = function (n) { return Math.round(n * 100) / 100; };
  var own = function (d) { if (seen[d]) return; seen[d] = 1; [days, vals, fp, fpv].forEach(function (o) { if (o[d]) o[d] = Object.assign({}, o[d]); }); };
  put.forEach(function (x) { own(x.d); var q = x.b - x.a, v = x.vb === null || x.vb === undefined ? 0 : x.vb - x.va, a = add[x.d] = add[x.d] || {}; a = a[x.c] = a[x.c] || { q: 0, v: 0 }; a.q += q; a.v = r2(a.v + v);
    days[x.d][x.c] = (days[x.d][x.c] || 0) + q; if (v && vals[x.d]) vals[x.d][x.c] = r2((vals[x.d][x.c] || 0) + v); });
  Object.keys(G).forEach(function (k) {
    var g = G[k], raw = (days[g.d] || {})[g.c] || 0, red = 0; if (!raw) return;
    live.forEach(function (x) { if (x.c === g.c && x.d === g.d && x.at >= g.rt) red += x.b - x.a; });
    var q = Math.min(raw, Math.max(0, g.q - red)); if (!q) return; own(g.d);
    var v0 = (vals[g.d] || {})[g.c], v = v0 === undefined ? 0 : q === raw ? v0 : Math.min(v0, r2(g.v * q / g.q));
    days[g.d][g.c] = raw - q; if (v0 !== undefined) vals[g.d][g.c] = r2(v0 - v);
    var f = (fp[g.d] || {})[g.c] || 0; if (f > raw - q) { var fv = (fpv[g.d] || {})[g.c]; fp[g.d][g.c] = raw - q; if (fv !== undefined) fpv[g.d][g.c] = r2(fv * (raw - q) / f); }
    (ret[g.d] = ret[g.d] || {})[g.c] = { q: q, v: v }; });
  return Object.assign({}, S, { days: days, vals: vals, fp: fp, fpv: fpv, ret: ret, add: add });
}

function main() {
  const S = JSON.parse(fs.readFileSync('data/sales-actual.json', 'utf8')), R = loadReturns(), rd = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const H = fs.readdirSync('data').filter(f => /^history(-\w+)?\.json$/.test(f)).map(f => [(f.match(/-(\w+)/) || [0, 'sp'])[1].toUpperCase(), rd('data/' + f)]);
  const now = findPossible(R, S, H), key = x => x.c + '|' + x.rt, have = new Set(now.map(key));
  // stock history older than 31 days is folded to one snapshot a day: lines found earlier are kept as they are
  const old = new Date(Date.now() - 29 * DAY).toISOString(); R.poss = now.filter(x => x.rt >= old).concat(R.poss.filter(x => x.rt < old && !(have.has(key(x)) && x.rt >= old))).sort((a, b) => a.rt < b.rt ? 1 : -1);
  const cut = new Date(Date.now() - KEEP * DAY).toISOString(); R.poss = R.poss.filter(x => x.rt >= cut);
  const mk = rd('data/return-marks.json'); if (mk && mk.m) R.mk = mk;   // confirmed on the website
  saveReturns(R); console.log(`returns: ${R.conf.length} corrected by 3112, ${R.poss.length} possible (${R.poss.filter(x => x.lv === 'strong' && !x.ok).length} likely, still counted as sold)`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
