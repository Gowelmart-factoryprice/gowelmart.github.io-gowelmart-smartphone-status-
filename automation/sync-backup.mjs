// Backup starter (juhain, 1 Jan 2027): the Google Sheet starts every sync. One run a day stays awake and looks every 15 minutes whether it still does, and
// starts a sync itself ONLY when the Sheet's one did not come. It always gives way: anything queued or running = nothing is started.
// The normal 30-minute gap is never a missed sync. The Sheet sees a backup run like its own and counts its next 30 minutes from it.
// It never reads or writes the Sheet. A sync that ran and failed is not its business: that one is tried again by itself and by the Sheet.
import { pathToFileURL } from 'node:url';
const MIN = 60000;
export const LATE = 65;            // minutes without a new sync before the backup steps in (the Sheet starts one every 25 to 45)
const OPEN = 9 * 60 + 30, LAST = 20 * 60, FINAL = 20 * 60 + 24, CLOSE = 20 * 60 + 28;
const PUR = /^(Automatic 3137 sync|1st compulsory|2nd compulsory|Purchases only)/;
export const ist = t => { const d = new Date(t + 330 * MIN); return { day: d.toISOString().slice(0, 10), sun: d.getUTCDay() === 0, m: d.getUTCHours() * 60 + d.getUTCMinutes() }; };
const at = (t, m) => Date.parse(ist(t).day + 'T00:00:00+05:30') + m * MIN;

// now = ms, runs = newest runs of sync-stock.yml, last = data/last-sync.json. Returns [{ kind, inputs, why }]
export function decide(now, runs, last) {
  const c = ist(now), out = []; if (c.sun || c.m < OPEN || c.m > CLOSE) return out;
  if (!runs.length) return out;                                   // no list = nothing is known = nothing is started
  const g = last && last.goact, off = !!(g && g.stop && g.day === c.day);
  const gone = r => r.status === 'queued' && now - Date.parse(r.created_at) > 40 * MIN;      // GitHub never started it (the Sheet asks again within 40 minutes)
  for (const kind of ['stock', 'purchases']) {
    const L = runs.filter(r => PUR.test(r.display_title || '') === (kind === 'purchases'));
    if (L.some(r => r.status !== 'completed' && !gone(r))) continue;
    const t = Math.max(0, ...L.filter(r => !gone(r)).map(r => Date.parse(r.updated_at && r.conclusion !== 'cancelled' ? r.updated_at : r.created_at)));      // the end of the last one, so a long sync never looks late
    const end = kind === 'stock' && c.m >= FINAL;
    if (end) { if (!L.some(r => !gone(r) && Date.parse(r.created_at) >= at(now, LAST))) out.push({ kind, inputs: off ? { only: 'products' } : { sales: '1' }, why: 'the end-of-day sync did not come' }); continue; }
    if (c.m >= LAST + 5) continue;                                // left free for the end-of-day sync
    if (kind === 'purchases' && off) continue;
    if (now - Math.max(t, at(now, OPEN)) < LATE * MIN) continue;
    out.push({ kind, inputs: kind === 'purchases' ? { sales: 'auto' } : off ? { only: 'products' } : {}, why: 'no sync for more than ' + LATE + ' minutes' });
  }
  return out;
}

async function main() {
  const api = 'https://api.github.com/repos/' + process.env.REPO, dry = process.env.DRY === 'true';
  const gh = async (p, body) => { const r = await fetch(api + p, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN, Accept: 'application/vnd.github+json' } }); if (!r.ok) throw new Error(p + ' answered ' + r.status); return r.status === 204 || r.status === 202 ? null : r.json().catch(() => null); };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const list = async () => (await gh('/actions/workflows/sync-stock.yml/runs?per_page=60')).workflow_runs || [];
  const month = async () => { const x = ((await gh('/actions/workflows/month-check.yml/runs?per_page=5')).workflow_runs || []).some(r => r.status !== 'completed' && Date.now() - Date.parse(r.created_at) < 120 * MIN); if (x) console.log('The monthly check is reading GoAct: nothing is started meanwhile.'); return x; };
  const meta = async () => { const r = await fetch(api + '/contents/data/last-sync.json?ref=main', { headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN, Accept: 'application/vnd.github.raw' } }); if (!r.ok) throw new Error('last-sync.json answered ' + r.status); return r.json(); };
  const look = async () => {
  const c = ist(Date.now());
  if (!c.sun && c.m >= LAST + 5 && c.m < FINAL) { console.log('waiting for the end-of-day sync until 8:24 PM'); await wait(Math.max(0, at(Date.now(), FINAL) - Date.now()) + 5000); }
  const first = decide(Date.now(), await list(), await meta());
  if (!first.length) { console.log('The normal syncs are running as they should (or it is closing time). Nothing to do.'); return; }
  if (await month()) return;
  await wait(45000);                                              // asked twice, so a sync the Sheet is starting right now is seen
  const sure = decide(Date.now(), await list(), await meta()).filter(x => first.some(y => y.kind === x.kind));
  if (sure.length && await month()) return;
  for (const x of sure) {
    console.log('::warning::Backup: ' + x.why + ' (' + x.kind + ')' + (dry ? ' - test only, not started' : ' - starting one')); if (dry) continue;
    const t0 = Date.now(); await gh('/actions/workflows/sync-stock.yml/dispatches', { ref: 'main', inputs: x.inputs });
    await wait(20000);                                            // the Sheet asked for one in the same moment? Then this one is taken back
    const L = (await list()).filter(r => PUR.test(r.display_title || '') === (x.kind === 'purchases') && r.status !== 'completed');
    const mine = L.filter(r => r.actor && r.actor.login === 'github-actions[bot]' && Date.parse(r.created_at) > t0 - 10000), other = L.filter(r => !mine.includes(r));
    if (other.length) for (const r of mine) { await gh('/actions/runs/' + r.id + '/cancel', {}); console.log('The Sheet started one too: the backup was cancelled'); }
  }
  };
  if (process.env.WATCH !== 'true') return look();                // by hand: one look
  // GitHub's own timer was seen to skip almost every 15-minute start (1 Jan 2027: 1 of about 40), so one run stays and looks every 15 minutes itself.
  const me = Number(process.env.RUN_ID), relay = Number(process.env.RELAY || 0), born = Date.now();
  const others = ((await gh('/actions/workflows/sync-backup.yml/runs?per_page=30')).workflow_runs || []).filter(r => /watching/.test(r.display_title || '') && r.id < me && r.id !== relay && r.status !== 'completed' && !(r.status === 'queued' && born - Date.parse(r.created_at) > 40 * MIN));      // the oldest one stays, so never two
  if (others.length) { console.log('Another run is already watching.'); return; }
  for (;;) {
    const c = ist(Date.now()); if (c.sun || c.m > CLOSE || c.m < OPEN - 300) { console.log('Closed: the watch ends.'); return; }
    if (Date.now() - born > 325 * MIN) { await gh('/actions/workflows/sync-backup.yml/dispatches', { ref: 'main', inputs: { dry: 'false', relay: String(me) } }); console.log('Six hours are the limit of one run: the next one goes on.'); return; }
    if (c.m >= OPEN) try { await look(); } catch (e) { console.log('::warning::Backup check could not look, nothing was started: ' + e.message); }
    const n = Date.now(), fin = at(n, FINAL) + 5000; await wait(Math.max(1000, n < fin ? Math.min(15 * MIN, fin - n) : 3 * MIN));
  }
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main().catch(e => { console.log('::warning::Backup check could not look, nothing was started: ' + e.message); });
