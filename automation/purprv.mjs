// Purchase rep PRV (juhain, 31 Dec 2026): the 3138 purchase lines for the private website page, moved on only by a finished stock sync.
// take() runs in export.mjs while the stock sync logs in to GoAct: it asks the purchase Sheet for the lines the 15-minute sync brought so far. stash() then leaves out every line that was not there
// yet when the item list (3320) was opened, so the page never shows a purchase whose stock is not on the site. The lines wait in a file outside this repo and
// "node automation/purprv.mjs" sends them to the private Sheet files after the stock files are committed. A failed 3320 or commit = nothing is sent and the page stays as it was.
// This repo and its logs are public: only counts are logged, never suppliers, items or prices.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { purchasePost } from './purchases.mjs';
export const FILE = path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'gw-purprv.json');
export const COLS = ['s', 'id', 'mr', 'sup', 'inv', 'c', 'n', 'q', 'fq', 'pp', 'lc', 'net', 'dep', 'mf', 'ean', 'seen', 't'];   // the same order as PP_COLS in the All in one script
const ist = ms => new Date(ms + 330 * 60000).toISOString();
export const fromDay = now => { const d = ist(now), a = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 2, 1)).toISOString().slice(0, 10); return a < '2026-12-01' ? '2026-12-01' : a; };   // this month and the one before

