'use strict';
/* GoWelMart 3320 converter: reads a 3320, counts it and writes the Excel file, all in this browser tab.
   The Simple stock report page (simple/) uses the same counting and the same Excel writer with the synced 3320. */

/* ---------- reading the 3320 ---------- */
var STD = ['S.No','BUSINESS TYPE','PRIORITY','BRAND','TYPE OF MOBILE','MODEL','COLOUR','SPECIFICATION','TYPE OF MATERIAL','Item Code','Item Name','Total Stock','Purchase Price','Selling','Product Type','MRP','Landing Cost','Activity Status','GST %','HSN_SAC Code'];
var NEED = ['PRIORITY','BRAND','TYPE OF MOBILE','MODEL','Item Name','Total Stock'];
var HIDE = ['M-Smartphone', 'M-Feature phone', 'M-TABS', 'FACTORY PRICE', 'Others'];   // left out of the pivot until ticked
/* EOL items all have the type EOL MODELS. Which category they came from is read from TYPE OF MATERIAL: the type that material has on the items still sold. */
var EOLT = 'eol models', NOCAT = 'EOL without category', OTHERS = 'Others';   // Others = no TYPE OF MOBILE and no TYPE OF MATERIAL in GoAct
var FROM = {
  'M-Smartphone': 'M-SMARTPHONE', 'M-Feature phone': 'M-FEATUREPHONE', 'M-TABS': 'M-TABS', 'A-Battery': 'A-BATTERY',
  'A-STORAGE': 'A-MEMORYCARD|A-CAMERA MEMORYCARD|A-PENDRIVE|A-OTG PENDRIVE',
  'A-Accessories': 'A-ADAPTER|A-AIRPOD|A-AUDIO JACK|A-AUX CABLE|A-BOOMHEADSET|A-CAR CHARGER|A-CHARGER|A-DATACABLE|A-EARPHONE|A-NECKBAND|A-OTG CABLE|A-OTG CONNECTOR|A-POWERBANK|A-POWERBANK CABLE|A-SMARTBAND|A-SMARTWATCH|A-SPEAKER',
  'A-IT UTILITIES': 'A-BLUETOOTH RECEIVER|A-CABLE|A-CARDREADER|A-CASE|A-COOLING PAD|A-DONGLE|A-ETHERNETCONECTOR|A-GPS TRACKER|A-HDMI CABLE|A-HUB|A-KEYBOARD|A-LAP CABLE|A-LAPTOP STAND|A-MICROPHONE|A-MONITOR|A-MOUSE|A-MOUSEPAD|A-RACK|A-TONER|A-WEB CAM|A-WIFI RECEIVER|A-WIRED COMBO|A-WIRELESS COMBO|O-JOYSTICK|PRINTER CABLE',
  'A-Mobile utilities': 'A-AIRPODS CASE|A-BACKCASE|A-BUBBLE REMOVER|A-CAMERA TEMPER|A-FINGER SLEVES|A-IPA|A-MOBILE HOLDER|A-POP SOCKET|A-POUCH|A-SIM EJECTOR|A-SKIN|A-STYLUSPEN|A-TEMPER|A-TOOLS|A-TRIPOD|A-TRIPOD CLIP|A-WATCH CABLE|O-STAND|O-STICK',
  'A-Spares': 'A-BACK DOOR|A-BACK PANEL|A-BODY|A-CAMERA LENS|A-FINGER STRIP|A-FRAME|A-INNER STRIP|A-LCD COMBO|A-OLED COMBO|A-OUTER KEY|A-RINGER|A-SPARES|A-STRIP|A-SUBBOARD|A-TRAY',
  'O-Electronics': 'O-ACTION CAMERA|O-CAMERA|O-DRONE|O-FAN|O-LIGHT|O-MACHINE|O-MEGAPHONE|O-SMPS|O-SOCKETS|O-TOOL KIT|O-UV LAMP',
  'O-Home appliances': 'O-BOX|O-HOMETHEATRE|O-INDUCTION STOVE|O-REMOTE', 'O-Personal care': 'O-HAIR STRAIGHTENER|O-RAINSAFETY|O-TOOTHBRUSH|O-TRIMMER', 'O-Televisions': 'O-TV'
}, OFMAT = {};
Object.keys(FROM).forEach(function (t) { FROM[t].split('|').forEach(function (m) { OFMAT[m.toLowerCase()] = t; }); });
var norm = function (s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase(); };

function parseText(text) {                       // CSV file, or cells pasted from Excel (tabs)
  text = text.replace(/^\uFEFF/, '');
  var tabs = text.slice(0, 5000).split('\t').length, commas = text.slice(0, 5000).split(',').length;
  var sep = tabs > commas ? '\t' : ',', rows = [], row = [], i = 0, n = text.length;
  while (i < n) {
    var cell = '';
    if (text[i] === '"') {
      i++;
      for (;;) {
        var q = text.indexOf('"', i);
        if (q < 0) { cell += text.slice(i); i = n; break; }
        cell += text.slice(i, q); i = q + 1;
        if (text[i] === '"') { cell += '"'; i++; } else break;
      }
    }
    var st = i;
    while (i < n && text[i] !== sep && text[i] !== '\n' && text[i] !== '\r') i++;
    row.push(cell + text.slice(st, i));
    if (i < n && text[i] === sep) { i++; if (i >= n) row.push(''); continue; }
    if (text[i] === '\r' && text[i + 1] === '\n') i++;
    i++; rows.push(row); row = [];
  }
  if (row.length) rows.push(row);
  return rows;
}

function toNum(s) {                              // "1,100.00" -> 1100, anything else -> null
  s = String(s).trim();
  return /^-?(\d[\d,]*)?(\.\d+)?$/.test(s) && /\d/.test(s) ? Number(s.replace(/,/g, '')) : null;
}

/* matOf(row) = TYPE OF MATERIAL, only for a list that has no such column.
   Returns { head, rows (every item), kept (stock not 0, with item + Models), models (one row per model) } */
function readItems(raw, matOf) {
  var h = -1, i, need = NEED.map(norm);
  for (i = 0; i < Math.min(raw.length, 30); i++) {
    var low = raw[i].map(norm);
    if (low.indexOf('total stock') >= 0 && low.indexOf('item name') >= 0) { h = i; break; }
  }
  var head;
  if (h >= 0) head = raw[h].map(function (c) { return String(c == null ? '' : c).replace(/\s+/g, ' ').trim(); });
  else if (raw.length && raw[0].length === STD.length && toNum(raw[0][0]) != null && toNum(raw[0][11]) != null) head = STD.slice(); // pasted without the headings
  else throw new Error('This does not look like the 3320 Item List. I could not find the heading row with "Item Name" and "Total Stock".');
  var lows = head.map(norm), missing = NEED.filter(function (c, k) { return lows.indexOf(need[k]) < 0; });
  if (missing.length) throw new Error('This 3320 is missing the column' + (missing.length > 1 ? 's ' : ' ') + missing.join(', ') + '.');

  // keep named columns only, once each; our own two columns are made fresh
  var use = [], seen = { item: 1, models: 1, 'original category': 1 };
  lows.forEach(function (n, k) { if (n && !seen[n]) { seen[n] = 1; use.push(k); } });
  head = use.map(function (k) { return head[k]; });
  var at = {}; head.forEach(function (c, k) { at[norm(c)] = k; });
  var P = at['priority'], B = at['brand'], T = at['type of mobile'], M = at['model'], N = at['item name'], Q = at['total stock'], W = at['type of material'];
  var orig = function (r) { return norm(r[T]) !== EOLT ? r[T] : OFMAT[norm(W != null ? r[W] : matOf ? matOf(r[at['item code']]) : '')] || NOCAT; };

  var rows = [], badStock = 0;
  for (i = h + 1; i < raw.length; i++) {
    var r = use.map(function (k) { return String(raw[i][k] == null ? '' : raw[i][k]).replace(/[\u0000-\u001F\uFFFE\uFFFF]+/g, ' ').trim(); });
    if (!r[N] && !r[M]) continue;                // the blank row under the headings
    var q = r[Q] === '' ? 0 : toNum(r[Q]);
    if (q == null) { badStock++; q = 0; }
    r[Q] = q; rows.push(r);
    if (!r[T] && !(W != null ? r[W] : matOf ? matOf(r[at['item code']]) : '')) r[T] = OTHERS;
  }
  if (!rows.length) throw new Error('The headings are there but no items were found under them.');

  // Same text in capital or small letters is one value, as in Excel
  [P, B, T].forEach(function (c) {
    var first = {}; rows.forEach(function (r) { var k = r[c].toLowerCase(); r[c] = first[k] || (first[k] = r[c]); });
  });

  // 1. In-stock items. item = MODEL, or Item Name when MODEL is empty. Models = 1 on the first row of each PRIORITY + TYPE + item.
  var once = {}, kept = [];
  rows.forEach(function (r) {
    if (!r[Q]) return;
    var item = r[M] || r[N], key = (r[P] + '\u0001' + r[T] + '\u0001' + item).toLowerCase();
    kept.push(r.concat([orig(r), item, once[key] ? 0 : 1])); once[key] = 1;
  });

  // 2. One row per thing the Summary counts, 0 stock included. Same counting as the daily summary sheet:
  //    smartphone = Item Name up to its first bracket, feature phone and accessory = model (colours together), the rest = every item code.
  var rank = { HP: 3, MP: 2, LP: 1 }, by = {}, models = [], K = at['item code'];
  rows.forEach(function (r) {
    var t = r[T].toUpperCase(), name = r[M] || r[N], id;
    if (!t || t === 'EOL MODELS' || t === 'FP STOCK' || t === 'OTHERS') return;
    if (t === 'M-SMARTPHONE') id = name = upToBracket(r[N] || r[M]);
    else if (t === 'M-FEATURE PHONE' || t === 'A-ACCESSORIES') id = name;
    else { name = r[N] || r[M]; id = K != null && r[K] ? r[K] : name; }
    var key = (t + '\u0001' + id).toLowerCase(), m = by[key];
    if (!m) { m = by[key] = { type: r[T], pr: '', brand: '', model: name, q: 0, n: 0 }; models.push(m); }
    if ((rank[r[P].toUpperCase()] || 0) > (rank[m.pr.toUpperCase()] || 0) || !m.pr) m.pr = r[P];
    if (!m.brand) m.brand = r[B];
    m.q += r[Q]; m.n++;
  });
  models.sort(function (a, b) { return cmp(a.type, b.type) || cmp(a.brand, b.brand) || cmp(a.model, b.model); });
  var mrows = models.map(function (m) {
    return [m.type, m.pr || '(none)', m.brand || '(no brand)', m.model, groupOf(m.type), m.n, m.q, m.q > 0 ? 'Aval' : 'Unaval'];
  });
  return { head: head.concat(['Original category', 'item', 'Models']), O: head.length, total: rows.length, kept: kept, models: mrows, badStock: badStock, P: P, T: T, Q: Q };
}
function upToBracket(s) {                       // "--OPPO A6 5G(4/128)BLUE-FR" -> "OPPO A6 5G(4/128)"
  s = s.replace(/^-+/, '').replace(/\s+/g, ' ').trim().toUpperCase();
  var a = s.indexOf('('), b = s.indexOf(')', a); return a >= 0 && b > 0 ? s.slice(0, b + 1) : s;
}
function groupOf(t) {
  var u = t.toUpperCase();
  return u === 'M-SMARTPHONE' ? 'Smartphones' : u === 'M-FEATURE PHONE' ? 'Feature phones' : /^[AO]-/.test(u) ? 'Accessories' : 'Other';
}
var coll = new Intl.Collator('en', { sensitivity: 'base' });
function cmp(a, b) { return coll.compare(a, b); }

