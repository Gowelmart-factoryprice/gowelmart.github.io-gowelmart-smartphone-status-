Scan test for the QC check (1 Jan 2027). Not linked from any page; no real purchase, IMEI or price is in here.
The reader itself is in lib/scan/ (also used by Scan QC in qc/). zxing.js / zxing.wasm: zxing-wasm 3.1.9 (MIT, github.com/Sec-ant/zxing-wasm; ZXing-C++ is Apache 2.0). Both files must be of the same version.
models.txt: first 8 digits of an IMEI to phone model, from github.com/MoazEb/tac-database (MIT, October 2026 copy), only the brands sold in India. A hint, never proof.
labels/ and data.js are made by a script with invented numbers.
