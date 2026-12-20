/* GoWelMart stock site - Settings (saved in this browser only, nothing is sent anywhere) */
(function () {
  var CAT_SRC0 = (document.currentScript && document.currentScript.src) || location.href;
  var KEY = 'gwm_settings', D = {
    theme: 'manual', accent: '', compact: 0, size: 'n', start: 'overview',
    lowSP: 5, lowFP: 10, lowACC: 10, lowFPG: 10, basis: 'tot', unit: 'model', prio: [],
    rdP: ['HP', 'MP'], rdDays: 14, rdSales: 14, minHP: 10, minMP: 5, minLP: 0, rdBox: 1, poCompany: '', poSup: '', poPrefix: 'GWM-PO', mvTiers: '500:10, 2000:5, 10000:3, 15000:5, 25000:3, 40000:1.5, 1', mvSlow: 60, bands: '10000, 20000, 40000', bigSold: 20,
    watch: [], notify: 0, auto: 0, hide: [], order: []
  };
  var S = {}; try { S = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { S = {}; }
  function get(k) { return S[k] === undefined ? D[k] : S[k]; }
  function set(k, v) { S[k] = v; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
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
  function applyLook() {
    var st = document.getElementById('gwsStyle') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'gwsStyle' }));
    var a = get('accent');
    st.textContent = (a ? ':root,:root[data-theme="dark"]{--brand:' + a + '}' : '') +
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
      '#gwsBox .gnote{font-size:12px;color:var(--mut,#6b7280);margin:0 0 6px}' +
      '#gwsBox .gwp{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--line,#eee)}#gwsBox .gwp span{flex:1;min-width:0;font-size:13px;overflow-wrap:anywhere}' +
      '#gwsBox .gwf{display:flex;justify-content:space-between;align-items:center;padding:12px 18px;background:var(--card,#fff);border-top:1px solid var(--line,#e5e7eb)}' +
      '#gwsBox .glink{border:0;background:none;color:var(--red,#dc2626);font:inherit;font-size:13px;cursor:pointer;padding:6px 0}' +
      '#gwsBox .gsave{border:0;background:var(--brand,#0f766e);color:#fff;font:inherit;font-weight:600;padding:10px 20px;border-radius:10px;cursor:pointer}' +
      '@media (max-width:560px){#gwsBox{padding:0;align-items:flex-end}#gwsBox .gw{max-height:94vh;border-radius:16px 16px 0 0}}' +
      '.gws-hidden{display:none!important}';
    root.classList.toggle('gws-compact', !!get('compact'));
    root.style.zoom = { s: '0.9', n: '', l: '1.12' }[get('size')] || '';
  }
  applyLook();

  // ---- panels: hide / order (Overview panels, or the Summary tab on the other pages) ----
  var HK = page === 'OV' ? 'hide' : 'hide_' + page, OK = page === 'OV' ? 'order' : 'order_' + page;
  function ttl(p) { var s = p.querySelector('h3 > span'); return !s ? '' : s.id === 'hpTitle' ? 'Availability (HP / MP / LP / All stock)' : s.textContent.replace(/⇩\s*CSV/g, '').trim(); }
  function ovPanels() {
    if (page === 'RD') return [];
    var els = page === 'OV' ? document.querySelectorAll('.wrap > .panel:not(#rdPanel)') : document.querySelectorAll('#tab-summary > .panel, #tab-summary > .grid2');
    return [].slice.call(els).filter(function (p) { return ['syncPanel','mmPanel','sfPanel','amPanel','isPanel','ovFilt'].indexOf(p.id) < 0; }).map(function (p) {   // only the Overview's own panels move - the Filters panel stays on top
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
  function sel(k, opts) { return '<select data-k="' + k + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(get(k)) === String(o[0]) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>'; }
  function numIn(k) { return '<input type="number" min="0" inputmode="numeric" data-k="' + k + '" data-num="1" value="' + esc(get(k)) + '">'; }
  function sw(k) { return '<label class="gsw"><input type="checkbox" data-k="' + k + '"' + (get(k) ? ' checked' : '') + '><i></i></label>'; }
  function chips(k) { return '<span class="gchips">' + ['HP', 'MP', 'LP'].map(function (v) { return '<label class="gchip"><input type="checkbox" data-arr="' + k + '" value="' + v + '"' + (get(k).indexOf(v) >= 0 ? ' checked' : '') + '><span>' + v + '</span></label>'; }).join('') + '</span>'; }
  function row(t, hint, ctl) { return '<div class="grow"><div class="gl"><b>' + t + '</b>' + (hint ? '<i>' + hint + '</i>' : '') + '</div><div class="gc">' + ctl + '</div></div>'; }
  function card(icon, t, body) { return '<section class="gcard"><h4><span>' + icon + '</span>' + t + '</h4>' + body + '</section>'; }
  var PNAME = { OV: 'Overview', SP: 'Smartphones', FP: 'Feature phones', ACC: 'Accessories', FPG: 'Factory Price', RD: 'Reorder list' };
  function open() {
    var b = document.createElement('div'); b.id = 'gwsBox';
    var h = '<div class="gw"><div class="gwh"><div><b>&#9881; Settings</b><i>Saved on this device only</i></div><button class="gx" data-act="close">&#10005;</button></div><div class="gwb">' +
      card('&#127912;', 'Display',
        row('Theme', '', sel('theme', [['manual', 'Dark / Light button'], ['light', 'Always light'], ['dark', 'Always dark'], ['auto', 'Follow device']])) +
        row('Accent colour', '', '<input type="color" data-k="accent" value="' + (get('accent') || '#0f766e') + '"><button class="gmini" data-act="accent0">Default</button>') +
        row('Text size', '', sel('size', [['s', 'Small'], ['n', 'Normal'], ['l', 'Large']])) +
        row('Compact rows', 'more on screen', sw('compact')) +
        row('Start page', 'when the site opens', sel('start', [['overview', 'Overview'], ['sp', 'Smartphones'], ['fp', 'Feature phones'], ['acc', 'Accessories'], ['fpg', 'Factory Price'], ['rd', 'Reorder list']]))) +
      card('&#128230;', 'Stock rules',
        row('Low stock limit', 'Smartphones', numIn('lowSP')) +
        row('Low stock limit', 'Feature phones', numIn('lowFP')) +
        row('Low stock limit', 'Accessories', numIn('lowACC')) +
        row('Low stock limit', 'Factory Price', numIn('lowFPG')) +
        row('Priority at start', 'none = all priorities', chips('prio')) +
        row('Available means', 'Overview', sel('basis', [['tot', 'In hand'], ['free', 'Free to sell']])) +
        row('Count by', 'Overview', sel('unit', [['model', 'Models'], ['item', 'Item codes']]))) +
      card('&#128722;', 'Reorder list',
        row('Priorities', '', chips('rdP')) +
        row('Stock to cover', '', sel('rdDays', [[7, '7 days'], [14, '14 days'], [30, '30 days']])) +
        row('Sales speed from', '', sel('rdSales', [[7, 'Last 7 days'], [14, 'Last 14 days (default, same as the Sheet)'], [30, 'Last 30 days'], [90, 'Last 90 days']])) +
        row('Minimum stock - HP', 'always keep at least this many (0 = off)', numIn('minHP')) +
        row('Minimum stock - MP', '', numIn('minMP')) +
        row('Minimum stock - LP', '', numIn('minLP')) +
        row('Round orders up to boxes of', '1 = no rounding', numIn('rdBox')) +
        row('Fast moving by price (&#8377;:per day)', 'under &#8377;500 = 10/day, 2k = 5, 10k = 3, 15k = 5, 25k = 3, 40k = 1.5, above = 1. Slow = under a tenth of that', '<input type="text" data-k="mvTiers" value="' + esc(get('mvTiers')) + '">') +
        row('Slow moving when stock lasts over', 'days. Dead = in stock, 0 sold in 30 days', numIn('mvSlow')) +
        row('Smartphone price gaps (&#8377;)', 'band cut-offs, e.g. 10000, 20000, 40000', '<input type="text" inputmode="numeric" data-k="bands" value="' + esc(get('bands')) + '">')) +
      card('&#128221;', 'Purchase orders (saved on this device only)',
        row('Company details on the PO', 'name, address, GSTIN, phone - one per line', '<textarea data-k="poCompany" rows="3" style="width:100%">' + esc(get('poCompany')) + '</textarea>') +
        row('Supplier for each brand', 'one per line, e.g. SAMSUNG = ABC Distributors (empty = brand name)', '<textarea data-k="poSup" rows="3" style="width:100%">' + esc(get('poSup')) + '</textarea>') +
        row('PO number starts with', 'e.g. GWM-PO', '<input type="text" data-k="poPrefix" value="' + esc(get('poPrefix')) + '">')) +
      card('&#128276;', 'Alerts',
        row('Highlight big sellers', 'sold this many or more today', numIn('bigSold')) +
        row('Watchlist notifications', 'out of stock / back in stock, while the Overview is open', sw('notify'))) +
      card('&#128260;', 'Auto refresh',
        row('Refresh the data', '', sel('auto', [[0, 'Off'], [15, 'Every 15 min'], [30, 'Every 30 min'], [60, 'Every 60 min']])));
    var ps = ovPanels(), hide = get(HK) || [];
    if (ps.length) h += card('&#9776;', PNAME[page] + (page === 'OV' ? '' : ' - Summary tab') + ' panels',
      '<p class="gnote">Switch off to hide &middot; arrows to move</p>' + ps.map(function (x) {
        return '<div class="gwp"><label class="gsw"><input type="checkbox" data-panel="' + esc(x.k) + '"' + (hide.indexOf(x.k) < 0 ? ' checked' : '') + '><i></i></label><span>' + esc(x.k) + '</span><button class="gmini" data-up="1">&#8593;</button><button class="gmini" data-dn="1">&#8595;</button></div>';
      }).join(''));
    h += '</div><div class="gwf"><button class="glink" data-act="reset">Reset all</button><button class="gsave" data-act="apply">Save &amp; apply</button></div></div>';
    b.innerHTML = h; document.body.appendChild(b); document.body.style.overflow = 'hidden';
    function close() { b.remove(); document.body.style.overflow = ''; }
    b.addEventListener('click', function (e) {
      var t = e.target.closest('button') || e.target, act = t.getAttribute && t.getAttribute('data-act');
      if (e.target === b || act === 'close') return close();
      if (act === 'accent0') { var ac = b.querySelector('[data-k=accent]'); ac.value = '#0f766e'; return; }
      if (act === 'reset') { if (confirm('Reset all settings (watchlist included) on this device?')) { try { localStorage.removeItem(KEY); } catch (x) {} location.reload(); } return; }
      if (t.hasAttribute && (t.hasAttribute('data-up') || t.hasAttribute('data-dn'))) {
        var r = t.closest('.gwp');
        if (t.hasAttribute('data-up') && r.previousElementSibling && r.previousElementSibling.classList.contains('gwp')) r.parentNode.insertBefore(r, r.previousElementSibling);
        else if (t.hasAttribute('data-dn') && r.nextElementSibling && r.nextElementSibling.classList.contains('gwp')) r.parentNode.insertBefore(r.nextElementSibling, r);
        return;
      }
      if (act === 'apply') {
        [].forEach.call(b.querySelectorAll('[data-k]'), function (el) {
          var k = el.getAttribute('data-k');
          if (el.type === 'checkbox') set(k, el.checked ? 1 : 0);
          else if (k === 'accent') set(k, el.value.toLowerCase() === '#0f766e' ? '' : el.value);
          else if (el.dataset.num) set(k, Math.max(0, Math.round(+el.value || 0)));
          else set(k, /^(rdDays|rdSales|auto)$/.test(k) ? +el.value : el.value);
        });
        ['prio', 'rdP'].forEach(function (k) { set(k, [].slice.call(b.querySelectorAll('[data-arr=' + k + ']:checked')).map(function (x) { return x.value; })); });
        var pb = [].slice.call(b.querySelectorAll('[data-panel]'));
        if (pb.length) { set(HK, pb.filter(function (x) { return !x.checked; }).map(function (x) { return x.getAttribute('data-panel'); })); set(OK, pb.map(function (x) { return x.getAttribute('data-panel'); })); }
        if (get('notify') && window.Notification && Notification.permission === 'default') Notification.requestPermission();
        location.reload();
      }
    });
  }
  window.gwsOpen = open;

  document.addEventListener('DOMContentLoaded', function () {
    var bar = document.querySelector('.topbar-actions');
    if (bar) { var btn = document.createElement('button'); btn.className = 'btn sm topbtn'; btn.innerHTML = '&#9881; Settings'; btn.onclick = open; bar.insertBefore(btn, document.getElementById('themeBtn') || null); }
    if (get('theme') !== 'manual') { var tb = document.getElementById('themeBtn'); if (tb) tb.style.display = 'none'; }
    if (get('theme') === 'auto' && window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) { if (window.applyTheme) window.applyTheme(e.matches ? 'dark' : 'light'); });
    applyPanels(); autoRefresh(); sundayNote(); catNav();
  });
  // GoAct is closed on Sundays: the Sheet starts no automatic sync from Saturday's last sync until Monday 9:30 AM (Refresh still works)
  function sundayNote() {
    var ist = new Date(Date.now() + 330 * 60000), wd = ist.getUTCDay(), mins = ist.getUTCHours() * 60 + ist.getUTCMinutes();
    if (!(wd === 0 || (wd === 6 && mins >= 20 * 60 + 30))) return;
    var u = document.getElementById('updatedAt'); if (!u || document.getElementById('sunNote')) return;
    var sp = document.createElement('span'); sp.id = 'sunNote';
    sp.style.cssText = 'display:inline-block;margin:4px 6px;padding:5px 10px;border-radius:9px;font-size:12.5px;font-weight:600;background:rgba(245,158,11,.15);border:1px solid rgba(245,158,11,.45);color:inherit';
    sp.innerHTML = '&#128721; GoAct is closed on Sundays - next automatic sync Monday 9:30 AM';
    u.parentNode.insertBefore(sp, u.nextSibling);
  }
  setTimeout(sundayNote, 1500);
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
        + L.map(function (t) { return '<div>TYPE OF MOBILE <b>' + esc(t.mob || '(blank)') + '</b> &middot; TYPE OF MATERIAL <b>' + esc(t.mat || '(blank)') + '</b> &middot; ' + t.items + ' item(s), ' + t.stock + ' in stock &middot; first seen ' + new Date(t.first).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
          + ' &middot; ' + (t.placed ? 'shown on: <b>' + esc(t.where) + '</b>' : '<span style="color:#f59e0b;font-weight:600">' + esc(t.where) + '</span>') + '</div>'; }).join('')
        + '<div style="margin-top:4px"><a href="' + new URL('uncategorized/', CAT_SRC).href + '" style="color:inherit;font-weight:600">Open Uncategorized</a> <span style="opacity:.75">to add it to a category.</span></div>';
      if (u) host.parentNode.insertBefore(d, host.nextSibling); else host.insertBefore(d, host.firstChild);
      document.getElementById('catNoteX').onclick = function () { L.forEach(function (t) { hid[t.mat + '|' + t.mob] = 1; }); try { localStorage.setItem('gwm_newcat_hide', JSON.stringify(hid)); } catch (e) {} d.remove(); };
    }).catch(function () {});
  }
  setTimeout(newCatNote, 1800);
})();
