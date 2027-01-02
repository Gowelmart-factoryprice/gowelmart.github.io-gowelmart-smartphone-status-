// Barcode scan for the QC check, the part that decides (test, 1 Jan 2027). No screen and no camera in here, so it can be tested alone.
// Order asked for by juhain: the IMEI first (is this piece one of this MR?), then its colour (does the box's own product barcode say the same?). A tick is never given by a guess.
(function(root){
  function luhn(s){ if (!/^\d{15}$/.test(s)) return false; var a = 0; for (var i = 0; i < 15; i++){ var d = +s[14-i]; if (i%2){ d *= 2; if (d>9) d -= 9; } a += d; } return a%10===0; }
  function gtin(s){ if (!/^(\d{8}|\d{12}|\d{13})$/.test(s)) return false; var a = 0; for (var i = 0; i < s.length; i++) a += +s[s.length-1-i]*(i%2 ? 3 : 1); return a%10===0; }
  // what one barcode says: { imei: [..] } (a QR code can hold both), { ean } the same on every piece of a product, { tag } GoAct's own sticker (0 + item code ... 11 digits), or nothing of use (serial number, carton, web address)
  function parse(text, format){
    var t = String(text||'').trim(), L = [], two = /QR|Matrix|Aztec|PDF/i.test(format||'');
    if (two){ (t.match(/\d+/g)||[]).forEach(function(x){ if (luhn(x) && x.slice(0, 2)!=='00' && L.indexOf(x)<0) L.push(x); }); return L.length && !/^https?:/i.test(t) ? { imei:L.slice(0, 2), one:1 } : {}; }
    if (/^(EAN|UPC)/i.test(format||'')) return gtin(t) ? { ean:t.length===12 ? '0'+t : t } : {};
    var n = t.replace(/^IMEI\s*[12]?\s*:?\s*/i, '').replace(/[\s\/-]/g, ''); if (luhn(n)) return { imei:[n] }; if (/^\d{30}$/.test(n) && luhn(n.slice(0, 15)) && luhn(n.slice(15))) return { imei:[n.slice(0, 15), n.slice(15)], one:1 };      // both in one bar
    if (/^\d{11}$/.test(t)) return { tag:t };
    return {};
  }
  // P = { mr, items:[{ c, n, col, q, s: 1 = has IMEIs }], stock:{ imei: [item code, the other imei] } or null when not known, part: 1 = that list has not every piece of this MR (some sold, or no number typed at entry), so a number missing there proves nothing, whole:{ item code: 1 } = the items it has every piece of, eans:{ ean: item code } }
  function Check(P){
    var me = this; me.P = P; me.boxes = []; me.learn = {}; me.hand = {};                    // boxes = pieces counted, hand = counts of things without an IMEI
    me.item = function(c){ return P.items.filter(function(x){ return x.c===c; })[0]; };
    me.count = function(c){ return me.boxes.filter(function(b){ return b.c===c; }).length + (me.hand[c]||0); };
    me.ok = function(x){ return me.count(x.c)===x.q; };
    me.all = function(){ return P.items.every(me.ok); };
    me.had = function(L){ return me.boxes.filter(function(b){ return L.some(function(i){ return b.im.indexOf(i)>=0; }); })[0]; };
    me.undo = function(){ var b = me.boxes.pop(); return b; };
    // the same model in every storage and colour there is, in the order of their names, so that the order gives nothing away
    me.choices = function(x){ var N = P.names||{}, m = function(n){ return n.replace(/^(DEMO |FP-)/, '').split('(')[0].trim(); }, W = (x ? [x] : P.items.filter(function(i){ return i.s; })).map(function(i){ return m(i.n); }); var G = root.GWName, D = {}, F = x ? [x] : P.items.filter(function(i){ return i.s; }); return Object.keys(N).filter(function(c){ if (W.indexOf(m(N[c]))>=0) return true; var q = G && parts(N[c]); return q && q.v && F.some(function(i){ var z = parts(i.n); return z.v && G.cmp(q.m, z.m)==='same'; }); }).sort(function(a, b){ var f = function(c){ return me.item(c) ? 0 : /^(DEMO |FP-)/.test(N[c]) ? 2 : 1; }; return f(a)-f(b); }).filter(function(c){ var q = parts(N[c]), k = G && q.v ? q.v+G.col(q.c) : c; if (D[k]) return false; return D[k] = 1; }).sort(function(a, b){ return N[a]<N[b] ? -1 : 1; }).map(function(c){ return { c:c, n:N[c] }; }); };
    function full(x){ return me.count(x.c)>=x.q; }
    // one box: im = its IMEIs as they stand on the label (first one first), ean, tag. said = what a person answered: { pick: item code, or 0 for something else }
    me.judge = function(im, ean, tag, said){
      im = im||[]; said = { pick:(said||{}).pick, apart:(said||{}).apart, auto:(said||{}).auto }; var S = P.stock, e = tag && !im.length ? String(+tag.slice(0, 6)) : ean ? P.eans[ean]||'' : '', h, x, g;           // RULE (juhain, 1 Jan 2027): a phone is right only when name, variant and colour are settled from the box itself: the maker's product barcode or a person's look. An IMEI that fits GoAct or GoAct's own sticker is never enough
      // a sticker only says what GoAct thinks the piece is; the product's own barcode beside it must be the same item
      if (tag && ean && !im.length && P.eans[ean] && P.eans[ean]!==e) return { r:'stuck', c:e, n:(P.names||{})[e]||'', is:P.eans[ean], isn:(P.names||{})[P.eans[ean]]||'' };
      if (im.length){
        var K = im.filter(function(i){ return S && S[i]; }); if (K.length>1 && S[K[0]][1]!==K[1] && S[K[1]][1]!==K[0]) return { r:'two' };
        h = me.had(im); if (h){ im.forEach(function(i){ if (h.im.indexOf(i)<0) h.im.push(i); }); return { r:'dup', box:h, item:me.item(h.c) }; }
        g = K.length ? S[K[0]] : null;
        // GoAct has some products twice, with the name written in two ways (FP-, a space): the same model, variant and colour is the same product
        var twin = function(c){ var N = P.names||{}, G = root.GWName; if (!c || !G || !N[c] || g && c===g[0] || !g && me.item(c)) return c; if (g) return G.same(N[c], N[g[0]]||g[2]) ? g[0] : c; var t = P.items.filter(function(i){ return i.s && G.same(N[c], i.n); })[0]; return t ? t.c : c; }; e = twin(e); if (said.pick) said.pick = twin(String(said.pick));
        // GoAct's IMEI list is not here, or not whole and without this number: the IMEI only proves that it is another piece, what it is comes from the product barcode or from looking at the box
        if (!S || P.part && !g){
          var near = im.length===1 && !said.apart && me.boxes.filter(function(b){ return b.im.length===1 && b.im[0].length===15 && im[0].length===15 && b.im[0].slice(0, 8)===im[0].slice(0, 8) && Math.abs(+b.im[0].slice(8, 14)-im[0].slice(8, 14))<=20; })[0];
          if (near) return { r:'same', box:near, im:im, item:me.item(near.c) };                 // two numbers so close can be IMEI 1 and 2 of one box, or two boxes of one carton
          var p = e || said.pick; if (p===undefined) return { r:'ask', item:null, ean:ean||'', im:im, of:me.choices() };
          x = me.item(String(p)); if (!x) return { r:'notmr', c:p, n:(P.names||{})[p]||'', eye:!e }; if (S && P.whole && P.whole[x.c]) return { r:im.length<2 ? 'other' : 'unknown', im:im }; g = [x.c, ''];
        }
        // GoAct has only IMEI 1: a single number it does not know may be IMEI 2
        if (!g) return { r:im.length<2 ? 'other' : 'unknown', im:im };
        x = me.item(g[0]); if (!x) return { r:'notmr', c:g[0], n:g[2]||'' };
        if (e && e!==x.c) return { r:'colour', item:x, says:me.item(e), c:e, n:(P.names||{})[e]||'' };
        // not known from a barcode: the person is asked what the box is, without being told what GoAct has (people agree too easily with what they are shown)
        if (!e && said.pick===undefined) return { r:'ask', item:x, ean:ean||'', im:im, of:me.choices(x) };
        if (!e && said.pick!==x.c) return { r:'colour', item:x, c:said.pick, n:(P.names||{})[said.pick]||'', eye:1 };
        if (full(x)) return { r:'many', item:x };
        var l = 0; if (!e && ean){ var k = me.learn[ean]; l = me.learn[ean] = k && k.c===x.c ? { c:x.c, n:k.n+1 } : { c:x.c, n:1 }; if (l.n>=2 || K.length && !said.auto) P.eans[ean] = x.c; }   // a new barcode is believed here when the person, who does not see GoAct's answer, picked the same item that GoAct has for this IMEI; without GoAct's IMEI, or when the phone read it from the print itself (auto), only after the same answer twice. Other phones believe it after two phones
        var b = { im:im.concat(g[1] && im.indexOf(g[1])<0 ? [g[1]] : []), ean:ean||'', c:x.c, eye:!e }; me.boxes.push(b); return { r:'ok', item:x, box:b, n:me.count(x.c), learned:l ? l.n : 0 };
      }
      if (!e) return { r:ean ? 'newean' : 'none', ean:ean };
      x = me.item(e); if (!x) return { r:'notmr', c:e, n:(P.names||{})[e]||'' };
      if (x.s) return { r:'imei', item:x };
      return { r:'qty', item:x, n:me.count(x.c), old:!!(tag && x.tag && tag!==x.tag) };                     // old = a sticker of another batch of the same item
    };
    // things without an IMEI: one more piece, or the count typed in
    me.add = function(c, n, set){ var x = me.item(c), v = set ? n : (me.hand[c]||0)+n; if (!x || x.s || !(v>=0)) return null; me.hand[c] = v; return v; };
  }
  // known(text) -> the serial number as GoAct has it, or '' (accessories such as earbuds have serial numbers instead of an IMEI; only one that GoAct knows is told from all the other codes on a box)
  // Collects what the camera sees until the whole label was looked at, wherever the barcodes stand on it. put(codes, now) -> null or { im, ean, tag } once for each label
  // The IMEIs that are printed on the label as numbers ("IMEI1: 8601..."), for when the barcode is not sharp. One number misread can pass the check digit, so only believed when IMEI 1 and 2 were both read the same twice and belong together, or one was read the same three times.
  // near = says which IMEI a barcode is: the same number printed beside "IMEI1", also when one or two digits are misread (never the last two, in which IMEI 1 and 2 differ)
  // IMEI 1 and 2 of one phone: numbers that follow each other, or the same serial part behind two beginnings (Samsung). mates = may be, for two that stand on one label. twins = one pair for sure (20 and 21, not 21 and 22), for numbers seen one after the other: the boxes of a carton have numbers in a row, too
  function mates(a, b){ var d = Math.abs(+a.slice(8, 14)-b.slice(8, 14)); return a!==b && d<=2 && (a.slice(0, 8)===b.slice(0, 8) || a.slice(0, 2)===b.slice(0, 2)); }
  function twins(a, b){ return a!==b && (a.slice(0, 8)===b.slice(0, 8) ? +a.slice(8, 14)>>1===+b.slice(8, 14)>>1 : a.slice(8, 14)===b.slice(8, 14) && a.slice(0, 2)===b.slice(0, 2)); }
  // one bar read in two ways: the sharpened second look of app 1.4 sometimes gave ...04206 for a ...00206, with a right check digit. The right number is read much more often.
  // rival = too alike for two readings of two bars, but no pair. real = the numbers that count: read twice together with their partner, or three times alone, or known to GoAct, and three times as often as a rival
  function rival(a, b){ if (a===b || Duo.one(a, b) || a.slice(0, 8)!==b.slice(0, 8) || mates(a, b)) return false; for (var n = 0, i = 8; i < 15; i++) if (a[i]!==b[i]) n++; return n<5; }
  function real(C, known, apart){ var A = Object.keys(C); return A.filter(function(i){ var k = !!(known && known(i)); return C[i]>=2 && (k || C[i]>=3 || A.some(function(j){ return C[j]>=2 && mates(i, j); })) && !A.some(function(j){ return rival(i, j) && !(apart && apart(i, j)) && (known && known(j) ? !k : !k && C[j]*3>C[i]); }); }); }
  function Printed(min){
    var N = {}, me = this; me.no = {};
    // a clean "IMEI2: 8697..." says which one it is; a 1 read as I, or a number that stands on the next line, says it only half
    me.put = function(L){ L = (L||[]).filter(function(l){ return l[1]>=(min||70); }); var J = L.map(function(l){ return [l[0], 1]; }).concat(L.slice(1).map(function(l, i){ return [/\d{6}/.test(L[i][0]) ? '' : L[i][0]+' '+l[0], .5]; }));
      J.forEach(function(l){ var r = /[I1L|]ME[I1L|]\s*\(?\s*([12IL|])?\s*\)?\s*[:.;,]?\s*((?:[\dOQ][ \/-]?){15})(?!\d)/gi, q; while ((q = r.exec(l[0]))){ var d = q[2].replace(/[OQ]/gi, '0').replace(/\D/g, ''), x = N[d] = N[d]||{ n:0, k:[0, 0, 0], ok:luhn(d) }; if (l[1]===1) x.n++; if (q[1]) x.k[q[1]==='2' ? 2 : 1] += q[1]==='1' || q[1]==='2' ? l[1] : .5; } }); Object.keys(N).forEach(function(d){ var k = role(d); if (N[d].ok && k) me.no[d] = k; else delete me.no[d]; }); return me.sure(); };
    function role(d){ var k = N[d].k; return k[1]>=1 && k[1]>=3*k[2] ? 1 : k[2]>=1 && k[2]>=3*k[1] ? 2 : 0; }
    me.sure = function(){ var A = Object.keys(N).filter(function(d){ return N[d].ok && N[d].n>1; }).sort(function(a, b){ return N[b].n-N[a].n; }), B = A.filter(function(a){ return A.some(function(b){ return mates(a, b); }); }).slice(0, 2); if (B.length===2 && mates(B[0], B[1])) return B.sort(function(a, b){ return (role(a)||3)-(role(b)||3); }); return A.length && N[A[0]].n>2 && (A.length<2 || N[A[0]].n>=3*N[A[1]].n) ? [A[0]] : []; };
    // the bar of IMEI 2 was read, the one of IMEI 1 not: the number printed as "IMEI1:" is taken when it was read the same twice, its check digit is right and it is the twin of the barcode. A misread digit can't give such a number (tried on all of them, scan-qc/tests/first.cjs). Never without a barcode
    me.first = function(i){ if (me.near(i)!==2) return ''; var A = Object.keys(N).filter(function(d){ return N[d].ok && N[d].n>1 && role(d)===1 && d.slice(0, 8)===i.slice(0, 8) && twins(d, i); }); return A.length===1 ? A[0] : ''; };
    // both numbers printed as IMEI1 and IMEI2 (OPPO: above one barcode), each read min times the same, both check digits right, belonging together and hardly ever read otherwise: blurred digits change from picture to picture
    me.pair = function(min){ var f = function(r){ return Object.keys(N).filter(function(d){ return N[d].ok && N[d].n>=(min||2) && role(d)===r; }); }, A = f(1), B = f(2); if (A.length!==1 || B.length!==1 || A[0].slice(0, 8)!==B[0].slice(0, 8) || !twins(A[0], B[0])) return null; return Object.keys(N).some(function(d){ return d!==A[0] && d!==B[0] && N[d].n*3>Math.min(N[A[0]].n, N[B[0]].n); }) ? null : [A[0], B[0]]; };
    // one barcode below both printed numbers (realme C61): the other number is printed beside IMEI 2, so the barcode is IMEI 1. Two that say different things say nothing
    me.near = function(i){ var R = {}; if (me.no[i]) R[me.no[i]] = 1; Object.keys(me.no).forEach(function(d){ if (twins(d, i)) R[3-me.no[d]] = 1; }); if (!Object.keys(R).length) Object.keys(N).forEach(function(d){ var k = role(d); if (!k || d.slice(13)!==i.slice(13)) return; for (var n = 0, j = 0; j < 13; j++) if (d[j]!==i[j]) n++; if (n<3) R[k] = 1; }); R = Object.keys(R); return R.length===1 ? +R[0] : 0; };
  }
  // two bars of one picture in the order they are read, however the label is turned; null when that is not clear. a = direction of the bars in degrees, 0 = upright
  function order(I){ var a = I[0].a, b = I[1].a; if (typeof a!=='number' || typeof b!=='number' || Math.cos((a-b)*Math.PI/180)<.9) return null; var r = a*Math.PI/180, f = function(p){ return -p.x*Math.sin(r)+p.y*Math.cos(r); }, g = function(p){ return p.x*Math.cos(r)+p.y*Math.sin(r); }, d = f(I[0])-f(I[1]), e = g(I[0])-g(I[1]); return Math.abs(d)>.03 ? (d<0 ? I : [I[1], I[0]]) : Math.abs(e)>.15 ? (e<0 ? I : [I[1], I[0]]) : null; }
  // Two IMEIs of one label (Infinix X6840, office test 2 Jan 2027: both start alike but are far apart, and the pair is printed three times on the label). put = all their places in one picture, bars or print.
  // Only the two that stand closest together say which is the first: the upper one of copy B is below the lower one of copy A. one = they stand on one label: directly below or beside each other, in three pictures or printed so
  var Duo = (function(){
    var M = {}, me = {}, key = function(a, b){ return a<b ? a+b : b+a; };
    me.put = function(I, print){ var N = []; I.forEach(function(p){ if (/^\d{15}$/.test(p.i) && N.indexOf(p.i)<0) N.push(p.i); }); if (N.length!==2 || N[0].slice(0, 2)!==N[1].slice(0, 2)) return;
      var b = null; I.forEach(function(p){ if (p.i===N[0]) I.forEach(function(q){ if (q.i!==N[1]) return; var z = p.one && q.one ? [p, q] : order([p, q]); if (!z) return; var r = (p.a||0)*Math.PI/180, dx = p.x-q.x, dy = p.y-q.y, e = Math.abs(dx*Math.cos(r)+dy*Math.sin(r)), d = Math.abs(-dx*Math.sin(r)+dy*Math.cos(r)), s = p.one && q.one ? 0 : Math.sqrt(d*d+e*e); if (!b || s<b.s) b = { s:s, d:d, e:e, f:z[0].i }; }); }); if (!b) return;
      if (Object.keys(M).length>300) M = {}; var k = key(N[0], N[1]), m = M[k] = M[k]||{ s:9, n:0, f:'', t:0 }, w = print ? 2 : 1;
      if (b.d<.14 && b.e<.07 && N[0].slice(0, 8)===N[1].slice(0, 8)) m.t += print ? 3 : 1;
      if (m.f===b.f){ m.n += w; m.s = Math.min(m.s, b.s); } else if (b.s<m.s*.75 || m.n<=0){ m.f = b.f; m.n = w; m.s = b.s; } else if (b.s<m.s*1.33) m.n -= w; };
    // print: the lines "IMEI: 3550..." at their places. turn = direction of the bars seen last
    me.text = function(L, turn){ var I = []; L.forEach(function(l){ if (!l.pos) return; var g = String(l[0]).replace(/(\d)[ \/-](?=\d)/g, '$1').match(/\d{15}/g); if (g && g.length===1 && luhn(g[0])) I.push({ i:g[0], a:turn||0, x:(l.pos.x+l.pos.w/2)/(l.pos.W||1), y:l.pos.y+l.pos.h/2 }); }); me.put(I, 1); };
    me.first = function(a, b){ var m = M[key(a, b)]; return m && m.n>1 ? m.f : ''; };
    me.one = function(a, b){ var m = M[key(a, b)]; return !!m && m.t>2; };
    return me;
  })();
  function Look(o){
    o = o||{}; var need = o.hits||2, wait = o.wait===undefined ? 650 : o.wait, gone = o.gone||700, me = this, H = {}, first = 0, last = 0, done = null, rv = 0;
    me.reset = function(){ H = {}; rv = 0; first = last = 0; done = null; };
    me.put = function(codes, now){
      var F = []; codes.forEach(function(c){ var p = parse(c.text, c.format); (p.imei||[]).forEach(function(i, k){ F.push({ k:'i'+i, t:'i', v:i, x:c.x, y:c.y+k*.001, one:p.one }); }); if (!p.imei && !p.ean && !p.tag && o.known){ var sn = o.known(c.text); if (sn) F.push({ k:'i'+sn, t:'i', v:sn, x:c.x, y:c.y }); } if (p.ean) F.push({ k:'e'+p.ean, t:'e', v:p.ean, x:c.x, y:c.y }); if (p.tag) F.push({ k:'t'+p.tag, t:'t', v:p.tag, x:c.x, y:c.y }); });
      F = F.filter(function(f, i){ return F.findIndex(function(g){ return g.k===f.k; })===i; });
      if (!F.length){ if (last && now-last>gone) me.reset(); return null; }
      // another label came without a gap: nothing in this picture belongs to the one before, or its IMEI is a new one alone
      // one number that looks almost like the one told is mostly the same bar misread: only the third such picture is another box of the carton
      if (done && !F.some(function(f){ return done[f.k]; }) && F.length===1 && F[0].t==='i' && !(o.sure && o.sure(F[0].v)) && Object.keys(done).some(function(k){ return k[0]==='i' && rival(k.slice(1), F[0].v); })){ if (++rv<3){ last = now; return null; } } else rv = 0;
      if (done && !F.some(function(f){ return done[f.k]; })) me.reset();
      if (done && !done.re){ var fi = F.filter(function(f){ return f.t==='i'; }); if (fi.length && Object.keys(done).some(function(k){ return k[0]==='i'; }) && !fi.some(function(f){ return done[f.k]; })) me.reset(); }
      if (!first) first = now; last = now;
      var inone = {}; F.forEach(function(f){ if (f.t==='i' && !inone[f.v]) inone[f.v] = 1; var h = H[f.k] = H[f.k]||{ t:f.t, v:f.v, n:0, t0:now }; h.n++; h.t1 = now; h.x = f.x; h.y = f.y; if (f.t==='i') F.forEach(function(g){ if (g.t==='i' && g!==f) (h.co = h.co||{})[g.v] = 1; }); });
      // the next box came without a gap before the first was told: everything last seen before its IMEI came belongs to the first and goes. Else its four numbers were "two boxes" for ever (2 Jan 2027)
      if (!done){ var nw = F.filter(function(f){ return f.t==='i' && H[f.k].n>=need; }).map(function(f){ return H[f.k]; }), is = Object.keys(H).filter(function(k){ return H[k].t==='i'; }), t0 = nw.length ? Math.min.apply(null, nw.map(function(h){ return h.t0; })) : 0;
        if (t0 && is.some(function(k){ var h = H[k]; return h.t1<t0 && (is.length>2 || /^\d{15}$/.test(h.v) && !nw.some(function(g){ return mates(h.v, g.v) || Duo.one(h.v, g.v); })); })){ Object.keys(H).forEach(function(k){ if (H[k].t1<t0) delete H[k]; }); first = t0; } }
      var Ci = {}; Object.keys(H).forEach(function(k){ if (H[k].t==='i' && /^\d{15}$/.test(H[k].v)) Ci[H[k].v] = H[k].n; }); var Re = need>1 ? real(Ci, o.sure, function(a, b){ return !!(H['i'+a].co && H['i'+a].co[b]); }) : Object.keys(Ci);
      if (Object.keys(inone).length>2) return done ? null : { two:1 };
      var A = Object.keys(H).map(function(k){ return H[k]; }).filter(function(h){ return h.n>=need+(h.t==='e' && need>1 && !(o.sure && o.sure(h.v)) ? 2 : 0) && (h.t!=='i' || Ci[h.v]===undefined || Re.indexOf(h.v)>=0); }), I = A.filter(function(h){ return h.t==='i'; }), Ea = A.filter(function(h){ return h.t==='e'; }), T = A.filter(function(h){ return h.t==='t'; });
      if (!A.length) return null;
      if (done){ // told already; only what it lacked is told once more: the product barcode or the other IMEI came into view later
        var more = A.some(function(h){ return !done[h.t+h.v]; }); if (!more) return null; } else if (!((I.length>=2 || I.length && o.sure && I.some(function(h){ return o.sure(h.v); })) && (Ea.length || T.length)) && now-first<(I.length && !Ea.length && !T.length || I.length===1 && o.doubt && o.doubt(I[0].v) ? wait*2.5 : wait)) return null;   // doubt = GoAct does not know this number: it may be IMEI 2, the other one is waited for
        // an IMEI without its product barcode: wait longer, it is the half that tells the colour
      if (I.length>2 || Ea.length>1) { if (done) return null; if (I.length>2) return { two:1 }; }
      // IMEI 1 is the upper one, or the left one when both stand side by side
      I.sort(function(a, b){ var f = Duo.first(a.v, b.v); return f ? (f===a.v ? -1 : 1) : Math.abs(a.y-b.y)>.03 ? a.y-b.y : a.x-b.x; });
      var again = !!done; done = { re:0 }; A.forEach(function(h){ done[h.t+h.v] = 1; });
      return { im:I.map(function(h){ return h.v; }), ean:Ea.length===1 ? Ea[0].v : '', tag:T.length ? T[0].v : '', eans:Ea.length, again:again };
    };
  }
  // fold: the same lines stand in lib/scan/core.js of the website and in purchase/src/Code.js of the Sheet script; a test compares them.
  // z = what was scanned of one MR by one team, e = one thing done on a phone, d / n = that phone and the person, at = when. Order decides, nothing is written over: '' = done, 'dup' = a box that another phone counted already, 'h' = another phone typed a count meanwhile (not taken)
  function foldNew() { return { b: [], h: {}, hb: {}, m: {}, w: [], ask: 0, fin: null }; }
  function fold(z, e, d, n, at) {
    var k = e.k, c = e.c, H;
    if (k === 'b') {
      H = z.b.filter(function (x) { return x.im.some(function (i) { return e.im.indexOf(i) >= 0; }); });
      if (H.length) { H.concat([e]).forEach(function (x) { x.im.forEach(function (i) { if (H[0].im.indexOf(i) < 0) H[0].im.push(i); }); }); z.b = z.b.filter(function (x) { return x === H[0] || H.indexOf(x) < 0; }); return H[0].d !== d ? 'dup' : ''; }
      z.b.push({ im: e.im.slice(), ean: e.ean || '', c: c, eye: e.eye ? 1 : 0, d: d, n: n });
    } else if (k === 'u') z.b = z.b.filter(function (x) { return x.im.indexOf(e.im[0]) < 0; });
    else if (k === 'h') { if (z.h[c] !== undefined && z.hb[c][0] !== d && z.h[c] !== e.was) return 'h'; z.h[c] = e.q; z.hb[c] = [d, n]; }
    else if (k === 'm') { if (e.on) z.m[c] = [at, n, d]; else delete z.m[c]; }
    else if (k === 'w') { if (!z.w.some(function (x) { return x.t === e.t; })) z.w.push({ t: e.t, at: at, n: n, d: d }); }
    else if (k === 'x') z.w = z.w.filter(function (x) { return x.t !== e.t; });
    else if (k === 'a') z.ask = 1;
    else if (k === 'd') { z.b = z.b.filter(function (x) { return x.d !== d; }); z.w = z.w.filter(function (x) { return x.d !== d; }); Object.keys(z.hb).forEach(function (x) { if (z.hb[x][0] === d) { delete z.h[x]; delete z.hb[x]; } }); Object.keys(z.m).forEach(function (x) { if (z.m[x][2] === d) delete z.m[x]; }); }
    z.fin = k === 'f' ? { at: at, n: n, miss: e.miss || 0 } : k === 'x' || k === 'a' ? z.fin : null; return '';
  }
  // :fold
  // the name of a phone in its points: model, variant (RAM / storage), colour. "TESTPHONE A7 5G(4/64)MISTBLUE". Names without a variant (most feature phones) are one point: the model with its colour
  function parts(n){ n = String(n||'').replace(/^(DEMO |FP-)/, '').trim(); var x = n.match(/^(.*?)\s*\((\d+(?:\s*\/\s*\d+)?)\)\s*(.*)$/); return x ? { m:x[1], v:x[2].replace(/\s/g, ''), c:x[3].replace(/-FR$/, '') } : { m:n, v:'', c:'' }; }
  // want = the right name, is = what the box is ('' = the same). -> { t: every point by itself, h: a heading that names what is wrong }, a / b = what the two are called, such as "GoAct" and "box"
  function points(want, is, a, b){
    var w = parts(want), i = is ? parts(is) : w; if (!w.v && !i.v) return w.m===i.m && (!is || is===want) ? { t:'model and colour right', h:'' } : { t:'model or colour wrong', h:'Wrong model or colour' };
    var G = root.GWName; if (w.m!==i.m && !(G && G.cmp(i.m, w.m)==='same')) return { t:'model wrong', h:'Wrong model' };
    var v = w.v===i.v, c = w.c===i.c || !!G && G.col(w.c)===G.col(i.c); return { t:'model right, '+(v ? 'variant right ('+w.v+')' : 'variant wrong ('+b+' '+(i.v||'?')+', '+a+' '+(w.v||'?')+')')+', '+(c ? 'colour right' : 'colour wrong ('+b+' '+(i.c||'?')+', '+a+' '+(w.c||'?')+')'), h:v && c ? is && is!==want ? 'Wrong item' : '' : !v && !c ? 'Wrong variant and colour' : v ? 'Wrong colour' : 'Wrong variant' };
  }
  root.GWScan = { Duo:Duo, Printed:Printed, order:order, mates:mates, twins:twins, rival:rival, real:real, fold:fold, foldNew:foldNew, parts:parts, points:points, luhn:luhn, gtin:gtin, parse:parse, Check:Check, Look:Look };
})(typeof window==='undefined' ? globalThis : window);