// never throws and never holds up the stock sync
export function take(now = Date.now()) {
  const x = { from: fromDay(now), j: null, err: '' };
  if (process.env.PURCHASE_SHEET_URL && process.env.SALES_UPLOAD_KEY) purchasePost({ action: 'itemsget', from: x.from }).then(j => { x.j = j; }, e => { x.err = e.message; }); else x.err = 'the secrets are not set';
  return x;
}
// j = the answer of the purchase Sheet, read = when 3320 was opened (ms) -> { read, from, days: { day: lines } }, or null when there is nothing to send
export function pack(j, from, read) {
  const at = {}; (j.cols || []).forEach((c, i) => { at[c] = i; }); if (['d', ...COLS].some(c => c !== 't' && at[c] === undefined)) throw new Error('the purchase Sheet sent other columns');
  const cut = ist(read).slice(0, 19).replace('T', ' '), days = {}; let n = 0, later = 0;
  for (const r of j.rows || []) {
    const v = c => String(r[at[c]] ?? '').trim(), d = v('d'); if (!/^\d{4}-\d\d-\d\d$/.test(d) || d < from) continue;
    if (!/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(v('seen')) || v('seen') >= cut) { later++; continue; }
    (days[d] = days[d] || []).push(COLS.map(v)); n++;
  }
  let back = 0, err = ''; try { const R = returns(j.ret, from, cut); for (const d in R.days) { (days[d] = days[d] || []).push(...R.days[d]); back += R.days[d].length; } later += R.later; } catch (e) { err = e.message; }   // odd returns never hold up the purchases
  return { read, from, days, n, back, later, err, src: { p: Number(j.at) || 0, r: err ? 0 : Number((j.ret || {}).at) || 0 } };
}
// purchase returns (report 3239, no MR number in it): the same kind of line with t = R, no purchase number, and minus quantity and value. ret = { cols, rows, at }, quantities plus
function returns(ret, from, cut) {
  const at = {}, days = {}; let later = 0; if (!ret || !Array.isArray(ret.rows) || !ret.rows.length) return { days, later };
  (ret.cols || []).forEach((c, i) => { at[c] = i; }); if (['d', 'sup', 'c', 'n', 'q', 'net', 'seen'].some(c => at[c] === undefined)) throw new Error('the returns came with other columns');
  const num = x => Math.abs(Number(String(x).replace(/,/g, '')) || 0), two = x => String(Math.round(x * 100) / 100);
  for (const r of ret.rows) {
    const v = c => at[c] === undefined ? '' : String(r[at[c]] ?? '').trim(), d = v('d'), q = num(v('q')), fq = num(v('fq')), net = num(v('net')); if (!/^\d{4}-\d\d-\d\d$/.test(d) || d < from || !(q + fq > 0)) continue;
    if (!/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(v('seen')) || v('seen') >= cut) { later++; continue; }
    const o = { sup: v('sup'), inv: v('no'), c: v('c'), n: v('n'), q: two(-q), fq: fq ? two(-fq) : '0', pp: q ? two(net / q) : '', net: two(-net), dep: v('dep'), mf: v('mf'), seen: v('seen'), t: 'R' };
    (days[d] = days[d] || []).push(COLS.map(c => o[c] || ''));
  }
  for (const d in days) days[d].sort((a, b) => a.join('|') < b.join('|') ? -1 : 1).forEach((r, i) => { r[1] = String(900000001 + i); });   // the same lines always get the same numbers: an unchanged day is not written again
  return { days, later };
}
export function units(p, at) {
  const o = {}, C = Object.fromEntries(COLS.map((c, i) => [c, i])), num = v => Number(String(v).replace(/,/g, '')) || 0;
  for (const d in p.days) for (const r of p.days[d]) { const s = r[C.seen].slice(0, 10), k = [d, s > d ? s : '', r[C.c]].join('|'), q = num(r[C.q]) + num(r[C.fq]); if (r[C.c] && q > 0) o[k] = (o[k] || 0) + q; }
  return { at: new Date(at).toISOString(), from: p.from, rows: Object.keys(o).sort().map(k => [...k.split('|'), Math.round(o[k] * 100) / 100]) };
}
// purchase returns (3239) for the public pages: day, item code, units and item name only. ret = the field of the same name in the answer, old = data/pur-returns.json as it is.
// A line first seen after the item list was opened waits for the next stock sync, unless the file has it already
export function unitsBack(ret, from, read, old) {
  const at = {}; (ret.cols || []).forEach((c, i) => { at[c] = i; }); if (['d', 'c', 'n', 'q', 'seen'].some(c => at[c] === undefined)) throw new Error('the purchase returns have other columns');
  const cut = ist(read).slice(0, 19).replace('T', ' '), num = v => Math.abs(Number(String(v ?? '').replace(/,/g, '')) || 0), o = { at: new Date(Math.min(ret.at, read)).toISOString(), from: old.from || from, days: {}, items: { ...(old.items || {}) } }, had = old.days || {};
  for (const d in had) if (d < from) o.days[d] = had[d];
  for (const r of ret.rows || []) { const v = c => String(r[at[c]] ?? '').trim(), d = v('d'), c = v('c'), q = num(v('q')) + (at.fq === undefined ? 0 : num(v('fq'))); if (!/^\d{4}-\d\d-\d\d$/.test(d) || d < from || !c || !q) continue;
    if (!(v('seen') < cut) && !(had[d] || {})[c]) continue; (o.days[d] = o.days[d] || {})[c] = Math.round(((o.days[d][c] || 0) + q) * 100) / 100; o.items[c] = v('n'); }
  for (const c in o.items) if (!Object.values(o.days).some(D => D[c])) delete o.items[c];
  return o;
}
export function stash(x, read, log) {
  try {
    fs.rmSync(FILE, { force: true }); if (!x || !x.j) return log(`Purchase rep PRV: not updated in this sync (${(x && x.err) || 'the purchase Sheet has not answered yet'})`);
    const p = pack(x.j, x.from, read); log(`Purchase rep PRV: ${p.n} item line(s) and ${p.back} return line(s) ready${p.err ? ` (${p.err.slice(0, 60)})` : ''}${p.later ? `, ${p.later} came after the item list and wait for the next stock sync` : ''}`);
    if (p.n) fs.writeFileSync(FILE, JSON.stringify(p));
    // item code, day and units alone also go into the public data, for the labels on arrived stock (automation/arrivals.mjs)
    if (p.n && x.j.at) fs.writeFileSync('data/bought.json', JSON.stringify(units(p, Math.min(x.j.at, read))));
    if (x.j.ret && x.j.ret.at > 0) { let old = {}; try { old = JSON.parse(fs.readFileSync('data/pur-returns.json', 'utf8')); } catch {} const b = unitsBack(x.j.ret, x.from, read, old); fs.writeFileSync('data/pur-returns.json', JSON.stringify(b)); log(`purchase returns: ${Object.values(b.days).reduce((a, D) => a + Object.keys(D).length, 0)} item(s) on ${Object.keys(b.days).length} day(s)`); }
  } catch (e) { log(`Purchase rep PRV: not updated in this sync (${String(e.message).slice(0, 80)})`); }
}
async function send() {
  if (!fs.existsSync(FILE)) return console.log('Purchase rep PRV: nothing to send');
  const { SHEET_URL } = await import('./sheet-url.mjs'), p = JSON.parse(fs.readFileSync(FILE, 'utf8')); fs.rmSync(FILE, { force: true });
  for (let k = 1; ; k++) try {
    const r = await fetch(SHEET_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'purdetail', key: process.env.SALES_UPLOAD_KEY, read: p.read, from: p.from, days: p.days, src: p.src }), redirect: 'follow', signal: AbortSignal.timeout(120000) });
    let j; try { j = JSON.parse(await r.text()); } catch { throw new Error(`the Sheet answered ${r.status} without a result`); }
    if (!j.ok) throw new Error(`the Sheet said: ${String(j.error).slice(0, 80)}`);
    return console.log(j.old ? 'Purchase rep PRV: a newer sync was there already' : `Purchase rep PRV: ${p.n} item and ${p.back} return line(s) of ${j.days} day(s) are up to date, ${j.wrote} day(s) changed`);
  } catch (e) { if (k === 3) return console.log(`Purchase rep PRV: NOT updated, the page stays as it was (${String(e.message).slice(0, 120)})`); await new Promise(z => setTimeout(z, 10000)); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await send();
