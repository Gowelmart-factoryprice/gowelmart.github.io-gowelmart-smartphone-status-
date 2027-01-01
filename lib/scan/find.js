// Finds the lines of printed text in a picture and cuts only these out, all in the same size and straight, ready for the text reader (juhain's first real box, 1 Jan 2027: 29 s, because the whole picture
// with barcodes, logos and a yellow box was read). o.px = look at it this small: finds a name printed very big, such as the yellow POCO F4 on the front, whose letters are wider than the surroundings that are compared; o.inv = light print on dark. GWFind.cut(canvas, turn) -> [{ cv, x, y, h }], the biggest print first, or null. turn = quarter turns from the barcodes, in degrees
(function(root){
  function canvas(w, h){ var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function turned(cv, a, k){ var r = a*Math.PI/180, w = cv.width*k, h = cv.height*k, c = canvas(Math.abs(w*Math.cos(r))+Math.abs(h*Math.sin(r)), Math.abs(w*Math.sin(r))+Math.abs(h*Math.cos(r))), x = c.getContext('2d', { willReadFrequently:true }); x.fillStyle = '#999'; x.fillRect(0, 0, c.width, c.height); x.translate(c.width/2, c.height/2); x.rotate(-r); x.drawImage(cv, -w/2, -h/2, w, h); return c; }
  // marks of ink (darker than what is around them, or lighter with inv) as boxes { x, y, w, h }
  function marks(c, inv){
    var W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data, N = W*H, g = new Uint8Array(N), I = new Uint32Array((W+1)*(H+1)), m = new Uint8Array(N), i, x, y, R = Math.max(8, Math.round(W/60));
    for (i = 0; i < N; i++) g[i] = (d[i*4]*77+d[i*4+1]*150+d[i*4+2]*29)>>8;
    for (y = 0; y < H; y++){ var s = 0; for (x = 0; x < W; x++){ s += g[y*W+x]; I[(y+1)*(W+1)+x+1] = I[y*(W+1)+x+1]+s; } }
    for (y = 0; y < H; y++){ var y0 = Math.max(0, y-R), y1 = Math.min(H, y+R+1); for (x = 0; x < W; x++){ var x0 = Math.max(0, x-R), x1 = Math.min(W, x+R+1), a = (I[y1*(W+1)+x1]-I[y0*(W+1)+x1]-I[y1*(W+1)+x0]+I[y0*(W+1)+x0])/((x1-x0)*(y1-y0)), v = g[y*W+x]; if (inv ? v>a*1.18+10 : v<a*.82-4) m[y*W+x] = 1; } }
    var L = [], st = new Int32Array(N);
    for (i = 0; i < N; i++) if (m[i]===1){ var n = 0, c0 = 0, ax = W, ay = H, bx = 0, by = 0; st[n++] = i; m[i] = 2; while (n){ var p = st[--n]; x = p%W; y = (p-x)/W; c0++; if (x<ax) ax = x; if (x>bx) bx = x; if (y<ay) ay = y; if (y>by) by = y; for (var dy = -1; dy < 2; dy++) for (var dx = -1; dx < 2; dx++){ var X = x+dx, Y = y+dy; if (X<0 || Y<0 || X>=W || Y>=H) continue; var q = Y*W+X; if (m[q]===1){ m[q] = 2; st[n++] = q; } } } L.push({ x:ax, y:ay, w:bx-ax+1, h:by-ay+1, n:c0 }); }
    return L;
  }
  // the letters of a big name that stand on one straight line: the line through two of them that most others fit, all about equally high. -> { a: how it is turned, x, y: its middle, w, m: height of a letter, n }
  function near(A, p){ A.sort(function(a, b){ return a.x-b.x; }); var i = A.indexOf(p), a = i, b = i; while (a>0 && A[a].x-A[a-1].x-A[a-1].w<p.h*1.3) a--; while (b<A.length-1 && A[b+1].x-A[b].x-A[b].w<p.h*1.3) b++; return A.slice(a, b+1); }
  function row(L){
    var B = null; L.forEach(function(p, i){ L.forEach(function(q, j){ if (j<=i || Math.abs(p.h-q.h)>Math.max(p.h, q.h)*.25) return; var X = p.x+p.w/2, Y = p.y+p.h/2, d = q.x+q.w/2-X, e = q.y+q.h/2-Y; if (d<p.h*.5 || Math.abs(e)>d*.6) return; var l = Math.sqrt(d*d+e*e), A = near(L.filter(function(m){ return Math.abs(m.h-p.h)<p.h*.28 && Math.abs((m.y+m.h/2-Y)*d-(m.x+m.w/2-X)*e)/l<p.h*.14; }), p), v = A.reduce(function(t, m){ return t+m.n; }, 0); if (A.length>2 && (!B || A.length>B.A.length || A.length===B.A.length && v>B.v)) B = { A:A, v:v, a:Math.atan2(e, d)*180/Math.PI, h:p.h }; }); });
    if (!B) return null; B.A.sort(function(p, q){ return p.x-q.x; });
    var x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0; B.A.forEach(function(m){ x0 = Math.min(x0, m.x); x1 = Math.max(x1, m.x+m.w); y0 = Math.min(y0, m.y); y1 = Math.max(y1, m.y+m.h); }); return { a:B.a, x:(x0+x1)/2, y:(y0+y1)/2, w:x1-x0, m:B.h, n:B.A.length, L:B.A };
  }
  function lines(M, W, H, big){
    var T = M.filter(function(b){ return b.h>=7 && b.h<=H*(big ? .5 : .16) && b.w<=b.h*6 && b.n>=8; }).sort(function(a, b){ return a.x-b.x; });
    // the bars of a barcode: many thin marks of the same height side by side
    var thin = T.filter(function(b){ return b.h>b.w*3.2; }); thin.forEach(function(b){ var n = 0; thin.forEach(function(o){ if (o!==b && Math.abs(o.x-b.x)<b.h*1.6 && Math.abs(o.h-b.h)<b.h*.2 && Math.abs(o.y-b.y)<b.h*.25) n++; }); if (n>=6) b.bar = 1; });
    T = T.filter(function(b){ return !b.bar; }); var G = []; if (big){ T = T.sort(function(p, q){ return q.h-p.h; }).slice(0, 70); for (var u = 0, z; u < 4 && (z = row(T)); u++){ G.push(z); T = T.filter(function(m){ return z.L.indexOf(m)<0; }); } return G; }
    T.forEach(function(b){ var best = null, bd = 1e9; G.forEach(function(g){ var l = g.l, mh = Math.max(g.h, b.h), ov = Math.min(l.y+l.h, b.y+b.h)-Math.max(l.y, b.y), gap = b.x-(l.x+l.w); if (gap>mh*1.15 || gap<-mh*.6 || ov<Math.min(l.h, b.h)*(big ? .25 : .5) || b.h>g.h*2.3) return; if (gap<bd){ bd = gap; best = g; } }); if (best){ best.L.push(b); if (b.h>=best.h*.55) best.l = b; best.h = Math.max(best.h*.9, b.h); } else G.push({ l:b, h:b.h, L:[b] }); });
    return G.filter(function(g){ return g.L.length>=3; }).map(function(g){ var x = 1e9, y = 1e9, r = 0, b = 0; g.L.forEach(function(m){ x = Math.min(x, m.x); y = Math.min(y, m.y); r = Math.max(r, m.x+m.w); b = Math.max(b, m.y+m.h); }); var f = g.L[0], e = g.L[g.L.length-1]; return { x:x, y:y, w:r-x, h:b-y, m:g.L.map(function(m){ return m.h; }).sort(function(p, q){ return p-q; })[g.L.length>>1], n:g.L.length, t:g.L.filter(function(m){ return m.h>m.w*3.2; }).length/g.L.length, a:Math.atan2(e.y+e.h-f.y-f.h, e.x+e.w/2-f.x-f.w/2)*180/Math.PI }; }).filter(function(g){ return g.w>g.m*1.6; });
  }
  // black letters on white, nothing between (Otsu)
  function ink(c){ var x = c.getContext('2d'), m = x.getImageData(0, 0, c.width, c.height), d = m.data, H = new Array(256).fill(0), n = d.length/4, i, s = 0, sb = 0, wb = 0, best = 0, t = 128; for (i = 0; i < d.length; i += 4){ H[d[i]]++; s += d[i]; } for (i = 0; i < 256; i++){ wb += H[i]; if (!wb || wb===n) continue; sb += i*H[i]; var a = sb/wb-(s-sb)/(n-wb), v = wb*(n-wb)*a*a; if (v>best){ best = v; t = i; } } for (i = 0; i < d.length; i += 4){ var q = Math.max(0, Math.min(255, (d[i]-t)*4+128)); d[i] = d[i+1] = d[i+2] = q; } x.putImageData(m, 0, 0); }
  // big rows, each turned straight by itself
  function rows(src, L, k, inv){ return L.map(function(g){ var r = g.a*Math.PI/180, m = g.m/k, w = g.w/k/Math.cos(r)+m, h = m*1.45, z = 34/m, cv = canvas(w*z+20, h*z+8), x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.filter = inv ? 'invert(1) grayscale(1) contrast(1.5)' : 'grayscale(1) contrast(1.5)'; x.translate(cv.width/2, cv.height/2); x.scale(z, z); x.rotate(-r); x.translate(-g.x/k, -g.y/k); x.beginPath(); g.L.forEach(function(b){ x.rect((b.x-1.5)/k, (b.y-1.5)/k, (b.w+3)/k, (b.h+3)/k); }); x.clip(); x.drawImage(src, 0, 0); ink(cv); return { cv:cv, x:(g.x-g.w/2)/k, y:g.y/k-m/2, h:m, big:m }; }); }
  function cut(src, turn, o){
    o = o||{}; var q = Math.round((turn||0)/90)*90, k = Math.min(1, (o.px||1000)/Math.max(src.width, src.height)), c = turned(src, q, k), L = lines(marks(c, o.inv), c.width, c.height, o.px), a = q, A = L.filter(function(g){ return g.w>g.m*5; }).map(function(g){ return [g.a, g.w]; }).sort(function(x, y){ return x[0]-y[0]; });
    if (o.px) return rows(src, L.sort(function(x, y){ return y.m*y.w-x.m*x.w; }).slice(0, o.max||3), k, o.inv);
    if (A.length){ var t = A[A.length>>1][0]; if (Math.abs(t)>1.2 && Math.abs(t)<30){ a = q+t; c = turned(src, a, k); L = lines(marks(c, o.inv), c.width, c.height, o.px); } }
    L = L.filter(function(g){ return g.t<.7; }); if (!L.length) return null;
    // the biggest print first: name, variant and colour are never the smallest, so they are known after the first few lines
    L.forEach(function(g){ g.s = g.m*(g.n>26 ? .55 : 1)*(g.n<4 ? .7 : 1); }); L.sort(function(x, y){ return y.s-x.s; }); L = L.slice(0, o.max||28);
    var big = k<1 ? turned(src, a, 1) : c, S = big.width/c.width; return L.map(function(g){ var p = g.m*.5, v = g.m*.22, w = (g.w+2*p)*S, h = (g.h+2*v)*S, z = Math.min(32/(g.m*S), 2, 1600/w), cv = canvas(w*z+20, h*z+12), x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.filter = o.inv ? 'invert(1) grayscale(1) contrast(1.3)' : 'grayscale(1) contrast(1.3)'; x.drawImage(big, (g.x-p)*S, (g.y-v)*S, w, h, 10, 6, w*z, h*z); return { cv:cv, x:g.x*S, y:g.y*S, h:g.h*S }; });
  }
  root.GWFind = { cut:cut };
})(window);
