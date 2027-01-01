'use strict';
/* Simple stock report: the 3320 converter's counting (../itemlist/convert.js) on the synced 3320. Prices are not in the synced data, so they are not here either. */
(function () {
var KEY = 'gwmSimple', opt = choices(KEY), D = null, AT = '', PT = '', G = null,
  MKEY = 'gwmSimpleCount', DEF = 'hand', MODE, ALL = null, WHY = '',   // what counts as stock: hand (default) / free / both. ALL = the three, each in the shape of readItems()
  MODES = [['hand', 'In hand'], ['free', 'Free to sell'], ['both', 'Both']], LIST = 'items', busy = false, LMAX = 200;
try { var dm = localStorage.getItem(MKEY); if (dm === 'free' || dm === 'both') DEF = dm; } catch (e) {} MODE = DEF;
var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
var val = function (v) { return typeof v !== 'number' ? v == null ? '' : v : v % 1 ? v.toFixed(2) : v.toLocaleString('en-IN'); };

/* ---- the synced data ---- */
async function get(f, o) { var r = await fetch('../data/' + f, o); if (!r.ok) throw new Error(f); return r; }
async function load(first) {
  try {
    var ls = await (await get('last-sync.json', { cache: 'no-cache' })).json(), s = ls.items, at = s.syncedAt, W = ls.products || {}, pt = W.syncedAt || ''; if (at === AT && pt === PT) return;
    var web = get('products-export.csv?t=' + encodeURIComponent(pt || at)).then(function (r) { return r.text(); }).then(parseText).catch(function () { return null; });   // free to sell of every item code
    var q = '?t=' + encodeURIComponent(at), x = await Promise.all(['overview.csv', 'item-list-unc.csv', 'item-list-eol.csv'].map(async function (f) { return parseText(await (await get(f + q)).text()); }));
    var head = x[0][0], un = x[1][0].map(norm), from = head.map(function (h) { return un.indexOf(norm(h)); }), rows = x[0], mat = {}, uc = un.indexOf('item code'), um = un.indexOf('type of material');
    x[1].slice(1).forEach(function (r) { rows.push(from.map(function (k) { return k < 0 ? '' : r[k]; })); mat[r[uc]] = r[um]; });   // items with no type (Others) are in a file of their own
    var eh = x[2][0].map(norm), ec = eh.indexOf('item code'), em = eh.indexOf('type of material'); x[2].slice(1).forEach(function (r) { mat[r[ec]] = r[em]; });   // which category an EOL item came from
    var matOf = function (c) { return mat[c]; }, raw = rows.map(function (r) { return r.slice(1); }), hand = readItems(raw, matOf);   // without CAT, the site's own group
    WHY = W.ok === false && W.syncedAt ? 'Bookings are from the website stock of ' + when(W.syncedAt) + '.' : '';
    var show = function () { AT = at; PT = pt; $('when').textContent = 'Last sync ' + when(at); [].forEach.call(document.querySelectorAll('[data-dl]'), function (b) { b.disabled = false; }); $('smBox').classList.remove('ld'); $('pvP').classList.remove('ld'); pick(); };
    if (MODE === 'hand' && !ALL) { ALL = { hand: hand }; show(); }   // the default view does not wait for the bookings
    var w = await web; ALL = w ? three(raw, matOf, hand, w) : { hand: hand }; if (!w) { MODE = 'hand'; WHY = 'The bookings could not be loaded, so only In hand can be shown. Refresh the page to try again.'; } show();
  } catch (e) { if (first && !D) $('when').textContent = 'Could not load the stock data. Refresh the page to try again.'; }
}
function when(t) { var d = new Date(t); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }) + ', ' + d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }).toLowerCase(); }

