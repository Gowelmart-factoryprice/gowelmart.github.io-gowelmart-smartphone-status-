// The camera, the sounds and the advice of the barcode scan (Scan QC in qc/, and scantest/). One reader for both.
(function(){
  var base = (document.currentScript && document.currentScript.src || '').replace(/[^\/]*$/, ''), W, wait = {}, seq = 0, ac = null, me = window.GWScanCam = { bad:null, T:[] }, run = 0, stream = null, v = null, cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently:true });
  // ---- sounds ---- phones allow them only after a tap: wake() belongs into the tap on Scan
  me.wake = function(){ try{ ac = ac||new (window.AudioContext||window.webkitAudioContext)(); if (ac.state!=='running') ac.resume(); }catch(e){} };
  // tick = counted, done = an item or the MR is complete, no = wrong, twice = was scanned already, hm = look at the phone
  var S = { tick:[['square', 2300, 0, .028, .3], ['sine', 1500, .012, .05, .35]], done:[['square', 2300, 0, .028, .3], ['sine', 1320, .09, .09, .3], ['sine', 1760, .18, .14, .3]], no:[['square', 220, 0, .2, .28], ['square', 165, .24, .34, .28]], twice:[['sine', 620, 0, .08, .35], ['sine', 620, .14, .08, .35]], hm:[['sine', 880, 0, .1, .25]], half:[['sine', 1200, 0, .04, .18]] }, V = { tick:35, done:[35, 60, 60], no:[200, 90, 320], twice:[60, 70, 60], hm:45, half:15 };
  me.sound = function(k){ me.last = k; try{ if (ac) S[k].forEach(function(n){ var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime+n[2]; o.type = n[0]; o.frequency.value = n[1]; g.gain.setValueAtTime(n[4], t); g.gain.exponentialRampToValueAtTime(.001, t+n[3]); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t+n[3]+.02); }); }catch(e){} try{ if (navigator.vibrate) navigator.vibrate(V[k]); }catch(e){} };
  // ---- reading ----
  function start(){ if (W) return; W = new Worker(base+'reader.js?v=3'); var f = function(){ W = null; wait = {}; if (me.bad) me.bad(); }; W.onmessage = function(e){ var m = e.data; if (m.bad) return f(); if (m.up) return; var g = wait[m.id]; delete wait[m.id]; if (g) g(m); }; W.onerror = f; }
  me.warm = start;
  function read(c, x, q, cb){ start(); var d = x.getImageData(0, 0, c.width, c.height), id = ++seq; wait[id] = cb; W.postMessage({ id:id, w:c.width, h:c.height, q:q, d:d.data.buffer }, [d.data.buffer]); }
  // one picture (a photo): cb(codes, canvas)
  me.still = function(src, w, h, cb){ var k = Math.min(1, 2200/Math.max(w, h)), c = document.createElement('canvas'), x = c.getContext('2d'); if (Math.max(w, h)<1000) k = 1200/Math.max(w, h); c.width = Math.round(w*k); c.height = Math.round(h*k); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height); read(c, x, 1, function(m){ cb(m.codes, c, m.q); }); };
  // only the part that is on the screen, as sharp as the camera gives it
  function grab(px){ var w = v.videoWidth, h = v.videoHeight, bw = v.clientWidth, bh = v.clientHeight, s = Math.max(bw/w, bh/h), cw = Math.min(w, bw/s), ch = Math.min(h, bh/s), k = Math.min(1, (px||1600)/Math.max(cw, ch)); cv.width = Math.round(cw*k); cv.height = Math.round(ch*k); cx.drawImage(v, (w-cw)/2, (h-ch)/2, cw, ch, 0, 0, cv.width, cv.height); return cv; }
  me.grab = function(){ return run && !nat && v.videoWidth ? grab() : null; };
  // the sharpest picture the phone gives, so that the box need not be so close (juhain, 1 Jan 2027: "I need to be so close"); a phone that gets slow by it goes back to the smaller one
  var big = true, gt = [], none = 0; try{ big = localStorage.getItem('gwq_cam')!=='s'; }catch(e){}
  // ---- the phone's own camera ---- the Purchase and Warehouse apps (1.3 and later) show it on top of the page and only read the codes: window.GWScanCamApp, agreed on with the app. Everywhere else, and when it does not start, the web camera is used
  var nat = null, noapp = false; function app(){ try{ return !noapp && window.GWScanCamApp && window.GWScanCamApp.v()>=1 ? window.GWScanCamApp : null; }catch(e){ return null; } }
  me.app = app; me.native = function(){ return !!nat; }; me.mark = function(c, ms){ try{ if (nat) nat.a.mark(c, ms||600); }catch(e){} };
  function rect(){ var r = v.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(function(x){ return Math.round(x); }); }
  me.shape = shape; function put(){ if (!nat) return; var r = rect(), k = r.join(); if (k!==nat.r){ nat.r = k; place('place', nat, r); } }
  window.addEventListener('scroll', put, true); window.addEventListener('resize', put);
  function place(k, x, r){ if (looks()) x.a[k](x.id, r[0], r[1], r[2], r[3], { r:0, light:true, shape:true }); else x.a[k](x.id, r[0], r[1], r[2], r[3]); }
  function openApp(a, el, o){
    el.style.maxHeight = ''; var my = run, box = el.parentNode, lit = false, x = nat = { a:a, id:my, o:o, r:'', box:box }; box.classList.add('nat'); dress(); var r = rect(); x.r = r.join();
    function web(){ if (nat!==x) return; noapp = true; me.close(); me.open(el, o); } x.web = web; x.w = setTimeout(web, 4000); x.t = setInterval(put, 120);
    x.up = function(has){ clearTimeout(x.w); torch(has ? function(){ lit = !lit; try{ a.light(lit); }catch(e){} return lit; } : null); }; x.lit = function(on){ lit = on; lamp(on); };
    try{ place('open', x, r); }catch(e){ web(); }
  }
  window.GWCamState = function(id, s, m){ var x = nat; if (!x || x.id!==id) return; if (s==='asking') clearTimeout(x.w); else if (s==='up') x.up(m && m.light); else if (s==='busy') x.web(); else if (s==='light') x.lit(!!(m && m.on)); else if (s==='shape') shape(); else if (s==='denied'){ me.close(); x.o.fail({ name:'NotAllowedError' }); } else if (s==='end'){ me.close(); if (x.o.end) x.o.end(); } };
  window.GWCodesOn = function(id, L, q){ var x = nat; if (!x || x.id!==id || run!==id || document.hidden) return; clearTimeout(x.w); var n = Date.now(), c = (L||[]).map(function(k){ return { text:String(k[0]), format:String(k[1]), x:+k[2]||0, y:+k[3]||0, a:typeof k[4]==='number' ? k[4] : undefined }; }); q = q||null; me.tick(c, q, n, q && q.ms); x.o.on(c, q, n); };
  // the printed text, when the app can read it (v 2): one picture, away from the barcodes. cb(lines or null); false = not possible here
  me.canText = function(){ try{ return !!nat && nat.a.v()>=2; }catch(e){ return false; } };
  // no answer: asked again. How long it waits goes by how long this phone takes
  // the app's text reader gives no answer twice: its camera and reader are started again; when that does not help twice either, the web camera and its reader take over
  // app 1.4 always answers by itself (2 s, weak phones 15 s); the first text of 1.3 can take long, its reader is still loading
  var dead = 0; function again(x, n){ if (n>4) return x.web(); var r = rect(); try{ x.a.close(x.id); }catch(e){} run = x.id = ++seq; setTimeout(function(){ if (nat!==x) return; clearTimeout(x.w); x.w = setTimeout(x.web, 5000); try{ place('open', x, r); }catch(e){ x.web(); } }, 350); }
  var tms = 0, tx2 = null; me.text = function(cb){ var x = nat, t; try{ if (!x || tx2 || !(x.a.v()>=2)) return false; t = tx2 = { id:x.id, at:Date.now(), cb:function(L){ if (tx2!==t) return; tx2 = null; clearTimeout(t.w); if (L){ dead = 0; tms = Math.max(Date.now()-t.at, tms*.7); } cb(L); } }; t.w = setTimeout(function(){ var n = ++dead; t.cb(null); if (n%2===0 && nat===x) again(x, n); }, looks() ? 16000 : (navigator.hardwareConcurrency||8)<=4 ? (tms ? Math.max(5000, Math.min(15500, tms*4)) : 15500) : tms ? Math.max(2500, Math.min(6000, tms*3)) : 12000); x.a.read(x.id); return true; }catch(e){ tx2 = null; return false; } };
  window.GWTextOn = function(id, L, q){ var W = q && q.w>0 && q.h>0 ? q.w/q.h : 0; if (tx2 && tx2.id===id) tx2.cb(Array.isArray(L) ? L.map(function(l){ return [String(l[0]), l[1]>=0 ? +l[1] : 80, W && l[5]>0 ? (l[4]>1 ? 1 : W)*l[4]/l[5] : 0]; }) : null); };
  // ---- the picture on the screen ---- the same big one for every scan screen (juhain, 1 Jan 2027: "the camera is too small ... option to changes aspect ratios and make default one more clean and bigger"): edge to edge, in three sizes kept on this phone. Light and size are small round buttons on it.
  // The app lies on top of the page, so nothing of the page can be on the picture: app 1.4 (looks) draws the two buttons itself, for 1.3 they stand in a thin line below it
  var SH = ['n', 't', 'f'], SN = { n:'Normal', t:'Tall', f:'Full' }, sh = 'n'; try{ sh = localStorage.getItem('gwq_shape')||'n'; }catch(e){} if (!SN[sh]) sh = 'n';
  function looks(){ try{ return !!(nat && nat.a.looks && nat.a.looks()>=1); }catch(e){ try{ return !!(nat && nat.a.looks>=1); }catch(z){ return false; } } }
  function shape(){ sh = SH[(SH.indexOf(sh)+1)%3]; try{ localStorage.setItem('gwq_shape', sh); }catch(e){} dress(); if (nat) nat.r = ''; put(); }
  function dress(){ var b = v && v.parentNode; if (!b) return; b.classList.add('gwv'); SH.forEach(function(k){ b.classList.toggle('gw-'+k, k===sh); }); b.classList.toggle('looks', looks()); var t = b.querySelector('.gwt'); if (!t){ t = document.createElement('div'); t.className = 'gwt'; t.innerHTML = '<button type="button" class="gwl" aria-pressed="false" hidden>Light</button><button type="button" class="gws"></button>'; b.appendChild(t); t.querySelector('.gws').onclick = shape; t.querySelector('.gwl').onclick = function(){ if (me.torch) lamp(me.torch()); }; } t.querySelector('.gws').innerHTML = SN[sh]; t.querySelector('.gws').setAttribute('aria-label', 'Size of the picture: '+SN[sh]); }
  function lamp(on){ var l = v && v.parentNode.querySelector('.gwl'); if (l){ l.classList.toggle('on', !!on); l.setAttribute('aria-pressed', !!on); } }
  function torch(t){ me.torch = t; var l = v && v.parentNode.querySelector('.gwl'); if (l) l.hidden = !t; lamp(false); }
  var ncss = document.createElement('style'); ncss.textContent = '.gwv[hidden]{display:none!important}.gwv{--h:58vh;position:relative!important;height:auto!important;width:100vw;margin:0 0 8px calc(50% - 50vw)!important;border-radius:0!important;overflow:hidden;background:#000}.gwv.gw-t{--h:66vh}.gwv.gw-f{--h:calc(100vh - 200px)}@supports(height:1dvh){.gwv{--h:58dvh}.gwv.gw-t{--h:66dvh}.gwv.gw-f{--h:calc(100dvh - 200px)}}.gwv video{width:100%!important;height:var(--h)!important;object-fit:cover;display:block}.gwv .gwt{position:absolute;right:10px;top:10px;display:flex;gap:8px}.gwv .gwt button{position:static!important;min-height:40px!important;min-width:52px;padding:0 13px!important;border:0!important;border-radius:20px!important;background:#000000b0!important;color:#fff!important;font:600 14px/1 inherit;flex:none!important;margin:0!important}.gwv .gwt .on{background:#ffd54a!important;color:#111!important}.gwv .gwt button[hidden]{display:none}'
    + '.gwv.nat{position:sticky!important;top:0;z-index:5}.gwv.nat .fr{display:none}.gwv.nat .gwt{position:static;justify-content:flex-end;padding:5px 10px;background:#000}.gwv.nat .gwt button{background:#333!important;min-height:38px!important}.gwv.nat .gwt .on{background:#ffd54a!important}.gwv.nat.looks .gwt{display:none}@media(min-width:900px){.gwv{width:100%;margin-left:0!important}}'; document.head.appendChild(ncss);
  // open(video element, { on(codes, quality, now), up(torch or null), fail(error), end() })
  me.open = function(el, o){
    me.wake(); me.close(); var an = app(); if (an){ run = ++seq; v = el; return openApp(an, el, o); }
    v = el; dress(); start(); if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return o.fail({ name:'none' });
    me.close(); var my = run = ++seq; v = el;
    navigator.mediaDevices.getUserMedia({ audio:false, video:{ facingMode:{ ideal:'environment' }, width:{ ideal:big ? 3840 : 1920 }, height:{ ideal:big ? 2160 : 1080 } } }).then(function(s){
      if (run!==my){ s.getTracks().forEach(function(t){ t.stop(); }); return; } stream = s; v.srcObject = s; var p = v.play(); if (p) p.catch(function(){});
      var tr = s.getVideoTracks()[0], c = tr.getCapabilities ? tr.getCapabilities() : {}, lit = false; if (c.focusMode && c.focusMode.indexOf('continuous')>=0) tr.applyConstraints({ advanced:[{ focusMode:'continuous' }] }).catch(function(){});
      tr.onended = function(){ me.close(); if (o.end) o.end(); }; torch(c.torch ? function(){ lit = !lit; tr.applyConstraints({ advanced:[{ torch:lit }] }).catch(function(){}); return lit; } : null);
      (function loop(){ if (run!==my) return; if (!v.videoWidth || v.readyState<2 || document.hidden) return void setTimeout(loop, 120); v.style.maxHeight = v.videoWidth>v.videoHeight ? 'calc('+(v.videoHeight/v.videoWidth).toFixed(3)+' * '+v.clientWidth+'px)' : ''; /* a camera that gives a wide picture: shown whole, its sides are not cut off */ var g0 = Date.now(), c = grab(none%3===2 ? 2400 : 1600); gt.push(Date.now()-g0); if (big && gt.length===12 && gt.sort(function(a, b){ return a-b; })[6]>70){ big = false; try{ localStorage.setItem('gwq_cam', 's'); }catch(e){} if (tr.applyConstraints) tr.applyConstraints({ width:{ ideal:1920 }, height:{ ideal:1080 } }).catch(function(){}); } read(c, cx, 1, function(m){ if (run!==my) return; none = m.codes.length ? 0 : none+1; var n = Date.now(); me.tick(m.codes, m.q, n, m.ms); o.on(m.codes, m.q, n); setTimeout(loop, window.GWModel && GWModel.busy && GWModel.busy() ? (me.easy && me.easy() ? 600 : 220) : Math.max(25, 90-(m.ms||0))); }); })();
    }, function(e){ if (run===my){ run = 0; o.fail(e||{}); } });
  };
  // ---- how long a scan takes ---- from the first picture with something like a barcode in it until the label was understood. tick() for every picture, took() when it was understood -> "1.2 s", T = all times
  var t1 = 0, tx = 0, ms = 0, old = {}, cur = {}; me.tick = function(codes, q, now, m){ ms = m||ms; if (codes.length && codes.every(function(c){ return old[c.text]; })) return; codes.forEach(function(c){ cur[c.text] = 1; }); if (codes.length || q && q.st>=3){ if (!t1 || now-tx>1500) t1 = now; tx = now; } else if (t1 && now-tx>1500) t1 = 0; };
  me.took = function(now){ if (!t1) return ''; var t = Math.max(0, now-t1); t1 = 0; old = cur; cur = {}; me.T.push(t); return (t/1000).toFixed(1)+' s'; };
  me.times = function(){ var n = me.T.length; if (!n) return ''; var S = me.T.slice().sort(function(a, b){ return a-b; }); return 'Last scan '+(me.T[n-1]/1000).toFixed(1)+' s. Middle of '+n+': '+(S[n>>1]/1000).toFixed(1)+' s, slowest '+(S[n-1]/1000).toFixed(1)+' s. One picture: '+ms+' ms.'; };
  me.close = function(){ run = 0; t1 = 0; if (nat){ var x = nat; nat = null; if (tx2){ clearTimeout(tx2.w); tx2 = null; } clearTimeout(x.w); clearInterval(x.t); x.box.classList.remove('nat'); try{ x.a.close(x.id); }catch(e){} } if (stream) stream.getTracks().forEach(function(t){ t.onended = null; t.stop(); }); stream = null; if (v) v.srcObject = null; };
  me.on = function(){ return !!run; };
  // ---- advice ---- says only what is the matter with the code that is the problem, after it could not be read for a while. feed(codes, quality, now, told) -> null or [title, text]; told = a label was understood in this picture
  me.Warn = function(){
    var t0 = 0, said = 0, bad15 = 0, G = window.GWScan;
    this.feed = function(codes, q, now, told){
      if (told){ t0 = 0; bad15 = 0; said = now; return null; } var use = false, sn = false;
      codes.forEach(function(c){ var p = G.parse(c.text, c.format), n = String(c.text).replace(/\D/g, ''); if (p.imei || p.ean || p.tag) use = true; else if (n.length===15 && n===String(c.text).trim()) bad15++; else sn = true; });
      if (use || !codes.length && !(q && q.st>=3)){ if (use || now-said>400 && !bad15) t0 = 0; if (use) bad15 = 0; if (!bad15) return null; }
      if (!t0) t0 = now; if (now-t0<2200 || now-said<4500) return null; said = now; var b = bad15; bad15 = 0; t0 = 0;
      var hint = me.hint(q); if (b) return ['IMEI not clear', 'A number was read that can\'t be a right IMEI. It is not counted. '+hint];
      return sn ? ['No IMEI or product barcode yet', 'Another barcode was read, such as a serial number. Show the side with the IMEI. '+hint] : ['Barcode not readable', 'I see a barcode but can\'t read it. '+hint];
    };
  };
  me.hint = function(q){ return !q ? 'Go closer and hold still.' : q.m<55 ? 'It is too dark here: press Light or go to a brighter place.' : q.g>.3 ? 'It shines: tilt the box a little so that the light does not hit the label.' : 'Go closer, hold the phone straight and still.'; };
})();
