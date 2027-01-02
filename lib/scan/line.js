// "Barcode only" (juhain, 2 Jan 2027: "like a real lazer barcode it only scans there any barcode applies"): the phone as a plain scanner. Only the barcode that the line on the picture crosses counts, whatever it is; no model, storage, colour, IMEI 1 / 2.
// The line can be dragged and stays where it was put. Used by Scan for the PC (qc/pcscan.js) and the Test camera (box.js); each has its own switch. Off = nothing in here runs.
// new GWLine({ key: where ON is kept, hit: function(text, format, ms), draw: function() }); feed() gets every picture of the camera (cam.js) while it is on
(function(root){
  var K = root.GWScanCam;
  function get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } } function put(k, v){ try{ if (v===null) localStorage.removeItem(k); else localStorage.setItem(k, v); }catch(e){} }
  // as it is printed: a UPC of 12 digits is given as an EAN with a 0 in front by some readers, a real scanner gives 12. Control characters inside (GS) are left out
  function clean(t, f){ t = String(t===undefined || t===null ? '' : t).replace(/[\u0000-\u001f\u007f]/g, ''); if (/UPC-?A|EAN-?13/i.test(f) && /^0\d{12}$/.test(t)) t = t.slice(1); return t.slice(0, 300); }
  // does the line (y) cross the code? q = its four corners; without them (apps up to 1.7) the middle must be near the line. -> how far its middle is from the middle of the line, or -1
  // X = from where to where the line goes: the middle of the code lies there, or the middle of a short line lies on the code. Two beside each other: the one nearer to the line's middle
  function cross(c, y, X){ X = X||[0, 1]; var mx = (X[0]+X[1])/2, full = X[0]<=0 && X[1]>=1, o = c.q && c.q.length===8; if (!full && !(c.x>=X[0]-.01 && c.x<=X[1]+.01) && !(o && mx>=Math.min(c.q[0], c.q[2], c.q[4], c.q[6]) && mx<=Math.max(c.q[0], c.q[2], c.q[4], c.q[6]))) return -1; if (c.q && c.q.length===8){ var a = Math.min(c.q[1], c.q[3], c.q[5], c.q[7]), b = Math.max(c.q[1], c.q[3], c.q[5], c.q[7]); return y>=a-.004 && y<=b+.004 ? Math.abs(c.x-mx) : -1; } var d = Math.abs(c.y-y); return d<.07 ? d*4+Math.abs(c.x-mx)*(full ? .02 : 1) : -1; }
  // how many pictures in a row must say the same. EAN, UPC, Code 128 and the square ones check themselves; the others don't, and a 15-digit number that is no IMEI by its check digit may be a misread one
  function need(t, f, app){ return /^(EAN|UPC)/i.test(f) || /QR|Matrix|Aztec|PDF|Code-?128|Code-?93|DataBar/i.test(f) ? /^\d{15}$/.test(t) && (app || !root.GWScan.luhn(t)) ? 3 : 2 : 4; }
  root.GWLine = function(o){
    var me = this, on = get(o.key)==='1', cand = '', votes = 0, t0 = 0, lastP = 0, H = {}, hitAt = 0, seenAt = 0, N = {}, F = {}, since = 0, lastY = 0, farAt = 0, told = false, rest = false; me.n = 0; me.last = null;
    me.on = function(){ return on; };
    me.set = function(b){ on = !!b; N = {}; F = {}; hitAt = 0; put(o.key, on ? '1' : null); cand = ''; votes = 0; H = {}; me.n = 0; me.last = null; K.setLine(on && !rest); };
    me.start = function(){ cand = ''; votes = 0; H = {}; K.setLine(on && !rest); };
    // while the phone is not connected the whole picture is read for the QR code of the PC, without the line (juhain, 2 Jan 2027: the code stood below the line and was not taken); the switch stays as it is
    me.rest = function(b){ if (rest===!!b) return; rest = !!b; K.setLine(on && !rest); }; me.stop = function(){ K.setLine(false); };
    // Where every barcode of the last moment is, also one that could not be read in this picture: it moved as the others did. So the neighbour is never taken in its place (juhain's Infinix, 2 Jan 2027: "it kinda scans imei 2 accidentally", two IMEI bars .038 of the picture apart)
    function place(L, now){ var S = {}, n = 0, dx = 0, dy = 0, y = K.lineY(); (L||[]).forEach(function(c){ var t = clean(c.text, c.format); if (!S[t] || Math.abs(c.y-y)<Math.abs(S[t].y-y)) S[t] = { x:c.x, y:c.y, q:c.q && c.q.length===8, at:now }; }); Object.keys(S).forEach(function(t){ var o = N[t]; if (o){ n++; dx += S[t].x-o.x; dy += S[t].y-o.y; } }); Object.keys(N).forEach(function(t){ var o = N[t]; if (S[t]) return; if (now-o.at>700) delete N[t]; else if (n){ o.x += dx/n; o.y += dy/n; } }); Object.keys(S).forEach(function(t){ N[t] = S[t]; }); }
    // is the line really on it? With corners cross() knows. Without (apps up to 1.7): nearer to the line than every other one, also those not read just now, and not in the gap between two. One that stands alone: an IMEI only right at its middle, because the other IMEI may be there unread; the rest after a moment
    function aimed(b){ var c = N[b.t], y = K.lineY(), d = Math.abs(c.y-y), g = 9; if (c.q) return true; Object.keys(N).forEach(function(t){ var o = N[t]; if (t!==b.t && Math.abs(o.x-c.x)<.35 && Math.abs(o.y-c.y)>.008) g = Math.min(g, Math.abs(o.y-c.y)); }); if (g<9 && d>.42*g) return false; if (d<=.02 || g<9) return true; if (/^\d{15}$/.test(b.t)) return false; if (me.al!==b.t){ me.al = b.t; me.a0 = lastP; } return lastP-me.a0>600; }
    function hint(x, now){ var far = x && !cand && now-hitAt>1500; if (!far) farAt = 0; else if (!farAt) farAt = now; var t = far && now-farAt>1000; if (t!==told){ told = t; if (o.hint) o.hint(t ? 'Put the red line on the middle of the barcode.' : ''); } }
    // H = what was given already and is still held in front of the camera: { text: time without it }. Free again only when it AND everything else of its label (F = seen in one picture with it) was out of the picture for .8 s, 4 s while bars are in view that can't be read. Juhain's list, 2 Jan 2027: the line went to and fro between two IMEIs and typed both again and again
    me.feed = function(L, q, now){
      var dt = Math.min(250, lastP ? now-lastP : 0), X = [], y = K.lineY(), stop = false; lastP = now;
      (L||[]).forEach(function(c){ var t = clean(c.text, c.format), d = t.replace(/\s/g, '') ? cross(c, y, K.lineX()) : -1; if (d>=0) X.push({ t:t, f:c.format, d:d }); });
      place(L, now);
      X.sort(function(a, b){ return a.d-b.d; }); var bars = !X.length && !(L||[]).length && q && q.st>=3; if (X.length || bars){ if (!t0) t0 = now; seenAt = now; } else if (now-seenAt>400) t0 = 0;
      var any = (L||[]).map(function(c){ return clean(c.text, c.format); }), st = q && q.st>=3; any.forEach(function(t){ any.forEach(function(u){ if (t!==u) (F[t] = F[t]||{})[u] = 1; }); });
      Object.keys(H).forEach(function(t){ var h = any.indexOf(t)>=0 || any.some(function(u){ return F[t] && F[t][u]; }); if (h) H[t] = 0; else if ((H[t] += dt)>(st && !any.length ? 4000 : 800)) delete H[t]; }); if (!any.length && !st && now-seenAt>3000) F = {};
      if (K.done) K.done(now-Math.max(seenAt, hitAt)>20000); hint(X.length>0, now); if (!X.length){ if (now-me.candAt>450){ cand = ''; votes = 0; } return; }
      var b = X[0]; me.candAt = now; if (!aimed(b)) return; var c = N[b.t], near = Object.keys(N).some(function(t){ return t!==b.t; });
      if (b.t!==cand || near && Math.abs(c.y-lastY)>.02){ cand = b.t; votes = 1; since = now; } else votes++; lastY = c.y; if (H[b.t]!==undefined) return;
      // another barcode of the label that was just scanned: only when the line rests on it, a hand that shakes or goes away over it is not enough. One with a neighbour: a little longer than one that stands alone
      var l = me.last && me.last.t!==b.t && H[me.last.t]!==undefined && (N[me.last.t] && now-N[me.last.t].at<500 || F[b.t] && F[b.t][me.last.t]); if (votes<need(b.t, b.f, K.native())+(near ? 2 : 0) || now-since<(l ? 1200 : near ? 250 : 0)) return;
      H[b.t] = 0; hitAt = now; me.n++; me.last = { t:b.t, f:b.f, ms:t0 ? now-t0 : 0 }; t0 = 0; K.mark('#22c55e', 300); K.lineHit(); o.hit(b.t, b.f, me.last.ms);
    };
  };
  root.GWLine.clean = clean; root.GWLine.cross = cross;
})(window);
