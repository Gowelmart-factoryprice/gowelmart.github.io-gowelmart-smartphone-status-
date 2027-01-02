// "Already scanned and confirmed in the purchase scan" (juhain, 2 Jan 2027). Scan for the PC (pcscan.js) hands its boxes to add(); they wait on this phone and go to the purchase Sheet in the background, in small groups, never during the reading of a box.
// A box has no MR when it is scanned. It finds it later by its IMEI, when GoAct's list of IMEIs is there: ask() fetches the boxes of one MR, sum() says per item how many are confirmed. Used by QC check (check.js) and Scan QC (scan.js).
// Confirmed = name, storage and colour were all read for sure and are the same as GoAct's item for this IMEI. Anything less is only "scanned"; something else read for sure is a warning. Needs window.GWQ, lib/scan/core.js and name.js
(function(){
  var Q = window.GWQ, E = Q.E, KEY = 'gwq_buy', T = null, on = 0, bad = 0, L = []; try{ var x0 = JSON.parse(Q.get(KEY)||'[]'); if (Array.isArray(x0)) L = x0; }catch(e){}
  // L = groups { id, e:[boxes], f: was sent once, so nothing is added to it any more }
  function me(){ var m = Q.get('gwq_scid'); if (!/^[a-z0-9]{6,20}$/.test(m||'')){ m = (Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2)+'000000').slice(0, 10); Q.put('gwq_scid', m); } return m; }
  function team(){ var d = Q.D() && Q.D().side; return d==='p' || d==='q' ? d : Q.get('gwq_ckas')==='q' ? 'q' : 'p'; }
  function keep(){ Q.put(KEY, L.length ? JSON.stringify(L) : null); }
  function later(ms){ clearTimeout(T); T = setTimeout(flush, ms); }
  // the same box again (more of it was read, or IMEI 2 was pressed) takes the place of the one that still waits here
  function add(b){ var g = L[L.length-1], s = team(); if (!g || g.f || g.as!==s || g.e.length>=40) L.push(g = { id:Date.now().toString(36)+Math.random().toString(36).slice(2, 8), as:s, e:[] }); g.e = g.e.filter(function(x){ return !x.i.some(function(i){ return b.i.indexOf(i)>=0; }); }); g.e.push(b); while (L.length>60) L.shift(); keep(); if (!T || g.e.length===1) later(30000); }
  function flush(){ clearTimeout(T); T = null; if (on || !L.length || !Q.D()) return; var g = L[0]; on = 1; g.f = 1; keep();
    Q.ask({ action:'boxes', as:g.as, me:me(), by:Q.get('gwq_scn')||Q.myName(g.as==='q' ? 'qp' : 'hw')||'', id:g.id, e:g.e }, 45000).then(function(){ bad = 0; L = L.filter(function(x){ return x!==g; }); }, function(e){ bad++; if (/This link cannot|bad data/.test(e.message)) L = L.filter(function(x){ return x!==g; }); }).then(function(){ on = 0; keep(); if (L.length) later(bad ? Math.min(300000, 15000*bad) : 500); }); }
  window.addEventListener('online', flush); document.addEventListener('visibilitychange', function(){ if (document.hidden) flush(); }); if (L.length) later(4000);
  // ---- what it means for an MR ----
  function num(v){ var x = String(v||'').split('/'); return (+x[0].replace(/\D/g, ''))+'/'+(x[1]===undefined ? '' : /^\s*1\s*(TB)?\s*$/.test(x[1]) ? 1024 : +x[1].replace(/\D/g, '')); }
  // 1 = confirmed, -1 = another phone than GoAct has for this IMEI, 0 = not enough was read
  function fit(n, b){ var q = GWScan.parts(n), m; if (b.s!==1 || !q.v || !b.n || !b.v || !b.c) return 0; m = GWName.cmp(b.n, q.m); if (m==='other' || num(b.v)!==num(q.v) || GWName.col(b.c)!==GWName.col(q.c)) return -1; return m==='same' ? 1 : 0; }
  // X = [[item code, name, pieces]], j = the answer of the Sheet -> { ok, seen, all, I: { code: { q, ok, seen, team: 1 = all by the purchase team, bad: [{ i, t, h }] } }, bad }
  function sum(X, j){
    var o = { ok:0, seen:0, all:0, bad:[], I:{} }; if (!j || !j.B) return o; X.forEach(function(x){ var c = String(x[0]), p = o.I[c] = o.I[c]||{ n:x[1], q:0, ok:0, seen:0, team:1, bad:[] }; p.q += x[2]; });
    Object.keys(o.I).forEach(function(c){ var p = o.I[c], phone = false; ((j.G||{})[c]||[]).forEach(function(i){ var b = j.B[i], f; if (/^\d{15}$/.test(i)) phone = true; if (!b) return; p.seen++; f = fit(p.n, b); if (b.a!=='p') p.team = 0; if (f>0) p.ok++; if (f<0){ var t = [b.n, b.v, b.c].join(' '), P = { i:i, c:c, t:t, n:p.n, by:b.by, h:GWScan.points(p.n, b.n+' ('+b.v+') '+b.c, 'GoAct', 'box') }; p.bad.push(P); o.bad.push(P); } }); if (phone) o.all += p.q; o.ok += p.ok; o.seen += p.seen; }); return o;
  }
  function pcs(n){ return n+(n===1 ? ' piece' : ' pieces'); }
  function top(o, nobad){ return !o || !o.seen ? '' : (o.ok ? '<div class="cmp">&#10003; '+(o.ok>=o.all ? 'All '+pcs(o.ok) : o.ok+' of '+pcs(o.all))+' already scanned and confirmed in the purchase scan</div>' : '<div class="hint">'+pcs(o.seen)+' scanned in the purchase scan, not fully read. Please check.</div>')+(nobad ? [] : o.bad).map(function(x){ return '<div class="cmp no">'+E((x.h.h||'Another phone')+' in the purchase scan')+': the box says <b>'+E(x.t)+'</b>, GoAct has <b>'+E(x.n)+'</b>. IMEI '+E(x.i)+(x.by ? ', scanned by '+E(x.by) : '')+'</div>'; }).join(''); }
  function tag(p){ return !p || !p.seen ? '' : '<small class="tm '+(p.bad.length ? 'n">' : p.ok>=p.q ? 'y">' : '" style="padding-left:0">')+'Purchase scan: '+(p.bad.length ? p.bad.length+' not the same'+(p.ok ? ', '+p.ok+' confirmed' : '') : p.ok ? (p.ok>=p.q ? '&#10003; ' : '')+p.ok+' of '+p.q+' confirmed' : p.seen+' scanned, not fully read')+'</small>'; }
  function ask(s, d, as){ return Q.ask({ action:'boxes', s:s, d:d, as:as }, 45000); }
  window.GWBuy = { add:add, flush:flush, later:later, ask:ask, sum:sum, top:top, tag:tag, fit:fit, test:function(){ return L; } };
})();
