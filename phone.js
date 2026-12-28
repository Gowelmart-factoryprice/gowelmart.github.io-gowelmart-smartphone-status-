/* GoWelMart stock site - phone layout (screens up to 900 px wide; a PC and "Desktop view: On" never get here, because their page is wider).
   1. Filters: every choice row is one line, swiped sideways, with its name above it. Filter boxes start closed (settings.js).
   2. Item tables become cards: the name on top, every column under it with its own heading, so nothing is off the screen.
   3. Tables that compare categories, brands ... stay tables: the first column stays in place while the rest is swiped.
   The headings of a card come from the table's own heading row, so a new or renamed column needs no change here. */
(function () {
  var MQ = '(max-width:900px)', P = 'html[data-theme] ', css = [], add = function (s, r) { css.push(s.split(',').map(function (x) { return P + x.trim(); }).join(',') + '{' + r + '}'); };
  // the swiped row: name in the first line (stays while swiping), the choices in the second
  var ROW = '.ovtabs:not(:has(>.fgrp,>.frow)):not(.gwwrap), .fgrp, .accrow, .prio, .chips, .rb-row';
  function each(L, tail) { return L.split(', ').map(function (x) { return x + tail; }).join(','); }

  // ---- page ----
  add('body', 'overflow-x:hidden;-webkit-text-size-adjust:100%;text-size-adjust:100%');
  add('.wrap', 'padding-left:10px!important;padding-right:10px!important');
  add('.wrap .panel', 'padding:13px 12px;margin:10px 0;border-radius:14px');
  add('.wrap .grid2', 'grid-template-columns:minmax(0,1fr);gap:0'); add('.wrap .panel .grid2', 'gap:14px');
  add('.wrap .an-note', 'padding:9px 11px;font-size:12.5px;line-height:1.5');
  add('button, summary, a, select, input', 'touch-action:manipulation');
  add('input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=color]), select, textarea', 'font-size:16px!important');   // smaller text makes an iPhone zoom in on every tap
  // ---- header ----
  add('.top h1', 'font-size:15px!important;line-height:1.25!important;letter-spacing:0!important;align-self:center!important');
  add('.top .ver', 'display:none'); add('.top .topbar-brand h1', 'grid-row:1/3'); 
  add('.topbar-brand', 'gap:0 11px!important;min-height:38px'); add('.topbar-brand:not(:has(#gwBurger))', 'padding-left:94px;box-sizing:border-box'); add('.topbar-actions>#topRefresh', 'margin-left:auto!important');   // the header has its final shape before the menu button and the sync time come in
  add('.top.gwemi', 'padding-left:10px!important;padding-right:10px!important'); add('.top.gwemi>p', 'display:none'); add('.top.gwemi>h1', 'grid-row:1/3'); add('.top.gwemi:not(:has(#gwBurger))', 'min-height:66px;padding-left:106px!important');
  add('#gwBurger', 'min-height:38px');
  // ---- headings: name and buttons in the first line, the small text under them ----
  add('.panel h3:not(.pobox h3)', 'display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-start;gap:6px 8px;border-left:0!important;padding-left:0!important;font-size:14px!important;line-height:1.3');
  add('.panel>h3>span:first-child', 'position:relative;padding-left:11px;flex:0 1 auto;min-width:0;max-width:calc(100% - 34px)');
  add('.panel>h3>span:first-child::before', 'content:"";position:absolute;left:0;top:1px;bottom:1px;width:4px;border-radius:2px;background:var(--brand,#0f766e)');
  add('.panel h3>.gwha, .panel h3>.qdl, .panel h3>.qdlw', 'order:1;margin-left:auto!important;flex-wrap:nowrap');
  add('.panel h3>.gwqb', 'order:0'); add('.panel h3>.muted', 'order:2;flex:1 0 100%;font-size:12px;line-height:1.4;font-weight:500;text-align:left'); add('.panel h3>.muted:empty', 'display:none');
  add('.panel h3>.gwha:has(>:nth-child(3))', 'order:3;flex:1 0 100%;margin-left:0!important;justify-content:flex-start;overflow-x:auto;scrollbar-width:none');
  add('.panel h3 .btn', 'min-height:32px;padding:5px 11px;font-size:12.5px;white-space:nowrap');
  add('.panel>h3>span:first-child>.muted', 'display:none');   // "(all categories)": the page's own title says it already
  add('.panel h3>.muted.gwshort', 'order:0;flex:0 0 auto');
  add('.gwfb', 'font-size:0!important;display:inline-flex;align-items:center;gap:3px'); add('.gwfb::before', 'content:"";width:14px;height:10px;background:linear-gradient(currentColor,currentColor) 0 0/14px 2px no-repeat,linear-gradient(currentColor,currentColor) 50% 50%/9px 2px no-repeat,linear-gradient(currentColor,currentColor) 50% 100%/4px 2px no-repeat'); add('.gwfb::after', 'content:"Filters";font-size:12.5px'); add('.gwfb.gwopn', 'border-color:var(--brand,#0f766e);color:var(--brand,#0f766e)');
  // ---- big numbers: the first one across, the next two side by side ----
  add('.hero:not(.h4)', 'grid-template-columns:repeat(2,minmax(0,1fr));gap:8px'); add('.hero:not(.h4)>.big:first-child:nth-last-child(odd)', 'grid-column:1/-1');
  add('.hero.h4', 'gap:8px'); add('.hero .big', 'padding:11px 12px;min-width:0'); add('.hero .big .num', 'font-size:23px;line-height:1.2;margin-top:2px;overflow-wrap:anywhere'); add('.hero .big .lab', 'font-size:11.5px');
  add('.cards4', 'grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:8px 0'); add('.cards4 .cd', 'padding:10px 11px;min-width:0'); add('.cards4 .cd .n', 'font-size:21px;line-height:1.25;overflow-wrap:anywhere'); add('.cards4 .cd .n.sm', 'font-size:15px'); add('.cards4 .cd .t', 'font-size:12.5px');
  add('.kpis', 'grid-template-columns:repeat(2,minmax(0,1fr));gap:8px'); add('.kpis>:last-child:nth-child(odd)', 'grid-column:1/-1'); add('.ovcards>:last-child:nth-child(odd)', 'grid-column:1/-1');
  add('.an-ks>:last-child:nth-child(odd)', 'grid-column:1/-1');
  // ---- page tabs ----
  add('.wrap .nav', 'padding:8px 10px!important;margin:0 -10px 2px;scroll-padding:0 40px'); add('.nav .navbtn', 'padding:9px 14px!important;font-size:12.5px!important;letter-spacing:.02em');
  // ---- filters: one line each ----
  add(each(ROW, ''), 'display:grid;grid-auto-flow:column;grid-template-columns:repeat(120,max-content);grid-template-rows:auto auto;grid-auto-columns:max-content;gap:0;align-items:center;justify-content:start;width:auto!important;max-width:none;flex:none;margin:0 -12px 10px!important;padding:0 12px 1px!important;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;border:0;background:none!important;-webkit-mask-image:none!important;mask-image:none!important');
  add(each(ROW, '::-webkit-scrollbar'), 'display:none');
  add(each(ROW, '>*'), 'grid-row:2;margin:0 7px 0 0!important;flex:none');
  add(each(ROW, '>.agsep:first-child') + ',' + each(ROW, '>b:first-child'), 'grid-row:1;grid-column:1/-1;position:sticky;left:0;justify-self:start;width:max-content;min-width:0!important;margin:0 0 5px!important;font-size:11.5px;font-weight:700;letter-spacing:.02em;text-transform:none;color:var(--mut)');
  add('.wrap>.prio, #report .prio', 'margin:8px -10px 4px!important;padding:0 10px 3px!important');
  add('.prio.slf', 'display:block;overflow:visible'); add('.prio.slf>b', 'display:block;margin:4px 0 8px!important'); add('.slfdate>.ovtabs', 'margin-bottom:0!important'); add('.accrow', 'display:grid!important;border:0!important;border-radius:0!important');
  add('.ovtabs:has(>.fgrp,>.frow)', 'display:block'); add('.frow', 'display:block'); add('.ovfilt.min .prio', 'display:none');
  add('.ovtabs .agsep:not(:first-child)', 'margin:0 7px 0 8px!important');
  add('.ovtabs button, .ovtabs button.sm', 'min-height:34px;padding:6px 13px;font-size:13px;white-space:nowrap'); add('.nbx', 'min-height:34px'); add('.nbx input[type=number]', 'width:3.4em');
  add('.pchip i', 'white-space:nowrap');
  add('.gws-fhide', 'display:none!important');
  // dates: From and To side by side, the quick choices under them
  add('.fbar:has(>.gwdt)', 'display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;margin:0 0 4px'); add('.fbar:has(>.gwdt)>:not(.gwdt)', 'grid-column:1/-1;min-width:0');
  add('.gwdt', 'display:flex;flex-direction:column;align-items:stretch;gap:3px;min-width:0'); add('.gwdt .muted', 'font-size:11.5px;font-weight:700'); add('.gwdt input', 'width:100%!important;max-width:none!important;min-width:0!important;flex:none!important;height:38px;box-sizing:border-box;padding:6px 8px!important');
  // search boxes and lists of choices
  add('.wrap .search:not(select), .wrap .ovsearch, .wrap .rb-q, .fbar>input:not([type=date]):not([type=number]):not([type=checkbox])', 'width:100%!important;max-width:none!important;flex:1 1 100%!important;min-width:0;height:40px;box-sizing:border-box;border-radius:10px');
  add('.fbar select, .toolbar select, .sfb select', 'flex:1 1 calc(50% - 4px)!important;min-width:0!important;max-width:100%!important;height:40px;box-sizing:border-box;border-radius:10px;font-size:14px!important');
  add('.sfb', 'gap:8px'); add('.sfb>span, .toolbar>span[id]', 'display:flex;flex-wrap:wrap;gap:8px;width:100%'); add('.sfb>span:empty, .toolbar>span[id]:empty', 'display:none'); add('details.fdd', 'flex:1 1 auto'); add('details.fdd>summary', 'min-height:38px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-size:13px'); add('.fbox', 'max-width:calc(100vw - 40px)'); add('.fbox label', 'padding-top:7px;padding-bottom:7px;font-size:14px');
  add('.rdgrp', 'display:grid;grid-template-columns:1fr 1fr;gap:8px;min-height:88px'); add('.rdgrp button', 'min-height:40px;padding:6px 8px;font-size:13px');
  add('.seg', 'max-width:100%'); add('.seg button', 'min-height:36px');
  // long explanations: three lines, a tap opens the rest
  add('#rdInfo, #roSub, .an-note.muted', 'display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;padding-bottom:0!important'); add('.pchip', 'text-align:left'); add('.gwmore', '-webkit-line-clamp:none!important');
  // ---- tables ----
  var W = '.tblwrap, .scroll';
  add('table.tbl', 'font-size:12.5px'); add(W, 'border-radius:10px');
  add('.tblwrap:has(>#rdTbl)', 'container-type:normal');
  add('.an-r .an-v', 'white-space:nowrap;flex:none;font-size:11.5px'); add('.an-r .an-v span', 'font-size:11.5px'); add('.an-r>:first-child', 'min-width:0;overflow-wrap:anywhere');
  add('.hint, .cd .s, .ovs, .an-k i, .sub', 'text-wrap:pretty');
  add('.gwfade', '-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 34px),rgba(0,0,0,.15));mask-image:linear-gradient(90deg,#000 calc(100% - 34px),rgba(0,0,0,.15))');   // more columns to the right
  // tables that stay tables
  add('table.gwst>thead>tr>:first-child, table.gwst>tbody>tr>:first-child:not([colspan])', 'position:sticky;left:0;z-index:2;background:var(--card)!important;max-width:42vw;min-width:104px;box-shadow:6px 0 8px -7px rgba(0,0,0,.45)');
  add('table.gwst>tbody>tr:nth-child(even)>:first-child:not([colspan])', 'background:color-mix(in srgb,var(--soft) 70%,var(--card))!important');
  add('table.gwst>thead>tr>th', 'white-space:nowrap'); add('.gwc4 td:last-child', 'white-space:nowrap!important'); add('table.tbl>tbody>tr>td[colspan]>*', 'position:sticky;left:8px;max-width:calc(100vw - 62px)');
  // cards
  var C = 'table.gwcd', R = C + '>tbody>tr:not(.lzcut)', D = R + '>td';
  add(C + ', ' + C + '>tbody', 'display:block;width:100%;min-width:0!important'); add(C + '>thead', 'display:none');
  add(R, 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px 10px;position:relative;padding:12px 11px;border-bottom:1px solid var(--line)'); add(C + '.gwc4>tbody>tr:not(.lzcut)', 'grid-template-columns:minmax(0,1.35fr) minmax(0,.85fr) minmax(0,.5fr) minmax(0,.95fr)'); add(C + '.gwc4s>tbody>tr:not(.lzcut)', 'grid-template-columns:repeat(3,minmax(0,.85fr)) minmax(0,1.2fr)'); add(C + ' .pill', 'white-space:nowrap'); add(C + '.gwc2>tbody>tr:not(.lzcut)', 'grid-template-columns:repeat(2,minmax(0,1fr))');
  add(D, 'display:block;min-width:0;max-width:none!important;padding:0!important;border:0!important;text-align:left!important;white-space:normal!important;overflow-wrap:anywhere;position:static!important;box-shadow:none!important;font-size:13px;line-height:1.35');
  add(C + '>tbody>tr:not(.lzcut)>td', 'background:none!important'); add(D + '[style*="f6b26b"]', 'color:var(--red)!important;font-weight:700'); add(D + '[style*="ffe599"]', 'color:var(--amber)!important;font-weight:700'); add('.legend i[style*="f6b26b"]', 'background:var(--red)!important'); add('.legend i[style*="ffe599"]', 'background:var(--amber)!important');   // out / low: coloured figures, not coloured blocks
  add(C + ' .codetag', 'white-space:nowrap;font-size:11px;padding:1px 4px'); add(C + '>tbody>tr:nth-child(even)', 'background:color-mix(in srgb,var(--soft) 55%,transparent)');
  add(D + '::before', 'display:block;font-size:11px;font-weight:500;line-height:1.3;color:var(--mut);margin-bottom:1px;letter-spacing:0;text-transform:none');
  add(D + '[colspan]', 'grid-column:1/-1'); add(D + '[data-l]::before', 'content:attr(data-l)'); add(C + '>tbody>tr.andet>td', 'overflow-x:auto');
  add(D + ' input:not([type=checkbox])', 'width:100%!important;max-width:110px;min-width:0;box-sizing:border-box;height:36px');
  add(D + ' input:not([type=checkbox]), #pvLock input:not([type=checkbox]), #byLock input:not([type=checkbox]), #baQ', 'background:var(--card)!important;color:var(--ink)!important;border:1px solid var(--line)!important;border-radius:9px;padding:0 10px;font-family:inherit'); add('#pvLock input:not([type=checkbox]), #byLock input:not([type=checkbox]), #baQ', 'height:42px;box-sizing:border-box');
  add(D + ' input[type=checkbox]', 'width:22px;height:22px;margin:0;accent-color:var(--brand,#0f766e)');
  // the order is what the Reorder list is for: it gets its own line at the bottom of the card
  add('#rdTbl>tbody>tr>td:last-child:not([colspan]), #rdDoneTbl>tbody>tr>td:last-child:not([colspan])', 'grid-column:1/-1;display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 9px;padding:8px 10px!important;border-radius:9px;background:var(--soft)!important;color:var(--ink)');
  add('#rdTbl>tbody>tr>td:last-child:not([colspan])>b:first-of-type', 'font-size:17px');
  // sorting of a card table: its headings as one swiped row
  add('table.gwso>thead', 'display:block;position:sticky;top:0;z-index:3;background:var(--card);border-bottom:1px solid var(--line)'); add('table.gwso>thead>tr', 'display:flex;gap:7px;overflow-x:auto;scrollbar-width:none;padding:8px 10px'); add('table.gwso>thead>tr::before', 'content:"Sort";flex:none;align-self:center;font-size:11.5px;font-weight:700;color:var(--mut)');
  add('table.gwso>thead>tr>th', 'flex:none;position:static!important;padding:7px 11px!important;border:1px solid var(--line)!important;border-radius:9px;background:var(--card)!important;color:var(--ink);font-size:12px;letter-spacing:0;text-transform:none;white-space:nowrap;width:auto!important'); add('table.gwso>thead>tr>th.gwx', 'display:none');
  // Sold & arrived, Returns
  add('.mv-dates', 'display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:9px;text-align:left'); add('.mv-dates>.ovtabs', 'grid-column:1/-1;min-width:0;justify-content:start;margin:0 -16px!important;padding:0 16px 1px!important'); add('.mv-dates .gwdt>span', 'font-size:11.5px'); add('.mv-date b', 'font-size:18px'); add('.mv-hero', 'padding:14px 16px'); add('.mv-search input', 'font-size:15px!important;text-overflow:ellipsis');
 add('.fbar:has(>#rtCode)', 'flex-wrap:nowrap'); add('.fbar>#rtCode', 'width:118px!important;flex:0 0 118px!important'); add('.fbar>#rtCode~input', 'flex:1 1 0!important;width:0!important');
  add('.pvhint', 'display:block;margin:2px 0 0;padding:8px 12px;border-radius:11px;line-height:1.5'); add('.pvhint i', 'display:inline-block;margin-right:7px');
  add('.roby', 'display:flex;align-items:center;gap:8px;margin:8px 0 0!important'); add('#roFilt select', 'flex:1 1 calc(50% - 4px)!important;min-width:0!important;font-size:14px!important');
  // ---- Sync status: one block per report. Name and CSV button on the first line, the result under it, then From / To side by side ----
  add('#syncInfo, #autoBox', 'line-height:1.5!important'); add('#autoBox', 'padding:2px 11px 12px!important');
  add('.gwsi', 'position:relative;padding:9px 0 10px;border-bottom:1px solid var(--line)'); add('.gwsl', 'display:block;font-size:12px;font-weight:600;color:var(--mut)'); add('.gwsl>span, .gwrd', 'display:none');
  add('.gwsv', 'display:block;font-weight:600'); add('.gwsv b', 'font-weight:600'); add('.gwsi>.muted', 'display:block;font-size:12px');
  add('.gwsi:has(>.btn)>.gwsl, .gwsi:has(>.gwsv>.btn)>.gwsl', 'display:flex;align-items:center;min-height:32px;padding-right:130px'); add('.gwsi>.btn, .gwsv>.btn', 'position:absolute;top:9px;right:0'); add('.gwsi .btn', 'min-height:32px;font-weight:500');
  add('.gwsd', 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:8px 0 0!important');
  add('.gwrng', 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:8px'); add('.gwrng>.btn', 'grid-column:1/-1;min-height:36px'); add('.gwrl', 'font-size:12px;font-weight:500;color:var(--mut);min-width:0'); add('.gwrl:first-letter', 'text-transform:uppercase');
  add('#syncInfo .gwrl input, #autoBox .gwrl input', 'display:block;width:100%;height:36px;box-sizing:border-box;margin-top:3px;padding:4px 9px!important;border-radius:9px!important;font-size:13px!important;font-weight:500!important');
  add('.gwsb', 'display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px!important;margin-top:12px!important'); add('.gwsb>*', 'grid-column:1/-1;min-height:40px;padding:8px 5px'); add('#syncInfo #refreshNowBtn', 'background:var(--brand);border-color:var(--brand);color:#fff'); add('.gwsb>[onclick^=pdSheetOpen], .gwsb>[onclick^=ndSheetOpen]', 'grid-column:auto'); add('.gwsb>span', 'min-height:0;padding:0'); add('.gwrng+div', 'margin-top:9px!important');
  // ---- lists ----
  add('.list .row', 'padding:9px 2px'); add('.list .row .nm', 'white-space:normal'); add('.brow', 'grid-template-columns:minmax(0,46%) minmax(0,1fr) 44px'); add('.brow .bn', 'white-space:normal');
  add('.isgrid', 'grid-template-columns:minmax(0,1fr)!important'); add('.isgrid>*', 'min-width:0'); add('.islist', 'max-height:46vh'); add('.iskp', 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px'); add('.iskp div', 'min-width:0');
  add('.ybars:has(>:nth-child(12)) .yb i b', 'writing-mode:vertical-rl;transform:translateX(-50%) rotate(180deg);font-size:10px;margin-bottom:3px'); add('.ych:has(.yb:nth-child(12))', 'padding-top:32px;padding-left:32px');   // many bars: the figures stand upright
  // ---- boxes that open over the page ----
  add('#gwsBox .grow:not(.gwide)', 'flex-wrap:wrap;gap:8px 12px'); add('#gwsBox .grow:not(.gwide) .gl', 'flex:1 1 150px'); add('#gwsBox .gc', 'flex-shrink:1;flex-wrap:wrap');
  add('.pobox', 'padding:10px 8px'); add('.pobox>div', 'padding:14px 12px'); add('.pobox .btn', 'min-height:36px'); add('.sdbg', 'padding:10px');

  var st = document.createElement('style'); st.id = 'gwPhone'; st.textContent = '@media screen and ' + MQ + '{' + css.join('\n') + '}\n@supports (-webkit-touch-callout:none){@media screen and ' + MQ + '{' + P + '#syncInfo .gwrl input,' + P + '#autoBox .gwrl input{font-size:16px!important}}}'; document.head.appendChild(st);
  var lab = document.createElement('style'); lab.id = 'gwPhoneT'; document.head.appendChild(lab);

  // ---- which table is what: read from its heading row ----
  var mq = window.matchMedia(MQ), seen = {}, mts = {}, nT = 0;
  var ITEM = /^(model|item|date|when|bill|month|dup|goact)/i;
  var LONG = /^(colours sold|problem|what was fixed|how the order is .*|customers|vendor|customer|distributor|time)$/i, META = /^(category|group|brand|priority)$/i;
  function plain(th) { return th.textContent.replace(/[\u21c5\u2191\u2193\u25b2\u25bc]/g, '').replace(/\s+/g, ' ').trim(); }
  function table(t) {
    var h = t.tHead, r = h && h.rows.length === 1 && h.rows[0], sig = r ? r.innerHTML + '|' + r.cells.length : ''; if (t._gs !== sig) {
      t._gs = sig; t.classList.remove('gwcd', 'gwst', 'gwso', 'gwc4', 'gwc4s', 'gwc2'); if (t._gc) { t.classList.remove(t._gc); t._gc = ''; }
      if (!r) { if (h && h.rows.length > 1) t.classList.add('gwst'); return; }
      var H = [].map.call(r.cells, plain), off = [].map.call(r.cells, function (c) { return c.classList.contains('gwx') || getComputedStyle(c).display === 'none'; }), vis = H.filter(function (x, i) { return !off[i]; }), f = 0;
      while (f < H.length && (off[f] || H[f].length < 2)) f++;   // the first real column = the name (a tick box can stand before it)
      if ([].some.call(r.cells, function (c) { return c.colSpan > 1; })) { t.classList.add('gwst'); return; }
      if (vis.length <= 4 || !ITEM.test(H[f] || '')) { if (vis.length > 4) t.classList.add('gwst'); return; }
      if (/^(date|when|month|item code)/i.test(H[f])) { for (var j = f + 1; j < H.length; j++) if (/^(item|model|item name)$/i.test(H[j]) && !off[j]) { f = j; break; } }   // a list by date: the item is still the name
      var key = JSON.stringify([H, off, f]), k = seen[key];
      if (!k) { k = seen[key] = 'gwt' + (++nT); var mt = []; H.forEach(function (x, i) { if (i > f && !off[i] && META.test(x)) mt.push(i); }); if (mt.length > 3) mt = mt.slice(0, 3); var one = H.filter(function (x, i) { return i !== f && !off[i] && x.length > 1 && mt.indexOf(i) < 0 && !LONG.test(x); }).length === 1; var B = P + 'table.' + k + '>tbody>tr:not(.lzcut)>td:not([colspan])', o = '';
        H.forEach(function (x, i) { var q = B + ':nth-child(' + (i + 1) + ')';
          if (off[i]) o += q + '{display:none}';
          else if (i === f) o += q + '{grid-column:1/-1;grid-row:1;font-size:14px;font-weight:700;padding-right:34px!important}';
          else if (x.length < 2) o += q + (i < f ? '{position:absolute!important;right:11px;top:10px}' : '{order:4;grid-column:-2/-1;align-self:end;justify-self:end}');
          else if (mt.indexOf(i) >= 0) o += q + '{order:1;font-size:12px!important;color:var(--mut)' + (mt.length === 1 ? ';grid-column:1/-1' : mt.length === 2 && i === mt[0] ? ';grid-column:span 2' : '') + '}';   // category, brand, priority: they explain themselves, so one quiet line under the name
          else if (/^how the order/i.test(x)) o += q + '{order:3;grid-column:1/-1;font-size:12px!important;color:var(--mut)}' + q + '::before{content:"Why";display:inline-block;margin-right:8px}';
          else if (LONG.test(x) || one) o += q + '{order:3;grid-column:1/-1;display:flex;gap:8px;align-items:baseline}' + q + '::before{content:' + JSON.stringify(x) + ';flex:none}';
          else o += q + '{order:2' + '}' + (/^status$/i.test(x) && vis.length > 6 ? q + '{grid-column:span 2}' : '') + (x.length > 18 ? P + 'table.' + k + ':not(.gwc4)' + q.slice((P + 'table.' + k).length) + '{grid-column:1/-1}' : '') + q + '::before{content:' + JSON.stringify(x.replace(/ \((total|actual)\)$/, '')) + '}'; });
        mts[k] = mt.length;
        lab.textContent += '@media screen and ' + MQ + '{' + o + '}\n'; }
      t._gc = k; t._gh = H; t.classList.add('gwcd', k); var left = vis.length - 1 - vis.filter(function (x) { return LONG.test(x) || x.length < 2; }).length; if (!mts[k] && left === 4) t.classList.add('gwc4'); if (left === 4 && /^status$/i.test(vis[vis.length - 1])) t.classList.add('gwc4s'); if (!mts[k] && left === 2) t.classList.add('gwc2');
      if (r.querySelector('th[onclick],th.sortable')) t.classList.add('gwso');
    }
    if (t._gc) [].forEach.call(t.querySelectorAll(':scope>tbody>tr>td[colspan]'), function (c) { var tr = c.parentNode; if (tr._gl || tr.cells.length < 2) return; tr._gl = 1; var n = 0; [].forEach.call(tr.cells, function (x) { if (x.colSpan < 2 && n && x.textContent.trim()) x.setAttribute('data-l', t._gh[n] || ''); n += x.colSpan; }); });   // a total row with joined cells
  }
  function tables() {
    if (!mq.matches) return; [].forEach.call(document.querySelectorAll('table.tbl'), table);
    [].forEach.call(document.querySelectorAll('.panel h3 button'), function (b) { var m = /^(Show|Hide) filters$/.exec(b.textContent); if (m) { b.classList.add('gwfb'); b.classList.toggle('gwopn', m[1] === 'Hide'); } });
    [].forEach.call(document.querySelectorAll('.panel h3>.muted'), function (m) { m.classList.toggle('gwshort', m.textContent.trim().length < 8); });
  }
  function fade(w) { var on = w.scrollWidth > w.clientWidth + 6 && w.scrollLeft + w.clientWidth < w.scrollWidth - 6; if (on !== !!w._fd) { w._fd = on; w.classList.toggle('gwfade', on); } }
  // the chosen button of a swiped row is brought into view once when the row first shows
  function rows() { [].forEach.call(document.querySelectorAll('table.gwst'), function (t) { if (t.parentNode.clientWidth) fade(t.parentNode); }); [].forEach.call(document.querySelectorAll('.ovtabs,.fgrp,.accrow,.prio,.nav'), function (e) { if (!e.clientWidth) { e._gv = 0; return; } if (e._gv) { if (e._gx && !e.scrollLeft && e._gn !== e.firstChild) e.scrollLeft = e._gx; e._gn = e.firstChild; return; } e._gv = 1; e._gn = e.firstChild; if (e.scrollWidth <= e.clientWidth + 2) return; var on = e.querySelector(':scope>.on'); if (on && on.offsetLeft + on.offsetWidth > e.clientWidth - 20) e.scrollLeft = on.offsetLeft - 60; }); }
  // filters that have just been drawn are closed before they are seen
  var q = 0; function later() { if (!q && mq.matches) q = requestAnimationFrame(function () { q = 0; if (window.GWHB) try { GWHB.gather(), GWHB.filters(); } catch (e) {} rows(); }); }
  document.addEventListener('scroll', function (e) { var t = e.target; if (t.classList && t.matches('.ovtabs,.fgrp,.accrow,.prio')) t._gx = t.scrollLeft; else if (t._fd !== undefined) fade(t); }, { capture: true, passive: true });
  document.addEventListener('click', function (e) { if (!mq.matches) return; var n = e.target.closest && e.target.closest('#rdInfo,#roSub,.an-note.muted'); if (n && !e.target.closest('a,button,input,select')) n.classList.toggle('gwmore'); later();
    // a chart bar: its day and figures (a mouse shows them by pointing at the bar)
    var g = e.target.closest && e.target.closest('svg g, .yb:not(.click)'), tt = g && (g.getAttribute('title') || (g.firstElementChild && g.firstElementChild.tagName === 'title' && g.firstElementChild.textContent)); if (tt && window.toast) window.toast(tt); });
  if (window.MutationObserver) new MutationObserver(function (L) { if (!mq.matches) return; for (var i = 0; i < L.length; i++) if (L[i].addedNodes.length) { tables(); later(); return; } }).observe(document.documentElement, { childList: true, subtree: true });
  var on = function () { tables(); later(); }; if (mq.addEventListener) mq.addEventListener('change', on); window.addEventListener('resize', later);   // also when the hidden Reorder frame is shown
  document.addEventListener('DOMContentLoaded', on);
})();
