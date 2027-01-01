// The name printed on a phone's box against the item's name in GoAct (juhain, 1 Jan 2027: the box says "Nothing Phone (4a)", GoAct "NOTHINGPHONE 4A 5G"; "the 4a 4b r the most important things to match").
// Words that tell nothing are left out (brand twice, phone, galaxy, brackets, spaces); what tells two models apart is compared letter by letter. Letters that are easily read wrongly (4a / 41, b / 6 / 8) give 'soft': the person is asked, it never passes.
// No screen in here, can be tested alone. Needs core.js
(function(root){
  var BRAND = ['SAMSUNG', 'REDMI', 'POCO', 'REALME', 'NARZO', 'VIVO', 'IQOO', 'OPPO', 'MOTO', 'IPHONE', 'ONEPLUS', 'TECNO', 'INFINIX', 'NOKIA', 'HMD', 'LAVA', 'ITEL', 'AIPLUS', 'NOTHING', 'CMF', 'HONOR', 'JIO', 'MICROMAX', 'KARBONN', 'PIXEL', 'PHILIPS', 'MIVI', 'VILLAON', 'XIAOMI'], BR = new RegExp('('+BRAND.join('|')+')', 'g');
  var WORD = /^(PRO|PLUS|POWER|LITE|NEO|MAX|ULTRA|FUSION|TURBO|SE|FE|STYLUS|ELITE|EDGE|SPEED|PRIME|NOTE|SPL|HD)/, SOFT = '0O 0Q 0D OQ OD 1I 1L 1T 1A IL 2Z 5S 6G 6B 8B 68 9G 4A 4D AO AQ A0 3B 38 3E CG VY UV'.split(' ');
  // -> { b: brand, m: the rest, such as 4APRO, n: 5G / 4G / '' }
  function key(name){
    var s = String(name||'').toUpperCase().replace(/^[\s-]*(DEMO |FP-)?/, '').replace(/\bAI ?\+/g, 'AIPLUS').replace(/\+/g, 'PLUS').replace(/[^A-Z0-9]/g, ' ').replace(/\bGALAXY\b/g, 'SAMSUNG').replace(/MOTOROLA/g, 'MOTO').replace(/APPLE/g, 'IPHONE').replace(/EGDE/g, 'EDGE').replace(/FUSSION/g, 'FUSION').replace(/\bNEON\b|(\d)NEON\b/g, '$1NEO').replace(/(\d)O(?=[A-Z]|\b)/g, '$10');
    var B = s.match(BR)||[], b = B.indexOf('CMF')>=0 ? 'CMF' : B[B.length-1]||'', m = s.replace(BR, ' ').replace(/IPHONE/g, ' ').replace(/SMARTPHONE|PHONE|MOBILE|\bBY\b/g, ' ').replace(/\s/g, ''), x = /^(.+?)([45]G)$/.exec(m);
    return x ? { b:b, m:x[1], n:x[2] } : { b:b, m:m, n:'' };
  }
  function soft(a, b){ if (a.length!==b.length || a===b) return false; for (var i = 0; i < a.length; i++) if (a[i]!==b[i] && SOFT.indexOf(a[i]+b[i])<0 && SOFT.indexOf(b[i]+a[i])<0) return false; return true; }
  // p = what the box prints, g = GoAct's name. 'same' | 'net' = only 4G / 5G is not written on one side | 'soft' = may be read wrongly | 'part' = the box name may be cut off (G37, GoAct G37POWER) | 'other' | '' = nothing to compare
  function cmp(p, g){
    var a = key(p), b = key(g); if (!a.m || !b.m) return ''; if (a.b && b.b && a.b!==b.b) return 'other';
    if (a.m===b.m) return a.n===b.n || /^(NOTHING|CMF|IPHONE)$/.test(a.b||b.b) && (!a.n || !b.n) ? 'same' : a.n && b.n ? 'other' : 'net';
    if (soft(a.m, b.m)) return 'soft'; if (b.m.indexOf(a.m)===0 && WORD.test(b.m.slice(a.m.length))) return 'part';
    return 'other';
  }
  // a feature phone has no variant and its colour stands in the name: only its number is compared
  function plain(p, g){ var a = (key(p).m.match(/\d{2,}/)||[''])[0], b = (key(g).m.match(/\d{2,}/)||[''])[0], x = key(p).b, y = key(g).b; return x && y && x!==y ? 'other' : a && b && a!==b && !soft(a, b) ? 'other' : ''; }
  function like(p, g){ var x = root.GWScan.parts(g); return x.v ? cmp(p, x.m) : plain(p, g); }
  function col(c){ return String(c||'').toUpperCase().replace(/-(FR|DEMO).*$/, '').replace(/PANTONE|[^A-Z]/g, '').replace(/GRAY/g, 'GREY'); }
  function same(a, b){ var x = root.GWScan.parts(a), y = root.GWScan.parts(b); return a===b || !!x.v && !!y.v && cmp(x.m, y.m)==='same' && root.GWModel.sameVar(x.v, y.v) && col(x.c)===col(y.c); }
  function varOk(r, v){ return r.variant ? v.indexOf('/')>=0 ? root.GWModel.sameVar(r.variant, v) : r.variant.split('/')[1]===v : r.rom ? v===r.rom : false; }
  // r = { name, variant, rom, colour:[..] } as printed, N = { item code: GoAct's name } -> L = the items that are exactly this (model, variant, colour), whole = the model is certain: no longer name begins like it (G37 and G37 POWER), known = GoAct has a model with this very name
  function find(r, N){
    var K = Object.keys(N), C = (r.colour||[]).map(col), me = key(r.name), L = [], known = false, whole = true, nets = {};
    K = K.map(function(c){ var p = root.GWScan.parts(N[c]); return { c:c, p:p, x:p.v ? cmp(r.name, p.m) : '' }; }); K.forEach(function(o){ if (o.x==='same' || o.x==='net') nets[key(o.p.m).n] = 1; });
    // 4G / 5G not written on one side: no matter when GoAct has this model in one of them only. Both there and no 5G read on the box = not certain
    var two = Object.keys(nets).length>1; if (two && !me.n && !/^(NOTHING|CMF|IPHONE)$/.test(me.b)) whole = false;
    K.forEach(function(o){ var c = o.c, p = o.p, x = o.x==='net' && !two ? 'same' : o.x; if (x==='part') whole = false; if (x!=='same') return; known = true; if (varOk(r, p.v) && C.indexOf(col(p.c))>=0) L.push(c); });
    return { L:whole ? L : [], whole:whole, known:known && !!me.b };
  }
  // the printed name as one word for remembering it: only with variant and colour, so that it can mean one item only
  function id(r){ var k = key(r.name), v = r.variant||r.rom, c = col((r.colour||[])[0]); return k.b && k.m && v && c ? ('n'+k.b+k.m+k.n+'/'+v+'/'+c).slice(0, 60) : ''; }
  root.GWName = { key:key, cmp:cmp, like:like, col:col, same:same, find:find, id:id };
})(typeof window==='undefined' ? globalThis : window);
