// The full check of the month before (juhain, 1 Jan 2027: "run full check after each month and fix any issues or mismatch of that month on 1st day of next month").
// The normal syncs read only today and the last working day. So once, after the first good stock sync of a new month, the WHOLE month before is read again (3112 sales, 3004 returns, 3332 opening stock,
// 3137 / 3138 / 3239 purchases) and what differs from the saved copy is corrected. It has a workflow of its own (month-check.yml), so it never delays a stock sync, and it sends the Google Sheets only what changed.
//   due   after a stock sync: is a check open? then month-check.yml is started
//   plan  at the start of month-check.yml: which month, which parts are still open
//   (automation/export.mjs with SALES=month:YYYY-MM reads the reports and leaves its result in OUT)
//   save  puts only the days of that month into the newest files of the repo, while no stock sync is running, and pushes
// data/month-check.json: { m, from, to, on, n, all, at, ok, parts: { sales | returns | opening | pur | items | pret: { ok, fix, days, at } } }. Counts only, the repo is public.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
export const STATE = 'data/month-check.json', OUT = path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'gw-month.json'), PARTS = ['sales', 'returns', 'opening', 'pur', 'items', 'pret'], FIRST = '2026-12';
const ist = t => new Date(t + 330 * 60000).toISOString(), J = (f, z) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return z; } }, sleep = ms => new Promise(r => setTimeout(r, ms));
export const span = m => [m + '-01', new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).toISOString().slice(0, 10)];
export const before = now => { const d = ist(now); return new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 2, 1)).toISOString().slice(0, 7); };
// why nothing is to do now, or '' = the check should run. 3 tries a day, during the first 10 days of a month; GoAct must be up, and the sync that asks must have read stock and sales well
export function notDue(S, meta, now = Date.now()) {
  const m = before(now), d = ist(now), min = +d.slice(11, 13) * 60 + +d.slice(14, 16), s = S && S.m === m ? S : {};
  if (m < FIRST) return 'before the first month'; if (s.ok) return `${m} is checked`; if (+d.slice(8, 10) > 10) return 'only in the first 10 days of a month'; if (s.on === d.slice(0, 10) && s.n >= 3) return '3 tries today';
  if (min < 570 || min > 1170) return 'only between 9:30 AM and 7:30 PM';
  if (meta) { const fresh = x => x && x.ok && now - Date.parse(x.syncedAt) < 40 * 60000 && ist(Date.parse(x.syncedAt)).slice(0, 10) === d.slice(0, 10); if (!fresh(meta.items) || !fresh(meta.sales)) return 'this sync did not read stock and sales'; }
  return '';
}
// only the days of the month that were read well go from mine (the files this run worked on) into new (the newest files of the repo); every other day stays what it is there. Gives true when something changed
export function copyMonth(mine, now, from, to) {
  let ch = false; const inM = d => d >= from && d <= to, same = (a, b) => JSON.stringify(a) === JSON.stringify(b), eq = same, bare = x => x && [x.full, x.p, x.sold, Object.entries(x.ret || {}).map(([c, y]) => [c, y.q, y.v])];   // the returns file: its categories are filled in later by returns-info.mjs
  const days = (a, b, k, eq = same) => { if (!a) return; b = b[k] = b[k] || {}; a = a[k] || {}; for (const d of new Set([...Object.keys(a), ...Object.keys(b)])) if (inM(d) && !eq(a[d], b[d])) { if (a[d] === undefined) delete b[d]; else b[d] = a[d]; ch = true; } const s = Object.keys(b); if (!same(s, [...s].sort())) { const o = {}; s.sort().forEach(d => { o[d] = b[d]; delete b[d]; }); Object.assign(b, o); } };
  if (mine.sales) { ['days', 'vals', 'fp', 'fpv', 'full', 'man'].forEach(k => days(mine.sales, now.sales, k)); now.sales.names = { ...(mine.sales.names || {}), ...(now.sales.names || {}) }; }
  if (mine.marks) { days(mine.marks, now.marks, 'chk'); const a = (mine.marks.conf || []).filter(x => inM(x.d)), b = (now.marks.conf || []).filter(x => inM(x.d)); if (!eq(a, b)) { now.marks.conf = (now.marks.conf || []).filter(x => !inM(x.d)).concat(a); ch = true; } }
  if (mine.returns) days(mine.returns, now.returns, 'days', (a, b) => same(bare(a), bare(b)));
  if (mine.opening) { days(mine.opening, now.opening, 'days'); now.opening.items = { ...(mine.opening.items || {}), ...(now.opening.items || {}) }; const used = new Set(Object.values(now.opening.days).flatMap(Object.keys)); for (const c in now.opening.items) if (!used.has(c)) delete now.opening.items[c]; }
  return ch;
}
// a purchase that changed shows in 3137 and in its items (3138): counted once
export const total = P => { const f = k => (P[k] || {}).fix || 0; return f('sales') + f('returns') + f('opening') + Math.max(f('pur'), f('items')) + f('pret'); };
// the state after a try: a part that worked stays done, corrections of several tries add up
export function nextState(S, m, res, now = Date.now()) {
  const [from, to] = span(m), day = ist(now).slice(0, 10), s = S && S.m === m ? S : {}, parts = { ...(s.parts || {}) };
  for (const k of PARTS) if (res[k]) { const o = parts[k] || {}, r = res[k]; parts[k] = { ok: r.ok ? 1 : 0, fix: (o.fix || 0) + (r.fix || 0), ...((o.days || 0) + (r.days || 0) ? { days: (o.days || 0) + (r.days || 0) } : {}), at: new Date(now).toISOString() }; }
  return { m, from, to, on: day, n: (s.on === day ? s.n : 0) + 1, all: (s.all || 0) + 1, at: new Date(now).toISOString(), ok: PARTS.every(k => parts[k] && parts[k].ok) ? 1 : 0, fix: total(parts), parts };
}