/* ---- in hand, free to sell and both, all with the 3320 converter's counting ---- */
function three(raw, matOf, hand, web) {
  var low = raw[0].map(norm), c = low.indexOf('item code'), q = low.indexOf('total stock'), wh = web[0].map(norm), ws = wh.indexOf('sku'), wa = wh.indexOf('available_quantity'), av = {}, H = {}, F = {};
  if (ws < 0 || wa < 0) return { hand: hand };
  web.slice(1).forEach(function (r) { if (r[ws]) av[r[ws].trim()] = r[wa]; });
  var as = function (f) { return readItems(raw.map(function (r, i) { if (!i) return r; r = r.slice(); r[q] = f(r[c]); return r; }), matOf); };
  raw.slice(1).forEach(function (r) { var k = r[c], t = toNum(r[q]) || 0, a = av[k] == null || av[k] === '' ? null : Number(av[k]); H[k] = t; F[k] = a == null || !(a >= 0) ? t : a; });   // same rule as the other pages: not on the website, or below 0 there = the stock in hand
  var free = as(function (k) { return F[k]; }), any = as(function (k) { return H[k] || F[k] ? 1 : 0; }), Q = hand.Q, K = hand.head.indexOf('Item Code'), I = hand.head.indexOf('item'), less = {}, gone = [];
  free.head = free.head.slice(); free.head[Q] = 'Free to sell'; free.free = true; free.mhead = MHEAD.map(function (h) { return h === 'Total Stock' ? 'Free to sell' : h; });
  // both: every item with stock in hand or free, with its own "first of its model" mark for each
  var on = [{}, {}], sh = function (i) { return i > Q ? i + 2 : i; }, kept = any.kept.map(function (r) {
    var h = H[r[K]], f = F[r[K]], id = (r[hand.P] + '\u0001' + r[hand.T] + '\u0001' + r[I]).toLowerCase(), one = [h, f].map(function (v, i) { if (!v || on[i][id]) return 0; on[i][id] = 1; return 1; });
    return r.slice(0, Q).concat([h, Math.max(0, h - f), f], r.slice(Q + 1, -1), one);
  });
  var models = hand.models.map(function (m, i) {
    var f = free.models[i], b = Math.max(0, m[6] - f[6]); if (m[6] > 0 && f[6] <= 0) { gone.push([m[0], m[1], m[2], m[3], m[5], m[6], b, f[6]]); gone[gone.length - 1].g = m[4]; }
    return m.concat([b, f[6], f[7]]);
  });
  var rank = { Smartphones: 0, 'Feature phones': 1, Accessories: 2, Other: 3 }; gone.sort(function (a, b) { return rank[a.g] - rank[b.g] || b[5] - a[5]; });
  var both = { both: true, head: hand.head.slice(0, Q).concat(['In hand', 'Booked', 'Free to sell'], hand.head.slice(Q + 1), 'Models free'), O: sh(hand.O), P: sh(hand.P), T: sh(hand.T), Q: Q, kept: kept, models: models, freeModels: free.models,
    mhead: MHEAD.map(function (h) { return h === 'Total Stock' ? 'In hand' : h; }).concat(['Booked', 'Free to sell', 'Status after bookings']) };
  hand.booked = free.booked = both.booked = gone; return { hand: hand, free: free, both: both };
}
function pick() {   // draws everything for the choice at the top
  D = ALL[MODE]; var s = new Sheet(); if (D.both) summaryBoth(s, D); else summary(s, D.models, D.free); G = s.g;
  $('ssBox').className = 'm-' + MODE; if (LIST === 'booked' && !D.booked) LIST = 'items'; modes(); pivotDraw(); boxes(); list(); heights();
}
function modes() {
  var box = $('ssM'); box.textContent = '';
  MODES.forEach(function (m) { var on = m[0] === MODE, b = el('button', 'chip' + (on ? ' on' : ''), m[1]); b.type = 'button'; b.disabled = !ALL[m[0]]; b.setAttribute('aria-pressed', on); b.onclick = function () { if (MODE === m[0]) return; MODE = m[0]; pick(); }; box.append(b); });
  var d = $('ssDef'), same = MODE === DEF; d.disabled = same; d.textContent = same ? 'Opens with this' : 'Always open with this';
  var n = $('ssN'), L = D.booked, k = L ? L.length : 0, by = {}; n.textContent = ''; $('lsB').hidden = !L; if (L) $('lsB').textContent = 'Fully booked (' + fmt(k) + ')';
  var tx = { hand: 'Counts everything physically with us.', free: 'Counts only what is left after bookings.', both: 'In hand first, then what is left after bookings.' }[MODE];
  if (L && k) {
    L.forEach(function (r) { by[r.g] = (by[r.g] || 0) + 1; }); var w = [['Smartphones', 'smartphone'], ['Feature phones', 'feature phone']].filter(function (g) { return by[g[0]]; }).map(function (g) { return by[g[0]] + ' ' + g[1] + (by[g[0]] > 1 ? 's' : ''); }), rest = k - (by.Smartphones || 0) - (by['Feature phones'] || 0); if (rest) w.push(rest + ' other' + (rest > 1 ? 's' : ''));
    var one = k === 1; n.append(tx + ' ', el('b', '', fmt(k) + (one ? ' model is' : ' models are') + ' in stock but fully booked'), ' (' + w.join(', ') + '). ' + (MODE === 'hand' ? 'Free to sell would show ' + (one ? 'it' : 'them') + ' as out of stock.' : MODE === 'free' ? (one ? 'It counts' : 'They count') + ' as out of stock here.' : (one ? 'It is' : 'They are') + ' available in hand, but out of stock after bookings.') + ' ');
    var b = el('button', 'lnk', 'See which'); b.type = 'button'; b.onclick = function () { LIST = 'booked'; $('lsQ').value = ''; $('lsBox').scrollTop = 0; list(); $('lsP').scrollIntoView({ block: 'center', behavior: 'smooth' }); }; n.append(b);
  } else n.append(tx + (L ? ' No model is fully booked now.' : ''));
  if (WHY) n.append(' ' + WHY);
}
$('ssDef').onclick = function () { DEF = MODE; try { localStorage.setItem(MKEY, DEF); } catch (e) {} modes(); heights(); };

