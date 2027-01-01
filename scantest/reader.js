// Reads barcodes away from the screen, so that the picture never stops. In: { id, w, h, d: pixels }. Out: { id, codes: [{ text, format, x, y }] }, x / y = middle of the code, 0 to 1
importScripts('zxing.js');
// minLineCount must not go down to 1: a tilted, blurred product barcode was then read as another one with a correct check digit (seen 1 Jan 2027)
var Z = ZXingWASM, O = { formats:['EAN13', 'EAN8', 'UPCA', 'Code128', 'Code39', 'QRCode', 'DataMatrix'], tryHarder:true, tryRotate:true, tryInvert:false, tryDownscale:true, minLineCount:3, maxNumberOfSymbols:12 };
var up = Z.prepareZXingModule({ overrides:{ locateFile:function(p, d){ return /\.wasm$/.test(p) ? 'zxing.wasm' : d+p; } }, fireImmediately:true });
up.then(function(){ postMessage({ up:1 }); }, function(e){ postMessage({ bad:String(e && e.message || e) }); });
onmessage = function(e){ var m = e.data, t = Date.now();
  Z.readBarcodes({ data:new Uint8ClampedArray(m.d), width:m.w, height:m.h, colorSpace:'srgb' }, O).then(function(R){
    postMessage({ id:m.id, ms:Date.now()-t, codes:R.filter(function(r){ return r.isValid!==false; }).map(function(r){ var p = r.position; return { text:r.text, format:String(r.format), x:(p.topLeft.x+p.bottomRight.x)/2/m.w, y:(p.topLeft.y+p.bottomRight.y)/2/m.h }; }) });
  }).catch(function(x){ postMessage({ id:m.id, codes:[], err:String(x && x.message || x) }); });
};
