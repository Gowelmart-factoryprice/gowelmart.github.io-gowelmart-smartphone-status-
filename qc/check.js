// QC check on the purchase phone page (juhain, 31 Dec 2026): pick an MR or a supplier, tick its items (report 3138) right or wrong, pass it or put it on hold.
// Loaded by index.html (window.GWQ = what it shares) when the heading QC check is opened. Holds no data: the items come with the private link.
// The purchase team's check and the warehouse team's are kept apart; the other team's result is shown to look at. The team's own cells of the purchase (QC, stacking, notes, or the handover) can be filled in here too: the same cells and the same code as under Purchases.
// The warehouse's PASS / HOLD is the QC status of the entry itself; the purchase team's is only its starting value.
(function(){
  var Q = window.GWQ, E = Q.E, $ = function(i){ return document.getElementById(i); }, TEAM = { p:'Purchase team', q:'Warehouse team' }, RES = { PASS:'Passed', HOLD:'On hold' };
  var X = null, by = Q.get('gwq_ckby')==='s' ? 's' : 'm', op = {}, c = null, asked = 0, bad = '', busy = 0;
  try{ X = JSON.parse(Q.get('gwq_items') || 'null'); }catch(e){}
  function D(){ return Q.D(); }
  function as(){ var s = D().side; return s==='p' || s==='q' ? s : Q.get('gwq_ckas')==='q' ? 'q' : 'p'; }                      // whose check: fixed by the link, to choose on the one for both teams
  function own(r, t){ return r.c && r.c[t||as()] || null; }
  function items(s){ return X && X.I[s] || null; }
  function sum(L){ return Math.round(L.reduce(function(a, x){ return a+x[3]; }, 0)*100)/100; }
  function qty(r){ return Number(String(r.q).replace(/,/g, ''))||0; }
  function rs(n){ return n ? '\u20b9'+Number(n).toLocaleString('en-IN', { maximumFractionDigits:2 }) : '-'; }
  function when(t){ return t ? Q.sd(t.slice(0, 10))+' '+Q.h12(t.slice(11, 16)) : ''; }
  function st(r, f){ return f in r.v ? r.v[f] : (r.o||{})[f]||''; }
  // finished = passed in this check, or the warehouse has passed it in its entry already (all the older ones)
  function res(r, t){ var k = own(r, t); return t==='q' && st(r, 'qs') || k && k[0] || ''; }                                          // the warehouse's result is what its entry says
  function todo(r){ return !r.gone && res(r, as())!=='PASS' && st(r, 'qs')!=='PASS'; }
  function chip(k, t, o, v){ if (!k && v) k = [v, '', '', 0, 0, 0]; if (k && v) k = [v].concat(k.slice(1)); var w = k && k[3] ? ', '+k[3]+' wrong' : ''; return '<span class="'+(o ? 'ot ' : '')+(!k ? '' : k[0]==='PASS' ? 'ok' : k[0]==='HOLD' ? 'ho' : '')+'">'+E((o ? t+': ' : '')+(!k ? 'not checked' : k[0] ? RES[k[0]].toLowerCase()+w : k[4]+' of '+k[5]+' ticked'+w)).replace(/^./, function(m){ return m.toUpperCase(); })+'</span>'; }
  function chips(r){ var a = as(), o = a==='p' ? 'q' : 'p', L = items(r.s), h = chip(own(r), '', 0, res(r, a))+(own(r, o) || o==='q' && res(r, o) ? chip(own(r, o), o==='p' ? 'Purchase' : 'Warehouse', 1, res(r, o)) : ''), qs = st(r, 'qs');
    if (a==='q' && qs && !st(r, 'st')) h += '<span class="ot">Not stacked</span>'; if (L && sum(L)!==qty(r)) h += '<span class="lt">Items '+sum(L)+' of '+E(r.q)+' pcs</span>'; if (r.gone) h += '<span class="ho">Not in GoAct any more</span>'; return h; }
  function card(r, day){ var L = items(r.s); return '<button class="it" data-ck="'+E(r.s)+'"><div class="a">'+E(r.mr)+'<span>'+(day ? E(Q.sd(r.d))+' &middot; ' : '')+(L ? L.length+' item'+(L.length>1 ? 's' : '')+' &middot; ' : '')+E(r.q)+' pcs</span></div>'+(day ? '' : '<div class="b">'+E(r.sup)+'</div>')+'<div class="ch"'+(day ? ' style="margin-top:8px"' : '')+'>'+chips(r)+'</div></button>'; }
  function match(r, q){ return (r.mr+' '+r.sup+' '+r.q).toLowerCase().indexOf(q)>=0 || (items(r.s)||[]).some(function(x){ return (x[1]+' '+x[2]).toLowerCase().indexOf(q)>=0; }); }
  // the list under the tabs: R = the purchases of the chosen dates
  function list(R, tab, q){
    var s = D().side, T = D().today, h = '', G = [], at = {}, seg = function(k, now, L){ return '<div class="sg s2">'+L.map(function(x){ return '<button type="button" data-'+k+'="'+x[0]+'" aria-pressed="'+(now===x[0])+'" class="'+(now===x[0] ? 'K' : '')+'">'+x[1]+'</button>'; }).join('')+'</div>'; };
    h += (s==='all' ? '<div class="lb">Check for the</div>'+seg('cas', as(), [['p', 'Purchase team'], ['q', 'Warehouse team']]) : '')+seg('cby', by, [['m', 'By MR'], ['s', 'By supplier']]);
    if (!X) h += '<div class="empty">'+(bad ? E(bad)+'<br><br><button class="ph" data-cre="1">Try again</button>' : 'Reading the items...')+'</div>'; else if (!Object.keys(X.I).length) h += '<div class="empty">The items come with the next sync (report 3138).</div>';
    R.slice().sort(function(a, b){ return a.d!==b.d ? (a.d<b.d ? 1 : -1) : a.s-b.s; }).forEach(function(r){ var k = by==='s' ? r.sup : r.d; if (!at[k]) G.push(at[k] = { k:k, R:[], n:0 }); at[k].R.push(r); if (todo(r)) at[k].n++; });
    if (by==='s') G.sort(function(a, b){ return a.k.localeCompare(b.k); });
    var fold = G.length > 1 && !q && R.length > 12; if (!R.length) h += '<div class="empty">'+(q ? 'Nothing matches.' : tab==='today' ? 'No purchase in the sheet for today yet.' : tab==='open' ? 'All checked. Nothing is waiting.' : 'No purchases on these dates.')+'</div>';
    G.forEach(function(g, i){ var k = tab+by+g.k, o = !fold || (k in op ? op[k] : by==='m' && !i), t = by==='s' ? E(g.k||'No supplier') : (g.k===T ? 'Today, ' : '')+E(Q.dn(g.k)), n = '<span>'+(tab!=='open' && g.n ? '<i>'+g.n+' to check</i> &middot; ' : '')+g.R.length+' MR'+(g.R.length>1 ? 's' : '')+'</span>';
      h += fold ? '<button class="day'+(o ? ' op' : '')+'" data-co="'+E(k)+'" aria-expanded="'+o+'"><b class="gt">'+t+'</b>'+n+'</button>' : '<div class="day"><b class="gt">'+t+'</b>'+n+'</div>'; if (o) h += g.R.map(function(r){ return card(r, by==='s'); }).join(''); });
    return h;
  }
  function keep(){ try{ var t = JSON.stringify(X); if (t.length < 1500000) Q.put('gwq_items', t); }catch(e){} }
  // the items from the first day the list needs; asked again after every sync and every few minutes, the old ones stay on the screen meanwhile
  function load(force){
    if (busy || !D() || !D().qc) return; var from = Q.need(); if (!force && X && X.from <= from && Date.now()-asked < 60000) return; busy = 1; bad = '';
    Q.ask({ action:'items', from:from }).then(function(j){ var c0 = c && X && X.I[c.s]; X = { I:j.I, K:j.K, from:from, at:j.at }; if (c0 && !X.I[c.s]) X.I[c.s] = c0; asked = Date.now(); keep(); }).catch(function(e){ asked = Date.now()-45000; bad = Q.why(e); if (/bad link|not approved/.test(e.message)){ X = null; Q.put('gwq_items', null); } else if (X) Q.toast('The items could not be read again'); }).then(function(){ busy = 0; if (Q.on() && !c) Q.draw(); else if (c && !c.L) begin(); });
  }
  // ---- one MR ----
  // c = { s, as, r: the purchase, L: its items, t: { line: 1 right / 0 wrong }, res, by, n, u, was: how it was when opened }
  function row(){ return D().rows.filter(function(r){ return r.s===c.s; })[0] || c.r; }
  function isq(){ return c.as==='q'; }
  function tix(){ return JSON.stringify(isq() ? c.t : [c.t, c.res, c.by.trim().toUpperCase(), c.n.trim()]); }                                       // what belongs to the check itself
  // the cells to write: only what was changed here. A field left empty is never one of them, one that was emptied here on purpose is named before saving
  function cells(){ var d = Q.diff(), o = {}; Object.keys(d).forEach(function(f){ if (mineF(f)) o[f] = d[f]; }); return o; }
  function mineF(f){ return /^(hd|ht|hw|cm)$/.test(f)===(c.as==='p'); }
  function snap(){ return tix()+JSON.stringify(Q.diff()); }
  function dirty(){ return !!(c && c.L && snap()!==c.was); }
  function fill(k, o){ c.t = {}; c.L.forEach(function(x){ var y = k && k.t && k.t[x[0]]; if (y && +y[1]===x[3]) c.t[x[0]] = y[0]; }); c.res = o ? o[0] : ''; c.by = o ? o[1] : ''; c.n = k ? k.n : ''; c.u = k ? k.u : ''; if (!c.by) c.by = Q.myName('hw'); c.tix = tix(); }
  function begin(){ var k = X && X.K[c.s]; c.L = items(c.s) || (c.none ? [] : null); if (c.L){ if (c.L.length) c.none = 0; c.r = row(); Q.edit(c.r); fill(k && k[c.as], own(c.r, c.as)); } draw(); if (c.L) c.was = snap(); }
  function open(s){
    var r = D().rows.filter(function(x){ return x.s===s; })[0]; if (!r) return; c = { s:s, as:as(), r:r, L:null, t:{}, res:'', by:'', n:'', u:'' }; Q.busy(1); begin(); $('ed').hidden = false; $('ed').scrollTop = 0; document.body.style.overflow = 'hidden'; history.pushState({ ed:1 }, '');
    var k = own(r, c.as), y = X && X.K[s] && X.K[s][c.as], me = c;                                                               // the list knows of a check (or items are missing) that this phone has not read yet
    if (!c.L || k && !y || Date.now()-asked > 30000) Q.ask({ action:'items', s:s }).then(function(j){ if (!X) X = { I:{}, K:{}, from:'9', at:j.at }; if (j.I[s]) X.I[s] = j.I[s]; if (j.K[s]) X.K[s] = j.K[s]; if (c!==me) return; if (me._w || dirty()) return; if (!j.I[s]) me.none = 1; var z = $('ed').scrollTop; begin(); $('ed').scrollTop = z; }).catch(function(e){ if (c===me && !me.L){ me.none = Q.why(e); begin(); } });
  }
  function other(r){
    var o = c.as==='p' ? 'q' : 'p', k = own(r, o), d = X && X.K[c.s] && X.K[c.s][o], W = k && c.L ? c.L.filter(function(x){ var y = d && d.t[x[0]]; return y && !y[0]; }) : [], qs = st(r, 'qs');
    return '<div class="sec vo"><div class="sh"><h2>'+TEAM[o]+'</h2><span>View only</span></div><ul class="vw"><li><span>QC check</span><b>'+(k ? E(k[0] ? RES[k[0]] : k[4]+' of '+k[5]+' ticked') : 'Not checked yet')+'</b></li>'
      + (k ? '<li><span>Checked</span><b>'+E(when(k[2])+(k[1] ? ' by '+k[1] : ''))+'</b></li>' : '')+W.map(function(x){ return '<li><span>Wrong</span><b>'+E(x[2])+' ('+x[3]+')</b></li>'; }).join('')+(o==='p' && d && d.n ? '<li><span>Note</span><b>'+E(d.n)+'</b></li>' : '')
      + (o==='q' ? ['qs', 'qd', 'qt', 'qp', 'st', 'nt'] : ['hd', 'ht', 'hw', 'cm']).filter(function(f){ return st(r, f); }).map(function(f){ return '<li><span>'+Q.LAB[f]+'</span><b>'+E(Q.say(f, st(r, f)))+'</b></li>'; }).join('')+'</ul></div>';
  }
  function draw(){
    var r = row(), L = c.L, h = '<div class="hd"><button id="bk">&#8592; Back</button><b>'+E(r.mr)+'</b></div><div class="sum"><b>'+E(r.sup)+'</b><br>'+E(r.q)+' pcs &middot; '+E(Q.dn(r.d))+' '+E(r.t)+(D().side==='all' ? '<br>Check for the '+TEAM[c.as].toLowerCase() : '')+'</div>';
    if (!L){ $('edw').innerHTML = h+'<div class="sk"></div><div class="sk"></div>'; return; }
    var a = sum(L), b = qty(r), d = Math.round((a-b)*100)/100;
    // without items yet the entry itself can be filled in all the same
    h += c.none ? '<div class="empty">'+(c.none===1 ? 'The items of this purchase are not here yet.<br>They come with the next sync (report 3138).' : E(c.none))+'</div>' : '<div class="sec q"><div class="sh"><h2>Items</h2><span class="lb" id="ckn"></span></div><div class="cmp'+(d ? ' no' : '')+'">'+(d ? 'Items '+a+' pcs, purchase register '+b+' pcs: <b>'+Math.abs(d)+(d<0 ? ' missing' : ' too many')+'</b>' : '&#10003; '+a+' pcs, the same as the purchase register')+'</div>'
      + '<div class="sg"><button type="button" data-ca="1">All right</button><button type="button" data-ca="0">All wrong</button><button type="button" data-ca="">Untick all</button></div><div id="cki">'
      + L.map(function(x){ return '<div class="ci" data-l="'+E(x[0])+'"><div><b>'+E(x[2])+'</b><span>Code '+E(x[1])+'</span></div><em>'+x[3]+'</em><button type="button" data-cr="1" aria-label="Right">&#10003;</button><button type="button" data-cr="0" aria-label="Wrong">&#10005;</button>'+(x.length>4 ? '<div class="cp"><span>Purchase<b>'+rs(x[4])+'</b></span><span>Selling<b>'+rs(x[5])+'</b></span><span>MRP<b>'+rs(x[6])+'</b></span></div>' : '')+'</div>'; }).join('')+'</div></div>';
    h += (isq() || c.none ? '' : '<div class="sec q"><div class="sh"><h2>Result</h2></div><div class="sg" id="ckr"><button type="button" data-cs="PASS">PASS</button><button type="button" data-cs="HOLD">HOLD</button><button type="button" data-cs="">Not yet</button></div><div class="hint">The warehouse entry starts with this status, it can still be changed there.</div>'
        + '<label>Checked by<input type="text" id="ckb" value="'+E(c.by)+'" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><label>Note (the warehouse sees it here)<textarea id="ckt" rows="2">'+E(c.n)+'</textarea></label></div>')
      + Q.fields(c.as)+'<div class="hint fh">These are the same fields as under Purchases. Leave empty what is not known yet and fill it in later, here or there.</div>'
      + other(r)+(c.none ? '' : '<button class="ph" id="ckc">Download CSV</button>')+'<div class="ft"><div id="em"></div><button id="cks">Save</button></div>';
    $('edw').innerHTML = h; Q.marks();
  }
  // an item marked wrong puts the MR on hold by itself, PASS with a wrong item is asked about first; an item put right again changes nothing by itself (juhain, 31 Dec 2026)
  function wrong(){ return c.L.filter(function(x){ return c.t[x[0]]===0; }); }
  function hold(){ if (now()!=='HOLD') Q.toast('On hold, an item is wrong'); put1('HOLD'); }
  function now(){ return isq() ? Q.V().qs : c.res; }
  function put1(v){ if (isq()) Q.V().qs = v; else c.res = v; }
  function askP(){ var W = wrong(); if (!W.length) return false; Q.msg((W.length>1 ? W.length+' items are' : '1 item is')+' marked wrong:<br>'+W.slice(0, 5).map(function(x){ return '<b>'+E(x[2])+'</b> ('+x[3]+')'; }).join('<br>')+(W.length>5 ? '<br>and '+(W.length-5)+' more' : '')+'<br>Pass this MR anyway?<br><button id="ckp">Pass anyway</button><button id="ckk">Keep on hold</button>'); return true; }
  // drawn by the page's own marks() after every change of a field, so that there is one place for the person filled in by itself, the AM / PM question and so on
  function marks(){
    if (!c || !c.L || c.ph) return;
    var n = 0, w = 0, r = row(); [].forEach.call(document.querySelectorAll('#cki .ci'), function(e){ var v = c.t[e.getAttribute('data-l')], k = v===undefined ? '' : v ? ' y' : ' n'; e.className = 'ci'+k; if (k){ n++; if (!v) w++; } [].forEach.call(e.querySelectorAll('button'), function(b){ b.setAttribute('aria-pressed', v!==undefined && +b.getAttribute('data-cr')===+v); }); });
    if ($('ckn')) $('ckn').innerText = n+' of '+c.L.length+' ticked'+(w ? ', '+w+' wrong' : ''); [].forEach.call(document.querySelectorAll('#ckr button'), function(b){ var q = b.getAttribute('data-cs'); b.className = q===c.res ? (q ? q.charAt(0) : 'N') : ''; });
    if (c._w) return; var s = $('cks'), g = tix()!==c.tix || Object.keys(cells()).length>0; s.disabled = !g; s.innerText = g ? 'Save' : 'Nothing changed yet';
  }
  // over = the version of the check to write over, k = the Sheet's values that were asked about, ok = the empty fields were asked about
  function save(over, k, ok){
    if (c._w) return; var me = c, r = c.r, t = {}, b = $('cks'), S = cells(), K = Object.keys(S), g = {}, V = Q.V(); if (!K.length && tix()===c.tix && !over) return;
    // some filled, some not: says which, once
    var F = isq() ? ['qd', 'qt', 'qp', 'qs', 'st'] : (V.cm||r.v.cm) ? [] : ['hd', 'ht', 'hw'], full = function(f){ return String(V[f]||'').trim(); }, nm = function(L){ return '<b>'+L.map(function(f){ return Q.LAB[f]; }).join(', ')+'</b>'; }, E2 = K.filter(function(f){ return !S[f]; }), E1 = F.filter(function(f){ return !full(f) && E2.indexOf(f)<0; });
    if (!ok && (E2.length || E1.length && (K.length || F.some(full)))){ Q.msg((E2.length ? 'You emptied '+nm(E2)+', it is taken out of the sheet too.<br>' : '')+(E1.length ? 'Still empty: '+nm(E1)+'.<br>What is filled in is saved, the rest can be added later here or under Purchases.<br>' : '')+'<button id="cke">Save anyway</button><button id="st1">Fill in first</button>'); return; }
    if (K.length){ g = { set:S, was:{} }; K.forEach(function(f){ g.was[f] = k && f in k ? k[f] : r.v[f]||''; }); if (tix()===c.tix) g.only = 1; }
    c.L.forEach(function(x){ if (x[0] in c.t) t[x[0]] = [c.t[x[0]], x[3]]; }); c._w = 1; b.disabled = true; b.innerText = 'Saving...'; Q.msg('');
    Q.ask(Object.assign({ action:'check', s:c.s, as:c.as, t:t, r:isq() ? full('qs')||'' : c.res, by:isq() ? full('qp')||'' : c.by.trim(), n:isq() ? '' : c.n.trim(), u:over||c.u }, g), 240000, 1).then(function(j){
      if (j.clashF){ if (c!==me){ Q.toast(r.mr+' was not saved, somebody changed it in the Sheet'); return; } c._w = 0; me.cf = j.clashF; me.ov = over; marks(); Q.msg('Somebody changed this in the Sheet meanwhile:<br>'+Object.keys(j.clashF).map(function(f){ return '<b>'+Q.LAB[f]+'</b>: '+E(Q.say(f, j.clashF[f])); }).join('<br>')+'<br><button id="cnm">Save mine</button><button id="cno">Keep theirs</button>'); return; }
      if (j.clash){ me.th = j.clash; if (c!==me){ put(me, j.clash); Q.toast(r.mr+' was not saved, somebody else changed it'); return; } c._w = 0; me.kk = k; marks(); var o = j.clash.c; Q.msg('Somebody else saved this check meanwhile: <b>'+E(o[0] ? RES[o[0]] : o[4]+' of '+o[5]+' ticked')+'</b>'+E(o[1] ? ', by '+o[1] : '')+'.<br><button id="ckm">Save mine</button><button id="cko">Show theirs</button>'); return; }
      put(me, j); Q.toast(r.mr+' saved'); if (c===me){ me.saved = 1; history.back(); } else Q.draw();
    }).catch(function(e){ if (c!==me){ Q.toast(r.mr+' was not saved. '+Q.why(e)); return; } c._w = 0; marks(); Q.msg(E(Q.why(e))+' Nothing is lost, press Save again.'); });
  }
  function put(me, j){ var r = D().rows.filter(function(x){ return x.s===me.s; })[0] || me.r; if (j.v) for (var f in j.v) r.v[f] = j.v[f]; if (!j.c){ Q.keep(); return; } (r.c = r.c||{})[me.as] = j.c; (X.K[me.s] = X.K[me.s]||{})[me.as] = j.k; keep(); Q.keep(); }
  // the photo screen is on top (1) or gone again (0)
  function hide(on){ if (!c) return; c.ph = on; if (!on){ c.r = row(); draw(); } }
  function shut(){ c = null; Q.edit(null); Q.busy(0); $('ed').hidden = true; $('edw').innerHTML = ''; document.body.style.overflow = ''; Q.draw(); }
  // the back button; true = it was this screen's
  function back(){ if (!c || c.ph) return false; if (!c._w && !c.saved && dirty()){ history.pushState({ ed:1 }, ''); Q.msg('Not saved yet.<br><button id="ckl">Leave without saving</button><button id="st1">Stay</button>'); return true; } shut(); return true; }
  function csv(){
    var r = row(), K = X && X.K[c.s]||{}, w = function(t, x){ var y = t===c.as ? (x[0] in c.t ? [c.t[x[0]]] : null) : K[t] && K[t].t[x[0]]; return y ? y[0] ? 'Right' : 'Wrong' : ''; }, q = function(v){ v = String(v==null ? '' : v); if (/^[=+@-]/.test(v) && isNaN(v)) v = "'"+v; return '"'+v.replace(/"/g, '""')+'"'; }, rs1 = function(t){ var k = t===c.as ? now() : res(r, t); return RES[k]||''; };
    var L = [['MR', 'Date', 'Supplier', 'Item code', 'Item', 'Qty', 'Purchase price', 'Selling price', 'MRP', 'Purchase team', 'Warehouse team']].concat(c.L.map(function(x){ return [r.mr, r.d, r.sup, x[1], x[2], x[3], x[4]||'', x[5]||'', x[6]||'', w('p', x), w('q', x)]; }), [['', '', '', '', 'Total', sum(c.L), '', '', '', rs1('p'), rs1('q')], ['', '', '', '', 'Purchase register (3137)', qty(r), '', '', '', '', '']]);
    var u = URL.createObjectURL(new Blob(['\ufeff'+L.map(function(x){ return x.map(q).join(','); }).join('\r\n')], { type:'text/csv' })), a = document.createElement('a'); a.href = u; a.download = 'QC '+r.mr.replace(/[^\w-]+/g, '_')+' '+r.d+'.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(u); }, 30000);
  }
  // PASS of the entry's own buttons (warehouse): with a wrong item it is asked about before the page takes it
  document.addEventListener('click', function(e){ var b = c && c.L && !c.ph && e.target.closest && e.target.closest('#sg button'); if (!b) return; if (c._w || b.getAttribute('data-q')==='PASS' && askP()) e.stopPropagation(); else Q.msg(''); }, true);
  document.addEventListener('input', function(e){ if (!c) return; if (e.target.id==='ckb') c.by = e.target.value; else if (e.target.id==='ckt') c.n = e.target.value; else return; marks(); });
  document.addEventListener('click', function(e){
    var b = e.target.closest && e.target.closest('button'); if (!b) return; var a = function(k){ return b.getAttribute(k); };
    if (a('data-ck')) open(a('data-ck')); else if (a('data-cby')){ by = a('data-cby'); Q.put('gwq_ckby', by); Q.draw(); } else if (a('data-cas')){ Q.put('gwq_ckas', a('data-cas')); Q.draw(); } else if (a('data-cre')){ load(1); Q.draw(); }
    else if (a('data-co')){ op[a('data-co')] = !b.classList.contains('op'); var y = b.getBoundingClientRect().top, k = a('data-co'); Q.draw(); [].some.call(document.querySelectorAll('[data-co]'), function(n){ if (n.getAttribute('data-co')!==k) return false; scrollBy(0, n.getBoundingClientRect().top-y); return true; }); }
    if (!c || !c.L || c.ph) return; if (c._w && b.id!=='ckc') return;
    if (a('data-cr')!==null){ var l = b.parentNode.getAttribute('data-l'), v = +a('data-cr'); if (c.t[l]===v) delete c.t[l]; else { c.t[l] = v; if (!v) hold(); } Q.msg(''); Q.marks(); }
    else if (a('data-ca')!==null){ c.t = {}; if (a('data-ca')) c.L.forEach(function(x){ c.t[x[0]] = +a('data-ca'); }); if (a('data-ca')==='0') hold(); Q.msg(''); Q.marks(); } else if (a('data-cs')!==null){ if (a('data-cs')==='PASS' && askP()) return; c.res = a('data-cs'); Q.msg(''); marks(); }
    else if (b.id==='ckp'){ put1('PASS'); Q.msg(''); Q.marks(); } else if (b.id==='ckk'){ hold(); Q.msg(''); Q.marks(); }
    else if (b.id==='cks') save(); else if (b.id==='cke') save(0, null, 1); else if (b.id==='ckm') save(c.th.k.u, c.kk, 1); else if (b.id==='cnm') save(c.ov, c.cf, 1); else if (b.id==='cno'){ var V1 = Q.V(); for (var f in c.cf){ c.r.v[f] = c.cf[f]; V1[f] = c.cf[f]; } draw(); }
    else if (b.id==='cko'){ put(c, c.th); fill(c.th.k, c.th.c); draw(); } else if (b.id==='ckl'){ c.saved = 1; history.back(); } else if (b.id==='ckc') csv();
  });
  window.GWCHK = { list:list, match:match, todo:todo, load:load, back:back, marks:marks, hide:hide, redraw:function(){ if (c && !c.ph && !c._w){ var m = $('em').innerHTML; draw(); Q.msg(''); $('em').innerHTML = m; } }, drop:function(){ X = null; } };
})();
