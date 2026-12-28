'use strict';
/* Simple stock report: the 3320 converter's counting (../itemlist/convert.js) on the synced 3320. Prices are not in the synced data, so they are not here either. */
(function () {
var KEY = 'gwmSimple', opt = choices(KEY), D = null, AT = '', G = null, LIST = 'items', busy = false, LMAX = 200;
var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
var val = function (v) { return typeof v !== 'number' ? v == null ? '' : v : v % 1 ? v.toFixed(2) : v.toLocaleString('en-IN'); };

/* ---- the synced data ---- */
async function get(f, o) { var r = await fetch('../data/' + f, o); if (!r.ok) throw new Error(f); return r; }
async function load(first) {
  try {
    var s = (await (await get('last-sync.json', { cache: 'no-cache' })).json()).items, at = s.syncedAt; if (at === AT) return;
    var q = '?t=' + encodeURIComponent(at), x = await Promise.all(['overview.csv', 'item-list-unc.csv', 'item-list-eol.csv'].map(async function (f) { return parseText(await (await get(f + q)).text()); }));
    var head = x[0][0], un = x[1][0].map(norm), from = head.map(function (h) { return un.indexOf(norm(h)); }), rows = x[0], mat = {}, uc = un.indexOf('item code'), um = un.indexOf('type of material');
    x[1].slice(1).forEach(function (r) { rows.push(from.map(function (k) { return k < 0 ? '' : r[k]; })); mat[r[uc]] = r[um]; });   // items with no type (Others) are in a file of their own
    var eh = x[2][0].map(norm), ec = eh.indexOf('item code'), em = eh.indexOf('type of material'); x[2].slice(1).forEach(function (r) { mat[r[ec]] = r[em]; });   // which category an EOL item came from
    D = readItems(rows.map(function (r) { return r.slice(1); }), function (c) { return mat[c]; });   // without CAT, the site's own group
    AT = at; var sh = new Sheet(); summary(sh, D.models); G = sh.g;
    var d = new Date(at); $('when').textContent = 'Last sync ' + d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }) + ', ' + d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }).toLowerCase();
    [].forEach.call(document.querySelectorAll('[data-dl]'), function (b) { b.disabled = false; }); $('smBox').classList.remove('ld'); $('pvP').classList.remove('ld');
    pivotDraw(); boxes(); list(); heights();
  } catch (e) { if (first) $('when').textContent = 'Could not load the stock data. Refresh the page to try again.'; }
}

function heights() {   // remembered per screen width for the next visit (index.html sets them before the data is there)
  var s = $('ssH'); if (s) s.remove();
  try { var A = JSON.parse(localStorage.getItem('gwmSimpleH') || '{}'), o = {}; ['prs', 'cats', 'eol', 'oth', 'pvP', 'smBox', 'brP'].forEach(function (k) { o[k] = $(k).offsetHeight; }); o.w = Math.floor($('prs').getBoundingClientRect().width); delete A[innerWidth]; var k = Object.keys(A); if (k.length > 7) delete A[k[0]]; A[innerWidth] = o; localStorage.setItem('gwmSimpleH', JSON.stringify(A)); } catch (e) {}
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
  var L = pivotLines(D, opt), body = $('pvRows'), m = 0, q = 0; body.textContent = '';
  L.forEach(function (r, i) {
    var tr = el('tr', i && L[i - 1][0] !== r[0] ? 'new' : ''); tr.append(el('td', 'pr', r[0] || '(blank)'), el('td', '', r[1] || '(blank)'), el('td', '', fmt(r[2])), el('td', '', fmt(r[3]))); body.append(tr); m += r[2]; q += r[3];
  });
  if (!L.length) { var tr = el('tr'), td = el('td', '', 'Tick at least one category above.'); td.colSpan = 4; tr.append(td); body.append(tr); }
  $('pvM').textContent = fmt(m); $('pvQ').textContent = fmt(q);
}
function keep() { try { localStorage.setItem(KEY, JSON.stringify(opt)); } catch (e) {} pivotDraw(); heights(); }

