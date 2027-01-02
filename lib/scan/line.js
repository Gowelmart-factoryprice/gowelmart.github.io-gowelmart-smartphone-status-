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
  function cross(c, y, X){ X = X||[0, 1]; var mx = (X[0]+X[1])/2, full = X[0]<=0 && X[1]>=1, o = c.q && c.q.length===8; if (!full && !(c.x>=X[0]-.01 && c.x<=X[1]+.01) && !(o && mx>=Math.min(c.q[0], c.q[2], c.q[4], c.q[6]) && mx<=Math.max(c.q[0], c.q[2], c.q[4], c.q[6]))) return -1; if (c.q && c.q.length===8){ var a = Math.min(c.q[1], c.q[3], c.q[5], c.q[7]), b = Math.max(c.q[1], c.q[3], c.q[5], c.q[7]); return y>=a-.004 && y<=b+.004 ? Math.abs(c.x-mx) : -1; } var d = Math.abs(c.y-y); return d<.07 ? d*4+Math.abs(c.x-mx)*(full ? .2 : 1) : -1; }
  // how many pictures in a row must say the same. EAN, UPC, Code 128 and the square ones check themselves; the others don't, and a 15-digit number that is no IMEI by its check digit may be a misread one
  function need(t, f, app){ return /^(EAN|UPC)/i.test(f) || /QR|Matrix|Aztec|PDF|Code-?128|Code-?93|DataBar/i.test(f) ? /^\d{15}$/.test(t) && (app || !root.GWScan.luhn(t)) ? 3 : 2 : 4; }
  root.GWLine = function(o){
    var me = this, on = get(o.key)==='1', cand = '', votes = 0, t0 = 0, lastP = 0, H = {}, hitAt = 0, seenAt = 0; me.n = 0; me.last = null;
    me.on = function(){ return on; };
    me.set = function(b){ on = !!b; put(o.key, on ? '1' : null); cand = ''; votes = 0; H = {}; me.n = 0; me.last = null; K.setLine(on); };
    me.start = function(){ cand = ''; votes = 0; H = {}; K.setLine(on); }; me.stop = function(){ K.setLine(false); };
    // H = what was given already and is still held in front of the camera: { text: time without it }. Free again when the line was off it for .6 s of pictures (2.5 s while bars are in view that can't be read: it may be the same one)
    me.feed = function(L, q, now){
      var dt = Math.min(250, lastP ? now-lastP : 0), X = [], y = K.lineY(), stop = false; lastP = now;
      (L||[]).forEach(function(c){ var t = clean(c.text, c.format), d = t.replace(/\s/g, '') ? cross(c, y, K.lineX()) : -1; if (d>=0) X.push({ t:t, f:c.format, d:d }); });
      X.sort(function(a, b){ return a.d-b.d; }); var bars = !X.length && !(L||[]).length && q && q.st>=3; if (X.length || bars){ if (!t0) t0 = now; seenAt = now; } else if (now-seenAt>400) t0 = 0;
      Object.keys(H).forEach(function(t){ if (X.some(function(x){ return x.t===t; })) H[t] = 0; else if ((H[t] += dt)>(bars ? 2500 : 600)) delete H[t]; });
      if (K.done) K.done(now-Math.max(seenAt, hitAt)>20000); if (!X.length){ if (now-me.candAt>450){ cand = ''; votes = 0; } return; }
      var b = X[0]; me.candAt = now; if (b.t!==cand){ cand = b.t; votes = 1; } else votes++;
      if (H[b.t]!==undefined) return;
      // right after one code another one: perhaps only the hand that shook, on a label with several bars close together
      if (votes<need(b.t, b.f, K.native())+(now-hitAt<700 ? 3 : 0)) return;
      H[b.t] = 0; hitAt = now; me.n++; me.last = { t:b.t, f:b.f, ms:t0 ? now-t0 : 0 }; t0 = 0; K.mark('#22c55e', 300); K.lineHit(); o.hit(b.t, b.f, me.last.ms);
    };
  };
  root.GWLine.clean = clean; root.GWLine.cross = cross;
})(window);