function heights() {   // remembered per screen width for the next visit (index.html sets them before the data is there)
  var s = $('ssH'); if (s) s.remove(); if (MODE !== DEF) return;
  try { var A = JSON.parse(localStorage.getItem('gwmSimpleH') || '{}'), o = {}; ['ssTop', 'prs', 'cats', 'eol', 'oth', 'pvP', 'smBox', 'brP'].forEach(function (k) { o[k] = $(k).offsetHeight; }); o.w = Math.floor($('prs').getBoundingClientRect().width); delete A[innerWidth]; var k = Object.keys(A); if (k.length > 7) delete A[k[0]]; A[innerWidth] = o; localStorage.setItem('gwmSimpleH', JSON.stringify(A)); } catch (e) {}
}

/* ---- pivot ---- */
function pivotDraw() {
  var prs = {}, types = {}; D.kept.forEach(function (r) { prs[r[D.P]] = 1; if (opt.priority == null || r[D.P].toLowerCase() === opt.priority.toLowerCase()) { types[r[D.T]] = 1; if (norm(r[D.T]) === EOLT && r[D.O] !== NOCAT) types[r[D.O]] = 1; } });
  var box = $('prs'); box.textContent = '';
  ['HP', 'MP', 'LP'].filter(function (p) { return prs[p]; }).map(function (p) { return [p, p]; }).concat([['All', null]]).forEach(function (c) { var b = el('button', 'chip' + (c[1] === opt.priority ? ' on' : ''), c[0]); b.type = 'button'; b.setAttribute('aria-pressed', c[1] === opt.priority); b.onclick = function () { opt.priority = c[1]; keep(); }; box.append(b); });
  var cats = $('cats'), off = opt.hide.map(norm); cats.textContent = '';
  Object.keys(types).sort(function (a, b) { return !a - !b || cmp(a, b); }).forEach(function (t) {
    var on = off.indexOf(norm(t)) < 0, l = el('label', 'cat' + (on ? ' on' : '')), c = el('input'); c.type = 'checkbox'; c.checked = on;
    c.onchange = function () { opt.hide = opt.hide.filter(function (x) { return norm(x) !== norm(t); }); if (!c.checked) opt.hide.push(t); keep(); }; l.append(c, t || '(blank)'); cats.append(l);
  });
  eolSwitch($('eol'), D, opt, keep); othersLine($('oth'), D, opt);
  var two = !!D.both, L = lines(), n = two ? 5 : 2, tot = sums(L, n), body = $('pvRows'), TH = $('pv').tHead, TF = $('pv').tFoot; body.textContent = TH.textContent = TF.textContent = '';
  if (two) TH.append(groups([['', 2], ['In hand', 2], ['Booked', 1, 'bk'], ['Free to sell', 2, 'fr']]));
  var ht = el('tr'); (two ? ['PRIORITY', 'TYPE OF MOBILE', 'Models', 'Stock', 'Stock', 'Models', 'Stock'] : ['PRIORITY', 'TYPE OF MOBILE', 'Count of Models', D.free ? 'Sum of Free to sell' : 'Sum of Total Stock']).forEach(function (h, i) { ht.append(el('th', two ? GC[i] : '', h)); }); TH.append(ht);
  var nums = function (tr, v) { v.forEach(function (x, i) { var e = el('td', two ? GC[i + 2] : '', two && i === 2 ? minus(x) : fmt(x)); tr.append(e); }); };
  L.forEach(function (r, i) {
    var tr = el('tr', i && L[i - 1][0] !== r[0] ? 'new' : ''); tr.append(el('td', 'pr', r[0] || '(blank)'), el('td', '', r[1] || '(blank)')); nums(tr, r.slice(2)); body.append(tr);
  });
  if (!L.length) { var tr = el('tr'), td = el('td', '', 'Tick at least one category above.'); td.colSpan = n + 2; tr.append(td); body.append(tr); }
  var ft = el('tr'), g = el('td', '', 'Grand Total'); g.colSpan = 2; ft.append(g); nums(ft, tot); TF.append(ft); ft.cells[1].id = 'pvM'; ft.cells[2].id = 'pvQ'; if (two) { ft.cells[4].id = 'pvM2'; ft.cells[5].id = 'pvQ2'; }
}
var GC = ['', '', '', '', 'bk', 'fr', 'fr last'];   // look of the columns when both are shown
function lines() { return D.both ? linesBoth(D, opt) : pivotLines(D, opt); }
function sums(L, n) { var t = []; for (var i = 0; i < n; i++) t.push(L.reduce(function (a, r) { return a + r[i + 2]; }, 0)); return t; }
function minus(v) { return v ? '\u2212' + fmt(v) : '0'; }
function groups(a) { var tr = el('tr', 'gh'); a.forEach(function (x) { var t = el('th', x[2] || '', x[0]); t.colSpan = x[1]; tr.append(t); }); return tr; }
function keep() { try { localStorage.setItem(KEY, JSON.stringify(opt)); } catch (e) {} pivotDraw(); heights(); }