/* ---- summary: drawn from the same grid that becomes the Summary sheet ---- */
function part(c0, c1) { return G.map(function (r) { var o = []; for (var c = c0; c <= c1; c++) o.push(r && r[c] ? r[c].v : null); return o; }); }
function boxes() {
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

/* ---- lists ---- */
function table() {   // on the page the name and the stock come first; the downloads keep the order of the 3320
  var it = LIST === 'items', head = it ? D.head : MHEAD, ix = (it ? ['Item Code', 'Total Stock', 'Item Name', 'TYPE OF MOBILE', 'BRAND', 'PRIORITY', 'MODEL', 'COLOUR'] : ['Model', 'Total Stock', 'Status', 'TYPE OF MOBILE', 'BRAND', 'PRIORITY', 'Items']).map(function (h) { return head.indexOf(h); });
  return { head: ix.map(function (k) { return head[k]; }), rows: (it ? D.kept : D.models).map(function (r) { return ix.map(function (k) { return r[k]; }); }) };
}
function list() {
  var t = table(), w = norm($('lsQ').value).split(' ').filter(Boolean), hit = w.length ? t.rows.filter(function (r) { var s = norm(r.join(' ')); return w.every(function (x) { return s.indexOf(x) >= 0; }); }) : t.rows;
  [].forEach.call(document.querySelectorAll('#lsTabs button'), function (b) { var on = b.getAttribute('data-l') === LIST; b.className = 'chip' + (on ? ' on' : ''); b.setAttribute('aria-pressed', on); });
  var num = t.head.map(function (h) { return /^(total stock|items)$/i.test(h); }), tr = el('tr'), T = $('lsT'); t.head.forEach(function (h, i) { tr.append(el('th', num[i] ? 'n' : '', h)); });
  T.tHead.textContent = ''; T.tHead.append(tr); var body = T.tBodies[0]; body.textContent = '';
  hit.slice(0, LMAX).forEach(function (r) { var x = el('tr'); r.forEach(function (v, i) { x.append(el('td', num[i] ? 'n' : '', val(v))); }); body.append(x); });
  $('lsN').textContent = hit.length > LMAX ? 'First ' + LMAX + ' of ' + fmt(hit.length) + '. Search looks through all of them, and the download has all.' : hit.length ? fmt(hit.length) + (LIST === 'items' ? ' items' : ' rows') : 'Nothing found.';
}

/* ---- downloads ---- */
function csv(rows) { return rows.map(function (r) { return r.map(function (v) { v = v == null ? '' : typeof v === 'number' && v % 1 ? String(Math.round(v * 100) / 100) : String(v); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n') + '\r\n'; }
function rowsOf(what) {
  if (what === 'pivot') { var m = 0, q = 0, L = pivotLines(D, opt); L.forEach(function (r) { m += r[2]; q += r[3]; }); return [['PRIORITY', 'TYPE OF MOBILE', 'Count of Models', 'Sum of Total Stock']].concat(L.map(function (r) { return [r[0] || '(blank)', r[1] || '(blank)', r[2], r[3]]; }), [['Grand Total', '', m, q]]); }
  if (/^brands/.test(what)) return (what === 'brands' ? [0, 1, 2] : [+what.slice(6)]).reduce(function (a, k) { return a.concat(a.length ? [[]] : [], brandTable(G, k).g.map(function (r) { return r.map(function (c) { return c.v; }); })); }, []);
  if (what === 'summary') return [part(0, 1), part(3, 8), part(10, 13)].map(function (p, i) { if (i === 2) { var e = p.findIndex(function (r) { return r[0] === 'TOTAL'; }); p = p.slice(0, e + 1); } while (p.length && p[p.length - 1][0] == null) p.pop(); return p; }).reduce(function (a, p) { return a.concat(a.length ? [[]] : [], p); }, []);
  var t = what === 'items' ? { head: D.head, rows: D.kept } : { head: MHEAD, rows: D.models }; return [t.head].concat(t.rows);
}
var NAME = { '': '', pivot: ' - Pivot', summary: ' - Summary', brands: ' - By brand', brands0: ' - Smartphone brands', brands1: ' - Feature phone brands', brands2: ' - HP accessories brands', items: ' - Items with stock', models: ' - Model list' };
async function dl(what, kind, b) {
  if (busy || !D) return; if ((what === 'pivot' || !what) && !pivotLines(D, opt).length) { $('cats').scrollIntoView({ block: 'center' }); return; }
  busy = true; b.disabled = true;
  try {
    var p = new Date(+new Date(AT) + 330 * 60000).toISOString(), name = 'Simple stock report ' + p.slice(0, 10) + ' ' + p.slice(11, 16).replace(':', '') + NAME[what];   // the sync's time in India
    if (kind === 'xlsx') saveBlob(await zip(buildFiles(D, { priority: opt.priority, hide: opt.hide, eolAll: opt.eolAll, side: true, only: what })), name + '.xlsx');
    else saveBlob(new Blob(['\uFEFF' + csv(what ? rowsOf(what) : [].concat([['PIVOT']], rowsOf('pivot'), [[], ['SUMMARY']], rowsOf('summary'), [[], ['ITEMS WITH STOCK']], rowsOf('items'), [[], ['MODEL LIST']], rowsOf('models')))], { type: 'text/csv;charset=utf-8' }), name + '.csv');
  } finally { busy = false; b.disabled = false; }
}
document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-dl]'); if (b) { var w = b.getAttribute('data-dl'); dl(w === 'list' ? LIST : w, b.getAttribute('data-k'), b); } });
$('lsTabs').onclick = function (e) { var b = e.target.closest('button'); if (!b || !D) return; LIST = b.getAttribute('data-l'); $('lsBox').scrollTop = 0; list(); };
var wait; $('lsQ').oninput = function () { clearTimeout(wait); wait = setTimeout(function () { if (D) { $('lsBox').scrollTop = 0; list(); } }, 120); };
load(true); setInterval(function () { if (!document.hidden) load(); }, 300000); document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); });
})();
