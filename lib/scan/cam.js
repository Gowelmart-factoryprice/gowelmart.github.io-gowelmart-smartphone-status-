// The camera, the sounds and the advice of the barcode scan (Scan QC in qc/, and scantest/). One reader for both.
(function(){
  var base = (document.currentScript && document.currentScript.src || '').replace(/[^\/]*$/, ''), W, wait = {}, seq = 0, ac = null, me = window.GWScanCam = { bad:null, T:[] }, run = 0, stream = null, v = null, cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently:true });
  // ---- sounds ---- phones allow them only after a tap: wake() belongs into the tap on Scan
  me.wake = function(){ try{ ac = ac||new (window.AudioContext||window.webkitAudioContext)(); if (ac.state!=='running') ac.resume(); }catch(e){} };
  // tick = counted, done = an item or the MR is complete, no = wrong, twice = was scanned already, hm = look at the phone
  var S = { tick:[['square', 2300, 0, .028, .3], ['sine', 1500, .012, .05, .35]], done:[['square', 2300, 0, .028, .3], ['sine', 1320, .09, .09, .3], ['sine', 1760, .18, .14, .3]], no:[['square', 220, 0, .2, .28], ['square', 165, .24, .34, .28]], twice:[['sine', 620, 0, .08, .35], ['sine', 620, .14, .08, .35]], hm:[['sine', 880, 0, .1, .25]], half:[['sine', 1200, 0, .04, .18]] }, V = { tick:35, done:[35, 60, 60], no:[200, 90, 320], twice:[60, 70, 60], hm:45, half:15 };
  me.sound = function(k){ me.last = k; try{ if (ac) S[k].forEach(function(n){ var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime+n[2]; o.type = n[0]; o.frequency.value = n[1]; g.gain.setValueAtTime(n[4], t); g.gain.exponentialRampToValueAtTime(.001, t+n[3]); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t+n[3]+.02); }); }catch(e){} try{ if (navigator.vibrate) navigator.vibrate(V[k]); }catch(e){} };
  // ---- reading ----
  function start(){ if (W) return; W = new Worker(base+'reader.js?v=2'); var f = function(){ W = null; wait = {}; if (me.bad) me.bad(); }; W.onmessage = function(e){ var m = e.data; if (m.bad) return f(); if (m.up) return; var g = wait[m.id]; delete wait[m.id]; if (g) g(m); }; W.onerror = f; }
  me.warm = start;
  function read(c, x, q, cb){ start(); var d = x.getImageData(0, 0, c.width, c.height), id = ++seq; wait[id] = cb; W.postMessage({ id:id, w:c.width, h:c.height, q:q, d:d.data.buffer }, [d.data.buffer]); }
  // one picture (a photo): cb(codes, canvas)
  me.still = function(src, w, h, cb){ var k = Math.min(1, 2200/Math.max(w, h)), c = document.createElement('canvas'), x = c.getContext('2d'); if (Math.max(w, h)<1000) k = 1200/Math.max(w, h); c.width = Math.round(w*k); c.height = Math.round(h*k); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height); read(c, x, 1, function(m){ cb(m.codes, c, m.q); }); };
  // only the part that is on the screen, as sharp as the camera gives it
  function grab(px){ var w = v.videoWidth, h = v.videoHeight, bw = v.clientWidth, bh = v.clientHeight, s = Math.max(bw/w, bh/h), cw = Math.min(w, bw/s), ch = Math.min(h, bh/s), k = Math.min(1, (px||1600)/Math.max(cw, ch)); cv.width = Math.round(cw*k); cv.height = Math.round(ch*k); cx.drawImage(v, (w-cw)/2, (h-ch)/2, cw, ch, 0, 0, cv.width, cv.height); return cv; }
  me.grab = function(){ return run && v.videoWidth ? grab() : null; };
  // the sharpest picture the phone gives, so that the box need not be so close (juhain, 1 Jan 2027: "I need to be so close"); a phone that gets slow by it goes back to the smaller one
  var big = true, gt = [], none = 0; try{ big = localStorage.getItem('gwq_cam')!=='s'; }catch(e){}
  // open(video element, { on(codes, quality, now), up(torch or null), fail(error), end() })
  me.open = function(el, o){
    me.wake(); start(); if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return o.fail({ name:'none' });
    me.close(); var my = run = ++seq; v = el;
    navigator.mediaDevices.getUserMedia({ audio:false, video:{ facingMode:{ ideal:'environment' }, width:{ ideal:big ? 3840 : 1920 }, height:{ ideal:big ? 2160 : 1080 } } }).then(function(s){
      if (run!==my){ s.getTracks().forEach(function(t){ t.stop(); }); return; } stream = s; v.srcObject = s; var p = v.play(); if (p) p.catch(function(){});
      var tr = s.getVideoTracks()[0], c = tr.getCapabilities ? tr.getCapabilities() : {}, lit = false; if (c.focusMode && c.focusMode.indexOf('continuous')>=0) tr.applyConstraints({ advanced:[{ focusMode:'continuous' }] }).catch(function(){});
      tr.onended = function(){ me.close(); if (o.end) o.end(); }; if (o.up) o.up(c.torch ? function(){ lit = !lit; tr.applyConstraints({ advanced:[{ torch:lit }] }).catch(function(){}); return lit; } : null);
      (function loop(){ if (run!==my) return; if (!v.videoWidth || v.readyState<2 || document.hidden) return void setTimeout(loop, 120); var g0 = Date.now(), c = grab(none%3===2 ? 2400 : 1600); gt.push(Date.now()-g0); if (big && gt.length===12 && gt.sort(function(a, b){ return a-b; })[6]>70){ big = false; try{ localStorage.setItem('gwq_cam', 's'); }catch(e){} if (tr.applyConstraints) tr.applyConstraints({ width:{ ideal:1920 }, height:{ ideal:1080 } }).catch(function(){}); } read(c, cx, 1, function(m){ if (run!==my) return; none = m.codes.length ? 0 : none+1; var n = Date.now(); me.tick(m.codes, m.q, n, m.ms); o.on(m.codes, m.q, n); setTimeout(loop, window.GWModel && GWModel.busy && GWModel.busy() ? 220 : Math.max(25, 90-(m.ms||0))); }); })();
    }, function(e){ if (run===my){ run = 0; o.fail(e||{}); } });
  };
  // ---- how long a scan takes ---- from the first picture with something like a barcode in it until the label was understood. tick() for every picture, took() when it was understood -> "1.2 s", T = all times
  var t1 = 0, tx = 0, ms = 0, old = {}, cur = {}; me.tick = function(codes, q, now, m){ ms = m||ms; if (codes.length && codes.every(function(c){ return old[c.text]; })) return; codes.forEach(function(c){ cur[c.text] = 1; }); if (codes.length || q && q.st>=3){ if (!t1 || now-tx>1500) t1 = now; tx = now; } else if (t1 && now-tx>1500) t1 = 0; };
  me.took = function(now){ if (!t1) return ''; var t = Math.max(0, now-t1); t1 = 0; old = cur; cur = {}; me.T.push(t); return (t/1000).toFixed(1)+' s'; };
  me.times = function(){ var n = me.T.length; if (!n) return ''; var S = me.T.slice().sort(function(a, b){ return a-b; }); return 'Last scan '+(me.T[n-1]/1000).toFixed(1)+' s. Middle of '+n+': '+(S[n>>1]/1000).toFixed(1)+' s, slowest '+(S[n-1]/1000).toFixed(1)+' s. One picture: '+ms+' ms.'; };
  me.close = function(){ run = 0; t1 = 0; if (stream) stream.getTracks().forEach(function(t){ t.onended = null; t.stop(); }); stream = null; if (v) v.srcObject = null; };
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