/* ---- summary: drawn from the same grid that becomes the Summary sheet ---- */
function part(c0, c1) { return G.map(function (r) { var o = []; for (var c = c0; c <= c1; c++) o.push(r && r[c] ? r[c].v : null); return o; }); }
function boxes() {
  if (D.both) return boxesBoth();
  var a = $('smA'), b = $('smB'), cur = null; a.textContent = b.textContent = '';
  part(0, 1).forEach(function (r) {
    if (r[0] == null) return;
    if (typeof r[1] !== 'number') { cur = el('table', 'bx'); var h = el('caption', '', r[0]); cur.append(h); a.append(cur); return; }
    var tr = el('tr', /%|\*/.test(r[0]) ? 'pc' : ''); tr.append(el('td', '', r[0]), el('td', '', /%|\*/.test(r[0]) ? r[1].toFixed(2) : val(r[1]))); cur.append(tr);
  });
  var tb = null, skip = 0, start = function (title, head) { var w = el('div', 'bt'), h = el('div', 'bh'), s = el('span', 'dl'), k = b.children.length; tb = el('table');
    [['xlsx', 'Excel'], ['csv', 'CSV']].forEach(function (x) { var y = el('button', 'btn2', x[1]); y.type = 'button'; y.setAttribute('data-dl', 'brands' + k); y.setAttribute('data-k', x[0]); y.setAttribute('aria-label', title + ' ' + x[1]); s.append(y); });
    h.append(el('h4', '', title), s); w.append(h, tb); b.append(w); var tr = el('tr'); head.forEach(function (x) { tr.append(el('th', '', x)); }); tb.append(el('thead')); tb.tHead.append(tr); tb.append(el('tbody')); };
  var line = function (r) { var tr = el('tr', /total$/i.test(r[0]) ? 'tot' : ''); r.forEach(function (x, i) { tr.append(el('td', '', i > 3 ? x.toFixed(2) : val(x))); }); tb.tBodies[0].append(tr); };
  var g = part(3, 8); g.forEach(function (r, i) { if (skip) { skip = 0; return; } if (r[0] == null) return; if (/Summary$/.test(r[0]) && r[1] === 'Status') { start(r[0], g[i + 1]); skip = 1; } else line(r); });
  var k = part(10, 13); start('HP accessories', k[0]); for (var i = 1; i < k.length && k[i][0] != null; i++) { line(k[i]); if (k[i][0] === 'TOTAL') break; }
}

