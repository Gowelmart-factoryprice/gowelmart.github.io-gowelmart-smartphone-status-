// The model name printed on a product against the item's name in GoAct (juhain's hardest case: sticker C111 on a C112 product). keys / check can be tested alone; read() uses the text reader of lib/ocr
(function(root){
  var U = /^\d+(W|MAH|A|AMP|MM|M|MTR|FT|GB|TB|MB|K|V|IN|INCH|CM|G|MP|PCS|PC|HZ|MHZ|KG|ML|L|X|H|HRS?|IN1|PIN|LED)$/, SAME = { O:'0', Q:'0', D:'0', I:'1', L:'1', Z:'2', S:'5', G:'6', B:'8' };
  function chunks(t){ return String(t||'').toUpperCase().replace(/TYPE[\s-]?C|USB|LIGHTNING|MICRO/g, ' ').split(/[\s()\[\],;:|+\/"']+/).map(function(x){ return x.replace(/[^A-Z0-9]/g, ''); }).filter(function(x){ return x; }); }
  function good(x){ return x.length>=3 && /\d/.test(x) && !U.test(x) && !/^\d{1,2}$/.test(x); }
  // the parts of an item's name that tell it from its neighbours: "AMBRANE DATA CABLE MICRO BCM -C15" -> C15, "ORA(HS)OEP-650TYPEC" -> OEP650
  function keys(n){ return chunks(n).filter(good); }
  function tail(a, b){ return a.length>b.length ? [a.slice(-b.length), b] : [a, b.slice(-a.length)]; }
  // is the printed p the key k? 2 = yes, 1 = looks like it but is another one (C112), 0.5 = only letters that are easily read wrongly differ, 0 = something else
  function like(k, p){
    if (k===p) return 2; var t = tail(k, p), s = Math.min(k.length, p.length); if (s<3 || k.length!==p.length && (s<4 || !/[A-Z]/.test(t[1]) || !/[A-Z]/.test(t[0]))) return 0; if (t[0]===t[1]) return 2;
    var d = 0, soft = 0; for (var i = 0; i < s; i++) if (t[0][i]!==t[1][i]){ d++; if ((SAME[t[0][i]]||t[0][i])===(SAME[t[1][i]]||t[1][i])) soft++; else if (/\d/.test(t[0][i])!==/\d/.test(t[1][i])) return 0; }
    return d===soft ? .5 : d<=(s>=5 ? 2 : 1) ? 1 : 0;
  }
  // words = [[text, how sure 0-100]] -> { r: 'yes' | 'other' | 'doubt' | 'none', t: what is printed }
  function check(name, words){
    var K = keys(name), y = '', o = '', h = ''; if (!K.length) return { r:'nokey' };
    var W = []; words.forEach(function(w, i){ chunks(w[0]).forEach(function(c){ W.push([c, w[1]]); }); var n = words[i+1]; if (n) W.push([chunks(w[0]+n[0]).join(''), Math.min(w[1], n[1]), 1]); });
    W.forEach(function(w){ if (!good(w[0])) return; K.forEach(function(k){ var l = like(k, w[0]); if (!l || w[2] && l<2) return; if (w[1]<70) h = h||w[0]; else if (l===2) y = w[0]; else if (l===1) o = w[0]; else h = h||w[0]; }); });
    return y && o || !y && h ? { r:'doubt', t:o||h } : o ? { r:'other', t:o } : y ? { r:'yes', t:y } : { r:'none' };
  }
  // what a person typed from the product; nothing but the same model is right
  function typed(name, t){ var K = keys(name), p = chunks(t).join(''); return !p ? '' : K.some(function(k){ return k===p || like(k, p)===2; }) ? 'yes' : 'other'; }
  // RAM / storage printed on a box: "4GB+64GB", "4 GB RAM 64 GB ROM", "(4/64)", "64GB ROM 4GB RAM". Only a full pair that can exist, and only one: '' when nothing, or when two different ones are read
  function variant(words){
    var RA = [1, 2, 3, 4, 6, 8, 12, 16, 18, 24], RO = [16, 32, 64, 128, 256, 512, 1024, 2048], F = {}, s = words.map(function(w){ return w[1]<70 ? '~' : w[0]; }).join(' ').toUpperCase().replace(/[(){}\[\]:,]/g, ' ').replace(/(\d)\s*G[B8]\b/g, '$1G ').replace(/(\d)\s*TB\b/g, '$1T ').replace(/\b(RAM|ROM|STORAGE|MEMORY|INTERNAL)\b/g, ' ').replace(/\s+/g, ' '), m, r = /(?:^|[ +\/|&])(\d{1,4})(G|T)? ?([+\/|&]?) ?(\d{1,4})(G|T)?(?= |$|[+\/|&])/g;
    while ((m = r.exec(s))){ r.lastIndex = m.index+Math.max(1, m[0].length-m[4].length-(m[5]||'').length-1); if (!m[2] && !m[3] || !m[5] && m[3]!=='/' && m[3]!=='+') continue; var a = m[1]*(m[2]==='T' ? 1024 : 1), b = m[4]*(m[5]==='T' ? 1024 : 1); if (a>b){ var z = a; a = b; b = z; } if (RA.indexOf(a)>=0 && RO.indexOf(b)>=0 && b>a && b/a>=4) F[a+'/'+b] = 1; }
    var K = Object.keys(F); return K.length===1 ? K[0] : '';
  }
  // the same variant? GoAct writes 1 TB as 1024, 1000, 1 or 1TB
  function sameVar(a, b){ var n = function(t){ var x = String(t).split('/'), y = +x[1]; return +x[0]+'/'+(y===1 || y===1000 ? 1024 : y); }; return n(a)===n(b); }
  // ---- reading ---- the Purchase and Warehouse apps read with the phone's own text reader (window.GWOcr, nothing leaves the phone); everywhere else lib/ocr reads line by line, two readers side by side
  var wk = [], sc = null, nat = {}, nid = 0, nbad = 0, off = false, at = 0, ms = [], base = typeof document!=='undefined' && document.currentScript ? document.currentScript.src.replace(/scan\/[^\/]*$/, 'ocr/') : '', app = function(){ try{ return !!(!off && root.GWOcr && root.GWOcr.v()>=1); }catch(e){ return false; } };
  root.GWOcrOn = function(id, L){ var f = nat[id]; delete nat[id]; if (f) f(L); };
  function one(){ return root.Tesseract.createWorker('eng', 1, { workerPath:base+'worker.min.js', corePath:base+'tesseract-core-simd-lstm.wasm.js', langPath:base.replace(/\/$/, ''), workerBlobURL:false }).then(function(w){ return w.setParameters({ tessedit_pageseg_mode:'7' }).then(function(){ return w; }); }); }
  function load(){ if (app()) return Promise.resolve(); sc = sc||new Promise(function(ok, no){ if (root.Tesseract) return ok(); var s = document.createElement('script'); s.src = base+'tesseract.min.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); }).catch(function(e){ sc = null; throw e; });
    return sc.then(function(){ if (!wk[0]) wk[0] = one().catch(function(e){ wk = []; throw e; }); return wk[0]; }).then(function(w){ if (!wk[1] && !((navigator.deviceMemory||4)<3) && (navigator.hardwareConcurrency||4)>3) wk[1] = one().catch(function(){ wk[1] = null; return null; }); return w; }); }
  // a full pair such as "8GB/128GB" can't come out of a misread word: sure even when the reader is not
  function sure(t, c){ return /^\W{0,3}\d{1,2} ?GB ?[\/+|] ?\d{2,4} ?[GT]B\W{0,2}$/i.test(t) || c>40 && /^\W{0,2}(samsung|xiaomi|redmi|poco|realme|narzo|vivo|iqoo|oppo|motorola|oneplus|tecno|infinix|nokia|lava|itel|nothing|honor)\W{0,2}$/i.test(t) ? Math.max(c, 80) : c; }
  function small(cv, px){ var k = Math.min(1, px/Math.max(cv.width, cv.height)), c = document.createElement('canvas'); c.width = Math.round(cv.width*k); c.height = Math.round(cv.height*k); c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height); return c; }
  function byApp(cv, turn){ return new Promise(function(ok, no){ var id = ++nid, c = small(cv, 1600), t = setTimeout(function(){ delete nat[id]; no(new Error('slow')); }, 6000); nat[id] = function(L){ clearTimeout(t); L ? ok(L.map(function(l){ var s = l[1]>=0 ? l[1] : 80; return [l[0], s, String(l[0]).split(/\s+/).map(function(w){ return [w, s]; })]; })) : no(new Error('app')); }; root.GWOcr.read(id, c.toDataURL('image/jpeg', .85).split(',')[1]); }); }
  // the picture as lines from top to bottom: [[text, how sure 0-100, words]]. turn = how the label is turned (from its barcodes, in degrees), enough(lines) = true: what is needed is there, the rest need not be read
  // a big name on the front: round digits come out as é, 1 as l ("Cé1" = C61)
  function dig(t){ return t.normalize('NFC').replace(/[\u2122\u00ae\u00a9]/g, '').split(' ').map(function(w){ return /^[A-Za-z]{0,2}[0-9\u00e9\u00e8\u00ea\u00eblI|]+[A-Za-z+]{0,2}$/.test(w) && /[0-9\u00e9\u00e8\u00ea\u00eb]/.test(w) ? w.replace(/[\u00e9\u00e8\u00ea\u00eb]/g, '6').replace(/([0-9])[lI|]/g, '$11') : w; }).join(' ').trim(); }
  function same(a, b){ var f = function(x){ return dig(x.trim().replace(/\s+/g, ' ')).toUpperCase().replace(/[^A-Z0-9+]/g, ''); }; return f(a)===f(b); }
  function scaled(c, z){ var q = document.createElement('canvas'), x; q.width = c.width*z+30; q.height = c.height*z+14; x = q.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, q.width, q.height); x.drawImage(c, 15, 7, c.width*z, c.height*z); return q; }
  function lines(cv, turn, enough, flat, front){
    at = Date.now(); var t0 = at, end = function(L){ at = 0; ms.push(Date.now()-t0); ms = ms.slice(-15); return L; }; if (app()) return byApp(cv, turn).then(end, function(){ if (++nbad>1) off = true; if (app()) throw new Error('app'); return lines(cv, turn, enough, flat); });     // twice without an answer = the web reader from then on
    return load().then(function(){ return Promise.all([wk[0], wk[1]&&wk[1].then && Promise.race([wk[1], new Promise(function(ok){ setTimeout(ok, 0, null); })])]); }).then(function(W){
      W = W.filter(Boolean); var K = front ? [] : root.GWFind.cut(cv, turn)||[], O = [], stop = false; if (!front && K.length<4) K = K.concat(root.GWFind.cut(cv, turn, { inv:1 })||[]); if (!flat) K = front===2 ? root.GWFind.big(cv, 14, 800).filter(function(k){ return k.n>3 && k.n<10; }).slice(0, 6) : root.GWFind.big(cv, front ? 3 : 2).filter(function(k){ return k.px = k.big>(front ? 20 : 34); }).concat(K);      // the name printed very big on the front, held upright although the label is not
      var out = function(){ return O.slice().sort(function(a, b){ return Math.abs(a.y-b.y)>Math.min(a.h, b.h)*.6 ? a.y-b.y : a.x-b.x; }).map(function(o){ return o.l; }); };
      // not sure of a big name: read it in another size too, believed when both say the same
      var twice = function(w, k, t){ return w.recognize(scaled(k.cv, .7)).then(function(r){ return same(r.data.text, t) || w.recognize(scaled(k.cv, 1.5)).then(function(r){ return same(r.data.text, t); }); }); };
      var run = function(w){ var k = !stop && K.shift(); if (!k) return Promise.resolve(); return w.recognize(k.cv, {}, { text:true, blocks:true }).then(function(r){ var V = []; (r.data.blocks||[]).forEach(function(b){ b.paragraphs.forEach(function(p){ p.lines.forEach(function(l){ l.words.forEach(function(x){ V.push([x.text, x.confidence]); }); }); }); }); var t = V.map(function(x){ return x[0]; }).join(' '), c = V.length ? V.reduce(function(a, x){ return a+x[1]; }, 0)/V.length : 0, s = sure(t, c); if (!V.length) return; if (k.e && !/\d{13}/.test(t.replace(/[ \/-]/g, ''))){ if (root.GWScanCam && /\d ?GB/i.test(t)) root.GWScanCam.cutAt = Date.now(); return; } if (s>c) V.forEach(function(x){ x[1] = s; }); var o = { x:k.x, y:k.y, h:k.h, l:[t, s, V] }; if (k.w && !k.px) o.l.pos = { x:k.x/cv.height, y:k.y/cv.height, w:k.w/cv.height, h:k.h/cv.height, W:cv.width/cv.height, t:Math.abs(Math.sin((turn||0)*Math.PI/180))>.3 || Math.cos((turn||0)*Math.PI/180)<0 }; O.push(o); if (k.px){ t = o.l[0] = dig(t); if (/\d/.test(t) && s<80 || t!==V.map(function(x){ return x[0]; }).join(' ')) return twice(w, k, t).then(function(y){ o.l = [t, y ? 82 : Math.min(s, 50), t.split(' ').map(function(q){ return [q, y ? 82 : Math.min(s, 50)]; })]; if (enough && enough(out())) stop = true; }); } if (enough && enough(out())) stop = true; }).then(function(){ return run(w); }); };
      return Promise.all(W.map(run)).then(function(){ return end(out()); });
    });
  }
  // only the big print of a picture, such as the name on the front: quick, a whole label takes 10 times as long
  function big(cv){ var end = function(L){ at = 0; return L; }; if (app()) return lines(cv, 0); at = Date.now(); var B = root.GWBox, good = function(L){ return L.filter(function(l){ return l[1]>=70; }); }, done = function(L){ return !!B.name(good(L)); };
    return load().then(function(){ return lines(cv, 0, done, 0, 1); }).then(function(L){ return !done(L) && B.bare(good(L)) ? lines(cv, 0, function(M){ return done(L.concat(M)); }, 0, 2).then(function(M){ return L.concat(M); }) : L; }).then(end); }      // "C61" without a brand: once more a little sharper, for the small realme below it
  function read(cv){ return lines(cv, 0, null, 1).then(function(L){ return [].concat.apply([], L.map(function(l){ return l[2]; })); }); }
  root.GWModel = { variant:variant, sameVar:sameVar, keys:keys, check:check, typed:typed, read:read, lines:lines, load:load, big:big, app:app, busy:function(){ return at && Date.now()-at<5000; }, ms:function(){ return ms; } };
})(typeof window==='undefined' ? globalThis : window);
