// Reads barcodes away from the screen, so that the picture never stops. In: { id, w, h, d: pixels }. Out: { id, codes: [{ text, format, x, y, a }] }, x / y = middle of the code, 0 to 1, a = how it is turned (degrees)
importScripts('zxing.js');
// minLineCount must not go down to 1: a tilted, blurred product barcode was then read as another one with a correct check digit (seen 1 Jan 2027)
var Z = ZXingWASM, O = { formats:['EAN13', 'EAN8', 'UPCA', 'Code128', 'Code39', 'QRCode', 'DataMatrix'], tryHarder:true, tryRotate:true, tryInvert:false, tryDownscale:true, minLineCount:3, maxNumberOfSymbols:12 };
var up = Z.prepareZXingModule({ overrides:{ locateFile:function(p, d){ return /\.wasm$/.test(p) ? 'zxing.wasm' : d+p; } }, fireImmediately:true });
up.then(function(){ postMessage({ up:1 }); }, function(e){ postMessage({ bad:String(e && e.message || e) }); });
// how the picture is, for the advice when a barcode can't be read: m = brightness, g = share of pure white, st = rows that look like a barcode
function look(d, w, h){ var n = 0, a = 0, g = 0, st = 0; for (var y = Math.round(h*.12); y < h*.88; y += Math.max(6, Math.round(h/60))){ var p = -1, up = 0, turns = 0; for (var x = Math.round(w*.05); x < w*.95; x += 2){ var i = (y*w+x)*4, v = (d[i]*3+d[i+1]*6+d[i+2])/10; n++; a += v; if (v>250) g++; if (p>=0){ var k = v-p>28 ? 1 : p-v>28 ? -1 : 0; if (k && k!==up){ up = k; turns++; } } p = v; } if (turns>36) st++; } return { m:Math.round(a/n), g:g/n, st:st }; }
onmessage = function(e){ var m = e.data, t = Date.now(), d8 = new Uint8ClampedArray(m.d), q = m.q ? look(d8, m.w, m.h) : null;
  Z.readBarcodes({ data:d8, width:m.w, height:m.h, colorSpace:'srgb' }, O).then(function(R){
    postMessage({ id:m.id, q:q, ms:Date.now()-t, codes:R.filter(function(r){ return r.isValid!==false; }).map(function(r){ var p = r.position; return { text:r.text, format:String(r.format), a:Math.atan2(p.topRight.y-p.topLeft.y, p.topRight.x-p.topLeft.x)*180/Math.PI, x:(p.topLeft.x+p.bottomRight.x)/2/m.w, y:(p.topLeft.y+p.bottomRight.y)/2/m.h }; }) });
  }).catch(function(x){ postMessage({ id:m.id, q:q, codes:[], err:String(x && x.message || x) }); });
};
