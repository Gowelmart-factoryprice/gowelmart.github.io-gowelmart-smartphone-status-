/* GoWelMart stock site - menu style: Side (panel on the left, the default) or Top (slim header with the menu in rows). The "Menu style" button has two choices:
   use now = this visit only (sessionStorage gwm_menu_now), default = what the site opens with on this browser (gwm_settings.menu; Side until changed).
   Both work straight away, without a reload. The same menu links are moved, never copied,
   so counts, new categories and the lit page work the same in both styles. */
(function () {
  var KEY = 'gwm_settings', H = document.documentElement, FR = false, IN = false; try { IN = window.top !== window && window.name === 'gwfs' && !!parent.GWFS; FR = window.top !== window && !IN; }   // IN = the page shown over the first one in full screen (below)
  catch (e) { FR = true; }
  if (FR || /[?&](mini|manual|embed)=1/.test(location.search)) return;   // boxes inside other pages have no menu
  function read() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function save(k, v) { if (window.GWS) return window.GWS.set(k, v); var s = read(); s[k] = v; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function def() { return read().menu === 'top' ? 'top' : 'side'; }   // Side is the factory default
  function now() { try { var n = sessionStorage.getItem('gwm_menu_now'); return n === 'top' || n === 'side' ? n : ''; } catch (e) { return ''; } }
  function side() { return (now() || def()) === 'side'; }
  (function () { var s = read(); if (s.mv) return; delete s.menu; s.mv = 1; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} })();   // everyone starts on Side once; a choice made after that stays
  function $(q, r) { return (r || document).querySelector(q); }
  function all(q, r) { return [].slice.call((r || document).querySelectorAll(q)); }
  var narrow = window.matchMedia('(max-width:900px)');

  // ---- the site as an app (PC and phone): only a manifest, nothing is stored for offline, so the numbers are as fresh as in the browser. The purchase phone page qc/ is an app of its own ----
  var ME = document.currentScript && document.currentScript.src, APP = window.matchMedia('(display-mode: standalone)').matches, INS = null;
  try { if (IN) APP = parent.GWFS.app; else if (APP) sessionStorage.setItem('gwm_app', '1'); else if (window.matchMedia('(display-mode: fullscreen)').matches) APP = !!sessionStorage.getItem('gwm_app'); } catch (e) {}   // in full screen the browser no longer says that this is the app
  (function () {
    if (!ME) return; var l = document.createElement('link'); l.rel = 'manifest'; l.href = new URL('app.webmanifest', ME).href; document.head.appendChild(l);
    if (APP) { var m = document.createElement('meta'), t = function () { m.content = H.getAttribute('data-theme') === 'dark' ? '#0b1220' : '#ffffff'; }; m.name = 'theme-color'; t(); document.head.appendChild(m); if (window.MutationObserver) new MutationObserver(t).observe(H, { attributes: true, attributeFilter: ['data-theme'] }); }
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); INS = e; });
    window.addEventListener('appinstalled', function () { INS = null; });
  })();
  // one button beside Settings: "Install as app" in the browser (its own question, else the steps for this browser: lib/install.js), "Reload page" inside the app (it has no address bar)
  function hasIns() { return IN ? parent.GWFS.ins() : INS; }
  function takeIns() { if (IN) return parent.GWFS.take(); var p = INS; INS = null; return p; }
  function appItem(f) {
    if (!ME || !f) return; fsItem(f); var a = document.getElementById('gwApp'), m = $('#gwFs', f) || $('.gws-ms', f); if (m && m.parentNode !== f) m = null;
    if (a) { if (a.parentNode !== f || m && a.nextSibling !== m) f.insertBefore(a, m); return; }
    a = document.createElement('button'); a.type = 'button'; a.id = 'gwApp'; a.className = 'topbtn'; a.textContent = a.title = APP ? 'Reload page' : 'Install as app'; a.style.setProperty('--gi', mask(APP ? 'reorder' : 'down')); f.insertBefore(a, m);
    a.onclick = function (e) {
      e.preventDefault(); if (APP) return location.reload(); if (hasIns()) return takeIns().prompt();
      var go = function () { window.GWInstall({ ev: hasIns, take: takeIns, name: 'GoWelMart Stock reports', icon: new URL('lib/app-192.png', ME).href, link: new URL('./', ME).href }); }; if (window.GWInstall) return go();
      var j = document.createElement('script'); j.src = new URL('lib/install.js?v=4', ME).href; j.onload = go; j.onerror = function () { j.remove(); alert('No internet. Try again in a moment.'); }; document.head.appendChild(j);
    };
  }

  // ---- Full screen (PC): the same as F11 with one click ----
  // A browser ends a page's full screen as soon as another page opens. So while it is on, the first page stays and the next ones open in a frame over it (name gwfs, treated like a page of its own everywhere);
  // each is shown only once it is drawn, so nothing flashes. The address, the title and Back follow the open page. After full screen the next click opens a normal page again.
  // Needs the Navigation API (every current browser); without it the button still works, but full screen ends with the page.
  var NV = window.navigation, BASE = ME && new URL('./', ME).pathname, KEEP = null;
  function ours(u) { u = new URL(u); return u.origin === location.origin && u.pathname.indexOf(BASE) === 0 && !/^qc\//.test(u.pathname.slice(BASE.length)) && /\/(index\.html)?$/.test(u.pathname); }
  if (IN) window.GWFS = { mark: function () { fsMark(); }, keep: function () { if (KEEP) KEEP(); } };
  else (function () {
    var f = null, nx = null, id = 0, pass = false, title = '', path = function () { return location.pathname + location.search; }, home = path();
    var full = function () { return !!document.fullscreenElement; }, win = function () { return f ? f.contentWindow : window; };
    var G = window.GWFS = { app: APP, full: full, ins: function () { return INS; }, take: function () { return takeIns(); }, mark: function () { fsMark(); }, keep: function () { if (KEEP) KEEP(); },
      toggle: function () { var p = full() ? document.exitFullscreen() : H.requestFullscreen({ navigationUI: 'hide' }); if (p && p.catch) p.catch(function () {}); },
      go: function (u, rep) { if (full()) return load(u, rep ? 'replace' : 'push'); if (u.split('#')[0] === location.href.split('#')[0]) { if (u !== location.href) history.replaceState(history.state, '', u); location.reload(); } else if (rep) location.replace(u); else location.href = u; },
      ready: function (w) { if (nx && nx.contentWindow === w) show(); else G.moved(w); },
      moved: function (w) { if (!f || f.contentWindow !== w) return; history.replaceState({ gwfs: id }, '', w.location.href); document.title = w.document.title; } };
    function load(u, how) {
      if (nx) nx.remove(); try { win().GWFS.keep(); } catch (e) {}
      var n = nx = document.createElement('iframe'); n.name = 'gwfs'; n.title = 'Open page'; n.gwHow = how; n.src = u;
      n.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;margin:0;z-index:2147483000;opacity:0;pointer-events:none;visibility:visible';
      n.onload = function () { if (nx !== n) return; var ok = false; try { ok = !!n.contentWindow.GWFS; } catch (e) {} if (ok) return show(); nx = null; n.remove(); pass = true; location.href = u; };   // no internet or no such page: the browser shows it its own way
      document.body.appendChild(n);
    }
    function show() {
      var old = f, w; if (!f) title = document.title; f = nx; nx = null; w = f.contentWindow; id = Date.now();
      f.style.opacity = f.style.pointerEvents = ''; H.classList.add('gwfson'); history[f.gwHow === 'push' ? 'pushState' : 'replaceState']({ gwfs: id }, '', w.location.href); document.title = w.document.title; w.focus();
      if (old) { old.style.pointerEvents = 'none'; requestAnimationFrame(function () { requestAnimationFrame(function () { old.remove(); }); }); }
    }
    function home0() { if (nx) nx.remove(); nx = null; if (!f) return; f.remove(); f = null; H.classList.remove('gwfson'); document.title = title; apply(); window.focus(); }   // Back to the first page
    try { if (history.state && history.state.gwfs) history.replaceState(null, ''); } catch (e) {}
    window.addEventListener('popstate', function (e) {
      var s = history.state, k = s && s.gwfs; if (f && k === id) return e.stopImmediatePropagation(); if (!k && path() === home) { if (f || nx) { e.stopImmediatePropagation(); home0(); } return; }
      e.stopImmediatePropagation(); if (full()) load(location.href, 'replace'); else location.reload(); }, true);
    window.addEventListener('hashchange', function (e) { if (f) e.stopImmediatePropagation(); }, true);
    document.addEventListener('fullscreenchange', function () { fsMark(); try { if (f) f.contentWindow.GWFS.mark(); } catch (e) {} });
    if (NV) NV.addEventListener('currententrychange', function (e) { if (!f && e.navigationType === 'replace') home = path(); });
    if (NV) NV.addEventListener('navigate', function (e) {
      if (pass || !full() || !leaves(e) || !ours(e.destination.url)) return; e.preventDefault();
      if (e.navigationType === 'reload') { if (f) f.contentWindow.location.reload(); else load(location.href, 'replace'); } else G.go(e.destination.url, e.navigationType === 'replace'); });
  })();
  function leaves(e) { return e.cancelable && !e.hashChange && !e.destination.sameDocument && e.downloadRequest == null && !e.formData && e.navigationType !== 'traverse'; }
  if (IN && NV) {
    NV.addEventListener('navigate', function (e) {
      if (!leaves(e)) return; var u = e.destination.url, P = parent; if (e.navigationType === 'reload' && P.GWFS.full()) return;
      e.preventDefault(); if (ours(u)) P.GWFS.go(u, e.navigationType === 'replace'); else P.location.href = u; });
    NV.addEventListener('currententrychange', function () { parent.GWFS.moved(window); });
  }
  if (IN) document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { requestAnimationFrame(function () { parent.GWFS.ready(window); }); }, 0); });
  function fsMark() {   // lit while full screen is on; after F11 itself it is hidden, because only F11 ends that
    var b = document.getElementById('gwFs'); if (!b) return; var on = (IN ? parent : window).GWFS.full(); if (!b.textContent) b.textContent = 'Full screen'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.title = on ? 'Exit full screen (or press Esc)' : 'Full screen, like F11';
    b.style.setProperty('--gi', mask(on ? 'unfull' : 'full')); b.hidden = !on && window.matchMedia('(display-mode: fullscreen)').matches;
  }
  function fsItem(f) {
    if (!(IN ? parent.document : document).fullscreenEnabled) return; var b = document.getElementById('gwFs'), m = $('.gws-ms', f); if (m && m.parentNode !== f) m = null;
    if (b) { if (b.parentNode !== f || m && b.nextSibling !== m) f.insertBefore(b, m); return; }
    b = document.createElement('button'); b.type = 'button'; b.id = 'gwFs'; b.className = 'topbtn'; b.onclick = function () { (IN ? parent : window).GWFS.toggle(); }; H.classList.add('gwfsok'); f.insertBefore(b, m); fsMark();
    var q = window.matchMedia('(display-mode: fullscreen)'); if (q.addEventListener) q.addEventListener('change', fsMark);
  }

  // ---- icons (drawn as masks, so they take the text colour) ----
  var P = {
    overview: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z', sales: 'M4 20V10M10 20V4M16 20v-7M22 20H2', salesprv: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4', purchaseprv: 'M3 7h11v10H3zM14 10h4l3 3v4h-7M7 17v3M17 17v3', analysis: 'M3 17l6-6 4 4 8-9M15 6h6v6', summary: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
    search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5', reorder: 'M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5', buy: 'M2 3h3l2.6 12.4h11L21 7H6M9 20h.01M18 20h.01', opening: 'M3 13v7h18v-7M7 13h10M12 3v7M8.5 6.5h7', moves: 'M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4', watchlist: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z',
    simple: 'M4 3h16v18H4zM8 8h8M8 12h8M8 16h5', itemlist: 'M4 4h16v16H4zM4 9h16M10 9v11', unbilled: 'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6', uncategorized: 'M3 3h8l10 10-8 8L3 11zM7.5 7.5h.01', emi: 'M12 16V4M6 10l6-6 6 6M4 20h16', mm: 'M12 3l10 18H2zM12 10v5M12 18h.01', sf: 'M4 12l5 5L20 6', returns: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
    sp: 'M7 2h10v20H7zM11 18h2', featurephone: 'M7 2h10v20H7zM7 11h10M10 15h.01M14 15h.01M10 18h.01M14 18h.01', accessories: 'M4 15v-3a8 8 0 0 1 16 0v3M4 14h4v7H4zM16 14h4v7h-4z', factoryprice: 'M8.54 10.57H5.8V22.98H1.78V10.57H0V7.32H1.78V6.53Q1.78 3.65 3.42 2.29Q5.06 0.94 8.37 1.02V4.36Q6.93 4.33 6.36 4.84Q5.8 5.35 5.8 6.67V7.32H8.54ZM16.88 15.41H13.57V22.98H9.61V3.25H16.88Q19.17 3.25 20.78 4.04Q22.39 4.84 23.19 6.22Q24 7.61 24 9.36Q24 10.94 23.25 12.33Q22.5 13.71 20.9 14.56Q19.31 15.41 16.88 15.41ZM19.93 9.36Q19.93 6.48 16.71 6.48H13.57V12.21H16.71Q18.35 12.21 19.14 11.47Q19.93 10.72 19.93 9.36Z', fpstock: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10', electronics: 'M2 5h20v12H2zM8 21h8', eol: 'M3 4h18v4H3zM5 8v13h14V8M10 12h4', others: 'M5 12h.01M12 12h.01M19 12h.01M3 5h18v14H3z', category: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4', set: 'M4 6h10M18 6h2M4 12h2M10 12h10M4 18h8M16 18h4M16 4v4M8 10v4M14 16v4', menu: 'M3 4h18v16H3zM9 4v16', topbar: 'M3 4h18v16H3zM3 9h18', theme: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z', width: 'M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4', font: 'M4 20L10 5l6 15M6.2 15h7.6M17 20l2.5-7 2.5 7', desk: 'M2 4h20v12H2zM8 20h8',
    full: 'M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5', unfull: 'M3 8h5V3M21 8h-5V3M3 16h5v5M21 16h-5v5', down: 'M12 4v11M7 11l5 5 5-5M4 20h16', sync: 'M12 7v5l3 2M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5', tosheet: 'M4 4h16v16H4zM4 10h16M10 10v10', perday: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M9 17v-3M12 17v-4M15 17v-2', pencil: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2'
  };
  function mask(k) { return "url(\"data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" ' + (k === 'factoryprice' ? 'fill="#000" stroke="none"' : 'fill="none" stroke="#000"') + ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + P[k] + '"/></svg>') + "\")"; }
  function keyOf(a) {
    if (a.id === 'mmBtn' || /#mm$/.test(a.getAttribute('href') || '')) return 'mm'; if (a.id === 'sfBtn' || /#sf$/.test(a.getAttribute('href') || '')) return 'sf';
    var c = a.getAttribute('data-c'); if (c !== null) return c === '' ? 'sp' : P[c] ? c : 'category';
    var h = a.getAttribute('href') || ''; if (/\?sp$/.test(h)) return 'sp'; if (!h && /EMI/.test(a.textContent)) return 'emi';
    var m = h.split('?')[0].match(/([a-z]+)\/$/); return m && P[m[1]] ? m[1] : 'category';
  }

  // Side style on a PC screen where one line is too short: page name + last sync, then the buttons under them
  function two(w, X) { return '@media (min-width:901px) and (max-width:' + w + 'px){' + X + '.top>.wrap{gap:10px 8px}' + X + '.topbar-row{flex:1 1 calc(100% - 440px)}' + X + '.topbar-actions{display:contents}' + X + '.topbar-actions>*,' + X + '.gwmw>*{order:3}' + X + '.topbar-actions>#updatedAt{order:1;margin:0 6px 0 0}' + X + '.topbar-actions>#topSync{order:2}' + X + '.topbar-actions::before{content:"";order:3;flex:1 0 100%;height:0;margin-top:-10px}}'; }
  // ---- look ----
  var S = 'html.gwside ', M = 'html.gwm ', T = 'html.gwtop ', A = S + '#gwSide', L = 'html.gwside.gwlp #gwSide',
    // Top style: logo and page name with the look buttons, the menu in labelled rows, then the same light toolbar as the Side style
    TOP = T + '.top{padding:0;text-align:left;border-bottom:1px solid var(--line,#e5e7eb)}' + T + '.top>.wrap{max-width:none!important;padding:0!important}' +
      T + '.topbar-row{display:block;padding:12px 28px 14px}' + T + '.topbar-brand,' + T + '.top.gwemi{display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-rows:auto auto;gap:0 14px;align-items:center;text-align:left}' + T + '.top.gwemi{padding:12px 28px 14px}' +
      T + '.topbar-logo,' + T + '.top .lg{grid-row:1/3;width:66px;height:43px;padding:0;border-radius:9px;overflow:hidden;display:flex;align-items:center;justify-content:center;background:#fff}' + T + '.topbar-logo img,' + T + '.top .lg img{height:66px;width:auto;max-width:none;flex:none}' +
      T + '.top h1{grid-column:2;grid-row:1;align-self:end;margin:0;font-size:18px;line-height:1.25;letter-spacing:.02em}' + T + '.top .ver,' + T + '.top.gwemi>p{grid-column:2;grid-row:2;align-self:start;margin:2px 0 0;color:#94a3b8;font-size:12.5px;opacity:1}' +
      T + '.gwtl,' + T + '.gwemib{grid-column:3;grid-row:1/3;margin:0;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:2px}' +
      T + '.gwtl .topbtn,' + T + '.gwemib .topbtn{display:flex;align-items:center;gap:7px;margin:0;background:none;border:0;border-radius:8px;color:#cbd5e1;font-family:inherit;font-size:12.5px;font-weight:500;padding:7px 10px;text-transform:none;letter-spacing:0;box-shadow:none;cursor:pointer;white-space:nowrap}' + T + '.gwtl .topbtn:hover{background:rgba(148,163,184,.16);color:#fff}' + T + '#gwsMenuBtn{background:rgba(148,163,184,.16)!important;color:#fff!important;font-weight:600!important}' +
      T + '.navgrp{grid-column:1/-1;display:flex;flex-direction:row;flex-wrap:wrap;align-items:flex-start;gap:8px 30px;max-width:none;margin-top:12px;padding-top:9px;border-top:1px solid rgba(148,163,184,.18)}' + T + '.navsecs{display:contents}' + T + '.navsec{display:flex;flex-direction:column;align-items:flex-start;max-width:100%;order:1}' + T + '.navsec.gwstk{order:3}' + T + '.navsecs .navsec:nth-child(3){order:2}' + T + '.navsecs .navsec:nth-child(2){order:4}' +
      T + '.navgrp .navlbl,' + T + '.navgrp .navlbl.navcat{margin:0;padding:0 0 2px 9px;font-size:10.5px;font-weight:700;letter-spacing:.07em;color:#94a3b8;background:none;border:0;border-radius:0}' + T + '.navgrp .navlbl.navcat{color:#7dd3fc}' +
      T + '.navgrp .catsw,' + T + '.navgrp .catsw.catmain,' + T + '#catSw .catsw{display:flex;flex-wrap:wrap;justify-content:flex-start;gap:2px;margin:0;padding:0;background:none;border:0;border-radius:0;box-shadow:none}' +
      T + '.navgrp .catsw a,' + T + '.navgrp .catsw.catmain a{display:flex;align-items:center;gap:7px;position:relative;font-size:13px;font-weight:500;line-height:1.3;color:#cbd5e1;padding:6px 9px;border-radius:8px;white-space:nowrap}' +
      T + '.navgrp .catsw a:hover{background:rgba(148,163,184,.13);color:#fff}' + T + '.navgrp .catsw a.on,' + T + '.navgrp .catsw.catmain a.on{background:rgba(20,184,166,.24);color:#fff;font-weight:700}' + T + '.navgrp .catsw a.on::before{opacity:1;background:#2dd4bf}' + T + '.navgrp .catsw a.on::after{content:"";position:absolute;left:9px;right:9px;bottom:0;height:2px;border-radius:2px;background:#2dd4bf}' + T + '.navgrp .catsw a b{font-size:11.5px;color:#fcd34d}' +
      T + '.navgrp .catsw a::before,' + T + '.gwtl .topbtn::before,' + T + '.gwemib .topbtn::before{content:"";flex:none;width:15px;height:15px;background:currentColor;opacity:.75;-webkit-mask:var(--gi) center/contain no-repeat;mask:var(--gi) center/contain no-repeat}' + T + '.gwem{display:none}' + T + '.top a:focus-visible,' + T + '.gwtl button:focus-visible{outline:2px solid #2dd4bf;outline-offset:-2px}' +
      T + '.topbar-actions{width:auto;box-sizing:border-box;margin:0;padding:10px 28px;justify-content:flex-end;background:linear-gradient(100deg,rgba(20,184,166,.1),rgba(14,165,233,.05) 42%,rgba(14,165,233,0) 75%),var(--card,#fff);color:var(--ink,#111)}' + T + '.topbar-actions #updatedAt{margin-right:auto}' + T + '#gwsFontMenu{right:0}' +
      '@media (min-width:901px) and (max-width:1600px){' + T + '.navgrp{gap:8px 16px}' + T + '.navgrp .catsw a,' + T + '.navgrp .catsw.catmain a{font-size:12.5px;padding:6px 6px;gap:5px}' + T + '.navgrp .navlbl,' + T + '.navgrp .navlbl.navcat{padding-left:6px}' + T + '.navgrp .catsw a::before{width:14px;height:14px}}' +
      '@media (max-width:900px){' + T + '.topbar-row,' + T + '.top.gwemi{padding:12px 12px 12px}' + T + '.gwtl,' + T + '.gwemib{grid-column:1/-1;grid-row:3;justify-content:flex-start;margin:8px 0 0 -8px}' + T + '.navgrp{display:block}' + T + '.navsecs{display:block}' + T + '.navgrp .navsec{margin-bottom:8px;align-items:stretch}' + T + '.navgrp .catsw,' + T + '.navgrp .catsw.catmain,' + T + '#catSw .catsw{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin-right:-12px;padding-right:28px;-webkit-mask-image:linear-gradient(90deg,#000 88%,transparent);mask-image:linear-gradient(90deg,#000 88%,transparent)}' + T + '.navgrp .navlbl,' + T + '.navgrp .navlbl.navcat{padding-left:6px}' + T + '.navgrp .catsw a,' + T + '.navgrp .catsw.catmain a{padding:7px 7px;gap:6px}' + T + '.topbar-actions{padding:9px 12px;justify-content:flex-start}' + T + '.topbar-actions #updatedAt{margin-right:4px}' + T + '#gwsFontMenu{right:auto!important;left:0}}',
  css =
    '.gws-ms{position:relative;display:inline-block}#gwsMenuPop{display:none;position:absolute;z-index:9998;top:calc(100% + 6px);right:0;width:264px;box-sizing:border-box;padding:7px;border-radius:14px;background:var(--card,#fff);color:var(--ink,#111);border:1px solid var(--line,#e5e7eb);box-shadow:0 14px 40px rgba(2,6,23,.32);text-align:left;font-size:13px;line-height:1.4}#gwsMenuPop.open{display:block}' +
    '#gwsMenuPop .gwmr{display:flex;align-items:center;gap:6px;border-radius:10px;padding:3px}#gwsMenuPop .gwmr+.gwmr{margin-top:4px}#gwsMenuPop .gwmr.on{background:rgba(20,184,166,.14)}#gwsMenuPop button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;border-radius:8px;margin:0}' +
    '#gwsMenuPop [data-use]{flex:1;display:flex;align-items:center;gap:9px;padding:9px;font-size:13.5px;font-weight:600;text-align:left}#gwsMenuPop [data-use]::before{content:"";width:18px;height:18px;background:currentColor;opacity:.7;-webkit-mask:var(--gi) center/contain no-repeat;mask:var(--gi) center/contain no-repeat}#gwsMenuPop .on [data-use]::before{background:#14b8a6;opacity:1}#gwsMenuPop .on [data-use]::after{content:"\\2713";color:#14b8a6;font-weight:800}#gwsMenuPop .gwmr:not(.on) [data-use]:hover{background:var(--soft,#f3f4f6)}' +
    '#gwsMenuPop [data-def]{flex:none;font-size:12px;font-weight:600;color:var(--brand,#0f766e);padding:7px 9px;white-space:nowrap}#gwsMenuPop [data-def]:hover{text-decoration:underline}#gwsMenuPop [data-def]:disabled{cursor:default;text-decoration:none;color:var(--mut,#6b7280);background:var(--soft,#f3f4f6);border:1px solid var(--line,#e5e7eb);border-radius:999px;padding:3px 10px;font-size:11.5px;margin-right:4px}#gwsMenuPop button:focus-visible{outline:2px solid #14b8a6}' +
    A + ' #gwsMenuPop{top:auto;bottom:calc(100% + 6px);right:auto;left:0}@media (max-width:900px){html.gwtop #gwsMenuPop{right:auto;left:0}html.gwtop .gwtl #gwsMenuPop{left:-60px}}' +
    // the Factory Price name in the letters of its own logo (Poppins SemiBold, SIL Open Font License, only these letters, with the logo's small f and dotted a)
    '@font-face{font-family:GWFP;font-weight:100 900;src:url(data:font/woff2;base64,d09GMgABAAAAAAPYAAwAAAAABogAAAOJAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGyAcMAZgAIE4CoV0hHQBNgIkAzALGgAEIAV2ByAbGwVRlA/KEogfBzkZrylxaW/KzdTUYi1qigz/lfApHv65H3Xf+38igyq1koqnjeb4AI2NcC3QLsi2Vs33W2soY8bqZAVtMMBIzGKtYL3O2Ljrz3v/ft8z/8MB5v9yemdr0vmRncKmjZNuV9RZ71tAk7Is0bb2onxM4IQC6gWkqRvjoheB0aO9qQV4UoFa/TxgWztFFcBECf+XAgK1pkQgJN12N22jMTwASf3ksEVlcZVVKPIWAnDYiDMxUQS6ymCIF+2fshx4ZNhE6fLviJtyIGVAQE7kfQwjkSjQjhClSbrHuORiSsOyqbDy8cpUqCZp0abLgGFqE/9FCDOyuC+0Jx575EH+33TDFUccdsgBu+20w5afmKhXiNUSVm91N6AZ8JZYLQUlA6RCyKH1+4e40tzE1srM1cnYxoy0Mje3NVnUaiHEIWW+VqcD2q+YAiFAPWt14RgiIXZOC9fo9ZhiMAhrtFowL/PRWqqklHQgKh/ZIe/B/Du45sNPgwGt1QnwwAe4RqfUpBJpJ88sOpkdTlmKuqUD4hF96/XqgDgkIIZe7RDAi3ugvx+wxecFElK6eZ15rRYavsDcKv1pQIAtwSGFQC0+fxqlLGzR+yCAwNg4rG1A1bXZp+OkwVRxxGzdHax0KDFJynh5o45qHx54OwDcYzLqoq9z60PWl55ooMeww7m0RqiglWGmezIw2z8oLyYmqIAODAhU3YO82NimPAI+/30t/P0tfP3dgFc3Mz/F8h0r2h3qdl5dFZLGiDzHiGmCc+FOh+qVXe38FMvMiyAXT9xemK9KKPGidzpyK9tb+FmWVQSRUWaYMm5alTNduimQKsxKjGMzxgB9Q7q54WamnOnWLjeq8VEvOdJRAu09G2u2V052yLoQ8Mlkjs1TBKFAUViedwUK/S9FioYt9Z+g/QLz47myirQ0voLjSirSwOclMTppqz9NpxfbrQtZJ4J/N+rdTnllj1ZdPodomV69fvW0DMRgezlq+5jt7779GzSbNDQgUEbl64f+mHPLtK8mRfEB3tyffoT3R6+yUP9+5VVhBaiSIDiEfp4QICqnwMTi+viCO/ICIwxHsuaCun5HVLMPBwk5yye22Y5lerIeJVBvFgFChIUJY6KsKVRDpdSoWnFwhYNcldjDvbhNhxG9JMM6/RRqg2QpIkWStRjWZZCaLIKsS68IfFiHSBxWEQL4f70FAQAA) format("woff2")}.navgrp a[data-gi=factoryprice]{font-family:GWFP,Inter,sans-serif;letter-spacing:0}gw-fp{font-family:GWFP,Inter,sans-serif;letter-spacing:0;line-height:1;pointer-events:none}' +
    '.navgrp a,.topbtn{--gi:linear-gradient(transparent,transparent)}' +
    '#gwSide,#gwVeil,#gwBurger{display:none}' +
    S + '.top .navgrp{display:none}' +   // before it is moved
    M + '.topbar-actions #themeBtn{display:none}' +   // it moves beside the menu; not shown in the toolbar first
    '@media (min-width:901px){html.gwside:not(.gwbuilt) body::before{content:"";position:fixed;left:0;top:0;bottom:0;width:252px;z-index:45;background:var(--topbar,#0f172a)}html.gwside.gwthin:not(.gwbuilt) body::before{width:64px}html.gwside.gwlp:not(.gwbuilt) body::before{background:#fff}}' +   // the panel's place in the panel's own colour until its links are read
    S + 'body{padding-left:252px}' + 'html.gwside.gwthin body{padding-left:64px}' +
    A + '{display:flex;flex-direction:column;position:fixed;left:0;top:0;bottom:0;width:252px;box-sizing:border-box;z-index:45;background:var(--topbar,#0f172a);color:#e2e8f0;border-right:1px solid rgba(148,163,184,.16);text-align:left}' +
    A + ' .gwsh{display:flex;align-items:center;gap:10px;padding:14px 12px 12px 14px;flex:none}' + A + ' .gwsh a{flex:none;width:54px;height:35px;border-radius:8px;overflow:hidden;display:flex;align-items:center;justify-content:center;background:#fff}' + A + ' .gwsh img{height:54px;width:auto;max-width:none;flex:none;display:block}' +
    A + ' .gwsh div{flex:1;min-width:0;font-size:14px;font-weight:700;line-height:1.25;color:#fff}' + A + ' .gwsh i{display:block;font-style:normal;font-weight:500;font-size:11.5px;color:#94a3b8}' +
    A + ' .gwcol{flex:none;width:28px;height:28px;border-radius:8px;border:0;background:transparent;color:#94a3b8;font:700 17px/1 sans-serif;cursor:pointer;padding:0}' + A + ' .gwcol:hover{background:rgba(148,163,184,.16);color:#fff}' +
    A + ' .gwsb{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;padding:0 10px 10px;scrollbar-width:thin;scrollbar-color:rgba(148,163,184,.35) transparent}' +
    A + ' .navgrp{display:flex;flex-direction:column;align-items:stretch;max-width:none}' + A + ' .navsecs{display:contents}' + A + ' .navsec{display:flex;flex-direction:column;align-items:stretch;order:3}' + A + ' .navsecs .navsec:first-child{order:1}' + A + ' .navsec.gwstk{order:2}' +
    A + ' .navlbl,' + A + ' .navlbl.navcat{margin:10px 0 2px;padding:5px 8px;font-size:10.5px;font-weight:700;letter-spacing:.07em;color:#94a3b8;background:none;border:0;border-radius:7px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;user-select:none}' + A + ' .navlbl:hover{color:#e2e8f0}' + A + ' .navlbl.navcat{color:#7dd3fc}' +
    A + ' .navlbl::after{content:"";width:6px;height:6px;border:solid currentColor;border-width:0 1.8px 1.8px 0;transform:rotate(45deg);opacity:.7;margin:0 3px 3px 0}' + A + ' .navlbl.gwf::after{transform:rotate(-45deg);margin-bottom:0}' + A + ' .navlbl.gwf+.catsw a:not(.on){display:none}' +
    A + ' .catsw,' + A + ' .catsw.catmain{display:flex;flex-direction:column;flex-wrap:nowrap;justify-content:flex-start;align-items:stretch;gap:1px;margin:0;padding:0;background:none;border:0;border-radius:0;box-shadow:none;max-width:none}' +
    A + ' .catsw a,' + A + ' .catsw.catmain a{display:flex;align-items:center;gap:10px;position:relative;font-size:13.5px;font-weight:500;line-height:1.3;color:#cbd5e1;padding:6px 10px;border-radius:8px;text-decoration:none;white-space:normal}' +
    A + ' .catsw a::before{content:"";flex:none;width:17px;height:17px;background:currentColor;opacity:.75;-webkit-mask:var(--gi) center/contain no-repeat;mask:var(--gi) center/contain no-repeat}' +
    A + ' .catsw a:hover{background:rgba(148,163,184,.13);color:#fff}' + A + ' .catsw a.on,' + A + ' .catsw.catmain a.on{background:rgba(20,184,166,.2);color:#fff;font-weight:700}' + A + ' .catsw a.on::before{opacity:1;background:#2dd4bf}' + A + ' .catsw a.on::after{content:"";position:absolute;left:0;top:7px;bottom:7px;width:3px;border-radius:3px;background:#2dd4bf}' +
    A + ' .catsw a b{margin-left:auto;font-size:11.5px;font-weight:700;color:#fcd34d}' + A + ' .gwem{display:none}' + A + ' a:focus-visible,' + A + ' button:focus-visible,' + A + ' .navlbl:focus-visible{outline:2px solid #2dd4bf;outline-offset:-2px}' +
    A + ' .gwsf{flex:none;display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px;padding:8px 10px 10px;border-top:1px solid rgba(148,163,184,.18)}' + A + ' .gwsf .gws-fz{display:block!important}' +
    A + ' .gwsf .topbtn{display:flex;align-items:center;gap:6px;width:100%;overflow:hidden;margin:0;box-sizing:border-box;background:none;border:0;border-radius:8px;color:#cbd5e1;font:500 12px/1.25 inherit;font-family:inherit;font-size:12px;font-weight:500;padding:6px 5px;min-height:30px;text-align:left;cursor:pointer;white-space:nowrap;text-transform:none;letter-spacing:0;box-shadow:none}' + A + ' .gwsf .topbtn:hover{background:rgba(148,163,184,.16);color:#fff}' +
    A + ' .gwsf #gwsDeskBtn,' + A + ' .gwsf #gwApp{grid-column:1/-1}' + '@media (min-width:901px){html.gwfsok:not(.gwthin) #gwSide .gwsf #gwApp{grid-column:1}}@media (max-width:900px){#gwFs{display:none!important}}#gwFs[hidden]{display:none!important}html.gwm #gwFs[aria-pressed=true]{background:rgba(20,184,166,.24)!important}html.gwfson{overflow:hidden}html.gwfson body>*{visibility:hidden}' + A + ' .gwsf .gws-ms{grid-column:1/-1;display:block}' + A + ' .gwsf #gwsMenuBtn{background:rgba(148,163,184,.13);color:#fff;font-weight:600;justify-content:center}' +
    A + ' .gwsf #gwsFontMenu{top:auto!important;bottom:calc(100% + 6px);right:auto!important;left:0;min-width:180px}' +
    // the header beside it: one light, slim bar - page name on the left, its buttons on the right
    S + '.top{background:linear-gradient(100deg,rgba(20,184,166,.13),rgba(14,165,233,.07) 42%,rgba(14,165,233,0) 75%),var(--card,#fff);color:var(--ink,#111);border-bottom:0;padding:13px 0 15px;text-align:left}' + S + '.top::after{content:"";position:absolute;left:0;right:0;bottom:0;height:2px;background:linear-gradient(90deg,#14b8a6,#0ea5e9 45%,var(--line,#e5e7eb) 85%)}' + S + '.top>.wrap{display:flex;flex-wrap:wrap;align-items:center;gap:10px 24px}' +
    S + '.topbar-row{flex:1 1 300px;min-width:0}' + S + '.topbar-brand,' + S + '.top.gwemi{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;justify-content:start;text-align:left;gap:0 13px}' + S + '.topbar-logo,' + S + '.top .lg,' + S + '.gwtl{display:none}' +
    '.gwtile{display:none}' + S + '.gwtile{display:flex;grid-row:span 2;width:44px;height:44px;border-radius:13px;align-items:center;justify-content:center;background:linear-gradient(135deg,#14b8a6,#0ea5e9);box-shadow:0 5px 14px rgba(14,165,233,.3)}' + S + '.gwtile::before{content:"";width:22px;height:22px;background:#fff;-webkit-mask:var(--gi) center/contain no-repeat;mask:var(--gi) center/contain no-repeat}' +
    '@media (min-width:901px){' + S + '.topbar-brand:not(:has(>.gwtile))::before{content:"";grid-row:span 2;width:44px;height:44px;border-radius:13px;background:linear-gradient(135deg,#14b8a6,#0ea5e9)}}' +   // the icon's place until the icon is there
    S + '.top h1{margin:0;font-size:18px;font-weight:800;line-height:1.3;letter-spacing:.01em;color:var(--ink,#111);align-self:end}' + S + '.top .ver{margin:1px 0 0;color:var(--mut,#6b7280);opacity:1;align-self:start}' +
    S + '.topbar-actions{width:auto;flex:0 1 auto;margin:0 0 0 auto;justify-content:flex-end}' +
    // toolbar buttons, the same in both styles: a coloured icon each, the three Sheet buttons in one group
    M + '.topbar-actions{gap:8px}' + M + '.topbar-actions .muted-top{color:var(--mut,#6b7280)}' + M + '.topbar-actions #updatedAt{display:inline-flex;align-items:center;gap:6px;font-weight:500}' + M + '.topbar-actions #updatedAt:empty{display:none}' + M + '.topbar-actions #updatedAt::before{content:"";flex:none;width:14px;height:14px;background:currentColor;-webkit-mask:var(--gi) center/contain no-repeat;mask:var(--gi) center/contain no-repeat}' +
    M + '.topbar-actions .btn.sm{display:inline-flex;align-items:center;gap:7px;min-height:36px;box-sizing:border-box;font-family:inherit;font-size:13px;font-weight:600;padding:7px 12px;border-radius:10px;background:var(--card,#fff);border:1px solid var(--line,#e5e7eb);color:var(--ink,#111);box-shadow:0 1px 2px rgba(15,23,42,.07);transition:border-color .15s,box-shadow .15s,transform .15s}' +
    M + '.topbar-actions .btn.sm[hidden]{display:none}' + M + '.topbar-actions .btn.sm[data-tb]::before{content:"";flex:none;width:16px;height:16px;background:var(--tc,currentColor);-webkit-mask:var(--gi) center/contain no-repeat;mask:var(--gi) center/contain no-repeat}' +
    M + '.topbar-actions .btn.sm:hover{border-color:var(--tc,#14b8a6);background:var(--card,#fff);box-shadow:0 4px 12px rgba(15,23,42,.12);transform:translateY(-1px)}' + M + '.topbar-actions .btn.sm:active{transform:none}' + M + '.topbar-actions .btn.sm:focus-visible{outline:2px solid #14b8a6;outline-offset:1px}' +
    M + '.gwgrp{display:inline-flex;border:1px solid rgba(22,163,74,.38);border-radius:10px;background:rgba(22,163,74,.08);box-shadow:0 1px 2px rgba(15,23,42,.07);overflow:hidden}' + M + '.topbar-actions .gwgrp .btn.sm{min-height:34px;border:0;border-radius:0;background:none;box-shadow:none;margin:0}' + M + '.topbar-actions .gwgrp .btn.sm+.btn.sm{border-left:1px solid rgba(22,163,74,.28)}' + M + '.topbar-actions .gwgrp .btn.sm:hover{background:rgba(22,163,74,.16);transform:none;box-shadow:none}' +
    M + '.topbar-actions #topRefresh{color:#fff;box-shadow:0 4px 12px rgba(14,165,233,.32);--tc:#fff}' + M + '.topbar-actions #topRefresh:hover{filter:brightness(1.07)}' + M + '.topbar-actions .gwem{display:none}' +
    M + '.topbar-actions #topSync{color:var(--green,#15803d)!important;padding:7px 13px}' + 'html.gwm:not([data-theme=dark]) .topbar-actions #topSync{color:#166534!important}' +
    two(2080, 'html.gwside:not(.gwthin) ') + two(1800, 'html.gwside.gwthin ') +
    '.gwmw{display:contents}#gwMore{display:none!important}@media (max-width:900px){' + M + '#gwMore{display:inline-flex!important}' + M + '#gwMore::after{content:"";width:6px;height:6px;border:solid currentColor;border-width:0 1.8px 1.8px 0;transform:rotate(45deg);margin:-3px 2px 0 1px}html.gwmo #gwMore::after{transform:rotate(-135deg);margin-top:3px}' +
      'html.gwm:not(.gwmo) .gwmw,html.gwtop:not(.gwmo) .gwtl{display:none}html.gwmo .gwmw{display:flex;flex-wrap:wrap;gap:8px;order:9;width:100%;box-sizing:border-box;padding:10px;border:1px solid var(--line,#e5e7eb);border-radius:12px;background:var(--card,#fff)}' + M + '.topbar-actions #topSync.gwok{display:none}' + M + '.topbar-actions #updatedAt{margin-right:auto!important;flex:1 1 0;min-width:110px;font-size:12px;line-height:1.3}' + M + '.topbar-actions{flex:1 1 100%;width:100%}' + S + '.gwtile{display:none}' + M + '.top .ver{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' + S + '.top{padding:9px 0 11px}' + S + '.top>.wrap{gap:8px 24px}' +
      M + '.prio:not(.ovfilt .prio){flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding:3px 24px 3px 3px;margin:0 0 8px -3px;-webkit-mask-image:linear-gradient(90deg,#000 92%,transparent);mask-image:linear-gradient(90deg,#000 92%,transparent)}' + M + '.prio:not(.ovfilt .prio)>*{flex:none}' + M + '.wrap .nav{flex-wrap:nowrap!important;overflow-x:auto;scrollbar-width:none;padding-right:24px;-webkit-mask-image:linear-gradient(90deg,#000 92%,transparent);mask-image:linear-gradient(90deg,#000 92%,transparent)}' + M + '.wrap .nav>*{flex:none}@media (max-width:380px){' + M + '.topbar-actions .gwgrp .btn.sm{font-size:11px;padding:7px 2px}}' +   // tabs, priority and group cards: one row each, swiped sideways
      M + '.gwgrp{width:100%}' + M + '.topbar-actions .btn.sm{padding:7px 11px}' + M + '.topbar-actions .gwgrp .btn.sm{flex:1 1 auto;justify-content:center;font-size:12.5px;padding:7px 4px;white-space:nowrap}' + M + '.topbar-actions .gwgrp .btn.sm::before{display:none}}' +
    TOP +
    // the thin strip: icons only, names on hover
    'html.gwthin #gwSide{width:64px}html.gwthin #gwSide .gwsh{flex-direction:column;padding:12px 6px 8px;gap:8px}html.gwthin #gwSide .gwsh div{display:none}html.gwthin #gwSide .gwsh a{width:44px;height:29px}html.gwthin #gwSide .gwsh img{height:44px}' +
    'html.gwthin #gwSide .gwsb{padding:0 10px 8px;scrollbar-width:none}html.gwthin #gwSide .navlbl,html.gwthin #gwSide .navlbl.navcat{height:1px;padding:0;margin:8px 8px;background:rgba(148,163,184,.28)!important;font-size:0;pointer-events:none}html.gwthin #gwSide .navlbl::after{display:none}html.gwthin #gwSide .navsecs .navsec:first-child .navlbl{visibility:hidden;margin:0}' +
    'html.gwthin #gwSide .catsw a,html.gwthin #gwSide .catsw.catmain a{font-size:0;gap:0;justify-content:center;padding:7px 0}html.gwthin #gwSide .navlbl.gwf+.catsw a{display:flex}html.gwthin #gwSide .catsw a b{position:absolute;right:5px;top:5px;width:7px;height:7px;border-radius:50%;background:#fbbf24;font-size:0;overflow:hidden}' +
    'html.gwthin #gwSide .gwsf{grid-template-columns:1fr}html.gwthin #gwSide .gwsf .topbtn{font-size:0;gap:0;justify-content:center;padding:6px 0}' +
    A + ' .gwsf .topbtn::before{content:"";flex:none;width:15px;height:15px;background:currentColor;opacity:.85;-webkit-mask:var(--gi) center/contain no-repeat;mask:var(--gi) center/contain no-repeat}' +
    A + ' .gwpc{margin-right:-6px;display:flex;align-items:center;justify-content:center}' + A + ' .gwpc::before{content:"";width:15px;height:15px;background:currentColor;-webkit-mask:var(--gi) center/contain no-repeat;mask:var(--gi) center/contain no-repeat}html.gwthin #gwSide .gwpc{margin:0}' +
    // the light panel
    L + '{background:#fff;color:#0f172a;border-right-color:#dbe2ea}' + L + ' .gwsh div{color:#0f172a}' + L + ' .gwsh i{color:#64748b}' + L + ' .gwsh a{clip-path:inset(2.6px 1.6px 1.6px 0 round 8px)}' + L + ' .gwcol{color:#64748b}' + L + ' .gwcol:hover{background:#eef2f6;color:#0f172a}' + L + ' .gwsb{scrollbar-color:#cbd5e1 transparent}' +
    L + ' .navlbl{color:#64748b}' + L + ' .navlbl:hover{color:#0f172a}' + L + ' .navlbl.navcat{color:#0369a1}' + L + ' .catsw a,' + L + ' .catsw.catmain a{color:#334155}' + L + ' .catsw a:hover{background:#eef2f6;color:#0f172a}' + L + ' .catsw a.on,' + L + ' .catsw.catmain a.on{background:#d9f5f0;color:#0b5f57}' + L + ' .catsw a.on::before,' + L + ' .catsw a.on::after{background:#0d9488}' + L + ' .catsw a b{color:#b45309}' +
    L + ' .gwsf{border-top-color:#e2e8f0}' + L + ' .gwsf .topbtn{color:#334155}' + L + ' .gwsf .topbtn:hover{background:#eef2f6;color:#0f172a}' + L + ' .gwsf #gwsMenuBtn{background:#eef2f6;color:#0f172a}' +
    // touch screens: the browser's address bar comes and goes while scrolling. The buttons sit right under the links (not at the moving bottom edge), and the dark background goes on below the screen, so nothing jumps or leaves a gap
    '@media (pointer:coarse){' + A + '::before{content:"";position:absolute;z-index:-1;left:0;right:0;top:0;height:calc(100% + 60vh);background:var(--topbar,#0f172a);border-right:1px solid rgba(148,163,184,.16)}' + A + ' .gwsb{flex:0 1 auto}}' +
    '@media (pointer:coarse){' + L + '::before{background:#fff;border-right-color:#dbe2ea}}' +
    // small screens: the panel slides in from the Menu button
    '@media (max-width:900px){html.gwside body,html.gwside.gwthin body{padding-left:0}' + A + '{transform:translateX(-105%);transition:transform .18s ease;visibility:hidden;width:270px;max-width:86vw;z-index:9000}html.gwside.gwopen #gwSide{transform:none;visibility:visible;box-shadow:0 0 40px rgba(0,0,0,.5)}html.gwside.gwopen #gwVeil{display:block;position:fixed;inset:0;z-index:8999;background:rgba(15,23,42,.55)}' +
    S + '#gwBurger{grid-column:1;grid-row:1/3;justify-self:start;display:inline-flex;align-items:center;gap:8px;order:-1;background:var(--topbar,#0f172a);color:#fff;border:0;border-radius:9px;font:inherit;font-size:14px;font-weight:700;padding:9px 14px;cursor:pointer;margin:0}' + S + '.topbar-actions{justify-content:flex-start;margin-left:0}' + A + ' .catsw a,' + A + ' .catsw.catmain a{padding:9px 10px}}' +
    '@media (min-width:901px) and (max-width:1250px){html.gwside:not(.gwthin) .an-3{grid-template-columns:repeat(auto-fit,minmax(300px,1fr))}}' +
    '@media print{html.gwside body{padding-left:0!important}#gwSide,#gwVeil{display:none!important}}' +
    // the EMI page has no toolbar of its own
    S + '.top.gwemi{position:relative;padding:13px 28px 15px}' + '.gwemib{margin-top:12px}.gwemib .topbtn{font:inherit;font-size:13px;font-weight:600;padding:7px 13px;border-radius:9px;background:#1e293b;border:1px solid #334155;color:#e2e8f0;cursor:pointer}' + S + '.gwemib:empty{display:none}' + S + '.top.gwemi p{margin:1px 0 0;color:var(--mut,#6b7280)}';
  var st = document.createElement('style'); st.id = 'gwMenuCss'; st.textContent = css; (document.head || H).appendChild(st);

  // ---- the panel ----
  var B = null, HOME = [];
  function emi() { return /\/(emi|itemlist|simple)\//.test(location.pathname); }
  function take(el, to) { if (!el || to.contains(el)) return; var c = document.createComment('menu'); el.parentNode.insertBefore(c, el); HOME.push([el, c]); to.appendChild(el); }
  function tidy() { var y = document.getElementById('topSync'); if (y) y.classList.toggle('gwok', /Successful/.test(y.textContent) && !/retry|again/i.test(y.textContent));   // icon and hover name of every link; the small signs in front of names are hidden in the panel (the icon says the same)
    all('.navgrp .catsw a,.navgrp .navlbl,.gwsf .topbtn,.gwtl .topbtn,.topbar-actions .btn').forEach(function (a) {
      var t = a.firstChild, m = t && t.nodeType === 3 ? t.nodeValue.match(/^[^A-Za-z0-9(]+(?=\S)/) : null;
      if (m) { var s = document.createElement('span'); s.className = 'gwem'; s.textContent = m[0]; t.nodeValue = t.nodeValue.slice(m[0].length); a.insertBefore(s, t); }
      if (a.tagName === 'A') { var k = keyOf(a); if (a.getAttribute('data-gi') !== k) { a.setAttribute('data-gi', k); a.style.setProperty('--gi', mask(k)); } if (!a.title || a.hasAttribute('data-gt')) { var n = a.textContent.replace(/^[^A-Za-z0-9]+/, '').trim(); if (a.title !== n) { a.title = n; a.setAttribute('data-gt', '1'); } } }
      else if (a.tagName !== 'BUTTON') { if (H.classList.contains('gwside')) { a.setAttribute('role', 'button'); a.tabIndex = 0; } else { a.removeAttribute('role'); a.removeAttribute('tabindex'); a.removeAttribute('aria-expanded'); } }
    });
  }
  function folds() { var f = read().mfold || []; all('.navlbl', B).forEach(function (l, i) { var on = f.indexOf(i) >= 0; l.classList.toggle('gwf', on); l.setAttribute('aria-expanded', on ? 'false' : 'true'); }); }
  function fold(l) { var i = all('.navlbl', B).indexOf(l), f = (read().mfold || []).slice(), x = f.indexOf(i); if (x < 0) f.push(i); else f.splice(x, 1); save('mfold', f); folds(); }
  function build() {
    if (B) return; B = document.createElement('aside'); B.id = 'gwSide'; B.setAttribute('aria-label', 'Menu');
    var im = $('.topbar-logo img,.top .lg img');
    H.classList.add('gwbuilt'); B.innerHTML = '<div class="gwsh"><a title="Overview"></a><div>GoWelMart<i>Stock reports</i></div><button type="button" class="gwcol"></button></div><nav class="gwsb"></nav><div class="gwsf"></div>';
    var a = $('.gwsh a', B), me = $('script[src*="menu.js"]'); a.href = new URL('overview/', me ? me.src : location.href).href; if (im) { var i2 = document.createElement('img'); i2.alt = 'GoWelMart'; i2.src = im.src; a.appendChild(i2); }
    document.body.insertBefore(B, document.body.firstChild);
    var v = document.createElement('div'); v.id = 'gwVeil'; v.onclick = function () { H.classList.remove('gwopen'); }; document.body.insertBefore(v, B.nextSibling);
    var pc = document.createElement('button'); pc.type = 'button'; pc.className = 'gwcol gwpc'; $('.gwcol:not(.gwpc)', B).parentNode.insertBefore(pc, $('.gwcol:not(.gwpc)', B)); pc.onclick = function () { save('pan', read().pan === 'light' ? 'dark' : 'light'); look(); }; pcol();
    $('.gwcol:not(.gwpc)', B).onclick = function () { if (narrow.matches) return H.classList.remove('gwopen'); save('mthin', read().mthin ? 0 : 1); look(); redraw(); };
    var sb = $('.gwsb', B);
    sb.addEventListener('click', function (e) { var l = e.target.closest('.navlbl'); if (l) return fold(l); if (e.target.closest('a')) H.classList.remove('gwopen'); });
    sb.addEventListener('keydown', function (e) { var l = e.target.closest('.navlbl'); if (l && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); fold(l); } });
    sb.addEventListener('scroll', function () { try { sessionStorage.setItem('gwm_mscroll', sb.scrollTop); } catch (e) {} }, { passive: true });
    watch($('.gwsf', B));
  }
  // the panel's own colour: black (default) or light, whatever the theme of the page is
  function pcol() { var b = B && $('.gwpc', B); if (!b) return; var l = read().pan === 'light'; b.style.setProperty('--gi', mask(l ? 'theme' : 'sun')); b.title = l ? 'Make this panel black' : 'Make this panel light'; b.setAttribute('aria-label', b.title); }
  function look() {
    var s = read(), on = side(), thin = on && !!s.mthin && !narrow.matches; H.classList.add('gwm'); H.classList.toggle('gwside', on); H.classList.toggle('gwtop', !on); H.classList.toggle('gwthin', thin); H.classList.toggle('gwlp', on && s.pan === 'light'); pcol(); if (!on) H.classList.remove('gwopen');
    if (B) { var c = $('.gwcol:not(.gwpc)', B); c.innerHTML = narrow.matches ? '&#10005;' : thin ? '&#187;' : '&#171;'; c.title = narrow.matches ? 'Close' : thin ? 'Open the menu' : 'Make the menu a thin strip'; c.setAttribute('aria-label', c.title); }
    var b = document.getElementById('gwsMenuBtn'); if (b) { b.textContent = 'Menu style: ' + (on ? 'Side' : 'Top'); b.title = 'Change the menu style now, or the default for this browser'; }
    var q = document.getElementById('gwsMenuPop'); if (q) all('.gwmr', q).forEach(function (x) { var u = $('[data-use]', x), d = $('[data-def]', x), k = u.getAttribute('data-use'), y = k === (on ? 'side' : 'top'), z = k === def(); x.classList.toggle('on', y); u.setAttribute('aria-pressed', y ? 'true' : 'false'); d.disabled = z; d.textContent = z ? 'Default' : 'Set as default'; });
  }
  function watch(x) { if (window.MutationObserver) new MutationObserver(tidy).observe(x, { childList: true, subtree: true }); }
  function ready() {   // once: STOCK CATEGORIES and its links become one section like the others
    var g = $('.navgrp'), l = g && $('.navlbl.navcat', g), m = g && $('.catmain', g); if (!m || !l || $('.gwstk', g)) return;
    var d = document.createElement('div'); d.className = 'navsec gwstk'; g.insertBefore(d, l); d.appendChild(l); d.appendChild(m); watch(g); tidy();
  }
  var TB = [[/^toggleDlMenu/, 'down', '#0d9488'], [/^toggleSync|'sync'/, 'sync', '#3b82f6'], [/^sheetMergeNow/, 'tosheet', '#16a34a'], [/^pdSheetOpen/, 'perday', '#16a34a'], [/^ndSheetOpen/, 'pencil', '#16a34a'], [/^refreshNow|^refreshReport/, 'reorder', '#fff']];
  function icon(b) { var c = b.getAttribute('onclick') || '', x = b.id === 'topRefresh' ? TB[5] : TB.filter(function (q) { return q[0].test(c); })[0]; if (!x) return;
    b.setAttribute('data-tb', x[1]); b.style.setProperty('--gi', mask(x[1])); b.style.setProperty('--tc', x[2]); return x; }
  function bar() {   // once: the toolbar's icons, the Sheet buttons in one group, the page's icon beside its name
    var t = $('.topbar-actions'), u = document.getElementById('updatedAt'), g = null, T = $('.topbar-brand') || $('.top.gwemi'), o = $('.navgrp a.on');
    if (T && !$('.gwtile')) { var i = document.createElement('span'); i.className = 'gwtile'; i.setAttribute('aria-hidden', 'true'); i.style.setProperty('--gi', mask(o ? keyOf(o) : pageKey())); T.insertBefore(i, $('h1', T)); }
    if (!t) return; if (t.hasAttribute('data-gwb')) { var dm = document.getElementById('dlMenuBtn'); if (dm && !dm.hasAttribute('data-tb')) icon(dm); return; } t.setAttribute('data-gwb', '1'); if (u) u.style.setProperty('--gi', mask('clock'));
    all('button', t).forEach(function (b) { var x = icon(b); if (!x) return;
      if (/^(tosheet|perday|pencil)$/.test(x[1])) { if (!g) { g = document.createElement('span'); g.className = 'gwgrp'; b.parentNode.insertBefore(g, b); } g.appendChild(b); } });
    // phones: Download, Sync status and the Sheet buttons wait behind one More button, so the data shows straight away (on bigger screens they stay in the bar)
    var k = $('.topbar-actions>.gwgrp', t.parentNode), W = [].filter.call(t.children, function (e) { return e === k || e.matches('.dlmenu-wrap') || e.matches('button[data-tb]') && !/reorder/.test(e.getAttribute('data-tb')); });
    if (W.length) { var w = document.createElement('span'), z = document.createElement('button'); w.className = 'gwmw'; w.id = 'gwMoreBox'; t.insertBefore(w, W[0]); W.forEach(function (e) { w.appendChild(e); });
      z.id = 'gwMore'; z.type = 'button'; z.className = 'btn sm'; z.setAttribute('aria-controls', 'gwMoreBox'); z.setAttribute('aria-expanded', 'false'); z.textContent = 'More'; z.title = 'Download, sync status and the Sheet buttons';
      z.onclick = function () { var on = H.classList.toggle('gwmo'); z.setAttribute('aria-expanded', on ? 'true' : 'false'); }; t.appendChild(z); }
    watch(t);
  }
  function pageKey() { var m = (location.pathname.match(/([a-z]+)\/(?:index\.html)?$/) || [])[1]; return m === 'category' || P[m] ? m : 'sp'; }
  function early() {   // the header is read but the rest of the page is still loading: draw it the way it stays, so nothing in it changes place a moment later
    if (emi() && $('.top')) $('.top').classList.add('gwemi'); var k = pageKey(), a = $('.navgrp a[data-c="' + (k === 'sp' ? '' : k) + '"]'); if (a) a.className = 'on'; bar();
    try { var q = JSON.parse(sessionStorage.getItem('gwm_top') || '{}'); ['updatedAt', 'topSync'].forEach(function (i) { var e = document.getElementById(i); if (e && !e.textContent && q[i]) e.textContent = q[i]; }); } catch (e) {} tidy();   // the last sync as the page before showed it, until this page has read it itself
  }
  function nav() { var g = document.querySelector('.navgrp'); if (!g) return; build(); if (B.contains(g)) return; take(g, $('.gwsb', B)); tidy(); folds(); look(); }
  function seen() { var sb = $('.gwsb', B), y = 0; try { y = +sessionStorage.getItem('gwm_mscroll') || 0; } catch (e) {} sb.scrollTop = y; var o = $('a.on', sb); if (!o) return; var r = o.getBoundingClientRect(), q = sb.getBoundingClientRect(); if (r.top < q.top || r.bottom > q.bottom) sb.scrollTop += r.top - q.top - q.height / 2; }
  var MODE = '';
  function apply() {   // DOM ready: everything to its place for the chosen style
    var m = side() ? 'side' : 'top'; if (m === MODE) return look(); MODE = m; ready(); bar();
    while (HOME.length) { var h = HOME.pop(); if (h[1].parentNode) { h[1].parentNode.insertBefore(h[0], h[1]); h[1].parentNode.removeChild(h[1]); } }
    look(); var f = null;
    if (m === 'side') {
      nav(); if (!B) return; f = $('.gwsf', B);
      if (!document.getElementById('gwBurger')) { var g = document.createElement('button'); g.id = 'gwBurger'; g.type = 'button'; g.innerHTML = '&#9776; Menu'; g.onclick = function () { H.classList.add('gwopen'); seen(); }; var w = $('.topbar-brand') || $('.top'); w.insertBefore(g, w.firstChild); }
    } else if ($('.topbar-brand')) { f = $('.gwtl'); if (!f) { f = document.createElement('div'); f.className = 'gwtl'; $('.topbar-brand').appendChild(f); watch(f); } }
    [['gwsSetBtn', 'set'], ['gwsMenuBtn', 'menu', 1], ['themeBtn', 'theme'], ['gwsWidthBtn', 'width'], ['gwsFontBtn', 'font'], ['gwsDeskBtn', 'desk'], ['gwsMenuBtn', 'menu']].forEach(function (x) { var e = document.getElementById(x[0]); if (!e || (e.id === 'gwsMenuBtn' && !x[2] !== (m === 'side'))) return; e.style.setProperty('--gi', mask(x[1])); if (f) take(x[1] === 'font' || x[1] === 'menu' ? e.parentNode : e, f); });
    appItem(f || $('.gwemib')); tidy(); if (m === 'side') seen(); else { var o = $('.navgrp a.on'), q = o && o.parentNode; if (q && q.scrollWidth > q.clientWidth) q.scrollLeft = o.offsetLeft - 40; }   // phone: each row is swiped sideways, the open page in view
  }
  document.addEventListener('click', function (e) { var b = narrow.matches && e.target.closest && e.target.closest('.nav .navbtn'); if (b) b.parentNode.scrollTo({ left: b.offsetLeft - 60, behavior: 'smooth' }); });   // phone: the tapped tab stays in view in its swipe row
  function redraw() { window.dispatchEvent(new Event('resize')); }
  function use(m) { try { sessionStorage.setItem('gwm_menu_now', m); } catch (e) {} apply(); redraw(); }   // this visit only
  function put(m) { save('menu', m); try { sessionStorage.removeItem('gwm_menu_now'); } catch (e) {} apply(); redraw(); }   // the default of this browser, used straight away
  window.GWMENU = { side: side, set: put, use: use, def: def };

  // straight away: the class before anything is drawn, the links as soon as they are read
  look();
  if (window.MutationObserver && document.readyState === 'loading') { var got = 0, mo = new MutationObserver(function () { if (!got && $('.topbar-actions,#emTabs,#cvBox,#ssBox')) { got = 1; ready(); if (side()) nav(); } if (got && ($('.top~*') || $('#emTabs,#cvBox,#ssBox'))) { mo.disconnect(); early(); } }); mo.observe(H, { childList: true, subtree: true }); }
  document.addEventListener('DOMContentLoaded', function () {
    var w = document.createElement('span'), b = document.createElement('button'), pop = document.createElement('div'); w.className = 'gws-ms'; b.type = 'button'; b.className = 'btn sm topbtn'; b.id = 'gwsMenuBtn'; b.setAttribute('aria-haspopup', 'true'); pop.id = 'gwsMenuPop';
    pop.innerHTML = [['side', 'Side'], ['top', 'Top']].map(function (x) { return '<div class="gwmr"><button type="button" data-use="' + x[0] + '" title="Use it now">' + x[1] + '</button><button type="button" data-def="' + x[0] + '" title="The site opens with this style on this browser"></button></div>'; }).join('');
    all('[data-use]', pop).forEach(function (x) { x.style.setProperty('--gi', mask(x.getAttribute('data-use') === 'side' ? 'menu' : 'topbar')); });
    var shut = function () { pop.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); }; w.appendChild(b); w.appendChild(pop); shut();
    b.onclick = function (e) { e.stopPropagation(); var o = pop.classList.toggle('open'); b.setAttribute('aria-expanded', o ? 'true' : 'false'); };
    pop.onclick = function (e) { e.stopPropagation(); var x = e.target.closest('button'); if (!x) return; if (x.hasAttribute('data-use')) use(x.getAttribute('data-use')); else put(x.getAttribute('data-def')); shut(); };
    document.addEventListener('click', shut); document.addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(); });
    var s = document.getElementById('gwsSetBtn'), t = $('.top');
    if (s) s.parentNode.insertBefore(w, s.nextSibling); else if (emi() && t) { t.classList.add('gwemi'); var d = document.createElement('div'); d.className = 'gwemib'; d.appendChild(w); t.appendChild(d); } else return;
    apply();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') H.classList.remove('gwopen'); });
  // Chrome / Edge: resting the mouse on a menu link (about 0.2 s) gets that page ready in the background, so the click shows it at once. Other browsers skip this.
  // Not for the pages with a password, nor the page that is open; the Sheet and GitHub are asked only once the page is really opened (settings.js, fetch).
  if (!IN && window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) { var sr = document.createElement('script'); sr.type = 'speculationrules';
    sr.textContent = JSON.stringify({ prerender: [{ where: { selector_matches: '.navgrp a[href]:not(.on):not([href*="#"]):not([href*="salesprv/"]):not([href*="purchaseprv/"]):not([href*="buy/"]):not([href*="emi/"]):not([href*="itemlist/"]):not([href*="simple/"])' }, eagerness: 'moderate' }] }); document.head.appendChild(sr); }
  KEEP = function () { var g = function (i) { var e = document.getElementById(i); return e ? e.textContent.trim() : ''; }, u = g('updatedAt'), y = g('topSync'); if (/^Last sync/.test(u)) try { sessionStorage.setItem('gwm_top', JSON.stringify({ updatedAt: u, topSync: /Successful/.test(y) ? y : '' })); } catch (e) {} };
  if (!IN) window.addEventListener('pagehide', KEEP);   // a frame's words are kept before the next one opens, its own end comes too late
  window.addEventListener('storage', function (e) { if (e.key === KEY && document.readyState !== 'loading') { var was = H.classList.contains('gwside'); apply(); if (B && side()) folds(); if (was !== side()) redraw(); } });
  if (narrow.addEventListener) narrow.addEventListener('change', function () { H.classList.remove('gwopen'); look(); });

  // the Factory Price name and the FP choices (Include / Exclude FP ...) in the letters of the logo: headings, tabs and filter buttons. Only the look changes, the text stays the same.
  var FPX = /factory price|\bFP(?= (?:transfers|stock|billed)\b)/gi, FPB = '#srCat,#srFp,#srSoldF,#srFiltSum,#slFiltBody,#fpBar,#fpsBar,#filtSum,#rdTabs,#trTabs,#brTabs,#isTabs,#amTabs,#smCat,#smInc,#smFiltSum,#rpFp,#rtCat,.qs-filt';
  function fpLook(box) {
    if (!/factory price|\bFP\b/i.test(box.textContent)) return;
    var w = document.createTreeWalker(box, 4), L = [], n; while ((n = w.nextNode())) { var p = n.parentElement; if (p.tagName === 'GW-FP' || p.closest('i,table,p,script,style') || (p.tagName === 'BUTTON' && n.nodeValue.trim() === 'FP Stock')) continue; FPX.lastIndex = 0; if (FPX.test(n.nodeValue)) L.push(n); }
    L.forEach(function (n) { var f = document.createDocumentFragment(), t = n.nodeValue, a = 0; t.replace(FPX, function (x, i) { if (i > a) f.appendChild(document.createTextNode(t.slice(a, i))); var e = document.createElement('gw-fp'); e.textContent = x; f.appendChild(e); a = i + x.length; return x; }); if (a < t.length) f.appendChild(document.createTextNode(t.slice(a))); n.parentNode.replaceChild(f, n); });
  }
  function fpAll() {
    all('h1,h3,#reportNav', document).forEach(fpLook);
    all(FPB, document).forEach(function (b) { if (b.gwFp) return; b.gwFp = 1; fpLook(b); if (window.MutationObserver) new MutationObserver(function () { fpLook(b); }).observe(b, { childList: true, subtree: true }); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fpAll); else fpAll();
  window.addEventListener('load', function () { fpAll(); setTimeout(fpAll, 2500); });
})();
