// 3137 Purchase R(e) Register -> the owner's separate, private purchase QC Google Sheet (no connection to the All in one Sheet).
// This repo and its Actions logs are public: suppliers, remarks and amounts are never saved or logged here, only counts and dates.
// GitHub Secret used: PURCHASE_SHEET_URL = the sync link shown by the menu "Purchase sync" in that Sheet (it holds the Sheet's own key).
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const isoOf = s => { const m = String(s).match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/), i = m ? MON.indexOf(m[2].toLowerCase()) : -1; return i < 0 ? '' : `${m[3]}-${String(i + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`; };
const COLS = { s: 'Purchase Sequence No', mr: 'Purchase No', d: 'Purchase Date', sup: 'Distributor Name', q: 'Total Qty', c: 'Purchase Created Date', rm: 'Remarks' };

// rows = the parsed CSV -> { from, to, rows: [{ s, mr, d, t, sup, q, rm }] }; from / to = the dates the file itself says it covers
export function purchasesFromReport(rows) {
  const hi = rows.findIndex(r => r.some(c => c.trim() === COLS.s)); if (hi < 0) throw new Error(`3137 file has no "${COLS.s}" column`);
  const head = rows[hi].map(c => c.trim()), at = {};
  for (const k of Object.keys(COLS)) { at[k] = head.indexOf(COLS[k]); if (at[k] < 0) throw new Error(`3137 file has no "${COLS[k]}" column`); }
  const m = rows.slice(0, hi).flat().join(' ').match(/from\s+(\d{1,2}-[A-Za-z]{3}-\d{4})\s+(?:to\s+)?(\d{1,2}-[A-Za-z]{3}-\d{4})/i);
  const out = [], seen = new Set();
  for (const r of rows.slice(hi + 1)) {
    const v = k => String(r[at[k]] || '').trim(), s = v('s'); if (!/^\d+$/.test(s)) continue;            // the totals line has no number
    const c = v('c').match(/^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d:\d\d)/), q = Number(v('q').replace(/,/g, ''));
    if (!c || !/^\d{4}-\d\d-\d\d$/.test(v('d')) || !v('mr') || !Number.isFinite(q)) throw new Error('3137 file: a line has no MR number, date, time or quantity - not trusting it');
    if (seen.has(s)) throw new Error('3137 file: the same purchase sequence number twice - not trusting it'); seen.add(s);
    out.push({ s, mr: v('mr'), d: v('d'), t: c[2], sup: v('sup'), q, rm: v('rm') });
  }
  return { from: m ? isoOf(m[1]) : '', to: m ? isoOf(m[2]) : '', rows: out };
}

// 3138 Purchase Detail - Itemwise, one line for each item of a purchase. id = GoAct's own number of the line, s = the same purchase number as in 3137.
// sure = the file has a totals line and its quantity is the sum of the lines, so nothing is missing
const ITEM = { s: 'Purchase Sequence No', id: 'Purchase Item Row ID', mr: 'Purchase No', d: 'Purchase Date', sup: 'Distributor Name', inv: 'Invoice No', c: 'Item Code', n: 'Item Name', q: 'Qty' };
const MORE = { fq: 'Free Qty', pp: 'Purchase Price', sell: 'Selling', mrp: 'MRP', lc: 'Landing Cost', net: 'Item Net Amount', dep: 'Department', mf: 'Manufacturer Name', ean: 'EAN Code' };   // kept when the file has them
export function itemsFromReport(rows) {
  const hi = rows.findIndex(r => r.some(c => c.trim() === ITEM.id)); if (hi < 0) throw new Error(`3138 file has no "${ITEM.id}" column`);
  const head = rows[hi].map(c => c.trim()), at = {}, num = x => Number(String(x || '').replace(/,/g, '')); for (const [k, n] of [...Object.entries(ITEM), ...Object.entries(MORE)]) { at[k] = head.indexOf(n); if (at[k] < 0 && ITEM[k]) throw new Error(`3138 file has no "${n}" column`); }
  const m = rows.slice(0, hi).flat().join(' ').match(/from\s+(\d{1,2}-[A-Za-z]{3}-\d{4})\s+(?:to\s+)?(\d{1,2}-[A-Za-z]{3}-\d{4})/i), out = [], seen = new Set(); let sum = 0, all = null;
  for (const r of rows.slice(hi + 1)) {
    const v = k => at[k] < 0 ? '' : String(r[at[k]] || '').trim(), q = num(v('q'));
    if (!/^\d+$/.test(v('id'))) { if (all === null && v('q') && Number.isFinite(q)) all = q; continue; }          // the totals line has no number
    if (!/^\d+$/.test(v('s')) || !/^\d{4}-\d\d-\d\d$/.test(v('d')) || !v('mr') || !v('q') || !Number.isFinite(q)) throw new Error('3138 file: a line has no purchase number, MR, date or quantity - not trusting it');
    if (seen.has(v('id'))) throw new Error('3138 file: the same line number twice - not trusting it'); seen.add(v('id'));
    const o = {}; for (const k of Object.keys(at)) o[k] = v(k); o.q = q; for (const k of ['fq', 'pp', 'sell', 'mrp', 'lc', 'net']) o[k] = Number.isFinite(num(o[k])) ? num(o[k]) : 0; sum += q; out.push(o);
  }
  if (all !== null && Math.abs(all - sum) > 0.01) throw new Error('3138 file: the lines do not add up to its total quantity - not trusting it');
  return { from: m ? isoOf(m[1]) : '', to: m ? isoOf(m[2]) : '', rows: out, sure: all !== null };
}

