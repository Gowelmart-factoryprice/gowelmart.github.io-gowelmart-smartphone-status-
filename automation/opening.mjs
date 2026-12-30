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
