// data/returns.json: what changed in 3112 by itself (Sales fixes). Real returns come from GoAct 3004 (data/sr3004.json).
//   conf  - corrected: the 3112 sales report was downloaded again and a bill day now has other units or another amount of an item than before
//           (fewer = returned / cancelled bill; more = billed late, noted for past days only)
// Only item code, name, units and billed totals: never customers, bill numbers or IMEI (this file is public).
// noteReturns() is called by export.mjs before the new 3112 days replace the old ones.
import fs from 'node:fs';
export const FILE = 'data/returns.json';
const KEEP = 400, DAY = 864e5, ist = t => new Date(Date.parse(t) + 330 * 60000).toISOString().slice(0, 10), sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0);
export function loadReturns(file = FILE) { let j = {}; try { j = JSON.parse(fs.readFileSync(file, 'utf8')) || {}; } catch {} return { v: 1, at: j.at || '', conf: j.conf || [], chk: j.chk || {}, week: j.week || null}; }
export function saveReturns(R, file = FILE) { R.at = new Date().toISOString(); fs.writeFileSync(file, JSON.stringify(R)); }

// a download that lost all sales, or more than half of the different items, of a day is a bad answer from GoAct - one big returned bill lowers the units, not the number of items
export function badDay(was, is) { const a = Object.values(was || {}).filter(x => x > 0).length, b = Object.values(is || {}).filter(x => x > 0).length; return (sum(was) >= 5 && sum(is) <= 0) || (a >= 10 && b < a / 2); }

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

// Returns (GoAct report 3004, data/sr3004.json) worked into the 3112 numbers when they are read; the saved 3112 file itself is never changed.
// A return comes off sold and its amount off the sales value on the day it came back, so an item can go below 0 on a day with more returns than sales.
// S.ret = { day: { code: { q, v } } } = taken off here.
export function gwNet(S, R) {
  var D = (R || {}).days || {}, days = Object.assign({}, S.days), vals = Object.assign({}, S.vals), fp = Object.assign({}, S.fp), fpv = Object.assign({}, S.fpv), ret = {}, r2 = function (n) { return Math.round(n * 100) / 100; };
  Object.keys(D).forEach(function (d) { var L = D[d].ret || {}; if (!days[d] || !Object.keys(L).length) return;   // a day without a 3112 report has no billed units to take them off
    [days, vals, fp, fpv].forEach(function (o) { if (o[d]) o[d] = Object.assign({}, o[d]); }); ret[d] = {};
    Object.keys(L).forEach(function (c) { var q = L[c].q, v = L[c].v || 0, n = (days[d][c] || 0) - q, f = (fp[d] || {})[c] || 0, left = Math.max(0, n), fv = (fpv[d] || {})[c];
      days[d][c] = n; if (vals[d]) vals[d][c] = r2((vals[d][c] || 0) - v);
      if (f > left) { fp[d][c] = left; if (fv !== undefined) fpv[d][c] = r2(fv * left / f); }
      ret[d][c] = { q: q, v: v }; }); });
  return Object.assign({}, S, { days: days, vals: vals, fp: fp, fpv: fpv, ret: ret });
}

export function loadSR(file = 'data/sr3004.json') { try { return JSON.parse(fs.readFileSync(file, 'utf8')) || {}; } catch { return {}; } }
