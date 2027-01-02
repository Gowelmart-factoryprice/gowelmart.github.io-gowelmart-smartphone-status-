// QC check on the purchase phone page (juhain, 31 Dec 2026): pick an MR or a supplier, tick its items (report 3138) right or wrong, pass it or put it on hold.
// Loaded by index.html (window.GWQ = what it shares) when the heading QC check is opened. Holds no data: the items come with the private link.
// Each team has a check of its own, on its own link, and the two never touch each other (juhain, 31 Dec 2026: "both qc check r different and don't overlap each other"). The other team's ticks and entry are shown to look at only.
// Purchase team: ticks and the handover, done when handed over or all items are ticked. Warehouse: ticks, PASS / HOLD (the QC status of the entry), QC, stacking, notes; done with PASS or when stacked. The cells of the purchase are the same ones and the same code as under Purchases.
(function(){
  var Q = window.GWQ, E = Q.E, $ = function(i){ return document.getElementById(i); }, TEAM = { p:'Purchase team', q:'Warehouse team' }, RES = { PASS:'Passed', HOLD:'On hold' };
  var X = null, by = Q.get('gwq_ckby')==='s' ? 's' : 'm', c = null, asked = 0, bad = '', busy = 0;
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
  // the warehouse's result is what its entry says, or else its check; the purchase team has none, only its ticks. Purchases from before 31 Dec 2026, when this began, wait for no ticks of it
  function res(r){ var k = own(r, 'q'); return st(r, 'qs') || k && k[0] || ''; }
  function ticked(r){ var k = own(r, 'p'), L = items(r.s); return !!k && k[4] > 0 && k[4] >= (L ? L.length : k[5]); }
  // what is in the Sheet already counts by itself, wherever it was typed (juhain, 31 Dec 2026): purchase team = handed over, or a note why not; warehouse = PASS, or stacked with no result. HOLD always stays open. No item is ticked by this
  function given(r){ return !!(st(r, 'hd') && st(r, 'ht')); }
  function done(r){ return ticked(r) || given(r) || !!st(r, 'cm'); }
  function fine(r){ return res(r)==='PASS' || !res(r) && !!st(r, 'st') && !(own(r, 'q')||[])[3]; }
  function todo(r){ return !r.gone && (as()==='q' ? !fine(r) : !done(r) && (r.d >= '2026-12-31' || !!own(r, 'p'))); }
  function word(r, t){
    var k = own(r, t), w = k && k[3] ? ', '+k[3]+' wrong' : '', n = k ? k[4]+' of '+k[5]+' ticked' : '', v = res(r);
    if (t==='q') return (v ? RES[v]+(v==='PASS' && st(r, 'st') ? ', stacked' : '') : st(r, 'st') ? 'Stacked, no PASS / HOLD' : n ? n : st(r, 'qd') || st(r, 'qt') ? 'QC without PASS / HOLD' : 'Not checked')+w;
    if (given(r)) return 'Handed over '+(st(r, 'hd')!==r.d ? Q.sd(st(r, 'hd'))+' ' : '')+Q.h12(st(r, 'ht'))+(ticked(r) ? ', all ticked' : n ? ', '+n : '')+w;
    return (ticked(r) ? 'All checked' : st(r, 'cm') ? 'Not sent, see note' : n ? n : st(r, 'hd') || st(r, 'ht') ? 'Handover half filled' : 'Not checked')+w; }
  function chip(r, t, o){
    var k = own(r, t), v = t==='q' ? res(r) : '', x = word(r, t), ok = t==='q' ? fine(r) : ticked(r) || given(r);
    return '<span class="'+(o ? 'ot ' : '')+(v==='HOLD' ? 'ho' : k && k[3] ? 'lt' : ok ? 'ok' : '')+'">'+(ok && !(k && k[3]) ? '&#10003; ' : '')+E(o ? TEAM[t].split(' ')[0]+': '+(/^QC/.test(x) ? x : x.charAt(0).toLowerCase()+x.slice(1)) : x)+'</span>'; }
  // by scan or by hand (juhain, 1 Jan 2027)
  function how(r, t, o){ var k = own(r, t), x = k && k[4] ? Q.how(k) : ''; return x ? '<span class="ot">'+(o ? TEAM[t].split(' ')[0]+': '+x : x.charAt(0).toUpperCase()+x.slice(1))+'</span>' : ''; }
  function chips(r){ var a = as(), o = a==='p' ? 'q' : 'p', L = items(r.s), h = chip(r, a)+(own(r, o) || word(r, o)!=='Not checked' ? chip(r, o, 1) : '')+how(r, a)+how(r, o, 1);
    if (a==='q' && st(r, 'qs')==='PASS' && !st(r, 'st')) h += '<span class="ot">Not stacked</span>'; if (L && sum(L)!==qty(r)) h += '<span class="lt">Items '+sum(L)+' of '+E(r.q)+' pcs</span>'; if (r.gone) h += '<span class="ho">Not in GoAct any more</span>'; return h; }
  function card(r, day){ var L = items(r.s); return '<button class="it" data-ck="'+E(r.s)+'"><div class="a">'+E(r.mr)+'<span>'+(day ? E(Q.sd(r.d))+' &middot; ' : '')+(L ? L.length+' item'+(L.length>1 ? 's' : '')+' &middot; ' : '')+E(r.q)+' pcs</span></div>'+(day ? '' : '<div class="b">'+E(r.sup)+'</div>')+'<div class="ch"'+(day ? ' style="margin-top:8px"' : '')+'>'+chips(r)+Q.mark(r.s)+'</div>'+Q.dur(r, 1)+Q.nCard(r)+'</button>'; }
  function match(r, q){ return (r.mr+' '+r.sup+' '+r.q).toLowerCase().indexOf(q)>=0 || (items(r.s)||[]).some(function(x){ return (x[1]+' '+x[2]).toLowerCase().indexOf(q)>=0; }); }
  // the list under the tabs: R = the purchases of the chosen dates
  function list(R, tab, q){
    var T = D().today, h = '', G = [], at = {}, seg = function(k, now, L){ return '<div class="sg s2">'+L.map(function(x){ return '<button type="button" data-'+k+'="'+x[0]+'" aria-pressed="'+(now===x[0])+'" class="'+(now===x[0] ? 'K' : '')+'">'+x[1]+'</button>'; }).join('')+'</div>'; };
    h += (D().side==='all' ? '<div class="lb">Check of the</div>'+seg('cas', as(), [['p', 'Purchase team'], ['q', 'Warehouse team']]) : '')+seg('cby', by, [['m', 'By MR'], ['s', 'By supplier']]);
    if (!X) h += '<div class="empty">'+(bad ? E(bad)+'<br><br><button class="ph" data-cre="1">Try again</button>' : 'Reading the items...')+'</div>'; else if (!Object.keys(X.I).length) h += '<div class="empty">The items come with the next sync (report 3138).</div>';
    R.slice().sort(function(a, b){ return a.d!==b.d ? (a.d<b.d ? 1 : -1) : a.s-b.s; }).forEach(function(r){ var k = by==='s' ? r.sup : r.d; if (!at[k]) G.push(at[k] = { k:k, R:[], n:0 }); at[k].R.push(r); if (todo(r)) at[k].n++; });
    if (by==='s') G.sort(function(a, b){ return a.k.localeCompare(b.k); });
    var fold = G.length > 1 && !q && R.length > 12; if (!R.length) h += '<div class="empty">'+(q ? 'Nothing matches.' : tab==='today' ? 'No purchase in the sheet for today yet.' : tab==='open' ? 'All checked. Nothing is waiting.' : 'No purchases on these dates.')+'</div>';
    if (fold) h += '<button class="oa" id="oa"></button>'; G.forEach(function(g, i){ var k = tab+by+g.k, body = function(){ return g.R.map(function(r){ return card(r, by==='s'); }).join(''); }, t = by==='s' ? E(g.k||'No supplier') : (g.k===T ? 'Today, ' : '')+E(Q.dn(g.k)), n = '<span>'+(tab!=='open' && g.n ? '<i>'+g.n+' to check</i> &middot; ' : '')+g.R.length+' MR'+(g.R.length>1 ? 's' : '')+'</span>';
      t = '<b class="gt">'+t+'</b>'+n; h += fold ? Q.fold(k, t, body, by==='m' && !i) : '<div class="day">'+t+'</div>'+body(); });
    return h;
  }
  function keep(){ try{ var t = JSON.stringify(X); if (t.length < 1500000) Q.put('gwq_items', t); }catch(e){} }
  // the items from the first day the list needs; asked again after every sync and every few minutes, the old ones stay on the screen meanwhile
  function load(force){
    if (busy || !D() || !D().qc) return; var from = Q.need(); if (!force && !X && bad && Date.now()-asked < 50000) return; if (!force && X && X.from <= from && Date.now()-asked < 60000) return; busy = 1; bad = ''; var at = Date.now();
    Q.ask({ action:'items', from:from }).then(function(j){ var c0 = c && X && X.I[c.s], K0 = X && X.K||{}; Object.keys(K0).forEach(function(s){ if (Q.SA(s) >= at) j.K[s] = K0[s]; }); X = { I:j.I, K:j.K, from:from, at:j.at }; if (c0 && !X.I[c.s]) X.I[c.s] = c0; asked = Date.now(); Q.over(); keep(); }).catch(function(e){ asked = Date.now()-45000; bad = Q.why(e); if (/bad link|not approved/.test(e.message)){ X = null; Q.put('gwq_items', null); } else if (X) Q.toast('The items could not be read again'); }).then(function(){ busy = 0; if (Q.on() && !c) Q.draw(); else if (c && !c.L) begin(); });
  }
  // ---- one MR ----
  // c = { s, as, r: the purchase, L: its items, t: { line: 1 right / 0 wrong }, u: version of the check, was: how it was when opened }
  function row(){ return D().rows.filter(function(r){ return r.s===c.s; })[0] || c.r; }
  function tix(){ return JSON.stringify(c.t); }                                       // what belongs to the check itself
  // the cells to write: only what was changed here. A field left empty is never one of them, one that was emptied here on purpose is named before saving
  function cells(){ var d = Q.diff(), o = {}; Object.keys(d).forEach(function(f){ if (/^(hd|ht|hw|cm)$/.test(f)===(c.as==='p')) o[f] = d[f]; }); return o; }
  function snap(){ return tix()+JSON.stringify(Q.diff()); }
  function dirty(){ return !!(c && c.L && snap()!==c.was); }
  function fill(k){ c.t = {}; c.L.forEach(function(x){ var y = k && k.t && k.t[x[0]]; if (y && +y[1]===x[3]) c.t[x[0]] = y[0]; }); c.u = k ? k.u : ''; c.tix = tix(); }
  function begin(){ var k = X && X.K[c.s]; c.L = items(c.s) || (c.none ? [] : null); if (c.L){ if (c.L.length) c.none = 0; c.r = row(); Q.edit(c.r); fill(k && k[c.as]); } draw(); if (c.L) c.was = snap(); }
  function open(s){
    var r = D().rows.filter(function(x){ return x.s===s; })[0]; if (!r) return; c = { s:s, as:as(), r:r, L:null, t:{}, u:'' }; Q.busy(1); Q.nOpen(r); begin(); $('ed').hidden = false; $('ed').scrollTop = 0; document.body.style.overflow = 'hidden'; history.pushState({ ed:1 }, '');
    var k = own(r, c.as), y = X && X.K[s] && X.K[s][c.as], me = c;                                                               // the list knows of a check (or items are missing) that this phone has not read yet
    if (!c.L || k && !y || Date.now()-asked > 30000){ var at = Date.now(); Q.ask({ action:'items', s:s }).then(function(j){ if (!X) X = { I:{}, K:{}, from:'9', at:j.at }; if (j.I[s]) X.I[s] = j.I[s]; if (j.K[s] && Q.SA(s) < at) X.K[s] = j.K[s]; Q.over(); if (c!==me) return; if (dirty()) return; if (!j.I[s]) me.none = 1; var z = $('ed').scrollTop; begin(); $('ed').scrollTop = z; }).catch(function(e){ if (c===me && !me.L){ me.none = Q.why(e); begin(); } }); }
  }
  // what Scan for the PC read of these boxes during the purchase entry (bought.js). Every item of which all pieces are confirmed ticks itself in the purchase team's own check, as long as nobody ticked this MR by hand; the warehouse only sees it. Something else on the box than in GoAct is shown, never ticked
  function bought(){ var me = c; if (!window.GWBuy || !c.L || !c.L.length || c.pq) return; c.pq = 1; GWBuy.ask(c.s, c.r.d, c.as).then(function(j){ if (c!==me) return; c.pu = j; puTick(); if (!c.ph) puShow(); }, function(){ me.pq = 0; }); }
  function puSum(){ return c.pu ? GWBuy.sum(c.L.map(function(x){ return [x[1], x[2], x[3]]; }), c.pu) : null; }
  function puShow(){ var o = c && c.L && puSum(), t = $('ckb'), had = {}; if (!o || !t) return; t.innerHTML = GWBuy.top(o); [].forEach.call(document.querySelectorAll('#cki .ci'), function(e, i){ var x = c.L[i], p = x && o.I[String(x[1])], s = e.querySelector('.pu'); if (s) s.innerHTML = had[x[1]] ? '' : GWBuy.tag(p); had[x[1]] = 1; }); }
  function puTick(){
    var r = row(), k = own(r, 'p'), o = puSum(), n = 0; if (c.as!=='p' || r.gone || !o || !o.ok || dirty() || k && k[6]!=='s') return;
    var t = Object.assign({}, c.t); c.L.forEach(function(x){ var p = o.I[String(x[1])]; if (t[x[0]]===undefined && p.team && !p.bad.length && p.ok>=p.q){ t[x[0]] = 1; n++; } }); if (!n) return; c.t = t;
    var T = {}, m = 0, w = 0; c.L.forEach(function(y){ if (y[0] in t){ T[y[0]] = [t[y[0]], y[3]]; m++; if (!t[y[0]]) w++; } }); var old = getK(c.s, 'p'), x = { s:c.s, mr:r.mr, set:{}, was:{}, ck:{ as:'p', t:T, r:'', by:Q.myName('hw')||'', n:old && old.n||'', u:c.u, how:'s' } };
    x.oc = ['', x.ck.by.toUpperCase(), new Date(Date.now()+330*6e4).toISOString().slice(0, 16).replace('T', ' '), w, m, c.L.length, 's']; x.ok = { t:T, n:x.ck.n, u:'' }; Q.bg([x]); c.u = x.ok.u; c.tix = tix(); c.was = snap(); Q.marks(); Q.toast(n+(n>1 ? ' items' : ' item')+' ticked by the purchase scan');
  }
  // the other team's side, to look at only
  function theirs(){ return c.as==='p' ? 'q' : 'p'; }
  function other(r){
    var o = theirs(), k = own(r, o), d = X && X.K[c.s] && X.K[c.s][o], li = function(a, b){ return '<li><span>'+a+'</span><b>'+E(b)+'</b></li>'; };
    return '<div class="sec vo"><div class="sh"><h2>'+TEAM[o]+'</h2><span>View only</span></div><ul class="vw">'+li('State', word(r, o))+li('Items', k ? k[4]+' of '+k[5]+' ticked'+(k[3] ? ', '+k[3]+' wrong' : '') : 'No item ticked')+(k ? li('Checked', when(k[2])+(k[1] ? ' by '+k[1] : '')+(k[4] ? ', '+Q.how(k).replace('checked ', '') : '')) : '')
      + (o==='q' ? ['qs', 'qd', 'qt', 'qp', 'st', 'nt'] : ['hd', 'ht', 'hw', 'cm']).map(function(f){ return li(Q.LAB[f], st(r, f) ? Q.say(f, st(r, f)) : '-'); }).join('')+(o==='p' && d && d.n ? li('Earlier note', d.n) : '')+'</ul></div>';
  }
  function draw(){
    var r = row(), L = c.L, h = '<div class="hd"><button id="bk">&#8592; Back</button><b>'+E(r.mr)+'</b></div><div class="sum"><b>'+E(r.sup)+'</b><br>'+E(r.q)+' pcs &middot; '+E(Q.dn(r.d))+' '+E(r.t)+(D().side==='all' ? '<br>Check of the '+TEAM[c.as].toLowerCase() : '')+Q.dur(r, 1)+'</div>'+Q.nBox(r);
    if (!L){ $('edw').innerHTML = h+'<div class="sk"></div><div class="sk"></div>'; return; }
    var a = sum(L), b = qty(r), d = Math.round((a-b)*100)/100;
    // without items yet the entry itself can be filled in all the same
    var o = theirs(), d2 = X && X.K[c.s] && X.K[c.s][o];
    var it = c.none ? '<div class="empty">'+(c.none===1 ? 'The items of this purchase are not here yet.<br>They come with the next sync (report 3138).' : E(c.none))+'</div>' : '<div class="sec q"><div class="sh"><h2>'+(c.as==='p' ? 'Purchase check' : 'Warehouse check')+'</h2><span class="lb" id="ckn"></span></div><div class="cmp'+(d ? ' no' : '')+'">'+(d ? 'Items '+a+' pcs, purchase register '+b+' pcs: <b>'+Math.abs(d)+(d<0 ? ' missing' : ' too many')+'</b>' : '&#10003; '+a+' pcs, the same as the purchase register')+'</div>'+((c.as==='p' ? given(r) && !ticked(r) : fine(r) && !own(r, 'q')) ? '<div class="hint">'+E(word(r, c.as))+': counts as checked already. You can still tick the items.</div>' : '')
      + '<div class="sg"><button type="button" data-ca="1">All right</button><button type="button" data-ca="0">All wrong</button><button type="button" data-ca="">Untick all</button></div>'+'<div id="ckb"></div><div id="cki">'
      + L.map(function(x){ var y = d2 && d2.t && d2.t[x[0]]; if (y && +y[1]!==x[3]) y = null; return '<div class="ci" data-l="'+E(x[0])+'"><div><b>'+E(x[2])+'</b><span>Code '+E(x[1])+'</span>'+(y ? '<i class="tm '+(y[0] ? 'y' : 'n')+'">'+TEAM[o].split(' ')[0]+': '+(y[0] ? 'right' : 'wrong')+'</i>' : '')+'<span class="pu"></span></div><em>'+x[3]+'</em>'+'<button type="button" data-cr="1" aria-label="Right">&#10003;</button><button type="button" data-cr="0" aria-label="Wrong">&#10005;</button>'+(x.length>4 ? '<div class="cp"><span>Purchase<b>'+rs(x[4])+'</b></span><span>Selling<b>'+rs(x[5])+'</b></span><span>MRP<b>'+rs(x[6])+'</b></span></div>' : '')+'</div>'; }).join('')+'</div></div>';
    h += it+Q.fields(c.as)+other(r)+(c.none ? '' : '<button class="ph" id="ckc">Download CSV</button>')+'<div class="ft"><div id="em"></div><button id="cks">Save</button></div>';
    $('edw').innerHTML = h; Q.marks(); puShow(); bought();
  }
  // the warehouse's check only: an item marked wrong puts the MR on hold by itself, PASS with a wrong item is asked about first; an item put right again changes nothing by itself (juhain, 31 Dec 2026)
  function wrong(){ return c.L.filter(function(x){ return c.t[x[0]]===0; }); }
  function hold(){ if (c.as==='p') return; if (now()!=='HOLD') Q.toast('On hold, an item is wrong'); put1('HOLD'); }
  function now(){ return Q.V().qs; }
  function put1(v){ Q.V().qs = v; }
  function askP(){ var W = wrong(); if (!W.length) return false; Q.msg((W.length>1 ? W.length+' items are' : '1 item is')+' marked wrong:<br>'+W.slice(0, 5).map(function(x){ return '<b>'+E(x[2])+'</b> ('+x[3]+')'; }).join('<br>')+(W.length>5 ? '<br>and '+(W.length-5)+' more' : '')+'<br>Pass this MR anyway?<br><button id="ckp">Pass anyway</button><button id="ckk">Keep on hold</button>'); return true; }
  // drawn by the page's own marks() after every change of a field, so that there is one place for the person filled in by itself, the AM / PM question and so on
  function marks(){
    if (!c || !c.L || c.ph) return;
    var n = 0, w = 0, r = row(); [].forEach.call(document.querySelectorAll('#cki .ci'), function(e){ var v = c.t[e.getAttribute('data-l')], k = v===undefined ? '' : v ? ' y' : ' n'; e.className = 'ci'+k; if (k){ n++; if (!v) w++; } [].forEach.call(e.querySelectorAll('button'), function(b){ b.setAttribute('aria-pressed', v!==undefined && +b.getAttribute('data-cr')===+v); }); });
    if ($('ckn')) $('ckn').innerText = n+' of '+c.L.length+' ticked'+(w ? ', '+w+' wrong' : '');
    var s = $('cks'), g = tix()!==c.tix || Object.keys(cells()).length>0; s.disabled = !g; s.innerText = g ? 'Save' : 'Nothing changed yet';
  }
  // ok = the empty fields were asked about
  function save(ok){
    var me = c, r = c.r, t = {}, S = cells(), K = Object.keys(S), V = Q.V(); if (!K.length && tix()===c.tix) return;
    // some filled, some not: says which, once
    var F = c.as==='q' ? ['qd', 'qt', 'qp', 'qs', 'st'] : (V.cm||r.v.cm) ? [] : ['hd', 'ht', 'hw'], full = function(f){ return String(V[f]||'').trim(); }, nm = function(L){ return '<b>'+L.map(function(f){ return Q.LAB[f]; }).join(', ')+'</b>'; }, E2 = K.filter(function(f){ return !S[f]; }), E1 = F.filter(function(f){ return !full(f) && E2.indexOf(f)<0; });
    if (!ok && (E2.length || E1.length && (K.length || F.some(full)))){ Q.msg((E2.length ? 'You emptied '+nm(E2)+', it is taken out of the sheet too.<br>' : '')+(E1.length ? 'Still empty: '+nm(E1)+'.<br>What is filled in is saved, the rest can be added later here or under Purchases.<br>' : '')+'<button id="cke">Save anyway</button><button id="st1">Fill in first</button>'); return; }
    // the page shows it at once and sends it behind; without a changed tick only the cells go
    var x = { s:c.s, mr:r.mr, set:S, was:{} }; K.forEach(function(f){ x.was[f] = r.v[f]||''; });
    if (tix()!==c.tix){
      var n = 0, w = 0; c.L.forEach(function(y){ if (y[0] in c.t){ t[y[0]] = [c.t[y[0]], y[3]]; n++; if (!c.t[y[0]]) w++; } }); x.ck = { as:c.as, t:t, r:c.as==='q' ? full('qs')||'' : '', by:c.as==='q' ? full('qp')||'' : Q.myName('hw')||'', n:'', u:c.u };
      x.oc = [x.ck.r, x.ck.by.toUpperCase(), new Date(Date.now()+330*6e4).toISOString().slice(0, 16).replace('T', ' '), w, n, c.L.length, (own(r, c.as)||[])[6] ? 'b' : '']; x.ok = { t:t, n:'', u:'' }; }
    me.saved = 1; Q.bg([x]); history.back();
  }
  function getK(s, t){ return X && X.K[s] && X.K[s][t] || null; }
  function putK(s, t, k){ if (!X) return; X.K[s] = X.K[s]||{}; if (k) X.K[s][t] = k; else delete X.K[s][t]; keep(); }
  // the check this screen was opened with has its real version now
  function ver(a, u){ if (c && c.u===a) c.u = u; }
  // the photo screen is on top (1) or gone again (0)
  function hide(on){ if (!c) return; c.ph = on; if (!on){ c.r = row(); draw(); } }
  function shut(){ c = null; Q.edit(null); Q.busy(0); $('ed').hidden = true; $('edw').innerHTML = ''; document.body.style.overflow = ''; Q.draw(); }
  // the back button; true = it was this screen's
  function back(){ if (!c || c.ph) return false; if (!c.saved && dirty()){ history.pushState({ ed:1 }, ''); Q.msg('Not saved yet.<br><button id="ckl">Leave without saving</button><button id="st1">Stay</button>'); return true; } shut(); return true; }
  function csv(){
    var r = row(), q = function(v){ v = String(v==null ? '' : v); if (/^[=+@-]/.test(v) && isNaN(v)) v = "'"+v; return '"'+v.replace(/"/g, '""')+'"'; };
    var K = X && X.K[c.s]||{}, w = function(t, x){ var y = t===c.as ? (x[0] in c.t ? [c.t[x[0]]] : null) : K[t] && K[t].t[x[0]]; return y ? y[0] ? 'Right' : 'Wrong' : ''; };
    var L = [['MR', 'Date', 'Supplier', 'Item code', 'Item', 'Qty', 'Purchase price', 'Selling price', 'MRP', 'Purchase team', 'Warehouse team']].concat(c.L.map(function(x){ return [r.mr, r.d, r.sup, x[1], x[2], x[3], x[4]||'', x[5]||'', x[6]||'', w('p', x), w('q', x)]; }), [['', '', '', '', 'Total', sum(c.L), '', '', '', '', RES[c.as==='q' ? now() : res(r)]||''], ['', '', '', '', 'Purchase register (3137)', qty(r), '', '', '', '', '']]);
    var u = URL.createObjectURL(new Blob(['\ufeff'+L.map(function(x){ return x.map(q).join(','); }).join('\r\n')], { type:'text/csv' })), a = document.createElement('a'); a.href = u; a.download = 'QC '+r.mr.replace(/[^\w-]+/g, '_')+' '+r.d+'.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(u); }, 30000);
  }
  // PASS of the entry's own buttons (warehouse): with a wrong item it is asked about before the page takes it
  document.addEventListener('click', function(e){ var b = c && c.L && !c.ph && e.target.closest && e.target.closest('#sg button'); if (!b) return; if (b.getAttribute('data-q')==='PASS' && askP()) e.stopPropagation(); else Q.msg(''); }, true);
  document.addEventListener('click', function(e){
    var b = e.target.closest && e.target.closest('button'); if (!b) return; var a = function(k){ return b.getAttribute(k); };
    if (a('data-ck')) open(a('data-ck')); else if (a('data-cby')){ by = a('data-cby'); Q.put('gwq_ckby', by); Q.draw(); } else if (a('data-cas')){ Q.put('gwq_ckas', a('data-cas')); Q.draw(); } else if (a('data-cre')){ load(1); Q.draw(); }
    if (!c || !c.L || c.ph) return;
    if (a('data-cr')!==null){ var l = b.parentNode.getAttribute('data-l'), v = +a('data-cr'); if (c.t[l]===v) delete c.t[l]; else { c.t[l] = v; if (!v) hold(); } Q.msg(''); Q.marks(); }
    else if (a('data-ca')!==null){ c.t = {}; if (a('data-ca')) c.L.forEach(function(x){ c.t[x[0]] = +a('data-ca'); }); if (a('data-ca')==='0') hold(); Q.msg(''); Q.marks(); }
    else if (b.id==='ckp'){ put1('PASS'); Q.msg(''); Q.marks(); } else if (b.id==='ckk'){ hold(); Q.msg(''); Q.marks(); }
    else if (b.id==='cks') save(); else if (b.id==='cke') save(1); else if (b.id==='ckl'){ c.saved = 1; history.back(); } else if (b.id==='ckc') csv();
  });
  window.GWCHK = { items:items, list:list, match:match, todo:todo, load:load, back:back, marks:marks, hide:hide, redraw:function(){ if (c && !c.ph && c.L){ var m = $('em').innerHTML; draw(); Q.msg(''); $('em').innerHTML = m; } }, drop:function(){ X = null; }, getK:getK, putK:putK, ver:ver }; Q.over();
})();
