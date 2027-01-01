// What the numbers of report 3119 look like, per category (juhain, 1 Jan 2027: "check goact imei for other categories"). Only on a branch, by hand.
// The log is public: counts and shapes (A = letter, 9 = digit) of whole categories only, never a number, a beginning, an item, an MR
import fs from 'fs';
export const clean = s => String(s || '').toUpperCase().replace(/[\s-]+/g, '');
export const luhn = s => { let t = 0; for (let i = 0; i < s.length; i++) { let d = +s[s.length - 1 - i]; if (i % 2) { d *= 2; if (d > 9) d -= 9; } t += d; } return t % 10 === 0; };
export const gtin = s => { if (!/^(\d{8}|\d{12,14})$/.test(s) || /^0+$/.test(s)) return false; let t = 0; const r = [...s].reverse(); for (let i = 1; i < r.length; i++) t += +r[i] * (i % 2 ? 3 : 1); return (10 - t % 10) % 10 === +r[0]; };
// imei, badimei (15 digits, check digit wrong), tag (GoAct's sticker of this item), made (typed by hand: very short, one sign repeated, 12345, the item code in it), ean, sn
export function kind(s, code) {
  if (/^\d{15}$/.test(s)) return luhn(s) && !/^(\d)\1+$/.test(s) ? 'imei' : 'badimei';
  if (/^0\d{10}$/.test(s) && code && +s.slice(0, 6) === +code) return 'tag';
  if (s.length < 6 || /^(.)\1+$/.test(s) || '01234567890123456789'.includes(s) || code && String(code).length > 3 && s.includes(code)) return 'made';
  return gtin(s) ? 'ean' : 'sn';
}
export const mask = s => s.replace(/[^A-Z0-9]/g, '#').replace(/[A-Z]/g, 'A').replace(/\d/g, '9').replace(/(.)\1*/g, (m, c) => c + m.length + ' ').trim();
const cls = c => /\d/.test(c) ? 1 : /[A-Z]/.test(c) ? 2 : 4, lcp = L => { let p = L[0]; for (const x of L) while (!x.startsWith(p)) p = p.slice(0, -1); return p.length; };
// THE RULE. learn(numbers of one item) -> for each length: which signs stand where, and the first k signs seen (k = 3, or what all have in common if shorter). fit: 2 = length, signs and beginning; 1 = length and signs; 0 = no
export function learn(L) { const G = {}; for (const s of L) (G[s.length] = G[s.length] || []).push(s); const o = {}; for (const n in G) { const P = G[n], m = Array(+n).fill(0); P.forEach(s => { for (let i = 0; i < n; i++) m[i] |= cls(s[i]); }); o[n] = { m, n: P.length, p: new Set(P.map(s => s.slice(0, 3))), c: P.length > 1 ? lcp(P) : 0 }; } return o; }
export function fit(R, s) { const g = R[s.length]; if (!g) return 0; for (let i = 0; i < s.length; i++) if (!(g.m[i] & cls(s[i]))) return 0; return g.p.has(s.slice(0, 3)) ? 2 : 1; }

