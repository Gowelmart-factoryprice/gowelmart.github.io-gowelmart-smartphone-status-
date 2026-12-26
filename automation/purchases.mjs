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

// this month up to today; in the first 5 days of a month also the whole month before (a purchase entered after its last sync, late corrections), older first so the Sheet stays in date order
export function purchaseRanges(today) {
  const out = [[today.slice(0, 8) + '01', today]], y = +today.slice(0, 4), m = +today.slice(5, 7);
  if (+today.slice(8) <= 5) { const iso = d => new Date(d).toISOString().slice(0, 10), a = iso(Date.UTC(y, m - 2, 1)); if (a >= '2026-12-01') out.unshift([a, iso(Date.UTC(y, m - 1, 0))]); }
  return out;
}

// the line under the Sheet's note: when 3137 is read next. start = when the last normal sync started, fin = the two compulsory times ['13:45', '18:45'] (or nothing).
// The All in one Sheet starts a normal sync 30 minutes after the last one, 9:30 AM - 8:20 PM, the final one at 8:20 PM, never on a Sunday
export function nextSync(now, start, fin) {
  const ist = t => new Date(t + 330 * 60000).toISOString(), min = t => +ist(t).slice(11, 13) * 60 + +ist(t).slice(14, 16), day0 = Date.parse(ist(now).slice(0, 10) + 'T00:00:00+05:30');
  const h12 = m => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'AM' : 'PM'}`, sunday = t => new Date(t + 330 * 60000).getUTCDay() === 0, m0 = min(now);
  if (sunday(now) || m0 >= 20 * 60 + 15) {
    if (!sunday(now) && m0 < 20 * 60 + 20) return `Next sync: ${h12(1220)}, the final one of the day`;
    let d = day0 + 864e5; if (sunday(d)) d += 864e5;
    return `Next sync: ${new Date(d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })}, around 9:30 AM`;
  }
  let m = Math.max(m0 < 570 ? 570 : m0 + 3, Math.round((start + 30 * 60000 - day0) / 60000)); if (!(m < 1215)) m = 1220;
  const norm = m === 1220 ? `${h12(m)}, the final one of the day` : `around ${h12(m)}`;
  const k = (fin || []).findIndex(t => { const x = +t.slice(0, 2) * 60 + +t.slice(3); return x > m0 && x <= m; });
  return `Next sync: ${k < 0 ? norm : `${h12(+fin[k].slice(0, 2) * 60 + +fin[k].slice(3))} (${k ? '2nd' : '1st'} compulsory), then ${norm}`}`;
}

export async function purchasePost(body) {
  let j;
  try {
    const r = await fetch(process.env.PURCHASE_SHEET_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...body, url: String(process.env.PURCHASE_SHEET_URL).split('?')[0] }), redirect: 'follow', signal: AbortSignal.timeout(120000) });
    const t = await r.text(); try { j = JSON.parse(t); } catch { throw new Error(`answered ${r.status} without a result`); }   // never the page's text or the link itself
  } catch (e) { throw new Error(`purchase Sheet: ${/^answered/.test(e.message) ? e.message : 'could not be reached'}`); }
  if (!j.ok) throw new Error(`purchase Sheet said: ${String(j.error).slice(0, 80)}`);
  return j;
}
