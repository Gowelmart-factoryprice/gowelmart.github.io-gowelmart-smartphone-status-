// "Scan for the PC" (juhain, 1 Jan 2027): during purchase entry the phone scans the box and the PC shows name, variant, colour and IMEI on top of Gofrugal (pc.html), so that a wrong selection is seen before it is saved. No MR, no counting in the Sheet, nothing is kept.
// Uses lib/scan as it is (camera, reader, rules). Sure = name, variant and colour each read the same twice and GoAct has exactly such an item, or a product barcode that is known from that. Everything else is shown as not sure.
// IMEI 1 is sent. IMEI 2 only when the person presses it.
(function(){
  var Q = window.GWQ, E = Q.E, K = window.GWScanCam, D = null, P = null, B = null, look, warn, N = null, M = [], CO = null, ord = {}, no = {}, done = {}, turn = 0, reading = 0, st = 'calling', n = 0, PE = {}; try{ PE = JSON.parse(Q.get('gwq_pce')||'{}'); }catch(e){}
  var $ = function(i){ return document.getElementById(i); }, css = document.createElement('style');
  css.textContent = '#gwc{position:fixed;inset:0;z-index:60;overflow:auto;background:var(--bg);color:var(--ink);padding:calc(10px + env(safe-area-inset-top)) 12px calc(24px + env(safe-area-inset-bottom))}#gwc>div{max-width:560px;margin:0 auto}#gwc .h{display:flex;align-items:center;gap:10px;margin:0 0 8px}#gwc .h b{font-size:18px}#gwc button{min-height:48px;padding:0 14px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--ink);font:inherit;font-weight:700}#gwc .K{background:var(--brand);border-color:var(--brand);color:var(--on)}#gwc .r{display:flex;gap:8px;margin:8px 0}#gwc .r>*{flex:1}#gwc .v{position:relative;height:min(40vh,330px);border-radius:14px;overflow:hidden;background:#000}#gwc video{width:100%;height:100%;object-fit:cover;display:block}#gwc .v button{position:absolute;top:10px;left:10px;border:0;background:#000000b0;color:#fff}#gwc .p{margin:0 0 8px;padding:9px 12px;border-radius:10px;font-size:14px;font-weight:600;background:var(--hbg);color:var(--hfg)}#gwc .p.g{background:var(--okbg);color:var(--okfg)}#gwc .p.r{background:var(--lbg);color:var(--lfg);display:block}#gwc .c{margin:8px 0;padding:11px 13px;border:1px solid var(--line);border-radius:12px;background:var(--card);overflow-wrap:anywhere;min-height:118px}#gwc .c>b{display:block;font-size:20px;line-height:1.25}#gwc .c>i{display:block;font-style:normal;font-size:17px;font-weight:700;margin-top:2px}#gwc .c>span{display:block;margin-top:5px;font-size:14px}#gwc .c.g{background:var(--okbg);color:var(--okfg);border-color:transparent}#gwc .c.a{background:var(--hbg);color:var(--hfg);border-color:transparent}#gwc .m{color:var(--mut);font-size:13.5px;margin:6px 0}'; document.head.appendChild(css);
  // ---- what the box says ----
  // GoAct writes MARBLEBLACK: shown as MARBLE BLACK
  function spaced(c){ return String(c||'').replace(/^([A-Z]{3,}?)(BLACK|BLUE|GREEN|WHITE|GOLDEN|GOLD|SILVER|GREY|GRAY|PURPLE|PINK|YELLOW|ORANGE|VIOLET|BROWN|CYAN|TEAL|LAVENDER|BRONZE|COPPER|TITANIUM|MINT|BEIGE|RED)$/, '$1 $2'); }
  function keep(O){ var A = Object.keys(O).sort(function(a, b){ return O[b]-O[a]; }); return A.length && O[A[0]]>=2 && (A.length<2 || O[A[0]]>=3*O[A[1]]) ? A[0] : ''; }
  function best(O){ return Object.keys(O).sort(function(a, b){ return O[b]-O[a]; })[0]||''; }
  function cols(){ if (CO) return CO; var o = {}; Object.keys(N||{}).forEach(function(c){ var q = GWScan.parts(N[c]); if (q.v && q.c) o[GWName.col(q.c)] = 1; }); return N ? CO = o : o; }
  function brand(t){ if (!t || !N) return ''; var m = GWName.key(t).m, B = {}; Object.keys(N).forEach(function(c){ var q = GWScan.parts(N[c]), y = q.v && GWName.key(q.m); if (y && y.b && y.m===m) B[y.b] = 1; }); B = Object.keys(B); return B.length===1 ? B[0]+' '+t : ''; }
  // the item GoAct has with exactly this name, variant and colour; the normal one rather than DEMO or FP-
  function item(nm, v, c){ if (!N || !nm || !v || !c) return ''; var f = GWName.find({ name:nm, variant:v, colour:[c] }, N), L = f.whole ? f.L : []; return L.filter(function(x){ return !/^(DEMO |FP-)/.test(N[x]); })[0]||L[0]||''; }
  function known(e){ var x = e && (window.GWSCN && GWSCN.eans ? GWSCN.eans()[e] : ''), p = PE[e]; return x && N && N[x] ? x : p && p.k>=2 && N && N[p.c] ? p.c : ''; }
  // b -> { s: 1 sure, 0 still reading, -1 not sure; nm, v, c; im, w: 1 / 2 = which IMEI, 0 = not decided }
  function told(b){
    var o = { t:'box', b:b.id, s:0, nm:'', v:'', c:'', im:'', w:0, d:b.dup ? 1 : 0 }, k = known(b.ean), a = keep(b.N), v = keep(b.V), c = keep(b.K), x = !k && item(a, v, c), h = k||x, p;
    if (h && GWScan.parts(N[h]).v){ p = GWScan.parts(N[h]); o.s = 1; o.nm = p.m.replace(/^-/, '').trim(); o.v = p.v; o.c = spaced(p.c); if (x && b.ean && !b.learnt){ b.learnt = 1; var l = PE[b.ean]; PE[b.ean] = { c:x, k:l && l.c===x ? l.k+1 : 1 }; var A = Object.keys(PE); if (A.length>1500) delete PE[A[0]]; Q.put('gwq_pce', JSON.stringify(PE)); } }
    else { p = PE[b.ean]; p = p && N && N[p.c] && !a && !v && !c ? GWScan.parts(N[p.c]) : null; o.nm = p ? p.m : a||best(b.N)||b.tac||''; o.h = !p && !a && !best(b.N) && b.tac ? 1 : 0; o.v = p ? p.v : v||best(b.V); o.c = p ? spaced(p.c) : b.col[c]||spaced(c||best(b.K)); o.s = b.slow ? -1 : 0; if (a && v && c && b.slow) o.x = 1; }
    var i = which(b); o.im = i[0]; o.w = i[1]; o.r = b.im.slice(); return o;
  }
  // IMEI 1 = printed so beside the number, or the upper / left one when both were in one picture. One number alone can be either: the person says it
  function which(b){
    if (b.use) return b.use; var L = b.im, one = L.filter(function(i){ return no[i]===1; })[0]; if (one) return [one, 1]; var two = L.filter(function(i){ return no[i]===2; }); if (two.length && L.length===2) return [L.filter(function(i){ return no[i]!==2; })[0], 1];
    for (var i = 0; i < L.length; i++) for (var j = 0; j < L.length; j++) if (i!==j && ord[L[i]+L[j]]) return [L[i], 1]; return ['', 0];
  }
  function mates(a, b){ return a.slice(0, 8)===b.slice(0, 8) && Math.abs(+a.slice(8, 14)-b.slice(8, 14))<=20 || a.slice(0, 5)===b.slice(0, 5) && a.slice(0, 8)!==b.slice(0, 8) && Math.abs(+a.slice(8, 14)-b.slice(8, 14))<=2; }
  function start(now){ var b = B = { id:GWPipe.id(8), im:[], ean:'', N:{}, V:{}, K:{}, col:{}, at:now, sn:now, t0:Date.now() }; setTimeout(function(){ b.slow = 1; if (B===b) tell(); }, 8000); return b; }
  function got(r, now){
    if (r.two) return note('Two boxes in the picture. Show one box at a time.'); if (!r.im.length && !r.ean) return; var I = r.im.slice(0, 2), b = B;
    if (I.length){ var mine = b && b.im.some(function(i){ return I.indexOf(i)>=0; }); if (b && b.im.length && !mine && !(b.im.length===1 && I.length===1 && mates(b.im[0], I[0]))) b = null; if (b && !b.im.length && (now-b.sn>12000 || r.ean && b.ean && r.ean!==b.ean)) b = null; }
    else if (b && (b.ean ? b.ean!==r.ean : now-b.sn>12000)) b = null; else if (b && b.ean===r.ean) return;
    if (!b){ b = start(now); note(''); } I.forEach(function(i){ if (b.im.indexOf(i)<0 && b.im.length<2) b.im.push(i); }); if (r.ean) b.ean = b.ean||r.ean; b.sn = now;
    if (I.length && !b.hit){ b.hit = 1; K.sound('tick'); if (GWBox.own) GWBox.own(b.im[0]).then(function(t){ if (t){ b.tac = t; if (B===b) tell(); } }).catch(function(){}); } b.im.forEach(function(i){ if (done[i] && done[i]!==b && done[i].cnt) b.dup = 1; else done[i] = b; }); tell(); read();
  }
  function full(b){ var o = told(b); return o.s===1 && (o.w || !b.im.length); }
  // reads the print while something is not settled: variant and colour only with a barcode of this box in view, the name also from the front within 15 seconds
  function read(){
    var b = B; if (reading || !b || !K.on() || full(b) && b.im.length || Date.now()-b.t0>45000) return; var lab = Date.now()-b.sn<1500, now = Date.now(); if (!lab && now-b.sn>15000) return;
    var cb = function(L){ reading = 0; if (B===b && L && L.length) heard(b, L, lab && Date.now()-b.sn<2500+(Date.now()-now)); setTimeout(read, L ? 60 : 300); }; reading = 1;
    if (K.canText()){ if (!K.text(cb)){ reading = 0; setTimeout(read, 200); } return; } if (K.native()){ reading = 0; return; } var g = K.grab(lab ? 2200 : 1400); if (!g){ reading = 0; return void setTimeout(read, 250); }
    (lab ? GWModel.lines(g, turn, function(L){ L = L.filter(sharp); var o = GWBox.parse(L, cols()); return !!(o.variant && o.colour.length && GWBox.name(L) && (which(b)[1] || !b.im.length)); }) : GWModel.big(g)).catch(function(){ return null; }).then(cb);
  }
  // "IMEI1: 86..." printed beside the barcode says which one it is. Some labels (realme C61) have one barcode below both printed numbers: then the printed number that is not the barcode's tells that the barcode is the other one. A misread digit fails the check digit
  function labels(b, L){
    var T = L.filter(function(l){ return l[1]>=45; }).map(function(l){ return String(l[0]).toUpperCase(); }); T = T.concat(T.slice(1).map(function(t, i){ return T[i]+' '+t; }));
    T.forEach(function(t){ var r = /[IL1|]ME[IL1|]\s*\(?([12IL|])\)?\s*[:.;,]?\s*((?:[\dOQ][ -]?){15})(?!\d)/g, m; while ((m = r.exec(t))){ var d = m[2].replace(/[OQ]/g, '0').replace(/\D/g, ''), w = m[1]==='2' ? 2 : 1; if (!GWScan.luhn(d)) continue; if (b.im.indexOf(d)>=0) no[d] = w; else if (b.im.length===1 && !no[b.im[0]] && mates(d, b.im[0])) no[b.im[0]] = 3-w; } });
  }
  function sharp(l){ return l[1]>=70; }
  function heard(b, L, lab){
    var sig = function(){ return JSON.stringify([told(b), b.im.map(function(i){ return no[i]||0; })]); }, was = sig(); labels(b, L);
    L = L.filter(sharp); var o = GWBox.parse(L, cols()), a = GWBox.name(L), r = a ? '' : GWBox.bare(L), add = function(O, k){ if (k) O[k] = (O[k]||0)+1; }; if (lab){ b.bd = GWBox.brandOf(L)||b.bd; b.code = o.code.concat(b.code||[]).slice(0, 4); } if (r) a = b.bd ? b.bd+' '+r : brand(r); add(b.N, a); if (a && GWBox.agrees(a, b.code||[])) add(b.N, a); if (lab){ add(b.V, o.variant); var c = o.colour[0], k = c && GWName.col(c); add(b.K, k); if (k) b.col[k] = c; } if (sig()!==was) tell();
  }
  // ---- to the PC ----
  function tell(){ var b = B; if (!b) return draw(); if (!b.cnt && !b.dup && which(b)[1]){ b.cnt = 1; n++; } if (b.slow && b.im.length && !which(b)[1] && !b.hm){ b.hm = 1; K.sound('hm'); } var o = told(b), j = JSON.stringify(o); if (b.sent!==j){ b.sent = j; if (o.s===1 && !b.ok1){ b.ok1 = 1; K.sound('done'); } if (P) P.send(b.id, o, function(r, ms){ b.pc = r; if (!b.ms) b.ms = ms; if (B===b) draw(); }); b.pc = 0; } draw(); }
  function use(w){ if (!B || !B.im.length) return; var L = B.im, i = L.length===2 ? L.filter(function(x){ return no[x]===w; })[0]||(w===2 ? L[1] : L[0]) : L[0]; B.use = [i, w]; if (L.length===1) no[i] = w; tell(); }
  function link(c){ if (P) P.close(); Q.put('gwq_pcr', c); st = 'calling'; P = new GWPipe.Pipe({ side:'b', code:c, post:function(b, ms){ return Q.ask(b, ms); }, on:function(){}, state:function(s, e){ st = s; if (s==='err') st = 'err:'+(/unknown action/.test(e.message) ? 'The Sheet still has an older script. Try again in a few minutes.' : Q.why(e)); draw(); } }); if (B){ B.sent = ''; tell(); } draw(); }
  function pair(k){ for (var i = 0; i < k.length; i++){ var c = /#p=/.test(k[i].text) && GWPipe.good(k[i].text); if (c){ if (c!==Q.get('gwq_pcr') || !P){ K.sound('done'); B = null; n = 0; done = {}; link(c); note(''); } return true; } } return false; }
  // ---- the screen ----
  function note(t){ if ($('gcw')){ $('gcw').hidden = !t; $('gcw').innerText = t||''; } }
  function draw(){
    if (!D) return; var s = $('gcs'), t = !P ? ['', 'Not connected to a PC yet'] : st==='direct' ? ['g', 'Connected to the PC'] : st==='net' ? ['g', 'Connected to the PC through the internet (about 2 seconds slower)'] : st==='nopc' ? ['r', 'The PC does not answer. Is the page open there?'] : st.slice(0, 4)==='err:' ? ['r', st.slice(4)] : ['', 'Connecting to the PC...']; s.className = 'p '+t[0]; s.innerText = t[1];
    var c = $('gcr'), b = B, o = b && told(b), h = ''; $('gcu').hidden = !(b && b.im.length && !o.w); $('gc1').hidden = !!(b && b.im.length===1 && no[b.im[0]]===2); $('gcb').hidden = !P; if (!P){ c.className = 'c'; c.innerHTML = '<b>Point at the QR code on the PC</b><span>On the PC: open the same Purchase or Warehouse link in Chrome, then Scan QC, then "Show phone scans on this PC".</span>'; return; }
    if (!b){ c.className = 'c'; c.innerHTML = '<b>Show a box</b><span>Hold the label with IMEI, name and colour in the picture.</span>'; return; }
    c.className = 'c '+(o.s===1 && o.w ? 'g' : o.s<0 || b.im.length && !o.w && b.slow ? 'a' : ''); h = '<b>'+E(o.nm && !o.h ? o.nm : 'Name not read yet')+'</b><i>'+E([o.v||'RAM / storage ?', o.c||'colour ?'].join(' \u00b7 '))+'</i><span>'+(!b.im.length ? 'Now show the IMEI.' : o.w ? 'IMEI '+o.w+': ...'+E(o.im.slice(-5)) : (no[b.im[0]]===2 ? '<b>This barcode is IMEI 2</b>, ...'+E(b.im[0].slice(-5))+'. Show the barcode of IMEI 1, or press Use IMEI 2.' : '<b>Is ...'+E(b.im[0].slice(-5))+' IMEI 1 or IMEI 2?</b> Look at the box and press. Until then nothing is typed or counted on the PC.'))+'</span>'
      + (b.dup ? '<span><b>This box was scanned before.</b></span>' : '')+(o.s===0 ? '<span>Reading name, variant and colour...</span>' : o.s<0 ? '<span>'+(!keep(b.N) && keep(b.V) && keep(b.K) ? 'Now show the front with the name.' : o.x ? 'The item list has no such item. The PC shows it as not sure.' : 'Not sure. Hold the label closer and still. The PC shows it as not sure.')+'</span>' : '')+'<span>'+(b.pc ? '&#10003; On the PC'+(b.ms ? ', '+(b.ms/1000).toFixed(1)+' s' : '') : 'Sending...')+(n ? ' &middot; '+n+' box'+(n>1 ? 'es' : '') : '')+'</span>'; c.innerHTML = h;
  }
  function cam(){ note(''); $('gcv').hidden = false; $('gcg').hidden = true; look = new GWScan.Look({ sure:function(v){ return !!known(v); }, doubt:function(){ return true; } }); warn = new K.Warn();
    K.open($('gcvv'), { up:function(t){ var b = $('gcl'); if (b){ b.hidden = !t; b.onclick = t; } }, end:off, fail:function(e){ off(); note(e.name==='NotAllowedError' ? 'The camera is not allowed. Allow it for this page in the phone\'s settings, then press Start.' : 'The camera did not open. Close other apps that use it and press Start.'); },
      on:function(k, q, now){ if (!D) return off(); if (k.length && pair(k) || !P) return; if (k.length){ if (typeof k[0].a==='number') turn = k[0].a; }
        var I = []; k.forEach(function(c){ var p = GWScan.parse(c.text, c.format); (p.imei||[]).forEach(function(i, j){ if (!I.some(function(x){ return x.i===i; })) I.push({ i:i, x:c.x, y:c.y+j*.001, one:p.one }); }); if (B && (p.ean && p.ean===B.ean || (p.imei||[]).some(function(i){ return B.im.indexOf(i)>=0; }))) B.sn = now; });
        if (I.length===2){ var z = I[0].one && I[1].one ? I : I.slice().sort(function(a, b){ return Math.abs(a.y-b.y)>.03 ? a.y-b.y : a.x-b.x; }); if (!ord[z[1].i+z[0].i]) ord[z[0].i+z[1].i] = 1; }
        var r = look.put(k, now); if (r) got(r, now); else if (I.length===2 && B && B.sent && B.im.length===2 && !told(B).w) tell(); var w = warn.feed(k, q, now, !!r); if (w && (!B || !B.im.length)) note(w[0]+'. '+w[1]); else if (r && !r.two) note(''); if (B && !reading) read(); } }); }
  function off(){ K.close(); if ($('gcv')){ $('gcv').hidden = true; $('gcg').hidden = false; } }
  function open(){
    if (D) return; K.wake(); K.warm(); K.easy = null; if (!K.app()) GWModel.load().catch(function(){}); B = null; D = document.createElement('div'); D.id = 'gwc';
    D.innerHTML = '<div><div class="h"><button id="gcx">&#8592; Back</button><b>Scan for the PC</b></div><div class="p" id="gcs" role="status"></div><div class="v" id="gcv" hidden><video id="gcvv" playsinline muted autoplay></video><button id="gcl" hidden>Light</button></div><button class="K" id="gcg" style="width:100%">Start the camera</button><div class="p" id="gcw" role="status" style="margin-top:8px" hidden></div><div class="c" id="gcr" aria-live="polite"></div><div class="r" id="gcu" hidden><button id="gc1">It is IMEI 1</button><button class="K" id="gc2">Use IMEI 2</button></div><div id="gcb"><div class="r"><button id="gcn">Next box</button><button id="gc0">New purchase</button></div><div class="m">The next box starts by itself when its IMEI is read. "New purchase" counts from 1 again. Nothing is saved.</div><button id="gcd" style="width:100%">Connect to another PC</button></div></div>';
    document.body.appendChild(D); document.body.style.overflow = 'hidden'; history.pushState({ ed:1 }, ''); $('gcx').onclick = function(){ history.back(); }; $('gcg').onclick = cam; $('gc1').onclick = function(){ use(1); }; $('gc2').onclick = function(){ use(2); };
    $('gcn').onclick = function(){ B = null; if (look) look.reset(); draw(); }; $('gc0').onclick = function(){ B = null; n = 0; done = {}; ord = {}; no = {}; if (look) look.reset(); if (P) P.send('new', { t:'new' }); draw(); }; $('gcd').onclick = function(){ if (P) P.close(); P = null; B = null; Q.put('gwq_pcr', null); draw(); };
    (window.GWSCN ? GWSCN.phones() : Promise.resolve(null)).then(function(x){ N = x; if (!N) note('The item list did not load. Names are shown as not sure.'); });
    // the product barcodes that are known already; the newest purchase is only the way to ask for them
    var r = Q.D().rows[0]; if (r && Object.keys(GWSCN.eans()).length<1) Q.ask({ action:'scan', s:r.s, as:Q.D().side==='q' ? 'q' : 'p', me:GWPipe.id(10), by:'', v:-1, id:'', e:[], full:1, bye:1 }, 45000).then(function(j){ var Z = GWSCN.eans(); if (j.E) Object.keys(j.E).forEach(function(e){ Z[e] = Z[e]||j.E[e]; }); }, function(){});
    var c = GWPipe.good(Q.get('gwq_pcr')); if (c) link(c); draw(); cam();
  }
  function back(){ if (!D) return false; off(); if (P) P.close(); P = null; D.remove(); D = null; B = null; document.body.style.overflow = ''; return true; }
  document.addEventListener('visibilitychange', function(){ if (!D) return; if (document.hidden){ if (K.on()) off(); } else if (P && !P.direct()) P.connect(); }); window.addEventListener('pagehide', function(){ if (D) K.close(); });
  window.GWPcs = { open:open, back:back, test:{ box:function(){ return B; }, told:function(){ return B && told(B); } } };
})();
