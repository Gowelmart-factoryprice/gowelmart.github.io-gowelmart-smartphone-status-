lib/scan: the barcode scan of Scan QC (qc/scan.js) and of the test page scantest/.
core.js decides, cam.js = camera, sounds and advice, reader.js = reads barcodes in the background, model.js = printed model name (uses lib/ocr).
zxing.js / zxing.wasm: zxing-wasm 3.1.9 (MIT, github.com/Sec-ant/zxing-wasm; ZXing-C++ is Apache 2.0). Both files must be of the same version.
The reader can be changed for another one (such as the camera scanner of an Android app): it only has to call on(codes, quality, now) of GWScanCam.open with codes = [{ text, format, x, y }].
name.js: the name printed on a phone's box against GoAct's name. 4a / 4b, Pro, 4G / 5G are compared strictly, unclear letters and names that may be cut off (G37 / G37 POWER) are asked about.
find.js: finds the lines of print and cuts them out; model.js reads only these, the biggest first, and stops when name, variant and colour are there. In the Purchase and Warehouse apps window.GWOcr (the phone's own text reader) is used when it is there.