export function study(any, rows, log) {
  const CAT = {}, STOCK = {}; for (const f of fs.readdirSync('data').filter(f => /^item-list.*\.csv$/.test(f))) fs.readFileSync('data/' + f, 'utf8').split('\n').slice(1).forEach(l => { const c = []; l.replace(/("([^"]|"")*"|[^,]*)(,|$)/g, (m, x) => { c.push(x.replace(/^"|"$/g, '')); return ''; }); if (!/^\d+$/.test(c[2] || '')) return; CAT[c[2]] = (c[0] || '(none)').trim(); STOCK[c[2]] = parseFloat((c[4] || '0').replace(/,/g, '')) || 0; });
  const mr = {}; rows.forEach(r => { mr[r.c + '|' + clean(r.i)] = r.mr + r.d; });
  const I = {}; any.forEach(x => { const s = clean(x.i); if (s) (I[x.c] = I[x.c] || []).push({ s, l: mr[x.c + '|' + s] || '-' }); });
  const where = {}; for (const c in I) new Set(I[c].map(x => x.s)).forEach(s => (where[s] = where[s] || []).push(c));
  const N = {}, all = any.length, tot = {}, add = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; }, cat = c => CAT[c] || '(not in our lists)';
  for (const c in I) add(tot, cat(c), I[c].length); for (const c in STOCK) if (STOCK[c] > 0 && !I[c]) add(tot, cat(c), 0);
  const sq = {}, si = {}; for (const c in STOCK) if (STOCK[c] > 0) { add(sq, cat(c), STOCK[c]); add(si, cat(c)); }
  const gname = c => { const k = cat(c), big = (tot[k] >= 20 || sq[k] >= 20) && si[k] >= 3; return big ? k : tot[k] ? '(small categories together)' : '(small, no numbers)'; };
  const g = c => { const k = gname(c); return N[k] = N[k] || { items: 0, pcs: 0, K: {}, M: {}, same: 0, samePcs: 0, rep: 0, cross: 0, one: 0, few: 0, test: 0, f2: 0, f1: 0, f0: 0, oth: 0, oth2: 0, oth1: 0, ean2: 0, eanT: 0, mix: 0, qi: 0, qp: 0, run: 0, fixed: 0 }; };
  const POOL = {}; for (const c in I) { const k = gname(c); (POOL[k] = POOL[k] || []).push(...I[c].slice(0, 6).map(x => ({ c, s: x.s }))); }
  for (const c in I) {
    const L = I[c], o = g(c), U = [...new Set(L.map(x => x.s))]; o.items++; o.pcs += L.length; L.forEach(x => { add(o.K, kind(x.s, c)); add(o.M, mask(x.s)); });
    o.rep += L.length - U.length; if (L.length > 1 && U.length === 1) { o.same++; o.samePcs += L.length; } if (L.length === 1) o.one++; else if (L.length < 4) o.few++; o.cross += U.filter(s => where[s].length > 1).length;
    if (new Set(L.map(x => mask(x.s))).size > 1) o.mix++; if (U.length > 1 && U.every(s => s.length === U[0].length) && lcp(U) >= 3) o.fixed++;
    const srt = U.filter(s => /\d{3}$/.test(s)).sort(); for (let i = 1; i < srt.length; i++) if (srt[i].slice(0, -3) === srt[i - 1].slice(0, -3)) o.run++;
    // hold one whole purchase out, learn from the others; up to 12 purchases of an item, up to 20 pieces each
    const lots = [...new Set(L.map(x => x.l))]; if (lots.length > 1) lots.slice(0, 12).forEach(l => { const A = L.filter(x => x.l !== l).map(x => x.s), R = learn(A); L.filter(x => x.l === l).slice(0, 20).forEach(x => { o.test++; add(o, 'f' + fit(R, x.s)); }); });
    const R = learn(U), P = (POOL[gname(c)] || []).filter(x => x.c !== c); for (let i = 0; i < Math.min(30, P.length); i++) { const x = P[(i * 7919) % P.length], f = fit(R, x.s); o.oth++; if (f) add(o, 'oth' + f); }   // another item's number
    for (let i = 0; i < 10; i++) { let e = '890' + String(100000000 + (i * 76543211 + +c * 7919) % 899999999).slice(0, 9), t = 0; [...e].forEach((d, j) => { t += +d * (j % 2 ? 3 : 1); }); e += (10 - t % 10) % 10; o.eanT++; if (fit(R, e)) o.ean2++; }   // a made-up Indian product barcode
  }
  for (const c in STOCK) if (STOCK[c] > 0 && !I[c]) { const o = g(c); o.qi++; o.qp += STOCK[c]; }
  const p = (a, b) => b ? Math.round(a * 100 / b) + '%' : '-', top = (o, n, t) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${p(v, t)}`).join(' | ');
  log(`SER pieces ${all}, items ${Object.keys(I).length}`);
  Object.entries(N).sort((a, b) => b[1].pcs - a[1].pcs).forEach(([k, o]) => log(`SER ${k}: items ${o.items} pcs ${o.pcs}; qty-only items ${o.qi} pcs ${Math.round(o.qp)}; kinds ${top(o.K, 6, o.pcs)}; repeats ${o.rep}, one number for all: items ${o.same} pcs ${o.samePcs}; also on other items ${o.cross}; items with 1 pc ${o.one}, 2-3 ${o.few}; mixed shapes ${o.mix}, same length+beginning ${o.fixed}; next to each other ${p(o.run, o.pcs)}; held out ${o.test}: full ${p(o.f2, o.test)} shape only ${p(o.f1, o.test)} no ${p(o.f0, o.test)}; other item's number fits: full ${p(o.oth2, o.oth)} shape ${p(o.oth1, o.oth)}; product barcode fits ${p(o.ean2, o.eanT)}; shapes ${Object.keys(o.M).length}: ${top(Object.fromEntries(Object.entries(o.M).filter(x => x[1] > 2)), 5, o.pcs)}`));
}
