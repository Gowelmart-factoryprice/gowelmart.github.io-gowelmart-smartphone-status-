// The phone as a scanner for the PC (juhain, 1 Jan 2027): how the two talk. Used by pc.html (side 'a', the PC) and pcscan.js (side 'b', the phone).
// They find each other through two letter boxes in the purchase script (action pipe: no cell, no lock, gone after 10 minutes). Then they talk directly (WebRTC), which takes milliseconds and asks the script nothing. When the network does not allow that, the scans go through the letter boxes.
// Everything in the letter boxes is locked with the key in the PC's QR code, which the script never sees. An exe can use the same later.
(function(){
  var TE = new TextEncoder(), TD = new TextDecoder(), ICE = [{ urls:'stun:stun.l.google.com:19302' }];
  function b64(u){ var s = ''; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function un(t){ var s = atob(t.replace(/-/g, '+').replace(/_/g, '/')), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function rnd(n){ return crypto.getRandomValues(new Uint8Array(n)); }
  function id(n){ return [].map.call(rnd(n), function(b){ return (b%36).toString(36); }).join(''); }
  function code(){ return id(20)+'.'+b64(rnd(16)); }
  function good(t){ var m = String(t||'').match(/(?:#p=|^)([a-z0-9]{20}\.[\w-]{22})$/); return m ? m[1] : ''; }
  // the script's web address and secret come from the private link of this browser, the same as on the phone page
  function post(b, ms){
    var L = '', T = '', D = ''; try{ L = localStorage.getItem('gwq_link')||''; D = localStorage.getItem('gwq_dev')||''; }catch(e){} T = L.split('.'); if (!T[1]) return Promise.reject(new Error('no link')); b.tok = T[1]; b.dev = D;
    var c = new AbortController(), t = setTimeout(function(){ c.abort(); }, ms); return fetch('https://script.google.com/macros/s/'+T[0]+'/exec?p=1', { method:'POST', headers:{ 'Content-Type':'text/plain;charset=utf-8' }, body:JSON.stringify(b), signal:c.signal }).then(function(r){ return r.json(); }, function(){ throw new Error('net'); }).then(function(j){ clearTimeout(t); if (!j.ok) throw new Error(j.error||'error'); return j; }, function(e){ clearTimeout(t); throw e; });
  }
  // o = { side, code, on(message, 'direct' | 'net', how old it is in ms), state(text, more), win() = the window whose clock is used (a hidden one is slowed down by Chrome) }
  function Pipe(o){
    var me = this, C = o.code.split('.'), key = crypto.subtle.importKey('raw', un(C[1]), 'AES-GCM', false, ['encrypt', 'decrypt']), from = 0, seen = {}, dead = false, peers = {}, out = [], last = Date.now(), t0 = last, bad = 0, polling = 0, gen = 0, hear = 0, ht = 0, ask = o.post||post;
    function later(f, ms){ var w = o.win && o.win()||window; return w.setTimeout(f, ms); }
    function lock(m){ var iv = rnd(12); return key.then(function(k){ return crypto.subtle.encrypt({ name:'AES-GCM', iv:iv }, k, TE.encode(JSON.stringify(m))); }).then(function(d){ var u = new Uint8Array(12+d.byteLength); u.set(iv); u.set(new Uint8Array(d), 12); return b64(u); }); }
    function open(t){ return key.then(function(k){ var u = un(t); return crypto.subtle.decrypt({ name:'AES-GCM', iv:u.slice(0, 12) }, k, u.slice(12)); }).then(function(d){ return JSON.parse(TD.decode(d)); }).catch(function(){ return null; }); }
    // one call: leaves messages for the other side and waits up to w seconds for new ones
    function call(M, w){ return Promise.all(M.map(lock)).then(function(P){ return ask({ action:'pipe', r:C[0], me:o.side, from:from, put:P, wait:w }, (w+25)*1000); }).then(function(j){ bad = 0; var N = j.m.filter(function(x){ return !seen[x[0]]; }); N.forEach(function(x){ seen[x[0]] = 1; from = Math.max(from, x[0]); }); return Promise.all(N.map(function(x){ return open(x[1]).then(function(m){ if (m && !dead) take(m, 'net', j.now-x[0]); }); })); }); }
    function gathered(pc){ return new Promise(function(ok){ if (pc.iceGatheringState==='complete') return ok(); pc.addEventListener('icegatheringstatechange', function(){ if (pc.iceGatheringState==='complete') ok(); }); later(ok, 1000); }); }
    me.last = function(){ return last; }; me.touch = function(){ last = Date.now(); if (o.side==='a') poll(); };
    me.close = function(){ var d = dc, p1 = pc1; if (d && d.readyState==='open') try{ d.send('{"t":"bye"}'); }catch(e){} dead = true; clearInterval(ht); clearTimeout(ct); dc = pc1 = null; if (p1) setTimeout(function(){ p1.close(); }, 120); Object.keys(peers).forEach(function(p){ try{ peers[p].pc.close(); }catch(e){} }); peers = {}; };
    me.direct = function(){ return o.side==='b' ? !!dc && dc.readyState==='open' : Object.keys(peers).some(function(p){ return peers[p].ok; }); };
    // ---- the PC ---- listens at its letter box while no phone is connected directly. After an hour without anything only every 10 seconds, after 12 hours not at all, until somebody touches the page
    // With two phones it goes on listening, up to an hour, for the one that is away or can't talk directly, while the other one is connected
    var away = {}; function calm(){ var n = Date.now(); return me.direct() && n>hear && !Object.keys(away).some(function(p){ return n<away[p]; }); }
    me.here = function(p){ return !!(peers[p] && peers[p].ok); };
    me.count = function(){ return Object.keys(peers).filter(function(p){ return peers[p].ok; }).length; };
    function poll(){
      if (dead || polling || o.side!=='a' || !out.length && calm()) return; var q = Date.now()-last, quick = q<36e5; if (q>432e5) return o.state('sleep'); polling = 1; var g = gen, M = out.splice(0, 5);
      call(M, calm() ? 0 : quick ? 20 : 0).then(function(){ if (g!==gen) return; polling = 0; if (!me.direct()) o.state('wait'); if (quick || out.length) poll(); else later(poll, 10000); }, function(e){ out = M.concat(out).slice(-5); if (g!==gen) return; polling = 0; bad++; o.state('err', e); if (!/no link|bad link|not approved|unknown action/.test(e.message)) later(poll, Math.min(60000, 2000*bad)); });
    }
    // the PC slept, or its network came back: the old call and the old connection are most likely dead, so it listens anew at once. A connection that still lives counts again after 8 seconds or with its next scan
    me.wake = function(){ if (dead) return; last = Date.now(); bad = 0; if (o.side==='b'){ tries = 0; if (!me.direct()){ t1 = Date.now(); me.connect(); flush(); } return; } gen++; polling = 0; var P = Object.keys(peers); P.forEach(function(p){ peers[p].ok = 0; }); o.state('wait'); poll(); later(function(){ P.forEach(function(p){ var x = peers[p]; if (x && x.pc.connectionState==='connected' && x.dc && x.dc.readyState==='open'){ x.ok = 1; o.state('direct'); } }); }, 8000); };
    var beat = Date.now(), bt = setInterval(function(){ var n = Date.now(), gap = n-beat; beat = n; if (dead) clearInterval(bt); else if (gap>30000 && o.side==='a') me.wake(); }, 5000);
    window.addEventListener('online', function(){ me.wake(); }); if (o.side==='b') document.addEventListener('visibilitychange', function(){ if (!document.hidden && !dead && !me.direct()) me.wake(); });
    // another phone is to be connected while one is: listens for it for a while
    me.listen = function(ms){ hear = Date.now()+ms; poll(); };
    function answer(m){
      var p = m.p, x = peers[p]; if (x) try{ x.pc.close(); }catch(e){} x = peers[p] = { ok:0 }; try{ x.pc = new RTCPeerConnection({ iceServers:ICE }); }catch(e){ delete peers[p]; return; }
      var gone = function(){ if (!x.ok && peers[p]!==x) return; x.ok = 0; if (peers[p]===x){ last = Date.now(); away[p] = last+36e5; o.state(me.direct() ? 'direct' : 'wait'); poll(); } }; x.gone = gone;
      x.pc.ondatachannel = function(e){ x.dc = e.channel; var up = function(){ x.ok = 1; delete away[p]; o.state('direct'); }; x.dc.onopen = up; x.dc.onclose = gone; x.dc.onmessage = function(e){ var m = JSON.parse(e.data); x.at = Date.now(); if (m.t==='bye'){ x.hb = 0; gone(); delete peers[p]; x.pc.close(); return; } if (!x.ok) up(); if (m.t==='hb'){ x.hb = 1; last = x.at; try{ x.dc.send(e.data); }catch(z){} return; } take(m, 'direct', 0, x); }; };
      x.pc.onconnectionstatechange = function(){ var s = x.pc.connectionState; if (s==='connected' && x.dc && x.dc.readyState==='open'){ x.ok = 1; o.state('direct'); } else if (/disconnected|failed|closed/.test(s)) gone(); };
      x.pc.setRemoteDescription({ type:'offer', sdp:m.sdp }).then(function(){ return x.pc.createAnswer(); }).then(function(a){ return x.pc.setLocalDescription(a); }).then(function(){ return gathered(x.pc); }).then(function(){ if (peers[p]!==x) return; out.push({ t:'answer', q:m.q, sdp:x.pc.localDescription.sdp }); push(); }).catch(function(){});
    }
    // a phone that is suddenly gone (app closed, no Wi-Fi) says nothing: its sign of life, every 1.5 seconds, is missing for 5 seconds. Then the PC listens at the letter box again
    var hl = Date.now(); if (o.side==='a') ht = setInterval(function(){ var n = Date.now(), slow = n-hl>3000; hl = n; if (slow) return; Object.keys(peers).forEach(function(p){ var x = peers[p]; if (x.ok && x.hb && n-x.at>5000) x.gone(); }); }, 1000);
    // what the PC has to say goes at once, not only when its waiting call comes back
    function push(){ var M = out.splice(0, 5); if (M.length) call(M, 0).catch(function(){ out = M.concat(out).slice(-5); later(poll, 1000); }); }
    var had = {};
    function take(m, via, age, x){
      if (o.side==='a'){ last = Date.now(); if (m.t==='offer'){ if (age<45000) answer(m); return; } if (!m.i || age>150000) return; if (via==='net' && m.p && !(peers[m.p] && peers[m.p].ok)) away[m.p] = Date.now()+36e5; var a = { t:'ack', i:m.i, r:had[m.i] }; if (!had[m.i]) a.r = had[m.i] = o.on(m, via, age+(m.g||0))||1; if (x && x.dc.readyState==='open') x.dc.send(JSON.stringify(a)); else { out.push(a); push(); } return; }
      if (m.t==='answer'){ if (pc1 && m.q===q1 && pc1.signalingState==='have-local-offer') pc1.setRemoteDescription({ type:'answer', sdp:m.sdp }).catch(function(){}); }
      else if (m.t==='ack'){ var w = wait[m.i]; if (w){ delete wait[m.i]; w.ok = 1; clearTimeout(w.t); if (todo[w.k]===w) delete todo[w.k]; o.state(via==='direct' || me.direct() ? 'direct' : 'net'); if (w.cb) w.cb(m.r, Date.now()-w.at, via); } }
    }
    // ---- the phone ---- calls the PC, and sends. Of one box only the newest message counts (k = the box)
    // the phone keeps its name, so that the PC knows it again and can tell two phones apart
    var PH = ''; if (o.side==='b'){ try{ PH = localStorage.getItem('gwq_pid')||''; if (!/^[a-z0-9]{8}$/.test(PH)) localStorage.setItem('gwq_pid', PH = id(8)); }catch(e){ PH = id(8); } }
    var pc1 = null, dc = null, q1 = '', wait = {}, todo = {}, busy = 0, tries = 0, ct = 0, miss = 0, t1 = Date.now();
    function fatal(e){ return /no link|bad link|not approved|unknown action/.test(e.message); }
    function no(){ o.state(Date.now()-t1<25000 ? 'calling' : 'nopc'); }                                                        // "does not answer" only after 25 seconds of trying; it goes on trying
    me.connect = function(){
      if (dead || o.side!=='b' || me.direct()) return; clearTimeout(ct); if (pc1) try{ pc1.close(); }catch(e){} var q = q1 = id(8), pc; try{ pc = pc1 = new RTCPeerConnection({ iceServers:ICE }); }catch(e){ pc1 = null; return; } if (!tries) o.state('calling');
      var d = pc.createDataChannel('scan'), again = function(){ if (dead || pc1!==pc) return; ct = setTimeout(me.connect, Math.min(10000, 1000*Math.pow(2, tries++))); };
      d.onopen = function(){ if (pc1!==pc) return; dc = d; tries = 0; miss = 0; var back = 0; clearTimeout(ct); clearInterval(ht); ht = setInterval(function(){ if (pc1!==pc || d.readyState!=='open') return; if (back && ++miss>3) return d.onclose(); try{ d.send('{"t":"hb"}'); }catch(e){} }, 1500); d.onmessage = function(e){ miss = 0; var m = JSON.parse(e.data); if (m.t==='hb') back = 1; else take(m, 'direct', 0); }; try{ d.send('{"t":"hb"}'); }catch(e){} o.state('direct'); flush(); }; d.onclose = function(){ if (pc1!==pc) return; clearInterval(ht); dc = null; t1 = Date.now(); Object.keys(todo).forEach(function(k){ todo[k].d = 0; }); o.state('calling'); tries = 0; ct = setTimeout(me.connect, 100); flush(); };
      pc.createOffer().then(function(f){ return pc.setLocalDescription(f); }).then(function(){ return gathered(pc); }).then(function(){ if (pc1!==pc) return; var end = Date.now()+12000, hark = function(M){ return call(M, Math.max(1, Math.round((end-Date.now())/1000))).then(function(){ if (pc1===pc && pc.signalingState!=='stable' && Date.now()<end-1000) return hark([]); }); }; return hark([{ t:'offer', p:PH, q:q, sdp:pc.localDescription.sdp }]); })
        .then(function(){ setTimeout(function(){ if (pc1===pc && !(dc && dc.readyState==='open')){ if (pc.signalingState==='stable') o.state('net'); else no(); again(); } }, pc.signalingState==='stable' ? 5000 : 200); }, function(e){ if (pc1===pc){ if (fatal(e)) o.state('err', e); else { no(); again(); } } });
    };
    me.send = function(k, m, cb){ m.i = id(10); m.p = PH; todo[k] = wait[m.i] = { k:k, m:m, cb:cb, at:Date.now() }; flush(); };
    function flush(){
      Object.keys(todo).forEach(function(k){ var w = todo[k]; if (me.direct() && !w.d){ w.d = 1; w.m.g = Date.now()-w.at; try{ dc.send(JSON.stringify(w.m)); }catch(e){} w.t = setTimeout(flush, 1600); } }); if (busy>3) return;
      var L = Object.keys(todo).map(function(k){ return todo[k]; }).filter(function(w){ return !w.f && (!me.direct() || Date.now()-w.at>1500); }).slice(0, 5); if (!L.length || busy>1 && !L.some(function(w){ return w.m.w; })) return;          // a decided number never waits behind what was only half read
      busy++; L.forEach(function(w){ w.f = 1; }); call(L.map(function(w){ w.m.g = Date.now()-w.at; return w.m; }), 8).then(function(){ busy--; L.forEach(function(w){ w.f = 0; }); var left = L.filter(function(w){ return !w.ok && todo[w.k]===w; }); left.forEach(function(w){ if (Date.now()-w.at>9e5) delete todo[w.k]; }); if (left.length) no(); if (Object.keys(todo).length) setTimeout(flush, left.length ? 1500 : 0); }, function(e){ busy--; L.forEach(function(w){ w.f = 0; }); bad++; if (fatal(e)) o.state('err', e); else no(); setTimeout(flush, Math.min(20000, 2000*bad)); });
    }
    setTimeout(function(){ if (o.side==='a') poll(); else me.connect(); }, 0);
  }
  window.GWPipe = { Pipe:Pipe, post:post, code:code, good:good, id:id };
})();
