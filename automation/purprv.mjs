// Purchase rep PRV (juhain, 31 Dec 2026): the 3138 purchase lines for the private website page, moved on only by a finished stock sync.
// take() runs in export.mjs while the stock sync logs in to GoAct: it asks the purchase Sheet for the lines the 15-minute sync brought so far. stash() then leaves out every line that was not there
// yet when the item list (3320) was opened, so the page never shows a purchase whose stock is not on the site. The lines wait in a file outside this repo and
// "node automation/purprv.mjs" sends them to the private Sheet files after the stock files are committed. A failed 3320 or commit = nothing is sent and the page stays as it was.
// This repo and its logs are public: only counts are logged, never suppliers, items or prices.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { purchasePost } from './purchases.mjs';
export const FILE = path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'gw-purprv.json');
export const COLS = ['s', 'id', 'mr', 'sup', 'inv', 'c', 'n', 'q', 'fq', 'pp', 'lc', 'net', 'dep', 'mf', 'ean', 'seen'];   // the same order as PP_COLS in the All in one script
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
  const at = {}; (j.cols || []).forEach((c, i) => { at[c] = i; }); if (['d', ...COLS].some(c => at[c] === undefined)) throw new Error('the purchase Sheet sent other columns');
  const cut = ist(read).slice(0, 19).replace('T', ' '), days = {}; let n = 0, later = 0;
  for (const r of j.rows || []) {
    const v = c => String(r[at[c]] ?? '').trim(), d = v('d'); if (!/^\d{4}-\d\d-\d\d$/.test(d) || d < from) continue;
    if (!/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(v('seen')) || v('seen') >= cut) { later++; continue; }
    (days[d] = days[d] || []).push(COLS.map(v)); n++;
  }
  return { read, from, days, n, later };
}
export function units(p, at) {
  const o = {}, C = Object.fromEntries(COLS.map((c, i) => [c, i])), num = v => Number(String(v).replace(/,/g, '')) || 0;
  for (const d in p.days) for (const r of p.days[d]) { const s = r[C.seen].slice(0, 10), k = [d, s > d ? s : '', r[C.c]].join('|'), q = num(r[C.q]) + num(r[C.fq]); if (r[C.c] && q > 0) o[k] = (o[k] || 0) + q; }
  return { at: new Date(at).toISOString(), from: p.from, rows: Object.keys(o).sort().map(k => [...k.split('|'), Math.round(o[k] * 100) / 100]) };
}
export function stash(x, read, log) {
  try {
    fs.rmSync(FILE, { force: true }); if (!x || !x.j) return log(`Purchase rep PRV: not updated in this sync (${(x && x.err) || 'the purchase Sheet has not answered yet'})`);
    const p = pack(x.j, x.from, read); log(`Purchase rep PRV: ${p.n} item line(s) ready${p.later ? `, ${p.later} came after the item list and wait for the next stock sync` : ''}`);
    if (p.n) fs.writeFileSync(FILE, JSON.stringify(p));
    // item code, day and units alone also go into the public data, for the labels on arrived stock (automation/arrivals.mjs)
    if (p.n && x.j.at) fs.writeFileSync('data/bought.json', JSON.stringify(units(p, Math.min(x.j.at, read))));
  } catch (e) { log(`Purchase rep PRV: not updated in this sync (${String(e.message).slice(0, 80)})`); }
}
async function send() {
  if (!fs.existsSync(FILE)) return console.log('Purchase rep PRV: nothing to send');
  const { SHEET_URL } = await import('./sheet-url.mjs'), p = JSON.parse(fs.readFileSync(FILE, 'utf8')); fs.rmSync(FILE, { force: true });
  for (let k = 1; ; k++) try {
    const r = await fetch(SHEET_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'purdetail', key: process.env.SALES_UPLOAD_KEY, read: p.read, from: p.from, days: p.days }), redirect: 'follow', signal: AbortSignal.timeout(120000) });
    let j; try { j = JSON.parse(await r.text()); } catch { throw new Error(`the Sheet answered ${r.status} without a result`); }
    if (!j.ok) throw new Error(`the Sheet said: ${String(j.error).slice(0, 80)}`);
    return console.log(j.old ? 'Purchase rep PRV: a newer sync was there already' : `Purchase rep PRV: ${p.n} item line(s) of ${j.days} day(s) are up to date, ${j.wrote} day(s) changed`);
  } catch (e) { if (k === 3) return console.log(`Purchase rep PRV: NOT updated, the page stays as it was (${String(e.message).slice(0, 120)})`); await new Promise(z => setTimeout(z, 10000)); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await send();
