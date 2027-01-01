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
  var wk = null, base = typeof document!=='undefined' && document.currentScript ? document.currentScript.src.replace(/scan\/[^\/]*$/, 'ocr/') : '';
  function load(){ return wk = wk||new Promise(function(ok, no){ if (root.Tesseract) return ok(); var s = document.createElement('script'); s.src = base+'tesseract.min.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); }).then(function(){ return Tesseract.createWorker('eng', 1, { workerPath:base+'worker.min.js', corePath:base+'tesseract-core-simd-lstm.wasm.js', langPath:base.replace(/\/$/, ''), workerBlobURL:false }); }).then(function(w){ return w.setParameters({ tessedit_pageseg_mode:'11' }).then(function(){ return w; }); }).catch(function(e){ wk = null; throw e; }); }
  // the picture as lines: [[text, how sure 0-100, words]]. turn = by how many quarters the label is turned, in degrees (from its barcodes, which tell no finer). rotateAuto: text that is only 4 degrees off can't be read, so the reader looks for the angle and puts it straight first
  function lines(cv, px, turn){ var c = document.createElement('canvas'), k = Math.min(1, (px||1100)/Math.max(cv.width, cv.height)); var w0 = cv.width*k, h0 = cv.height*k, a = Math.round((turn||0)/90)*Math.PI/2, x = c.getContext('2d'); c.width = Math.abs(w0*Math.cos(a))+Math.abs(h0*Math.sin(a)); c.height = Math.abs(w0*Math.sin(a))+Math.abs(h0*Math.cos(a)); x.fillStyle = '#888'; x.fillRect(0, 0, c.width, c.height); x.translate(c.width/2, c.height/2); x.rotate(-a); x.drawImage(cv, -w0/2, -h0/2, w0, h0); return load().then(function(w){ return w.recognize(c, { rotateAuto:true }, { text:true, blocks:true }); }).then(function(r){ var o = []; (r.data.blocks||[]).forEach(function(b){ b.paragraphs.forEach(function(p){ p.lines.forEach(function(l){ var W = l.words.map(function(x){ return [x.text, x.confidence]; }); o.push([W.map(function(x){ return x[0]; }).join(' '), W.length ? W.reduce(function(a, x){ return a+x[1]; }, 0)/W.length : 0, W]); }); }); }); return o; }); }
  function read(cv){ return lines(cv).then(function(L){ return [].concat.apply([], L.map(function(l){ return l[2]; })); }); }
  root.GWModel = { variant:variant, sameVar:sameVar, keys:keys, check:check, typed:typed, read:read, lines:lines, load:load };
})(typeof window==='undefined' ? globalThis : window);
