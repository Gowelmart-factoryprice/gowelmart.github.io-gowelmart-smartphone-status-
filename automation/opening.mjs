// 3332 Opening Stock Purchase Entry (juhain, 31 Dec 2026): stock that is put into GoAct as opening stock, with no purchase behind it. Old Factory Price stock is taken out and put back this way.
// This repo and its logs are public: only item code, day and quantity are kept. Prices, suppliers, staff names and remarks in the file are never read into a result, saved or logged.
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], p2 = n => String(n).padStart(2, '0');
export function dayOf(v) {   // 2026-12-31, 31-Dec-2026, 31/12/2026, each with or without a time behind it -> 2026-12-31
  const s = String(v || '').trim(); let m = s.match(/^(\d{4})-(\d\d)-(\d\d)(?!\d)/); if (m) return m[0];
  m = s.match(/^(\d{1,2})[-/ ]([A-Za-z]{3})[a-z]*[-/ ](\d{4})(?!\d)/); if (m) { const i = MON.indexOf(m[2].toLowerCase()); return i < 0 ? '' : `${m[3]}-${p2(i + 1)}-${p2(m[1])}`; }
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?!\d)/); return m && +m[2] <= 12 ? `${m[3]}-${p2(m[2])}-${p2(m[1])}` : '';
}
const num = v => { const s = String(v ?? '').replace(/,/g, '').trim(); return s === '' ? NaN : Number(s); };
// the line with the column names: the first one with an item code and a quantity among at least 4 names
export const headAt = rows => rows.slice(0, 15).findIndex(r => r.filter(c => c.trim()).length >= 4 && r.some(c => /^item\s*code$/i.test(c.trim())) && r.some(c => /qty|quantity|stock/i.test(c)));
export function coverOf(rows, hi) { const m = rows.slice(0, hi).flat().join(' ').match(/from\s+(\d{1,2}-[A-Za-z]{3}-\d{4})\s+(?:to\s+)?(\d{1,2}-[A-Za-z]{3}-\d{4})/i); return { from: m ? dayOf(m[1]) : '', to: m ? dayOf(m[2]) : '' }; }

// what a report looks like, for its first test: every column's name, how full it is and what kind of value it holds, never a value itself
export function shape(rows) {
  let hi = headAt(rows); if (hi < 0) hi = rows.slice(0, 15).reduce((b, r, i, a) => r.filter(c => c.trim()).length > (b < 0 ? 0 : a[b].filter(c => c.trim()).length) ? i : b, -1);
  if (hi < 0) return { hi, cols: [], lines: 0, from: '', to: '' };
  const body = rows.slice(hi + 1).filter(r => r.some(c => c.trim()));
  const kind = v => dayOf(v) ? (/\d\d:\d\d/.test(v) ? 'date+time' : 'date') : Number.isFinite(num(v)) ? (/\./.test(v) && num(v) % 1 ? 'decimal' : 'whole') : 'text';
  const cols = rows[hi].map((name, i) => { const V = body.map(r => String(r[i] ?? '').trim()).filter(Boolean), k = {}; V.forEach(v => { const x = kind(v); k[x] = (k[x] || 0) + 1; });
    return { name: name.trim().replace(/\s+/g, ' '), full: V.length, different: new Set(V).size, kinds: Object.entries(k).sort((a, b) => b[1] - a[1]).map(x => x.join(' ')).join(', ') }; });
  return { hi, cols, lines: body.length, ...coverOf(rows, hi) };
}