const REPO = process.env.GITHUB_REPOSITORY, gh = async (p, body) => { const r = await fetch(`https://api.github.com/repos/${REPO}${p}`, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${process.env.GH_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'stock-bot' }, ...(body ? { body: JSON.stringify(body) } : {}) }); if (!r.ok) throw new Error(`GitHub answered ${r.status}`); return r.status === 204 ? {} : r.json(); };
const busy = async () => { const L = (await gh('/actions/workflows/sync-stock.yml/runs?per_page=20')).workflow_runs || []; return L.filter(r => r.status !== 'completed' && !/3137|^Purchases only/.test(r.display_title || '')).length; };   // the purchase syncs write nothing here
const FILES = { sales: 'data/sales-actual.json', marks: 'data/returns.json', returns: 'data/sr3004.json', opening: 'data/opening.json' };
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(), node = f => { try { console.log(execFileSync('node', [f], { encoding: 'utf8' }).trim()); } catch { console.log(`${f} failed - the next stock sync does it again`); } };

async function save() {
  const R = J(OUT, null); if (!R || !Object.keys(R.res || {}).length) return console.log('nothing was read');
  const mine = {}; for (const k in FILES) if (R.mine.includes(k)) mine[k] = J(FILES[k], null);
  const S = nextState(J(STATE, {}), R.m, R.res), [from, to] = span(R.m), end = Date.now() + 25 * 60000;
  git('config', 'user.name', 'stock-bot'); git('config', 'user.email', 'stock-bot@users.noreply.github.com');
  // written while no stock sync is under way, because its commit would bring its older copy back. A second look after the push: a sync that began in that moment is waited for, and what it undid is put in again
  for (let k = 0; k < 6; k++) {
    while (Date.now() < end && await busy().catch(() => 0)) await sleep(20000);
    git('fetch', '-q', 'origin', 'main'); git('reset', '-q', '--hard', 'FETCH_HEAD');
    const now = {}; for (const f in mine) now[f] = J(FILES[f], {}); const meta = J('data/last-sync.json', {});
    const ch = copyMonth(mine, now, from, to), st = JSON.stringify(J(STATE, {})) !== JSON.stringify(S) || JSON.stringify(meta.month) !== JSON.stringify(S);
    if (!ch && !st) { console.log(k ? 'saved' : 'nothing to save'); break; }
    for (const f in mine) fs.writeFileSync(FILES[f], JSON.stringify(now[f])); fs.writeFileSync(STATE, JSON.stringify(S)); fs.writeFileSync('data/last-sync.json', JSON.stringify({ ...meta, month: S }, null, 2));
    if (ch) { node('automation/returns-info.mjs'); node('automation/arrivals.mjs'); node('automation/reorder.mjs'); }
    git('add', 'data/'); git('commit', '-q', '-m', `Full check of ${R.m} ${new Date().toISOString()}`); try { git('push', '-q', 'origin', 'HEAD:main'); } catch { console.log('somebody else pushed in the same moment - once more'); }
  }
  console.log(`${R.m}: ${S.ok ? 'checked' : 'NOT complete'}, ${S.fix} correction(s): ${PARTS.map(k => `${k} ${S.parts[k] ? (S.parts[k].ok ? 'ok' : 'FAILED') + ' ' + S.parts[k].fix : 'not read'}`).join(', ')}`);
  if (!S.ok) process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const what = process.argv[2], S = J(STATE, {});
  if (what === 'due') { const no = notDue(S, J('data/last-sync.json', {})); if (no) console.log(`full check of last month: ${no}`); else { await gh('/actions/workflows/month-check.yml/dispatches', { ref: 'main', inputs: {} }); console.log(`full check of ${before(Date.now())} started`); } }
  else if (what === 'plan') { const hand = /^\d{4}-\d\d$/.test(process.env.MONTH || '') ? process.env.MONTH : '', no = hand ? (hand < FIRST || hand > before(Date.now()) ? 'this month cannot be checked' : '') : notDue(S, null), m = hand || before(Date.now()), done = !hand && S.m === m ? PARTS.filter(k => ((S.parts || {})[k] || {}).ok) : [];
    console.log(no || `full check of ${m}${done.length ? ', already done: ' + done.join(', ') : ''}`); if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `sales=${no ? '' : `month:${m}${done.length ? ':' + done.join(',') : ''}`}\n`); }
  else if (what === 'save') await save();
}
