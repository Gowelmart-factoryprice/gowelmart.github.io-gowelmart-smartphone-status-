/* GoWelMart stock site - Settings (saved in this browser only, nothing is sent anywhere) */
(function () {
  var KEY = 'gwm_settings', D = {
    theme: 'manual', accent: '', compact: 0, size: 'n', start: 'overview',
    lowSP: 5, lowFP: 10, lowACC: 10, basis: 'tot', unit: 'model', prio: [],
    rdP: ['HP', 'MP'], rdDays: 14, rdSales: 14, bigSold: 20,
    watch: [], notify: 0, auto: 0, hide: [], order: []
  };
  var S = {}; try { S = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { S = {}; }
  function get(k) { return S[k] === undefined ? D[k] : S[k]; }
  function set(k, v) { S[k] = v; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  var page = /\/overview\//.test(location.pathname) ? 'OV' : /\/featurephone\//.test(location.pathname) ? 'FP' : /\/accessories\//.test(location.pathname) ? 'ACC' : 'SP';
  window.GWS = { get: get, set: set, page: page, n: function (k, d) { var v = +get(k); return isFinite(v) && v >= 0 ? v : d; } };

  // ---- look (applied straight away, before the page draws) ----
  var root = document.documentElement;
  if (get('theme') === 'auto') { try { localStorage.setItem('gwm_theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); } catch (e) {} }
  else if (get('theme') === 'light' || get('theme') === 'dark') { try { localStorage.setItem('gwm_theme', get('theme')); } catch (e) {} }
  function applyLook() {
    var st = document.getElementById('gwsStyle') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'gwsStyle' }));
    var a = get('accent');
    st.textContent = (a ? ':root,:root[data-theme="dark"]{--brand:' + a + '}' : '') +
      '.gws-compact td,.gws-compact th{padding-top:3px!important;padding-bottom:3px!important}.gws-compact .panel{padding-top:10px;padding-bottom:10px}' +
      '#gwsBox{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:30px 10px}' +
      '#gwsBox .gw{background:var(--card,#fff);color:var(--ink,#111);border-radius:12px;max-width:560px;width:100%;padding:18px 20px;font-size:14px;box-shadow:0 10px 40px rgba(0,0,0,.3)}' +
      '#gwsBox h2{margin:0 0 6px;font-size:18px;display:flex;justify-content:space-between}#gwsBox h4{margin:16px 0 6px;font-size:13px;text-transform:uppercase;letter-spacing:.05em;color:var(--mut,#666)}' +
      '#gwsBox label{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:5px 0;border-bottom:1px solid var(--line,#eee)}' +
      '#gwsBox select,#gwsBox input[type=number],#gwsBox input[type=text]{padding:4px 6px;border:1px solid var(--line,#ccc);border-radius:6px;background:var(--soft,#fff);color:inherit;font:inherit}' +
      '#gwsBox input[type=number]{width:70px}#gwsBox .gwrow{display:flex;gap:8px;flex-wrap:wrap;align-items:center}#gwsBox .gwnote{font-size:12px;color:var(--mut,#666);margin:4px 0}' +
      '#gwsBox button{cursor:pointer;padding:5px 10px;border-radius:6px;border:1px solid var(--line,#ccc);background:var(--soft,#f5f5f5);color:inherit;font:inherit}' +
      '#gwsBox .gwp{display:flex;align-items:center;gap:6px;padding:4px 0;border-bottom:1px solid var(--line,#eee)}#gwsBox .gwp span{flex:1}' +
      '.gws-hidden{display:none!important}';
    root.classList.toggle('gws-compact', !!get('compact'));
    root.style.zoom = { s: '0.9', n: '', l: '1.12' }[get('size')] || '';
  }
  applyLook();

  // ---- Overview panels: hide / order ----
  function ovPanels() {
    return [].slice.call(document.querySelectorAll('.wrap > .panel')).filter(function (p) { return p.id !== 'syncPanel'; })
      .map(function (p) { var s = p.querySelector('h3 span'); return { el: p, k: !s ? '' : s.id === 'hpTitle' ? 'Availability (HP / MP / LP / All stock)' : s.textContent.trim() }; }).filter(function (x) { return x.k; });
  }
  function applyPanels() {
    if (page !== 'OV') return;
    var ps = ovPanels(), order = get('order'), hide = get('hide'); if (!ps.length) return;
    var parent = ps[0].el.parentNode, mark = document.createComment('gws');
    parent.insertBefore(mark, ps[0].el);
    var sorted = ps.slice().sort(function (a, b) {
      var ia = order.indexOf(a.k), ib = order.indexOf(b.k);
      return (ia < 0 ? 1e3 + ps.indexOf(a) : ia) - (ib < 0 ? 1e3 + ps.indexOf(b) : ib);
    });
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
  function numIn(k) { return '<input type="number" min="0" data-k="' + k + '" data-num="1" value="' + esc(get(k)) + '">'; }
  function chk(k, v, txt) { var on = get(k).indexOf(v) >= 0; return '<label style="border:0;display:inline-flex;padding:0 8px 0 0"><input type="checkbox" data-arr="' + k + '" value="' + v + '"' + (on ? ' checked' : '') + '> ' + txt + '</label>'; }
  function open() {
    var b = document.createElement('div'); b.id = 'gwsBox';
    var h = '<div class="gw"><h2><span>&#9881; Settings</span><button data-act="close">&#10005;</button></h2>' +
      '<div class="gwnote">Saved in this browser only (each phone / computer has its own). Nothing is sent anywhere.</div>' +
      '<h4>Display</h4>' +
      '<label>Theme ' + sel('theme', [['manual', 'Use the Dark / Light button'], ['light', 'Always light'], ['dark', 'Always dark'], ['auto', 'Follow my phone / computer']]) + '</label>' +
      '<label>Accent colour <span class="gwrow"><input type="color" data-k="accent" value="' + (get('accent') || '#0f766e') + '"><button data-act="accent0">Default</button></span></label>' +
      '<label>Compact rows (more on screen) <input type="checkbox" data-k="compact"' + (get('compact') ? ' checked' : '') + '></label>' +
      '<label>Text size ' + sel('size', [['s', 'Small'], ['n', 'Normal'], ['l', 'Large']]) + '</label>' +
      '<label>Start page (opening the site) ' + sel('start', [['overview', 'Overview'], ['sp', 'Smartphones'], ['fp', 'Feature phones'], ['acc', 'Accessories']]) + '</label>' +
      '<h4>Stock rules</h4>' +
      '<label>Low stock limit - Smartphones ' + numIn('lowSP') + '</label>' +
      '<label>Low stock limit - Feature phones ' + numIn('lowFP') + '</label>' +
      '<label>Low stock limit - Accessories ' + numIn('lowACC') + '</label>' +
      '<label>Overview: "Available means" ' + sel('basis', [['tot', 'In hand'], ['free', 'Free to sell']]) + '</label>' +
      '<label>Overview: "Count by" ' + sel('unit', [['model', 'Models'], ['item', 'Item codes']]) + '</label>' +
      '<label>Priority filter at start <span>' + chk('prio', 'HP', 'HP') + chk('prio', 'MP', 'MP') + chk('prio', 'LP', 'LP') + '</span></label>' +
      '<div class="gwnote">None ticked = all priorities. Feature phones / Accessories can combine; Overview uses it when one is ticked.</div>' +
      '<label>Reorder list: priorities <span>' + chk('rdP', 'HP', 'HP') + chk('rdP', 'MP', 'MP') + chk('rdP', 'LP', 'LP') + '</span></label>' +
      '<label>Reorder list: days of stock to cover ' + sel('rdDays', [[7, '7 days'], [14, '14 days'], [30, '30 days']]) + '</label>' +
      '<label>Reorder list: sales speed from the last ' + sel('rdSales', [[7, '7 days'], [14, '14 days'], [30, '30 days']]) + '</label>' +
      '<h4>Alerts</h4>' +
      '<label>Highlight models that sold this many or more today (Overview) ' + numIn('bigSold') + '</label>' +
      '<label>Notify me when a watchlist model runs out / comes back <input type="checkbox" data-k="notify"' + (get('notify') ? ' checked' : '') + '></label>' +
      '<div class="gwnote">Works while the Overview is open in this browser. Add models in the "My watchlist" panel on the Overview.</div>' +
      '<h4>Tools</h4>' +
      '<label>Refresh the data by itself ' + sel('auto', [[0, 'Off'], [15, 'Every 15 min'], [30, 'Every 30 min'], [60, 'Every 60 min']]) + '</label>';
    if (page === 'OV') {
      var ps = ovPanels(), hide = get('hide');
      h += '<h4>Overview panels (tick = show, arrows = order)</h4>' + ps.map(function (x, i) {
        return '<div class="gwp"><input type="checkbox" data-panel="' + esc(x.k) + '"' + (hide.indexOf(x.k) < 0 ? ' checked' : '') + '><span>' + esc(x.k) + '</span><button data-up="' + i + '">&#8593;</button><button data-dn="' + i + '">&#8595;</button></div>';
      }).join('');
    }
    h += '<div class="gwrow" style="margin-top:16px;justify-content:space-between"><button data-act="reset">Reset all settings</button><button data-act="apply" style="background:var(--brand,#0f766e);color:#fff;border-color:transparent">Save &amp; apply</button></div></div>';
    b.innerHTML = h; document.body.appendChild(b);
    b.addEventListener('click', function (e) {
      var t = e.target, act = t.getAttribute('data-act');
      if (t === b || act === 'close') return b.remove();
      if (act === 'accent0') { set('accent', ''); b.querySelector('[data-k=accent]').value = '#0f766e'; b.querySelector('[data-k=accent]').dataset.def = '1'; return; }
      if (act === 'reset') { if (confirm('Reset all settings (watchlist included) on this device?')) { try { localStorage.removeItem(KEY); } catch (x) {} location.reload(); } return; }
      if (t.hasAttribute('data-up') || t.hasAttribute('data-dn')) {
        var row = t.closest('.gwp');
        if (t.hasAttribute('data-up') && row.previousElementSibling && row.previousElementSibling.classList.contains('gwp')) row.parentNode.insertBefore(row, row.previousElementSibling);
        else if (t.hasAttribute('data-dn') && row.nextElementSibling && row.nextElementSibling.classList.contains('gwp')) row.parentNode.insertBefore(row.nextElementSibling, row);
        return;
      }
      if (act === 'apply') {
        [].forEach.call(b.querySelectorAll('[data-k]'), function (el) {
          var k = el.getAttribute('data-k');
          if (el.type === 'checkbox') set(k, el.checked ? 1 : 0);
          else if (k === 'accent') { if (!el.dataset.def && el.value.toLowerCase() !== '#0f766e') set(k, el.value); else if (el.value.toLowerCase() === '#0f766e') set(k, ''); }
          else if (el.dataset.num) { var v = Math.max(0, Math.round(+el.value || 0)); set(k, v); }
          else set(k, /^(rdDays|rdSales|auto)$/.test(k) ? +el.value : el.value);
        });
        ['prio', 'rdP'].forEach(function (k) { set(k, [].slice.call(b.querySelectorAll('[data-arr=' + k + ']:checked')).map(function (x) { return x.value; })); });
        var hide = [].slice.call(b.querySelectorAll('[data-panel]')).filter(function (x) { return !x.checked; }).map(function (x) { return x.getAttribute('data-panel'); });
        if (page === 'OV') { set('hide', hide); set('order', [].slice.call(b.querySelectorAll('[data-panel]')).map(function (x) { return x.getAttribute('data-panel'); })); }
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
    applyPanels(); autoRefresh();
  });
})();