/* ---------- small xlsx writer ---------- */
var X = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
var XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
var NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
var REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
function col(c) { var s = ''; for (c++; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + (c - 1) % 26) + s; return s; }

function Strings() { this.map = new Map(); this.n = 0; }
Strings.prototype.id = function (s) { this.n++; var i = this.map.get(s); if (i == null) { i = this.map.size; this.map.set(s, i); } return i; };
Strings.prototype.xml = function () {
  var o = []; this.map.forEach(function (i, s) { o.push('<si><t xml:space="preserve">' + X(s) + '</t></si>'); });
  return XML + '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="' + this.n + '" uniqueCount="' + this.map.size + '">' + o.join('') + '</sst>';
};

/* A sheet is a sparse grid: cell = { v, s (style), f (formula) } */
function Sheet() { this.g = []; this.maxC = 0; }
Sheet.prototype.set = function (r, c, v, s, f) { (this.g[r] || (this.g[r] = []))[c] = { v: v, s: s || 0, f: f }; if (c > this.maxC) this.maxC = c; };
Sheet.prototype.xml = function (sst, o) {
  var out = [], g = this.g;
  for (var r = 0; r < g.length; r++) {
    if (!g[r]) continue;
    var cs = '';
    for (var c = 0; c < g[r].length; c++) {
      var x = g[r][c]; if (!x) continue;
      var a = '<c r="' + col(c) + (r + 1) + '"' + (x.s ? ' s="' + x.s + '"' : '');
      if (x.v === '' || x.v == null) cs += x.s ? a + '/>' : '';
      else if (typeof x.v === 'number') cs += a + '>' + (x.f ? '<f>' + X(x.f) + '</f>' : '') + '<v>' + x.v + '</v></c>';
      else cs += a + ' t="s"><v>' + sst.id(x.v) + '</v></c>';
    }
    if (cs) out.push('<row r="' + (r + 1) + '">' + cs + '</row>');
  }
  var view = '<sheetView workbookViewId="0"' + (o.active ? ' tabSelected="1"' : '') + (o.freeze ? '><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft"/></sheetView>' : '/>');
  return XML + '<worksheet ' + NS + '>' + (o.tab ? '<sheetPr><tabColor rgb="FF' + o.tab + '"/></sheetPr>' : '') +
    '<dimension ref="A1:' + col(this.maxC) + g.length + '"/><sheetViews>' + view + '</sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>' +
    o.widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') +
    '</cols><sheetData>' + out.join('') + '</sheetData>' + (o.filter ? '<autoFilter ref="' + o.filter + '"/>' : '') +
    (o.merges ? '<mergeCells count="' + o.merges.length + '">' + o.merges.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells>' : '') +
    '<pageMargins left="0.5" right="0.5" top="0.5" bottom="0.5" header="0.3" footer="0.3"/></worksheet>';
};

/* Cell styles, by name */
var ST = { head: 1, box: 2, boxC: 3, box2: 4, navy: 5, thin: 6, green: 7, orange: 8, grey: 9, greyC: 10, note: 11, title: 12, dec: 13, thinC: 14 };
function stylesXml() {
  var f = function (x) { return '<font>' + x + '<name val="Calibri"/><family val="2"/></font>'; }, fill = function (c) { return '<fill><patternFill patternType="solid"><fgColor rgb="FF' + c + '"/><bgColor indexed="64"/></patternFill></fill>'; };
  var side = function (c) { return ['left', 'right', 'top', 'bottom'].map(function (s) { return '<' + s + ' style="thin"><color rgb="FF' + c + '"/></' + s + '>'; }).join('') + '<diagonal/>'; };
  var xf = function (num, font, fil, bor, al) { return '<xf numFmtId="' + num + '" fontId="' + font + '" fillId="' + fil + '" borderId="' + bor + '" xfId="0"' + (num ? ' applyNumberFormat="1"' : '') + (font ? ' applyFont="1"' : '') + (fil ? ' applyFill="1"' : '') + (bor ? ' applyBorder="1"' : '') + (al ? ' applyAlignment="1"><alignment horizontal="' + al + '"/></xf>' : '/>'); };
  var xfs = [xf(0, 0, 0, 0), xf(0, 1, 2, 0), xf(0, 1, 0, 1), xf(0, 1, 0, 1, 'center'), xf(2, 1, 0, 1, 'center'), xf(0, 2, 3, 1, 'center'), xf(0, 0, 0, 2), xf(0, 0, 4, 2, 'center'),
    xf(0, 0, 5, 2, 'center'), xf(0, 1, 6, 2), xf(0, 1, 6, 2, 'center'), xf(0, 3, 0, 0), xf(0, 4, 0, 0), xf(2, 0, 0, 0), xf(0, 0, 0, 2, 'center')];
  return XML + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="5">' +
    f('<sz val="11"/>') + f('<b/><sz val="11"/>') + f('<b/><sz val="11"/><color rgb="FFFFFFFF"/>') + f('<i/><sz val="10"/><color rgb="FF6B7280"/>') + f('<b/><sz val="13"/>') +
    '</fonts><fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' + ['C0E6F5', '1F3864', 'E2EFDA', 'FCE4D6', 'D9D9D9'].map(fill).join('') +
    '</fills><borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border><border>' + side('000000') + '</border><border>' + side('BFBFBF') + '</border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="' + xfs.length + '">' + xfs.join('') +
    '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/><tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/></styleSheet>';
}

/* Pivot cache: the copy of the table that Excel's pivots read */
function Cache(sheet, head, rows) {
  var self = this; this.head = head; this.rows = rows; this.sheet = sheet;
  this.f = head.map(function (name, c) {
    var num = rows.every(function (r) { return typeof r[c] === 'number' || r[c] === ''; }) && rows.some(function (r) { return typeof r[c] === 'number'; });
    var fld = { name: name, num: num, items: [], ix: new Map(), blank: false };
    rows.forEach(function (r) {
      var v = r[c]; if (v === '') { fld.blank = true; if (num) return; }
      if (num) return;
      var k = v.toLowerCase(); if (!fld.ix.has(k)) { fld.ix.set(k, fld.items.length); fld.items.push(v); }
    });
    // display order for the pivots: A to Z, blank last
    fld.order = fld.items.map(function (v, i) { return i; }).sort(function (a, b) { return (fld.items[a] === '') - (fld.items[b] === '') || cmp(fld.items[a], fld.items[b]); });
    return fld;
  });
  this.col = function (n) { return head.indexOf(n); };
  this.defXml = function () {
    return XML + '<pivotCacheDefinition ' + NS + ' r:id="rId1" refreshOnLoad="1" refreshedBy="3320 converter" refreshedDate="' + (Date.now() / 864e5 + 25569).toFixed(5) + '" createdVersion="6" refreshedVersion="6" minRefreshableVersion="3" recordCount="' + rows.length + '">' +
      '<cacheSource type="worksheet"><worksheetSource ref="A1:' + col(head.length - 1) + (rows.length + 1) + '" sheet="' + X(sheet) + '"/></cacheSource><cacheFields count="' + head.length + '">' +
      self.f.map(function (fl, c) {
        var a = '', body = '';
        if (fl.num) {
          var lo = Infinity, hi = -Infinity, int = true;
          rows.forEach(function (r) { var v = r[c]; if (v === '') return; if (v < lo) lo = v; if (v > hi) hi = v; if (v % 1) int = false; });
          a = (fl.blank ? ' containsString="0" containsBlank="1"' : ' containsSemiMixedTypes="0" containsString="0"') + ' containsNumber="1"' + (int ? ' containsInteger="1"' : '') + ' minValue="' + lo + '" maxValue="' + hi + '"';
        } else {
          if (fl.items.length === 1 && fl.blank) a = ' containsNonDate="0" containsString="0" containsBlank="1"';
          else if (fl.blank) a = ' containsBlank="1"';
          a += ' count="' + fl.items.length + '"' + (fl.items.some(function (v) { return v.length > 255; }) ? ' longText="1"' : '');
          body = fl.items.map(function (v) { return v === '' ? '<m/>' : '<s v="' + X(v) + '"/>'; }).join('');
        }
        return '<cacheField name="' + X(fl.name) + '" numFmtId="0"><sharedItems' + a + (body ? '>' + body + '</sharedItems>' : '/>') + '</cacheField>';
      }).join('') + '</cacheFields></pivotCacheDefinition>';
  };
  this.recXml = function () {
    return XML + '<pivotCacheRecords ' + NS + ' count="' + rows.length + '">' + rows.map(function (r) {
      return '<r>' + r.map(function (v, c) { var fl = self.f[c]; return fl.num ? (v === '' ? '<m/>' : '<n v="' + v + '"/>') : '<x v="' + fl.ix.get(v.toLowerCase()) + '"/>'; }).join('') + '</r>';
    }).join('') + '</pivotCacheRecords>';
  };
}

/* One pivot table: writes what it shows into the sheet and returns its definition.
   o = { name, r, c, pages:[{f, v}], row, hide:[..], col, data:[{f, name, count}] }   r = row of the first page filter */
function pivot(cache, cacheId, sheet, o) {
  var F = cache.f, rowF = cache.col(o.row), colF = o.col ? cache.col(o.col) : -1;
  var hide = {}; (o.hide || []).forEach(function (v) { hide[v.toLowerCase()] = 1; });
  if (F[rowF].items.every(function (v) { return hide[v.toLowerCase()]; })) hide = {};   // Excel needs at least one item showing
  var pages = o.pages.map(function (p) {
    var c = cache.col(p.f); if (p.off) { var gone = F[c].items.filter(function (v) { return p.off[v.toLowerCase()]; }).length; if (!gone || gone === F[c].items.length) p.off = null; return { c: c, name: p.f, off: p.off, pos: -1, text: p.off ? '(Multiple Items)' : '(All)' }; }
    var sh = p.v == null ? null : F[c].ix.get(p.v.toLowerCase());
    return { c: c, name: p.f, sh: sh == null ? null : sh, pos: sh == null ? -1 : F[c].order.indexOf(sh), text: sh == null ? '(All)' : F[c].items[sh] || '(blank)' };
  });
  var dat = o.data.map(function (d) { return cache.col(d.f); });
  var sums = {}, rowHas = {}, colHas = {};
  var add = function (k, vals) { var s = sums[k] || (sums[k] = vals.map(function () { return 0; })); vals.forEach(function (v, i) { s[i] += v; }); };
  cache.rows.forEach(function (r) {
    for (var i = 0; i < pages.length; i++) if (pages[i].off ? pages[i].off[r[pages[i].c].toLowerCase()] : pages[i].sh != null && F[pages[i].c].ix.get(r[pages[i].c].toLowerCase()) !== pages[i].sh) return;
    if (hide[r[rowF].toLowerCase()]) return;
    var a = F[rowF].ix.get(r[rowF].toLowerCase()), b = colF < 0 ? 0 : F[colF].ix.get(r[colF].toLowerCase());
    var vals = o.data.map(function (d, i) { return d.count ? (r[dat[i]] === '' ? 0 : 1) : r[dat[i]] || 0; });
    rowHas[a] = colHas[b] = 1;
    add(a + '|' + b, vals); add(a + '|', vals); add('|' + b, vals); add('|', vals);
  });
  var rs = F[rowF].order.map(function (s, pos) { return { s: s, pos: pos }; }).filter(function (x) { return rowHas[x.s]; });
  var cs = colF < 0 ? [] : F[colF].order.map(function (s, pos) { return { s: s, pos: pos }; }).filter(function (x) { return colHas[x.s]; });

  // cells
  pages.forEach(function (p, i) { sheet.set(o.r + i, o.c, p.name); sheet.set(o.r + i, o.c + 1, p.text); });
  var top = o.r + pages.length + 1, hdr = top, wide;
  var round = function (v) { return Math.round(v * 100) / 100; };
  if (colF < 0) {
    sheet.set(top, o.c, 'Row Labels'); o.data.forEach(function (d, i) { sheet.set(top, o.c + 1 + i, d.name); }); wide = o.data.length;
  } else {
    sheet.set(top, o.c, o.data[0].name); sheet.set(top, o.c + 1, 'Column Labels'); hdr = top + 1;
    sheet.set(hdr, o.c, 'Row Labels'); cs.forEach(function (x, i) { sheet.set(hdr, o.c + 1 + i, F[colF].items[x.s] || '(blank)'); }); sheet.set(hdr, o.c + 1 + cs.length, 'Grand Total'); wide = cs.length + 1;
  }
  var line = function (y, label, key) {
    sheet.set(y, o.c, label);
    if (colF < 0) (sums[key + '|'] || dat.map(function () { return 0; })).forEach(function (v, i) { sheet.set(y, o.c + 1 + i, round(v)); });
    else { cs.forEach(function (x, i) { var s = sums[key + '|' + x.s]; if (s) sheet.set(y, o.c + 1 + i, s[0]); }); sheet.set(y, o.c + wide, (sums[key + '|'] || [0])[0]); }
  };
  rs.forEach(function (x, i) { line(hdr + 1 + i, F[rowF].items[x.s] || '(blank)', x.s); });
  var last = hdr + 1 + rs.length; line(last, 'Grand Total', '');

  // definition
  var vx = function (p) { return p ? '<x v="' + p + '"/>' : '<x/>'; };
  var axis = {}; axis[rowF] = 'axisRow'; if (colF >= 0) axis[colF] = 'axisCol'; pages.forEach(function (p) { axis[p.c] = 'axisPage'; });
  var fields = F.map(function (fl, c) {
    var d = dat.indexOf(c) >= 0 ? ' dataField="1"' : '';
    if (!axis[c]) return '<pivotField' + d + ' showAll="0"/>';
    var pg = pages.filter(function (p) { return p.c === c && p.off; })[0], gone = pg ? pg.off : c === rowF ? hide : {};
    return '<pivotField axis="' + axis[c] + '"' + d + (pg ? ' multipleItemSelectionAllowed="1"' : '') + ' showAll="0"><items count="' + (fl.items.length + 1) + '">' + fl.order.map(function (s) {
      return '<item' + (gone[fl.items[s].toLowerCase()] ? ' h="1"' : '') + ' x="' + s + '"/>'; }).join('') + '<item t="default"/></items></pivotField>';
  }).join('');
  var ri = rs.map(function (x) { return '<i>' + vx(x.pos) + '</i>'; }).join('') + '<i t="grand"><x/></i>', ci, cf;
  if (colF >= 0) { cf = '<colFields count="1"><field x="' + colF + '"/></colFields>'; ci = cs.map(function (x) { return '<i>' + vx(x.pos) + '</i>'; }).join('') + '<i t="grand"><x/></i>'; }
  else if (o.data.length > 1) { cf = '<colFields count="1"><field x="-2"/></colFields>'; ci = o.data.map(function (d, i) { return i ? '<i i="' + i + '">' + vx(i) + '</i>' : '<i><x/></i>'; }).join(''); }
  else { cf = ''; ci = '<i/>'; }
  return XML + '<pivotTableDefinition xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" name="' + X(o.name) + '" cacheId="' + cacheId + '" applyNumberFormats="0" applyBorderFormats="0" applyFontFormats="0" applyPatternFormats="0" applyAlignmentFormats="0" applyWidthHeightFormats="1" dataCaption="Values" updatedVersion="6" minRefreshableVersion="3" createdVersion="6" indent="0" outline="1" outlineData="1" multipleFieldFilters="0">' +
    '<location ref="' + col(o.c) + (top + 1) + ':' + col(o.c + wide) + (last + 1) + '" firstHeaderRow="' + (colF < 0 ? 0 : 1) + '" firstDataRow="' + (colF < 0 ? 1 : 2) + '" firstDataCol="1" rowPageCount="' + pages.length + '" colPageCount="1"/>' +
    '<pivotFields count="' + F.length + '">' + fields + '</pivotFields><rowFields count="1"><field x="' + rowF + '"/></rowFields><rowItems count="' + (rs.length + 1) + '">' + ri + '</rowItems>' + cf +
    '<colItems count="' + (colF >= 0 ? cs.length + 1 : o.data.length) + '">' + ci + '</colItems>' +
    '<pageFields count="' + pages.length + '">' + pages.map(function (p) { return '<pageField fld="' + p.c + '"' + (p.pos >= 0 ? ' item="' + p.pos + '"' : '') + ' hier="-1"/>'; }).join('') + '</pageFields>' +
    '<dataFields count="' + o.data.length + '">' + o.data.map(function (d, i) { return '<dataField name="' + X(d.name) + '" fld="' + dat[i] + '"' + (d.count ? ' subtotal="count"' : '') + ' baseField="0" baseItem="0"/>'; }).join('') + '</dataFields>' +
    '<pivotTableStyleInfo name="PivotStyleLight16" showRowHeaders="1" showColHeaders="1" showRowStripes="0" showColStripes="0" showLastColumn="1"/>' + PEND;
}
var PEND = '<extLst><ext uri="{962EF5D1-5CA2-4c93-8EF4-DBF5C05439D2}" xmlns:x14="http://schemas.microsoft.com/office/spreadsheetml/2009/9/main"><x14:pivotTableDefinition hideValuesRow="1"/></ext></extLst></pivotTableDefinition>';   // Excel: no extra "Values" line above the headings

/* What the Simple stock report shows: one line per PRIORITY + TYPE OF MOBILE, in-stock items only.  priority null = all */
function hidden(d, o) {   // is this item left out of the pivot? An EOL item goes with the category it came from, unless o.eolAll
  var off = {}; o.hide.forEach(function (v) { off[norm(v)] = 1; });
  return function (r) { return off[norm(r[d.T])] || !o.eolAll && off[norm(r[d.O])]; };
}
function pivotLines(d, o) {
  var priority = o.priority, off = hidden(d, o), by = {}, out = [], m = d.head.length - 1;
  d.kept.forEach(function (r) {
    if (priority != null && r[d.P].toLowerCase() !== priority.toLowerCase() || off(r)) return;
    var k = r[d.P] + '\u0001' + r[d.T], x = by[k]; if (!x) { x = by[k] = [r[d.P], r[d.T], 0, 0]; out.push(x); }
    x[2] += r[m]; x[3] += r[d.Q];
  });
  var last = function (a, b) { return !a - !b || cmp(a, b); };
  return out.sort(function (a, b) { return last(a[0], b[0]) || last(a[1], b[1]); });
}
function linesBoth(d, o) {   // the same lines with models and stock in hand, pieces booked, models and stock free to sell
  var off = hidden(d, o), by = {}, out = [], ix = ['Models', d.head[d.Q], 'Booked', 'Models free', 'Free to sell'].map(function (h) { return d.head.indexOf(h); });
  d.kept.forEach(function (r) {
    if (o.priority != null && r[d.P].toLowerCase() !== o.priority.toLowerCase() || off(r)) return;
    var k = r[d.P] + '\u0001' + r[d.T], x = by[k]; if (!x) { x = by[k] = [r[d.P], r[d.T], 0, 0, 0, 0, 0]; out.push(x); }
    ix.forEach(function (c, i) { x[i + 2] += r[c]; });
  });
  var last = function (a, b) { return !a - !b || cmp(a, b); };
  return out.sort(function (a, b) { return last(a[0], b[0]) || last(a[1], b[1]); });
}
/* The same as a real Excel pivot, PRIORITY and TYPE OF MOBILE side by side. Untick / tick both in Excel. */
function pivotSide(cache, cacheId, sheet, lines, o) {
  var F = cache.f, a = cache.col(o.outer), b = cache.col(o.row), dat = (o.cols || ['Models', o.stock]).map(cache.col), names = o.names || ['Count of Models', 'Sum of Total Stock'], tot = names.map(function () { return 0; }), g = cache.col('Original category'), y0 = 2;   // two rows above it for the category filter
  var off = {}, gone = {}, seen = {}, pos = function (c, v) { return F[c].order.indexOf(F[c].ix.get(v.toLowerCase())); }; o.hide.forEach(function (v) { v = v.toLowerCase(); (o.eolAll || v === EOLT ? off : gone)[v] = 1; });
  var many = F[g].items.some(function (v) { return gone[v.toLowerCase()]; }); sheet.set(0, 0, 'Original category'); sheet.set(0, 1, many ? '(Multiple Items)' : '(All)');
  [o.outer, o.row].concat(names).forEach(function (h, i) { sheet.set(y0, i, h); });
  var ri = lines.map(function (l, i) {
    [l[0] || '(blank)', l[1] || '(blank)'].concat(l.slice(2)).forEach(function (v, c) { sheet.set(y0 + i + 1, c, v); }); tot.forEach(function (v, k) { tot[k] += l[k + 2]; });
    var x = '<x v="' + pos(b, l[1]) + '"/>', first = !seen['p' + l[0]]; seen['p' + l[0]] = 1;
    return first ? '<i><x v="' + pos(a, l[0]) + '"/>' + x + '</i>' : '<i r="1">' + x + '</i>';
  }).join('') + '<i t="grand"><x/></i>', end = y0 + lines.length + 1;
  ['Grand Total', ''].concat(tot).forEach(function (v, c) { sheet.set(end, c, v); });
  var fields = F.map(function (fl, c) {
    if (c === g) return '<pivotField axis="axisPage" compact="0" outline="0"' + (many ? ' multipleItemSelectionAllowed="1"' : '') + ' showAll="0" defaultSubtotal="0"><items count="' + fl.items.length + '">' + fl.order.map(function (s) { return '<item' + (gone[fl.items[s].toLowerCase()] ? ' h="1"' : '') + ' x="' + s + '"/>'; }).join('') + '</items></pivotField>';
    if (c !== a && c !== b) return '<pivotField' + (dat.indexOf(c) >= 0 ? ' dataField="1"' : '') + ' compact="0" outline="0" showAll="0" defaultSubtotal="0"/>';
    return '<pivotField axis="axisRow" compact="0" outline="0" showAll="0" defaultSubtotal="0"><items count="' + fl.items.length + '">' + fl.order.map(function (s) {
      var v = fl.items[s].toLowerCase(), h = c === a ? o.priority != null && v !== o.priority.toLowerCase() : off[v]; return '<item' + (h ? ' h="1"' : '') + ' x="' + s + '"/>'; }).join('') + '</items>' +
      (c === a ? '<extLst><ext uri="{2946ED86-A175-432a-8AC1-64E0C546D7DE}" xmlns:x14="http://schemas.microsoft.com/office/spreadsheetml/2009/9/main"><x14:pivotField fillDownLabels="1"/></ext></extLst>' : '') + '</pivotField>';
  }).join('');
  return XML + '<pivotTableDefinition xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" name="StockPivot" cacheId="' + cacheId + '" applyNumberFormats="0" applyBorderFormats="0" applyFontFormats="0" applyPatternFormats="0" applyAlignmentFormats="0" applyWidthHeightFormats="1" dataCaption="Values" updatedVersion="6" minRefreshableVersion="3" createdVersion="6" indent="0" compact="0" compactData="0" multipleFieldFilters="0">' +
    '<location ref="A' + (y0 + 1) + ':' + col(1 + names.length) + (end + 1) + '" firstHeaderRow="0" firstDataRow="1" firstDataCol="2" rowPageCount="1" colPageCount="1"/><pivotFields count="' + F.length + '">' + fields + '</pivotFields>' +
    '<rowFields count="2"><field x="' + a + '"/><field x="' + b + '"/></rowFields><rowItems count="' + (lines.length + 1) + '">' + ri + '</rowItems><colFields count="1"><field x="-2"/></colFields><colItems count="' + names.length + '">' + names.map(function (n, i) { return i ? '<i i="' + i + '"><x v="' + i + '"/></i>' : '<i><x/></i>'; }).join('') + '</colItems><pageFields count="1"><pageField fld="' + g + '" hier="-1"/></pageFields>' +
    '<dataFields count="' + names.length + '">' + names.map(function (n, i) { return '<dataField name="' + n + '" fld="' + dat[i] + '" baseField="0" baseItem="0"/>'; }).join('') + '</dataFields>' +
    '<pivotTableStyleInfo name="PivotStyleLight16" showRowHeaders="1" showColHeaders="1" showRowStripes="0" showColStripes="0" showLastColumn="1"/>' + PEND;
}

/* Summary sheet: same boxes as the daily summary sheet, as live formulas on the Model list sheet */
function summary(sh, models, free) {   // free = the stock in models is what is left after bookings
  var end = models.length + 1, C = function (c) { return "'Model list'!$" + c + '$2:$' + c + '$' + end; };
  var count = function (w) { var n = 0; models.forEach(function (m) { if ((!w.t || (/\*$/.test(w.t) ? m[0].toLowerCase().indexOf(w.t.slice(0, -1).toLowerCase()) === 0 : m[0].toLowerCase() === w.t.toLowerCase())) && (!w.g || m[4] === w.g) && (!w.p || m[1].toLowerCase() === w.p.toLowerCase()) && (!w.b || m[2] === w.b) && (!w.s || m[7] === w.s)) n++; }); return n; };
  var form = function (w, bCell) {
    var a = []; if (w.t) a.push(C('A') + ',"' + w.t + '"'); if (w.g) a.push(C('E') + ',"' + w.g + '"'); if (w.p) a.push(C('B') + ',"' + w.p + '"'); if (w.b) a.push(C('C') + ',' + bCell); if (w.s) a.push(C('H') + ',"' + w.s + '"');
    return a.length ? 'COUNTIFS(' + a.join(',') + ')' : 'COUNTA(' + C('A') + ')';
  };
  var put = function (r, c, st, w, bCell) { var v = count(w); sh.set(r, c, v, st, form(w, bCell)); return v; };
  var pct = function (r, c, st, a, b, va, vb) { sh.set(r, c, vb ? va / vb * 100 : 0, st, 'IF(' + b + '=0,0,' + a + '/' + b + '*100)'); };
  var SP = 'M-Smartphone', FP = 'M-Feature phone', AC = 'A-*', AG = 'Accessories', MU = 'A-Mobile utilities', r = 0;
  var title = function (t, u) { sh.set(r, 0, t, ST.box); sh.set(r, 1, u || '', ST.boxC); r++; };
  // three-line HP boxes
  [['HP Smartphone', '%', 'HP S.P AVL', 'Total HP S.P AVL', 'Total HP B.S.P *100 =', SP], ['HP Featurephone', '', 'HP F.P AVL', 'Total HP F.P', 'Total HP F.P * 100 =', FP], ['HP Accessories', '', 'HP ACC AVL', 'Total HP ACC', 'HP ACC * 100 =', AC]].forEach(function (b) {
    title(b[0], b[1]);
    sh.set(r, 0, b[2], ST.box); var a = put(r++, 1, ST.boxC, { t: b[5], p: 'HP', s: 'Aval' });
    sh.set(r, 0, b[3], ST.box); var t = put(r++, 1, ST.boxC, { t: b[5], p: 'HP' });
    sh.set(r, 0, b[4], ST.box); pct(r, 1, ST.box2, 'B' + (r - 1), 'B' + r, a, t); r++;
  });
  // available / unavailable / total boxes
  [['All Stock', '', ['AVL STOCK', 'UNAVL STOCK', 'TOTAL STOCK', 'AVL STOCK %', 'UNAVL STOCK %'], null], ['Mobile Utilities', '', ['AVL M.U', 'UNAVL M.U', 'TOTAL STOCK', 'AVL M.U %', 'UNAVL M.U %'], MU],
    ['Smartphone', 'Grand Total', ['SP AVL', 'SP UNAVL', 'SP TOTAL', 'SP AVL %', 'SP UNAVL %'], SP], ['Featurephone', 'Grand Total', ['FP AVL', 'FP UNAVL', 'FP TOTAL', 'FP AVL %', 'FP UNAVL %'], FP]].forEach(function (b) {
    title(b[0], b[1]); var y = r;
    b[2].forEach(function (l, i) { sh.set(y + i, 0, l, ST.box); });
    var a = put(y, 1, ST.boxC, { t: b[3], s: 'Aval' }), u = put(y + 1, 1, ST.boxC, { t: b[3], s: 'Unaval' });
    sh.set(y + 2, 1, a + u, ST.boxC, 'B' + (y + 1) + '+B' + (y + 2));
    pct(y + 3, 1, ST.box2, 'B' + (y + 1), 'B' + (y + 3), a, a + u); pct(y + 4, 1, ST.box2, 'B' + (y + 2), 'B' + (y + 3), u, a + u); r = y + 5;
    if (b[3] === SP || b[3] === FP) { sh.set(r, 0, b[3] === SP ? 'SP TOTAL %' : 'TOTAL', ST.box); sh.set(r, 1, a + u ? 100 : 0, ST.boxC, 'B' + r + '+B' + (r - 1)); r++; }
  });
  var brands = function (g, p) { var s = {}; models.forEach(function (m) { if (m[4] === g && (!p || m[1].toLowerCase() === p.toLowerCase())) s[m[2]] = 1; }); return Object.keys(s).sort(cmp); };
  // brand tables
  var merges = [], y = 0;
  [['Smartphones Summary', 'Smartphones'], ['Featurephones Summary', 'Feature phones']].forEach(function (b) {
    sh.set(y, 3, b[0], ST.box); sh.set(y, 4, 'Status', ST.boxC); for (var k = 5; k < 9; k++) sh.set(y, k, '', ST.boxC); merges.push('E' + (y + 1) + ':I' + (y + 1)); y++;
    ['BRAND', 'Aval', 'Unaval', 'Grand Total', 'Aval %', 'Unaval %'].forEach(function (h, i) { sh.set(y, 3 + i, h, i ? ST.boxC : ST.box); }); y++;
    var from = y + 1, A = 0, U = 0, tail = function (a, u) {
      var R = y + 1; sh.set(y, 6, a + u, ST.boxC, 'E' + R + '+F' + R); pct(y, 7, ST.box2, 'E' + R, 'G' + R, a, a + u); pct(y, 8, ST.box2, 'F' + R, 'G' + R, u, a + u); y++;
    };
    brands(b[1]).forEach(function (br) {
      sh.set(y, 3, br, ST.box); var a = put(y, 4, ST.boxC, { g: b[1], b: br, s: 'Aval' }, '$D' + (y + 1)), u = put(y, 5, ST.boxC, { g: b[1], b: br, s: 'Unaval' }, '$D' + (y + 1)); A += a; U += u; tail(a, u);
    });
    sh.set(y, 3, 'Grand Total', ST.box);
    sh.set(y, 4, A, ST.boxC, y >= from ? 'SUM(E' + from + ':E' + y + ')' : ''); sh.set(y, 5, U, ST.boxC, y >= from ? 'SUM(F' + from + ':F' + y + ')' : ''); tail(A, U); y++;
  });
  // HP accessories by brand
  ['Brand', 'Available SKU', 'Unavailable SKU', 'Total SKU'].forEach(function (h, i) { sh.set(0, 10 + i, h, ST.navy); });
  var z = 1, ta = 0, tu = 0;
  brands(AG, 'HP').forEach(function (br) {
    sh.set(z, 10, br, ST.thin); var a = put(z, 11, ST.green, { g: AG, p: 'HP', b: br, s: 'Aval' }, '$K' + (z + 1)), u = put(z, 12, ST.orange, { g: AG, p: 'HP', b: br, s: 'Unaval' }, '$K' + (z + 1));
    sh.set(z, 13, a + u, ST.thinC, 'L' + (z + 1) + '+M' + (z + 1)); ta += a; tu += u; z++;
  });
  sh.set(z, 10, 'TOTAL', ST.grey); [ta, tu, ta + tu].forEach(function (v, i) { var L = 'LMN'[i]; sh.set(z, 11 + i, v, ST.greyC, z > 1 ? 'SUM(' + L + '2:' + L + z + ')' : ''); });
  z += 2;
  ['How this is counted (from the sheet "Model list"):', 'Smartphones: one per model and memory size, colours together.', 'Feature phones and accessories: one per model, colours together.', 'Everything else, Mobile Utilities too: every item code counts.', free ? 'Aval = at least 1 piece free to sell, bookings taken out. Unaval = nothing free.' : 'Aval = at least 1 piece in stock. Unaval = 0 stock.', 'HP ACC box: HP items of the A- types. Brand table: the same plus HP personal care.', 'All Stock leaves out EOL MODELS, FP STOCK and Others (items with no type).', 'The sheet "Pivot" counts Mobile Utilities once per model, so it shows fewer.'].forEach(function (t, i) { sh.set(z + i, 10, t, ST.note); });
  return merges;
}

/* In hand and free to sell side by side, for the Simple stock report: the Summary of each, put together in one grid. d.models = in hand, d.freeModels = after bookings.
   Columns: A-C boxes | E-M brand tables | O-U HP accessories. The formulas move along; Status after bookings is column K of the sheet Model list. */
function summaryBoth(sh, d) {
  var a = new Sheet(), b = new Sheet(), merges = []; summary(a, d.models); summary(b, d.freeModels, true);
  var A = { A: 0, B: 1, D: 4, E: 5, F: 6, G: 10, H: 11, K: 14, L: 15, M: 16, N: 20 }, B = { A: 0, B: 2, D: 4, E: 8, F: 9, G: 10, H: 12, K: 14, L: 18, M: 19, N: 20 };
  var move = function (f, M) { return f && f.replace(/([A-Z]+)(\d+)/g, function (x, c, n) { return col(M[c]) + n; }); }, v = function (g, r, c) { return g[r] && g[r][c] ? g[r][c].v : null; };
  a.g.forEach(function (row, r) { row.forEach(function (x, c) { var t = A[col(c)]; if (t != null) sh.set(r, t, x.v, x.s, move(x.f, A)); }); });
  b.g.forEach(function (row, r) { row.forEach(function (x, c) { if ('BEFHLM'.indexOf(col(c)) >= 0 && typeof x.v === 'number') sh.set(r, B[col(c)], x.v, x.s, move(x.f, B).replace(/\$H\$/g, '$K$')); }); });
  a.g.forEach(function (row, r) {
    if (v(a.g, r, 0) != null && typeof v(a.g, r, 1) !== 'number') { sh.set(r, 1, 'In hand', ST.boxC); sh.set(r, 2, 'Free to sell', ST.boxC); }
    if (v(a.g, r, 4) === 'Status') {
      ['In hand', '', '', 'Free to sell', '', '', 'Aval %', ''].forEach(function (t, i) { sh.set(r, 5 + i, t, ST.boxC); });
      ['Aval', 'Unaval', 'All booked', 'Aval', 'Unaval', 'Grand Total', 'In hand', 'Free to sell'].forEach(function (t, i) { sh.set(r + 1, 5 + i, t, ST.boxC); }); merges.push('F' + (r + 1) + ':G' + (r + 1), 'I' + (r + 1) + ':J' + (r + 1), 'L' + (r + 1) + ':M' + (r + 1));
    } else if (typeof v(a.g, r, 4) === 'number') sh.set(r, 7, v(a.g, r, 4) - v(b.g, r, 4), ST.boxC, 'F' + (r + 1) + '-I' + (r + 1));
    if (typeof v(a.g, r, 11) === 'number') sh.set(r, 17, v(a.g, r, 11) - v(b.g, r, 11), a.g[r][13].s, 'P' + (r + 1) + '-S' + (r + 1));
  });
  ['Brand', 'Available SKU', 'Unavailable SKU', 'All booked', 'Available after bookings', 'Unavailable after bookings', 'Total SKU'].forEach(function (t, i) { sh.set(0, 14 + i, t, ST.navy); });
  var z = a.g.length; while (z > 0 && v(a.g, z - 1, 10) == null) z--;
  sh.set(z, 14, 'Free to sell = what is left after bookings. All booked = in stock, but every piece is booked.', ST.note); return merges;
}

/* ---------- the whole workbook ---------- */
var MHEAD = ['TYPE OF MOBILE', 'PRIORITY', 'BRAND', 'Model', 'Group', 'Items', 'Total Stock', 'Status'];
function numbers(d) {   // a column where every value is a plain number becomes numbers, anything else stays text
  var data = d.kept.map(function (r) { return r.slice(); });
  d.head.forEach(function (h, c) {
    if (c === d.Q || c >= d.head.length - 2) return;
    if (data.every(function (r) { return r[c] === '' || (toNum(r[c]) != null && !/^-?0\d/.test(r[c]) && String(r[c]).replace(/\D/g, '').length <= 15); })) data.forEach(function (r) { if (r[c] !== '') r[c] = toNum(r[c]); });
  });
  return data;
}
/* d.free / d.both (only the Simple stock report): the stock is free to sell / In hand and free to sell side by side. d.booked = rows of models that are all booked, head BHEAD.
   opt = { priority, hide, side (PRIORITY and TYPE OF MOBILE side by side), only: '' = everything, or pivot / summary / items / models / booked } */
var BHEAD = ['TYPE OF MOBILE', 'PRIORITY', 'BRAND', 'Model', 'Items', 'In hand', 'Booked', 'Free to sell'];
// one brand table cut out of the Summary grid, as its own small sheet: 0 = Smartphones, 1 = Feature phones, 2 = HP accessories
var BRANDT = ['Smartphones', 'Feature phones', 'HP accessories'];
function brandTable(g, k, both) {
  var c0 = k === 2 ? both ? 14 : 10 : both ? 4 : 3, c1 = k === 2 ? both ? 20 : 13 : both ? 12 : 8, at = function (r) { return g[r] && g[r][c0] ? g[r][c0].v : null; }, r = 0, o = new Sheet();
  if (k < 2) while (r < g.length && at(r) !== ['Smartphones Summary', 'Featurephones Summary'][k]) r++;
  for (var y = 0; r < g.length && at(r) != null && !(y && / Summary$/.test(at(r))); r++, y++) { for (var c = c0; c <= c1; c++) if (g[r][c]) o.set(y, c - c0, g[r][c].v, g[r][c].s); if (k === 2 && at(r) === 'TOTAL') break; }
  return o;
}
function buildFiles(d, opt) {
  var sst = new Strings(), files = {}, only = opt.only || '', want = function (k) { return !only || only === k; }, sheets = [], defs = [], caches = [], names = [];
  var rels = function (a) { return XML + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + a.map(function (x) { return '<Relationship Id="' + x[0] + '" Type="' + REL + x[1] + '" Target="' + x[2] + '"/>'; }).join('') + '</Relationships>'; };
  var data = numbers(d), P = d.head[d.P], T = d.head[d.T], Q = d.head[d.Q], MH = d.mhead || MHEAD, sumUp = function (s) { return d.both ? summaryBoth(s, d) : summary(s, d.models, d.free); };
  var width = function (h) { h = norm(h); return h === 'item name' || h === 'item' || h === 'model' ? 38 : h === 's.no' ? 8 : Math.max(11, h.length + 5); };
  var table = function (head, rows, dec) {
    var s = new Sheet(); head.forEach(function (h, c) { s.set(0, c, h, ST.head); });
    rows.forEach(function (r, y) { r.forEach(function (v, c) { if (v !== '') s.set(y + 1, c, v, typeof v === 'number' && dec(head[c]) ? ST.dec : 0); }); }); return s;
  };
  var cache = function (c) { caches.push(c); return caches.length; }, addPivot = function (sheet, id, xml) { defs.push({ sheet: sheet, cache: id, xml: xml }); };
  var add = function (name, sheet, o) { if (o.filter) names.push([sheets.length, name, o.filter]); o.active = !sheets.length; sheets.push([name, sheet.xml(sst, o)]); };

  if (want('pivot')) {
    var pv = new Sheet(), c1 = new Cache('Data', d.head, data), id1 = cache(c1), side = !!opt.side, notes, follow = !opt.eolAll, isEol = function (v) { return norm(v) === EOLT; }, gone = {};
    if (follow) opt.hide.forEach(function (v) { if (!isEol(v)) gone[v.toLowerCase()] = 1; });
    if (side) addPivot(sheets.length, id1, pivotSide(c1, id1, pv, d.both ? linesBoth(d, opt) : pivotLines(d, opt), { cols: d.both && ['Models', Q, 'Booked', 'Models free', 'Free to sell'], names: d.both ? ['Models in hand', 'Stock in hand', 'Pieces booked', 'Models free to sell', 'Stock free to sell'] : d.free && ['Count of Models', 'Sum of Free to sell'], eolAll: opt.eolAll, outer: P, row: T, stock: Q, priority: opt.priority, hide: opt.hide }));
    else addPivot(sheets.length, id1, pivot(c1, id1, pv, { name: 'StockPivot', r: 0, c: 0, pages: [{ f: P, v: opt.priority }, { f: 'Original category', off: gone }], row: T, hide: follow ? opt.hide.filter(isEol) : opt.hide, data: [{ f: 'Models', name: 'Sum of Models' }, { f: Q, name: 'Sum of ' + Q }] }));
    notes = side ? ['Change HP / MP / LP: click the arrow on PRIORITY and tick or untick.', follow ? 'Add or remove a category: click the arrow in B1. Its EOL items come and go with it.' : 'Add or remove a category: click the arrow on TYPE OF MOBILE and tick or untick it.'] : ['Change HP / MP / LP: click the arrow in B1.', follow ? 'Bring back or hide a category: click the arrow in B2. Its EOL items come and go with it.' : 'Bring back or hide a category: click the arrow on "Row Labels" and tick or untick it.'];
    notes.concat([opt.hide.length ? 'Hidden now: ' + opt.hide.join(', ') + '.' : 'No category is hidden.', 'EOL MODELS: ' + eolText(d, opt), 'Only items with stock are counted. Colours of one model count as one model.'], d.free ? ['Stock = free to sell, bookings are taken out.'] : d.both ? ['Free to sell = what is left after bookings.'] : []).forEach(function (t, k) { pv.set(k, d.both ? 8 : side ? 5 : 4, t, ST.note); });
    add('Pivot', pv, { widths: d.both ? [15, 24, 16, 15, 15, 20, 19, 3, 60] : side ? [15, 24, 18, 20, 3, 60] : [24, 19, 19, 3, 60], tab: '0F766E' });
  }
  if (want('summary')) {
    var sm = new Sheet(), merges = sumUp(sm);
    if (only) sm.g.forEach(function (r) { r.forEach(function (x) { delete x.f; }); });   // alone in its file: figures only, the list behind the formulas is not there
    add('Summary', sm, { widths: d.both ? [23, 13, 13, 3, 25, 9, 9, 11, 9, 9, 13, 10, 12, 3, 18, 15, 17, 12, 25, 27, 11] : [23, 13, 3, 25, 9, 9, 13, 10, 10, 3, 18, 15, 17, 11], merges: merges, tab: '1F3864' });
  }
  if (/^brands/.test(only)) {                     // brands = the three tables, brands0 / 1 / 2 = one of them
    var bg = new Sheet(); sumUp(bg);
    BRANDT.forEach(function (n, k) { if (only === 'brands' || only === 'brands' + k) add(n, brandTable(bg.g, k, d.both), { widths: d.both ? k === 2 ? [18, 15, 17, 12, 25, 27, 11] : [25, 9, 9, 11, 9, 9, 13, 10, 12] : k === 2 ? [18, 15, 17, 11] : [25, 9, 9, 13, 10, 10], merges: k === 2 ? null : d.both ? ['B1:C1', 'E1:F1', 'H1:I1'] : ['B1:F1'], tab: '1F3864' }); });
  }
  if (!only) {
    var bp = new Sheet(), c2 = new Cache('Model list', MH, d.models), id2 = 0;
    var bps = [['Smartphones', 'Smartphones', null], ['Feature phones', 'Feature phones', null], ['HP accessories', 'Accessories', 'HP']];
    if (d.both) bps = bps.map(function (b) { return [b[0] + ', in hand', b[1], b[2]]; }).concat(bps.map(function (b) { return [b[0] + ', free to sell', b[1], b[2], 'Status after bookings']; }));
    bps.forEach(function (b, k) {
      bp.set(0, k * 5, b[0], ST.title);
      if (c2.f[4].ix.has(b[1].toLowerCase())) { id2 = id2 || cache(c2); addPivot(sheets.length, id2, pivot(c2, id2, bp, { name: 'BrandPivot' + (k + 1), r: 2, c: k * 5, pages: [{ f: 'Group', v: b[1] }, { f: 'PRIORITY', v: b[2] }], row: 'BRAND', col: b[3] || 'Status', data: [{ f: 'Model', name: 'Count of Model', count: 1 }] })); }
      else bp.set(2, k * 5, 'None in this 3320', ST.note);
    });
    add('Brand pivots', bp, { widths: [18, 17, 9, 12, 3, 18, 17, 9, 12, 3, 18, 17, 9, 12].concat(d.both ? [3, 18, 17, 9, 12, 3, 18, 17, 9, 12, 3, 18, 17, 9, 12] : []), tab: '1F3864' });
  }
  if (want('items') || only === 'pivot') add('Data', table(d.head, data, function (h) { return /price|selling|mrp|cost/i.test(h); }), { widths: d.head.map(width), freeze: 1, filter: 'A1:' + col(d.head.length - 1) + (data.length + 1) });   // the pivot reads this sheet, so it always comes along
  if (want('models')) add('Model list', table(MH, d.models, function () { return false; }), { widths: MH.map(width), freeze: 1, filter: 'A1:' + col(MH.length - 1) + (d.models.length + 1) });
  if (d.booked && (only === 'booked' || !only && (d.free || d.both))) add('Fully booked', table(BHEAD, d.booked, function () { return false; }), { widths: BHEAD.map(width), freeze: 1, filter: 'A1:H' + (d.booked.length + 1) });

  sheets.forEach(function (s, k) {
    files['xl/worksheets/sheet' + (k + 1) + '.xml'] = s[1];
    var mine = defs.map(function (x, n) { return [x, n]; }).filter(function (x) { return x[0].sheet === k; });
    if (mine.length) files['xl/worksheets/_rels/sheet' + (k + 1) + '.xml.rels'] = rels(mine.map(function (x, n) { return ['rId' + (n + 1), 'pivotTable', '../pivotTables/pivotTable' + (x[1] + 1) + '.xml']; }));
  });
  defs.forEach(function (x, k) {
    files['xl/pivotTables/pivotTable' + (k + 1) + '.xml'] = x.xml;
    files['xl/pivotTables/_rels/pivotTable' + (k + 1) + '.xml.rels'] = rels([['rId1', 'pivotCacheDefinition', '../pivotCache/pivotCacheDefinition' + x.cache + '.xml']]);
  });
  caches.forEach(function (c, k) {
    files['xl/pivotCache/pivotCacheDefinition' + (k + 1) + '.xml'] = c.defXml(); files['xl/pivotCache/pivotCacheRecords' + (k + 1) + '.xml'] = c.recXml();
    files['xl/pivotCache/_rels/pivotCacheDefinition' + (k + 1) + '.xml.rels'] = rels([['rId1', 'pivotCacheRecords', 'pivotCacheRecords' + (k + 1) + '.xml']]);
  });
  var abs = function (r) { return r.replace(/([A-Z]+)(\d+)/g, '$$$1$$$2'); };
  files['xl/workbook.xml'] = XML + '<workbook ' + NS + '><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="12000"/></bookViews><sheets>' + sheets.map(function (s, k) { return '<sheet name="' + s[0] + '" sheetId="' + (k + 1) + '" r:id="rId' + (k + 1) + '"/>'; }).join('') + '</sheets>' +
    (names.length ? '<definedNames>' + names.map(function (n) { return '<definedName name="_xlnm._FilterDatabase" localSheetId="' + n[0] + '" hidden="1">\'' + n[1] + '\'!' + abs(n[2]) + '</definedName>'; }).join('') + '</definedNames>' : '') + '<calcPr calcId="191029"/>' +
    (caches.length ? '<pivotCaches>' + caches.map(function (c, k) { return '<pivotCache cacheId="' + (k + 1) + '" r:id="rId' + (10 + k) + '"/>'; }).join('') + '</pivotCaches>' : '') + '</workbook>';
  files['xl/_rels/workbook.xml.rels'] = rels(sheets.map(function (s, k) { return ['rId' + (k + 1), 'worksheet', 'worksheets/sheet' + (k + 1) + '.xml']; }).concat([['rId8', 'styles', 'styles.xml'], ['rId9', 'sharedStrings', 'sharedStrings.xml']], caches.map(function (c, k) { return ['rId' + (10 + k), 'pivotCacheDefinition', 'pivotCache/pivotCacheDefinition' + (k + 1) + '.xml']; })));
  files['xl/styles.xml'] = stylesXml(); files['xl/sharedStrings.xml'] = sst.xml();
  files['_rels/.rels'] = rels([['rId1', 'officeDocument', 'xl/workbook.xml']]);
  var ct = { worksheets: 'worksheet', pivotTables: 'pivotTable' }, M = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  files['[Content_Types].xml'] = XML + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    Object.keys(files).filter(function (f) { return !/\.rels$/.test(f); }).map(function (f) {
      var dir = f.split('/')[1], t = f === 'xl/workbook.xml' ? 'sheet.main' : ct[dir] || (/Definition/.test(f) ? 'pivotCacheDefinition' : /Records/.test(f) ? 'pivotCacheRecords' : /styles/.test(f) ? 'styles' : 'sharedStrings');
      return '<Override PartName="/' + f + '" ContentType="' + M + t + '+xml"/>'; }).join('') + '</Types>';
  return files;
}

/* zip */
var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
async function deflate(b) {
  try { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); } catch (e) { return null; }  // old browser: stored without packing
}
async function zip(files) {
  var enc = new TextEncoder(), names = Object.keys(files), parts = [], central = [], off = 0, now = new Date();
  names.sort(function (a, b) { return (b === '[Content_Types].xml') - (a === '[Content_Types].xml'); });
  var time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1, date = (now.getFullYear() - 1980) << 9 | (now.getMonth() + 1) << 5 | now.getDate();
  for (var i = 0; i < names.length; i++) {
    var nm = enc.encode(names[i]), raw = enc.encode(files[names[i]]), z = await deflate(raw), body = z || raw, h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46)), crc = crc32(raw);
    h.setUint32(0, 0x04034b50, true); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true);
    [[h, 4], [c, 6]].forEach(function (x) { var v = x[0], o = x[1]; v.setUint16(o, 20, true); v.setUint16(o + 4, z ? 8 : 0, true); v.setUint16(o + 6, time, true); v.setUint16(o + 8, date, true); v.setUint32(o + 10, crc, true); v.setUint32(o + 14, body.length, true); v.setUint32(o + 18, raw.length, true); v.setUint16(o + 22, nm.length, true); });
    c.setUint32(42, off, true);
    parts.push(new Uint8Array(h.buffer), nm, body); central.push(new Uint8Array(c.buffer), nm); off += 30 + nm.length + body.length;
  }
  var size = central.reduce(function (a, x) { return a + x.length; }, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, names.length, true); e.setUint16(10, names.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  return new Blob(parts.concat(central, [new Uint8Array(e.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

/* ---------- for both pages ---------- */
var $ = function (id) { return document.getElementById(id); };
var fmt = function (n) { return (Math.round(n * 100) / 100).toLocaleString('en-IN'); };
function eolText(d, o) {   // the short note about the EOL row
  if (o.hide.some(function (v) { return norm(v) === EOLT; })) return 'not counted now, its category is off.';
  if (o.eolAll) return 'counts every EOL item, also from categories that are off.';
  var n = 0; d.kept.forEach(function (r) { if (r[d.O] === NOCAT && (o.priority == null || norm(r[d.P]) === norm(o.priority))) n++; });
  return 'counts only the EOL items of the ticked categories.' + (n ? ' ' + n + ' item' + (n > 1 ? 's' : '') + ' without a category in GoAct always count' + (n > 1 ? '' : 's') + '.' : '');
}
function eolSwitch(box, d, o, done) {   // "Follow the ticks / All EOL" and its note
  var has = d.kept.some(function (r) { return norm(r[d.T]) === EOLT && (o.priority == null || norm(r[d.P]) === norm(o.priority)); }), off = o.hide.some(function (v) { return norm(v) === EOLT; });
  box.hidden = !has; box.textContent = ''; var l = document.createElement('b'), n = document.createElement('span'), s = document.createElement('span'); l.textContent = 'EOL MODELS'; s.className = 'eolsw'; n.className = 'eoln';
  [['Follow the ticks', false], ['All EOL', true]].forEach(function (c) { var b = document.createElement('button'), on = !!o.eolAll === c[1]; b.type = 'button'; b.textContent = c[0]; b.className = on ? 'on' : ''; b.disabled = off; b.setAttribute('aria-pressed', on); b.onclick = function () { o.eolAll = c[1]; done(); }; s.append(b); });
  var t = eolText(d, o); n.textContent = t.charAt(0).toUpperCase() + t.slice(1); box.append(l, s, n);
}
function choices(key) {   // the pivot's priority and hidden categories, remembered on this browser
  try { var o = JSON.parse(localStorage.getItem(key)); if (o && Array.isArray(o.hide) && 'priority' in o) {
    if (!o.oth) { o.oth = 1; o.hide = o.hide.filter(function (v) { return v && norm(v) !== 'others'; }).concat(OTHERS); }   // saved before Others had a name: off until ticked, like for a new visitor
    return o; } } catch (e) {} return { priority: 'LP', hide: HIDE.slice(), oth: 1 };
}
function othersLine(box, d, o) {   // which items are inside Others, with their stock
  var N = d.head.indexOf('Item Name'), K = d.head.indexOf('Item Code'), L = d.kept.filter(function (r) { return norm(r[d.T]) === 'others' && (o.priority == null || norm(r[d.P]) === norm(o.priority)); }).sort(function (a, b) { return b[d.Q] - a[d.Q]; });
  box.hidden = !L.length; box.textContent = ''; if (!L.length) return;
  var b = document.createElement('b'), n = document.createElement('span'); b.textContent = 'Others'; n.className = 'eoln';
  n.textContent = L.slice(0, 5).map(function (r) { return r[N] + (K >= 0 && r[K] ? ' (' + r[K] + ')' : '') + ': ' + fmt(r[d.Q]); }).join(', ') + (L.length > 5 ? ' and ' + (L.length - 5) + ' more' : '') + '. No category in GoAct' + (o.hide.some(function (v) { return norm(v) === 'others'; }) ? ', not counted until ticked.' : '.');
  box.append(b, n);
}
function saveBlob(blob, name) {
  var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
}

/* ---------- the converter page ---------- */
if (document.getElementById('pick')) (function () {
var KEY = 'gwm3320b';
var opt = choices(KEY);
var cur = null, busy = false;
function save() { try { localStorage.setItem(KEY, JSON.stringify(opt)); } catch (e) {} }
function say(kind, text) { var e = $('msg'); e.className = kind; e.textContent = text; }

function draw() {
  $('out').hidden = !cur; if ($('what')) $('what').hidden = !!cur; if (!cur) return;
  var d = cur.d, types = {}, prs = {}, off = opt.hide.map(norm), gone = hidden(d, opt);
  d.kept.forEach(function (r) {
    prs[r[d.P]] = 1; var t = types[r[d.T]] || (types[r[d.T]] = [0, 0]);
    if (opt.priority == null || r[d.P].toLowerCase() === opt.priority.toLowerCase()) {
      t[2] = 1; if (norm(r[d.T]) === EOLT) { if (r[d.O] !== NOCAT) (types[r[d.O]] || (types[r[d.O]] = [0, 0]))[2] = 1; if (gone(r) && off.indexOf(EOLT) < 0) return; }   // a category with only EOL items gets its tick too
      t[0] += r[d.Q]; t[1] += r[r.length - 1];
    }
  });
  var chips = Object.keys(prs).filter(Boolean).sort(cmp).map(function (p) { return [p, p]; }).concat([['All', null]]);
  $('prs').textContent = '';
  chips.forEach(function (c) { var b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (c[1] === opt.priority ? ' on' : ''); b.textContent = c[0]; b.onclick = function () { opt.priority = c[1]; changed(); }; $('prs').append(b); });
  var body = $('rows'), st = 0, mo = 0; body.textContent = '';
  Object.keys(types).filter(function (t) { return types[t][2]; }).sort(function (a, b) { return !a - !b || cmp(a, b); }).forEach(function (t) {
    var on = off.indexOf(norm(t)) < 0, tr = document.createElement('tr'), td = document.createElement('td'), lb = document.createElement('label'), cb = document.createElement('input');
    cb.type = 'checkbox'; cb.checked = on;
    cb.onchange = function () { opt.hide = opt.hide.filter(function (x) { return norm(x) !== norm(t); }); if (!cb.checked) opt.hide.push(t); changed(); };
    lb.append(cb, ' ' + (t || '(blank)')); td.append(lb); tr.append(td);
    [types[t][1], types[t][0]].forEach(function (v) { var x = document.createElement('td'); x.textContent = fmt(v); tr.append(x); });
    if (!on) tr.className = 'off'; else { mo += types[t][1]; st += types[t][0]; }
    body.append(tr);
  });
  eolSwitch($('eol'), d, opt, changed); othersLine($('oth'), d, opt); $('tm').textContent = fmt(mo); $('ts').textContent = fmt(st);
}
function changed() { save(); draw(); $('again').textContent = 'Download again with these choices'; $('again').classList.add('pri'); }

async function make() {
  saveBlob(await zip(buildFiles(cur.d, opt)), cur.name);
}
async function run(getRows, name) {
  if (busy) return; busy = true; cur = null; draw(); say('wait', 'Converting...');
  await new Promise(function (r) { setTimeout(r, 30); });          // let the message show first
  try {
    var d = readItems(await getRows()), m = /(\d{4})[_-](\d{2})[_-](\d{2})(?:[_-](\d{4}))?/.exec(name || ''), n = new Date(), two = function (x) { return ('0' + x).slice(-2); };
    if (!d.kept.length) throw new Error('Every item in this file has 0 stock, so there is nothing to put in the pivot.');
    var stamp = m ? m[1] + '-' + m[2] + '-' + m[3] + (m[4] ? ' ' + m[4] : '') : n.getFullYear() + '-' + two(n.getMonth() + 1) + '-' + two(n.getDate()) + ' ' + two(n.getHours()) + two(n.getMinutes());
    cur = { d: d, name: '3320 Report ' + stamp + '.xlsx' };
    await make();
    var noZero = d.kept.length === d.total;                       // not the raw file: the Unaval numbers would all be 0
    say(d.badStock || noZero ? 'bad' : 'ok', cur.name + ' is in your Downloads. ' + fmt(d.total) + ' items read, ' + fmt(d.kept.length) + ' have stock.' + (d.badStock ? ' Check the file: ' + d.badStock + ' items have a Total Stock that is not a number and were taken as 0.' : '') + (noZero ? ' This file has no 0 stock items, so every Unaval number is 0. Use the raw 3320 to get them.' : ''));
    $('again').textContent = 'Download again'; $('again').classList.remove('pri');
  } catch (e) { cur = null; say('bad', e.message); }
  busy = false; draw();
}
function needXlsx() {                            // the big Excel reader is fetched only when a real Excel file comes in; a CSV does not need it
  if (window.XLSX) return;
  return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = '../lib/xlsx.min.js'; s.onload = ok; s.onerror = function () { s.remove(); no(new Error('Could not load the Excel reader. Check the internet, or use the CSV file.')); }; document.head.append(s); });
}
function openFile(f) {
  run(async function () {
    var buf = new Uint8Array(await f.arrayBuffer());
    if ((buf[0] === 0x50 && buf[1] === 0x4B) || (buf[0] === 0xD0 && buf[1] === 0xCF)) {       // a real Excel file
      await needXlsx();
      var wb = XLSX.read(buf, { type: 'array' }), best = null;
      wb.SheetNames.forEach(function (s) { var a = XLSX.utils.sheet_to_json(wb.Sheets[s], { header: 1, raw: true, defval: '' }); if (!best && a.slice(0, 30).some(function (r) { var l = r.map(norm); return l.indexOf('total stock') >= 0 && l.indexOf('item name') >= 0; })) best = a; });
      return best || [];
    }
    var t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { t = new TextDecoder('windows-1252').decode(buf); }
    return parseText(t);
  }, f.name);
}
$('pick').onchange = function () { if (this.files[0]) openFile(this.files[0]); this.value = ''; };
document.addEventListener('dragover', function (e) { e.preventDefault(); $('drop').classList.add('on'); });
document.addEventListener('dragleave', function (e) { if (!e.relatedTarget) $('drop').classList.remove('on'); });
document.addEventListener('drop', function (e) { e.preventDefault(); $('drop').classList.remove('on'); if (e.dataTransfer.files[0]) openFile(e.dataTransfer.files[0]); });
document.addEventListener('paste', function (e) {
  var c = e.clipboardData, f = c.files[0], t = c.getData('text/plain');
  if (t && /[\t,]/.test(t)) { e.preventDefault(); run(async function () { return parseText(t); }, ''); }
  else if (f && !/^image\//.test(f.type)) { e.preventDefault(); openFile(f); }
  else say('bad', 'Nothing to convert in what you pasted. Copy the 3320 file, or select all its cells in Excel and copy them.');
});
$('again').onclick = async function () { if (!cur || busy) return; busy = true; await make(); busy = false; this.textContent = 'Download again'; this.classList.remove('pri'); };
})();
