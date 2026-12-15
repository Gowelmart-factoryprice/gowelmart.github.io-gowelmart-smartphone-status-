// Makes featurephone/index.html from index.html: same page, but it shows feature phones
// (TYPE OF MATERIAL = M-FEATUREPHONE) from ../data/item-list-fp.csv and ../data/history-fp.json.
// Runs after every sync, so changes to index.html reach the feature phone page by themselves.
import fs from 'node:fs';

let s = fs.readFileSync('index.html', 'utf8');
const swap = (a, b) => { if (!s.includes(a)) throw new Error('not found: ' + a); s = s.split(a).join(b); };

swap("var CAT = { mat:'M-SMARTPHONE', mob:'M-SMARTPHONE', dir:'', hist:'history.json', items:'item-list.csv', tags:true };",
     "var CAT = { mat:'M-FEATUREPHONE', mob:'', dir:'../', hist:'history-fp.json', items:'item-list-fp.csv', tags:false };");
swap('title="Every colour, fresh/activated and item code"', 'title="Every colour and item code"');
swap('placeholder="e.g. POCO X6 ..."', 'placeholder="e.g. NOKIA 105 ..."');
swap("|| '(no colour on item list)'", "|| '-'");   // feature phones have no colour on the item list
swap('<title>GoWelMart stock report</title>', '<title>GoWelMart feature phone stock</title>');
// visible words only (not the M-SMARTPHONE codes or the repo name)
s = s.replace(/(?<![-\w])SMARTPHONE(?![-\w])/g, 'FEATURE PHONE')
     .replace(/(?<![-\w])Smartphone(?![-\w])/g, 'Feature phone')
     .replace(/(?<![-\w.])smartphone(?![-\w])/g, 'feature phone');
fs.mkdirSync('featurephone', { recursive: true });
const out = 'featurephone/index.html';
if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== s) { fs.writeFileSync(out, s); console.log('featurephone page updated'); }
else console.log('featurephone page unchanged');
