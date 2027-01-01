/* GoWelMart stock site - Settings (saved in this browser only, nothing is sent anywhere) */
(function () {
  var CAT_SRC0 = (document.currentScript && document.currentScript.src) || location.href;
  // ---- small shared helpers ----
  window.gwS = function (n) { n = String(n).replace(/,/g, ''); return n === '1' || n === '-1' ? '' : 's'; };   // 1 unit, 2 units
  // "Last year" on every page = the whole calendar year before this one (India time), from the first day that has data: [from, to]. Without a first day: 1 Dec 2026, the site's first
  window.gwLY = function (first) { var y = new Date(Date.now() + 330 * 60000).getUTCFullYear() - 1, a = y + '-01-01', z = y + '-12-31'; first = first || '2026-12-01'; return [first > a && first <= z ? first : a, z]; };
  window.gwLM = function () { var m = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 8) + '01', e = new Date(Date.parse(m) - 864e5).toISOString().slice(0, 10); return [e.slice(0, 8) + '01', e]; };   // Last month, India time: [from, to]
  window.gwDt = function (d, y) { d = new Date(d); return isNaN(d) ? '-' : d.toLocaleString('en-IN', Object.assign({ day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }, y ? { year: 'numeric' } : {})); };   // 24 Dec, 08:22 pm
  // ---- search on lists ----
  window.gwHit = function (q, t) { t = String(t).toUpperCase(); return String(q).toUpperCase().split(/\s+/).every(function (w) { return t.indexOf(w) >= 0; }); };   // every typed word is somewhere in the text
  // all that a model can be found by: its name, category, brand, and the codes and colours of its items
  (function () { var from = null, C = {}, M = {};
    window.gwTxt = function (m) {
      var S = window.STATE && STATE.allRows || window.SR && SR.items || window.OV && OV.items || []; if (S !== from) { from = S; C = {}; M = {}; S.forEach(function (r) { if (!r.items) { C[r.code] = r.code + ' ' + r.name + ' ' + (r.col || '') + ' ' + (r.brand || ''); return; } var t = r.colour + ' ' + r.items.map(function (i) { return C[i.code] = i.code + ' ' + r.colour; }).join(' '); M[r.model] = (M[r.model] || '') + ' ' + t; }); }
      var it = m.it || m, k = m.codes || Object.keys(m.cs || {});
      return [m.name, m.g || m.grp || (it.cat && typeof grpName === 'function' ? grpName(it) : ''), it.brand || '', M[m.name] || ''].concat(k.map(function (c) { return C[c] || c; })).join(' '); };
  })();
  // a search box is only there when the list is long enough to need one (or while something is typed); returns what is typed
  window.gwQ = function (id, n) { var e = document.getElementById(id); if (!e) return ''; var q = e.value.trim(), b = e.closest('.fbar') || e; b.style.display = n > 12 || q ? '' : 'none'; return q; };
  // a list with its own search box (same id + "Q"): draw(rows, typed) gives the html. The search looks through every row, also the ones a short list leaves out
  var FL = {};
  window.gwList = function (id, rows, draw, info) { FL[id] = [rows, draw, info]; window.gwFind(id); };   // info(rows, typed): called before drawing
  window.gwFind = function (id) { var x = FL[id], el = document.getElementById(id); if (!x || !el) return; var q = window.gwQ(id + 'Q', x[0].length), L = q ? x[0].filter(function (m) { return window.gwHit(q, window.gwTxt(m)); }) : x[0];
    if (x[2]) x[2](L, q); el.innerHTML = q && !L.length ? '<div class="empty">Nothing in this list matches "' + q.replace(/[&<>"]/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }) + '".</div>' : x[1](L, q); if (!q || el._gq !== q) el.scrollTop = 0; el._gq = q; };
  // Esc closes the pop-ups (not while one is working), the top one first
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    var s = document.getElementById('smBox'), p = document.getElementById('poBox'), up = function (b) { return b && getComputedStyle(b).display !== 'none'; };
    if (up(s)) { if (!s.dataset.busy) { if (typeof pdClose === 'function') pdClose(); else s.style.display = 'none'; } } else if (up(p) && typeof poClose === 'function') poClose(); });
  // From / To boxes: no days after today, and dates picked the wrong way round are put right when the box is left (the period itself was already read the right way)
  var DTS = [['srFrom', 'srTo'], ['mvFrom', 'mvTo'], ['rtFrom', 'rtTo'], ['sfFrom', 'sfTo'], ['rpFrom', 'rpTo']];
  function dtPair(e) { var i = e.target && e.target.type === 'date' && e.target.id; return i && DTS.filter(function (p) { return p.indexOf(i) >= 0; })[0]; }
  document.addEventListener('focusin', function (e) { if (dtPair(e)) e.target.max = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10); });
  document.addEventListener('focusout', function (e) { var p = dtPair(e); if (!p) return; var a = document.getElementById(p[0]), b = document.getElementById(p[1]), x = a.value, y = b.value;
    if (!x || !y || x <= y || y < '2020') return; a.value = y; b.value = x; if (window.SR && /^(sr|mv)/.test(p[0])) { SR.from = y; SR.to = x; } });
  // ---- GoAct opening hours (India time): Monday - Saturday 9:30 AM - 8:30 PM, closed on Sunday ----
  function istNow() { return new Date(Date.now() + 330 * 60000); }
  function istMins(d) { return d.getUTCHours() * 60 + d.getUTCMinutes(); }
  window.GWO = {
    sunday: function () { return istNow().getUTCDay() === 0; },
    opens: function () { var d = istNow(), wd = d.getUTCDay(); return (wd && istMins(d) < 9 * 60 + 30 ? 'today' : wd === 6 ? 'Monday' : 'tomorrow') + ' at 9:30 AM'; },
    note: function () { return 'Closed on Sunday. Opens ' + this.opens() + '.'; },
    // GoAct server down: 3 syncs in a row could not use it, so only the website stock is synced until the next working day or a Refresh that gets through
    // (goact in last-sync.json, written by automation/export.mjs, read by the Sheet too). It stays "down" until GoAct has been tried again.
    off: function (m) { var g = (m && m.goact) || {}; return g.stop ? g : null; },
    again: function (g) { var d = istNow(); return g.day === d.toISOString().slice(0, 10) || !d.getUTCDay() || istMins(d) < 9 * 60 + 30 ? this.opens() : 'in the next sync'; },
    why: function (m) { return /^(login|captcha)$/.test(this.off(m).why) ? 'GoAct login failed' : 'GoAct server is down'; },
    // short, so it fits in the top bar; the note under it says why
    good: function (m) { return this.off(m) ? '\u2705 Website stock only' : '\u2705 Successful'; },
    // result first on every report line of Sync status, in the same words as the EMI upload and 3137 lines (juhain, 26 Dec 2026): x = the report's part of last-sync.json
    res: function (x, f) { var m = this.meta, dn = x.ok === false && m && this.off(m) && m.items && x.syncedAt === m.items.syncedAt, t = f(x.syncedAt);
      return x.ok !== false ? '\u2705 Successful (' + t + ')' : '<span style="color:var(--red,#b91c1c)">\u274C ' + (dn ? this.why(m) : 'LAST TRY FAILED' + (x.failedAt ? ' (' + f(x.failedAt) + ')' : '')) + '</span>, showing older data (' + t + ')'; },
    bad: function (x) { var m = this.meta; return m && this.off(m) && x && m.items && x.syncedAt === m.items.syncedAt ? this.why(m) + ', showing older data' : 'LAST SYNC FAILED, showing older data'; }
  };
  document.addEventListener('DOMContentLoaded', function () {
    var on = function (m) { var g = GWO.off(m), t = istMins(istNow()); return g && g.day === istNow().toISOString().slice(0, 10) && t >= 570 && t < 1230; }, W = ' - website stock only, GoAct is tried again ', f = window.nextSync, h = window.showNextRun;
    if (typeof f === 'function') window.nextSync = function (m) { return f(m) + (on(m) ? W + GWO.opens() : ''); };
    if (typeof h === 'function') window.showNextRun = function () { h.apply(this, arguments); var e = document.getElementById('nextRun'); if (e && on(GWO.meta) && !/running now/.test(e.innerText)) e.innerText += W + GWO.opens(); }; });
  // Sundays: every button that starts a sync or writes to the Sheet is locked, also in a pop-up left open since Saturday (juhain, 24 Dec 2026)
  var SUNB = ['refreshNow(', 'sheetMerge', 'pdSheetOpen(', 'pdAsk(', 'pdGo(', 'ndSheetOpen(', 'ndCheck(', 'ndRestore', 'ndWarn(', 'ndGo('].map(function (k) { return 'button[onclick*="' + k + '"]'; });
  (function () { var c = document.createElement('style'); c.textContent = SUNB.map(function (q) { return 'html.gw-sun ' + q; }).join(',') + '{opacity:.5!important;cursor:default!important;filter:none!important}'; document.head.appendChild(c); if (GWO.sunday()) document.documentElement.classList.add('gw-sun'); })();
  document.addEventListener('click', function (e) { if (!GWO.sunday() || !e.target.closest || !e.target.closest(SUNB.join(','))) return; e.preventDefault(); e.stopImmediatePropagation(); if (window.toast) window.toast(GWO.note()); }, true);
  // ---- self repair (this browser only; it never changes the Sheet, the 3112 numbers or anything typed) ----
  // 1. a saved choice that got damaged (not readable any more) is put aside, so one bad value can't stop a page
  try { Object.keys(localStorage).forEach(function (k) { if (!/^gwm/.test(k) || /^gwmbad_/.test(k)) return; var v = localStorage.getItem(k); if (!/^\s*[\[{]/.test(v || '')) return; try { JSON.parse(v); } catch (e) { localStorage.setItem('gwmbad_' + k, v); localStorage.removeItem(k); } }); } catch (e) {}
  // 2. messages: one strip under the header, a line per problem; a line goes away when its problem is over
  var NOTE = {}, FRAMED = false; try { FRAMED = (window.top !== window && window.name !== 'gwfs'); } catch (e) { FRAMED = true; }
  function note(id, html, red) {
    if (FRAMED) return; if ((NOTE[id] || {}).h === html) return; if (html) NOTE[id] = { h: html, r: red }; else if (NOTE[id]) delete NOTE[id]; else return;
    var go = function () { var b = document.getElementById('gwNote'), top = document.querySelector('.top'); if (!top) return;
      if (!b) { b = document.createElement('div'); b.id = 'gwNote'; b.setAttribute('role', 'status'); b.style.cssText = 'max-width:1600px;margin:12px auto 0;padding:0 14px;box-sizing:border-box'; top.parentNode.insertBefore(b, top.nextSibling); }
      b.innerHTML = Object.keys(NOTE).map(function (k) { return '<div data-n="' + k + '" style="margin:0 0 8px;padding:10px 14px;border-radius:10px;font-size:13.5px;line-height:1.5;color:var(--ink,#0f172a);background:' + (NOTE[k].r ? 'rgba(220,38,38,.10);border:1px solid rgba(220,38,38,.45)' : 'rgba(245,158,11,.14);border:1px solid rgba(245,158,11,.55)') + '">' + NOTE[k].h + '</div>'; }).join(''); b.style.display = Object.keys(NOTE).length ? '' : 'none'; };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  }
  function txt(x) { return String(x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function when(t) { t = Date.parse(t || ''); return isNaN(t) ? 'the last good sync' : new Date(t).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }); }
  // 3. which report failed in the last sync, and what on this page is older because of it (each report is separate: new GoAct stock always shows)
  var PG = (location.pathname.match(/\/(overview|reorder|watchlist|summary|sales|moves|opening|analysis|unbilled|returns|uncategorized|others|buy|salesprv|purchaseprv|search)\//) || [])[1] || 'cat';
  var USES = { sales: 'is', analysis: 'is', moves: 'is', opening: 'i', unbilled: 'is', returns: 'is', uncategorized: 'i', others: '', buy: '', salesprv: 's', purchaseprv: 'i' };
  function syncNote(m) {
    if (!m) return; GWO.meta = m; var off = GWO.off(m), offH = istMins(istNow());
    note('off', off ? '&#9888; <b>' + (off.why === 'login' ? 'GoAct did not accept the login.' : off.why === 'captcha' ? 'GoAct asks for a captcha.' : 'GoAct server is down.') + '</b> Only the website stock is syncing: <b>Booked</b> and <b>Free to sell</b> are from ' + when((m.products || {}).syncedAt)
      + ', stock in hand from ' + when((m.items || {}).syncedAt) + '. GoAct is tried again ' + GWO.again(off) + '.'
      + (off.why === 'login' ? ' Check the GoAct user name and password.' : off.why === 'captcha' ? ' Log in to GoAct once by hand.' : '') + (!GWO.sunday() && offH >= 570 && offH < 1230 ? (/^(login|captcha)$/.test(off.why) ? ' Then press Refresh.' : ' Back on already? Press Refresh.') : '') : '');
    var u = USES[PG] === undefined ? 'pis' : USES[PG], p = m.products || {}, i = m.items || {}, s = m.sales || {}, bp = p.ok === false, bi = !off && i.ok === false, bs = !off && s.ok === false;
    var rt = Date.parse(m.retryAt || ''), re = !isNaN(rt) && Date.now() < rt + 25 * 60000 ? ' It is tried again by itself at ' + new Date(rt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) + '.' : ' The next sync tries again.', W = '&#9888; <b>';
    note('p', bp && u.indexOf('p') >= 0 ? W + 'products-export sync failed.</b> Showing older data for <b>Booked</b> and <b>Free to sell</b>, from ' + when(p.syncedAt) + '.' + (bi || off ? '' : ' GoAct stock in hand (3320) is up to date: ' + when(i.syncedAt) + '.') + re : '');
    note('i', bi && u.indexOf('i') >= 0 ? W + 'GoAct 3320 sync failed.</b> Showing older data for <b>' + (/^(sales|analysis|moves|unbilled|returns)$/.test(PG) ? 'stock and Arrived' : PG === 'opening' ? 'opening stock and stock in hand' : PG === 'purchaseprv' ? 'purchases and stock in hand' : 'stock in hand') + '</b>, from ' + when(i.syncedAt) + '.' + (bp || u.indexOf('p') < 0 ? '' : ' Booked / Free to sell are up to date: ' + when(p.syncedAt) + '.') + re : '');
    note('s', bs && u.indexOf('s') >= 0 ? W + 'GoAct 3112 sales report failed' + (s.failedAt ? ' at ' + when(s.failedAt) : '') + '.</b> Showing older data for <b>Sold and sales value</b>, from ' + when(s.syncedAt) + '. The next sync tries again.' : '');
    var r4 = m.returns || {}; note('r', !off && r4.ok === false && u.indexOf('s') >= 0 ? W + 'GoAct 3004 returns report failed' + (r4.failedAt ? ' at ' + when(r4.failedAt) : '') + '.</b> Showing older data for <b>Returns</b>' + (r4.syncedAt ? ', from ' + when(r4.syncedAt) : '') + ', so today\'s returns may be missing. The next sync tries again.' : '');
    var op = m.opening || {}; note('o', !off && op.ok === false && PG === 'opening' ? W + 'GoAct 3332 opening stock report failed' + (op.failedAt ? ' at ' + when(op.failedAt) : '') + '.</b> Showing the last good copy' + (op.syncedAt ? ', from ' + when(op.syncedAt) : '') + '. The next sync tries again.' : '');
  }
  // 4. a data file that does not load is tried twice more, then the last good copy kept in this browser is shown, with a note.
  // Only the site's own data files - never anything sent to the Sheet.
  var LG = null, SAVED = {}, DOWN = 0; try { SAVED = JSON.parse(localStorage.getItem('gwm_lastgood') || '{}') || {}; } catch (e) {}
  function lgOpen() { if (!window.caches) return Promise.reject(new Error('no copy')); return LG || (LG = caches.open('gwm-last-good')); }
  function lgKey(base, name) { return new URL(base + name, location.href).href; }
  function lgSave(key, name, stamp, r) { if (!window.caches || !stamp || SAVED[name] === stamp) return; SAVED[name] = stamp; var c; try { c = r.clone(); } catch (e) { return; }
    c.blob().then(function (b) { setTimeout(function () { lgOpen().then(function (C) { return C.put(key, new Response(b, { headers: { 'x-at': stamp.split('|')[0] } })); }).then(function () { try { localStorage.setItem('gwm_lastgood', JSON.stringify(SAVED)); } catch (e) {} }).catch(function () { delete SAVED[name]; }); }, 2500); }).catch(function () { delete SAVED[name]; }); }
  function safeGet(F, url, o, base, name, stamp) {
    var key = lgKey(base, name), poll = /^(last-sync|sync-log)\.json$/.test(name), n = 0;
    var bad = function (r) { return r.status >= 500 || r.status === 429 || r.status === 408; };
    var back = function (r, err) { DOWN = Date.now(); return lgOpen().then(function (C) { return C.match(key); }).then(function (h) { if (!h) { if (r) return r; throw err; }
        if (!poll) note('net', '&#9888; <b>New data could not be loaded</b> (internet or GitHub problem). Showing the copy saved in this browser from ' + when(h.headers.get('x-at')) + '. <button class="btn sm" onclick="location.reload()">Try again</button>'); return h; }, function () { if (r) return r; throw err; }); };
    var go = function () { return F.call(window, url, o).then(function (r) { if (bad(r)) return again(r); if (r.ok) lgSave(key, name, stamp, r); return r; }, function (e) { return again(null, e); }); };
    var again = function (r, e) { if (n >= 2 || Date.now() - DOWN < 15000) return back(r, e); n++; return new Promise(function (ok) { setTimeout(ok, n === 1 ? 700 : 2000); }).then(go); };
    return go();
  }
  // 5. if one section of a page breaks, the others still show; the strip says so and offers to draw it again
  var BROKE = {};
  function broke(name, e, redo) { BROKE[name] = redo || 0; try { console.error(name, e); } catch (x) {}
    note('js', '&#9888; <b>One part of this page did not load properly.</b> The rest is fine. <button class="btn sm" onclick="GWFIX.again()">Load it again</button> <span style="opacity:.7;font-size:12px">' + txt(name + ': ' + String((e && e.message) || e).slice(0, 90)) + '</span>', 1); }
  window.GWFIX = { note: note, sync: syncNote, again: function () { var B = BROKE, L = Object.keys(B); BROKE = {}; if (L.some(function (k) { return !B[k]; })) { location.reload(); return; } note('js', ''); L.forEach(function (k) { B[k](); }); } };
  document.addEventListener('DOMContentLoaded', function () {
    Object.keys(window).forEach(function (k) { if (!/^render[A-Z]\w*$|^[a-z]+(Render|Draw)$/.test(k)) return; var f = window[k]; if (typeof f !== 'function' || f.gwSafe) return;
      var g = function () { var a = arguments, t = this; try { return f.apply(t, a); } catch (e) { broke(k, e, function () { g.apply(t, a); }); } }; g.gwSafe = 1; try { window[k] = g; } catch (e) {} });
  });
  window.addEventListener('error', function (ev) { if (!ev.error || !ev.filename || ev.filename.indexOf(location.origin) !== 0) return; broke('page', ev.error); });
  // a page prepared in the background (menu.js) and opened after a setting was changed on the page before: read it again with the new choices
  if (document.prerendering) { var pick = function () { var o = []; try { ['gwm_settings', 'gwm_theme', 'gwm_fp', 'gwm_fps', 'gwm_accx', 'gwm_eolapp', 'gwm_rd_ordered', 'gwm_sm_unit', 'gwm_fps2', 'gwm_inc_eol', 'gwm_inc_oth', 'gwm_sm_fps', 'gwm_sm_eol', 'gwm_sm_oth', 'gwm_sm_basis', 'gwm_srfiltmin'].forEach(function (k) { o.push(localStorage.getItem(k)); }); o.push(sessionStorage.getItem('gwm_menu_now')); } catch (e) {} return JSON.stringify(o); }, was = pick();
    document.addEventListener('prerenderingchange', function () { if (pick() !== was) location.reload(); }, { once: true }); }
  // ---- faster loading: data files are asked for once per sync, not on every visit ----
  // Pages ask for data/<file>?t=<now> with no caching. Here that becomes data/<file>?v=<this sync's time>, so the browser reuses
  // what it already has until the next sync changes it (last-sync.json itself is always read fresh, and every sync writes it).
  (function () { var F = window.fetch; if (!F) return; var sp = null, st = 0;
    function stamp(base) { if (!sp || Date.now() - st > 15000) { st = Date.now(); sp = lastSync(base).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (m) { if (m && m.ranAt) { lgSave(lgKey(base, 'last-sync.json'), 'last-sync.json', m.ranAt, { clone: function () { return new Response(JSON.stringify(m)); } }); try { syncNote(m); } catch (e) {} } return m && m.ranAt ? [m.ranAt, (m.items || {}).syncedAt, (m.products || {}).syncedAt].join('|') : ''; }).catch(function () { return ''; }); } return sp; }
    // "is there a newer version of this page?" (asked by the pages and by freshCheck): only the file's fingerprint (ETag, no download) is read; the page itself
    // is downloaded again only when the fingerprint is not the one already checked for this version. Empty answer = nothing newer.
    var PV = 'gwm_pv', pvP = null, pvT = 0;
    function myVer() { var me = document.querySelector('script[src*="settings.js"]'); return (window.PAGE_VER || '') + '|' + (((me && me.getAttribute('src')) || '').match(/[?&]v=(\d+)/) || [])[1]; }
    function pvAll() { try { return JSON.parse(localStorage.getItem(PV) || '{}') || {}; } catch (e) { return {}; } }
    function pageText() {
      if (pvP && Date.now() - pvT < 3000) return pvP; pvT = Date.now(); var P = location.pathname, url = P + '?fresh=' + pvT, none = { cache: 'no-store' };
      return (pvP = F.call(window, url, { method: 'HEAD', cache: 'no-store' }).then(function (h) { return h.ok ? h.headers.get('etag') || '' : ''; }, function () { return ''; }).then(function (e) {
        var k = pvAll()[P]; if (e && k && k.e === e && k.v === myVer()) return '';
        return F.call(window, url, none).then(function (r) { if (!r.ok) return ''; var e2 = r.headers.get('etag') || ''; return r.text().then(function (t) {
          var v = (t.match(/var PAGE_VER = '([^']+)'/) || [])[1] + '|' + (t.match(/settings\.js\?v=(\d+)/) || [])[1];
          if (e2 && v === myVer()) { var A = pvAll(); A[P] = { e: e2, v: v }; try { localStorage.setItem(PV, JSON.stringify(A)); } catch (x) {} } return t; }); }); }));
    }
    var ls = null, lsT = 0;   // last-sync.json, read once for the stamp and for the page itself when both ask at the same moment
    function lastSync(base) { if (!ls || Date.now() - lsT > 1500) { lsT = Date.now(); ls = safeGet(F, base + 'last-sync.json?t=' + lsT, { cache: 'no-store' }, base, 'last-sync.json', ''); } return ls.then(function (r) { return r.clone(); }); }
    if (!/[?&]manual=1/.test(location.search)) stamp(new URL('data/', CAT_SRC0).href);   // asked for while the page is still being read: the data can start as soon as the page asks for it
    window.fetch = function (u, o) {
      if (document.prerendering && typeof u === 'string' && /^https?:/.test(u) && u.indexOf(location.origin + '/') !== 0) { var me = this, A = arguments; return new Promise(function (ok) { document.addEventListener('prerenderingchange', ok, { once: true }); }).then(function () { return F.apply(me, A); }); }   // page prepared in the background (menu.js): the Sheet and GitHub are asked only when it is opened
      if (typeof u === 'string' && window.PAGE_VER && (/^\.\/\?v=\d{13}$/.test(u) || u.indexOf(location.pathname + '?') === 0 && /\?(v|fresh)=\d{13}$/.test(u))) return pageText().then(function (t) { return new Response(t); });
      var m = typeof u === 'string' && u.match(/^(.*?\bdata\/)([\w.-]+\.(?:csv|json|js))\?t=\d+$/);
      if (m && m[2] === 'sales-actual.json' && !(o && o.raw) && !/\/unbilled\//.test(location.pathname)) {   // returns (GoAct 3004) are taken off here, for every page at once
        return Promise.all([window.fetch(u, { cache: 'no-store', raw: 1 }), window.fetch(m[1] + 'sr3004.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
          window.fetch(m[1] + 'arrivals.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })]).then(function (R) {
          if (R[2]) GWA.d = R[2]; if (!R[0].ok) return R[0]; return R[0].json().then(function (j) { try { j = window.GWR.net(j, R[1]); } catch (e) {} return { ok: true, status: 200, json: function () { return Promise.resolve(j); }, text: function () { return Promise.resolve(JSON.stringify(j)); } }; }); });
      }
      if (m && !/^(last-sync|sync-log)\.json$/.test(m[2])) return stamp(m[1]).then(function (s) { if (!s) return safeGet(F, u, o, m[1], m[2], ''); var o2 = {}; for (var k in (o || {})) if (k !== 'cache') o2[k] = o[k]; return safeGet(F, m[1] + m[2] + '?v=' + encodeURIComponent(s), o2, m[1], m[2], s); });
      if (m && m[2] === 'last-sync.json') return lastSync(m[1]).then(function (r) { if (r.ok) { try { r.clone().json().then(syncNote).catch(function () {}); } catch (e) {} } return r; });   // pages left open: the failed-sync note follows every new sync
      return F.apply(window, arguments);
    };
  })();
  var KEY = 'gwm_settings', D = {
    theme: 'manual', accent: '', compact: 0, size: 'n', start: 'overview',
    lowSP: 5, lowFP: 10, lowACC: 10, lowFPG: 10, lowEA: 5, slQuick: 'today', width: 'fit', basis: 'tot', unit: 'model', prio: [],
    rdP: ['HP', 'MP'], rdDays: 7, rdSales: 14, minHP: 10, minMP: 5, minLP: 0, rdBox: 1, poCompany: '', poSup: '', poPrefix: 'GWM-PO', mvTiers: '500:10, 2000:5, 10000:3, 15000:5, 25000:3, 40000:1.5, 1', mvSlow: 60, bands: '10000, 20000, 40000', bigSold: 20,
    watch: [], notify: 0, auto: 0, hide: [], order: [], desk: '', menu: 'side', pan: 'dark'
  };
  var S = {}; try { S = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { S = {}; }
  function get(k) { return S[k] === undefined ? D[k] : S[k]; }
  // Fit window is the default: a 'normal' saved before this change (old pages / old Settings box) goes back to Fit once; after that the choice stays
  if (!S.wv) { if (S.width !== 'fit') delete S.width; S.wv = 2; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  if (!S.mv) { delete S.menu; S.mv = 1; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }   // Menu style: everyone starts on Side once
  // Reorder cover: 7 days is the default since 24 Dec 2026 (14 ordered too much). A 14 saved earlier (Settings > Save stores every choice) goes to 7 once; after that the choice stays
  if (!S.rv) { if (+S.rdDays === 14) delete S.rdDays; S.rv = 1; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  // Phones open in the phone layout since 24 Dec 2026 (phone.js). A Desktop view saved before that (Settings > Save stores every choice) is taken off once; after that the choice stays
  if (!S.dv) { delete S.desk; S.dv = 1; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  // always write on top of the latest saved settings, so another open tab or an older page can't undo a choice made elsewhere
  function set(k, v) { var L = null; try { L = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {} if (L && typeof L === 'object') S = L; S[k] = v; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  var page = /\/reorder\//.test(location.pathname) ? 'RD' : /\/overview\//.test(location.pathname) ? 'OV' : /\/featurephone\//.test(location.pathname) ? 'FP' : /\/accessories\//.test(location.pathname) ? 'ACC' : /\/factoryprice\//.test(location.pathname) ? 'FPG' : 'SP';
  window.GWS = { get: get, set: set, page: page, n: function (k, d) { var v = +get(k); return isFinite(v) && v >= 0 ? v : d; } };
  // ---- categories added on the Uncategorized page (data/cat-map.js, written by every sync) ----
  var CM = window.GW_CATMAP || {}; CM.t = CM.t || {}; CM.x = CM.x || {};
  var MAIN_N = { SP: 'Smartphones', FP: 'Feature phones', ACC: 'Accessories', FPG: 'Factory Price', FPS: 'FP Stock', EA: 'Electronics & Appliances', EOL: 'EOL' };
  function cmKey(mat, mob) { mat = String(mat || '').trim().toUpperCase(); mob = String(mob || '').trim().toUpperCase(); return mob || (mat ? 'MAT=' + mat : ''); }
  function cmWeb(mat, mob) { return CM.t[cmKey(mat, mob)] || null; }
  window.GWC = {
    map: CM, mainName: function (k) { return MAIN_N[k] || (CM.x[k] && CM.x[k].n) || k; },
    web: cmWeb,
    grp: function (main, mob, mat) { var o = cmWeb(mat, mob); return o && o.m === main && o.g ? o.g : ''; },   // mini category picked on the website
    groups: function (main) { var o = {}; Object.keys(CM.t).forEach(function (k) { var e = CM.t[k]; if (e.m === main && e.g) o[e.g] = 1; }); return Object.keys(o).sort(); },
    mains: function () { return Object.keys(CM.x).sort(function (a, b) { return +a.slice(1) - +b.slice(1); }).map(function (k) { return { k: k, n: CM.x[k].n, f: k.toLowerCase() }; }); }
  };

  // new main categories for the pages' category lists: keys, [key, name] pairs, names
  window.CXK = GWC.mains().map(function (m) { return m.k; }); window.CXN = GWC.mains().map(function (m) { return [m.k, m.n]; }); window.CXNM = GWC.mains().map(function (m) { return m.n; });
  // ---- look (applied straight away, before the page draws) ----
  var root = document.documentElement;
  if (get('theme') === 'auto') { try { localStorage.setItem('gwm_theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); } catch (e) {} }
  else if (get('theme') === 'light' || get('theme') === 'dark') { try { localStorage.setItem('gwm_theme', get('theme')); } catch (e) {} }
  var SZ = { s: '0.9', n: '', l: '1.1' }, SZN = [['s', 'Small'], ['n', 'Normal'], ['l', 'Large']];
  function szPct(v) { v = String(v == null ? '' : v); return SZ[v] !== undefined ? Math.round((+SZ[v] || 1) * 100) : (+v >= 60 && +v <= 200 ? Math.round(+v) : 100); }   // Small / Normal / Large or a typed % (60-200)
  // charts: drawn to the real page width, so their text stays the normal size on wide screens
  window.gwChartW = function (d) { var w = (document.querySelector('.wrap') || {}).clientWidth; return w ? Math.max(w < 700 ? 330 : 480, Math.round(w - (w < 700 ? 46 : 70))) : d; };
  var rzW = 0, rzT = 0; window.addEventListener('resize', function () { clearTimeout(rzT); rzT = setTimeout(function () { var w = (document.querySelector('.wrap') || {}).clientWidth || 0; if (Math.abs(w - rzW) > 20){ rzW = w; if (window.gwRedraw) try { window.gwRedraw(); } catch (e) {} } }, 250); });
  document.addEventListener('DOMContentLoaded', function () { rzW = (document.querySelector('.wrap') || {}).clientWidth || 0; });
  function fitOn() { return get('width') !== 'normal'; }
  // ---- Desktop view: the page is laid out like on a PC (1280 wide) and you pinch to zoom. Off on phones (they have their own layout, phone.js), on for tablets; the button changes it.
  // A PC is always desktop, so nothing changes there and the button is not shown.
  function isMob() { try { return matchMedia('(hover: none) and (pointer: coarse)').matches && Math.min(screen.width, screen.height) < 1100; } catch (e) { return false; } }
  function isPhone() { try { return isMob() && Math.min(screen.width, screen.height) < 600; } catch (e) { return false; } }
  function deskOn() { var d = get('desk'); return d === '' || d === null ? !isPhone() : +d !== 0; }
  window.gwNarrow = function () { return matchMedia('(max-width:900px)').matches; };   // the phone layout is on: filter boxes start closed there
  function setVp() { var m = document.querySelector('meta[name=viewport]'); if (!m) return false; if (m._o === undefined) m._o = m.getAttribute('content') || 'width=device-width, initial-scale=1';
    var want = isMob() && deskOn() ? 'width=1280' : m._o; if (m.getAttribute('content') !== want) m.setAttribute('content', want); return true; }
  window.gwsSetVp = setVp;
  if (isMob() && !setVp() && window.MutationObserver) { var vpo = new MutationObserver(function () { if (setVp()) vpo.disconnect(); }); vpo.observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', function () { vpo.disconnect(); setVp(); }); }   // 'fit' (default; old 'wide' / 'full' count as fit) or 'normal' = the old narrower page
  // small look fixes shared by all pages (D = the dark mode prefix)
  function fixCss(D) {
    return '.pill,.codetag{white-space:nowrap}#slFrom,#slTo,#r4From,#r4To{height:27px;box-sizing:border-box}.ovtabs>.muted{align-self:center}' +
      '#tfAll,#tfFull{display:inline-flex;flex-wrap:wrap;gap:8px;align-items:stretch}#tfAll>.btn,#tfFull>.btn{padding:7px 12px;font-size:13px}#tfAll>.fdd>summary,#tfFull>.fdd>summary{padding:8px 12px;font-size:13px}.posup .tbl td:first-child{width:1%;white-space:nowrap}#srTbl:not(:has(th:nth-child(12))) td:nth-child(6){min-width:110px}#srTbl:has(th:nth-child(12)) :is(th,td){padding-left:6px;padding-right:6px}' +
      '.panel h3:has(>.gwqb){justify-content:flex-start}.panel h3:has(>.gwqb):not(:has(>.gwha,>.btn))>.gwqb{margin-right:auto}' +   // "?" stays beside the heading
      '#byPw,#pvPw{padding:8px 12px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);font-size:14px;min-width:0}' +
      'input:focus-visible,select:focus-visible,textarea:focus-visible{outline:2px solid var(--brand,#0f766e);outline-offset:0}' +
      '@media (min-width:901px){#tdSoldQ,#tdRecvQ{width:100%;max-width:320px;box-sizing:border-box}.toolbar #q2,.fbar #mvQ,.fbar #qAct{width:272px}#amTbl th,#amTbl td{padding-left:5px;padding-right:5px}#amTbl th{letter-spacing:0}' +
      '.ovfilt .prio{padding-left:198px!important}.ovfilt .prio>b{width:190px;box-sizing:border-box;margin:0 0 0 -198px}.ovfilt .phint.full{padding-left:0!important}.kpis:has(>:nth-child(8):last-child){grid-template-columns:repeat(4,1fr)}.mv-fr>.agsep~.agsep{min-width:0;margin-left:12px!important}}' +
      D + '[style*="background:#dcfce7"]{background:#143a28!important;color:#86efac!important}' +
      D + '.pill.blue{background:#12344d;color:#7dd3fc}' + D + '.pill.green{background:#143a28;color:#86efac}';
  }
  function applyLook() {
    var st = document.getElementById('gwsStyle') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'gwsStyle' }));
    var a = '', D = ':root[data-theme="dark"] ';   // accent colour is no longer offered
    st.textContent = (a ? ':root,:root[data-theme="dark"]{--brand:' + a + '}' : '') +
      // section tabs (Summary / Unique smartphone / Analysis ...): bold pills that stand out
      '.nav .navbtn{color:var(--ink,#111)!important;background:var(--card,#fff)!important;border:1.5px solid var(--line,#d1d5db)!important;font-weight:800!important;font-size:13px!important;padding:9px 16px!important;border-radius:999px!important;box-shadow:0 1px 2px rgba(0,0,0,.06);transition:transform .12s,box-shadow .12s,border-color .12s}' +
      '.nav .navbtn:hover{border-color:var(--brand,#0f766e)!important;color:var(--brand,#0f766e)!important;transform:translateY(-1px);box-shadow:0 4px 12px rgba(15,118,110,.18)}' +
      '.nav .navbtn.on{background:linear-gradient(135deg,#0f766e,#14b8a6)!important;color:#fff!important;border-color:transparent!important;box-shadow:0 4px 14px rgba(20,184,166,.45)}' +
      '.nav{gap:8px!important;padding:12px 0!important}.gws-fhide{display:none!important}.panel>h3 .gws-ft{flex:0 0 auto}' +
      // section headings inside each page (Stock summary, Sales report, By brand ...): bigger, coloured, with a bar
      '.panel>h3{font-size:15.5px!important;font-weight:900!important;border-left:5px solid var(--brand,#0f766e);padding-left:11px;line-height:1.3}' +
      '.panel>h3>span:first-child{color:var(--brand,#0f766e)}' +
      '.gws-compact td,.gws-compact th{padding-top:3px!important;padding-bottom:3px!important}.gws-compact .panel{padding-top:10px;padding-bottom:10px}' +
      '#gwsBox{position:fixed;inset:0;background:rgba(15,23,42,.55);backdrop-filter:blur(2px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px}' +
      '#gwsBox .gw{background:var(--bg,#f4f6f9);color:var(--ink,#111);border-radius:16px;width:100%;max-width:520px;max-height:92vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.35);font-size:14px}' +
      '#gwsBox .gwh{display:flex;justify-content:space-between;align-items:center;padding:14px 18px;background:var(--card,#fff);border-bottom:1px solid var(--line,#e5e7eb)}' +
      '#gwsBox .gwh b{display:block;font-size:17px}#gwsBox .gwh i{font-style:normal;font-size:12px;color:var(--mut,#6b7280)}' +
      '#gwsBox .gx{border:0;background:var(--soft,#f3f4f6);color:inherit;width:34px;height:34px;border-radius:50%;font-size:15px;cursor:pointer}' +
      '#gwsBox .gwb{overflow:auto;padding:12px 14px;flex:1}' +
      '#gwsBox .gcard{background:var(--card,#fff);border:1px solid var(--line,#e5e7eb);border-radius:12px;padding:4px 14px;margin-bottom:12px}' +
      '#gwsBox .gcard h4{margin:10px 0 4px;font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut,#6b7280);display:flex;gap:8px;align-items:center}' +
      '#gwsBox .grow{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--line,#eee)}#gwsBox h4+.grow{border-top:0}' +
      '#gwsBox .gl{min-width:0}#gwsBox .gl b{display:block;font-weight:600;font-size:14px}#gwsBox .gl i{display:block;font-style:normal;font-size:12px;color:var(--mut,#6b7280);margin-top:1px}' +
      '#gwsBox .gc{display:flex;align-items:center;gap:6px;flex-shrink:0}' +
      '#gwsBox select,#gwsBox input[type=number]{padding:7px 10px;border:1px solid var(--line,#d1d5db);border-radius:8px;background:var(--soft,#f9fafb);color:inherit;font:inherit;font-size:13px}' +
      '#gwsBox input[type=number]{width:64px;text-align:center}#gwsBox input[type=color]{width:38px;height:30px;border:1px solid var(--line,#ddd);border-radius:8px;padding:2px;background:none}' +
      '#gwsBox .gmini{border:1px solid var(--line,#d1d5db);background:var(--soft,#f9fafb);color:inherit;border-radius:8px;padding:5px 9px;font:inherit;font-size:12.5px;cursor:pointer}' +
      '#gwsBox .gsw{position:relative;display:inline-block;width:42px;height:24px;flex-shrink:0}#gwsBox .gsw input{opacity:0;width:0;height:0;position:absolute}' +
      '#gwsBox .gsw i{position:absolute;inset:0;background:#cbd5e1;border-radius:99px;transition:.2s;cursor:pointer}#gwsBox .gsw i:before{content:"";position:absolute;width:18px;height:18px;left:3px;top:3px;background:#fff;border-radius:50%;transition:.2s;box-shadow:0 1px 2px rgba(0,0,0,.3)}' +
      '#gwsBox .gsw input:checked+i{background:var(--brand,#0f766e)}#gwsBox .gsw input:checked+i:before{transform:translateX(18px)}' +
      '#gwsBox .gchips{display:flex;gap:6px}#gwsBox .gchip input{display:none}#gwsBox .gchip span{display:inline-block;padding:6px 11px;border-radius:99px;border:1px solid var(--line,#d1d5db);font-size:12.5px;font-weight:600;cursor:pointer;background:var(--soft,#f9fafb)}' +
      '#gwsBox .gchip input:checked+span{background:var(--brand,#0f766e);border-color:transparent;color:#fff}' +
      '#gwsBox .gseg{display:inline-flex;flex-wrap:wrap;gap:4px;justify-content:flex-end}#gwsBox .gseg button{border:1px solid var(--line,#d1d5db);background:var(--soft,#f9fafb);color:inherit;border-radius:99px;padding:6px 11px;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;white-space:nowrap}' +
      '#gwsBox .gseg button.on{background:var(--brand,#0f766e);border-color:transparent;color:#fff}' +
      '#gwsBox .gnums{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end}#gwsBox .gnums label{display:flex;flex-direction:column;align-items:center;gap:3px;font-size:11px;color:var(--mut,#6b7280);font-weight:600}#gwsBox .gnums input{width:56px}' +
      '#gwsBox .gwide{flex-direction:column;align-items:stretch;gap:8px}#gwsBox .gwide .gc{justify-content:flex-start;flex-shrink:1}#gwsBox .gwide .gnums{justify-content:flex-start}' +
      '#gwsBox input[type=text],#gwsBox textarea{width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid var(--line,#d1d5db);border-radius:8px;background:var(--soft,#f9fafb);color:inherit;font:inherit;font-size:13px}' +
      '#gwsBox details.gcard summary{list-style:none;cursor:pointer}#gwsBox details.gcard summary::-webkit-details-marker{display:none}#gwsBox details.gcard h4 em{margin-left:auto;font-style:normal;text-transform:none;letter-spacing:0;font-weight:600}#gwsBox details[open].gcard h4 em{display:none}#gwsBox details.gcard summary h4{margin-bottom:10px}' +
      '#gwsBox .gnote{font-size:12px;color:var(--mut,#6b7280);margin:0 0 6px}' +
      '#gwsBox .gwp{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--line,#eee)}#gwsBox .gwp span{flex:1;min-width:0;font-size:13px;overflow-wrap:anywhere}' +
      '#gwsBox .gwf{display:flex;justify-content:space-between;align-items:center;padding:12px 18px;background:var(--card,#fff);border-top:1px solid var(--line,#e5e7eb)}' +
      '#gwsBox .glink{border:0;background:none;color:var(--red,#dc2626);font:inherit;font-size:13px;cursor:pointer;padding:6px 0}' +
      '#gwsBox .gsave{border:0;background:var(--brand,#0f766e);color:#fff;font:inherit;font-weight:600;padding:10px 20px;border-radius:10px;cursor:pointer}' +
      '@media (max-width:560px){#gwsBox{padding:0;align-items:flex-end}#gwsBox .gw{max-height:94vh;border-radius:16px 16px 0 0}}' +
      '.gws-hidden{display:none!important}' +
      'button,input,select,textarea{font-family:inherit}' +   // never the computer's own font on a button or box
      // filter rows: a group (name + buttons + box) stays together; .nbx = the box for any other number, as high as the buttons beside it, with OK as soon as something is typed
      '.frow{width:100%;display:flex;flex-wrap:wrap;gap:6px 18px;align-items:center}.fgrp{display:inline-flex;flex-wrap:wrap;gap:6px;align-items:stretch;max-width:100%;margin-right:12px}.frow .fgrp{margin-right:0}.fgrp>.agsep{margin-left:0!important;align-self:center}.gwdt{display:inline-flex;align-items:center;gap:8px;white-space:nowrap}' +
      'input[type=number]{-moz-appearance:textfield;appearance:textfield}input[type=number]::-webkit-inner-spin-button,input[type=number]::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}' +   // no small up / down arrows
      '.nbx{margin:0!important;display:inline-flex;align-items:center;gap:4px;box-sizing:border-box;padding:5px 10px;border:1px solid var(--line,#d1d5db);border-radius:9px;background:var(--card,#fff);color:var(--ink,#111);font-size:12px;font-weight:600;line-height:normal;cursor:text;position:relative}.nbx i{font-style:normal;font-weight:500;color:var(--mut,#6b7280);white-space:nowrap}' +
      '.nbx input[type=number]{width:3.1em;min-width:0;height:auto;margin:0;padding:0;border:0;outline:0;background:none;box-shadow:none;color:inherit;font:inherit;text-align:left}.nbx input[type=number]:not(:placeholder-shown){width:2.2em;text-align:right}.nbx input::placeholder{color:var(--mut,#6b7280);opacity:1;font-weight:500}' +
      '.nbx:hover,.nbx:focus-within{border-color:var(--brand,#0f766e)}.nbx.on:not(.typed){background:var(--brand,#0f766e);border-color:var(--brand,#0f766e);color:#fff}.nbx.on:not(.typed) i{color:inherit}.nbx.on:not(.typed):not(:focus-within) input[type=number]{field-sizing:content;width:auto;min-width:1ch;text-align:left}.nbx.big{font-size:13px;padding:7px 12px;border-radius:8px;align-self:stretch}.nbx.big:focus-within{border-color:#2563eb}.nbx.big.on:not(.typed){background:#2563eb;border-color:#2563eb}' +
      '.nbx .nok{display:none;align-self:stretch;margin:-5px -10px -5px 5px!important;padding:0 11px!important;border:0!important;border-radius:0 8px 8px 0!important;background:var(--brand,#0f766e)!important;color:#fff!important;font:inherit!important;font-weight:700!important;cursor:pointer}.nbx.typed .nok{display:block}.nbx.typed{border-color:var(--brand,#0f766e)}.nbx.bad,.nbx.bad:focus-within{border-color:var(--red,#dc2626)}.nbx.bad i{color:var(--red,#dc2626);font-weight:700}' +
      // light labels get a dark look in dark mode
      D+'.pp.g,'+D+'.tag.best{background:#143a28;color:#86efac}'+D+'.pp.a,'+D+'.tag.slow{background:#3a2d10;color:#fcd34d}'+D+'.pp.r,'+D+'.tag.order,'+D+'.tag.missed{background:#431c1f;color:#fca5a5}'+D+'.tag.dead{background:#2a3650;color:#cbd5e1}'+D+'.tag.ok{background:#12344d;color:#7dd3fc}'+D+'.tag.new{background:#2e2350;color:#c4b5fd}'+D+'.ovlist span.o{border-color:#7f3a3a}'+D+'.ovlist span.b{border-color:#2f6b47}' +
      fixCss(D) +
      (fitOn() ? '.wrap{max-width:none!important}@media (min-width:1200px){.wrap{padding-left:28px!important;padding-right:28px!important}}' : '') +   // Fit window: every page uses the whole screen width
      '.gws-wbtn{white-space:nowrap}';
    root.classList.toggle('gws-compact', !!get('compact'));
    var zp = szPct(get('size')); root.style.zoom = zp === 100 ? '' : String(zp / 100);
  }
  applyLook();
  // ---- boxes that fill in a moment later (numbers, lists) keep the height they had on the last visit, so the page does not jump while it loads. Let go at the first tap or key, or after 6 seconds ----
  (function () { var K = 'gwm_h2', id, live = true, st, wide = function () { return isMob() ? screen.width : window.innerWidth; };   // a phone reports a wrong page width (980) for a moment while it opens a page, and "resizes" when its address bar hides: neither may let go of the heights
    try { if ((window.top !== window && window.name !== 'gwfs')) return; } catch (e) { return; } try { localStorage.removeItem('gwm_h'); } catch (e) {}   // gwm_h: heights from before the Reorder box got shorter
    id = location.pathname.replace(/index\.html$/, '') + ((location.search.match(/[?&]c=(c\d+)/i) || [])[1] || '') + '|' + wide() + '|' + get('size') + '|' + get('width') + '|' + (deskOn() ? 1 : 0);
    var all = function () { try { return JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { return {}; } }, H = all()[id] || {};
    var css = Object.keys(H).map(function (k) { return '#' + k + '{min-height:' + H[k] + 'px}'; }).join('');
    if (css) { st = document.createElement('style'); st.textContent = '@media screen{' + css + '}'; document.head.appendChild(st); }
    var w0 = wide(), off = function (ev) { if (!live || ev && ev.type === 'resize' && isMob() && wide() === w0) return; live = false; if (st) st.remove(); ['pointerdown', 'keydown', 'click', 'resize'].forEach(function (e) { window.removeEventListener(e, off, true); }); };
    ['pointerdown', 'keydown', 'click', 'resize'].forEach(function (e) { window.addEventListener(e, off, true); }); setTimeout(function () { off(); }, 6000);
    var keep = function () { if (performance.now() < 2500 || document.documentElement.classList.contains('gwsolo')) return; off(); var o = {}, n = 0, y = window.scrollY;   // measured when leaving the page
      [].forEach.call(document.querySelectorAll('.wrap div[id],.wrap section[id],.wrap p[id]'), function (e) { if (n > 40 || !/^[A-Za-z][\w-]*$/.test(e.id) || !e.offsetParent || e.closest('.top,.pobox')) return; var r = e.getBoundingClientRect(); if (r.height < 24 || r.height > 3000 || r.top + y > 1600 || getComputedStyle(e).display === 'inline') return; o[e.id] = Math.floor(e.offsetHeight); n++; });
      if (!n) return; var A = all(); A[id] = o; var k = Object.keys(A); while (k.length > 40) delete A[k.shift()]; try { localStorage.setItem(K, JSON.stringify(A)); } catch (e) {} };
    window.addEventListener('pagehide', keep);
  })();

  // ---- panels: hide / order (Overview panels, or the Summary tab on the other pages) ----
  var HK = page === 'OV' ? 'hide' : 'hide_' + page, OK = page === 'OV' ? 'order' : 'order_' + page;
  function ttl(p) { var s = p.querySelector('h3 > span'); return !s ? '' : s.id === 'hpTitle' ? 'Availability (HP / MP / LP / All stock)' : s.textContent.replace(/⇩\s*CSV/g, '').trim(); }
  function ovPanels() {
    if (page === 'RD') return [];
    var els = page === 'OV' ? document.querySelectorAll('.wrap > .panel:not(#rdPanel)') : document.querySelectorAll('#tab-summary > .panel, #tab-summary > .grid2');
    return [].slice.call(els).filter(function (p) { return ['syncPanel','mmPanel','sfPanel','amPanel','isPanel','ovFilt','tdPanel'].indexOf(p.id) < 0; }).map(function (p) {   // only the Overview's own panels move - the Filters panel stays on top
      var k = p.classList.contains('grid2') ? [].slice.call(p.children).map(ttl).filter(Boolean).join(' + ') : ttl(p);
      return { el: p, k: k };
    }).filter(function (x) { return x.k && !(x.el.classList.contains('frOnly') && getComputedStyle(x.el).display === 'none' && !x.el.classList.contains('gws-hidden')); });
  }
  function applyPanels() {
    var ps = ovPanels(), order = get(OK) || [], hide = get(HK) || []; if (!ps.length) return;
    var parent = ps[0].el.parentNode, mark = document.createComment('gws');
    parent.insertBefore(mark, ps[0].el);
    // a panel missing from the saved order (e.g. a new one) stays next to the panel it follows on the page, not at the bottom
    var key = ps.map(function (x, i) { var o = order.indexOf(x.k); if (o >= 0) return o;
      for (var j = i - 1; j >= 0; j--) { var oj = order.indexOf(ps[j].k); if (oj >= 0) return oj + 0.5 + i / 1e4; }
      return -1 + i / 1e4; });
    var sorted = ps.slice().sort(function (a, b) { return key[ps.indexOf(a)] - key[ps.indexOf(b)]; });
    sorted.forEach(function (x) { parent.insertBefore(x.el, mark); x.el.classList.toggle('gws-hidden', hide.indexOf(x.k) >= 0); });
    parent.removeChild(mark);
  }

  // ---- auto refresh ----
  function autoRefresh() {
    var m = +get('auto'); if (!m) return;
    setInterval(function () {
      if (document.getElementById('gwsBox')) return;
      if (typeof window.load === 'function' && page === 'OV') window.load();
      else if (typeof window.refreshReport === 'function') window.refreshReport();
      else location.reload();
    }, m * 60000);
  }

  // ---- settings window ----
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  // controls: chip buttons only (no dropdowns or tick boxes)
  function seg(k, opts) { return '<span class="gseg" data-seg="' + k + '">' + opts.map(function (o) { return '<button type="button" data-v="' + o[0] + '"' + (String(k === 'desk' ? (deskOn() ? 1 : 0) : get(k)) === String(o[0]) ? ' class="on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</span>'; }
  function tog(k) { return seg(k, [[0, 'Off'], [1, 'On']]); }
  function multi(k, vals) { return '<span class="gseg gmulti" data-multi="' + k + '">' + vals.map(function (v) { return '<button type="button" data-v="' + v + '"' + (get(k).indexOf(v) >= 0 ? ' class="on"' : '') + '>' + v + '</button>'; }).join('') + '</span>'; }
  function numIn(k) { return '<input type="number" min="0" inputmode="numeric" data-k="' + k + '" data-num="1" value="' + esc(get(k)) + '">'; }
  function nums(list) { return '<span class="gnums">' + list.map(function (x) { return '<label><span>' + x[1] + '</span>' + numIn(x[0]) + '</label>'; }).join('') + '</span>'; }
  function row(t, hint, ctl, wide) { return '<div class="grow' + (wide ? ' gwide' : '') + '"><div class="gl"><b>' + t + '</b>' + (hint ? '<i>' + hint + '</i>' : '') + '</div><div class="gc">' + ctl + '</div></div>'; }
  function card(icon, t, body, fold) { return fold ? '<details class="gcard"><summary><h4><span>' + icon + '</span>' + t + '<em>tap to open</em></h4></summary>' + body + '</details>' : '<section class="gcard"><h4><span>' + icon + '</span>' + t + '</h4>' + body + '</section>'; }
  var PNAME = { OV: 'Overview', SP: 'Smartphones', FP: 'Feature phones', ACC: 'Accessories', FPG: 'Factory Price', RD: 'Reorder list' };
  function open() {
    var b = document.createElement('div'); b.id = 'gwsBox';
    var h = '<div class="gw"><div class="gwh"><div><b>&#9881; Settings</b><i>Saved on this device only - nothing is sent anywhere</i></div><button class="gx" data-act="close">&#10005;</button></div><div class="gwb">' +
      card('&#127912;', 'Look',
        row('Theme', '', seg('theme', [['manual', 'Button'], ['light', 'Light'], ['dark', 'Dark'], ['auto', 'Device']])) +
        row('Default menu style', 'what the site opens with on this browser; Side = panel on the left, Top = rows on top. For a quick change use the Menu style button', seg('menu', [['side', 'Side'], ['top', 'Top']])) +
        row('Side panel colour', 'only the panel on the left; also on the sun / moon button at its top', seg('pan', [['dark', 'Black'], ['light', 'Light']])) +
        row('Text size', 'also on the Font size button at the top', seg('size', SZN)) +
        row('Compact tables', 'more rows on screen', tog('compact')) +
        row('Page width', 'Fit window = the whole screen on any size; Normal = the old narrower page', seg('width', [['fit', 'Fit window'], ['normal', 'Normal']])) +
        (isMob() ? row('Desktop view', 'phone / tablet only: show pages like on a PC (pinch to zoom)', seg('desk', [[1, 'On'], [0, 'Off']])) : '')) +
      card('&#128230;', 'Stock',
        row('Low stock', 'this many or fewer left', nums([['lowSP', 'Phones'], ['lowFP', 'Feature'], ['lowACC', 'Acc.'], ['lowFPG', 'FP'], ['lowEA', 'Elec.']]), true) +
        row('Priority at start', 'none picked = all', multi('prio', ['HP', 'MP', 'LP'])) +
        row('Sales box on Overview opens on', '', seg('slQuick', [['today', 'Today'], ['yday', 'Yesterday'], ['7', '7 days'], ['month', 'Month']]))) +
      card('&#128722;', 'Reorder list',
        row('Priorities', '', multi('rdP', ['HP', 'MP', 'LP'])) +
        row('Order enough for', 'Cover on the Reorder list - changes Order, not Per day', seg('rdDays', [[7, '7 days'], [14, '14 days'], [30, '30 days']])) +
        row('Sales speed from', 'Per day = the last ... days (14 = same as the Sheet)', seg('rdSales', [[7, '7'], [14, '14'], [30, '30'], [90, '90']])) +
        row('Always keep at least', '0 = off', nums([['minHP', 'HP'], ['minMP', 'MP'], ['minLP', 'LP']])) +
        row('Round orders up to boxes of', '1 = no rounding', numIn('rdBox'))) +
      card('&#128276;', 'Alerts &amp; refresh',
        row('Highlight big sellers', 'sold this many or more today', numIn('bigSold')) +
        row('Watchlist notifications', 'out of / back in stock, while Overview is open', tog('notify')) +
        row('Refresh the data by itself', '', seg('auto', [[0, 'Off'], [15, '15 min'], [30, '30 min'], [60, '1 hr']]))) +
      card('&#9881;&#65039;', 'Advanced: moving speed &amp; price gaps',
        row('Fast moving by price', '&#8377;price:sold per day, e.g. 500:10 = under &#8377;500 sells 10 a day. Slow = under a tenth', '<input type="text" data-k="mvTiers" value="' + esc(get('mvTiers')) + '">', true) +
        row('Slow moving when stock lasts over', 'days. Dead = 0 sold in 30 days', numIn('mvSlow')) +
        row('Smartphone price gaps (&#8377;)', 'e.g. 10000, 20000, 40000', '<input type="text" inputmode="numeric" data-k="bands" value="' + esc(get('bands')) + '">', true), true) +
      card('&#128221;', 'Purchase orders',
        row('Company details on the PO', 'name, address, GSTIN, phone - one per line', '<textarea data-k="poCompany" rows="3">' + esc(get('poCompany')) + '</textarea>', true) +
        row('Supplier for each brand', 'one per line, e.g. SAMSUNG = ABC Distributors', '<textarea data-k="poSup" rows="3">' + esc(get('poSup')) + '</textarea>', true) +
        row('PO number starts with', '', '<input type="text" data-k="poPrefix" value="' + esc(get('poPrefix')) + '">'), true);
    var ps = ovPanels(), hide = get(HK) || [];
    if (ps.length) h += card('&#9776;', 'Sections on this page' + (page === 'OV' ? '' : ' (' + PNAME[page] + ' - Summary tab)'),
      '<p class="gnote">Tap Shown / Hidden &middot; arrows to move</p>' + ps.map(function (x) {
        return '<div class="gwp"><span class="gseg"><button type="button" data-panel="' + esc(x.k) + '"' + (hide.indexOf(x.k) < 0 ? ' class="on"' : '') + '>' + (hide.indexOf(x.k) < 0 ? 'Shown' : 'Hidden') + '</button></span><span>' + esc(x.k) + '</span><button class="gmini" data-up="1">&#8593;</button><button class="gmini" data-dn="1">&#8595;</button></div>';
      }).join(''));
    h += '</div><div class="gwf"><button class="glink" data-act="reset">Reset all</button><button class="gsave" data-act="apply">Save &amp; apply</button></div></div>';
    b.innerHTML = h; document.body.appendChild(b); document.body.style.overflow = 'hidden';
    function close() { b.remove(); document.body.style.overflow = ''; }
    b.addEventListener('click', function (e) {
      var t = e.target.closest('button') || e.target, act = t.getAttribute && t.getAttribute('data-act');
      if (e.target === b || act === 'close') return close();
      if (t.hasAttribute && t.hasAttribute('data-panel')) { var on = !t.classList.contains('on'); t.classList.toggle('on', on); t.textContent = on ? 'Shown' : 'Hidden'; return; }
      if (t.hasAttribute && t.hasAttribute('data-v')) { var g = t.parentNode;
        if (g.hasAttribute('data-multi')) t.classList.toggle('on');
        else [].forEach.call(g.children, function (x) { x.classList.toggle('on', x === t); });
        return; }
      if (act === 'reset') { if (confirm('Reset all settings (watchlist included) on this device?')) { try { localStorage.removeItem(KEY); sessionStorage.removeItem('gwm_menu_now'); } catch (x) {} location.reload(); } return; }
      if (t.hasAttribute && (t.hasAttribute('data-up') || t.hasAttribute('data-dn'))) {
        var r = t.closest('.gwp');
        if (t.hasAttribute('data-up') && r.previousElementSibling && r.previousElementSibling.classList.contains('gwp')) r.parentNode.insertBefore(r, r.previousElementSibling);
        else if (t.hasAttribute('data-dn') && r.nextElementSibling && r.nextElementSibling.classList.contains('gwp')) r.parentNode.insertBefore(r.nextElementSibling, r);
        return;
      }
      if (act === 'apply') { var mn = get('menu');
        [].forEach.call(b.querySelectorAll('[data-k]'), function (el) {
          var k = el.getAttribute('data-k');
          if (el.dataset.num) set(k, Math.max(0, Math.round(+el.value || 0)));
          else set(k, /^(rdDays|rdSales|auto)$/.test(k) ? +el.value : el.value);
        });
        [].forEach.call(b.querySelectorAll('[data-seg]'), function (g) { var o = g.querySelector('.on'); if (!o) return; var k = g.getAttribute('data-seg'), v = o.getAttribute('data-v');
          set(k, /^(rdDays|rdSales|auto|compact|notify|desk)$/.test(k) ? +v : v); });
        [].forEach.call(b.querySelectorAll('[data-multi]'), function (g) { set(g.getAttribute('data-multi'), [].slice.call(g.querySelectorAll('.on')).map(function (x) { return x.getAttribute('data-v'); })); });
        var pb = [].slice.call(b.querySelectorAll('[data-panel]'));
        if (pb.length) { set(HK, pb.filter(function (x) { return !x.classList.contains('on'); }).map(function (x) { return x.getAttribute('data-panel'); })); set(OK, pb.map(function (x) { return x.getAttribute('data-panel'); })); }
        if (get('menu') !== mn) { try { sessionStorage.removeItem('gwm_menu_now'); } catch (x) {} }   // a new default is used straight away
        if (get('notify') && window.Notification && Notification.permission === 'default') Notification.requestPermission();
        location.reload();
      }
    });
  }
  window.gwsOpen = open;
  // ---- the box for any other number (.nbx). On the pages it counts after OK or Enter; in a pop-up the pop-up's own button confirms it ----
  function nbx(e) { return e && e.closest ? e.closest('.nbx') : null; }
  function nbUnit(b, bad) { var i = b.querySelector('i'), n = b.querySelector('input'); if (!i.getAttribute('data-u')) i.setAttribute('data-u', i.textContent); b.classList.toggle('bad', bad); i.textContent = bad ? n.min + ' to ' + n.max : i.getAttribute('data-u'); }
  window.gwNumV = function (e) { var n = nbx(e).querySelector('input'); return n.value.trim() === '' ? NaN : Math.round(+n.value); };
  window.gwNumOk = function (e) { var b = nbx(e), n = b.querySelector('input'), v = window.gwNumV(e), ok = v >= +n.min && v <= +n.max; nbUnit(b, !ok); if (ok) b.classList.remove('typed'); else if (n.focus) n.focus(); return ok; };
  // pop-ups: a number typed is the choice straight away, so the buttons beside it are not lit any more
  window.gwNum = function (i) { var b = nbx(i), v = window.gwNumV(i); nbUnit(b, i.value !== '' && !(v >= +i.min && v <= +i.max)); if (i.value === '') return b.classList.remove('on'); b.classList.add('on'); [].forEach.call(b.parentNode.querySelectorAll('button'), function (x) { x.style.background = x.style.borderColor = x.style.color = ''; }); };
  document.addEventListener('input', function (e) { var b = nbx(e.target); if (!b || !b.querySelector('.nok')) return; nbUnit(b, false); b.classList.toggle('typed', e.target.value !== '' && e.target.value !== e.target.getAttribute('data-v')); });
  document.addEventListener('keydown', function (e) { var b = nbx(e.target), k = b && b.querySelector('.nok'); if (!k || e.target.tagName !== 'INPUT') return;
    if (e.key === 'Enter') { e.preventDefault(); if (b.classList.contains('typed')) k.click(); } else if (e.key === 'Escape') { e.target.value = e.target.getAttribute('data-v'); nbUnit(b, false); b.classList.remove('typed'); e.target.blur(); } });
  document.addEventListener('focusout', function (e) { var b = nbx(e.target); if (b && b.querySelector('.nok') && e.target.value === '') e.target.value = e.target.getAttribute('data-v'); });
  document.addEventListener('click', function (e) { var b = nbx(e.target); if (b && !e.target.closest('button,input')) b.querySelector('input').focus(); });

  document.addEventListener('DOMContentLoaded', function () {
    var bar = document.querySelector('.topbar-actions');
    if (bar) { var btn = document.createElement('button'); btn.className = 'btn sm topbtn'; btn.id = 'gwsSetBtn'; btn.innerHTML = '&#9881; Settings'; btn.onclick = open; bar.insertBefore(btn, document.getElementById('themeBtn') || null);
      var wb = document.createElement('button'); wb.className = 'btn sm topbtn gws-wbtn'; wb.id = 'gwsWidthBtn';
      var wl = function () { wb.innerHTML = fitOn() ? '&#8596; Fit window' : '&#9645; Normal width'; wb.title = fitOn() ? 'Pages use the whole screen - tap for the old narrower page' : 'Old narrower page - tap to fit the whole screen'; };
      wl(); wb.onclick = function () { set('width', fitOn() ? 'normal' : 'fit'); applyLook(); wl(); window.dispatchEvent(new Event('resize')); };
      var tb0 = document.getElementById('themeBtn'); bar.insertBefore(wb, tb0 ? tb0.nextSibling : null);
      // Font size menu: Small / Normal / Large / custom %
      var fw = document.createElement('span'); fw.className = 'gws-fz'; fw.style.cssText = 'position:relative;display:inline-block';
      var fb = document.createElement('button'); fb.className = 'btn sm topbtn'; fb.id = 'gwsFontBtn'; fw.appendChild(fb);
      var fm = document.createElement('div'); fm.id = 'gwsFontMenu'; fm.style.cssText = 'display:none;position:absolute;top:calc(100% + 6px);right:0;z-index:9998;background:var(--card,#fff);color:var(--ink,#111);border:1px solid var(--line,#e5e7eb);border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.18);padding:6px;min-width:150px;text-align:left';
      fw.appendChild(fm);
      var fl = function () { var v = String(get('size')), k = SZ[v] !== undefined, n = k ? (SZN.filter(function (x) { return x[0] === v; })[0] || SZN[1])[1] : szPct(v) + '%'; fb.innerHTML = 'Font size: ' + n; fb.title = 'Text size';
        fm.innerHTML = SZN.map(function (x) { return '<button data-v="' + x[0] + '" style="display:block;width:100%;text-align:left;border:0;border-radius:8px;padding:8px 10px;cursor:pointer;font:inherit;font-size:' + ({ s: 12, n: 14, l: 16, xl: 18 }[x[0]]) + 'px;background:' + (x[0] === v ? 'var(--brand,#0f766e);color:#fff' : 'transparent;color:inherit') + '">' + x[1] + '</button>'; }).join('')
          + '<div style="border-top:1px solid var(--line,#e5e7eb);margin-top:6px;padding:8px 6px 4px;font-size:12px;color:var(--mut,#6b7280)">Custom size<div style="display:flex;gap:6px;align-items:center;margin-top:5px"><input id="gwsFontNum" type="number" min="60" max="200" step="5" value="' + szPct(v) + '" style="width:70px;padding:6px 8px;border:1px solid var(--line,#d1d5db);border-radius:8px;background:var(--soft,#f9fafb);color:var(--ink,#111);font:inherit;text-align:center"><span>%</span><button data-c="1" style="border:0;border-radius:8px;padding:6px 10px;cursor:pointer;font:inherit;font-weight:600;background:var(--brand,#0f766e);color:#fff">Apply</button></div><div style="margin-top:4px;font-size:11px">60 to 200 - Normal is 100</div></div>'; };
      fl(); fb.onclick = function (e) { e.stopPropagation(); fm.style.display = fm.style.display === 'none' ? 'block' : 'none'; };
      var fset = function (v) { set('size', v); applyLook(); fl(); fm.style.display = 'none'; window.dispatchEvent(new Event('resize')); };
      var fnum = function () { var n = Math.round(+document.getElementById('gwsFontNum').value); if (!(n >= 60 && n <= 200)) { document.getElementById('gwsFontNum').style.borderColor = '#dc2626'; return; } fset(n === 100 ? 'n' : n === 90 ? 's' : n === 110 ? 'l' : String(n)); };
      fm.onclick = function (e) { e.stopPropagation(); var t = e.target.closest('button[data-v]'); if (t) return fset(t.getAttribute('data-v')); if (e.target.closest('button[data-c]')) fnum(); };
      fm.onkeydown = function (e) { if (e.key === 'Enter' && e.target.id === 'gwsFontNum') fnum(); };
      document.addEventListener('click', function () { fm.style.display = 'none'; });
      bar.insertBefore(fw, wb.nextSibling);
      if (isMob()) { var db = document.createElement('button'); db.className = 'btn sm topbtn'; db.id = 'gwsDeskBtn';
        var dl = function () { db.innerHTML = '&#128421; Desktop view: ' + (deskOn() ? 'On' : 'Off'); db.title = deskOn() ? 'Page looks like on a PC - pinch to zoom. Tap for the phone layout' : 'Phone layout - tap to show the page like on a PC'; };
        dl(); db.onclick = function () { set('desk', deskOn() ? 0 : 1); dl(); setVp(); window.scrollTo(0, 0); window.dispatchEvent(new Event('resize')); };
        bar.insertBefore(db, fw.nextSibling); } }
    if (get('theme') !== 'manual') { var tb = document.getElementById('themeBtn'); if (tb) tb.style.display = 'none'; }
    if (get('theme') === 'auto' && window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) { if (window.applyTheme) window.applyTheme(e.matches ? 'dark' : 'light'); });
    applyPanels(); autoRefresh(); sundayNote(); catNav(); freshCheck(); setTimeout(freshCheck, 4000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) freshCheck(); });
  });
  // width / theme picked in another tab: follow it here straight away
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY) return; try { S = JSON.parse(e.newValue || '{}') || {}; } catch (x) { return; }
    applyLook(); var wb = document.getElementById('gwsWidthBtn'); if (wb) wb.innerHTML = fitOn() ? '&#8596; Fit window' : '&#9645; Normal width'; var fb2 = document.getElementById('gwsFontBtn'); if (fb2) { var v2 = String(get('size')); fb2.innerHTML = 'Font size: ' + (SZ[v2] !== undefined ? (SZN.filter(function (x) { return x[0] === v2; })[0] || SZN[1])[1] : szPct(v2) + '%'); } window.dispatchEvent(new Event('resize'));
  });
  // an old copy of this page kept by the browser: fetch the new one and reload (at most once a minute)
  var fcAt = 0;
  function freshCheck() {
    if (Date.now() - fcAt < 60000 || /[?&](mini|manual)=1/.test(location.search)) return; fcAt = Date.now();
    var me = document.querySelector('script[src*="settings.js"]'), myV = me ? ((me.getAttribute('src').match(/[?&]v=(\d+)/) || [])[1] || '') : '';
    fetch(location.pathname + '?fresh=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      if (!t) return; var pv = (t.match(/var PAGE_VER = '([^']+)'/) || [])[1], sv = (t.match(/settings\.js\?v=(\d+)/) || [])[1];
      var old = (pv && window.PAGE_VER && pv !== window.PAGE_VER) || (sv && myV && sv !== myV); if (!old) return;
      var k = 'gwmFresh' + (pv || '') + (sv || ''); try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); } catch (e) {}
      Promise.all([fetch(location.pathname + location.search, { cache: 'reload' }).catch(function () {}), sv ? fetch(new URL('settings.js?v=' + sv, CAT_SRC0).href, { cache: 'reload' }).catch(function () {}) : 0])
        .then(function () { location.reload(); });
    }).catch(function () {});
  }
  // the note in the header, from Saturday 8:30 PM to the end of Sunday; it comes and goes by itself on a page left open
  function sundayNote() {
    var d = istNow(), on = GWO.sunday() || (d.getUTCDay() === 6 && istMins(d) >= 20 * 60 + 30), sp = document.getElementById('sunNote');
    document.documentElement.classList.toggle('gw-sun', GWO.sunday());
    if (!on) { if (sp) sp.remove(); return; }
    var u = document.getElementById('updatedAt'); if (!u) return;
    if (!sp) { sp = document.createElement('span'); sp.id = 'sunNote';
      sp.style.cssText = 'display:inline-block;margin:4px 6px;padding:5px 10px;border-radius:9px;font-size:12.5px;font-weight:600;background:rgba(245,158,11,.15);border:1px solid rgba(245,158,11,.45);color:inherit';
      u.parentNode.insertBefore(sp, u.nextSibling); }
    if (sp.textContent !== GWO.note()) sp.textContent = GWO.note();
  }
  setInterval(sundayNote, 30000);
  // Checks & Uploads: Stock mismatch and Sales fixes live there (they were buttons in the toolbar)
  (function () { var st = document.createElement('style'); st.textContent = '#mmBtn.topbtn,#sfBtn.topbtn{display:none!important}#catSw .catsw{flex-wrap:wrap;justify-content:center}'; (document.head || document.documentElement).appendChild(st); })();
  // Next to them in the menu: only what is new since the page was last opened in this browser ("3 new"), never the total (owner's choice).
  // gwNew(k, keys, open): k = mm / sf, keys = what is on the list now, open = the owner is looking at it. Gives back the entries that are new on this visit.
  var CHK = { mm: '&#9888; Stock mismatch', sf: '&#10003; Sales fixes' }, chkGet = function (k) { try { return JSON.parse(localStorage.getItem('gwm_' + k)); } catch (e) { return null; } }, chkSet = function (k, v) { try { localStorage.setItem('gwm_' + k, JSON.stringify(v)); } catch (e) {} };
  function chkLabel(k) { var n = +chkGet(k + 'New') || 0; return CHK[k] + (n ? ' <b title="New since you last opened it">' + n + ' new</b>' : ''); }
  window.gwNew = function (k, keys, open) {
    var seen = chkGet(k + 'Seen'), was = {}, now = gwNew[k] = gwNew[k] || {}; if (!Array.isArray(seen)) chkSet(k + 'Seen', seen = keys);   // the first time everything counts as seen
    seen.forEach(function (x) { was[x] = 1; }); var L = keys.filter(function (x) { return !was[x]; });
    if (open) { L.forEach(function (x) { now[x] = 1; }); if (L.length || seen.length !== keys.length) chkSet(k + 'Seen', keys); L = []; }
    chkSet(k + 'New', L.length); var b = document.getElementById(k + 'Btn'), h = chkLabel(k); if (b && b.getAttribute('data-h') !== h) { b.setAttribute('data-h', h); b.innerHTML = h; }
    return now;
  };
  // Uncategorized is in the menu only while a named GoAct category waits for a place (cat-map.js: wait, written by every sync), and on its own page
  var UNCP = /\/uncategorized\//.test(location.pathname), UNC = UNCP || (window.GW_CATMAP || {}).wait > 0;
  if (!UNC) { var us = document.createElement('style'); us.textContent = '#catSw a[data-c="uncategorized"]{display:none}'; document.head.appendChild(us); }   // before the page is drawn, so the menu does not jump
  function checksNav() {
    var u = document.querySelector('#catSw a[data-c="uncategorized"]'), row = u && u.parentNode; if (!row || row.getAttribute('data-ck')) return; row.setAttribute('data-ck', '1'); if (!UNC) row.removeChild(u);
    var add = function (id, html, href, on) { var a = document.createElement('a'); if (id) a.id = id; a.innerHTML = html; a.href = new URL(href, CAT_SRC0).href; if (on) a.className = 'on'; row.appendChild(a); return a; };
    var onR = /\/returns\//.test(location.pathname);
    [['mmBtn', 'mm', 'toggleMM'], ['sfBtn', 'sf', 'toggleSF']].forEach(function (x) { var b = document.getElementById(x[0]), h = chkLabel(x[1]); if (!b) return; b.parentNode.removeChild(b);
      var a = add(x[0], h, 'overview/#' + x[1]); if (typeof window[x[2]] === 'function' && document.getElementById(x[1] + 'Panel')) a.onclick = function () { window[x[2]](); return false; }; });
    add('rtNav', '&#8617; Returns', 'returns/', onR);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', checksNav); else checksNav();
// Returns (GoAct report 3004, data/sr3004.json) worked into the 3112 numbers when they are read; the saved 3112 file itself is never changed.
// A return comes off sold and its amount off the sales value on the day it came back, so an item can go below 0 on a day with more returns than sales.
// S.ret = { day: { code: { q, v } } } = taken off here.
function gwNet(S, R) {
  var D = (R || {}).days || {}, days = Object.assign({}, S.days), vals = Object.assign({}, S.vals), fp = Object.assign({}, S.fp), fpv = Object.assign({}, S.fpv), ret = {}, r2 = function (n) { return Math.round(n * 100) / 100; };
  Object.keys(D).forEach(function (d) { var L = D[d].ret || {}; if (!days[d] || !Object.keys(L).length) return;   // a day without a 3112 report has no billed units to take them off
    [days, vals, fp, fpv].forEach(function (o) { if (o[d]) o[d] = Object.assign({}, o[d]); }); ret[d] = {};
    Object.keys(L).forEach(function (c) { var q = L[c].q, v = L[c].v || 0, n = (days[d][c] || 0) - q, f = (fp[d] || {})[c] || 0, left = Math.max(0, n), fv = (fpv[d] || {})[c];
      days[d][c] = n; if (vals[d]) vals[d][c] = r2((vals[d][c] || 0) - v);
      if (f > left) { fp[d][c] = left; if (fv !== undefined) fpv[d][c] = r2(fv * left / f); }
      ret[d][c] = { q: q, v: v }; }); });
  return Object.assign({}, S, { days: days, vals: vals, fp: fp, fpv: fpv, ret: ret });
}
  // the returns of a period for the Sold / Arrived lists: codes = item codes of the row, from / to = yyyy-mm-dd (India), side 's' sold or 'a' arrived, n = the number shown on the row
  window.GWR = { d: null, load: function (cb) { var me = this; if (me.d) { if (cb) cb(); return; } if (me.wait) { me.wait.push(cb); return; } me.wait = [cb];
      fetch(new URL('data/sr3004.json?t=' + Date.now(), CAT_SRC0).href, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (j) { if (j) me.d = j; var w = me.wait; me.wait = null; if (j) w.forEach(function (f) { if (f) f(); }); }); },
    net: function (S, d) { if (d) this.d = d; return gwNet(S, d); },
    map: function (from, to) { var o = {}, D = (this.d || {}).days || {}; Object.keys(D).forEach(function (d) { if (d < from || d > to) return; var L = D[d].ret || {}; for (var c in L) o[c] = (o[c] || 0) + L[c].q; }); return o; },
    sum: function (map, codes) { var n = 0; codes.forEach(function (c) { n += map[c] || 0; }); return n; },
    tag: function (codes, from, to, side, n) { var f = function (v) { return Math.round(v).toLocaleString('en-IN'); }, r = this.d ? this.sum(this.map(from, to), codes) : 0; if (!r) return '';
      return ' <a href="' + new URL('returns/', CAT_SRC0).href + '" title="' + (side === 's' ? 'Billed ' + f(n + r) + ', ' + f(r) + ' came back (GoAct 3004).' : 'These units were sold before and came back (GoAct 3004). They are not a new purchase.') + ' Tap for Returns." style="display:inline-block;text-decoration:none;font-size:11px;font-weight:700;padding:1px 7px;border-radius:99px;white-space:nowrap;background:#dcfce7;color:#166534">'
        + (side === 's' ? f(n + r) + ' sold &minus; ' + f(r) + ' returned = ' + f(n) + ' after returns' : '&#8617; ' + (r < n ? f(r) + ' of ' + f(n) + ' arrived as return stock' : 'Arrived as return stock')) + '</a>'; } };
  // Where arrived stock came from (juhain, 31 Dec 2026; data/arrivals.json, worked out after every sync by automation/arrivals.mjs): purchase (3138), opening stock (3332), or in no report.
  // A day before both reports were read is not judged and gets no label. split = [arrived, returned, purchased, opening stock, in no report, not checked yet]
  window.GWA = { d: null,
    split: function (codes, from, to) { var o = [0, 0, 0, 0, 0, 0, 0], D = (this.d || {}).days || {}; Object.keys(D).forEach(function (d) { if (d < from || d > to) return; codes.forEach(function (c) { var v = D[d][c]; if (v) v.forEach(function (n, i) { o[i] += n; }); }); }); return o; },
    KIND: [[2, 'purchase', 'Purchase', '#dbeafe', '#1e40af', 'Bought: in the purchase report (GoAct 3138).'], [3, 'opening stock', 'Arrived as opening stock', '#ede9fe', '#5b21b6', 'Put into GoAct as opening stock (GoAct 3332), not bought.'],
      [4, 'not in any report', '\u26A0 Not in any report', '#fee2e2', '#991b1b', 'In stock, but not in the purchase report (3138), the opening stock report (3332) or the returns (3004). It goes away by itself when a later sync finds it.'], [5, 'to be checked', 'To be checked', '#e2e8f0', '#334155', 'Came with the last sync. The next sync reads the purchase and opening stock reports again.']],
    tag: function (codes, from, to, br) { var s = this.split(codes, from, to), f = function (v) { return Math.round(v).toLocaleString('en-IN'); }, K = this.KIND.filter(function (k) { return s[k[0]] > 0; }), one = K.length === 1 && !s[1] && s[K[0][0]] === s[0];
      var h = K.map(function (k) { var st = 'style="display:inline-block;text-decoration:none;font-size:11px;font-weight:700;padding:1px 7px;border-radius:99px;white-space:nowrap;background:' + k[3] + ';color:' + k[4] + '" title="' + k[5] + '"', t = one ? k[2] : (k[0] === 4 ? '\u26A0 ' : '') + f(s[k[0]]) + ' ' + k[1]; return k[0] === 3 && br !== 2 ? '<a href="' + new URL('opening/', CAT_SRC0).href + '" ' + st + '>' + t + '</a>' : '<span ' + st + '>' + t + '</span>'; }).join(' ');
      return !h ? '' : br ? '<div>' + h + '</div>' : ' ' + h; },
    // the same as plain text, for the CSV files
    txt: function (codes, from, to) { var s = this.split(codes, from, to), o = []; if (s[1]) o.push(s[1] + ' returned'); this.KIND.forEach(function (k) { if (s[k[0]] > 0) o.push(s[k[0]] + ' ' + k[1]); }); return o.join(', '); },
    // arrivals the stock history cannot show (days before it began, new items that came with stock): fn(code, day, units), added to Arrived by every report
    extra: function (fn) { var D = (this.d || {}).days || {}; for (var d in D) for (var c in D[d]) if (D[d][c][6] > 0) fn(c, d, D[d][c][6]); },
    // purchase returns (juhain, 31 Dec 2026; GoAct 3239): stock sent back to the supplier. It goes out, but it is not a sale, and it is never taken off what was purchased. { code: units }
    out: function (from, to) { var o = {}, D = ((this.d || {}).out || {}).days || {}; for (var d in D) if (d >= from && d <= to) for (var c in D[d]) o[c] = (o[c] || 0) + D[d][c]; return o; },
    OST: 'style="display:inline-block;font-size:11px;font-weight:700;padding:1px 7px;border-radius:99px;white-space:nowrap;background:#ffedd5;color:#9a3412" title="Sent back to the supplier (GoAct 3239). Stock went out, but it is not a sale."',
    outTag: function (codes, from, to) { var M = this.out(from, to), n = 0; codes.forEach(function (c) { n += M[c] || 0; }); return n ? ' <span ' + this.OST + '>&#8599; &minus;' + Math.round(n).toLocaleString('en-IN') + ' purchase return</span>' : ''; },
    // rows [{ d, c, n: name, q }], newest first; ok(code) = only these items
    outRows: function (from, to, ok) { var X = (this.d || {}).out || {}, D = X.days || {}, o = []; Object.keys(D).sort().reverse().forEach(function (d) { if (d < from || d > to) return; for (var c in D[d]) if (!ok || ok(c)) o.push({ d: d, c: c, n: (X.items || {})[c] || 'Item ' + c, q: D[d][c] }); }); return o; },
    outHtml: function (R, sub) { var E = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }, M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; return '<div class="list" data-nosearch style="max-height:420px;overflow:auto">' + R.map(function (r) { return '<div class="row" style="display:flex;justify-content:space-between;gap:10px;padding:7px 2px;border-bottom:1px solid var(--line,rgba(128,128,128,.2))"><span style="min-width:0;overflow-wrap:anywhere"><b>' + E(r.n) + '</b><br><span class="muted" style="font-size:12px">' + +r.d.slice(8) + ' ' + M[+r.d.slice(5, 7) - 1] + ' &middot; ' + E(r.c) + (sub ? E(sub(r.c)) : '') + '</span></span><b style="color:#ea580c;white-space:nowrap">&minus;' + Math.round(r.q).toLocaleString('en-IN') + '</b></div>'; }).join('') + '</div>'; },
    // the "Purchase returns" panel of a category page, put behind the Returned panel; nothing is shown when there is none
    outPanel: function (after, from, to, ok) { var a = document.getElementById(after), p = document.getElementById(after + 'Pr'), R = this.outRows(from, to, ok), n = 0; if (!a) return; R.forEach(function (r) { n += r.q; });
      if (!p) { if (!R.length) return; p = document.createElement('div'); p.className = 'panel'; p.id = after + 'Pr'; a.parentNode.insertBefore(p, a.nextSibling); } p.style.display = R.length ? '' : 'none';
      p.innerHTML = '<h3><span>Purchase returns</span><span class="muted">' + n.toLocaleString('en-IN') + ' unit' + (n === 1 ? '' : 's') + ' went back to the supplier</span></h3><p class="sub">Stock that went out as a purchase return (GoAct 3239). Not sold, not in the Sold numbers.</p>' + this.outHtml(R); } };
  // the short tag for small tables (Today's stock arrived): r of the n arrived units came back
  GWR.mini = function (r, n) { return '<div><a href="' + new URL('returns/', CAT_SRC0).href + '" title="Sold before and came back (GoAct 3004), not a new purchase. Tap for Returns." style="display:inline-block;text-decoration:none;font-size:11px;font-weight:700;padding:1px 7px;border-radius:99px;white-space:nowrap;background:#dcfce7;color:#166534">&#8617; ' + (r < n ? r + ' of ' + n + ' returned' : 'Return') + '</a></div>'; };
  // ---- the "Returned" list, the same on every page: GWR.box(id, { cat, from, to }) follows a report's dates; without from / to it has its own day buttons (today first)
  // cat = SP FP ACC FPG FPS EA EOL C1.. or '' for all categories (then with category buttons). cnt = id of the small text next to the heading
  var RB = {}, RCAT = { SP: 'Smartphones', FP: 'Feature phones', ACC: 'Accessories', FPG: 'Factory Price', FPS: 'FP Stock', EA: 'Electronics & Appliances', EOL: 'EOL', X: 'Not on item list' };
  function rbCat(k) { if (RCAT[k]) return RCAT[k]; var m = GWC.mains().filter(function (x) { return x.f === String(k).toLowerCase(); })[0]; return m ? m.n : k; }
  function rbDay(n) { return new Date(Date.now() + 330 * 60000 + n * 864e5).toISOString().slice(0, 10); }
  function rbGrp(x) { if (x.k !== 'ACC') return x.b || 'Other'; var w = GWC.grp('ACC', x.m); if (w) return w; var m = String(x.m || '').toUpperCase();
    return /MOBILE\s*UTIL/.test(m) ? 'Mobile utilities' : /IT\s*UTIL/.test(m) ? 'IT utilities' : /BATTERY/.test(m) ? 'Battery' : /SPARE/.test(m) ? 'Spares' : /STORAGE/.test(m) ? 'Storage' : /PERSONAL/.test(m) ? 'Personal care' : 'Accessories'; }
  GWR.here = function () { var p = (location.pathname.match(/\/(featurephone|accessories|factoryprice|fpstock|electronics|eol|category)\//) || [])[1] || ''; return p === 'category' ? ((location.search.match(/[?&]c=(c\d+)/i) || [])[1] || '').toUpperCase() : { featurephone: 'FP', accessories: 'ACC', factoryprice: 'FPG', fpstock: 'FPS', electronics: 'EA', eol: 'EOL' }[p] || 'SP'; };
  // old return = the item has no sale in our 3112 data (marked by the sync)
  GWR.since = function () { var d = (this.d || {}).since || '2026-12-01'; return +d.slice(8) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4); };
  GWR.old = function (d, c) { return (((((this.d || {}).days || {})[d] || {}).ret || {})[c] || {}).x || 0; };
  GWR.oldTag = function (n) { return '<span class="rb-old" title="No sale of this item in our sales data (it starts ' + GWR.since() + '), so it was sold before that." style="display:inline-block;padding:1px 7px;border-radius:99px;font-size:10.5px;font-weight:700;background:#fef3c7;color:#92400e;white-space:nowrap">&#9888; Old return' + (n ? ' &minus;' + n : '') + '</span>'; };
  GWR.oldNote = function (n) { return n ? '<div class="rb-warn" style="margin:0 0 8px;padding:8px 11px;border-radius:8px;background:#fef3c7;color:#78350f;font-size:12.5px;line-height:1.45">&#9888; <b>' + n + ' unit' + (n === 1 ? ' is an old return' : 's are old returns') + ':</b> no sale of ' + (n === 1 ? 'it' : 'them') + ' in our sales data (starts ' + GWR.since() + '), so ' + (n === 1 ? 'it was' : 'they were') + ' sold before that.</div>' : ''; };
  // { units, value } returned for a category and period
  GWR.total = function (cat, from, to) { var o = { units: 0, value: 0 }, D = (this.d || {}).days || {}; Object.keys(D).forEach(function (d) { if (d < from || d > to) return; var L = D[d].ret || {}; for (var c in L) if (!cat || L[c].k === cat) { o.units += L[c].q; o.value += L[c].v || 0; } }); return o; };
  GWR.box = function (id, o) { var el = document.getElementById(id); if (!el) return; var st = RB[id] = RB[id] || { per: 'today', c: '', g: '', q: '', lim: 60 }; Object.assign(st, o || {}); if (st.cat) st.c = st.cat; if (!st.on) { st.on = 1;
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-rb]'); if (!b) return; var k = b.getAttribute('data-rb'), v = b.getAttribute('data-v'); if (k === 'lim') st.lim += 200; else { st[k] = v; st.lim = 60; if (k === 'c') st.g = ''; } rbDraw(id); });
      el.addEventListener('input', function (e) { if (!e.target.classList.contains('rb-q')) return; st.q = e.target.value; clearTimeout(st.t); st.t = setTimeout(function () { st.lim = 60; rbDraw(id, 1); }, 200); }); }
    GWR.load(function () { rbDraw(id); }); };
  GWR.grp = rbGrp;
  GWR.rows = function (id) { var A = (RB[id] || {}).A || [], q = 0, v = 0, o = 0, R = [['Model', 'Category', 'Group / brand', 'Colours', 'Item codes', 'Returned', 'Value', 'Old returns']];
    A.forEach(function (y) { q += y.q; v += y.v; o += y.x; var c = Object.keys(y.i); R.push([y.n, rbCat(y.k), y.g, c.filter(function (k) { return y.i[k].o; }).map(function (k) { return y.i[k].o + ' ' + y.i[k].q; }).join(', '), c.join(' '), y.q, Math.round(y.v), y.x]); });
    if (A.length) R.push(['Total', '', '', '', '', q, Math.round(v), o]); return R; };
  function rbDraw(id, typing) {
    var el = document.getElementById(id), st = RB[id]; if (!el || !GWR.d) return; var f = function (v) { return Math.round(v).toLocaleString('en-IN'); }, own = !st.from, per = st.per, t = rbDay(0);
    var from = own ? (per === 'yday' ? rbDay(-1) : per === '7' ? rbDay(-6) : t) : st.from, to = own ? (per === 'yday' ? from : t) : st.to || st.from, D = GWR.d.days || {}, L = [], q = st.q.trim().toUpperCase().split(/\s+/);
    Object.keys(D).forEach(function (d) { if (d < from || d > to) return; var R = D[d].ret || {}; for (var c in R) { var x = R[c]; if ((!st.cat || x.k === st.cat)) L.push({ d: d, c: c, q: x.q, x: x.x || 0, e: x.e || 0, v: x.v || 0, n: x.n || 'Item ' + c, k: x.k || 'X', b: x.b, m: x.m, mo: x.mo || x.n || 'Item ' + c, o: x.o || '', g: rbGrp(x) }); } });
    var cnt = function (A, k) { var o = {}; A.forEach(function (x) { o[x[k]] = (o[x[k]] || 0) + x.q; }); return o; }, chip = function (on, k, v, lab, n) { return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-rb="' + k + '" data-v="' + esc(v) + '">' + esc(lab) + (n === undefined ? '' : ' <span style="opacity:.6">' + f(n) + '</span>') + '</button>'; }, row = function (h) { return '<div class="ovtabs rb-row">' + h + '</div>'; };
    var bar = own ? row(chip(per === 'today', 'per', 'today', 'Today') + chip(per === 'yday', 'per', 'yday', 'Yesterday') + chip(per === '7', 'per', '7', '7 days')) : '';
    if (!st.cat && L.length) { var C = cnt(L, 'k'); if (st.c && !C[st.c]) C[st.c] = 0; bar += row(chip(!st.c, 'c', '', 'All categories') + Object.keys(RCAT).concat(Object.keys(C).filter(function (k) { return !RCAT[k]; })).filter(function (k) { return k in C; }).map(function (k) { return chip(st.c === k, 'c', k, rbCat(k), C[k]); }).join('')); }
    if (st.c && !st.cat) L = L.filter(function (x) { return x.k === st.c; });
    var G = st.c ? cnt(L, 'g') : {}, gs = Object.keys(G).sort(function (a, b) { return G[b] - G[a] || (a < b ? -1 : 1); }); if (st.g && !(st.g in G)) st.g = '';
    if (gs.length > 1) bar += row(chip(!st.g, 'g', '', st.c === 'ACC' ? 'All groups' : 'All brands') + gs.map(function (g) { return chip(st.g === g, 'g', g, g, G[g]); }).join(''));
    if (st.g) L = L.filter(function (x) { return x.g === st.g; });
    if (q[0]) L = L.filter(function (x) { var s = (x.n + ' ' + x.c + ' ' + x.mo + ' ' + x.o + ' ' + x.b).toUpperCase(); return q.every(function (w) { return s.indexOf(w) >= 0; }); });
    var M = {}, A = [], u = 0, v = 0, old = 0; L.forEach(function (x) { var k = x.k + '|' + x.mo, y = M[k]; if (!y) A.push(y = M[k] = { n: x.mo, k: x.k, g: x.g, q: 0, v: 0, x: 0, e: 0, i: {} }); y.q += x.q; y.x += x.x; y.e += x.e; old += x.x; y.v += x.v; u += x.q; v += x.v; var z = y.i[x.c] = y.i[x.c] || { o: x.o, q: 0, d: [] }; z.q += x.q; z.d.push(+x.d.slice(8) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+x.d.slice(5, 7) - 1]); });
    A.sort(function (a, b) { return b.q - a.q || b.v - a.v; }); st.A = A;
    var none = own && per === 'today' ? 'Nothing returned today so far.' : 'Nothing returned in this period.', one = from === to;
    var list = A.length ? A.slice(0, st.lim).map(function (y) { return '<div class="rb-it"><div class="rb-l"><b>' + esc(y.n) + '</b>' + (y.x ? ' ' + GWR.oldTag(y.x < y.q ? y.x : 0) : '') + '<div>' + (!st.c ? '<span>' + esc(rbCat(y.k)) + '</span>' : st.c === 'ACC' && !st.g ? '<span>' + esc(y.g) + '</span>' : '') + Object.keys(y.i).map(function (c) { var z = y.i[c]; return '<span>' + (z.o ? esc(z.o) + ' <b>' + f(z.q) + '</b> ' : '') + '<i>' + esc(c) + '</i>' + (one ? '' : ' ' + z.d.slice(0, 3).join(', ') + (z.d.length > 3 ? ' +' + (z.d.length - 3) : '')) + '</span>'; }).join('') + (one && y.e ? '<span>' + (y.e < y.q ? f(y.e) + ' of them ' : '') + 'sold on an earlier day</span>' : '') + '</div></div><div class="rb-r"><b>&minus;' + f(y.q) + '</b><i>\u20b9' + f(y.v) + '</i></div></div>'; }).join('') + (A.length > st.lim ? '<button type="button" class="btn sm" style="margin:8px 0" data-rb="lim">Show more (' + f(A.length - st.lim) + ' left)</button>' : '') : '<div class="empty">' + (st.q || st.g ? 'No matches.' : none) + '</div>';
    list = GWR.oldNote(old) + list;
    if (st.cnt && document.getElementById(st.cnt)) document.getElementById(st.cnt).textContent = u ? f(u) + ' unit' + (u === 1 ? '' : 's') + ', \u20b9' + f(v) : '';
    if (!document.getElementById('rbCss')) { var c = document.createElement('style'); c.id = 'rbCss'; c.textContent = '.rb-row{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}.rb-row .chip{cursor:pointer}.rb-q{width:260px;max-width:100%;margin:0 0 8px;padding:7px 10px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);font:inherit;font-size:13px;box-sizing:border-box}.rb-list{max-height:420px;overflow:auto}.rb-it{display:flex;justify-content:space-between;gap:12px;padding:8px 2px;border-bottom:1px solid var(--line);font-size:13px}.rb-it:last-child{border:0}.rb-l{min-width:0;overflow-wrap:anywhere}.rb-l>div{display:flex;flex-wrap:wrap;gap:3px 12px;margin-top:3px;font-size:11.5px;color:var(--mut)}.rb-l span i{font-style:normal;padding:1px 6px;border-radius:5px;background:var(--soft);border:1px solid var(--line)}.rb-r{text-align:right;white-space:nowrap}.rb-r b{color:#dc2626;font-size:15px}.rb-r i{display:block;font-style:normal;font-size:11.5px;color:var(--mut)}'; document.head.appendChild(c); }
    if (typing && el.querySelector('.rb-list')) { el.querySelector('.rb-list').innerHTML = list; return; }
    el.innerHTML = '<div class="rb-bar">' + bar + '</div>' + (L.length || st.q ? '<input type="search" class="rb-q" placeholder="Search returned..." value="' + esc(st.q) + '">' : '') + '<div class="rb-list">' + list + '</div>';
  }
  (function () { var go = function () { if (document.getElementById('smRet')) GWR.box('smRet', { cat: GWR.here(), cnt: 'smRetCnt' }); else if (document.getElementById('smRetAll')) GWR.box('smRetAll', { cat: '', cnt: 'smRetCnt' }); }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else setTimeout(go, 0); })();
  // ---- the "Sales report only" button (3112 + 3004): asks which days first. Works as a manual report fix: the picked days are read from GoAct again
  // k = 2: the "Purchases only (3137)" button, the same question for report 3137 (its rows go to the owner's purchase Sheet)
  var SRK = 1, SRQ = 'today', SRF = '', SRT = '', SR0 = '2026-12-01';   // SR0: the site's sales data starts here
  function srR() { var t = rbDay(0), m = t.slice(0, 8) + '01', r = SRQ === 'yday' ? [rbDay(-1), rbDay(-1)] : SRQ === '7' ? [rbDay(-6), t] : SRQ === 'month' ? [m, t] : SRQ === 'last' ? (function () { var e = new Date(Date.parse(m) - 864e5).toISOString().slice(0, 10); return [e.slice(0, 8) + '01', e]; })() : SRQ === 'x' ? [SRF, SRT] : [t, t];
    if (r[0] && r[0] < SR0) r[0] = SR0; return r; }
  function srD(d) { return +d.slice(8) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+d.slice(5, 7) - 1]; }
  function srErr(r) { var t = rbDay(0); return !r[0] || !r[1] ? 'Pick both dates.' : r[0] > r[1] ? (SRQ === 'x' ? 'The From date is after the To date.' : (SRK === 2 ? 'No purchases' : 'No sales data') + ' for those days (it starts ' + srD(SR0) + ' ' + SR0.slice(0, 4) + ').') : r[1] > t ? 'The To date is in the future.' : (Date.parse(r[1]) - Date.parse(r[0])) / 864e5 > 61 ? 'Pick 2 months or less at a time.' : ''; }
  window.GWSR = {
    param: function () { var r = srR(), t = rbDay(0); return srErr(r) || (r[0] === t && r[1] === t) ? '' : '&from=' + r[0] + '&to=' + r[1]; },
    q: function (k) { var r = srR(); return k === 2 ? '&sales=pur&from=' + r[0] + '&to=' + r[1] : '&sales=only' + this.param(); },
    name: function (k) { return k === 2 ? 'Purchase reports only' : 'Sales report only'; },
    busy: function () { if (SRK === 2 || this.param()) setTimeout(function () { if (window.toast) toast('A sync is already running. Your dates were not started - press ' + GWSR.name(SRK) + ' again when it is done.'); }, 300); },
    log: function (x) { return x.rg ? '<div class="muted" style="font-size:11.5px">' + srD(x.rg[0]) + (x.rg[1] === x.rg[0] ? '' : ' - ' + srD(x.rg[1])) + ': ' + (x.rb ? '<b style="color:#b91c1c">not complete</b>' : (x.rc ? x.rc + ' line' + (x.rc === 1 ? '' : 's') + ' corrected' : 'all correct')) + '</div>' : ''; },
    // Sync status: when 3004 was read last, and which days are saved
    line: function (m, fmt) { var j = GWR.d, me = this; if (m) me.m = m; if (fmt) me.f = fmt; if (!j) { if (!me._l) { me._l = 1; GWR.load(function () { me.fill(); }); } return 'checking...'; }
      var R = (me.m || {}).returns || {}, F = me.f || function (x) { return new Date(x).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); }, n0 = function (v) { return Math.round(v).toLocaleString('en-IN'); };
      // a sync finished while this page was open: read the returns once more
      if (R.ok && R.syncedAt && j.at && Date.parse(R.syncedAt) - Date.parse(j.at) > 60000 && me._n !== R.syncedAt) { me._n = R.syncedAt; fetch(new URL('data/sr3004.json?t=' + Date.now(), CAT_SRC0).href, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (x) { if (x && x.days) { GWR.d = x; me.fill(); } }).catch(function () {}); }
      var D = j.days || {}, K = Object.keys(D).sort(), t = rbDay(0), miss = [], a = K[0], z = K[K.length - 1]; if (!K.length || !j.at) return 'not read yet - runs with every sync';
      for (var d = a < SR0 ? SR0 : a; d < t; d = new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10)) if (!(D[d] || {}).full) miss.push(srD(d));
      var inp = function (id, v) { return '<input type="date" id="' + id + '" onchange="GWSR.' + id + '=this.value" value="' + (me[id] || v) + '" min="' + a + '" max="' + z + '" style="padding:3px 6px;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--ink);font:inherit;font-size:12.5px">'; }, red = 'color:var(--red,#b91c1c)';
      return GWO.res(Object.assign({}, R, { syncedAt: j.at }), F) + ' - ' + n0(GWR.total('', z, z).units) + ' unit' + gwS(GWR.total('', z, z).units) + ' returned on ' + srD(z) + ', ' + n0(GWR.total('', a, z).units) + ' since ' + srD(a)
        + (miss.length ? ' <span style="' + red + '">(still to read: ' + miss.join(', ') + ')</span>' : '')
        + ' <button class="btn sm" onclick="GWSR.csv(\'' + z + '\',\'' + z + '\',this)" title="Returns of ' + srD(z) + ' from the last synced 3004 report">&#8681; CSV</button> <span class="gwrng" style="white-space:nowrap"><span class="gwrd">&middot; </span><span class="gwrl">From ' + inp('r4From', a) + '</span> <span class="gwrl">to ' + inp('r4To', z)
        + '</span> <button class="btn sm" onclick="GWSR.csv(document.getElementById(\'r4From\').value,document.getElementById(\'r4To\').value,this)" title="Returns of the chosen days">&#8681; CSV for these days</button></span>'; },
    // 3332 opening stock: when it was read last and how much was put in (last-sync.json: opening)
    op: function (m, fmt) { if (m) this.m = m; if (fmt) this.f = fmt; var R = (this.m || {}).opening, F = this.f || function (x) { return new Date(x).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); }, f = function (v) { return Math.round(v || 0).toLocaleString('en-IN'); };
      if (!R) return 'not read yet - runs with every stock sync'; if (!R.syncedAt) return '<span style="color:var(--red,#b91c1c)">failed</span> - the next sync tries again';
      return GWO.res(R, F) + ' - ' + (R.q ? f(R.q) + ' unit' + gwS(R.q) + ' put in that day, ' : '') + f(R.mq) + ' in ' + new Date(R.syncedAt).toLocaleDateString('en-IN', { month: 'long', timeZone: 'Asia/Kolkata' }) + ' <a class="btn sm" style="text-decoration:none" href="' + new URL('opening/', CAT_SRC0).href + '">Open</a>'; },
    oplog: function (x) { return x.r5 === 'ok' ? '\u2705 saved' + (x.oq ? ' <span class="muted">(' + x.oq.toLocaleString('en-IN') + ' put in)</span>' : '') : x.r5 === 'fail' ? '\u274C <b style="color:#b91c1c">FAILED</b>' : '<span style="opacity:.6">-</span>'; },
    fill: function (m, fmt) { var o = this.op(m, fmt); [].forEach.call(document.querySelectorAll('.gwsr-op'), function (e) { e.innerHTML = o; }); var h = this.line(m, fmt); [].forEach.call(document.querySelectorAll('.gwsr-ln'), function (e) { e.innerHTML = h; }); [].forEach.call(document.querySelectorAll('[data-sr4]'), function (e) { if (GWSR.ran(+e.getAttribute('data-sr4'))) e.innerHTML = '\u2705 saved'; }); },
    // 3004 as CSV: date, item and qty only - no prices, customers or IMEIs (the same as the 3112 CSV)
    csv: function (from, to) { if (from && to && from > to) { var y = from; from = to; to = y; } var D = (GWR.d || {}).days || {}, tot = 0, old = 0, rows = [['Date', 'Item Code', 'Item Name', 'Colour', 'Model', 'Brand', 'Category', 'Type of material', 'Returned Qty', 'Of them old returns']];
      Object.keys(D).sort().forEach(function (d) { if ((from && d < from) || (to && d > to)) return; var L = D[d].ret || {}; Object.keys(L).sort(function (a, b) { return L[b].q - L[a].q; }).forEach(function (c) { var x = L[c]; rows.push([d, c, x.n || '', x.o || '', x.mo || '', x.b || '', x.k && x.k !== 'X' ? rbCat(x.k) : '', x.m || '', x.q, x.x || 0]); tot += x.q; old += x.x || 0; }); });
      if (rows.length === 1) { alert('Nothing was returned on those days.'); return; } rows.push(['Total', '', '', '', '', '', '', '', tot, old]);
      var q = function (v) { v = String(v == null ? '' : v); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }, a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(function (r) { return r.map(q).join(','); }).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
      a.download = 'GoWelMart_3004_returns_' + (from && from === to ? from : (from || 'start') + '_to_' + (to || 'today')) + '.csv'; document.body.appendChild(a); a.click(); setTimeout(function () { document.body.removeChild(a); }, 500); },
    // syncs before the history kept a 3004 mark: known from the time each day was read (a sync ends a few minutes after)
    ran: function (t) { var D = (GWR.d || {}).days || {}; return Object.keys(D).some(function (d) { var x = t - Date.parse(D[d].at); return x >= 0 && x < 6 * 60000; }); },
    r4: function (x) { if (x.s !== 'ok') return '<span style="opacity:.6">nil - not needed</span>'; var t = Date.parse(x.t); this.line(); return '<span data-sr4="' + t + '">' + (this.ran(t) ? '\u2705 saved' : '<span style="opacity:.6">not recorded yet then</span>') + '</span>'; },
    // the plain Refresh: one question first, with the time of the last sync
    askNow: function () { var m = window.META || (window.AUTO || {}).meta || {}, n = Math.round((Date.now() - Date.parse(m.ranAt)) / 60000), X = "document.getElementById('smBox').style.display='none'";
      smBox('<div style="font-size:16px;font-weight:700;margin-bottom:6px">Refresh now?</div><div style="color:var(--mut)">' + (goactOpen() ? 'This starts a new sync of stock and sales. It usually takes about 6 minutes.' : 'GoAct is closed now, so this syncs the website stock (products-export) only.') + '</div>'
        + (n >= 0 ? '<div style="margin-top:10px">Last sync: <b>' + gwDt(m.ranAt) + '</b> (' + (n < 1 ? 'just now' : n < 60 ? n + ' min ago' : Math.round(n / 60) + ' h ago') + ')</div>' : ''),
        '<button class="btn" onclick="' + X + '">Cancel</button><button class="btn pri" id="rfGo" onclick="' + X + ';refreshNow(0,1)">Refresh</button>'); },
    ask: function (k) { SRK = k === 2 ? 2 : 1; SRQ = 'today'; SRF = SRT = ''; this.draw(); },
    set: function (k) { if (k === 'x' && SRQ !== 'x') { var r = srR(); SRF = r[0]; SRT = r[1]; } SRQ = k; this.draw(); },
    date: function () { SRF = document.getElementById('srqF').value; SRT = document.getElementById('srqT').value; this.info(); },
    info: function () { var r = srR(), e = srErr(r), n = e ? 0 : (Date.parse(r[1]) - Date.parse(r[0])) / 864e5 + 1, el = document.getElementById('srqI'), b = document.getElementById('srqGo'); if (!el) return; b.disabled = !!e; b.style.opacity = e ? .5 : 1;
      el.innerHTML = e ? '<span style="color:#b91c1c">' + e + '</span>' : '<b>' + (n === 1 ? srD(r[0]) : srD(r[0]) + ' - ' + srD(r[1]) + ' (' + n + ' days)') + '</b><br>' + (SRK === 2 ? 'Reads the purchases (3137), their items (3138) and the purchase returns (3239) of these days from GoAct and enters new purchases in the purchase Sheet. What staff typed there is never changed. Takes about 3 minutes and does not hold up a stock sync.' : SRQ === 'today' ? 'Reads today\'s 3112 sales and 3004 returns. If the last stock sync is 1 hour old or more, it does a full sync instead.' : 'Reads 3112 sales and 3004 returns for these days from GoAct again and corrects what changed. Today is refreshed too. Stock, OTW, NEEDED and TARGET PRICE are not touched.'); },
    draw: function () { var c = function (k, t) { return '<button type="button" class="chip' + (SRQ === k ? ' on' : '') + '" style="cursor:pointer" onclick="GWSR.set(\'' + k + '\')">' + t + '</button>'; }, inp = function (id, v, l) { return '<label style="flex:1;font-size:12px;color:var(--mut)">' + l + '<input type="date" id="' + id + '" value="' + v + '" min="' + SR0 + '" max="' + rbDay(0) + '" onchange="GWSR.date()" style="display:block;width:100%;box-sizing:border-box;margin-top:3px;padding:7px 8px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);font:inherit;font-size:13px"></label>'; }, X = "document.getElementById('smBox').style.display='none'";
      smBox('<div style="font-size:16px;font-weight:700;margin-bottom:10px">' + (SRK === 2 ? 'Purchase reports only' : 'Sales report only (3112 + 3004)') + '</div><div class="ovtabs" style="display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px">' + c('today', 'Today') + c('yday', 'Yesterday') + c('7', 'Last 7 days') + c('month', 'This month') + c('last', 'Last month') + c('x', 'Custom dates') + '</div>'
        + (SRQ === 'x' ? '<div style="display:flex;gap:10px;margin-bottom:10px">' + inp('srqF', SRF, 'From') + inp('srqT', SRT, 'To') + '</div>' : '') + '<div id="srqI" style="color:var(--mut)"></div>',
        '<button class="btn" onclick="' + X + '">Cancel</button><button class="btn" id="srqGo" style="background:' + (SRK === 2 ? '#0e7490;border-color:#0e7490' : '#b45309;border-color:#b45309') + ';color:#fff" onclick="' + X + (SRK === 2 ? ';GWPU.start(GWSR.q(2))' : ';refreshNow(1,1)') + '">Start</button>'); this.info(); } };
  (function () { var c = document.createElement('style'); c.textContent = '@media(max-width:700px){#autoBox span[style*="nowrap"],#syncInfo span[style*="nowrap"]{white-space:normal!important}}'; document.head.appendChild(c); })();   // phone: the From - to rows wrap
  document.addEventListener('DOMContentLoaded', function () { if (document.querySelector('.gwsr-ln')) GWR.load(function () { GWSR.fill(); }); });
  // new main categories added on the website: a link for each in the STOCK CATEGORIES row
  function catNav() {
    var rows = document.querySelectorAll('#catSw .catsw'), row = rows[rows.length - 1]; if (!row || row.getAttribute('data-cx')) return; row.setAttribute('data-cx', '1');
    var here = /\/category\//.test(location.pathname) ? (location.search.match(/[?&]c=(c\d+)/i) || [])[1] : '';
    GWC.mains().forEach(function (m) { var a = document.createElement('a'); a.textContent = m.n; a.href = new URL('category/?c=' + m.f, CAT_SRC0).href; if (here && here.toLowerCase() === m.f) a.className = 'on'; row.appendChild(a); });
  }
  // a new GoAct category (TYPE OF MATERIAL / TYPE OF MOBILE) seen by the sync: show a notice until it is closed (data/categories.json)
  var CAT_SRC = (document.currentScript && document.currentScript.src) || location.href;
  function newCatNote() {
    if (document.getElementById('catNote') || /\/uncategorized\//.test(location.pathname)) return;
    var u = document.getElementById('updatedAt'), host = u ? u.parentNode : document.body; if (!host) return;
    fetch(new URL('data/categories.json', CAT_SRC).href + '?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.types) return; var hid = {}; try { hid = JSON.parse(localStorage.getItem('gwm_newcat_hide') || '{}') || {}; } catch (e) {}
      var lim = Date.now() - 45 * 864e5, L = j.types.filter(function (t) { return t.first && Date.parse(t.first) > lim && !hid[t.mat + '|' + t.mob]; });
      if (!L.length) return;
      var d = document.createElement('div'); d.id = 'catNote';
      d.style.cssText = 'margin:8px 0;padding:9px 12px;border-radius:10px;font-size:13px;line-height:1.5;background:rgba(59,130,246,.12);border:1px solid rgba(59,130,246,.45);color:inherit';
      d.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px"><b>&#127381; New category in GoAct</b><button type="button" class="btn sm" id="catNoteX" title="Hide these until another new one appears">&#10005; Close</button></div>'
        + L.map(function (t) { return '<div>TYPE OF MOBILE <b>' + esc(t.mob || '(blank)') + '</b> &middot; TYPE OF MATERIAL <b>' + esc(t.mat || '(blank)') + '</b> &middot; ' + t.items + ' item'+gwS(t.items)+', ' + t.stock + ' in stock &middot; first seen ' + new Date(t.first).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
          + ' &middot; ' + (t.placed ? 'shown on: <b>' + esc(t.where) + '</b>' : '<span style="color:#f59e0b;font-weight:600">' + esc(t.where) + '</span>') + '</div>'; }).join('')
        + '<div style="margin-top:4px"><a href="' + new URL('uncategorized/', CAT_SRC).href + '" style="color:inherit;font-weight:600">Open Uncategorized</a> <span style="opacity:.75">to add it to a category.</span></div>';
      if (u) host.parentNode.insertBefore(d, host.nextSibling); else host.insertBefore(d, host.firstChild);
      document.getElementById('catNoteX').onclick = function () { L.forEach(function (t) { hid[t.mat + '|' + t.mob] = 1; }); try { localStorage.setItem('gwm_newcat_hide', JSON.stringify(hid)); } catch (e) {} d.remove(); };
    }).catch(function () {});
  }
  setTimeout(newCatNote, 1800);
})();
// ---- PO message styles (Buy plan + Reorder; the Sheet's Make PO uses the same function) ----
(function () {
function poFmt_(L, o) {
  var rs = function (v) { return '\u20B9' + Math.round(v).toLocaleString('en-IN'); }, nn = function (v) { return Math.round(v).toLocaleString('en-IN'); };
  var pad = function (t, w) { t = String(t); while (t.length < w) t = ' ' + t; return t; }, one = o.rates === 'one', full = o.rates === 'full', st = o.st || 'simple';
  var bold = function (t) { return '*' + String(t).replace(/\*/g, 'x').trim() + '*'; }, u = 0, t = 0, out = [], wq = 3, wr = 4, last = '';
  L.forEach(function (x) { u += x.q; t += x.q * (x.r || 0); wq = Math.max(wq, nn(x.q).length); wr = Math.max(wr, nn(x.r || 0).length); });
  var pr = function (x) { return !(x.r > 0) || !(one || full) ? '' : full ? ' x ' + rs(x.r) + ' = ' + rs(x.q * x.r) : ' - ' + rs(x.r); };
  var tbl = (st === 'table' || st === 'items' || st === 'itemsq') && L.length, tot = o.hd || full || o.tot;
  if (o.hd) { out.push(st === 'simple' || tbl ? 'PURCHASE ORDER' : '*PURCHASE ORDER*'); if (o.no) out.push('PO No: ' + o.no); if (o.day) out.push('Date: ' + o.day); if (o.to) out.push((o.toLabel || 'To') + ': ' + o.to); if (o.from) out.push('From: ' + o.from); }
  if (o.hd && L.length && !tbl) out.push('');
  if (tbl) {   // the whole message in WhatsApp's fixed-width font, so the columns line up (PO details, lines and total)
    var P = one || full, wa = 6, rpad = function (t, w) { t = String(t); while (t.length < w) t += ' '; return t; }, line = function (w) { return new Array(w + 1).join('-'); };
    if (P) wr = Math.max(wr, 5); if (tot) wq = Math.max(wq, nn(u).length); if (full) wa = Math.max(wa, nn(t).length);
    if (st !== 'table') {   // ITEM NAME | QTY | PRICE (| AMOUNT); long names go on to the next line inside their own column, so it fits a phone
      var rest = 2 + wq + (P ? 2 + wr : 0) + (full ? 2 + wa : 0), wn = 9, max = Math.max(14, 32 - rest);
      var wrap = function (n) { var a = [], c = ''; String(n).trim().split(/\s+/).forEach(function (w) { while (w.length > max) { if (c) { a.push(c); c = ''; } a.push(w.slice(0, max)); w = w.slice(max); } if (!c) c = w; else if ((c + ' ' + w).length <= max) c += ' ' + w; else { a.push(c); c = w; } }); if (c) a.push(c); return a; };
      var N = L.map(function (x) { var a = wrap(x.n); a.forEach(function (p) { wn = Math.max(wn, p.length); }); return a; });
      var row = function (n, q, r, a) { var cq = '  ' + pad(q, wq), cr = P ? '  ' + pad(r, wr) : ''; return rpad(n, wn) + (st === 'itemsq' ? cr + cq : cq + cr) + (full ? '  ' + pad(a, wa) : ''); }, hr = line(wn + rest);
      if (o.hd) out.push(hr);
      out.push(row('ITEM NAME', 'QTY', 'PRICE', 'AMOUNT'), hr);
      L.forEach(function (x, i) { out.push(row(N[i][0], nn(x.q), x.r > 0 ? nn(x.r) : '-', x.r > 0 ? nn(x.q * x.r) : '-')); N[i].slice(1).forEach(function (p) { out.push(p); }); });
      if (tot) out.push(hr, row('TOTAL', nn(u), '', t ? nn(t) : ''));
    } else {
      if (o.hd) out.push(line(28));
      out.push(pad('QTY', wq) + (P ? '  ' + pad('RATE', wr) : '') + '  MODEL');
      L.forEach(function (x) { out.push(pad(nn(x.q), wq) + (P ? '  ' + pad(x.r > 0 ? nn(x.r) : '-', wr) : '') + '  ' + x.n + (full && x.r > 0 ? '\n' + pad('', wq) + '  = ' + nn(x.q * x.r) : '')); });
      if (tot) out.push(line(28), pad(nn(u), wq) + '  TOTAL PCS' + (full && t ? ' = ' + rs(t) : ''));
    }
    return '```' + out.join('\n').replace(/`/g, "'").replace(/ +$/gm, '') + '```';
  } else L.forEach(function (x, i) {
    var no = (i + 1) + '. ', q = nn(x.q) + ' pcs';
    if (st === 'bold') { out.push(no + bold(x.n), '    ' + q + pr(x)); }
    else if (st === 'detail') { if (i) out.push(''); out.push(no + bold(x.n), '    Qty: ' + q); if ((one || full) && x.r > 0) out.push('    Rate: ' + rs(x.r)); if (full && x.r > 0) out.push('    Amount: ' + rs(x.q * x.r)); }
    else if (st === 'brand') { var b = String(x.n).trim().split(/\s+/)[0].toUpperCase(); if (b !== last) { if (i) out.push(''); out.push(bold(b)); last = b; } out.push(no + (String(x.n).trim().slice(b.length).trim() || x.n) + ' - ' + q + pr(x)); }
    else if (st === 'qty') out.push(nn(x.q) + ' x ' + x.n + (one && x.r > 0 ? ' @ ' + rs(x.r) : full && x.r > 0 ? ' @ ' + rs(x.r) + ' = ' + rs(x.q * x.r) : ''));
    else if (st === 'qtyl') out.push(x.n + ((one || full) && x.r > 0 ? ' - ' + rs(x.r) : '') + (full && x.r > 0 ? ' x ' : ' - ') + q + (full && x.r > 0 ? ' = ' + rs(x.q * x.r) : ''));
    else out.push(no + x.n + ' - ' + q + pr(x));
  });
  if (tot) { var tt = 'Total: ' + nn(u) + ' pcs' + (full && t ? ' - ' + rs(t) : ''); out.push('', st === 'simple' ? tt : bold(tt)); }
  return out.join('\n');
}
function poFmtHtml_(t) {
  t = String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return t.split('```').map(function (p, i) { return i % 2 ? '<span style="font-family:Consolas,Menlo,monospace">' + p + '</span>' : p.replace(/(^|\n|\s)\*([^*\n]+)\*(?=\s|$)/g, '$1<b>$2</b>'); }).join('');
}
window.GWPO = { styles: [['simple','Simple list'],['bold','Bold names'],['detail','Detailed'],['items','Item table'],['table','Table - qty first'],['itemsq','Table - qty last'],['brand','By brand'],['qty','Qty first'],['qtyl','Qty last']],
  get: function () { var v = ''; try { v = localStorage.getItem('gwm_po_style') || ''; } catch (e) {} return this.styles.some(function (x) { return x[0] === v; }) ? v : 'simple'; },
  set: function (v) { try { localStorage.setItem('gwm_po_style', v); } catch (e) {} }, text: poFmt_, html: poFmtHtml_ };
})();
window.GWEML = { h: '<b>checking...</b>', line: function () { return '<span class="gwemi gwemi-ln">' + this.h + '</span>'; }, set: function (h) { this.h = h; [].forEach.call(document.querySelectorAll('.gwemi-ln'), function (e) { if (e.innerHTML !== h) e.innerHTML = h; }); } };   // the EMI line of Sync status
// ---- Purchase report sync (3137 purchases, 3138 their items, 3239 purchase returns): a sync of its own, every 15 minutes beside the stock syncs (juhain, 29 Dec 2026), into the owner's own purchase Sheet. Only counts and times are known here.
// GWPU = the line of Sync status, and the part "3137 purchase sync" with its own history under the sync history of every page. Everything comes from the All in one Sheet (action purlog);
// what ran before that (data/pur-log.json and sync-log.json) stays in the list until it is 7 days old ----
(function () {
  var css = document.createElement('style'); css.textContent = '#slogBox td:first-child,#gwPur td:first-child{white-space:nowrap}#gwPur{margin-top:16px}#gwPur .pfp{display:flex;flex-wrap:wrap;gap:1px 12px;font-size:12px;color:var(--mut)}#gwPur .pfp span{white-space:nowrap}#gwPur .pfrun{border:1px solid var(--brand,#0d9488);background:var(--soft,rgba(13,148,136,.08));border-radius:10px;padding:10px 12px;margin:8px 0;line-height:1.8;font-size:13px}'; document.head.appendChild(css);
  var base = document.currentScript && document.currentScript.src || window.CAT_SRC0 || location.href, HK = 'https://script.google.com/macros/s/AKfycbw8ZfvVeCVqO99yPXI4w342lR_VQvorTMoAsF4I-aCyi5z1kxP20RKWpY84xTpWZZ21yw/exec';
  var V = null, OLD = null, box = null, seen = false, busy = 0, last = 0, mine = 0, follow = 0, bad = 0; try { V = JSON.parse(localStorage.getItem('gwm_pursync') || 'null'); } catch (e) {}
  var IST = function (t) { return new Date((t === undefined ? Date.now() : +t) + 330 * 60000).toISOString(); }, pad = function (m) { var h = Math.floor(m / 60); return (h % 12 || 12) + ':' + ('0' + m % 60).slice(-2) + (h < 12 ? ' AM' : ' PM'); }, mins = function (t) { return +t.slice(0, 2) * 60 + +t.slice(3, 5); }, clock = function (t) { return pad(mins(IST(t).slice(11, 16))); }, h12 = function (t) { return pad(mins(t)); }, red = 'color:var(--red,#b91c1c)';
  var day = function (d) { return new Date(d + 'T06:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }); }, ago = function (t) { var m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m > 1439 ? '' : m < 1 ? ', just now' : ', ' + (m < 60 ? '' : Math.floor(m / 60) + ' h ') + (m % 60 || m < 60 ? m % 60 + ' min ' : '') + 'ago'; };
  var KIND = { a: 'Automatic', 1: '<b>1st compulsory</b>', 2: '<b>2nd compulsory</b>', h: 'Started by hand', f: 'With the stock sync' }, WHY = { s: 'purchase Sheet did not answer', c: 'GoAct was closed', g: 'GoAct could not be read' };
  // the three reports of one sync, in small: 3137 purchases, 3138 their items (it), 3239 purchase returns (rt). it / rt = new lines, g / s = failed, nothing = that report was not part of the sync yet
  var parts = function (x) { var P = [['3137', 'purchases', x.ok ? x.n : x.why || 'g']]; if (x.it !== undefined) P.push(['3138', 'items', x.it]); if (x.rt !== undefined) P.push(['3239', 'returns', x.rt]);
    return '<div class="pfp">' + P.map(function (p) { var no = typeof p[2] === 'string'; return '<span' + (no ? ' style="' + red + '" title="' + (WHY[p[2]] || WHY.g) + '"' : '') + '>' + (no ? '\u274C ' : '\u2705 ') + p[0] + ' ' + p[1] + (no ? ' failed' : p[2] && p[0] !== '3137' ? ' <b>+' + p[2] + '</b>' : '') + '</span>'; }).join('') + '</div>'; };
  var broke = function (x) { return x && x.ok ? [['it', 'items (3138)'], ['rt', 'purchase returns (3239)']].filter(function (p) { return typeof x[p[0]] === 'string'; }).map(function (p) { return p[1]; }).join(' and ') : ''; };
  var list = function () { return (V && V.log || []).map(function (x) { return { t: x[0] * 1000, st: x[1] * 1000, k: x[2], ok: x[3], n: x[4], why: x[5], op: x[6] ? [x[6], x[7]] : null, it: x[8], rt: x[9] }; }).concat(OLD || []).sort(function (a, b) { return b.t - a.t; }); };
  var run = function () { var r = V && V.run; if (r && r.s !== 'done' && r.s !== 'fail' && Date.now() - last < 60000 && Date.now() - Date.parse(r.start) < 25 * 60000) return r; return mine && Date.now() - mine < 60000 ? { start: new Date(mine).toISOString(), s: 'wait', kind: 'h' } : null; };
  var sunday = function () { return new Date(IST().slice(0, 10) + 'T00:00:00Z').getUTCDay() === 0; }, open = function () { var m = mins(IST().slice(11, 16)); return !sunday() && m >= 570 && m < 1230; };
  function next() {
    if (!V) return ''; if (V.off && open()) return 'paused while the GoAct server is down';
    if (open() && V.next) { var t = V.next; while (t < Date.now() - 60000) t += (V.every || 15) * 60000; if (mins(IST(t).slice(11, 16)) <= 1224 && IST(t).slice(0, 10) === IST().slice(0, 10)) { var m0 = mins(IST().slice(11, 16)), k = (V.times || []).filter(function (x) { return mins(x) > m0 && mins(x) < mins(IST(t).slice(11, 16)); })[0]; return k ? h12(k) + ' (compulsory)' : 'around ' + clock(t); } }
    if (open() && !V.next && mins(IST().slice(11, 16)) < 1224) return 'within 15 minutes';
    return (!sunday() && mins(IST().slice(11, 16)) < 570 ? 'today' : new Date(IST().slice(0, 10) + 'T00:00:00Z').getUTCDay() === 6 ? 'on Monday' : 'tomorrow') + ' at 9:30 AM';
  }
  function line() {
    if (!V) return '<b>' + (bad ? 'could not check right now' : 'checking...') + '</b>';
    var L = list().filter(function (x) { return x.k !== 'h' || !x.op || x.op[1] >= IST(x.t).slice(0, 10); }), x = L[0], d = IST().slice(0, 10), n = list().reduce(function (a, y) { return a + (IST(y.t).slice(0, 10) === d ? y.n : 0); }, 0), good = L.filter(function (y) { return y.ok; })[0];
    var h = !x ? '<b>not read yet</b>' : x.ok ? '<b>\u2705 Successful (' + clock(x.t) + (IST(x.t).slice(0, 10) === d ? '' : ', ' + day(IST(x.t).slice(0, 10))) + ago(x.t) + ')</b>' : '<b style="' + red + '">\u274C LAST TRY FAILED (' + clock(x.t) + ago(x.t) + ')</b>' + (WHY[x.why] ? ' - ' + WHY[x.why] : '') + (good ? ', last good: ' + clock(good.t) + ago(good.t) : '');
    if (broke(x)) h += ' <b style="' + red + '">' + broke(x) + ' could not be read, the next sync tries again</b>'; h += ' - ' + (n ? n + ' new purchase' + gwS(n) : 'no new purchase') + ' today. Next: ' + next();
    return run() ? '<b>\u23F3 Running now</b> - before this: ' + h : h;
  }
  function draw() {
    if (window.GWTOP) GWTOP.draw(); var h = line(); [].forEach.call(document.querySelectorAll('.gwpu-ln'), function (e) { if (e.innerHTML !== h) e.innerHTML = h; });
    if (!box) return; var F = V && V.times, L = list(), d = IST().slice(0, 10), r = run(), T = L.filter(function (x) { return IST(x.t).slice(0, 10) === d; }), f = T.filter(function (x) { return !x.ok; }).length, n = T.reduce(function (a, x) { return a + x.n; }, 0);
    h = '<div><b>Purchase report sync</b> <span class="muted">(on its own, beside the stock syncs: every ' + (V && V.every === 30 ? '30 minutes for now, because GoAct is slow or did not answer' : '15 minutes') + ', Monday to Saturday, 9:30 AM - 8:30 PM)</span></div>';
    if (r) { var at = { wait: 0, prep: 0, login: 1, again: 1, open: 2, enter: 3 }[r.s] || 0, m = Math.max(0, Math.floor((Date.now() - Date.parse(r.start)) / 60000));
      h += '<div class="pfrun"><b>\u23F3 Running now</b> <span class="muted">- ' + String(KIND[r.kind] || KIND.a).replace(/<\/?b>/g, '').toLowerCase() + ', started ' + clock(Date.parse(r.start)) + ', ' + (m < 1 ? 'under 1' : m) + ' min so far (usually 3 min)</span>' + ['Start the server', 'Log in to GoAct', 'Read the purchases (3137)', 'Enter new ones in the purchase Sheet', 'Read their items (3138)', 'Read the purchase returns (3239)'].map(function (t, i) { return '<div' + (i > at ? ' class="muted"' : '') + '>' + (i < at ? '\u2705 ' : i === at ? '\u23F3 ' : '\u25CB ') + t + '</div>'; }).join('') + '</div>'; }
    else if (V) h += '<div class="muted" style="margin:4px 0">Next: ' + next() + '.' + (F ? ' Compulsory ones at ' + F.map(h12).join(' and ') + ' (change them in the purchase Sheet: Purchase report sync menu).' : '') + '</div>';
    if (T.length) h += '<div style="margin:4px 0">Today: <b>' + T.length + ' sync' + gwS(T.length) + '</b>, ' + (f ? '<b style="' + red + '">' + f + ' failed</b>' : 'all successful') + ', ' + (n ? '<b>' + n + '</b> new purchase' + gwS(n) : 'no new purchase') + '.</div>';
    if (L.length) h += '<div style="margin-top:8px"><b>Last 7 days</b> <span class="muted">(newest first)</span></div><div class="tblwrap" style="max-height:260px;overflow:auto"><table class="tbl"><thead><tr><th class="l">When</th><th class="l">Type</th><th class="l">Result</th><th class="l">New purchases</th><th class="l">Reports</th><th class="l">Took</th></tr></thead><tbody>' + L.map(function (x) {
      return '<tr><td class="l">' + new Date(x.t).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) + '</td><td class="l">' + (KIND[x.k] || '') + (x.op ? '<div class="muted" style="font-size:11.5px">' + day(x.op[0]) + (x.op[1] === x.op[0] ? '' : ' - ' + day(x.op[1])) + '</div>' : '') + '</td><td class="l">' + (x.ok ? '\u2705 done' : '\u274C <b style="' + red + '">FAILED</b> <span class="muted">' + (WHY[x.why] || '') + '</span>') + '</td><td class="l">' + (x.n ? '<b>' + x.n + '</b>' : x.ok ? 'none' : '-') + '</td><td class="l">' + parts(x) + '</td><td class="l">' + (x.st ? Math.max(1, Math.round((x.t - x.st) / 60000)) + ' min' : '-') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    else if (V) h += '<p class="muted">The list starts with the first one.</p>'; else h += '<p class="muted">' + (bad ? 'Could not be read right now, it is tried again.' : 'Loading...') + '</p>';
    if (box._h !== h) { var w = box.querySelector('.tblwrap'), y = w ? w.scrollTop : 0; box.innerHTML = box._h = h; w = box.querySelector('.tblwrap'); if (w) w.scrollTop = y; }
  }
  var file = function (f) { return fetch(new URL('data/' + f + '?t=' + Date.now(), base).href, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); };
  function old() {   // the runs before 29 Dec 2026, 1 PM
    if (OLD) return Promise.resolve(); var lim = Date.now() - 7 * 864e5; if (lim > Date.parse('2026-12-30T00:00:00Z')) { OLD = []; return Promise.resolve(); }
    return Promise.all([file('pur-log.json'), file('sync-log.json')]).then(function (R) { var W = function (w) { return w ? w === 'sheet' ? 's' : w === 'closed' ? 'c' : 'g' : ''; };
      OLD = ((R[0] || {}).log || []).map(function (x) { return { t: Date.parse(x.t), st: Date.parse(x.start) || 0, k: x.n, ok: x.ok, n: x.add || 0, why: W(x.why) }; }).concat((R[1] || []).filter(function (x) { return x.pu; }).map(function (x) { return { t: Date.parse(x.t), st: x.op ? Date.parse(x.st) || 0 : 0, k: x.op ? 'h' : 'f', ok: x.pu === 'ok', n: x.pa || 0, why: W(x.pw), op: x.op && x.op[0] ? x.op : null }; })).filter(function (x) { return x.t > lim; }); });
  }
  function load() { last = Date.now(); return fetch(HK + '?action=purlog&t=' + last, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw 0; bad = 0; last = Date.now(); V = j; if (j.run) mine = 0; try { localStorage.setItem('gwm_pursync', JSON.stringify(Object.assign({}, j, { run: null, log: j.log.slice(-60) }))); } catch (e) {} }).catch(function () { bad = 1; }); }
  function vis() { return seen && box && box.offsetParent || document.getElementById('gwTop') && document.getElementById('gwTop').offsetParent || [].some.call(document.querySelectorAll('.gwpu-ln'), function (e) { return e.offsetParent; }); }
  function tick() {   // asked only while it can be seen: every 10 s while one runs, soon after the next one is due, else every 3 minutes
    if (busy || document.hidden || !follow && !vis()) return; var a = Date.now() - last, due = V && V.next && Date.now() > V.next + 20000 && last < V.next + 20000;
    if (a < (run() || follow ? 9000 : due ? 15000 : bad ? 30000 : 180000)) { draw(); return; }
    busy = 1; Promise.all([load(), old()]).then(function () { busy = 0;
      if (follow && !run()) { var x = list().filter(function (x) { return x.k === 'h' && x.st > follow - 60000; })[0]; if (x || Date.now() - follow > 10 * 60000) { follow = 0; if (window.toast) toast(!x ? 'The purchase report sync takes longer than usual. See Sync status.' : x.ok ? 'Purchases are in: ' + (x.n || 'no') + ' new.' : 'The purchase report sync failed: ' + (WHY[x.why] || WHY.g) + '.'); } }
      draw(); });
  }
  window.GWPU = {
    // a run GitHub accepted but has not started after 5 minutes (29 Dec 2026, twice): the Sheet starts a new one by itself, so it does not count as running here
    stuck: null, runs: function (R) { var me = this; me.stuck = null; return R.filter(function (r) { var x = r.status === 'queued' && Date.now() - Date.parse(r.created_at) > 5 * 60000; if (x && !me.stuck) me.stuck = r; return !x; }); },
    top: function () { setTimeout(tick, 300); if (!V) return { say: bad ? 'could not check right now' : 'checking...' };
      var L = list().filter(function (x) { return x.k !== 'h' || !x.op || x.op[1] >= IST(x.t).slice(0, 10); }), x = L[0], g = L.filter(function (y) { return y.ok; })[0], d = IST().slice(0, 10), n = list().reduce(function (a, y) { return a + (IST(y.t).slice(0, 10) === d ? y.n : 0); }, 0);
      return { run: !!run(), bad: x && !x.ok ? 'last try failed at ' + clock(x.t) + (WHY[x.why] ? ', ' + WHY[x.why] : '') : broke(x) ? broke(x) + ' not read at ' + clock(x.t) : '', at: g ? g.t : 0, next: next(), more: (n || 'no') + ' new purchase' + gwS(n) + ' today' }; },
    line: function () { setTimeout(tick, 300); return '<span class="gwpu-ln">' + line() + '</span>'; },
    // the Purchases only button: it runs beside a stock sync, so the page's own sync display is not touched
    start: function (q) {
      var no = function (m) { mine = 0; draw(); if (window.toast) toast(m); else alert(m); }; if (!open()) { no('GoAct is closed now, the purchase reports can be read 9:30 AM - 8:30 PM, Monday to Saturday.'); return; } if (follow || run()) { no('The purchase report sync is already running.'); return; }
      mine = Date.now(); draw(); fetch(HK + '?action=refresh' + q, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) { no(j.error || 'The purchase report sync could not be started.'); return; } follow = mine || Date.now(); last = Date.now(); if (window.toast) toast('Purchase report sync started, it takes about 3 minutes. You can keep working.'); }).catch(function () { no('The Google Sheet did not answer. Try again in a minute.'); });
    },
    stock: function (R) { return (R || []).filter(function (r) { return !/3137 sync|^Purchases only/.test(r.display_title || ''); }); }   // the runs that sync stock
  };
  var go = function () {
    setInterval(tick, 5000); document.addEventListener('visibilitychange', tick);
    var s = document.getElementById('slogBox'); if (!s || box || !window.IntersectionObserver) return;
    box = document.createElement('div'); box.id = 'gwPur'; box.setAttribute('data-nosearch', ''); box.style.minHeight = '40px'; s.parentNode.insertBefore(box, s.nextSibling); draw();
    new IntersectionObserver(function (E) { seen = E[E.length - 1].isIntersecting; if (seen) tick(); }, { rootMargin: '150px' }).observe(s.parentNode);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
// ---- the top of Sync status (juhain, 31 Dec 2026: "its so messy now"): first the state in a few plain lines (GWTOP), then the buttons, then every report with its downloads, closed until asked for.
// The page fills #syncInfo (made anew each time) or #autoBox as before; here its parts are only put in order, so nothing is lost ----
(function () {
  var KEY = 'gwm_syncdet', open = 0, T = null, B = null, S = null, last = ''; try { open = localStorage.getItem(KEY) === '1'; } catch (e) {}
  var c = document.createElement('style'); c.textContent = '.gwsy{display:flex;flex-direction:column}.gwsy>*{order:9}.gwsy>#gwTop{order:1}.gwsy>.gwsb{order:2}.gwsy>#syncBar{order:3}.gwsy>span{order:3}.gwsy>#gwDet{order:4}.gwsy>.gwsi{order:5}.gwsy:not(.det)>.gwsi,.gwsy:not(.det)>.gwsp{display:none!important}.gwsy>.gwsp{order:5;margin:4px 0 6px}'
    + '#gwTop{line-height:1.5;font-size:13px}#gwTop .th{display:flex;align-items:center;gap:9px;font-size:16px;font-weight:700;margin:2px 0 10px}#gwTop .tw{margin:0 0 8px;padding:7px 11px;border-radius:9px;background:rgba(220,38,38,.1);border:1px solid rgba(220,38,38,.35)}#gwTop .tw.am{background:rgba(217,119,6,.12);border-color:rgba(217,119,6,.4)}'
    + '#gwTop .tg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}#gwTop .tc{border:1px solid var(--line);border-radius:11px;padding:10px 13px 11px;background:var(--card);min-width:0}#gwTop .tc>i{display:block;font-style:normal;font-size:12px;font-weight:600;color:var(--mut);margin-bottom:2px}#gwTop .tc>b{font-size:14.5px;font-weight:700}#gwTop .tc>div{font-size:12.5px;color:var(--mut);overflow-wrap:anywhere}#gwTop .no{color:var(--red,#b91c1c)}#gwTop .tm{display:flex;gap:9px;margin-top:10px;padding:9px 13px 10px;border:1px solid var(--line);border-radius:11px;background:var(--card);font-size:12.5px;color:var(--mut)}#gwTop .tm>div{min-width:0;overflow-wrap:anywhere}#gwTop .tm>div>b{font-size:13.5px;color:var(--ink)}#gwTop .tm div b{color:var(--ink)}'
    + '.gwsy>.gwsb{margin-top:12px!important}.gwsy>.gwsb>.btn:not(#refreshNowBtn){background:var(--card)!important;border-color:var(--line)!important;color:var(--ink)!important}.gwsy>.gwsb>.btn:not(#refreshNowBtn):not(:disabled):hover{border-color:var(--brand)!important}.gwsy>.gwsb>#refreshNowBtn{background:var(--brand);border-color:var(--brand);color:#fff}'
    + '#gwDet{align-self:flex-start;margin:12px 0 2px;padding:4px 0;background:none;border:0;color:var(--brand);font:inherit;font-size:13px;font-weight:600;cursor:pointer}#gwDet::before{content:"";display:inline-block;width:6px;height:6px;margin:0 9px 2px 3px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(-45deg);transition:transform .15s}.det>#gwDet::before{transform:rotate(45deg)}'
    + '@media(min-width:761px){.gwsy>.gwsi{position:relative;padding:8px 0 8px 190px;border-bottom:1px solid var(--line)}.gwsy>.gwsi>.gwsl{position:absolute;left:0;top:8px;color:var(--mut)}.gwsy>.gwsi>.gwsl>span{display:none}.gwsy>.gwsi .gwsv{font-weight:500}.gwsy>.gwsi .gwrd{display:none}}'
    + '@media(max-width:760px){#gwTop .tg{grid-template-columns:minmax(0,1fr);gap:8px}.gwsy>.gwsb>*{grid-column:auto!important}.gwsy>.gwsb>#refreshNowBtn,.gwsy>.gwsb>span,.gwsy>.gwsb>[onclick^=sheetMergeNow]{grid-column:1/-1!important}}'; document.head.appendChild(c);
  var host = function () { return document.getElementById('autoBox') || document.getElementById('syncInfo'); }, tx = function (e) { return (e ? e.textContent : '').trim(); };
  var row = function (H, n) { var L = H.querySelectorAll('.gwsi'); for (var i = 0; i < L.length; i++) if (tx(L[i].querySelector('.gwsl')).indexOf(n) === 0) return L[i].querySelector('.gwsv'); return null; };
  var when = function (t) { if (!t) return '-'; var o = { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }, day = { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }, d = new Date(t), m = Math.max(0, Math.round((Date.now() - d) / 60000)), a = d.toLocaleDateString('en-IN', day);
    return (a === new Date().toLocaleDateString('en-IN', day) ? '' : a + ', ') + d.toLocaleTimeString('en-IN', o).toUpperCase() + (m < 1 ? ' (just now)' : m < 60 ? ' (' + m + ' min ago)' : m < 1440 ? ' (' + Math.floor(m / 60) + ' h ' + (m % 60 ? m % 60 + ' min ' : '') + 'ago)' : ''); };
  // the full check of last month (juhain, 1 Jan 2027): on the 1st everything of the month before is read again and corrected (automation/month-check.mjs)
  function month(S) {
    var d = new Date(Date.now() + 330 * 60000).toISOString(), m = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 2, 1)).toISOString().slice(0, 7), nm = function (x) { return new Date(x + '-15T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }); }, box = function (i, b, t) { return '<div class="tm"><span>' + i + '</span><div><b>' + b + '</b><div>' + t + '</div></div></div>'; };
    if (m >= '2026-12' && +d.slice(8, 10) <= 10 && (!S || S.m < m)) return box('\uD83D\uDDD3\uFE0F', 'Full check of ' + nm(m) + ': not done yet', 'After the first morning sync, all of ' + nm(m) + ' is read from GoAct again and anything that changed is corrected. The normal syncs go on as always.');
    if (!S || !S.parts) return '';
    var P = S.parts, f = function (k) { return (P[k] || {}).fix || 0; }, bad = function (k) { return !P[k] || !P[k].ok; }, L = [['Sales', ['sales']], ['Returns', ['returns']], ['Opening stock', ['opening']], ['Purchases', ['pur', 'items']], ['Purchase returns', ['pret']]];
    var one = L.map(function (x) { var n = Math.max.apply(null, x[1].map(f)); return x[0] + ' ' + (x[1].some(bad) ? '<span class="no">not read yet</span>' : n ? '<b>' + n.toLocaleString('en-IN') + ' corrected</b>' : 'all correct'); }).join(' \u00B7 ');
    return S.ok ? box('\u2705', 'Full check of ' + nm(S.m) + ' successful: ' + (S.fix ? S.fix.toLocaleString('en-IN') + ' line' + (S.fix === 1 ? '' : 's') + ' corrected' : 'everything correct'), one + '<br>All days of ' + nm(S.m) + ' were read from GoAct again on ' + new Date(S.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).replace(/\b([ap])m\b/, function (x) { return x.toUpperCase(); }) + '. This runs on the 1st of every month.')
      : box('\u26A0\uFE0F', 'Full check of ' + nm(S.m) + ': not complete', one + '<br>' + (+d.slice(8, 10) <= 10 ? 'What is missing is tried again after a later sync. Data already saved stays as it is.' : 'What is missing could not be read. Data already saved stays as it was.'));
  }
  function html(H) {
    var M = window.META || (window.AUTO || {}).meta || {}, st = tx(row(H, 'Last sync')), nx = tx(row(H, 'Next automatic sync')).replace(/ \(at night.*$/, '').replace(/around [A-Z][a-z]{2} (?=.*\(in \d+ min\))/, 'around ').replace(/\b([ap])m\b/, function (x) { return x.toUpperCase(); }), P = window.GWPU ? GWPU.top() : {}, W = [], bad = 0, down = M.ranAt && GWO.off(M);
    var N = { items: '3320 Item List', products: 'products-export', sales: '3112 Sales report', returns: '3004 Returns report', opening: '3332 Opening stock' }, F = Object.keys(N).filter(function (k) { return M[k] && M[k].ok === false && !(down && k !== 'products'); }).map(function (k) { return N[k]; });
    var busy = /^(\u23F3|\uD83D\uDD01 Retrying)/.test(st), ok = /^\u2705/.test(st), read = !st || /^(checking|could not check)/.test(st);
    if (down) W.push('<div class="tw am"><b>' + GWO.why(M) + '.</b> Only the website stock is synced for now, GoAct is tried again ' + GWO.again(down) + '.</div>');
    if (F.length) { bad = 1; W.push('<div class="tw"><b>Not updated: ' + F.join(', ') + '.</b> Older data is shown, the next sync tries again.</div>'); }
    if (!ok && !busy && !read && !(F.length && /^\u26A0/.test(st))) { bad = 1; W.push('<div class="tw am">' + esc(st) + '</div>'); }
    var w = H.querySelector('#salesWarn') || H.querySelector('.gwsi>div[style*="#fff7e6"]'); if (w && tx(w) && w.style.display !== 'none') { bad = 1; W.push('<div class="tw am">' + w.innerHTML + '</div>'); }
    if (P.bad) { bad = 1; W.push('<div class="tw"><b>Purchase report sync:</b> ' + P.bad + '. The next sync tries again.</div>'); }
    var e = tx(document.querySelector('#gwTop .gwemi-ln') || document.querySelector('.gwemi-ln')), ef = /FAILED|upload is OFF/.test(e); if (ef) { bad = 1; W.push('<div class="tw"><b>EMI upload:</b> ' + (/OFF/.test(e) ? 'the automatic upload is off' : 'the last upload failed') + '.</div>'); }
    var hd = busy ? '<span>\u23F3</span>Syncing now' : read && !M.ranAt ? '<span>\u23F3</span>Checking...' : bad ? '<span>\u26A0\uFE0F</span>Something needs a look' : down ? '<span>\u26A0\uFE0F</span>Website stock only' : '<span>\u2705</span>Everything is up to date';
    var card = function (n, b, l) { return '<div class="tc"><i>' + n + '</i><b>' + b + '</b>' + l.map(function (x) { return '<div>' + x + '</div>'; }).join('') + '</div>'; };
    return { h: '<div class="th">' + hd + '</div>' + W.join('') + '<div class="tg">' + card('Stock and sales sync', when(M.ranAt && Date.parse(M.ranAt)), [busy ? esc(st.replace(/^\u23F3\s*/, '')) : 'Next: ' + (esc(nx) || '-')])
      + card('Purchase report sync', P.say || when(P.at), P.say ? [] : [(P.run ? '\u23F3 Running now' : 'Next: ' + P.next) + ' \u00B7 ' + P.more]) + '<div class="tc emi"><i>EMI upload</i><div></div></div></div>' + month(M.month) };
  }
  var emi = function () { return (window.GWEML ? GWEML.h : '').replace(/^<b>([^<]*(?:<span[^>]*>[^<]*<\/span>)?)/, '<b>$1'); };
  function draw() {
    var H = host(); if (!H || !T) return; var h = html(H).h, e = emi(); if (h + e === last && T.parentNode === H) return; last = h + e; T.innerHTML = h; var x = T.querySelector('.emi>div'); x.className = 'gwemi gwemi-ln'; x.innerHTML = e;
  }
  function order() {
    var H = host(); if (!H || !H.querySelector('.gwsi')) return; H.classList.add('gwsy'); H.classList.toggle('det', !!open);
    if (!T) { T = document.createElement('div'); T.id = 'gwTop'; B = document.createElement('button'); B.type = 'button'; B.id = 'gwDet'; B.onclick = function () { open = !open; try { localStorage.setItem(KEY, open ? '1' : '0'); } catch (e) {} order(); }; }
    B.textContent = open ? 'Hide the reports and downloads' : 'Show every report and its download'; B.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (T.parentNode !== H) H.appendChild(T); if (B.parentNode !== H) H.appendChild(B);
    S = S || document.querySelector('#syncPanel>p.ovsub,#tab-sync .panel>p.sub'); if (S && S.parentNode !== H) { S.classList.add('gwsp'); H.appendChild(S); } draw();
  }
  window.GWTOP = { draw: draw };
  var go = function () { var H = host(); if (!H || !window.MutationObserver) return; order(); new MutationObserver(order).observe(H, { childList: true }); setInterval(function () { if (T && T.offsetParent) draw(); }, 5000);
    ['lastRun', 'nextRun', 'salesWarn'].forEach(function (id) { var e = document.getElementById(id); if (e) new MutationObserver(draw).observe(e, { childList: true, characterData: true, subtree: true }); }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
// ---- EMI upload automation status, under the sync history of every page: loaded only when that part comes on screen ----
(function () {
  var me = document.currentScript && document.currentScript.src || ''; if (!me) return;
  var P = null, load = function () {   // emi/status.js, once
    return window.GWEMI ? Promise.resolve() : P || (P = new Promise(function (ok, no) { var e = document.createElement('script'); e.src = me.replace(/settings\.js/, 'emi/status.js'); e.onload = ok; e.onerror = function () { P = null; e.remove(); no(); }; document.head.appendChild(e); }));
  };
  // report downloads (3320, products-export, 3004, 3112) ask for the Sheet password first; one saved login for these and the EMI files
  document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest && ev.target.closest('button[onclick^="dlFile("],button[onclick^="dlSynced("],button[onclick^="dlSalesCsv("],button[onclick^="GWSR.csv("],button[onclick^="GWDL.lock"]');
    if (!b || b.disabled || /(?:^|; )gwm_emi_login=[^;]/.test(document.cookie)) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    load().then(function () { GWEMI.need(function () { b.click(); }, 'Download report', 'Report downloads need the Sheet password.'); }, function () { alert('Could not open the password box - check the internet and try again.'); });
  }, true);
  if (!window.IntersectionObserver) return;
  var go = function () {
    var s = document.getElementById('gwPur') || document.getElementById('slogBox'); if (!s || document.getElementById('gwEmi')) return;
    var d = document.createElement('div'), on = 0; d.id = 'gwEmi'; d.style.cssText = 'margin-top:16px;min-height:40px'; d.innerHTML = '<b>EMI upload automation status</b>'; s.parentNode.insertBefore(d, s.nextSibling);
    new IntersectionObserver(function (E) {
      var v = E[E.length - 1].isIntersecting; if (window.GWEMI) GWEMI.see(v); if (!v || on) return; on = 1;
      load().then(function () { GWEMI.show(d, true); }, function () { on = 0; });
    }, { rootMargin: '150px' }).observe(d.parentNode);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  window.addEventListener('load', function () { try { if ((window.top !== window && window.name !== 'gwfs')) return; } catch (e) { return; } setTimeout(function () { if (!document.hidden && document.getElementById('slogBox')) load().then(function () { GWEMI.warm(); }, function () {}); }, 2500); });   // after the page itself is ready
})();
// ---- Sync status, Stock mismatch and Sales fixes open alone: the rest of the page is hidden until Back (or the same button again) ----
(function () {
  var go = function () {
    var H = document.documentElement, P = ['syncPanel', 'sfPanel', 'mmPanel'].map(function (i) { return document.getElementById(i); }).filter(Boolean); if (!P[0] || P[0].id !== 'syncPanel' || !window.MutationObserver) return;
    var st = document.createElement('style'), cur = null, prev = null, y = 0; document.head.appendChild(st);
    st.textContent = '.gwsolo #syncPanel~.panel:not(.gwcur),.gwsolo #syncPanel~.nav,.gwsolo #syncPanel~.prio,.gwsolo #syncPanel~p{display:none!important}';
    var show = function (e, v) { e.style.display = v ? '' : 'none'; }, op = function (e) { return e.style.display !== 'none'; };
    window.addEventListener('scroll', function () { if (!cur) y = window.pageYOffset || 0; }, { passive: true });
    var chk = function () {
      var a = P.filter(op), n = a.filter(function (e) { return e !== cur; })[0] || a[0] || null; if (n === cur) return;
      if (n) prev = cur && n === P[0] ? cur : null;                       // Sync status opened from Stock mismatch: Back goes there
      else if (prev) { n = prev; prev = null; show(n, true); }
      cur = n; P.forEach(function (e) { e.classList.toggle('gwcur', e === n); if (e !== n) show(e, false); }); H.classList.toggle('gwsolo', !!n); mo.takeRecords();
      if (n) setTimeout(function () { n.scrollIntoView(); }, 0); else window.scrollTo(0, y);
    }, mo = new MutationObserver(chk);
    P.forEach(function (e) {
      var h = e.querySelector('h3'), b = e.querySelector('h3 button[onclick^=toggle]') || document.createElement('button'); b.type = 'button'; b.className = 'btn sm qdl gwback'; b.innerHTML = '&larr; Back'; b.title = 'Close this and go back to the page'; b.onclick = function () { show(e, false); };
      if (h) h.appendChild(b); mo.observe(e, { attributes: true, attributeFilter: ['style'] });
    });
    chk();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
// ---- Download menu: the same on the Overview and on every stock category page (CSV, Excel or PDF) ----
(function () {
  var SRC = document.currentScript && document.currentScript.src || '', ROOT = SRC.replace(/settings\.js.*$/, ''), $i = function (i) { return document.getElementById(i); };
  var ist = function (n) { return new Date(Date.now() + 330 * 60000 - n * 864e5).toISOString().slice(0, 10); };
  var say = function (m) { if (window.toast) window.toast(m); }, lib = function (u) { return new Promise(function (ok, no) { var e = document.createElement('script'); e.src = u; e.onload = ok; e.onerror = function () { e.remove(); no(new Error('Could not load the file maker - check the internet and try again.')); }; document.head.appendChild(e); }); };
  var save = function (blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); URL.revokeObjectURL(a.href); }, 1500); };
  var json = function (f) { return fetch(ROOT + 'data/' + f + '?t=' + Date.now(), { cache: 'no-store', raw: 1 }).then(function (r) { if (!r.ok) throw new Error('That report is not saved yet.'); return f.slice(-4) === 'json' ? r.json() : r.text(); }); };
  var csv = function (t) { return (window.Papa ? Promise.resolve() : lib(ROOT + 'lib/papaparse.min.js')).then(function () { return Papa.parse(t.replace(/^\ufeff/, ''), { skipEmptyLines: true }).data; }); };
  var KEY = { 'item-list.csv': 'SP', 'item-list-fp.csv': 'FP', 'item-list-acc.csv': 'ACC', 'item-list-fpg.csv': 'FPG', 'item-list-fps.csv': 'FPS', 'item-list-ea.csv': 'EA', 'item-list-eol.csv': 'EOL' };
  var it = function (js, b, t, lock) { return '<button type="button" class="dlitem" onclick="' + js + '"><b>' + b + (lock ? ' &#128274;' : '') + '</b><i>' + t + '</i></button>'; };
  var hd = function (t, top) { return '<div class="dlstep' + (top ? ' dmtop' : '') + '">' + t + '</div>'; };
  var links = function (L) { return '<div class="dmln">' + L.map(function (x) { return '<a href="' + ROOT + x[0] + '">' + x[1] + '</a>'; }).join('') + '</div>'; };
  var G = window.GWDL = { f: 'csv', d: 'today', on: false,
    all: function () { return !!window.OV || !(window.CAT && window.CAT.items); },
    cat: function () { return G.all() ? '' : KEY[window.CAT.items] || String(window.CAT.items).replace(/^item-list-|\.csv$/g, '').toUpperCase(); },
    from: function () { return G.d === 'yest' ? ist(1) : G.d === 'week' ? ist(6) : G.d === 'month' ? ist(0).slice(0, 8) + '01' : G.d === 'lmonth' ? gwLM()[0] : G.d === 'lyear' ? gwLY()[0] : G.d === 'all' ? '' : ist(0); },
    to: function () { return G.d === 'yest' ? ist(1) : G.d === 'lmonth' ? gwLM()[1] : G.d === 'lyear' ? gwLY()[1] : ist(0); },
    span: function () { var a = G.from(), b = G.to(); return a === b ? a : (a || 'all') + '_to_' + b; },
    close: function () { var m = $i('dlMenu'); if (m) m.classList.remove('open'); },
    pick: function (k, v) { G[k] = v; G.draw(); },
    // rows (first = headings) to the chosen format
    out: function (rows, name) {
      if (G.on && rows.length < 2) { say('Nothing to download - no item matches what you picked.'); return Promise.resolve(); }
      if (G.on) { name = name.replace(/_AllPriorities|_AllStock/, ''); if (G.lab()) name += '_' + G.lab(1); }
      var num = function (v) { return typeof v === 'string' && /^-?\d{1,9}(\.\d+)?$/.test(v) && !/^-?0\d/.test(v) ? +v : v == null ? '' : v; }, P;
      if (G.f === 'xlsx') P = (window.XLSX ? Promise.resolve() : lib(ROOT + 'lib/xlsx.min.js?v=1')).then(function () { var ws = XLSX.utils.aoa_to_sheet(rows.map(function (r) { return r.map(num); }));
        ws['!cols'] = rows[0].map(function (h, i) { var w = String(h).length; rows.slice(1, 300).forEach(function (r) { w = Math.max(w, String(r[i] == null ? '' : r[i]).length); }); return { wch: Math.min(48, w + 2) }; });
        var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Report'); save(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name + '.xlsx'); });
      else if (G.f === 'pdf') P = (window.jspdf ? Promise.resolve() : lib('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js')).then(function () { return window.jspdf.jsPDF.API.autoTable ? 0 : lib('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'); }).then(function () {
        var d = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' }); d.setFontSize(13); d.text(name.replace(/_/g, ' '), 30, 30);
        d.autoTable({ head: [rows[0].map(String)], body: rows.slice(1).map(function (r) { return r.map(function (v) { return v == null ? '' : String(v); }); }), startY: 42, styles: { fontSize: 7, cellPadding: 2 }, headStyles: { fillColor: [15, 23, 42] } }); d.save(name + '.pdf'); });
      else { var q = function (v) { v = String(v == null ? '' : v); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; save(new Blob(['\ufeff' + rows.map(function (r) { return r.map(q).join(','); }).join('\r\n')], { type: 'text/csv;charset=utf-8' }), name + '.csv'); P = Promise.resolve(); }
      return P.then(function () { say('Downloaded - check your Downloads folder.'); }).catch(function (e) { say('Download failed: ' + (e && e.message || e)); });
    },
    nm: function (k) { if (G.lab() && !/^3320/.test(k)) k += '_' + G.lab(1); var c = G.cat(); return 'GoWelMart_' + (c ? { SP: 'Smartphones', FP: 'FeaturePhones', ACC: 'Accessories', FPG: 'FactoryPrice', FPS: 'FPStock', EA: 'Electronics', EOL: 'EOL' }[c] || (document.querySelector('.catmain a.on') || { innerText: c }).innerText.replace(/[^A-Za-z0-9]+/g, '') : 'All') + '_' + k; },
    // ---- the step after pressing a report: Priority / Group / Category (its own choice, the page's filters are not used) ----
    k: '', S: { p: {}, g: {}, c: {}, a: {}, w: '' }, meta: null,
    PN: { HP: 'High (HP)', MP: 'Medium (MP)', LP: 'Low (LP)', OTHER: 'No priority' },
    any: function (o) { return Object.keys(o).filter(function (x) { return o[x]; }); },
    CK: { SP: 'Smartphones', FP: 'Feature phones', ACC: 'Accessories', FPG: 'Factory Price', FPS: 'FP Stock', EA: 'Electronics & Appliances' },
    catL: function () { return window.OV ? CATS.map(function (x) { return x.k; }) : Object.keys(G.CK).concat((window.CXN || []).map(function (m) { return m[0]; })); },
    catN: function (c) { return c === 'EOL' ? 'EOL' : window.OV ? (CATS.filter(function (x) { return x.k === c; })[0] || { n: c }).n : G.CK[c] || ((window.CXN || []).filter(function (m) { return m[0] === c; })[0] || [c, c])[1]; },
    grN: function (g) { return window.GRP_NAMES && GRP_NAMES[g] || g || 'Other'; },
    // item code -> category, priority, group (from the synced 3320 list)
    load: function () { return G.meta ? Promise.resolve(G.meta) : json('overview.csv').then(csv).then(function (R) { var c0 = G.cat(), o = {}; R.slice(1).forEach(function (r) { if (r.length < 6 || c0 && r[0] !== c0) return; var p = String(r[3]).trim().toUpperCase();
      o[String(r[4]).trim()] = { c: r[0], p: /^(HP|MP|LP)$/.test(p) ? p : 'OTHER', g: G.all() ? '' : window.GRP && window.grpOf ? grpOf(r[1]) : '', a: G.all() && r[0] === 'ACC' ? GWR.grp({ k: 'ACC', m: r[1] }) : '' }; }); return G.meta = o; }); },
    ok: function (m, c, skip, anyA) { var S = G.S, one = function (k, v) { return skip === k || !G.any(S[k]).length || !!S[k][v]; };
      return one('p', m.p) && one('g', m.g) && one('c', m.c) && (m.c !== 'ACC' || !G.all() || anyA || one('a', m.a)) && (skip === 'w' || !S.w || !(window.APPF && APPF.codes) || (S.w === 'app') === !!APPF.codes[c]); },
    picked: function () { var S = G.S; return !!(G.any(S.p).length || G.any(S.g).length || G.any(S.c).length || G.any(S.a).length || S.w); },
    codes: function () { return !G.cat() && !G.picked() ? Promise.resolve(null) : G.load().then(function (M) { var o = {}; Object.keys(M).forEach(function (c) { if (G.ok(M[c], c)) o[c] = 1; }); return o; }); },
    lab: function (file) { var S = G.S, o = [], add = function (k, f) { var L = G.any(S[k]); if (L.length) o.push(L.map(f).join(file ? '_' : ' + ')); }; add('p', function (x) { return file || x !== 'OTHER' ? (x === 'OTHER' ? 'NoPriority' : x) : 'No priority'; }); add('c', G.catN); add('g', G.grN); if (!G.any(S.c).length || S.c.ACC) add('a', function (x) { return x; }); if (S.w) o.push(S.w === 'app' ? 'Also on app' : 'Only on GoAct');
      return file ? o.join('_').replace(/[^A-Za-z0-9]+/g, '_').slice(0, 80) : o.join(', '); },
    title: function (k) { var b = k === 'full' || k === 'allphones' ? document.querySelector('.navbtn[data-t="' + (k === 'full' ? 'full' : 'all') + '"]') : null; return b ? b.textContent.trim() : ''; },
    dated: function (k) { return /^(s3112|r3004|sf)$/.test(k); },
    ask: function (k, t, d) { G.k = k; G.t = t; G.ds = d; G.S = { p: {}, g: {}, c: {}, a: {}, w: '' }; G.d = 'today';
      G.load().catch(function () { return {}; }).then(function (M) { G.meta = M; if (!G.dated(k) && !G.opts().length) { G.k = ''; G.run(k); return; } G.draw(); }); },
    pickS: function (k, v) { if (k === 'w') G.S.w = v; else if (!v) G.S[k] = {}; else if (G.S[k][v]) delete G.S[k][v]; else G.S[k][v] = 1; if (k === 'c' && !G.S.c.ACC) G.S.a = {}; G.draw(); },   // accessory groups only count while Accessories is picked
    // the choices that exist for this page and report; a row with only one choice is left out
    opts: function () { var M = G.meta || {}, cs = Object.keys(M).filter(function (c) { return !G.all() || G.dated(G.k) && G.k !== 'sf' || CATS.some(function (x) { return x.k === M[c].c; }); }), out = [];
      var row = function (k, lab, all, keys, nm) { var n = {}, has = {}, t = 0; cs.forEach(function (c) { var m = M[c]; if (k === 'a' && m.c !== 'ACC') return; has[m[k]] = 1; if (G.ok(m, c, k)) { n[m[k]] = (n[m[k]] || 0) + 1; t++; } else if (k === 'c' && G.ok(m, c, k, 1)) t++; }); var L = keys(Object.keys(has)); if (L.length > 1) out.push({ k: k, lab: lab, o: [['', all, t]].concat(L.map(function (x) { return [x, nm(x), n[x] || 0]; })) }); };
      var by = function (A) { return function (L) { return A.filter(function (x) { return L.indexOf(x) >= 0; }).concat(L.filter(function (x) { return A.indexOf(x) < 0; })); }; };
      row('p', 'Priority', 'All priorities', by(['HP', 'MP', 'LP', 'OTHER']), function (x) { return G.PN[x]; });
      if (G.all()) { row('c', 'Category', 'All categories', by(G.catL()), G.catN); if (G.S.c.ACC) row('a', 'Accessory group', 'All accessory groups', by(window.ACC_GRPS || ['Accessories', 'Mobile utilities', 'IT utilities', 'Battery', 'Spares', 'Storage', 'Personal care']), function (x) { return x; }); }
      else if (window.GRP) row('g', 'Group', 'All groups', by(window.GRP_KEYS || Object.keys(window.GRP_NAMES || {})), G.grN);
      if (window.APPF && APPF.codes) { var n = { app: 0, goact: 0 }, t = 0; cs.forEach(function (c) { if (G.ok(M[c], c, 'w')) { n[APPF.codes[c] ? 'app' : 'goact']++; t++; } }); out.push({ k: 'w', lab: 'Where', o: [['', 'All EOL models', t], ['goact', 'Only on GoAct (3320)', n.goact], ['app', 'Also on app', n.app]] }); }
      return out; },
    // Unique / All / Out of stock ... of a category page: the page's own list makers, on the picked items only
    build: function () { var src = G.src, W = ['type of material', 'type of mobile', 'item code', 'item name', 'total stock', 'colour'], app = colsFromRows(src[0], 'item code', W.concat(window.ACC_MODEL ? ['model'] : []), '3320 Item List'), M = G.meta || {}, pk = G.picked();
      if (window.ACC_MODEL) app['item name'].forEach(function (n, i) { var m = String(app.model[i] || '').trim().toUpperCase(); if (m) ACC_MODEL[String(n || '').trim().toUpperCase()] = m; });
      if (pk) { var keep = app['item code'].map(function (c) { c = String(c).trim(); return !!M[c] && G.ok(M[c], c); }); Object.keys(app).forEach(function (k) { app[k] = app[k].filter(function (_, i) { return keep[i]; }); }); }
      var srv = colsFromRows(src[1], 'sku', ['sku', 'available_quantity'], 'products-export'), models = buildStockModels(app, srv), rows = buildAllPhones(app, srv); models.forEach(function (r) { r.booked = Math.max(0, r.total - r.actual); }); return { models: models, allRows: rows }; },
    run: function (k) { G.close(); if (window.OV) { dmGo(k); return; } if (!G.src) { say('Still loading - try again in a few seconds.'); return; }
      say('Preparing the file...'); var f = G.f, keep = [STATE.models, STATE.allRows, window.TF], x; G.raw = G.fl = true;
      try { var B = G.build(); STATE.models = B.models; STATE.allRows = B.allRows; if (window.TF) window.TF = { zero: {}, low: {}, full: {}, all: {} };
        if (k === 'booked') { var L = B.models.filter(function (r) { return r.booked > 0; }).sort(function (a, b) { return b.booked - a.booked; }); if (!L.length) { say('Nothing is booked in what you picked.'); return; } G.out([['ITEM NAME', 'IN HAND (TOTAL)', 'BOOKED', 'FREE TO SELL (ACTUAL)']].concat(L.map(function (r) { return [r.name, r.total, r.booked, r.actual]; })), G.nm('Booked_' + ist(0))); return; }
        x = exportData(k); } catch (e) { say('Download failed: ' + e.message); return; } finally { STATE.models = keep[0]; STATE.allRows = keep[1]; if (keep[2]) window.TF = keep[2]; G.raw = false; }
      if (x.body.length < 2) { say('Nothing to download - no item matches what you picked.'); return; } x.stamp = (G.lab() || 'All items') + '  -  ' + x.stamp;
      Promise.resolve().then(function () { return f === 'csv' ? mkCsv(x, k) : f === 'xlsx' ? mkXlsx(x, k) : mkPdf(x, k); }).then(function () { say('Downloaded - check your Downloads folder.'); }).catch(function (e) { say('Download failed: ' + (e && e.message || e)); }); },
    // ---- filters picked on the page (Priority, Group ...) and in the Unique / All tabs ----
    pg: function () { var o = [], P = window.PRIO && PRIO.sel || {}, N = { HP: 'HP', MP: 'MP', LP: 'LP', OTHER: 'No priority' }; if (window.OV) { if (OV.prio) o.push(OV.prio); return o; }
      var k = Object.keys(P).filter(function (x) { return P[x]; }); if (k.length) o.push(k.map(function (x) { return N[x] || x; }).join(' + ')); var g = window.GRP && GRP.sel || {}, gk = Object.keys(g).filter(function (x) { return g[x]; }); if (gk.length) o.push(gk.map(function (x) { return GRP_NAMES[x] || x; }).join(' + '));
      if (window.APPF && APPF.sel) o.push(APPF.sel === 'app' ? 'Also on app' : 'Only on GoAct'); return o; },
    tab: function (t) { var F = window.TF && TF[t], v = function (i) { return ($i(i) || {}).value || ''; }, o = [], q = v(t === 'full' ? 'qFull' : 'q2').trim(), st = v(t === 'full' ? 'stfFull' : 'stf2'); if (!F) return o; var li = function (n, L) { if (L) o.push(n + ' ' + (L.length > 3 ? L.length + ' picked' : L.join(', ') || 'none')); };
      if (st) o.push({ out: 'Out of stock', low: 'Low stock', outlow: 'Out + Low stock', booked: 'Booked' }[st]); if (t === 'all' && window.brandSel2) o.push('Brand ' + brandSel2); li('Brand', F.brands); li('Group', F.groups); li('Type', F.types); li('Colour', F.cols);
      if (F.zero) o.push(F.zero === 'hide' ? 'Hide 0 in hand' : 'Only 0 in hand'); if (F.tag) o.push(F.tag === 'FR' ? 'Fresh only' : 'Activated only'); if (q) o.push('Search "' + q + '"'); return o; },
    // the rows of the Unique ('full') or All ('all') tab with its filters and order - same checks as filterFull / filterAll on the page
    rows: function (t) { var L = t === 'full' ? STATE.models : STATE.allRows, F = window.TF && TF[t]; if (!F || G.raw) return L; var v = function (i) { return ($i(i) || {}).value || ''; }, q = v(t === 'full' ? 'qFull' : 'q2').toLowerCase().trim(), st = v(t === 'full' ? 'stfFull' : 'stf2'), nm = function (r) { return String(r.name || r.model || ''); }, has = function (A, x) { return !A || A.indexOf(x) >= 0; }, tk = q ? (t === 'full' ? [q] : q.split(/\s+/)) : [];
      var out = L.filter(function (r) { var n = nm(r), a = +r.actual, T = +r.total, it = r.items || [], hay = t === 'full' ? n.toLowerCase() : (n + '\n' + r.colour + '\n' + it.map(function (x) { return x.code; }).join(' ')).toLowerCase();
        return tk.every(function (x) { return hay.indexOf(x) >= 0; }) && !(st === 'out' && a > 0) && !(st === 'low' && !(a > 0 && a <= LOW_STOCK_LIMIT)) && !(st === 'outlow' && a > LOW_STOCK_LIMIT) && !(st === 'booked' && !(T > a)) && !(F.zero === 'hide' && !(T > 0)) && !(F.zero === 'only' && T > 0)
          && !(t === 'all' && window.brandSel2 && firstTok(n) !== brandSel2) && has(F.brands, firstTok(n)) && (!F.types || has(F.types, MODEL_TYPE[n.trim()] || '-')) && (!F.groups || has(F.groups, grpLbl(n.trim())))
          && (t === 'full' || has(F.cols, String(r.colour || '').trim()) && (!F.tag || it.some(function (x) { return x.tag === F.tag; }))); });
      if (F.sort) { var k = F.sort.split('-')[0], d = F.sort.split('-')[1] === 'asc' ? 1 : -1, val = function (r) { return k === 'a' ? +r.actual : k === 't' ? +r.total : r.total - r.actual; };
        out = out.slice().sort(function (x, y) { if (k === 'az' || k === 'za') { var c = nm(x).localeCompare(nm(y)) || String(x.colour || '').localeCompare(String(y.colour || '')); return k === 'az' ? c : -c; } return (val(x) - val(y)) * d || nm(x).localeCompare(nm(y)); }); }
      return out; },
    // password first (the click listener above): names start with lock
    lockSales: function () { G.close(); say('Preparing the 3112 report...'); Promise.all([json('sales-actual.json'), G.codes(), G.load().catch(function () { return {}; })]).then(function (A) {
      var M = A[2], pr = function (c, old) { return M[c] ? (M[c].p === 'OTHER' ? '' : M[c].p) : old; };   // the priority of today, not the one saved with an older report
      var j = A[0], C = A[1], a = G.from(), b = G.to(), N = j.names || {}, tot = 0, rows = [['Date', 'Item Code', 'Item Name', 'Colour', 'Model', 'Type of material', 'Priority', 'Sold Qty']];
      Object.keys(j.days || {}).sort().forEach(function (d) { if ((a && d < a) || d > b) return; var D = j.days[d]; Object.keys(D).filter(function (c) { return !C || C[c]; }).sort(function (x, y) { return D[y] - D[x]; }).forEach(function (c) { var n = N[c] || []; rows.push([d, c, n[0], n[1], n[2], n[3], pr(c, n[4]), D[c]]); tot += D[c]; }); });
      if (rows.length < 2) { say('Nothing was sold here on those days.'); return; } rows.push(['Total', '', '', '', '', '', '', tot]); return G.out(rows, G.nm('3112_sales_' + G.span())); }).catch(function (e) { say(e.message); }); },
    lockRet: function () { G.close(); Promise.all([json('sr3004.json'), G.picked() ? G.codes() : null]).then(function (A) {
      var j = A[0], C = A[1], k = G.cat(), a = G.from(), b = G.to(), D = j.days || {}, tot = 0, old = 0, rows = [['Date', 'Item Code', 'Item Name', 'Colour', 'Model', 'Brand', 'Type of material', 'Returned Qty', 'Of them old returns']];
      Object.keys(D).sort().forEach(function (d) { if ((a && d < a) || d > b) return; var L = D[d].ret || {}; Object.keys(L).filter(function (c) { return (!k || String(L[c].k).toUpperCase() === k) && (!C || C[c]); }).sort(function (x, y) { return L[y].q - L[x].q; }).forEach(function (c) { var x = L[c]; rows.push([d, c, x.n, x.o, x.mo, x.b, x.m, x.q, x.x || 0]); tot += x.q; old += x.x || 0; }); });
      if (rows.length < 2) { say('Nothing was returned here on those days.'); return; } rows.push(['Total', '', '', '', '', '', '', tot, old]); return G.out(rows, G.nm('3004_returns_' + G.span())); }).catch(function (e) { say(e.message); }); },
    lockFile: function (w) { G.close(); var f = w === 'prod' ? 'products-export.csv' : G.all() ? 'overview.csv' : window.CAT.items; json(f).then(function (t) {
      if (G.f === 'csv') { save(new Blob([t], { type: 'text/csv;charset=utf-8' }), (w === 'prod' ? 'GoWelMart_products-export' : G.nm('3320_Item_List')) + '_' + ist(0) + '.csv'); say('Downloaded - check your Downloads folder.'); return; }
      if (w === 'prod' && G.f === 'pdf') { say('products-export is too big for PDF - choose CSV or Excel.'); return; }
      say('Preparing the file...'); return csv(t).then(function (R) { return G.out(R, (w === 'prod' ? 'GoWelMart_products-export' : G.nm('3320_Item_List')) + '_' + ist(0)); }); }).catch(function (e) { say(e.message); }); },
    draw: function () {
      var m = $i('dlMenu'); if (!m) return; var ov = !!window.OV, pgm = !ov && G.all(), chips = function (k, L) { return L.map(function (x) { return '<button type="button" class="' + (G[k] === x[0] ? 'on' : '') + '" onclick="event.stopPropagation();GWDL.pick(\'' + k + '\',\'' + x[0] + '\')">' + x[1] + '</button>'; }).join(''); };
      var sy = m.scrollTop, E = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }, sp = 'event.stopPropagation();';
      var fmt = '<b>Format</b><div class="dmf">' + chips('f', [['csv', 'CSV'], ['xlsx', 'Excel'], ['pdf', 'PDF']]) + '</div>';
      if (G.k) { var O = G.opts(), N = function (n) { return n.toLocaleString('en-IN'); }, M = G.meta || {}, tot = O.length ? O[0].o.filter(function (x) { return x[0] ? G.S[O[0].k] === x[0] || G.S[O[0].k][x[0]] : 0; }).reduce(function (a, x) { return a + x[2]; }, 0) || (G.any(O[0].k === 'w' ? {} : G.S[O[0].k]).length || O[0].k === 'w' && G.S.w ? 0 : O[0].o[0][2]) : 0, fn = { s3112: 'GWDL.lockSales()', r3004: 'GWDL.lockRet()' }[G.k] || "GWDL.run('" + G.k + "')";
        m.innerHTML = '<div class="dmtopbar"><button type="button" class="dmback" onclick="' + sp + 'GWDL.k=\'\';GWDL.draw()">&#8592; Back</button><span class="dmt"><b>' + E(G.t) + '</b><i>' + E(G.ds) + '</i></span></div><div class="dmask">'
          + (G.dated(G.k) ? '<div class="dmrow"><b>Days</b><div>' + chips('d', [['today', 'Today'], ['yest', 'Yesterday'], ['week', '7 days'], ['month', 'This month'], ['lmonth', 'Last month'], ['lyear', 'Last year'], ['all', 'All']]) + '</div></div>' : '')
          + O.map(function (r) { return '<div class="dmrow"><b>' + r.lab + '</b><div>' + r.o.map(function (x) { var on = r.k === 'w' ? G.S.w === x[0] : x[0] ? G.S[r.k][x[0]] : !G.any(G.S[r.k]).length; return '<button type="button" class="' + (on ? 'on' : '') + '" onclick="' + sp + 'GWDL.pickS(\'' + r.k + '\',\'' + x[0] + '\')">' + E(x[1]) + ' <em>' + N(x[2]) + '</em></button>'; }).join('') + '</div></div>'; }).join('')
          + '<div class="dmrow">' + fmt.replace('<div class="dmf">', '<div>') + '</div></div><div class="dmgo"><span>' + (O.length ? '<b>' + E(G.lab() || 'Everything') + '</b> &middot; ' + N(tot) + ' item codes' : '') + '<br>Tap more than one to combine (e.g. HP + MP).</span><button type="button" class="dmdl" onclick="' + fn + '">&#8681; Download ' + { csv: 'CSV', xlsx: 'Excel', pdf: 'PDF' }[G.f] + '</button></div>';
        return; }
      var q = function (t) { return E(t).replace(/"/g, '&quot;').replace(/'/g, "\\'"); }, a = function (k, t, d, lock) { return it(sp + "GWDL.ask('" + k + "','" + q(t) + "','" + q(d) + "')", E(t), E(d), lock); };
      var rep = a('s3112', '3112 Sales report', 'items sold', 1) + a('r3004', '3004 Returns report', 'items returned', 1);
      var files = hd('Report files', 1) + it("GWDL.lockFile('list')", '3320 Item List', G.all() ? 'all categories, as synced' : 'this category, as synced', 1) + it("GWDL.lockFile('prod')", 'products-export', 'all categories, as synced', 1);
      if (pgm) { var L = GWCSV.list();
        m.innerHTML = '<div class="dmtopbar">' + fmt + '</div><div class="dmgrid dm2"><div>' + hd('On this page') + (L.length ? L.map(function (x, i) { return it('GWCSV.get(' + i + ')', E(x.t), E(x.d)); }).join('') : '<div class="dmnone">Nothing to download yet. Open the page fully first (password, dates), then press Download again.</div>') + '</div>'
          + '<div>' + hd('Sales &amp; returns') + rep + files + '</div></div><div class="dlnote">The lists of this page follow the dates and filters you picked on it. The 3112 and 3004 reports ask what to put in the file. &#128274; asks for the Sheet password.</div>';
        m.scrollTop = sy; return; }
      m.innerHTML = '<div class="dmtopbar">' + fmt + '</div><div class="dmgrid">' + (ov
        ? '<div>' + hd('Stock') + a('full', 'Full stock list', 'every colour and item code') + a('out', 'Out of stock', 'nothing available') + a('low', 'Low stock', '5 or fewer left') + a('glance', 'Stock by category', 'in hand, booked and free') + a('brand', 'Stock by brand', 'in hand and free per brand') + a('hp', 'Availability %', 'per category') + a('since', 'Since yesterday', 'went out, back in stock, returned') + '</div>'
          + '<div>' + hd('Sales &amp; returns') + rep + a('sf', 'Sales fixes', 'what was corrected') + hd('Buying', 1) + a('rd', 'Reorder list', 'what to order now') + a('all', 'All models', 'stock, sold per day, days left') + hd('Checks', 1) + a('mm', 'Stock mismatch', '3320 vs website') + '</div>'
          + '<div>' + files.replace(' dmtop', '') + hd('On their own page', 1) + links([['sales/', 'Sales report'], ['moves/', 'Sold &amp; arrived'], ['opening/', 'Opening stock'], ['unbilled/', 'Unbilled drops'], ['returns/', 'Returns'], ['summary/', 'Stock summary'], ['buy/', 'Buy plan'], ['purchaseprv/', 'Purchase PRV'], ['salesprv/', 'Sales PRV'], ['emi/#auto', 'EMI upload']]) + '</div>'
        : '<div>' + hd('Stock') + a('full', G.title('full'), 'each model once, colours added together') + a('allphones', G.title('allphones'), 'every colour and item code') + a('out', 'Out of stock', 'nothing free to sell') + a('outlow', 'Out of stock + Low stock', 'what needs ordering') + a('booked', 'Booked', 'models with bookings') + '</div>'
          + '<div>' + hd('Sales &amp; returns') + rep + it("dl('sales',GWDL.f)", 'Sold &amp; arrived', 'as shown in the Sales report tab, with the dates and filters there') + '</div>'
          + '<div>' + files.replace(' dmtop', '') + hd('On their own page', 1) + links([['reorder/', 'Reorder list'], ['returns/', 'Returns'], ['unbilled/', 'Unbilled drops'], ['overview/#mm', 'Stock mismatch'], ['overview/#sf', 'Sales fixes'], ['overview/', 'All categories']]) + '</div>')
        + '</div><div class="dlnote">Press a report, then pick what goes in the file' + (ov ? ' (priority, category).' : '.') + ' The filters on the page do not change these files. &#128274; asks for the Sheet password.</div>';
      m.scrollTop = sy; },
    toggle: function () { var m = $i('dlMenu'); m.style.transform = ''; if (!m.classList.contains('open')) { G.k = ''; G.S = { p: {}, g: {}, c: {}, a: {}, w: '' }; G.draw(); } m.classList.toggle('open'); if (!m.classList.contains('open')) return;
      var r = m.getBoundingClientRect(), W = document.documentElement.clientWidth, sd = $i('gwSide'), L = 12 + (sd && sd.offsetWidth ? Math.max(0, sd.getBoundingClientRect().right) : 0), x = r.left < L ? L - r.left : r.right > W - 12 ? W - 12 - r.right : 0; if (x) m.style.transform = 'translateX(' + x + 'px)'; }   // always fully on the screen
  };
  document.addEventListener('DOMContentLoaded', function () {
    var tb = document.querySelector('.topbar-actions'), sb = tb && tb.querySelector('button[onclick^="toggleSync("]');
    if (!$i('dlMenu') && sb && G.all()) { var w = document.createElement('div'); w.className = 'dlmenu-wrap'; w.innerHTML = '<button class="btn sm topbtn" id="dlMenuBtn" onclick="toggleDlMenu()">&#8681; Download</button><div class="dlmenu" id="dlMenu"></div>'; sb.parentNode.insertBefore(w, sb);
      document.addEventListener('click', function (e) { if (!(e.target.closest && e.target.closest('.dlmenu-wrap'))) G.close(); });
      var bs = document.createElement('style'); bs.textContent = '.dlmenu-wrap{position:relative;display:inline-block}.dlmenu{position:absolute;top:calc(100% + 8px);right:0;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.25);display:none;z-index:70;text-align:left}.dlmenu.open{display:block}@media (max-width:760px){.dlmenu{right:auto;left:0}}'; document.head.appendChild(bs); }
    if (!$i('dlMenu')) return; window.toggleDlMenu = G.toggle; G.draw(); if (window.dl && (window.OV || !G.all())) {   // (on the other pages dl() is their date text)
      var dl0 = window.dl; window.dl = function (k, f) { G.fl = false; dl0(k, f); }; }   // a CSV button inside a tab = exactly what that tab shows
   
    if (window.fileStamp) { var fs0 = window.fileStamp; window.fileStamp = function (k) { if (G.fl && k !== 'sales') return fs0(k) + (G.lab() ? '_' + G.lab(1) : ''); var f = k === 'full' || k === 'allphones' ? G.tab(k === 'full' ? 'full' : 'all') : []; f = G.pg().concat(f); return fs0(k) + (f.length ? '_' + f.join('_').replace(/[^A-Za-z0-9]+/g, '_').slice(0, 60) : ''); }; }   // file name says which filter was used
    var st = document.createElement('style'); st.textContent = '#dlMenu{width:740px;max-width:calc(100vw - 24px);max-height:76vh;overflow:auto;box-sizing:border-box;padding:14px}#dlMenu .dmtopbar{display:flex;align-items:center;gap:12px;padding:0 8px 12px;margin-bottom:12px;border-bottom:1px solid var(--line);font-size:13px}#dlMenu .dmgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px 16px}#dlMenu .dm2{grid-template-columns:repeat(2,minmax(0,1fr))}#dlMenu .dmnone{font-size:12.5px;color:var(--mut);padding:6px 8px;line-height:1.5}'
      + '#dlMenu .dlstep{font-size:11px;font-weight:700;color:var(--mut);text-transform:uppercase;letter-spacing:.05em;margin:0 8px 6px}#dlMenu .dmtop{margin-top:14px}#dlMenu .dlitem{display:flex;flex-direction:column;align-items:flex-start;width:100%;border:0;background:transparent;color:var(--ink);font:inherit;text-align:left;padding:6px 8px;border-radius:8px;cursor:pointer}#dlMenu .dlitem:hover{background:var(--soft)}#dlMenu .dlitem b{font-size:13.5px}#dlMenu .dlitem i{font-style:normal;font-size:11.5px;color:var(--mut)}#dlMenu .dlitem u{text-decoration:none;font-weight:700;color:var(--brand)}#dlMenu .dmtopbar{flex-wrap:wrap}'
      + '#dlMenu .dmrow button,#dlMenu .dmback{font:inherit;font-size:12.5px;font-weight:600;border:1px solid var(--line);background:var(--soft);color:var(--ink);border-radius:999px;padding:6px 13px;cursor:pointer}#dlMenu .dmrow button.on{background:var(--brand);border-color:var(--brand);color:#fff}#dlMenu .dmrow em{font-style:normal;font-weight:500;opacity:.7;margin-left:3px}#dlMenu .dmrow{display:flex;gap:12px;padding:7px 8px}#dlMenu .dmrow>b{flex:0 0 84px;font-size:12.5px;padding-top:7px}#dlMenu .dmrow>div{display:flex;flex-wrap:wrap;gap:6px}#dlMenu .dmt{display:flex;flex-direction:column}#dlMenu .dmt b{font-size:15px}#dlMenu .dmt i{font-style:normal;font-size:12px;color:var(--mut)}'
      + '#dlMenu .dmgo{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;border-top:1px solid var(--line);margin-top:10px;padding:12px 8px 0;font-size:12px;color:var(--mut)}#dlMenu .dmgo b{color:var(--ink)}#dlMenu .dmdl{font:inherit;font-size:14px;font-weight:700;border:0;background:var(--brand);color:#fff;border-radius:10px;padding:10px 20px;cursor:pointer}@media (max-width:760px){#dlMenu .dmrow{flex-direction:column;gap:4px}#dlMenu .dmrow>b{flex:none;padding-top:0}#dlMenu .dmdl{width:100%}}'
      + '#dlMenu .dmr,#dlMenu .dmln,#dlMenu .dmf{display:flex;flex-wrap:wrap;gap:5px}#dlMenu .dmr,#dlMenu .dmln{padding:2px 8px 6px}#dlMenu .dmr button,#dlMenu .dmf button,#dlMenu .dmln a{font:inherit;font-size:12px;font-weight:600;border:1px solid var(--line);background:var(--soft);color:var(--ink);border-radius:999px;padding:4px 10px;cursor:pointer;text-decoration:none}#dlMenu .dmf button{padding:5px 16px}#dlMenu .dmr button.on,#dlMenu .dmf button.on{background:var(--brand);border-color:var(--brand);color:#fff}#dlMenu .dmln a:hover{border-color:var(--brand)}'
      + '#dlMenu .dlnote{font-size:11px;color:var(--mut);border-top:1px solid var(--line);margin-top:10px;padding:10px 8px 0}@media (max-width:760px){#dlMenu .dmgrid,#dlMenu .dm2{grid-template-columns:1fr;gap:14px}}'; document.head.appendChild(st);
  });
})();
// ---- a CSV button beside every list and table that has none, on every page (new lists get one by themselves) ----
// window.GWDAY[id] = the rows (or a function giving them) of a list or chart that shows only a part, so the file has everything
(function () {
  window.GWDAY = window.GWDAY || {};
  var HEAD = '.panel > h3, .panel .grid2 > div > h3, .an-h, .mv-ch', DATA = 'table tbody tr, .row, .brow, .ych, .rb-it, .an-r, .mv-it';
  var FULL = { rpMovesBody: 'renderMoves', rpStockBody: 'renderRpLists', anBest: 'renderAnalysis', anBrands: 'renderAnalysis', anColours: 'renderAnalysis', anTblBody: 'renderAnTable', pvBody: 'pvRender', icBody: 'icBody' };   // these show the first rows only: drawn in full for the file, then as before
  var vis = function (e) { return e.offsetParent !== null; }, txt = function (e) { return String(e.innerText || '').replace(/\s+/g, ' ').trim(); }, all = function (b, s) { return [].slice.call(b.querySelectorAll(s)); };
  var clean = function (t) { return /^[-\u2212]?\s?\u20b9\s?[-\u2212]?[\d,]+(\.\d+)?$/.test(t) || /^[-\u2212]?\d{1,3}(,\d{2,3})+(\.\d+)?$/.test(t) ? t.replace(/[\u20b9,\s]/g, '').replace(/\u2212/g, '-') : t; }, cell = function (e) { return e.hasAttribute('data-nocsv') ? '' : e.hasAttribute('data-csv') ? e.getAttribute('data-csv') : e.querySelector('[data-csv]') ? e.querySelector('[data-csv]').getAttribute('data-csv') : clean(txt(e)); }, head = function (e) { return String(e.textContent || '').replace(/[\u21c5\u25b2\u25bc]/g, '').replace(/\s+/g, ' ').trim(); };
  var own = function (b) { return Object.keys(window.GWDAY).filter(function (id) { var e = document.getElementById(id); return e && b.contains(e); })[0]; };
  function table(tb) {
    var hr = tb.tHead && tb.tHead.rows.length ? tb.tHead.rows[tb.tHead.rows.length - 1] : null, grp = !!tb.querySelector('td[data-g]'), out = [], h = hr ? [].map.call(hr.cells, head) : [], drop = {};
    var rs = []; [].forEach.call(tb.tBodies, function (b) { [].forEach.call(b.rows, function (r) { if ((vis(r) || r._cut && r.style.display !== 'none') && !r.classList.contains('andet') && !(h.length > 1 && r.cells.length === 1 && r.cells[0].colSpan >= h.length)) rs.push(r); }); });
    var R = rs.map(function (r) { var c = []; [].forEach.call(r.cells, function (e) { c.push(cell(e)); for (var i = 1; i < e.colSpan; i++) c.push(''); }); return c; });
    h.forEach(function (x, i) { if (!x && rs.every(function (r, k) { return !R[k][i] || r.cells.length < h.length || r.cells[i].querySelector('button'); })) drop[i] = 1; });   // a column with only buttons
    if (hr) [].forEach.call(hr.cells, function (e, i) { if (e.classList.contains('gwx') && getComputedStyle(e).display === 'none') drop[i] = 1; });   // wide-screen columns only when they are on show
    var cut = function (c) { return c.filter(function (x, i) { return !drop[i]; }); };
    if (h.length) { h = cut(h); if (grp) h.splice(1, 0, 'Group'); out.push(h); }
    rs.forEach(function (r, k) { var c = cut(R[k]), g = grp && r.querySelector('td[data-g]'); if (grp) c.splice(1, 0, g ? g.getAttribute('data-g') : ''); out.push(c); }); return out;
  }
  // lists that are not tables: name, priority, group, then each number in its own column ("148 sold" = 148 under Sold)
  function lines(b) {
    var L = [], g1 = !!b.querySelector('.row [data-g], .brow [data-g]'), h3 = b.querySelector('h3'), t = h3 ? C.title(h3) : '', what = /brand/i.test(t) ? 'Brand' : /colour/i.test(t) ? 'Colour' : 'Model', n = 0, p1 = false;
    all(b, '.row, .brow').forEach(function (r) { if (!vis(r) || r.closest('.sfb')) return; var k = [].slice.call(r.children).filter(function (e) { return e.className !== 'btrack'; }); if (!k.length) return;
      var pr = k[0].querySelector('.muted'), p = pr && /^(HP|MP|LP)$/.test(txt(pr)) ? txt(pr) : '', nm = txt(k[0]), g = r.querySelector('[data-g]'), d = []; if (p) { nm = nm.slice(0, -2).trim(); p1 = true; }
      k.slice(1).forEach(function (e) { String(e.textContent || '').split(/\s*\u00a0\s*/).forEach(function (x) { x = x.replace(/\s+/g, ' ').trim(); if (x) d.push(x); }); });
      n = Math.max(n, d.length); L.push([nm, p, g ? g.getAttribute('data-g') : ''].concat(d)); });
    if (!L.length) return [];
    var hd = [what, 'Priority', 'Group'];
    for (var i = 0; i < n; i++) (function (i) { var lab = null, ok = L.every(function (r) { var v = r[i]; if (v === undefined || v === '') return true; var m = /^([^\d~<\-\u20b9]*?)\s*(~?<?-?\u20b9?[\d,]*\.?\d+)([^\d]*)$/.exec(v); if (!m) return false; var x = (m[1] + ' ' + m[3]).trim(); if (lab === null) lab = x; return lab === x; });
      hd[i] = ok && lab ? lab.replace(/^\/day$/, 'Per day').replace(/^./, function (c) { return c.toUpperCase(); }) : ok ? (L.some(function (r) { return /\u20b9/.test(r[i] || ''); }) ? 'Value' : 'Qty') : 'Details'; L.forEach(function (r) { if (r[i] === undefined) r[i] = ''; else if (ok) r[i] = clean(r[i].replace(/[^\d.,\u20b9~<\-]/g, '')); }); })(i + 3);
    return [hd].concat(L).map(function (r) { return r.filter(function (x, i) { return i === 1 ? p1 : i === 2 ? g1 && what === 'Model' : 1; }); });
  }
  var C = window.GWCSV = {
    rows: function (b) {
      var id = own(b), x = id && window.GWDAY[id]; if (x) return typeof x === 'function' ? x() : x;
      var rb = b.querySelector('.rb-list'); if (rb) return GWR.rows(rb.parentNode.id);
      var fn = Object.keys(FULL).filter(function (i) { var e = document.getElementById(i); return e && b.contains(e) && window[FULL[i]]; }).map(function (i) { return FULL[i]; })[0];
      if (fn) { window.GWALL = 1e9; try { window[fn](); } catch (e) {} }
      try {
        if (window.lzAll) lzAll(b);
        var out = [], tb = all(b, 'table').filter(function (t) { return vis(t) && !t.parentNode.closest('table'); });
        if (tb.length) { tb.forEach(function (t, i) { if (i) out.push([]); out = out.concat(table(t)); }); return out; }
        return lines(b);
      } finally { if (fn) { window.GWALL = 0; try { window[fn](); } catch (e) {} } }
    },
    title: function (h) { var t = h.cloneNode(true); all(t, 'button,.muted,select,input,i').forEach(function (e) { e.remove(); }); return String(t.textContent || '').replace(/[^\x20-\x7e]+/g, ' ').replace(/\s+/g, ' ').trim() || 'List'; },
    name: function (h) { var P = h.closest('#cmPanel,#lsPanel') ? null : window.SR && SR.from ? SR : window.PV && PV.from ? PV : null, m = P === window.SR && P && P._mvF && SR.mday ? isoOf(SR.mday) : '', d = m || (P ? P.from + (P.to !== P.from ? '_to_' + P.to : '') : new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10));
      var pg = (location.pathname.match(/\/([a-z]+)\/[^\/]*$/) || [])[1] || ''; pg = { sales: 'Sales', moves: 'Sold_and_arrived', opening: 'Opening_stock', analysis: 'Analysis', unbilled: 'Unbilled', summary: 'Stock_summary', returns: 'Returns', uncategorized: 'Uncategorized', others: 'Others', buy: 'Buy_plan', salesprv: 'Sales_PRV', purchaseprv: 'Purchase_PRV', overview: 'Overview', reorder: 'Reorder', watchlist: 'Watchlist', search: 'Quick_search' }[pg];
      return (window.PANEL_CSV_PREFIX || 'GoWelMart_' + (pg ? pg + '_' : '')) + C.title(h).replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 50) + '_' + d; },
    down: function (h, menu) { var r = C.rows(h.parentNode), say = function (m) { if (window.toast) toast(m); else alert(m); }; if (r.length < 2) { say('Nothing to download in this list right now.'); return; }
      var f = GWDL.f, on = GWDL.on; if (!menu) GWDL.f = 'csv'; GWDL.on = false; try { GWDL.out(r, C.name(h)); } finally { GWDL.f = f; GWDL.on = on; } },
    has: function (h) { var b = h.parentNode; return !!(b.querySelector(DATA) || own(b)); },
    skip: function (h) { return !!h.closest('#syncPanel') || !!h.parentNode.querySelector('#otwSt'); },
    // for the Download menu of pages without their own one: the lists on screen, and the page's own CSV buttons
    list: function () { var L = [], seen = {}; C.add();
      all(document, '.panel button').forEach(function (b) { var js = b.getAttribute('onclick') || '', o = b.closest('#otwSt') && b.getAttribute('data-a');
        if (vis(b) && !b.disabled && (o === 'csvl' || o === 'csvh')) { L.push({ b: b, t: o === 'csvl' ? 'Live OTW' : 'OTW changes history', d: 'as shown on the page' }); return; } if (!vis(b) || b.closest('#syncPanel') || b.disabled) return; var p = b.closest('.panel'), h = b.classList.contains('pcsv') ? b.closest('h3,h4,.mv-ch') : p.querySelector('h3'); if (!h) return;
        if (!b.classList.contains('pcsv') && !/^(srCsv|smCsv|rtCsv|byCsv|bhCsv|vhCsv|pvXlsx|icXlsx)\(/.test(js)) return;
        var x = (txt(b).match(/\((.+)\)/) || [])[1], t = C.title(h) + (x ? ' - ' + x : /xlsx/i.test(js) ? ' - Excel' : ''); if (seen[t]) return; seen[t] = 1; var n = h.querySelector('.muted[id], i'); n = n ? txt(n) : '';
        L.push({ b: b, h: h, t: t, d: /Xlsx\(/.test(js) ? 'always an Excel file' : n && n.length < 70 ? n : 'as shown on the page' }); });
      return C.L = L; },
    get: function (i) { var x = (C.L || [])[i]; if (!x) return; GWDL.close(); if (x.b.classList.contains('pcsv')) { C.down(x.h, 1); return; } GWDL.on = true; try { x.b.click(); } finally { GWDL.on = false; } },
    add: function () {
      if (document.hidden) return; all(document, HEAD).forEach(function (h) {
        if (h.querySelector('.qdl') || C.skip(h) || !C.has(h) || !vis(h)) return;
        if (all(h.parentNode, 'button[onclick*="Csv("]').length || h.classList.contains('an-h') && !own(h.parentNode)) return;
        var b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm qdl pcsv'; b.title = 'Download this list as CSV (follows your filters)'; b.innerHTML = '&#8681; CSV'; b.onclick = function (e) { e.stopPropagation(); C.down(h); }; (h.querySelector('.gwha') || h).appendChild(b); }); }
  };
  if ((window.top !== window && window.name !== 'gwfs')) return;   // not inside the small frames of other pages
  document.addEventListener('DOMContentLoaded', function () { var st = document.createElement('style'); st.textContent = '.qdl.pcsv{margin-left:auto;font-size:12px;padding:4px 10px;flex:none}.mv-ch{gap:10px}.mv-ch .pcsv{margin-left:0;background:rgba(255,255,255,.2);border-color:rgba(255,255,255,.45);color:#fff}.mv-ch i{margin-left:auto}.an-h{align-items:center}.an-h i{margin-left:auto}.an-h .pcsv{margin-left:0;letter-spacing:0;text-transform:none}'; document.head.appendChild(st);
    setInterval(C.add, 1500); setTimeout(C.add, 600); });
})();
// ---- use the whole screen (both menu styles, every page): tables grow to the bottom of the screen, wide screens show more columns, short filters share a line ----
(function () {
  try { if ((window.top !== window && window.name !== 'gwfs')) return; } catch (e) { return; }
  if (/[?&](mini|embed)=1/.test(location.search)) return;
  var H = document.documentElement, W0 = 1180;   // from this width of a table there is room for the extra columns
  function wrapW() { return (document.querySelector('.wrap .panel, .wrap') || {}).clientWidth || 0; }
  // 1. heights. A big table that is the last thing on the page ends at the bottom of the screen; one further up is as tall as most of the screen; small lists grow a little
  function touch() { try { return matchMedia('(hover: none) and (pointer: coarse)').matches; } catch (e) { return false; } }
  function fit() {
    var z = parseFloat(H.style.zoom) || 1, tc = touch(), ih = tc && H.clientHeight || window.innerHeight, vh = ih / z, end = 0, big = tc ? (window.gwNarrow && gwNarrow() ? 0.74 : 0.6) : 0.78;   // touch: the height that does not change when the address bar hides, so lists keep their size while scrolling
    [].forEach.call(document.querySelectorAll('body > .wrap'), function (w) { if (w.offsetParent) end = Math.max(end, w.getBoundingClientRect().bottom); }); if (!end) return;
    end += parseFloat(getComputedStyle(document.body).paddingBottom) || 0;
    var L = [].filter.call(document.querySelectorAll('.wrap .scroll, .wrap .tblwrap, .wrap .list, .wrap .an-l, .wrap .rb-list'), function (e) {
      if (!e.offsetParent || e.closest('#syncPanel,#tab-sync,.pobox,[style*="position:fixed"]')) return false;
      if (e._mh === undefined) { var m = parseFloat(e.style.maxHeight || getComputedStyle(e).maxHeight); e._mh = m >= 300 ? m : 0; }
      return e._mh && e.scrollHeight > e.clientHeight + 2 || e._mh && e._set; });
    var full = wrapW() * 0.75, N = L.map(function (e) {
      var r = e.getBoundingClientRect(), wide = e.offsetWidth > full, h = e._mh;
      if (e._mh < 460 || !wide) h = Math.max(h, Math.min(vh * 0.5, e._mh * 1.6));
      else { h = Math.max(h, Math.min(vh * big, 1700)); if (end - r.bottom < 170 && e.scrollHeight > e.clientHeight + 2) { var f = (r.height + ih - window.scrollY - end) / z; if (f >= vh * 0.5) h = Math.max(e._mh, f); } else if (e._fill && e.scrollHeight <= e.clientHeight + 2) h = e._set; e._fill = end - r.bottom < 170; }
      return Math.round(h); });
    L.forEach(function (e, i) { if (Math.abs((e._set || e._mh) - N[i]) > 3) { e._set = N[i]; e.style.maxHeight = N[i] + 'px'; } });
  }
  var q = 0; function soon() { if (!q) q = requestAnimationFrame(function () { q = 0; try { fit(); cols(); } catch (e) { if (window.console) console.warn('fit', e); } }); }
  // 2. Unique / All tabs: real sales beside the stock (the same numbers as the Analysis tab: GoAct 3112 less returns; days without a report from stock changes)
  var C = { at: 0, m: '', by: null }, HD = {
    full: [['Sold 7 days', 's7'], ['Sold 30 days', 's30'], ['Per day', 'avg'], ['Days left', 'cov'], ['Last sold', 'last']],
    all: [['Sold 7 days', 's7'], ['Sold 30 days', 's30'], ['Last sold', 'last']] };
  function data() {
    if (!window.AN || !AN.hist || !window.FPD || FPD.fp === null || typeof anRealEvents !== 'function') return null;
    var md = AN.loadedAt + '|' + fpMode(); if (C.m === md && Date.now() - C.at < 600000) return C;
    var E = anRealEvents(AN.hist, anEvents(AN.hist)), now = Date.now(), by = {};
    Object.keys(E.ev).forEach(function (c) { var o = by[c] = { s7: 0, s30: 0, last: 0 }; E.ev[c].forEach(function (e) { if (!e.sold) return; var a = now - e.t; if (a <= 7 * DAY) o.s7 += e.sold; if (a <= 30 * DAY) o.s30 += e.sold; if (e.t > o.last) o.last = e.t; }); });
    C = { at: now, m: md, by: by, d: Math.max(1, Math.min(30, Math.max(0, (E.last - E.first) / DAY))) }; return C;
  }
  function cols() {
    if (!document.getElementById('fullTbl') || !window.STATE || !STATE.allRows) return;
    ['full', 'all'].forEach(function (k) {
      var t = document.getElementById(k + 'Tbl'), bx = t && t.closest('.scroll'); if (!t || !bx || !bx.offsetParent) return;
      var on = bx.clientWidth >= W0; t.classList.toggle('gwxw', on); if (on) add(k, t);
    });
  }
  function add(k, t) {
    var rs = t.tBodies[0].rows; if (!rs.length) return; var D = data(); if (!D) return; var key = D.m + '|' + D.at; if (t._xk === key && rs[0].querySelector('.gwx') && rs[rs.length - 1].querySelector('.gwx')) return;
    var hr = t.tHead.rows[0], n0 = hr.querySelectorAll('th:not(.gwx)').length;
    if (!hr.querySelector('.gwx')) HD[k].forEach(function (x, i) { var th = document.createElement('th'); th.className = 'gwx'; th.style.cursor = 'pointer'; th.innerHTML = x[0] + ' &#8645;'; th.title = x[1] === 'cov' ? 'Free to sell at the speed of the last 30 days' : 'Real sales (GoAct 3112 less returns)'; th.onclick = function () { sortBy(n0 + i, k + 'Tbl'); }; hr.appendChild(th); });
    var M = null; if (k === 'full') { M = {}; STATE.allRows.forEach(function (r) { var o = M[r.model] || (M[r.model] = []); r.items.forEach(function (i) { o.push(i.code); }); }); }
    var S7 = 0, S30 = 0, tot = null, now = Date.now(), tb = t.tBodies[0], par = tb.parentNode, nx = tb.nextSibling; par.removeChild(tb);   // built off the page, so it is drawn once
    [].forEach.call(rs, function (r) {
      [].slice.call(r.querySelectorAll('.gwx')).forEach(function (c) { r.removeChild(c); });
      if (r.classList.contains('total')) { tot = r; return; }
      var ix = +r.getAttribute('data-i'), s = k === 'full' ? STATE.models[ix] : STATE.allRows[ix]; if (!s) return; var o = { s7: 0, s30: 0, last: 0 }, seen = {};
      (k === 'full' ? M[s.name] || [] : s.items.map(function (i) { return i.code; })).forEach(function (c) { if (seen[c]) return; seen[c] = 1; var b = D.by[c]; if (!b) return; o.s7 += b.s7; o.s30 += b.s30; if (b.last > o.last) o.last = b.last; });
      if (r.style.display !== 'none') { S7 += o.s7; S30 += o.s30; } o.avg = o.s30 / D.d; o.cov = o.avg > 0 ? Math.max(0, s.actual) / o.avg : -1;
      HD[k].forEach(function (x) { var v = o[x[1]], c = document.createElement('td'), z = !v || v < 0; c.className = 'gwx' + (z ? ' gwz' : '');
        c.textContent = x[1] === 'last' ? (v ? fmtAgo(v) : '-') : x[1] === 'avg' ? (v ? rate(v) : '-') : x[1] === 'cov' ? (v < 0 ? '-' : s.actual <= 0 ? 'out' : v > 365 ? '365+' : String(Math.round(v))) : (v ? String(v) : '-');
        if (x[1] === 'cov' && v >= 0 && v < 7) c.style.cssText = 'color:var(--red);font-weight:700'; if (x[1] === 's7' && v) c.style.fontWeight = '700';
        c._t = String(x[1] === 'last' ? Math.round((v || 0) / 1000) : x[1] === 'cov' ? (v < 0 ? 999999 : Math.round(v * 100) / 100) : Math.round((v || 0) * 1000) / 1000); r.appendChild(c); });   // _t = what the column sorts by
    });
    if (tot) HD[k].forEach(function (x) { var c = document.createElement('td'); c.className = 'gwx'; c.innerHTML = x[1] === 's7' ? '<b>' + S7.toLocaleString('en-IN') + '</b>' : x[1] === 's30' ? '<b>' + S30.toLocaleString('en-IN') + '</b>' : ''; tot.appendChild(c); });
    par.insertBefore(tb, nx); t._xk = key;
  }
  window.GWXC = { fit: fit, cols: cols, data: data };
  var st = document.createElement('style'); st.textContent = 'details.fdd:not([open]) .fbox{display:none}.gwx{display:none}.gwxw .gwx{display:table-cell}.tbl td.gwz{color:var(--mut)}' +
    '@media (min-width:1360px){#rdTabs,#amTabs{align-items:center}#rdTabs>div:not(.accrow),#amTabs>div:not(.accrow){width:auto!important;margin:0 24px 0 0}#srFilt,#smFilt,#pvFilt{display:flex;flex-wrap:wrap;column-gap:34px}#pvFilt>.ovtabs{max-width:100%}#pvFilt>:not(.ovtabs){flex:1 0 100%}#srFilt>.ovtabs,#smFilt>.ovtabs{max-width:100%}.wrap .panel .rb-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(540px,1fr));column-gap:36px;align-content:start}' +
    '.an-ks:has(>:nth-child(9):last-child){grid-template-columns:repeat(5,minmax(0,1fr))}}@media (min-width:1850px){.an-ks:has(>:nth-child(9):last-child){grid-template-columns:repeat(9,minmax(0,1fr))}.an-ks:has(>:nth-child(9):last-child) .an-k{padding:14px 13px}}';
  document.head.appendChild(st);
  document.addEventListener('DOMContentLoaded', function () {
    document.addEventListener('toggle', function (e) { var d = e.target, b = d.open && d.classList && d.classList.contains('fdd') && d.querySelector('.fbox'); if (!b) return; b.style.left = '0'; var z = parseFloat(H.style.zoom) || 1, o = b.getBoundingClientRect().right - H.clientWidth + 10; if (o > 0) b.style.left = -Math.round(Math.min(o, Math.max(0, b.getBoundingClientRect().left - 10)) / z) + 'px'; }, true);   // a filter list never hangs off the side of the screen
    if (window.ResizeObserver) { var ro = new ResizeObserver(soon); [].forEach.call(document.querySelectorAll('body > .wrap'), function (w) { ro.observe(w); }); }
    if (typeof window.tfApply === 'function') { var t0 = window.tfApply; window.tfApply = function (k) { var r = t0.apply(this, arguments); try { cols(); } catch (e) {} return r; }; }
    window.addEventListener('resize', soon); document.addEventListener('click', function () { setTimeout(soon, 60); }); setInterval(function () { if (!document.hidden) soon(); }, 2500); soon();
  });
})();
// ---- heading buttons: every download, command and Hide filters button of a box sits at the right end of its heading, never between the filters ----
(function () {
  if (/[?&](mini|embed)=1/.test(location.search) && !/[?&]cat=/.test(location.search)) return;
  var OWN = '#srFiltTgl,#smFiltTgl,#pvFiltTgl,#filtTgl', VIEW = '#incQ,#byTabs,#pvView,#pvNav,#ucShow,#cmTabs,#pfSort', SKIP = '#syncPanel,#mmPanel,#sfPanel,#otwSt,.pobox,#mvPanel,#qsPanel';
  function heads() { return [].filter.call(document.querySelectorAll('.wrap .panel>h3, .wrap .panel .grid2>div>h3, .wrap .panel .rdord>h3'), function (h) { return !h.closest(SKIP); }); }
  function scope(e) { while (e && !(e.querySelector && e.querySelector(':scope>h3'))) e = e.parentElement; return e; }
  function area(h) { var w = h.querySelector(':scope>.gwha'); if (!w) { w = document.createElement('span'); w.className = 'gwha'; [].slice.call(h.querySelectorAll(':scope>button:not(.gwqb)')).forEach(function (b) { w.appendChild(b); }); h.appendChild(w); } return w; }
  function gather() {
    heads().forEach(function (h) {
      var box = h.parentNode, B = [].slice.call(h.querySelectorAll(':scope>button:not(.gwqb), .qdlw>button'));
      var body = [].filter.call(box.querySelectorAll('.fbar>button.btn, .toolbar>button.btn'), function (b) { return b.id !== 'rpBack' && scope(b.parentNode) === box && !/^Clear$/.test(b.textContent.trim()) && !b.closest(SKIP); });
      body.forEach(function (b) { var f = b.parentNode, m = b.closest('[id$="Main"]'); if (m) b.setAttribute('data-in', m.id); if (/^\u21e9/.test(b.textContent.trim())) b.classList.add('qdl'); f.classList.add('gwemp'); });
      B = body.concat(B); if (B.length) { var w = area(h); B.forEach(function (b) { w.appendChild(b); }); }
    });
    [].forEach.call(document.querySelectorAll('.gwemp'), function (f) { if (f.querySelector('input,select,button,.ovtabs,.seg')) f.classList.remove('gwemp'); });
  }
  // the filter rows of a box: chip rows, and rows with choices (a search box alone is not a filter and always stays)
  function rows(box) {
    var L = [].slice.call(box.children); [].forEach.call(box.querySelectorAll(':scope>[id$="Main"]'), function (m) { L = L.concat([].slice.call(m.children)); });
    L = L.filter(function (c) { return !c.matches(VIEW) && (c.matches('.ovtabs,.seg,#srSoldF,#icFilt') || c.matches('.toolbar,.fbar') && !!c.querySelector('select,.seg,.ovtabs,input[type=date],details.fdd')); });
    return L.concat([].filter.call(box.querySelectorAll('.sfb>span, .rb-bar'), function (c) { return scope(c.parentNode) === box; }));
  }
  function onShow(c) { return c.childElementCount && c.style.display !== 'none' && c.parentNode.offsetParent !== null; }
  function filters() {
    heads().forEach(function (h) {
      var box = h.parentNode; if (box.querySelector(OWN) && box.querySelector(OWN).closest('h3') === h || box.offsetParent === null) return;
      var R = rows(box), any = R.some(onShow), b = box._fb; if (!b && !any) return;
      if (!b) {
        b = box._fb = document.createElement('button'); b.className = 'btn sm gws-ft'; b.type = 'button';
        var k = 'gwm_fh:' + location.pathname + ':' + h.firstElementChild.textContent.trim().slice(0, 30); var ph = window.gwNarrow && gwNarrow(); try { box._fm = ph ? localStorage.getItem(k + ':p') !== '0' : localStorage.getItem(k) === '1'; } catch (e) { box._fm = ph; }
        b.onclick = function () { box._fm = !box._fm; try { if (ph) localStorage.setItem(k + ':p', box._fm ? '1' : '0'); else if (box._fm) localStorage.setItem(k, '1'); else localStorage.removeItem(k); } catch (e) {} filters(); };
        var w = area(h); w.insertBefore(b, w.firstChild);
      }
      if (b.hidden === any) b.hidden = !any; var t = box._fm ? 'Show filters' : 'Hide filters'; if (b.textContent !== t) b.textContent = t;
      R.forEach(function (c) { var s = c.querySelector(':scope>input.search, :scope>input[placeholder^="Search"]'); c.classList.toggle('gws-fhide', !!box._fm && !s); c.classList.toggle('gws-fpart', !!box._fm && !!s); });
    });
  }
  window.GWHB = { gather: gather, filters: filters };
  // the filter button of a report goes to its heading while the page is still being read, so the filters under it never move up a moment later
  if (window.MutationObserver && document.readyState === 'loading') {
    var hm = new MutationObserver(function () {
      var b = document.querySelector('#srFiltTgl,#smFiltTgl'), f = b && b.parentNode, h = f && f.nextElementSibling && f.matches('.fbar') && f.parentNode.querySelector(':scope>h3'); if (!b || f.matches('.fbar') && !f.nextElementSibling) return;
      hm.disconnect(); if (h && !h.querySelector('button:not(.gwqb)')) { area(h).appendChild(b); f.classList.add('gwemp'); }
    });
    hm.observe(document.documentElement, { childList: true, subtree: true }); document.addEventListener('DOMContentLoaded', function () { hm.disconnect(); });
  }
  var st = document.createElement('style'); st.textContent = '.gwha{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;align-items:center;margin-left:auto}.gwha>.btn{margin:0!important;font-size:12px;padding:5px 11px;flex:none;letter-spacing:0;text-transform:none}.gwha>[hidden]{display:none!important}' +
    '.panel h3:has(>.gwha){flex-wrap:wrap;row-gap:8px;justify-content:flex-start}.gws-fpart>*:not(input.search):not(input[placeholder^="Search"]){display:none!important}.gwemp:not(:has(>:not(:empty))){display:none!important}' +
    '.panel:has(#byMain[style*="none"]) .gwha>[data-in="byMain"],.panel:has(#pvMain[style*="none"]) .gwha>[data-in="pvMain"]{display:none!important}@media (max-width:700px){.gwha{justify-content:flex-start}.panel h3:has(>.gwha>:nth-child(4)) .gwha{margin-left:0}}';
  document.head.appendChild(st);
  document.addEventListener('DOMContentLoaded', function () {
    var run = function () { try { filters(); } catch (e) { if (window.console) console.warn('filters', e); } };
    try { gather(); } catch (e) { if (window.console) console.warn('buttons', e); } run(); [300, 900, 1800].forEach(function (t) { setTimeout(run, t); });
    document.addEventListener('click', function () { setTimeout(run, 40); }); setInterval(function () { if (!document.hidden) run(); }, 2500);
  });
})();

// ---- long explanations wait behind a small "?" next to the heading (every page). Warnings, live status lines and short texts stay as they are ----
(function () {
  if (/[?&](mini|embed)=1/.test(location.search) && !/[?&]cat=/.test(location.search)) return;
  var n = 0;
  function run(early) {
    [].forEach.call(document.querySelectorAll('.wrap .panel p.ovsub, .wrap .panel p.sub'), function (p) {
      if (p._q || early === true && !p.nextElementSibling || p.closest('#syncPanel,#tab-sync,.pobox') || p.querySelector('button,input,select')) return; p._q = 1;
      var h = p.parentNode.querySelector(':scope>h3, :scope>h4'), pre = p.previousElementSibling; while (pre && !/^H[34]$/.test(pre.tagName)) pre = pre.previousElementSibling; h = pre || h;
      if (!h || p.textContent.trim().length < 80) return;
      if (h._qb) { h._qb._p.push(p); p.hidden = true; return; }
      if (!p.id) p.id = 'gwq' + (++n); var b = document.createElement('button'); b.type = 'button'; b.className = 'gwqb'; b.title = 'What is this?'; b.setAttribute('aria-label', 'What is this?'); b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', p.id); b._p = [p]; h._qb = b; p.hidden = true; p.classList.add('gwqt');
      b.onclick = function (e) { e.stopPropagation(); var on = b._p[0].hidden; b._p.forEach(function (x) { x.hidden = !on; }); b.setAttribute('aria-expanded', on ? 'true' : 'false'); };
      var f = h.firstElementChild; if (f && f.tagName === 'SPAN' && !f.classList.contains('gwha')) f.insertAdjacentElement('afterend', b); else h.appendChild(b);
    });
  }
  var st = document.createElement('style'); st.textContent = '.gwqb{flex:none;width:20px;height:20px;padding:0;margin:0 2px;border-radius:50%;border:1px solid var(--line,#e5e7eb);background:var(--soft,#f3f4f6);color:var(--mut,#6b7280);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;font:700 12px/1 system-ui,sans-serif;letter-spacing:0;position:relative}.gwqb::before{content:"?"}.gwqb::after{content:"";position:absolute;inset:-9px}.gwqb:hover,.gwqb[aria-expanded=true]{background:var(--brand,#0f766e);border-color:var(--brand,#0f766e);color:#fff}.gwqb:focus-visible{outline:2px solid #14b8a6;outline-offset:2px}.panel p[hidden]{display:none!important}' +
    'details.gwqd{margin:0 0 8px;font-size:12px;color:var(--mut)}details.gwqd>summary{cursor:pointer;list-style:none;display:inline-flex;align-items:center;gap:7px;font-weight:600}details.gwqd>summary::-webkit-details-marker{display:none}details.gwqd>summary::before{content:"?";width:18px;height:18px;border-radius:50%;border:1px solid var(--line);background:var(--soft);display:inline-flex;align-items:center;justify-content:center;font-weight:700}details.gwqd>div{margin-top:6px;line-height:1.55;padding:8px 10px;border:1px dashed var(--line);border-radius:8px}';
  document.head.appendChild(st);
  // while the page is still being read: each text as soon as it is complete, so it is never drawn first and taken away after
  var mo = window.MutationObserver && document.readyState === 'loading' ? new MutationObserver(function () { run(true); }) : null; if (mo) mo.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', function () { if (mo) mo.disconnect(); run(); });
})();
// ---- category pages: the two big lists (Unique, All) and their sold numbers are made ready while nothing else is happening, so their tabs open at once ----
(function () {
  try { if ((window.top !== window && window.name !== 'gwfs')) return; } catch (e) { return; }
  var busy = 0, now = null; ['pointerdown', 'keydown', 'wheel', 'touchmove', 'input'].forEach(function (t) { window.addEventListener(t, function () { busy = Date.now(); }, { passive: true, capture: true }); });
  document.addEventListener('DOMContentLoaded', function () {
    if (typeof window.later !== 'function' || !window.LATE || !document.getElementById('fullTbl')) return;
    var l0 = window.later; window.later = function (t, name, fn) { if (now === name) { if (LATE[t]) delete LATE[t][name]; return false; } return l0(t, name, fn); };
    var W = [['full', 'renderFullStock'], ['all', 'renderAllTable']], idle = window.requestIdleCallback ? function (f) { requestIdleCallback(f, { timeout: 4000 }); } : function (f) { setTimeout(f, 50); };
    setInterval(function () {
      if (document.hidden || now || Date.now() - busy < 1200) return;
      var x = W.filter(function (w) { return LATE[w[0]] && LATE[w[0]][w[1]]; })[0]; if (!x) { if (window.GWXC && document.documentElement.clientWidth >= 1180) try { GWXC.data(); } catch (e) {} return; }
      if (!window.STATE || !STATE.allRows.length) return;
      now = 1; idle(function () { now = null; if (Date.now() - busy < 800 || !LATE[x[0]] || !LATE[x[0]][x[1]]) return; var f = LATE[x[0]][x[1]]; now = x[1]; try { f(); } catch (e) { if (window.console) console.warn('ready', e); } now = null; });
    }, 900);
  });
})();
// ---- did this model come in new? H = saved stock changes [{t, d:{code:[in hand, ..]}}], on[code][day] = had stock, any[day] = day has data, days from..to are looked at ----
// True when on one of those days none of its codes had stock. A code that was first saved together with many others is not new: the site only started to follow it then.
window.GWNEW = function (H, on, any, day0, from, to, codes) {
  if (!H) return false; var S = H._st;
  if (!S) { S = H._st = {}; var seen = {}; H.forEach(function (s) { var a = []; for (var c in s.d) if (!seen[c]) { seen[c] = 1; a.push(c); } if (a.length >= 30) a.forEach(function (c) { S[c] = s.t; }); }); }
  for (var k = from; k < to; k++) { if (!any[k]) continue; var end = day0 + (k + 1) * 864e5; if (!codes.some(function (c) { return S[c] >= end - 864e5 || on[c] && on[c][k]; })) return true; }
  return false;
};

// ---- Reorder box on every category page's Summary: that category's Reorder list, only what is out of stock or low (out first).
// The numbers are read from the Reorder page itself (RDX, the hidden frame the Analysis tab uses too), so they are always the same.
(function () {
  var mode = 'low', box = function () { return document.getElementById('roBody'); };
  function e(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function n(v) { return (+v || 0).toLocaleString('en-IN'); }
  window.gwRoMode = function (m) { mode = m; window.gwRoDraw(); };
  // how the order is worked out, in words: "18.5 x 7 days = 130, less 7 free"
  window.gwRoWhy = function (m, D) {
    var st = m.free + m.otw, less = (m.free > 0 ? 'less ' + n(m.free) + ' free' : 'none free') + (m.otw ? ' and ' + n(m.otw) + ' on the way' : ''), md = D.by === 'md', v = md ? m.spd : m.perDay, need = Math.ceil(v * (D.cover + (D.lead || 0)) * (1 + (D.safe || 0) / 100) - 1e-6);
    if (!(m.order > 0)) return '';
    var t = need < m.min ? 'minimum ' + n(m.min) + ', ' + less : (md ? 'median ' : '') + (+v.toFixed(1)) + ' \u00D7 ' + (D.cover + (D.lead || 0)) + ' days' + (D.safe ? ' +' + D.safe + '%' : '') + ' = ' + n(need) + ', ' + less;
    return t + (m.order !== Math.max(need, m.min) - st ? ', rounded up to boxes' : '');
  };
  // What the box shows is kept in this browser for all categories (gwm_ro, written by rdBoxSave on the Overview / Reorder page).
  // k = the choices it was worked out with, s = the sync it belongs to.
  window.gwRoKey = function () { var L = function (x) { try { return localStorage.getItem(x) || ''; } catch (e) { return ''; } }, g = window.GWS.get;
    return JSON.stringify([9, g('rdP'), +g('rdDays'), +g('rdSales'), +g('minHP'), +g('minMP'), +g('minLP'), +g('rdBox'), L('gwm_fp') === 'out']); };
  window.gwRoStamp = function (m) { return m && m.ranAt ? [m.ranAt, (m.items || {}).syncedAt, (m.products || {}).syncedAt].join('|') : ''; };
  function kept() { try { var c = JSON.parse(localStorage.getItem('gwm_ro') || 'null'); return c && c.k === window.gwRoKey() ? c : null; } catch (e) { return null; } }
  function pageStamp() { return window.gwRoStamp(window.AUTO && AUTO.meta); }
  function today() { return new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10); }
  // same sync, same day; smartphones also need the Sheet's On the way numbers, not older than 10 minutes
  function fresh(c) { var s = pageStamp(); return !!c && (!s || c.s >= s) && (c.d || today()) === today() && (RDX.cat !== 'SP' || Date.now() - c.otwAt < 600000); }
  var C = null, LIVE = null, open = false;   // C = kept numbers (saved Settings), LIVE = worked out just now with the box's own filters
  // the main filters at the top of the page: Priority and (Accessories, Electronics ...) Group. The box follows them; the Reorder tab does not.
  function main() { var g = window.GRP && GRP.sel && Object.keys(GRP.sel).length ? function (mob) { return !!GRP.sel[grpOf(mob)]; } : null; return { p: Object.keys((window.PRIO && PRIO.sel) || {}).sort(), g: g, noP: !window.PRIO }; }
  function mainId() { return JSON.stringify([main().p, Object.keys((window.GRP && GRP.sel) || {}).sort()]); }
  // the kept numbers fit when the main filters ask for nothing else: all groups, and priorities that are in them
  function fits(c) { var m = main(); return !!c && !m.g && m.p.every(function (p) { return !c.prios.length || c.prios.indexOf(p) >= 0; }); }
  var BY = 'pd';   // the box's Order by: the switch beside the two buttons and the one in its filters are the same choice
  window.gwRoBy = function (k) { BY = k; if (fwin()) work("rdBySet('" + k + "')"); window.gwRoDraw(); filters(); };
  function work(js, el) { var w = fwin(); if (!w || !w.HX.h || w.HX.sa === undefined) return false; var r = null; if (!js && !LIVE && BY !== 'pd') js = "rdBySet('" + BY + "')";   // picked before the frame was loaded
    try { r = w.rdBoxRun(main(), js, el); } catch (x) { if (window.console) console.warn('reorder box', x); } if (r) { LIVE = r; LIVE.main = mainId(); BY = r.by; } return !!r; }
  // the caution next to Order (rdTrendNote on the Reorder page works it out)
  window.gwRoTrendTxt = function (t) { return !t ? '' : (t.up ? 'Speeding up' : 'Slowing down') + (t.on ? ': per day ' + n(t.pd) + ', last 7 days ' + n(t.d7) : ': median ' + n(t.md) + ' (last 7 days: ' + n(t.d7) + ')'); };
  window.gwRoTrend = function (t) { return !t ? '' : '<div class="rotr" title="Sales changed 25% or more against the week before, with stock on all 14 days. The median uses the speed halfway between Per day and the last 7 days.">' + (t.up ? '&#9650; ' : '&#9660; ') + window.gwRoTrendTxt(t) + '</div>'; };
  var trCss = document.createElement('style'); trCss.textContent = '#roBar .roby{display:inline-flex;align-items:center;gap:8px;margin-left:12px;font-size:13px}#roBody .pill{white-space:nowrap}.rotr{font-size:11.5px;font-weight:600;color:#b45309;white-space:normal;line-height:1.3;margin-top:2px}:root[data-theme="dark"] .rotr{color:#fbbf24}'; document.head.appendChild(trCss);
  // a fast seller (the Reorder list's own Fast) that is out, or will be within 3 days
  window.gwRoHot = function (m) { var st = m.free + m.otw; return m.mv === 'fast' && (st <= 0 || m.perDay > 0 && Math.round(st / m.perDay) <= 3); };
  // how urgent a model to order is: 0 = a fast seller that is out, low (lim or fewer free) or gone within 3 days, 1 = any other that is out or low, 2 = the rest
  window.gwRoRank = function (m, lim) { return m.free <= lim || window.gwRoHot(m) ? (m.mv === 'fast' ? 0 : 1) : 2; };
  // the Low stock limit of a group, the same one its own page uses (LOW_STOCK_LIMIT there)
  window.gwLowLim = function (cat) { return window.GWS.n('low' + (/^(SP|FP|ACC|FPG|FPS|EOL)$/.test(cat) ? cat : 'EA'), cat === 'SP' ? 5 : 10); };
  window.gwRoDraw = function () {
    var b = box(); if (!b || !window.RDX) return; C = C || kept(); var D = LIVE && LIVE.main === mainId() ? LIVE : fits(C) ? C : null, cnt = document.getElementById('roCnt'), bar = document.getElementById('roBar');
    if (D && D !== LIVE && BY === 'md') D = Object.assign({}, D, { cats: D.mcats || {}, by: 'md' });
    if (!D) { cnt.innerText = ''; b.innerHTML = '<div class="empty">' + (RDX.st === 'fail' ? 'Could not read the Reorder list - open the Reorder page once and come back.' : 'Working out the Reorder list numbers...') + '</div>'; return; }
    var ticks = {}; try { ticks = JSON.parse(localStorage.getItem('gwm_rd_ordered') || '{}') || {}; } catch (x) {}
    var lim = window.LOW_STOCK_LIMIT, M = main(), q = (document.getElementById('qRo') || {}).value || '', W = q.toLowerCase().split(/\s+/).filter(Boolean);
    var all = (D.cats[RDX.cat] || []).filter(function (m) { return D === LIVE || !M.p.length || M.p.indexOf(m.pr) >= 0; }), isDone = function (m) { return Date.now() - (ticks[m.key] || 0) < 7 * 864e5; }, nDone = all.filter(isDone).length;
    var todo = all.filter(function (m) { return !isDone(m) && W.every(function (w) { return m.q.indexOf(w) >= 0; }); }), out = todo.filter(function (m) { return m.free <= 0; }), low = todo.filter(function (m) { return m.free > 0 && m.free <= lim; }), over = todo.filter(function (m) { return m.free > lim; }), soon = over.filter(window.gwRoHot), rest = over.filter(function (m) { return !window.gwRoHot(m); });   // soon: above the low limit, but a fast seller gone within 3 days
    var ord = D.ord || 'ur', rank = function (m) { return ord === 'ur' ? window.gwRoRank(m, lim) : 0; }, L = mode === 'all' ? out.concat(low, soon, rest) : out.concat(low, soon);
    if (ord !== 'nm') L.sort(function (a, b) { return rank(a) - rank(b) || (ord === 'lo' ? a.perDay - b.perDay : b.perDay - a.perDay); });
    var otw = L.some(function (m) { return m.otw; }), units = L.reduce(function (s, m) { return s + m.order; }, 0);
    var note = RDX.st === 'loading' ? (!fresh(C) ? ' \u00B7 updating...' : '') : RDX.st === 'fail' && !fresh(C) ? ' \u00B7 could not update, these are from the sync before' : '';
    cnt.innerText = L.length + ' to order, ' + n(units) + ' unit'+gwS(n(units)) + note;
    var chip = function (k, t) { return '<button onclick="gwRoMode(\'' + k + '\')"' + (mode === k ? ' class="on"' : '') + '>' + t + '</button>'; };
    bar.innerHTML = '<span class="seg">' + chip('low', 'Out of stock + low' + (soon.length ? ' + fast running out' : '') + ' (' + (out.length + low.length + soon.length) + ')') + chip('all', 'Everything to order (' + todo.length + ')') + '</span>'
      + '<span class="roby"><span class="muted">Order by</span><span class="seg">' + [['pd', 'Per day', 'Order from the per day speed'], ['md', 'Median', 'Order from the speed halfway between per day and the last 7 days']].map(function (x) { return '<button onclick="gwRoBy(\'' + x[0] + '\')" title="' + x[2] + '"' + (BY === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('') + '</span></span>';
    var prios = D.prios.length && D.prios.length < 3 ? e(D.prios.map(function (p) { return p === 'OTHER' ? 'no priority' : p; }).join(' and ')) + ' only.' : '', seeLP = M.p.length || M.noP && D === LIVE && D.prios.indexOf('LP') >= 0 ? '' : 'These are the Reorder priorities in Settings. Tap ' + (M.noP ? 'LP in Show filters' : 'Low (LP) at the top') + ' to see those.';
    document.getElementById('roSub').innerHTML = [ord === 'nm' ? '<b>Out of stock first</b>, then low.' : ord === 'ur' ? '<b>Fast sellers first</b>, then ' + (mode === 'all' ? 'the other out of stock and low models, then the rest.' : 'the others.') : '<b>' + (ord === 'lo' ? 'Lowest' : 'Highest') + ' per day first.</b>', 'Low stock = ' + n(lim) + ' or fewer free.', L.some(window.gwRoHot) ? '<b style="color:var(--red)">\uD83D\uDD25 Fast</b> = sells fast and is out or runs out within 3 days.' : '', prios && '<span title="' + seeLP + '">' + prios + '</span>',
      D.on && D.on.length ? 'Filters on: <b>' + e(D.on.join(', ')) + '</b>.' : '', nDone ? nDone + ' already ticked as ordered.' : '', RDX.cat === 'SP' && !D.otwAt ? 'Stock on the way (from the Sheet) is not counted yet.' : ''].filter(Boolean).join(' ');
    var how = 'Units sold a day over the last ' + D.days + ' days with stock' + (D.by === 'md' && D.days !== 7 ? '. Order uses the median: halfway between this and the last 7 days' : '');
    b.innerHTML = !L.length ? '<div class="empty">' + (rest.length ? (W.length ? 'No out of stock or low model matches. ' : 'Nothing out of stock or low needs ordering. ') + rest.length + ' other model'+gwS(rest.length)+' run out within ' + D.cover + ' days - tap Everything to order.' : W.length ? 'No model to order matches "' + e(q.trim()) + '".' : 'Nothing to order now.') + '</div>'
      : '<table class="tbl"><thead><tr><th class="l">Model</th><th class="l">Priority</th><th class="l">Stock</th><th>Free to sell</th>' + (otw ? '<th>On the way</th>' : '') + '<th title="' + how + '">Per day</th><th>Days left</th><th title="Enough for ' + D.cover + (D.lead ? ' + ' + D.lead : '') + ' days' + (D.safe ? ' +' + D.safe + '%' : '') + '">Order</th><th class="l">How the order is worked out</th></tr></thead><tbody>' + L.map(function (m) {
        var tag = m.free <= 0 ? '<span class="pill red">Out of stock</span>' : m.free <= lim ? '<span class="pill amber">Low stock</span>' : window.gwRoHot(m) ? '<span class="pill amber">Running out</span>' : '<span class="muted">Running down</span>', st = m.free + m.otw;
        var hot = window.gwRoHot(m), left = st <= 0 ? 'out' : !(m.perDay > 0) ? '-' : st < m.perDay ? '&lt;1 d' : (st / m.perDay).toFixed(0) + ' d';
        return '<tr data-k="' + e(m.key) + '"><td class="l"><span role="button" tabindex="0">' + e(m.name) + '</span>' + (hot ? ' <span style="color:var(--red);font-weight:600;font-size:12px;white-space:nowrap;margin-left:6px" title="Sells fast and is out, or runs out within 3 days">\uD83D\uDD25 Fast</span>' : '') + '</td><td class="l">' + (m.pr === 'OTHER' ? '-' : e(m.pr)) + '</td><td class="l">' + tag + '</td><td>' + n(m.free) + '</td>' + (otw ? '<td>' + (m.otw ? n(m.otw) : '-') + '</td>' : '') + '<td>' + (m.perDay ? m.perDay.toFixed(1) : '0') + '</td><td>' + (hot ? '<b style="color:var(--red)">' + left + '</b>' : left) + '</td><td><b>' + n(m.order) + '</b></td><td class="l muted">' + e(window.gwRoWhy(m, D)) + window.gwRoTrend(m.tr) + '</td></tr>'; }).join('') + '</tbody></table>';
  };
  // The Reorder tab = the Reorder page itself, showing this category only (reorder/?embed=1&cat=FP). It is loaded when it is needed: the tab or
  // the filters are opened, the Analysis tab needs numbers, or the kept numbers are from an older sync. Then it stays, so it opens at once.
  function frame() { return document.getElementById('roFrame'); }
  function fwin() { var f = frame(); try { return f && f.contentWindow && f.contentWindow.rdBoxRun && f.contentWindow.HX ? f.contentWindow : null; } catch (x) { return null; } }
  function ana() { try { if (window.renderAnalysis) renderAnalysis(); } catch (x) {} }
  window.rdxLoad = function () {
    if (RDX.st || !frame()) return; RDX.st = 'loading'; RDX.t0 = Date.now(); window.gwRoDraw();
    var f = frame(), w = fwin();
    if (w) { try { w.load(); } catch (x) {} } else f.src = (document.querySelector('script[src^="../settings.js"]') ? '../' : '') + 'reorder/?embed=1&cat=' + RDX.cat;
    clearInterval(RDX.tm); RDX.tm = setInterval(function () { if (RDX.st !== 'loading') { clearInterval(RDX.tm); return; } if (Date.now() - RDX.t0 < 90000) return; RDX.st = 'fail'; window.gwRoDraw(); ana(); }, 1000);
  };
  // the tab calls this every time it has drawn its list. The box is worked out again after loading, a new sync or the Sheet's answer - not for the tab's own filters
  window.gwRoLive = function (w) {
    if (!w.HX.h || w.HX.sa === undefined) return; var s = window.gwRoStamp(w.META), id = s + '|' + (w.OTW.at || 0) + '|' + w.OTW.loading;
    frame().parentNode.classList.add('rdy');
    if (RDX.id !== id) { work(); var first = RDX.st !== 'ok' || RDX.s !== s; RDX.id = id; RDX.s = s; RDX.st = 'ok';
      if (first || RDX.cat === 'SP') { var v = null; Object.defineProperty(RDX, 'data', { configurable: true, get: function () { return v || (v = w.rdForCat(RDX.cat)); } }); setTimeout(ana, 0); }   // worked out when the Analysis tab asks for it
      clearTimeout(RDX.sv); RDX.sv = setTimeout(function () { try { C = w.rdBoxSave() || C; } catch (x) {} }, 400); }   // a moment later, so the page does not freeze
    window.gwRoDraw(); filters();
  };
  // the box's filters: the same rows as on the Reorder tab, but with choices of their own (kept in the frame, see rdBoxRun)
  function filters() {
    var h = document.getElementById('roFilt'), b = document.getElementById('roFiltBtn'); if (!h) return; b.textContent = open ? 'Hide filters' : 'Show filters'; h.style.display = open ? '' : 'none'; if (!open) return;
    if (!LIVE) { h.innerHTML = '<span class="muted">' + (RDX.st === 'fail' ? 'The filters could not be loaded - open the page again.' : 'Loading the filters...') + '</span>'; return; }
    var t = document.createElement('div'); t.innerHTML = '<div class="rof">' + LIVE.html[0] + '</div><div class="rof">' + LIVE.html[1] + '</div>';
    [].forEach.call(t.querySelectorAll('[data-f=q]'), function (x) { x.remove(); });
    [].forEach.call(t.querySelectorAll('*'), function (x) { ['onclick', 'onchange', 'onkeydown'].forEach(function (k) { if (x.hasAttribute(k)) { if (k !== 'onkeydown') x.setAttribute('data-' + k, x.getAttribute(k)); x.removeAttribute(k); } }); });
    h.innerHTML = t.innerHTML;
  }
  function run(ev, k) { var x = ev.target.closest('[data-' + k + ']'); if (!x) return; if (k === 'onclick') ev.preventDefault(); if (x.classList.contains('nok') && !window.gwNumOk(x)) return; if (work(x.getAttribute('data-' + k), x)) { window.gwRoDraw(); filters(); } }
  window.gwRoFilt = function () { open = !open; if (open && !fwin()) { if (RDX.st === 'ok' || RDX.st === 'fail') RDX.st = ''; window.rdxLoad(); } filters(); };
  // the tab was opened
  window.gwRoTab = function () { if (RDX.st === 'fail') RDX.st = ''; window.rdxLoad(); place(); };
  window.gwRoTop = function () { var nav = document.getElementById('reportNav'); window.scrollTo(0, nav.getBoundingClientRect().top + window.scrollY); };
  // a click on the box's heading or on a model opens this category's Reorder tab, at that model. The tab's own filters are left as they are
  var goT = 0;
  function openTab(key, name) {
    showTab('reorder'); clearInterval(goT); var t0 = Date.now(), ready = 0, first = true, stop = function () { clearInterval(goT); ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(function (x) { window.removeEventListener(x, stop, true); }); };
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(function (x) { window.addEventListener(x, stop, true); });   // the person scrolls or taps: leave the page alone
    goT = setInterval(function () {
      var f = frame(), w = fwin(); if (!f.offsetParent || Date.now() - t0 > 60000) return stop(); if (!w || !w.HX.h || !f.parentNode.classList.contains('rdy')) return;
      if (first) { first = false; w.rdTab('rdPanel'); if (!key) return stop(); return; }   // its list, not a model's day-by-day page left open there
      var a = [].filter.call(w.document.querySelectorAll('#rdTbl tbody .islnk'), function (x) { return x.getAttribute('data-k') === key; })[0];
      if (!a) { if (!ready) { ready = Date.now(); if (!w.HX.rdMore && w.document.querySelectorAll('#rdTbl tbody tr').length > 300) { w.HX.rdMore = 1; w.renderReorder(); } } else if (Date.now() - ready > 1500) { stop(); if (window.toast) toast(name + ' is not in this list with the filters picked here.'); } return; }
      stop(); place(); a.closest('td').scrollIntoView({ block: 'center', inline: 'nearest' });
      [].forEach.call(a.closest('tr').cells, function (c) { if (c.animate) c.animate([{ backgroundColor: 'rgba(20,184,166,.35)' }, { backgroundColor: 'rgba(20,184,166,.35)', offset: .5 }, { backgroundColor: 'rgba(20,184,166,0)' }], 2500); });
    }, 100);
  }
  document.addEventListener('DOMContentLoaded', function () { var p = document.getElementById('roPanel'); if (!p) return;
    var go = function (ev) { var r = ev.target.closest('#roBody tr[data-k]'); if (r) openTab(r.getAttribute('data-k'), r.querySelector('[role=button]').textContent); else if (ev.target.closest('h3>span:first-child')) openTab(); else return; ev.preventDefault(); };
    p.addEventListener('click', function (ev) { if (!String(window.getSelection())) go(ev); });   // marking text to copy it is not a click
    p.addEventListener('keydown', function (ev) { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.getAttribute('role') === 'button') go(ev); });
  });
  // the frame is as tall as its list, so the page scrolls as usual; its pop-ups (Make PO) are put where the screen is
  function place() {
    var f = frame(), w = fwin(); if (!w || !f.offsetParent) return; var d = w.document, wr = d.querySelector('.wrap[data-ro]') || [].filter.call(d.querySelectorAll('.wrap'), function (x) { return x.querySelector('#rdPanel'); })[0]; if (!wr) return; wr.setAttribute('data-ro', '1');
    var r = f.getBoundingClientRect(), z = r.width / f.offsetWidth || 1, k = f.offsetWidth / (w.innerWidth || 1), top = Math.max(0, -r.top / z) / k, h = Math.min(window.innerHeight, r.bottom) - Math.max(0, r.top), pop = ['poBox', 'smBox'].some(function (i) { var x = d.getElementById(i); return x && x.style.display === 'flex'; });
    var want = Math.max(Math.ceil((wr.offsetTop + wr.offsetHeight + 4) * k), pop ? Math.round(window.innerHeight / z * 0.9) : 0); if (Math.abs(f.offsetHeight - want) > 2) f.style.height = want + 'px';
    d.documentElement.style.setProperty('--vt', top + 'px'); d.documentElement.style.setProperty('--vh', Math.max(320, h / z / k) + 'px');
    var th = document.documentElement.getAttribute('data-theme') || 'light'; if (d.documentElement.getAttribute('data-theme') !== th) d.documentElement.setAttribute('data-theme', th);
  }
  window.gwRoPlace = place;
  document.addEventListener('DOMContentLoaded', function () { var h = document.getElementById('roFilt'); if (!h) return;
    h.addEventListener('click', function (ev) { run(ev, 'onclick'); }); h.addEventListener('change', function (ev) { run(ev, 'onchange'); });
    h.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT' && !ev.target.closest('.nbx')) ev.target.blur(); });
    window.addEventListener('scroll', place, { passive: true }); window.addEventListener('resize', place); setInterval(place, 300);
    var st = document.createElement('style'); st.textContent = '#roPanel>h3>span:first-child,#roBody tr[data-k]{cursor:pointer}#roHint{margin-left:auto;font-size:12.5px}#roBody td:last-child{min-width:190px}#roFilt{margin:0 0 10px}#roFilt .rof{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:6px}#roFilt .agsep{margin-left:10px;font-size:12px;color:var(--mut);font-weight:700}#roFilt button.sm{font:inherit;font-weight:600;font-size:12px;padding:5px 10px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);cursor:pointer}#roFilt button.sm.on{background:var(--brand,#0f766e);border-color:var(--brand,#0f766e);color:#fff}' +
      '#roFilt select{font:inherit;font-size:13px;padding:7px 10px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink)}#roFilt .rdwarn{background:var(--amber-bg);color:var(--ink);border-radius:8px;padding:8px 12px;font-size:12.5px}' +
      '#roHost iframe{width:100%;border:0;display:block;height:700px;background:transparent;visibility:hidden}#roHost.rdy iframe{visibility:visible}#roHost.rdy .roLoad{display:none}#roHost{position:relative}#roHost .roLoad{position:absolute;left:0;right:0;top:0}';
    document.head.appendChild(st); });
  // the Analysis tab's "Order enough stock to last" starts on the same cover days as the Reorder list
  document.addEventListener('DOMContentLoaded', function () { var c = document.getElementById('anCover'), d = +window.GWS.get('rdDays') || 7; if (!c) return;
    if (![].some.call(c.options, function (o) { return +o.value === d; })) c.add(new Option(d + ' days', d), 0); c.value = d; });
  // after every build of the page: the kept numbers at once, and new ones only when there was a sync since (or the choices changed)
  window.gwRoSync = function () {
    if (!box() || !window.RDX) return; C = kept() || C; if (fwin()) work(); window.gwRoDraw(); filters();
    if (RDX.st === 'loading') return; var s = pageStamp();
    if (fwin() ? !s || RDX.s >= s : fresh(C) && fits(C)) return;
    RDX.st = ''; setTimeout(window.rdxLoad, 0);
  };
})();