// the lines as { d, c, n, q }. The real file (31 Dec 2026, exported with group level All) is grouped by item: a line with the item's name and its total, below it one line per entry with code, date
// and quantity but no name, and one line with the total of everything. A file without one of these columns is not trusted
const COL = { c: 'Item Code', n: 'Item Name', q: 'Received Qty', d: 'Transaction Date' };
export function openingFromReport(rows) {
  const hi = headAt(rows); if (hi < 0) throw new Error('3332 file has no line with "Item Code" and a quantity');
  const head = rows[hi].map(c => c.trim().replace(/\s+/g, ' ').toLowerCase()), at = {};
  for (const k in COL) { at[k] = head.indexOf(COL[k].toLowerCase()); if (at[k] < 0) throw new Error(`3332 file has no column "${COL[k]}"`); }
  const out = [], G = []; let sum = 0;
  for (const r of rows.slice(hi + 1)) {
    const v = k => String(r[at[k]] ?? '').trim(), q = num(v('q')); if (!r.some(c => String(c).trim())) continue;
    if (!v('c')) { G.push({ n: v('n'), q, L: [] }); continue; }
    const d = dayOf(v('d')); if (!d || !Number.isFinite(q)) throw new Error('3332 file: a line has no date or quantity - not trusting it');
    const x = { d, c: v('c'), n: v('n'), q }; sum += q; out.push(x); if (G.length) G[G.length - 1].L.push(x);
  }
  const same = (a, b) => Math.abs(a - b) < 0.01;
  G.forEach(g => { if (g.L.length && same(g.q, g.L.reduce((a, x) => a + x.q, 0))) g.L.forEach(x => { x.n = x.n || g.n; }); });   // the name only when the lines below it really add up to it
  const all = G.filter(g => !g.L.length); if (out.length && all.length && !all.some(g => same(g.q, sum))) throw new Error('3332 file: the lines do not add up to its total quantity - not trusting it');
  return { ...coverOf(rows, hi), rows: out, sure: all.length > 0 };
}

// O = data/opening.json { at, from, days: { day: { code: units } }, items: { code: [name, website price] }, read: the last day read }.
// The days from..to are replaced by what GoAct says now (a corrected or deleted entry goes too); everything else stays
export function mergeOpening(O, r, price, at) {
  const o = { at, from: O.from && O.from < r.from ? O.from : r.from, days: {}, items: {}, read: O.read || '' };
  for (const d of Object.keys(O.days || {})) if (d < r.from || d > r.to) o.days[d] = O.days[d];
  for (const x of r.rows) { if (x.d < r.from || x.d > r.to) throw new Error('3332 file has days outside the asked ones - not trusting it'); const D = o.days[x.d] = o.days[x.d] || {}; D[x.c] = Math.round(((D[x.c] || 0) + x.q) * 100) / 100; }
  const names = {}; r.rows.forEach(x => { names[x.c] = x.n; });
  o.days = Object.fromEntries(Object.keys(o.days).sort().map(d => [d, Object.fromEntries(Object.entries(o.days[d]).filter(x => x[1]).sort((a, b) => a[0] < b[0] ? -1 : 1))]).filter(x => Object.keys(x[1]).length));
  Object.values(o.days).forEach(D => Object.keys(D).forEach(c => { const p = price[c], was = (O.items || {})[c] || []; o.items[c] = [names[c] || was[0] || '', p > 0 ? p : was[1] || 0]; }));
  return o;
}
// what is read in this sync (juhain, 31 Dec 2026): today and the last working day (Monday also Saturday and Sunday). When syncs failed it goes back to the last day that was read well (O.read), so no day is
// missed; the first time, or by hand (all), the whole month. Each part stays inside one month
export function openingRanges(today, { read = '', off = [], all = false } = {}) {
  const add = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10), m1 = today.slice(0, 8) + '01'; let a = add(today, -1);
  for (let k = 0; k < 10 && (new Date(a).getUTCDay() === 0 || off.includes(a)); k++) a = add(a, -1);
  if (!read || all) a = a < m1 && read ? a.slice(0, 8) + '01' : m1; else if (read < a) a = read; if (a < '2026-12-01') a = '2026-12-01';
  const out = []; for (let f = a; f <= today;) { const e = new Date(Date.UTC(+f.slice(0, 4), +f.slice(5, 7), 0)).toISOString().slice(0, 10), t = e < today ? e : today; out.push([f, t]); f = add(t, 1); }
  return out;
}
