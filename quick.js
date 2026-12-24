/* GoWelMart stock site - Quick search (search/): one model, or one item code, on the whole screen.
   Loaded only by search/index.html, which is a copy of overview/index.html, so every figure comes from the same functions as the
   Reorder list, All models and Item sales (rdSpeed, rdNeed, isRows, moves ...). Nothing is worked out in a second way here.
   Address: search/#m=<model> or search/#c=<item code>, so Back, a reload and a sent link open the same item. */
var QS = { all:[], models:[], by:{}, code:{}, q:'', mode:'model', sel:-1, L:[], key:'', c:'', D:30, from:'', to:'', s30:{}, f:{ cat:'', ag:{}, pr:'', br:'', st:'' }, vm:'billed', fo:false };
(function(){ var css = '\
.qsp{padding:0!important;border-radius:18px!important}.qs-hero{background:linear-gradient(120deg,#0f766e 0%,#0e7490 45%,#4338ca 100%);color:#fff;padding:18px 24px 18px;border-radius:17px 17px 0 0}\
.qs-bar{display:flex;gap:10px;align-items:stretch;flex-wrap:wrap}.qs-box{position:relative;flex:1 1 340px;min-width:0}\
.qs-box::before{content:"";position:absolute;left:17px;top:50%;width:19px;height:19px;margin-top:-9px;background:var(--mut);z-index:1;pointer-events:none;-webkit-mask:var(--qi) center/contain no-repeat;mask:var(--qi) center/contain no-repeat;--qi:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%23000\' stroke-width=\'2.4\' stroke-linecap=\'round\'%3E%3Ccircle cx=\'11\' cy=\'11\' r=\'7\'/%3E%3Cpath d=\'M16.5 16.5L21 21\'/%3E%3C/svg%3E")}\
.qs-box input{width:100%;height:52px;box-sizing:border-box;padding:0 16px 0 47px;border:0;border-radius:14px;background:var(--card);color:var(--ink);font:inherit;font-size:17px;font-weight:600;box-shadow:0 6px 20px rgba(2,6,23,.22)}.qs-box input::placeholder{font-weight:500;color:var(--mut)}.qs-box input:focus,.qs-box input:focus-visible{outline:3px solid rgba(255,255,255,.55);outline-offset:0}\
.qs-seg{display:flex;border:1.5px solid rgba(255,255,255,.4);border-radius:14px;padding:4px;gap:3px;background:rgba(255,255,255,.1)}.qs-seg button,.qs-fb{font:inherit;font-size:13.5px;font-weight:700;color:#fff;background:none;border:0;border-radius:10px;padding:0 15px;min-height:40px;cursor:pointer;white-space:nowrap}.qs-seg button.on{background:#fff;color:#0f766e}\
.qs-fb{border:1.5px solid rgba(255,255,255,.4);border-radius:14px;background:rgba(255,255,255,.1)}.qs-fb:hover,.qs-seg button:not(.on):hover{background:rgba(255,255,255,.2)}.qs-seg button:focus-visible,.qs-fb:focus-visible{outline:2px solid #fff;outline-offset:1px}\
.qs-on{display:flex;flex-wrap:wrap;gap:6px;margin-top:11px}.qs-on:empty{display:none}.qs-on button{font:inherit;font-size:12px;font-weight:700;border:0;border-radius:999px;padding:4px 11px;background:rgba(255,255,255,.2);color:#fff;cursor:pointer}.qs-on button:hover{background:rgba(255,255,255,.34)}\
.qs-res{position:absolute;left:0;right:0;top:calc(100% + 7px);z-index:39;max-height:min(62vh,560px);overflow:auto;overscroll-behavior:contain;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:14px;box-shadow:0 18px 50px rgba(2,6,23,.35);padding:6px}.qs-res[hidden]{display:none}\
.qs-r{display:flex;align-items:center;gap:12px;width:100%;box-sizing:border-box;text-align:left;font:inherit;color:inherit;background:none;border:0;border-radius:10px;padding:8px 11px;cursor:pointer}.qs-r:hover{background:var(--soft)}.qs-r.sel{background:color-mix(in srgb,var(--brand) 15%,var(--card))}.qs-r>span:first-child{flex:1;min-width:0}\
.qs-r b{display:block;font-size:14px;font-weight:700;overflow-wrap:anywhere}.qs-r small{display:block;font-size:12px;color:var(--mut);margin-top:1px}.qs-r mark{background:none;color:var(--brand);font-weight:800}.qs-r .qn{flex:none;text-align:right;font-size:12px;color:var(--mut);min-width:58px}.qs-r .qn b{font-size:15px;color:var(--ink);font-variant-numeric:tabular-nums}.qs-r .qn b.red{color:var(--red)}\
.qs-r.kid{padding-left:30px}.qs-r.kid b{font-size:13px}.qs-c .qs-r{gap:8px}.qs-c .qs-r .qn{min-width:44px}.qs-c .qs-r small{white-space:nowrap}.qs-none{padding:16px;color:var(--mut);font-size:13.5px}.qs-more{padding:8px 11px;font-size:12px;color:var(--mut)}\
.qs-filt{border-bottom:1px solid var(--line);background:var(--soft);padding:14px 24px 6px}.qs-filt[hidden]{display:none}.qs-filt .ovtabs{margin-bottom:8px;align-items:center}.qs-filt .ovtabs>.agsep:first-child{margin-left:0;min-width:118px}.qs-filt select{font:inherit;font-size:12.5px;font-weight:600;padding:5px 10px;border:1px solid var(--line);border-radius:9px;background:var(--card);color:var(--ink);max-width:220px}\
#qsBody{display:block;padding:18px 24px 24px;min-height:420px}\
.qs-h{display:flex;align-items:center;gap:10px;margin:0 0 9px;font-size:12px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--mut)}.qs-h button{margin-left:auto}\
.qs-rec{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:20px}.qs-chip{font:inherit;font-size:13px;font-weight:600;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:999px;padding:7px 14px;cursor:pointer;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.qs-chip small{font-weight:500;color:var(--mut);font-size:12px}.qs-chip:hover,.qs-chip.on{border-color:var(--brand)}.qs-chip.on{background:var(--brand);color:#fff}.qs-chip.on small{color:inherit}\
.qs-g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.qs-c{border:1px solid var(--line);border-radius:16px;padding:14px 8px 8px;background:var(--card);min-height:352px;box-sizing:border-box}.qs-c>.qs-h{padding:0 11px;letter-spacing:.03em;text-transform:none;font-size:14px;color:var(--ink)}.qs-c>.qs-h i{font-style:normal;font-weight:600;font-size:12px;color:var(--mut);margin-left:auto}.qs-c>.qs-h::before{content:"";width:9px;height:9px;border-radius:50%;background:var(--qc)}\
.qs-list{border:1px solid var(--line);border-radius:16px;padding:6px;max-height:560px;overflow:auto;margin-bottom:20px}\
.qs-t{display:flex;flex-wrap:wrap;align-items:flex-start;gap:8px 16px;margin-bottom:13px}.qs-t>div:first-child{flex:1 1 320px;min-width:0}.qs-t h4{margin:0;font-size:clamp(20px,2vw,28px);font-weight:800;line-height:1.2;letter-spacing:-.01em;overflow-wrap:anywhere}.qs-t .qt{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;margin-top:6px;font-size:13.5px;color:var(--mut)}.qs-t .qt b{color:var(--ink)}.qs-acts{display:flex;gap:8px;flex-wrap:wrap}\
.qs-cols{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 15px}.qs-cols em{font-style:normal;font-size:10.5px;opacity:.75}\
.qs-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(142px,1fr));gap:11px;margin-bottom:20px}.qs-k>div{border:1px solid var(--line);border-radius:14px;padding:12px 15px;background:var(--soft);min-width:0}.qs-k span{display:block;font-size:12px;font-weight:600;color:var(--mut)}.qs-k b{display:block;white-space:nowrap;font-size:clamp(20px,1.55vw,25px);font-weight:800;line-height:1.25;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.qs-k i{display:block;font-style:normal;font-size:12px;line-height:1.35;color:var(--mut)}.qs-k .r b{color:var(--red)}.qs-k .a b{color:var(--amber)}.qs-k .g b{color:var(--green)}.qs-k .m{background:color-mix(in srgb,var(--brand) 11%,var(--card));border-color:color-mix(in srgb,var(--brand) 35%,var(--line))}.qs-k a{color:var(--brand);cursor:pointer;font-weight:600}\
.qs-per{margin:0 0 11px!important;align-items:center}.qs-per input{padding:5px 8px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);font:inherit;font-size:13px}.qs-per>.qs-h{margin:0 8px 0 0}\
.qs-two{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:18px;align-items:start}.qs-two .tblwrap{max-height:430px;overflow:auto;border:1px solid var(--line);border-radius:14px}.qs-two td:first-child,.qs-two th:first-child{padding-left:14px!important}.qs-two td:last-child,.qs-two th:last-child{padding-right:14px!important}.qs-two .cdn{cursor:pointer}.qs-wait{min-height:560px}\
@media(min-width:901px){.qs-k.k2{display:flex;flex-wrap:wrap}.qs-k.k2>div{flex:1 1 86px}.qs-k.k2>div.g{flex:1.5 1 140px}}@media(max-width:1100px){.qs-g3{grid-template-columns:minmax(0,1fr)}.qs-c{min-height:0}}\
@media(max-width:900px){.wrap .panel.qsp{padding:0!important}.qs-hero{padding:14px 12px}.qs-bar{gap:8px}.qs-box{flex:1 0 100%}.qs-box input{height:48px;font-weight:600}.qs-seg{flex:1}.qs-seg button{flex:1;padding:0 8px}.qs-filt{padding:12px 12px 2px}.qs-filt select{max-width:none;height:36px}#qsBody{padding:14px 12px 16px}.qs-res{max-height:58vh}.qs-k{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:16px}.qs-k>div{padding:10px 12px}.qs-k b{font-size:21px}.qs-k>div:last-child:nth-child(odd){grid-column:1/-1}.qs-two{grid-template-columns:minmax(0,1fr)}.qs-rec,.qs-cols{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin-left:-12px;margin-right:-12px;padding:0 12px 1px}.qs-chip{flex:none;max-width:78vw}.qs-list{max-height:62vh}.qs-acts .btn{min-height:36px}.qs-days th,.qs-days td{padding-left:4px!important;padding-right:4px!important}.qs-days th{white-space:normal!important;letter-spacing:0!important;font-size:10.5px!important;vertical-align:bottom}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  try{ if (localStorage.getItem('gwm_qs_vm')==='web') QS.vm = 'web'; }catch(e){} })();

// ---- data ----------------------------------------------------------------
var QS_OFF = 'Not on the item lists';
function qsCat(k){ return k==='EOL' ? 'EOL' : k==='X' ? QS_OFF : catName(k); }
function qsGrp(it){ return it.cat==='ACC' ? accGrp(it.mob) : ''; }
function qsNorm(s){ return String(s||'').toUpperCase().replace(/[^A-Z0-9]+/g, ''); }
function qsData(rows){ QS.src = rows.filter(function(it){ return /^(SP|FP|ACC|FPG|FPS|EA|EOL|C\d+)$/.test(it.cat); }); qsIndex(QS.src); }
function qsIndex(rows){
  QS.all = rows; QS.code = {}; QS.by = {}; QS.models = modelsOf(rows);
  rows.forEach(function(it){ QS.code[it.code] = it; it.f = (it.name+' '+it.model+' '+it.code+' '+it.col+' '+it.brand+' '+(qsGrp(it) || qsCat(it.cat))).toUpperCase(); it.fn = qsNorm(it.name+it.model+it.col); it.fn2 = qsNorm(it.brand+it.model+it.col); });
  QS.models.forEach(function(m){ QS.by[m.key] = m; m.items = m.codes.map(function(c){ return QS.code[c]; }); m.items.forEach(function(it){ it.m = m; }); m.n0 = m.name.toUpperCase(); });
}
// an item code that sits in two category histories (it was moved to another category) counts once: the highest stock any list holds, as on Sold & arrived
function qsOne(res){
  var at = {}, dup = {}, any = false; res.forEach(function(h, i){ ((h || {}).snaps || []).forEach(function(s){ for (var c in s.d){ if (at[c]===undefined) at[c] = i; else if (at[c] !== i) dup[c] = any = true; } }); });
  if (!any) return; var E = [], cur = {}, out = {};
  // a code that came back from End of life: its End of life time is left out, as on the Reorder list, so both show the same Per day
  var el = (res[Object.keys(HFILES).indexOf('EOL')] || {}).snaps || []; for (var k in dup) if (QS.code[k] && QS.code[k].cat !== 'EOL') el.forEach(function(s){ delete s.d[k]; });
  res.forEach(function(h, i){ ((h || {}).snaps || []).forEach(function(s){ for (var c in dup) if (s.d[c]){ E.push([s.t, c, i, s.d[c]]); delete s.d[c]; } }); });
  E.sort(function(a,b){ return Date.parse(a[0]) - Date.parse(b[0]); });
  E.forEach(function(e){ var x = cur[e[1]] = cur[e[1]] || {}, now = null; x[e[2]] = e[3]; for (var i in x) if (!now || x[i][0] > now[0]) now = x[i]; (out[e[0]] = out[e[0]] || {})[e[1]] = now; });
  res.push({ snaps:Object.keys(out).map(function(t){ return { t:t, d:out[t] }; }) });
}
// once per load of the sales: units sold in the last 30 days of every code, and codes that were sold but are on no item list
function qsSales(){
  if (!HX.h || QS.sFor === isDaily()) return; var D = QS.sFor = isDaily(), from = istDay0(Date.now()) - 29*864e5, X = [], c, d;
  QS.s30 = {}; for (c in D.sold){ var n = 0; for (d in D.sold[c]) if (+d >= from) n += D.sold[c][d]; QS.s30[c] = n;
    if (QS.src && !QS.code[c] && HX.rn[c]){ var r = HX.rn[c]; X.push({ cat:'X', mob:r[3]||'', brand:String(r[0]||'-').trim().split(/[\s(]/)[0].toUpperCase() || '-', pr:prioOf(r[4]), code:c, col:String(r[1]||'').toUpperCase(), name:r[0]||('Item '+c), model:String(r[2]||r[0]||('Item '+c)).toUpperCase(), tot:0, free:0, price:0 }); } }
  if (X.length) qsIndex(QS.src.concat(X));
  QS.models.forEach(function(m){ m.s30 = qsSum(QS.s30, m.codes); });
}
function qsSum(map, codes){ var n = 0; codes.forEach(function(c){ n += map[c] || 0; }); return n; }

// ---- search ---------------------------------------------------------------
function qsOk(it, pr){ var f = QS.f; return (!f.cat || it.cat===f.cat) && (!Object.keys(f.ag).length || it.cat==='ACC' && !!f.ag[qsGrp(it)]) && (!f.pr || pr===f.pr) && (!f.br || it.brand===f.br); }
function qsStk(x){ return !QS.f.st || (QS.f.st==='in' ? x.tot > 0 : x.tot <= 0); }
function qsAny(){ var f = QS.f; return !!(f.cat || f.pr || f.br || f.st || Object.keys(f.ag).length); }
function qsMs(){ return QS.models.filter(function(m){ return qsOk(m, m.pr) && qsStk(m); }); }   // models that fit the filters
function qsFind(q){   // [{ m, it (one item code) or null, kid }], best first
  q = q.trim().toUpperCase(); var T = q.split(/\s+/), z = qsNorm(q), hit = function(it){ return T.every(function(t){ return it.f.indexOf(t) >= 0; }) || z.length > 2 && (it.fn.indexOf(z) >= 0 || it.fn2.indexOf(z) >= 0); };
  var rank = function(nm, codes){ return codes.indexOf(q) >= 0 ? 0 : nm===q ? 1 : nm.indexOf(q)===0 ? 2 : codes.some(function(c){ return c.indexOf(q)===0; }) ? 3 : (' '+nm.replace(/[(\-\/]/g,' ')).indexOf(' '+T[0]) >= 0 ? 4 : 5; };
  var srt = function(a,b){ return a.r-b.r || b.s-a.s || b.x.tot-a.x.tot || (a.x.name < b.x.name ? -1 : 1); }, out = [];
  if (QS.mode==='code') return QS.all.filter(function(it){ return qsOk(it, it.pr) && qsStk(it) && hit(it); }).map(function(it){ return { x:it, m:it.m, it:it, r:rank(it.m.n0, [it.code]), s:QS.s30[it.code]||0 }; }).sort(srt);
  qsMs().forEach(function(m){ var h = m.items.filter(hit); if (h.length) out.push({ x:m, m:m, it:null, h:h, r:rank(m.n0, h.map(function(i){ return i.code; })), s:m.s30||0 }); });
  out.sort(srt); var L = [];
  out.forEach(function(o){ var ex = o.r===0 && o.h.filter(function(i){ return i.code===q; })[0]; if (ex && o.m.items.length > 1){ L.push({ m:o.m, it:ex }, o); return; }   // a full item code: that code first, then its model
    L.push(o); if (o.h.length < o.m.items.length && o.h.length <= 3) o.h.sort(function(a,b){ return (QS.s30[b.code]||0)-(QS.s30[a.code]||0) || b.tot-a.tot; }).forEach(function(i){ L.push({ m:o.m, it:i, kid:1 }); }); });   // "c85x gold": the matching colours right under the model
  return L; }
function qsMark(s){ var h = esc(s), T = QS.q.trim().split(/\s+/).filter(function(t){ return t.length > 1; }).map(function(t){ return esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }); return T.length ? h.replace(new RegExp('(&[a-z]+;)|('+T.join('|')+')', 'gi'), function(a, e, t){ return t ? '<mark>'+t+'</mark>' : a; }) : h; }
function qsPr(p){ return p==='OTHER' ? '' : '<span class="pp '+(p==='HP' ? 'r' : p==='MP' ? 'a' : 'n')+'">'+p+'</span>'; }
// one line of a list. num = [figure, word] on the right
function qsRow(o, i, num, mark){
  var m = o.m, it = o.it, f = mark ? qsMark : esc, x = it || m, sub = it ? 'Item code '+f(it.code)+(o.kid ? '' : ' &middot; '+esc(m.name)) : [qsGrp(m) || qsCat(m.cat), m.codes.length > 1 ? m.codes.length+' codes' : 'code '+f(m.codes[0])].join(' &middot; ');
  return '<button type="button" class="qs-r'+(o.kid ? ' kid' : '')+'"'+(i===null ? '' : ' role="option" id="qsr'+i+'" data-i="'+i+'"')+' data-k="'+esc(m.key)+'" data-c="'+(it ? esc(it.code) : '')+'"><span><b>'+(it ? f(o.kid ? codeRow('', it).col : it.name) : f(m.name))+'</b><small>'+sub+'</small></span>'+(o.kid || !num ? '' : qsPr(it ? it.pr : m.pr))
    + (num || [[n0(x.tot), 'in hand', x.tot ? '' : 'red'], [HX.h ? n0(it ? QS.s30[it.code]||0 : m.s30||0) : '-', 'sold 30 d']]).map(function(a){ return '<span class="qn"><b class="'+(a[2]||'')+'">'+a[0]+'</b>'+a[1]+'</span>'; }).join('')+'</button>'; }
function qsList(){   // the box under the search field
  var b = $('qsRes'), q = QS.q.trim(), inp = $('qsQ'); QS.sel = -1; inp.removeAttribute('aria-activedescendant');
  if (!q || !QS.all.length){ b.hidden = true; inp.setAttribute('aria-expanded', 'false'); return; }
  QS.L = qsFind(q); var N = 40, L = QS.L;
  b.innerHTML = L.length ? L.slice(0, N).map(function(o, i){ return qsRow(o, i, null, 1); }).join('')+(L.length > N ? '<div class="qs-more">'+n0(L.length-N)+' more. Type a little more to narrow it.</div>' : '')
    : '<div class="qs-none">Nothing found for <b>'+esc(q)+'</b>'+(qsAny() ? ' with these filters. <button type="button" class="btn sm" onclick="qsClear()">Clear filters</button>' : '.')+'</div>';
  b.hidden = false; b.scrollTop = 0; inp.setAttribute('aria-expanded', 'true'); if (L.length) qsSel(0); }
function qsSel(i){ var R = $('qsRes').querySelectorAll('.qs-r'); if (!R.length) return; i = Math.max(0, Math.min(R.length-1, i)); if (R[QS.sel]) R[QS.sel].classList.remove('sel'); QS.sel = i; var e = R[i], b = $('qsRes'); e.classList.add('sel'); $('qsQ').setAttribute('aria-activedescendant', e.id);
  if (e.offsetTop < b.scrollTop) b.scrollTop = e.offsetTop - 6; else if (e.offsetTop + e.offsetHeight > b.scrollTop + b.clientHeight) b.scrollTop = e.offsetTop + e.offsetHeight - b.clientHeight + 6; }
function qsShut(){ $('qsRes').hidden = true; $('qsQ').setAttribute('aria-expanded', 'false'); }

// ---- open an item, go back ---------------------------------------------------
function qsGo(k, c){ var h = c ? '#c='+encodeURIComponent(c) : k ? '#m='+encodeURIComponent(k) : ''; QS.q = $('qsQ').value = ''; qsShut();
  if (location.hash !== h) history.pushState(null, '', h || location.pathname + location.search); qsAddr(); if (k || c) window.scrollTo(0, 0); }
function qsAddr(){   // what the address asks for
  var h = location.hash.match(/^#([mc])=(.*)$/), v = ''; try{ v = h ? decodeURIComponent(h[2]) : ''; }catch(e){}
  var key = '', c = ''; if (h && h[1]==='c'){ c = v; key = (QS.code[v] || { m:{} }).m.key || ''; } else if (h) key = v;
  QS.want = v; QS.key = key; QS.c = c; if (key && QS.by[key]) qsRemember(key, c); qsDraw(); }
function qsRecent(){ try{ return JSON.parse(localStorage.getItem('gwm_qs_recent') || '[]') || []; }catch(e){ return []; } }
function qsRemember(k, c){ var L = qsRecent().filter(function(x){ return x[0] !== k || (x[1]||'') !== (c||''); }); L.unshift([k, c||'']); try{ localStorage.setItem('gwm_qs_recent', JSON.stringify(L.slice(0, 10))); }catch(e){} }
function qsForget(){ try{ localStorage.removeItem('gwm_qs_recent'); }catch(e){} qsDraw(); }

// ---- filters -------------------------------------------------------------------
function qsSet(k, v){ var f = QS.f; if (k==='ag'){ if (!v) f.ag = {}; else if (f.ag[v]) delete f.ag[v]; else f.ag[v] = 1; if (v && f.cat !== 'ACC') f.cat = 'ACC'; } else f[k] = v; if (k==='cat' && v !== 'ACC') f.ag = {}; if (k==='cat') f.br = ''; qsAfter(); }
function qsClear(){ QS.f = { cat:'', ag:{}, pr:'', br:'', st:'' }; qsAfter(); if (QS.q) $('qsQ').focus(); }
function qsVm(v){ QS.vm = v; try{ localStorage.setItem('gwm_qs_vm', v); }catch(e){} qsAfter(); }
function qsFp(v){ try{ localStorage.setItem('gwm_fp', v); }catch(e){} hxReal(); qsAfter(); }
function qsAfter(){ qsFilt(); qsDraw(); if (QS.q) qsList(); }
function qsTog(){ QS.fo = !QS.fo; qsFilt(); }
function qsFilt(){
  var f = QS.f, box = document.querySelector('.qs-filt'), b = $('qsFb'), row = function(n, h){ return '<div class="ovtabs"><span class="agsep">'+n+'</span>'+h+'</div>'; }, C = CATS.map(function(c){ return [c.k, c.n]; }).concat([['EOL','EOL']]);
  var chips = function(k, L, fn){ return chipRow(function(v){ return f[k]===v; }, L.map(function(x){ return x[0]; }), L.map(function(x){ return x[1]; }), fn); };
  b.textContent = QS.fo ? 'Hide filters' : 'Show filters'; b.setAttribute('aria-expanded', QS.fo ? 'true' : 'false'); box.hidden = !QS.fo;
  if (QS.fo){ var br = {}; QS.models.forEach(function(m){ if (!f.cat || m.cat===f.cat) br[m.brand] = 1; }); var none = !Object.keys(f.ag).length, y = box.querySelector('.ovtabs') ? [].map.call(box.querySelectorAll('.ovtabs'), function(e){ return e.scrollLeft; }) : [];
    box.innerHTML = row('Category', chips('cat', [['','All']].concat(C), 'qsSetCat'))
      + (!f.cat || f.cat==='ACC' ? row('Accessory group', chipRow(function(g){ return g==='' ? none : !!f.ag[g]; }, [''].concat(ACC_GRPS), ['All groups'].concat(ACC_GRPS), 'qsSetAg')) : '')
      + row('Priority', chips('pr', [['','All'],['HP','HP'],['MP','MP'],['LP','LP'],['OTHER','No priority']], 'qsSetPr'))
      + row('Stock', chips('st', [['','All'],['in','In stock'],['out','Out of stock']], 'qsSetSt')+'<span class="agsep">Brand</span><select aria-label="Brand" onchange="qsSet(\'br\',this.value)"><option value="">All brands</option>'+Object.keys(br).sort().map(function(x){ return '<option'+(x===f.br ? ' selected' : '')+'>'+esc(x)+'</option>'; }).join('')+'</select>')
      + row('Sales value', chipRow(function(k){ return QS.vm===k; }, ['billed','web'], ['Billed price','Website price'], 'qsVm'))
      + row('FP transfers', chipRow(function(k){ return fpMode()===k; }, ['in','out'], ['Include','Exclude'], 'qsFp'));
    [].forEach.call(box.querySelectorAll('.ovtabs'), function(e, i){ if (y[i]) e.scrollLeft = y[i]; }); }
  var on = [], x = function(t, js){ on.push('<button type="button" title="Take this filter off" onclick="'+js+'">'+esc(t)+' &#10005;</button>'); };
  if (f.cat && !Object.keys(f.ag).length) x(qsCat(f.cat), "qsSet('cat','')"); Object.keys(f.ag).forEach(function(g){ x(g, "qsSetAg('"+g+"')"); }); if (f.pr) x(f.pr==='OTHER' ? 'No priority' : f.pr, "qsSet('pr','')"); if (f.br) x(f.br, "qsSet('br','')"); if (f.st) x(f.st==='in' ? 'In stock' : 'Out of stock', "qsSet('st','')");
  $('qsOn').innerHTML = on.join('')+(on.length > 1 ? '<button type="button" onclick="qsClear()">Clear all</button>' : ''); }
function qsSetAg(g){ qsSet('ag', g); }
function qsSetCat(k){ qsSet('cat', k); }
function qsSetPr(k){ qsSet('pr', k); }
function qsSetSt(k){ qsSet('st', k); }

// ---- before a search: recently viewed, and a few lists worth a look ------------
function qsHome(){
  var R = qsRecent().filter(function(x){ return QS.by[x[0]]; }), h = '', any = qsAny(), M = qsMs(), now = Date.now(), t0 = istDay0(now);
  if (R.length) h += '<div class="qs-h">Recently viewed<button type="button" class="btn sm" onclick="qsForget()">Clear</button></div><div class="qs-rec">'+R.slice(0, 8).map(function(x){ var it = x[1] && QS.code[x[1]]; return '<button type="button" class="qs-chip" data-k="'+esc(x[0])+'" data-c="'+esc(x[1]||'')+'">'+esc(QS.by[x[0]].name)+(it ? ' <small>'+esc(it.col || it.code)+'</small>' : '')+'</button>'; }).join('')+'</div>';
  if (any){ var S = QS.mode==='code' ? QS.all.filter(function(it){ return qsOk(it, it.pr) && qsStk(it); }).map(function(it){ return { m:it.m, it:it, s:QS.s30[it.code]||0, t:it.tot }; }) : M.map(function(m){ return { m:m, s:m.s30||0, t:m.tot }; });
    S.sort(function(a,b){ return b.s-a.s || b.t-a.t; });
    h += '<div class="qs-h">'+n0(S.length)+' '+(QS.mode==='code' ? 'item code' : 'model')+gwS(S.length)+' with these filters</div><div class="qs-list">'+(S.slice(0, 100).map(function(o){ return qsRow(o, null); }).join('') || '<div class="qs-none">Nothing fits these filters.</div>')+(S.length > 100 ? '<div class="qs-more">The 100 that sell most are shown. Search to find the others.</div>' : '')+'</div>'; }
  var card = function(col, t, note, L, no){ return '<div class="qs-c" style="--qc:'+col+'"><div class="qs-h">'+t+'<i>'+note+'</i></div>'+(L ? L.slice(0, 6).join('') || '<div class="qs-none">'+no+'</div>' : '<div class="qs-none">Loading sales...</div>')+'</div>'; };
  if (!HX.h) return h+'<div class="qs-g3">'+card('#10b981', 'Selling today', '', null)+card('#ef4444', 'Good sellers running out', '', null)+card('#f59e0b', 'Arrived today', '', null)+'</div>';
  var ok = {}; M.forEach(function(m){ ok[m.key] = m; });
  var top = function(k, from){ var S = moves(from, now+1)[k]; return M.map(function(m){ return { m:m, n:qsSum(S, m.codes) }; }).filter(function(x){ return x.n > 0; }).sort(function(a,b){ return b.n-a.n; }); };
  var pick = function(k){ var L = top(k, t0); return L.length || any ? [L, 'today'] : [top(k, t0-6*864e5), 'in the last 7 days']; };   // early in the morning or on a Sunday: the last 7 days
  var a = pick('sold'), c = pick('recv'), F = rdForAll(), b = ((F && F.order) || []).filter(function(x){ return tdHit(x, 'soon') && ok[x.key]; }).sort(function(p,q){ return q.perDay-p.perDay; });   // the same models as "Run out within 3 days" on the Overview
  var row = function(w){ return function(x){ return qsRow({ m:x.m }, null, [[n0(x.n), w]]); }; }, cnt = function(L){ return L.length ? n0(L.length)+' model'+gwS(L.length) : ''; };
  return h+'<div class="qs-g3">'+card('#10b981', a[1]==='today' ? 'Selling today' : 'Best sellers, last 7 days', cnt(a[0]), a[0].slice(0, 6).map(row('sold')), 'No sales yet today.')
    + card('#ef4444', 'Good sellers running out', cnt(b), b.slice(0, 6).map(function(x){ return qsRow({ m:ok[x.key] }, null, [[n0(x.free), 'free'], [x.perDay.toFixed(1), 'a day']]); }), 'None runs out within 3 days.')
    + card('#f59e0b', c[1]==='today' ? 'Arrived today' : 'Arrived, last 7 days', cnt(c[0]), c[0].slice(0, 6).map(row('arrived')), 'Nothing arrived yet today.')+'</div>'; }

// ---- one item --------------------------------------------------------------------
function qsBill(day, c){ var V = (HX.sa.vals || {})[isIso(day)]; if (!V || V[c]===undefined) return undefined; return fpMode()==='out' ? V[c] - ((((HX.sa.fpv || {})[isIso(day)]) || {})[c] || 0) : V[c]; }   // as on the Sales report
function qsRet(iso, codes){ var R = (((window.GWR && GWR.d) || {}).days || {})[iso], n = 0; if (R && R.ret) codes.forEach(function(c){ n += (R.ret[c] || {}).q || 0; }); return n; }
function qsSpeed(codes, m, x){   // the figures of All models / the Reorder list for these codes
  var now = Date.now(), y = { key:m.key, cat:m.cat, pr:x.pr, codes:codes, tot:x.tot, free:x.free, price:x.price }, D = HX.rdSales || 14; y.otw = codes.length===m.codes.length ? otwOf(m) : 0;
  rdSpeed(y, D, now); rdNeed(y); y.on = rdOnList(y); if (!y.on) y.order = 0; trSet(y, qsSum(trWeek(1).sold, codes), qsSum(trWeek(2).sold, codes)); setMove(y, moves(now - 30*864e5, now+1), now); y.done = !!rdTicks()[m.key]; return y; }
function qsKp(c, l, v, h){ return '<div class="'+c+'"><span>'+l+'</span><b>'+v+'</b>'+(h ? '<i>'+h+'</i>' : '')+'</div>'; }
function qsDl(ms){ var d = new Date(ms + 330*60000); return stamp2(d.getUTCDate())+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()]; }
function qsWd(ms){ return ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date(ms + 330*60000).getUTCDay()]; }
function qsDays(d){ QS.D = +d; QS.from = QS.to = ''; qsDraw(); }
function qsRange(){ QS.from = $('qsFrom').value; QS.to = $('qsTo').value; qsDraw(); }
function qsStar(){ var w = wlKeys().slice(), i = w.indexOf(QS.key); if (i < 0) w.push(QS.key); else w.splice(i, 1); GWS.set('watch', w); qsDraw(); toast(i < 0 ? 'Added to My watchlist.' : 'Taken off My watchlist.'); }
function qsItem(){
  var m = QS.by[QS.key], one = QS.c ? QS.code[QS.c] : null, x = one || m, codes = one ? [one.code] : m.codes, many = m.codes.length > 1, tag = one ? codeRow('', one).tag : '', live = HX.h, star = wlKeys().indexOf(m.key) >= 0;
  var Y = live ? qsSpeed(codes, m, x) : null, W = !live ? null : one && many ? qsSpeed(m.codes, m, m) : Y;   // W = the whole model: an order is always for the model
  var h = '<div class="qs-t"><div><h4>'+esc(m.name)+(one && many ? ' <span style="color:var(--brand)">'+esc(one.col || one.name)+'</span>' : '')+'</h4><div class="qt">'+qsPr(x.pr)+'<span>'+esc(qsCat(m.cat))+(qsGrp(m) ? ' &middot; '+esc(qsGrp(m)) : '')+'</span><span>'+esc(m.brand)+'</span>'
    + (codes.length===1 ? '<span>Item code <b>'+esc(codes[0])+'</b></span>' : '<span><b>'+codes.length+'</b> item codes</span>')+(tag ? '<span>'+tag+'</span>' : '')+(x.price ? '<span>Website price <b>\u20B9'+n0(x.price)+'</b></span>' : '')+(Y && Y.mv ? mvTag(Y) : '')+(Y && Y.trend !== null ? '<span>Trend '+trendTag(Y)+'</span>' : '')+'</div></div>'
    + '<div class="qs-acts"><button type="button" class="btn sm" onclick="qsGo()">&#8592; Search home</button>'+(m.cat==='EOL' || m.cat==='X' ? '' : '<button type="button" class="btn sm" aria-pressed="'+star+'" onclick="qsStar()">'+(star ? '&#9733; On watchlist' : '&#9734; Watch')+'</button>')+'<button type="button" class="btn sm" onclick="qsCsv()">&#8681; CSV</button></div></div>';
  // the colours: tap one to see it alone, "All" to go back to the whole model
  if (many){ var A = m.items.filter(function(i){ return i.tot || i.free || QS.s30[i.code] || i===one; }); if (!A.length) A = m.items; A = A.slice().sort(function(a,b){ return (QS.s30[b.code]||0)-(QS.s30[a.code]||0) || b.tot-a.tot; });
    var B = A.slice(0, 12); if (one && B.indexOf(one) < 0) B.push(one);
    h += '<div class="qs-cols"><button type="button" class="qs-chip'+(one ? '' : ' on')+'" data-k="'+esc(m.key)+'" data-c="">'+(one ? '&#8592; ' : '')+'All '+m.codes.length+' codes</button>'+B.map(function(i){ var r = codeRow('', i); return '<button type="button" class="qs-chip'+(i===one ? ' on' : '')+'" data-k="'+esc(m.key)+'" data-c="'+esc(i.code)+'">'+esc(i.col || i.name)+(r.tag ? ' <em>'+r.tag+'</em>' : '')+' <small>'+esc(i.code)+'</small></button>'; }).join('')+(A.length > B.length ? '<span class="muted" style="align-self:center;flex:none">+'+(A.length-B.length)+' more in the table below</span>' : '')+'</div>'; }
  var bk = Math.max(0, x.tot-x.free), nw = codes.every(function(c){ return QS.code[c].noWeb; }), out = Y && Y.free+Y.otw <= 0, D = HX.rdSales || 14, wait = '<span class="muted">...</span>';
  h += '<div class="qs-k">'+qsKp(x.tot ? 'm' : 'm r', 'In hand', n0(x.tot), 'GoAct stock')+qsKp(x.free ? '' : 'r', 'Free to sell', n0(x.free), nw ? 'not on the website' : bk ? n0(bk)+' booked' : 'nothing booked')
    + (m.cat==='SP' && !one ? qsKp('', 'On the way', OTW.err ? '-' : OTW.map ? n0(Y ? Y.otw : 0) : wait, OTW.err ? 'the Sheet did not answer' : 'from the Sheet') : '')
    + qsKp('', 'Per day', Y ? (Y.perDay ? Y.perDay.toFixed(1) : '0') : wait, Y ? Y.oldSpd ? 'before it ran out' : Y.perDay ? 'last '+(Math.round(Y.useDays) < D ? Math.round(Y.useDays) : D)+' days with stock' : 'no sales lately' : '')
    + qsKp(!Y ? '' : out ? 'r' : Y.left < 7 ? 'r' : Y.left < 14 ? 'a' : '', 'Days left', !Y ? wait : out ? 'Out' : !isFinite(Y.left) ? '-' : Y.left > 365 ? '365+' : Y.left.toFixed(0), !Y ? '' : out ? 'nothing free to sell' : !isFinite(Y.left) ? 'no sales to go by' : 'at this speed')
    + (m.cat==='EOL' || m.cat==='X' ? '' : qsKp(W && W.order ? 'a' : '', one && many ? 'Order, whole model' : 'Order', W ? n0(W.order) : wait, !W ? '' : W.done ? '&#10003; ticked as ordered' : W.order ? esc(gwRoWhy(W, { cover:HX.rdDays, lead:0, safe:0, by:'pd' })) : 'enough for '+HX.rdDays+' days'))+'</div>';
  if (!live) return h+'<div class="qs-wait"><p class="muted">Loading sales history...</p></div>';
  // sales of the chosen days
  var P = pdHave() || { n:1, t:istDay0(Date.now()) }, R = QS.R = isRows({ m:{ codes:codes }, D:QS.D, from:QS.from, to:QS.to }).filter(function(r){ return r.have; }), S = isDaily().sold, T = { s:0, r:0, v:0, est:0, nop:0, bk:0, z:0, best:null };
  R.forEach(function(r){ r.v = 0; r.bk = qsRet(isIso(r.day), codes); codes.forEach(function(c){ var q = (S[c] || {})[r.day] || 0; if (!q) return; if (QS.vm==='billed'){ var b = qsBill(r.day, c); if (b===undefined) T.est += q; else r.v += b; } else { var p = QS.code[c].price; if (p) r.v += q*p; else T.nop += q; } });
    T.s += r.sold; T.r += r.recv; T.v += r.v; T.bk += r.bk; if (!r.sold) T.z++; if (r.sold > 0 && (!T.best || r.sold > T.best.sold)) T.best = r; });
  var a = R.length ? R[0].day : P.t, z = R.length ? R[R.length-1].day : P.t, fp = fpBetween(codes, a, z+1), last = function(k){ for (var i = R.length-1; i >= 0; i--) if (R[i][k] > 0) return R[i]; return null; }, lr = last('recv'), un = T.s - T.est - T.nop;
  var ch = [['1','Today']].concat([7,15,30,90,180,365].filter(function(d, i, L){ return !i || P.n > L[i-1]; }).map(function(d){ return [String(d), d+' days']; }), [['0','All']]);   // no choice longer than the sales saved so far
  h += '<div class="ovtabs qs-per"><span class="agsep qs-h">Sales</span>'+chipRow(function(k){ return +k===QS.D && !QS.from && !QS.to; }, ch.map(function(c){ return c[0]; }), ch.map(function(c){ return c[1]; }), 'qsDays')
    + '<span class="agsep">From</span><input type="date" id="qsFrom" aria-label="From" value="'+isIso(a)+'" min="'+isIso(P.t)+'" max="'+sfToday()+'" onchange="qsRange()"><span class="agsep">To</span><input type="date" id="qsTo" aria-label="To" value="'+isIso(z)+'" min="'+isIso(P.t)+'" max="'+sfToday()+'" onchange="qsRange()"></div>';
  if (!R.length) return h+'<p class="muted qs-wait">No sales saved for these days. The history starts '+qsDl(P.t)+'.</p>';
  h += '<div class="qs-k k2">'+qsKp('m', 'Sold', n0(T.s), [fp ? n0(fp)+(fpMode()==='out' ? ' to FP, left out' : ' to FP') : '', T.bk ? 'after returns' : ''].filter(Boolean).join(', ') || 'units')
    + qsKp('g', 'Sales value', '\u20B9'+n0(T.v), (QS.vm==='billed' ? 'billed' : 'website price')+(un > 0 && T.v > 0 ? ', about \u20B9'+n0(T.v/un)+' each' : '')+(T.est ? ' ('+n0(T.est)+' without a bill amount)' : '')+(T.nop ? ' ('+n0(T.nop)+' without a price)' : '')+'<br><a role="button" tabindex="0" onclick="qsVm(\''+(QS.vm==='billed' ? 'web' : 'billed')+'\')">'+(QS.vm==='billed' ? 'Use website price' : 'Use billed price')+'</a>')
    + qsKp('', 'Average a day', (T.s/R.length).toFixed(2), 'over '+R.length+' day'+gwS(R.length)+' with data') + qsKp('', 'Best day', T.best ? n0(T.best.sold) : '-', T.best ? qsDl(T.best.day)+' '+qsWd(T.best.day) : 'no sale') + qsKp('', 'Days with no sale', n0(T.z), 'of '+R.length+' day'+gwS(R.length))
    + qsKp('', 'Received', n0(T.r), lr ? 'last '+qsDl(lr.day)+' ('+n0(lr.recv)+')' : 'nothing came in') + qsKp('', 'Returned', n0(T.bk), T.bk ? 'by customers' : 'none')+'</div>'
    + isChart(R, qsDl, qsWd);
  var L = m.codes.map(function(c){ var s = 0; for (var i = 0; i < R.length; i++) s += (S[c] || {})[R[i].day] || 0; return codeRow(c, QS.code[c], s); }), dash = '<span class="muted">-</span>';
  return h+'<div class="qs-two"><div class="tblwrap"><table class="tbl qs-days"><thead><tr><th class="l">Day</th><th>Sold</th><th>Value</th><th>Received</th><th>Returned</th><th>In hand (end)</th></tr></thead><tbody>'
    + R.slice().reverse().map(function(r){ return '<tr><td class="l" style="white-space:nowrap">'+qsDl(r.day)+' <span class="muted">'+qsWd(r.day)+'</span></td><td>'+(r.sold ? '<b>'+n0(r.sold)+'</b>' : '<span class="muted">0</span>')+'</td><td>'+(Math.round(r.v) ? '\u20B9'+n0(r.v) : dash)+'</td><td>'+(r.recv ? n0(r.recv) : dash)+'</td><td>'+(r.bk ? n0(r.bk) : dash)+'</td><td>'+(r.hand===null ? '-' : n0(r.hand))+'</td></tr>'; }).join('')
    + '</tbody></table></div><div class="tblwrap">'+codeTbl(L, one ? one.code : '', function(c){ return '<a class="islnk cdn" role="button" tabindex="0" data-k="'+esc(m.key)+'" data-c="'+(many ? esc(c.c) : '')+'">'+codeName(c)+'</a>'; })+'</div></div>'; }
function qsCsv(){ var m = QS.by[QS.key]; if (!m || !QS.R || !HX.h){ toast('Still loading - try again in a few seconds.'); return; }
  saveRows([['Day','Sold','Value ('+(QS.vm==='billed' ? 'billed' : 'website price')+')','Received','Returned','In hand (end of day)']].concat(QS.R.map(function(r){ return [isIso(r.day), r.sold, Math.round(r.v), r.recv, r.bk, r.hand===null ? '' : r.hand]; })), 'Item_'+(m.name+(QS.c ? ' '+QS.c : '')).replace(/[^A-Za-z0-9]+/g, '_')); }

function qsDraw(){
  var b = $('qsBody'); if (!b || !QS.all.length) return; if (HX.h) qsSales();
  if (!QS.up){ QS.up = 1; qsFilt(); return qsAddr(); }
  if (QS.want && !QS.key && HX.h && QS.code[QS.want]) return qsAddr();   // a code that is on no item list is known only once the sales are here
  var ok = QS.by[QS.key] && (!QS.c || QS.code[QS.c]); if (window.GWR && !GWR.d && !QS.rt){ QS.rt = 1; GWR.load(qsDraw); }
  var sc = [].map.call(b.querySelectorAll('.tblwrap,.qs-cols,.qs-list'), function(e){ return [e.scrollTop, e.scrollLeft]; }), was = QS.at, at = QS.at = QS.key+'|'+QS.c;   // a new sync redraws the page: lists stay where they were
  b.innerHTML = ok ? qsItem() : (QS.want ? '<p class="rdwarn">'+(HX.h ? '<b>'+esc(QS.want.split('|').pop())+'</b> is not on the item lists now.' : 'Loading...')+'</p>' : '')+qsHome();
  if (was===at) [].forEach.call(b.querySelectorAll('.tblwrap,.qs-cols,.qs-list'), function(e, i){ if (sc[i]){ e.scrollTop = sc[i][0]; e.scrollLeft = sc[i][1]; } });
  document.title = ok ? QS.by[QS.key].name+' - GoWelMart' : 'GoWelMart quick search'; }

document.addEventListener('DOMContentLoaded', function(){
  var q = $('qsQ'), r = $('qsRes'), pc = matchMedia('(min-width:901px) and (hover:hover)').matches;
  if (pc && !location.hash) q.focus({ preventScroll:true });   // a phone would open its keyboard over the page
  q.addEventListener('input', function(){ QS.q = q.value; qsList(); }); q.addEventListener('focus', function(){ if (QS.q && r.hidden) qsList(); });
  q.addEventListener('keydown', function(e){ var o; if (e.key==='ArrowDown' || e.key==='ArrowUp'){ if (r.hidden) return; e.preventDefault(); qsSel(QS.sel + (e.key==='ArrowDown' ? 1 : -1)); }
    else if (e.key==='Enter'){ o = !r.hidden && QS.L[QS.sel]; if (o){ e.preventDefault(); qsGo(o.m.key, o.it ? o.it.code : ''); q.blur(); } } else if (e.key==='Escape'){ if (!r.hidden){ e.preventDefault(); qsShut(); } else q.blur(); } });
  r.addEventListener('mousemove', function(e){ var x = e.target.closest('.qs-r'); if (x && +x.getAttribute('data-i') !== QS.sel) qsSel(+x.getAttribute('data-i')); });
  document.addEventListener('pointerdown', function(e){ if (!e.target.closest('.qs-bar,.qs-filt,.qs-on')) qsShut(); });
  $('qsPanel').addEventListener('click', function(e){ var x = e.target.closest('[data-k]'); if (x){ qsGo(x.getAttribute('data-k'), x.getAttribute('data-c')); q.blur(); return; }
    if ((x = e.target.closest('#qsMode button'))){ QS.mode = x.getAttribute('data-m'); [].forEach.call($('qsMode').children, function(b){ b.classList.toggle('on', b===x); b.setAttribute('aria-pressed', b===x); }); q.placeholder = QS.mode==='code' ? 'Item code, or a colour of a model...' : 'Model, item code, colour or brand...'; qsDraw(); if (QS.q) qsList(); if (pc) q.focus(); } });
  $('qsPanel').addEventListener('keydown', function(e){ if (e.key==='Enter' && e.target.matches('a[role=button]')) e.target.click(); });
  $('qsFb').addEventListener('click', qsTog);
  document.addEventListener('keydown', function(e){ if (e.key==='/' && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName)){ e.preventDefault(); q.focus(); window.scrollTo(0, 0); } });
  window.addEventListener('popstate', function(){ if (QS.up){ qsShut(); qsAddr(); } });
});