function head4(title, k) {   // title and its two download buttons
  var h = el('div', 'bh'), s = el('span', 'dl'); [['xlsx', 'Excel'], ['csv', 'CSV']].forEach(function (x) { var y = el('button', 'btn2', x[1]); y.type = 'button'; y.setAttribute('data-dl', 'brands' + k); y.setAttribute('data-k', x[0]); y.setAttribute('aria-label', title + ' ' + x[1]); s.append(y); });
  h.append(el('h4', '', title), s); return h;
}
function boxesBoth() {   // in hand, then what is left after bookings; a figure that changes is coloured
  var a = $('smA'), b = $('smB'), cur = null; a.textContent = b.textContent = '';
  part(0, 2).forEach(function (r) {
    if (r[0] == null) return;
    if (typeof r[1] !== 'number') { cur = el('table', 'bx'); cur.append(el('caption', '', r[0])); var h = el('tr', 'bxh'); ['', r[1], r[2]].forEach(function (t) { h.append(el('th', '', t)); }); cur.append(el('thead'), el('tbody')); cur.tHead.append(h); a.append(cur); return; }
    var p = /%|\*/.test(r[0]), f = function (v) { return p ? v.toFixed(2) : val(v); }, tr = el('tr', p ? 'pc' : ''); tr.append(el('td', '', r[0]), el('td', '', f(r[1])), el('td', f(r[1]) !== f(r[2]) ? 'bk' : '', f(r[2]))); cur.tBodies[0].append(tr);
  });
  [0, 1, 2].forEach(function (k) {
    var g = brandTable(G, k, true).g.map(function (r) { return r.map(function (c) { return c.v; }); }), pct = k < 2, w = el('div', 'bt'), t = el('table'), h = el('tr'); w.append(head4(pct ? g[0][0] : 'HP accessories', k), t); b.append(w); t.append(el('thead'), el('tbody'));
    var cls = ['', '', '', 'bk', 'fr', 'fr last', '', 'pc2', 'pc2'];
    t.tHead.append(groups([['', 1], ['In hand', 2], ['', 1], ['Free to sell', 2, 'fr'], ['', 1]].concat(pct ? [['Aval %', 2, 'pc2']] : [])), h);
    [pct ? 'BRAND' : 'Brand', 'Aval', 'Unaval', 'All booked', 'Aval', 'Unaval', pct ? 'Grand Total' : 'Total', 'In hand', 'Free'].slice(0, pct ? 9 : 7).forEach(function (x, i) { h.append(el('th', cls[i], x)); });
    g.slice(pct ? 2 : 1).forEach(function (r) { var tr = el('tr', /total$/i.test(r[0]) ? 'tot' : ''); r.forEach(function (x, i) { tr.append(el('td', cls[i] + (i === 3 && !x ? ' z' : ''), i === 3 ? minus(x) : i > 6 ? x.toFixed(2) : val(x))); }); t.tBodies[0].append(tr); });
  });
}

