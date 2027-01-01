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
    var me = this, C = o.code.split('.'), key = crypto.subtle.importKey('raw', un(C[1]), 'AES-GCM', false, ['encrypt', 'decrypt']), from = 0, seen = {}, dead = false, peers = {}, out = [], last = Date.now(), t0 = last, bad = 0, polling = 0, gen = 0, ask = o.post||post;
    function later(f, ms){ var w = o.win && o.win()||window; return w.setTimeout(f, ms); }
    function lock(m){ var iv = rnd(12); return key.then(function(k){ return crypto.subtle.encrypt({ name:'AES-GCM', iv:iv }, k, TE.encode(JSON.stringify(m))); }).then(function(d){ var u = new Uint8Array(12+d.byteLength); u.set(iv); u.set(new Uint8Array(d), 12); return b64(u); }); }
    function open(t){ return key.then(function(k){ var u = un(t); return crypto.subtle.decrypt({ name:'AES-GCM', iv:u.slice(0, 12) }, k, u.slice(12)); }).then(function(d){ return JSON.parse(TD.decode(d)); }).catch(function(){ return null; }); }
    // one call: leaves messages for the other side and waits up to w seconds for new ones
    function call(M, w){ return Promise.all(M.map(lock)).then(function(P){ return ask({ action:'pipe', r:C[0], me:o.side, from:from, put:P, wait:w }, (w+25)*1000); }).then(function(j){ bad = 0; var N = j.m.filter(function(x){ return !seen[x[0]]; }); N.forEach(function(x){ seen[x[0]] = 1; from = Math.max(from, x[0]); }); return Promise.all(N.map(function(x){ return open(x[1]).then(function(m){ if (m && !dead) take(m, 'net', j.now-x[0]); }); })); }); }
    function gathered(pc){ return new Promise(function(ok){ if (pc.iceGatheringState==='complete') return ok(); pc.addEventListener('icegatheringstatechange', function(){ if (pc.iceGatheringState==='complete') ok(); }); later(ok, 2500); }); }
    me.last = function(){ return last; }; me.touch = function(){ last = Date.now(); if (o.side==='a') poll(); };
    me.close = function(){ dead = true; Object.keys(peers).forEach(function(p){ try{ peers[p].pc.close(); }catch(e){} }); peers = {}; if (pc1) pc1.close(); };
    me.direct = function(){ return o.side==='b' ? !!dc && dc.readyState==='open' : Object.keys(peers).some(function(p){ return peers[p].ok; }); };
    // ---- the PC ---- listens at its letter box while no phone is connected directly. After 15 quiet minutes only every 20 seconds, after 12 hours not at all, until somebody touches the page
    function poll(){
      if (dead || polling || o.side!=='a' || me.direct() && !out.length) return; var q = Date.now()-last, quick = q<9e5; if (q>432e5) return o.state('sleep'); polling = 1; var g = gen, M = out.splice(0, 5);
      call(M, me.direct() ? 0 : quick ? 20 : 0).then(function(){ if (g!==gen) return; polling = 0; if (!me.direct()) o.state('wait'); if (quick || out.length) poll(); else later(poll, 20000); }, function(e){ out = M.concat(out).slice(-5); if (g!==gen) return; polling = 0; bad++; o.state('err', e); if (!/no link|bad link|not approved|unknown action/.test(e.message)) later(poll, Math.min(60000, 2000*bad)); });
    }
    // the PC slept, or its network came back: the old call and the old connection are most likely dead, so it listens anew at once. A connection that still lives counts again after 8 seconds or with its next scan
    me.wake = function(){ if (dead) return; last = Date.now(); bad = 0; if (o.side==='b'){ tries = 0; if (!me.direct()) me.connect(); return; } gen++; polling = 0; var P = Object.keys(peers); P.forEach(function(p){ peers[p].ok = 0; }); o.state('wait'); poll(); later(function(){ P.forEach(function(p){ var x = peers[p]; if (x && x.pc.connectionState==='connected' && x.dc && x.dc.readyState==='open'){ x.ok = 1; o.state('direct'); } }); }, 8000); };
    var beat = Date.now(), bt = setInterval(function(){ var n = Date.now(), gap = n-beat; beat = n; if (dead) clearInterval(bt); else if (gap>30000 && o.side==='a') me.wake(); }, 5000);
    window.addEventListener('online', function(){ me.wake(); }); if (o.side==='b') document.addEventListener('visibilitychange', function(){ if (!document.hidden && !dead && !me.direct()) me.wake(); });
    function answer(m){
      var p = m.p, x = peers[p]; if (x) try{ x.pc.close(); }catch(e){} x = peers[p] = { ok:0 }; try{ x.pc = new RTCPeerConnection({ iceServers:ICE }); }catch(e){ delete peers[p]; return; }
      var gone = function(){ if (!x.ok && peers[p]!==x) return; x.ok = 0; if (peers[p]===x){ o.state('wait'); poll(); } };
      x.pc.ondatachannel = function(e){ x.dc = e.channel; var up = function(){ x.ok = 1; o.state('direct'); }; x.dc.onopen = up; x.dc.onclose = gone; x.dc.onmessage = function(e){ if (!x.ok) up(); take(JSON.parse(e.data), 'direct', 0, x); }; };
      x.pc.onconnectionstatechange = function(){ var s = x.pc.connectionState; if (s==='connected' && x.dc && x.dc.readyState==='open'){ x.ok = 1; o.state('direct'); } else if (/disconnected|failed|closed/.test(s)) gone(); };
      x.pc.setRemoteDescription({ type:'offer', sdp:m.sdp }).then(function(){ return x.pc.createAnswer(); }).then(function(a){ return x.pc.setLocalDescription(a); }).then(function(){ return gathered(x.pc); }).then(function(){ if (peers[p]!==x) return; out.push({ t:'answer', q:m.q, sdp:x.pc.localDescription.sdp }); push(); }).catch(function(){});
    }
    // what the PC has to say goes at once, not only when its waiting call comes back
    function push(){ var M = out.splice(0, 5); if (M.length) call(M, 0).catch(function(){ out = M.concat(out).slice(-5); later(poll, 1000); }); }
    var had = {};
    function take(m, via, age, x){
      if (o.side==='a'){ last = Date.now(); if (m.t==='offer'){ if (age<45000) answer(m); return; } if (!m.i || age>150000) return; var a = { t:'ack', i:m.i, r:had[m.i] }; if (!had[m.i]) a.r = had[m.i] = o.on(m, via, age+(m.g||0))||1; if (x && x.dc.readyState==='open') x.dc.send(JSON.stringify(a)); else { out.push(a); push(); } return; }
      if (m.t==='answer'){ if (pc1 && m.q===q1 && pc1.signalingState==='have-local-offer') pc1.setRemoteDescription({ type:'answer', sdp:m.sdp }).catch(function(){}); }
      else if (m.t==='ack'){ var w = wait[m.i]; if (w){ delete wait[m.i]; w.ok = 1; clearTimeout(w.t); if (todo[w.k]===w) delete todo[w.k]; o.state(via==='direct' || me.direct() ? 'direct' : 'net'); if (w.cb) w.cb(m.r, Date.now()-w.at, via); } }
    }
    // ---- the phone ---- calls the PC, and sends. Of one box only the newest message counts (k = the box)
    var PH = id(8), pc1 = null, dc = null, q1 = '', wait = {}, todo = {}, busy = 0, tries = 0, ct = 0;
    me.connect = function(){
      if (dead || o.side!=='b' || me.direct()) return; clearTimeout(ct); if (pc1) try{ pc1.close(); }catch(e){} var q = q1 = id(8), pc; try{ pc = pc1 = new RTCPeerConnection({ iceServers:ICE }); }catch(e){ pc1 = null; return; } if (!tries) o.state('calling');
      var d = pc.createDataChannel('scan'), again = function(){ if (dead || pc1!==pc) return; ct = setTimeout(me.connect, Math.min(60000, 3000*Math.pow(2, tries++))); };
      d.onopen = function(){ if (pc1!==pc) return; dc = d; tries = 0; clearTimeout(ct); o.state('direct'); flush(); }; d.onmessage = function(e){ take(JSON.parse(e.data), 'direct', 0); }; d.onclose = function(){ if (pc1!==pc) return; dc = null; o.state('lost'); tries = 0; again(); };
      pc.createOffer().then(function(f){ return pc.setLocalDescription(f); }).then(function(){ return gathered(pc); }).then(function(){ if (pc1===pc) return call([{ t:'offer', p:PH, q:q, sdp:pc.localDescription.sdp }], 12); })
        .then(function(){ setTimeout(function(){ if (pc1===pc && !(dc && dc.readyState==='open')){ o.state(pc.signalingState==='stable' ? 'net' : 'nopc'); again(); } }, 7000); }, function(e){ if (pc1===pc){ o.state('err', e); if (!/no link|bad link|not approved|unknown action/.test(e.message)) again(); } });
    };
    me.send = function(k, m, cb){ m.i = id(10); todo[k] = wait[m.i] = { k:k, m:m, cb:cb, at:Date.now() }; flush(); };
    function flush(){
      Object.keys(todo).forEach(function(k){ var w = todo[k]; if (me.direct() && !w.d){ w.d = 1; w.m.g = Date.now()-w.at; try{ dc.send(JSON.stringify(w.m)); }catch(e){} w.t = setTimeout(flush, 1600); } }); if (busy>1) return;
      var L = Object.keys(todo).map(function(k){ return todo[k]; }).filter(function(w){ return !w.f && (!me.direct() || Date.now()-w.at>1500); }).slice(0, 5); if (!L.length) return;
      busy++; L.forEach(function(w){ w.f = 1; }); call(L.map(function(w){ w.m.g = Date.now()-w.at; return w.m; }), 8).then(function(){ busy--; L.forEach(function(w){ w.f = 0; }); var left = L.filter(function(w){ return !w.ok && todo[w.k]===w; }); left.forEach(function(w){ if (Date.now()-w.at>60000) delete todo[w.k]; }); if (left.length) o.state('nopc'); if (Object.keys(todo).length) setTimeout(flush, left.length ? 1500 : 0); }, function(e){ busy--; L.forEach(function(w){ w.f = 0; }); bad++; o.state('err', e); setTimeout(flush, Math.min(20000, 2000*bad)); });
    }
    setTimeout(function(){ if (o.side==='a') poll(); else me.connect(); }, 0);
  }
  window.GWPipe = { Pipe:Pipe, post:post, code:code, good:good, id:id };
})();