// this month up to today; in the first 5 days of a month also the whole month before (a purchase entered after its last sync, late corrections), older first so the Sheet stays in date order
export function purchaseRanges(today) {
  const out = [[today.slice(0, 8) + '01', today]], y = +today.slice(0, 4), m = +today.slice(5, 7);
  if (+today.slice(8) <= 5) { const iso = d => new Date(d).toISOString().slice(0, 10), a = iso(Date.UTC(y, m - 2, 1)); if (a >= '2026-12-01') out.unshift([a, iso(Date.UTC(y, m - 1, 0))]); }
  return out;
}

// the line under the Sheet's note: when 3137 is read next. next = the next automatic run (ms, 0 = none today any more; the All in one Sheet works it out), fin = the two compulsory times ['13:50', '18:50'] (or nothing).
// The coming automatic one always first, the compulsory ones apart (juhain, 29 Dec 2026). The phone page shows only the part before the first comma
export function nextSync(now, next, fin) {
  const ist = t => new Date(t + 330 * 60000).toISOString(), min = t => +ist(t).slice(11, 13) * 60 + +ist(t).slice(14, 16), day0 = Date.parse(ist(now).slice(0, 10) + 'T00:00:00+05:30');
  const h12 = m => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'AM' : 'PM'}`, sunday = t => new Date(t + 330 * 60000).getUTCDay() === 0, m0 = min(now), of = t => +t.slice(0, 2) * 60 + +t.slice(3);
  const at = (fin || []).map(t => h12(of(t))).join(' and '), comp = at ? `. Compulsory: ${at}` : '';
  if (!sunday(now) && next > now && next < day0 + 864e5) { const m = min(next), k = (fin || []).map(of).find(x => x > m0 && x < m); if (k) return `Next sync: ${h12(k)} (compulsory), then every 15 minutes${comp}`; return `Next sync: around ${h12(m)}, ${m >= 1224 ? 'the last one of the day' : `then every ${next - now > 20 * 60000 ? 30 : 15} minutes`}${comp}`; }
  if (!sunday(now) && m0 >= 570 && m0 < 1220) return `Next sync: within 15 minutes${comp}`;   // the time did not come through
  let d = day0 + 864e5; if (sunday(d)) d += 864e5;
  return `Next sync: ${new Date(d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })} around 9:30 AM, every 15 minutes${comp}`;
}

// new purchases are sent up to 3 times: the Sheet can be busy for a minute (many phones open). Sent twice is harmless, a purchase is known by its GoAct number
export async function purchasePost(body) {
  for (let k = 1; ; k++) try { return await post1(body); } catch (e) { if (!/^(purchases|items)$/.test(body.action) || k === 3 || !/lock|could not be reached/i.test(e.message)) throw e; await new Promise(r => setTimeout(r, 10000)); }
}
async function post1(body) {
  let j;
  try {
    const r = await fetch(process.env.PURCHASE_SHEET_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...body, url: String(process.env.PURCHASE_SHEET_URL).split('?')[0] }), redirect: 'follow', signal: AbortSignal.timeout(120000) });
    const t = await r.text(); try { j = JSON.parse(t); } catch { throw new Error(`answered ${r.status} without a result`); }   // never the page's text or the link itself
  } catch (e) { throw new Error(`purchase Sheet: ${/^answered/.test(e.message) ? e.message : 'could not be reached'}`); }
  if (!j.ok) throw new Error(`purchase Sheet said: ${String(j.error).slice(0, 80)}`);
  return j;
}