/* ---- lists ---- */
function table() {   // on the page the name and the stock come first; the downloads keep the order of the 3320
  if (LIST === 'booked') { var o = [3, 5, 6, 7, 0, 2, 1]; return { head: o.map(function (k) { return BHEAD[k]; }), rows: D.booked.map(function (r) { return o.map(function (k) { return r[k]; }); }) }; }
  var it = LIST === 'items', head = it ? D.head : D.mhead || MHEAD, st = D.both ? ['In hand', 'Booked', 'Free to sell'] : D.free ? ['Free to sell'] : ['Total Stock'], ix = (it ? ['Item Code'].concat(st, ['Item Name', 'TYPE OF MOBILE', 'BRAND', 'PRIORITY', 'MODEL', 'COLOUR']) : ['Model', 'Items'].concat(st, 'Status', D.both ? 'Status after bookings' : [], ['TYPE OF MOBILE', 'BRAND', 'PRIORITY'])).map(function (h) { return head.indexOf(h); });
  return { head: ix.map(function (k) { return head[k]; }), rows: (it ? D.kept : D.models).map(function (r) { return ix.map(function (k) { return r[k]; }); }) };
}
function list() {
  var t = table(), w = norm($('lsQ').value).split(' ').filter(Boolean), hit = w.length ? t.rows.filter(function (r) { var s = norm(r.join(' ')); return w.every(function (x) { return s.indexOf(x) >= 0; }); }) : t.rows;
  [].forEach.call(document.querySelectorAll('#lsTabs button'), function (b) { var on = b.getAttribute('data-l') === LIST; b.className = 'chip' + (on ? ' on' : ''); b.setAttribute('aria-pressed', on); });
  var num = t.head.map(function (h) { return /^(total stock|items|in hand|booked|free to sell)$/i.test(h); }), tr = el('tr'), T = $('lsT'); T.className = LIST === 'booked' ? 'bl' : ''; t.head.forEach(function (h, i) { tr.append(el('th', num[i] ? 'n' : '', h)); });
  T.tHead.textContent = ''; T.tHead.append(tr); var body = T.tBodies[0]; body.textContent = '';
  hit.slice(0, LMAX).forEach(function (r) { var x = el('tr'); r.forEach(function (v, i) { x.append(el('td', num[i] ? 'n' : '', val(v))); }); body.append(x); });
  $('lsN').textContent = hit.length > LMAX ? 'First ' + LMAX + ' of ' + fmt(hit.length) + '. Search looks through all of them, and the download has all.' : hit.length ? fmt(hit.length) + (LIST === 'items' ? ' item' : LIST === 'booked' ? ' model' : ' row') + (hit.length > 1 ? 's' : '') + (LIST === 'booked' ? ' in stock, every piece booked' : '') : 'Nothing found.';
}

/* ---- downloads ---- */
function csv(rows) { return rows.map(function (r) { return r.map(function (v) { v = v == null ? '' : typeof v === 'number' && v % 1 ? String(Math.round(v * 100) / 100) : String(v); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n') + '\r\n'; }
function rowsOf(what) {
  if (what === 'pivot') { var L = lines(); return [['PRIORITY', 'TYPE OF MOBILE'].concat(D.both ? ['Models in hand', 'Stock in hand', 'Pieces booked', 'Models free to sell', 'Stock free to sell'] : ['Count of Models', D.free ? 'Sum of Free to sell' : 'Sum of Total Stock'])].concat(L.map(function (r) { return [r[0] || '(blank)', r[1] || '(blank)'].concat(r.slice(2)); }), [['Grand Total', ''].concat(sums(L, D.both ? 5 : 2))]); }
  if (/^brands/.test(what)) return (what === 'brands' ? [0, 1, 2] : [+what.slice(6)]).reduce(function (a, k) { return a.concat(a.length ? [[]] : [], brandTable(G, k, D.both).g.map(function (r) { return r.map(function (c) { return c.v; }); })); }, []);
  if (what === 'summary') return (D.both ? [part(0, 2), part(4, 12), part(14, 20)] : [part(0, 1), part(3, 8), part(10, 13)]).map(function (p, i) { if (i === 2) { var e = p.findIndex(function (r) { return r[0] === 'TOTAL'; }); p = p.slice(0, e + 1); } while (p.length && p[p.length - 1][0] == null) p.pop(); return p; }).reduce(function (a, p) { return a.concat(a.length ? [[]] : [], p); }, []);
  var t = what === 'items' ? { head: D.head, rows: D.kept } : what === 'booked' ? { head: BHEAD, rows: D.booked } : { head: D.mhead || MHEAD, rows: D.models }; return [t.head].concat(t.rows);
}
var NAME = { '': '', pivot: ' - Pivot', summary: ' - Summary', brands: ' - By brand', brands0: ' - Smartphone brands', brands1: ' - Feature phone brands', brands2: ' - HP accessories brands', items: ' - Items with stock', models: ' - Model list', booked: ' - Fully booked' };
async function dl(what, kind, b) {
  if (busy || !D) return; if ((what === 'pivot' || !what) && !lines().length) { $('cats').scrollIntoView({ block: 'center' }); return; }
  busy = true; b.disabled = true;
  try {
    var p = new Date(+new Date(AT) + 330 * 60000).toISOString(), name = 'Simple stock report ' + p.slice(0, 10) + ' ' + p.slice(11, 16).replace(':', '') + NAME[what] + (what === 'booked' ? '' : { hand: '', free: ' - Free to sell', both: ' - In hand and free to sell' }[MODE]);   // the sync's time in India
    if (kind === 'xlsx') saveBlob(await zip(buildFiles(D, { priority: opt.priority, hide: opt.hide, eolAll: opt.eolAll, side: true, only: what })), name + '.xlsx');
    else saveBlob(new Blob(['\uFEFF' + csv(what ? rowsOf(what) : [].concat([['PIVOT']], rowsOf('pivot'), [[], ['SUMMARY']], rowsOf('summary'), [[], ['ITEMS WITH STOCK']], rowsOf('items'), [[], ['MODEL LIST']], rowsOf('models'), MODE === 'hand' ? [] : [[], ['FULLY BOOKED']].concat(rowsOf('booked'))))], { type: 'text/csv;charset=utf-8' }), name + '.csv');
  } finally { busy = false; b.disabled = false; }
}
document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-dl]'); if (b) { var w = b.getAttribute('data-dl'); dl(w === 'list' ? LIST : w, b.getAttribute('data-k'), b); } });
$('lsTabs').onclick = function (e) { var b = e.target.closest('button'); if (!b || !D) return; LIST = b.getAttribute('data-l'); $('lsBox').scrollTop = 0; list(); };
var wait; $('lsQ').oninput = function () { clearTimeout(wait); wait = setTimeout(function () { if (D) { $('lsBox').scrollTop = 0; list(); } }, 120); };
load(true); setInterval(function () { if (!document.hidden) load(); }, 300000); document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); });
})();
