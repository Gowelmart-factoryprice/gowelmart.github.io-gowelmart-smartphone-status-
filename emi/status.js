// Auto EMI upload status: one part for the EMI upload page and for the Sync status of every other page (settings.js loads it there when it is on screen).
window.GWEMI = (function(){
var ROOT = document.currentScript.src.replace(/emi\/status\.js.*$/, '');
// ---- Auto EMI upload (sync status) - everyone can look; On / Off, Refresh, Run it now and Try again ask for the password every time ----
var SHEET_HOOK = 'https://script.google.com/macros/s/AKfycbw8ZfvVeCVqO99yPXI4w342lR_VQvorTMoAsF4I-aCyi5z1kxP20RKWpY84xTpWZZ21yw/exec';
var AE = { tok:'', d:null, busy:false, msg:'', why:{}, n:0, box:null, mini:false, see:true };   // why: reasons of failed runs, once read with the password
function $e(id){ return document.getElementById(id); }
function escH(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
function aeHook(q){ return SHEET_HOOK+'?'+q+'&t='+Date.now(); }
// saved login (like Buy plan / PRV): an EMI-page-only key in a cookie for this page, 30 days - never the password
var AE_CK = 'gwm_emi_login';
function aeCkPath(){ return ROOT.replace(/^https?:\/\/[^\/]+/, ''); }   // one login for the EMI page and the Sync status of every page
function aeTokGet(){ var m = document.cookie.match(new RegExp('(?:^|; )'+AE_CK+'=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; }
function aeTokSet(t, exp){ aeTokDel(); document.cookie = AE_CK+'='+encodeURIComponent(t)+'; expires='+new Date(exp).toUTCString()+'; path='+aeCkPath()+'; SameSite=Strict'+(location.protocol==='https:' ? '; Secure' : ''); }
function aeTokDel(){ ['', 'emi/'].forEach(function(d){ document.cookie = AE_CK+'=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path='+aeCkPath()+d+'; SameSite=Strict'+(location.protocol==='https:' ? '; Secure' : ''); }); }
// status without a password (counts only); with a saved login the reasons of failed runs come too
function aeHead(){ return '<h2>Auto EMI upload &middot; sync status</h2>'; }
function aeStart(){ AE.tok = aeTokGet(); if (!AE.mini) AE.box.innerHTML = ''+aeHead()+'<div style="color:var(--mut);padding:6px 0">Loading...</div>'; aePoll(); }
function aeForget(){ var t = AE.tok || aeTokGet(); aeTokDel(); if (t) fetch(aeHook('action=prvlogout&tok='+encodeURIComponent(t)),{cache:'no-store'}).catch(function(){});
  AE.tok = ''; AE.why = {}; if (AE.d) (AE.d.runs||[]).forEach(function(r){ if (!r.ok){ r.msg = ''; r.hid = 1; } }); AE.msg = '&#10003; Saved login cleared on this browser. Downloads ask for the password again.'; aeDraw(); }
function aeTake(j){ (j.runs||[]).forEach(function(r){ if (r.ok) return; if (!r.hid) AE.why[r.at] = r.msg || ''; else if (AE.why[r.at] !== undefined){ r.msg = AE.why[r.at]; r.hid = 0; } }); AE.d = j; AE.at = Date.now(); }
// ---- password box: go(pw) returns a promise; an error keeps the box open ----
var AP = null;
function aeAsk(title, text, btn, go){
  AP = { go:go, busy:false }; var m = $e('aeAskBox'); if (!m){ m = document.createElement('div'); m.id = 'aeAskBox'; m.className = 'gwemi'; document.body.appendChild(m); }
  m.style.cssText = 'position:fixed;inset:0;z-index:999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px';
  m.innerHTML = '<div role="dialog" style="background:var(--card,#fff);color:var(--ink);border:1px solid var(--line);border-radius:14px;padding:18px;width:100%;max-width:400px"><div style="font-size:16px;font-weight:700;margin-bottom:6px">'+title+'</div><div style="font-size:13px;color:var(--mut);line-height:1.5;margin-bottom:12px">'+text+'</div>'
    + '<input type="password" id="aePw" autocomplete="off" placeholder="Website access password" style="width:100%;box-sizing:border-box;padding:10px 12px;border-radius:9px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font:inherit;font-size:14px" onkeydown="if(event.key===\'Enter\')GWEMI.AskGo();if(event.key===\'Escape\')GWEMI.AskNo()"><div id="aePwSt" style="font-size:12.5px;min-height:18px;margin-top:6px"></div>'
    + '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button class="btn2" onclick="GWEMI.AskNo()">Cancel</button><button class="btn2 pri" id="aeOpenBtn" onclick="GWEMI.AskGo()">'+btn+'</button></div></div>';
  setTimeout(function(){ var i = $e('aePw'); if (i) i.focus(); }, 50); }
function aeAskNo(){ if (AP && AP.busy) return; AP = null; var m = $e('aeAskBox'); if (m){ m.innerHTML = ''; m.style.display = 'none'; } }
function aeAskGo(){ var v = $e('aePw').value, st = $e('aePwSt'), me = AP; if (!me || me.busy) return; if (!v){ st.innerHTML = '<span class="red">Type the password.</span>'; return; }
  me.busy = true; $e('aeOpenBtn').disabled = true; st.innerHTML = 'Checking...';
  me.go(v).then(function(){ me.busy = false; aeAskNo(); }).catch(function(e){ me.busy = false; if (AP !== me) return; $e('aeOpenBtn').disabled = false; $e('aePwSt').innerHTML = '<span class="red">'+escH(e && e.sheet ? e.message : 'Could not reach the Sheet - check the internet.')+'</span>'; var i = $e('aePw'); i.select(); i.focus(); }); }
function aeJson(q){ return fetch(aeHook(q),{cache:'no-store'}).then(function(r){ return r.json(); }).then(function(j){ if (!j.ok){ var e = new Error(j.error || 'Could not get it from the Sheet.'); e.sheet = 1; e.pw = j.pw; throw e; } return j; }); }
var AE_Q = { on:['Turn ON automatic upload?', 'Yesterday\'s EMI IMEIs are uploaded every morning again.', 'Turn on', 'emiset&on=1'], off:['Turn OFF automatic upload?', 'No EMI IMEIs are uploaded by the morning syncs until it is turned on again.', 'Turn off', 'emiset&on=0'],
  run:['Run the EMI upload now?', 'A sync starts and uploads the days that are not uploaded yet.', 'Run now', 'emiretry'], ref:['Refresh the status', 'Reads the newest status with the reasons of failed runs.', 'Refresh', 'emistat'] };
function aeDo(k){ var q = AE_Q[k]; aeAsk(q[0], q[1], q[2], function(pw){ return aeJson('action='+q[3]+'&pw='+encodeURIComponent(pw)).then(function(j){ aeTake(j);
    AE.msg = k==='on' || k==='off' ? (j.on ? 'Auto EMI upload is ON.' : 'Auto EMI upload is OFF.') : k==='run' ? (j.sync ? 'Trying again now - a sync has started. Its progress shows below and updates by itself.' : 'Saved - it tries again at the next morning sync (GoAct is closed now or a sync is running).') : '&#10003; Refreshed '+aeTime(new Date()); aeDraw(); }); }); }
function aeWhen(iso){ var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}); }
function aeDay(d){ return d ? new Date(d+'T00:00:00Z').toLocaleDateString('en-IN',{day:'2-digit',month:'short',timeZone:'UTC'}) : ''; }
// ---- downloads to double-check a run: the day's 3112 sales lines (as saved now) and the exact EMI file the sync sent ----
function aeDl(r){ var dis = AE.busy ? ' disabled' : '', b = function(t, js, tip){ return '<button class="btn2" style="padding:3px 8px;font-size:12px;margin:1px" title="'+tip+'" onclick="'+js+'"'+dis+'>'+t+'</button>'; };
  return (r.days||[]).map(function(d){ return b('&#128196; 3112 '+aeDay(d), "GWEMI.Sales('"+d+"')", 'The 3112 sales report lines of '+aeDay(d)+' as saved on the Sheet (Excel)'); }).join('')
    + (r.file ? b('&#11015; EMI file', "GWEMI.File('"+escH(r.at)+"')", 'The exact EMI upload file this run converted and sent') : ''); }
function aeUnz(b64){ var bin = atob(b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text().then(function(t){ return JSON.parse(t); }); }
function aeGet(q){ return aeJson(q+'&tok='+encodeURIComponent(AE.tok)).catch(function(e){ if (e.pw){ aeTokDel(); AE.tok = ''; throw new Error('The saved login ended - press the download again and type the password.'); } throw e; }); }
// the files have customers and IMEIs: the password once, then this browser remembers the login for 30 days
function aeNeed(then, title, text){ if (!AE.tok) AE.tok = aeTokGet(); if (AE.tok) return true; aeAsk(title || 'Download to check', (text || 'The files have customer names and IMEIs, so they need the password.')+' This browser then remembers the login for all report downloads for 30 days (Forget saved login clears it).', 'Download', function(pw){
  return aeJson('action=emilogin&pw='+encodeURIComponent(pw)).then(function(j){ AE.tok = j.tok; aeTokSet(j.tok, j.exp); if (AE.d && AE.box) aeDraw(); setTimeout(then, 0); }); }); return false; }
function aeBusy(m){ AE.busy = true; AE.msg = m; aeDraw(); }
function aeDone(m){ AE.busy = false; AE.msg = m; aeDraw(); }
function aeXl(j){ return window.XLSX ? j : new Promise(function(ok, no){ var e = document.createElement('script'); e.src = ROOT+'lib/xlsx.min.js?v=1'; e.onload = function(){ window.XLSX ? ok(j) : no(new Error('Could not load the Excel maker - try again.')); }; e.onerror = function(){ e.remove(); no(new Error('Could not load the Excel maker - try again.')); }; document.head.appendChild(e); }); }
function aeSales(d){ if (!aeNeed(function(){ aeSales(d); })) return;
  aeBusy('Getting the 3112 lines of '+aeDay(d)+' from the Sheet...');
  aeGet('action=salesprv&from='+d+'&to='+d).then(aeXl).then(function(j){ var b = j.days && j.days[d]; if (!b) throw new Error('The 3112 lines of '+aeDay(d)+' are not saved on the Sheet.'); return aeUnz(b); }).then(function(o){
    var h = (o.h||[]).map(String), hasS = h.indexOf('S.No') >= 0, H = hasS ? h : ['S.No'].concat(h);
    var rows = (o.r||[]).map(function(x, i){ var y = x.map(function(v){ return v==null ? '' : String(v); }); return hasS ? y : [String(i+1)].concat(y); });
    var ws = XLSX.utils.aoa_to_sheet([H].concat(rows));   // every cell is text, so IMEIs and bill numbers show in full
    ws['!cols'] = H.map(function(c){ return { wch: Math.min(28, Math.max(8, c.length + 2)) }; });
    var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, '3112 '+d); XLSX.writeFile(wb, '3112_sales_'+d+'.xlsx');
    aeDone('&#10003; 3112_sales_'+d+'.xlsx downloaded - '+rows.length.toLocaleString('en-IN')+' sale line(s) of '+aeDay(d)+' (as saved on the Sheet now).');
  }).catch(function(e){ aeDone('<span class="red">'+escH(e.message || e)+'</span>'); });
}
function aeFile(at){ if (!aeNeed(function(){ aeFile(at); })) return;
  aeBusy('Getting the EMI file from the Sheet...');
  aeGet('action=emifile&at='+encodeURIComponent(at)).then(aeXl).then(function(j){ return aeUnz(j.file); }).then(function(o){
    var out = o.r || [], ws = XLSX.utils.aoa_to_sheet([['Order Number','Item Code','IMEI']].concat(out));   // same layout as Manual upload
    for (var i = 1; i <= out.length; i++) 'ABC'.split('').forEach(function(c){ var x = ws[c+(i+1)]; if (x) x.z = '0'; });
    ws['!cols'] = [{wch:14},{wch:11},{wch:18}];
    var days = o.days || [], nm = (days.length ? days.join('_') : at.slice(0,10)) + (o.why==='test' ? '_EMI_test' : '_EMI_upload') + '_auto.xlsx';
    var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Sheet1'); XLSX.writeFile(wb, nm);
    aeDone('&#10003; '+escH(nm)+' downloaded - '+out.length+' row(s), exactly what the sync sent.');
  }).catch(function(e){ aeDone('<span class="red">'+escH(e.message || e)+'</span>'); });
}
// live progress of the sync's Auto EMI part (the sync reports each step to the Sheet; this page asks every 15 s while it runs, else every minute)
var AE_ST = ['Sync started - GoAct stock + 3112 sales report', '3112 sales report downloaded for the EMI days', 'Converted to the EMI file (Order Number, Item Code, IMEI)', 'Shop site login - EZY EMI › IMEI Imports', 'Dry run off - file uploaded - Dry run still off', 'Import IMEIs clicked - waiting for Completed in Import history'];
function aeRunning(p){ return !!(p && !p.done && Date.now() - Date.parse(p.at) < 30*60000); }
function aeMin(t){ var m = Math.max(0, Math.floor((Date.now() - Date.parse(t))/60000)); return isNaN(m) ? '' : m+' min'; }
function aeTime(t){ var d = new Date(t); return isNaN(d) ? '' : d.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}); }
function aeProg(){
  var p = AE.d && AE.d.step; if (!p) return '';
  var run = aeRunning(p), age = Date.now() - Date.parse(p.at);
  if (!run && !(p.done && age < 20*60000)) return '';
  var h = '<div class="big2" style="border:1px solid '+(run ? 'var(--brand)' : p.ok ? 'var(--green)' : 'var(--red)')+';background:var(--soft)">';
  if (run){
    h += '<b>&#9203; Sync running now</b><span style="font-size:12.5px;color:var(--mut)"> - started '+aeTime(p.start || p.at)+', '+aeMin(p.start || p.at)+' so far (usually 10 - 20 min) &middot; this box updates by itself</span>';
    if (p.n === 0) h += '<div style="font-size:13px;margin-top:8px">&#9203; '+escH(p.s)+'</div>';
    else h += '<div style="margin-top:8px;font-size:13px;line-height:1.9">' + AE_ST.map(function(t, i){ var k = i+1, ic = k < p.n ? '<span class="grn">&#10003;</span>' : k === p.n ? '&#9203;' : '<span style="color:var(--mut)">&#9675;</span>';
        return '<div'+(k > p.n ? ' style="color:var(--mut)"' : '')+'>'+ic+' '+escH(t)+(k === p.n && p.s ? '<div style="font-size:12.5px;color:var(--mut);margin-left:22px">'+escH(p.s)+'</div>' : '')+'</div>'; }).join('') + '</div>';
    if (age > 12*60000) h += '<div style="font-size:12.5px;color:#d97706;margin-top:6px">No news from the sync for '+aeMin(p.at)+' - it may still be busy (GoAct or the shop site can be slow).</div>';
  } else h += '<b class="'+(p.ok ? 'grn' : 'red')+'">'+(p.ok ? '&#10003;' : '&#10007;')+' Last sync finished '+aeTime(p.at)+'</b><div style="font-size:13px;margin-top:4px">'+escH(p.s)+'</div>';
  return h + '</div>';
}
// the last known status (counts only, never the reasons of failed runs) stays on this browser: shown at once, then checked for newer in the background
function aeKeep(j){ try{ var p = j.step; localStorage.setItem('gwm_emiv', JSON.stringify({ t:Date.now(), j:{ ok:true, view:1, on:j.on, last:j.last, force:j.force, runs:(j.runs||[]).map(function(r){ return { at:r.at, days:r.days, ok:r.ok, why:r.why, rows:r.rows, total:r.total, imported:r.imported, skipped:r.skipped, errors:r.errors, file:r.file ? 1 : 0, msg:r.ok ? r.msg : '', hid:r.ok ? 0 : 1 }; }),
  step:p ? { n:p.n, s:p.done && !p.ok ? 'The EMI upload did not work' : p.s, start:p.start, at:p.at, done:p.done, ok:p.ok, emi:p.emi } : undefined } })); }catch(e){} }
function aeKept(){ try{ var k = JSON.parse(localStorage.getItem('gwm_emiv') || 'null'); return k && k.j && k.j.runs ? k : null; }catch(e){ return null; } }
function aeWarm(){ var k = aeKept(); if (AE.d || AE.pl || (k && Date.now() - k.t < 30*60000)) return; AE.warm = aeJson('action=emiview').then(function(j){ aeKeep(j); if (AE.box && (!AE.d || AE.old)){ aeTake(j); AE.old = 0; aeDraw(); } }).catch(function(){}).then(function(){ AE.warm = null; }); }   // got ready before Sync status is opened, at most every 30 minutes
function aePoll(){
  if (AE.busy || AE.pl || document.hidden || !AE.box || !AE.box.offsetParent || (AE.mini && !AE.see)) return; AE.pl = 1;
  var was = AE.d && aeRunning(AE.d.step);
  aeJson(AE.tok ? 'action=emistat&tok='+encodeURIComponent(AE.tok) : 'action=emiview').catch(function(e){ if (!e.pw || !AE.tok) throw e; aeTokDel(); AE.tok = ''; return aeJson('action=emiview'); }).then(function(j){
    AE.pl = 0; aeKeep(j); if (AE.busy) return; aeTake(j); AE.old = 0; if (was && !aeRunning(j.step)) AE.msg = ''; aeDraw();
  }).catch(function(){ AE.pl = 0; if (AE.d && AE.old){ AE.old = 2; aeDraw(); } else if (!AE.d && AE.mini) aeMini(1); else if (!AE.d) AE.box.innerHTML = ''+aeHead()+'<div class="red" style="padding:6px 0">Could not reach the Sheet - check the internet.</div><button class="btn2" onclick="GWEMI.Start()">Try again</button>'; });
}
document.addEventListener('visibilitychange', function(){ if (!document.hidden && AE.d) aePoll(); });
setInterval(function(){ if (AE.d && (aeRunning(AE.d.step) || AE.d.force || AE.old)) aePoll(); }, 15000);
setInterval(function(){ if (!AE.d){ if (AE.box) aePoll(); return; }
  if (AE.d && !(aeRunning(AE.d.step) || AE.d.force) && (!AE.mini || ++AE.n % 5 === 0)) aePoll(); else if (AE.d && AE.box.offsetParent) aeDraw(); }, 60000);
// ---- on the other pages: one line at the top of Sync status (GWEML in settings.js) + the history under the reports history ----
function aeAgo(t){ var m = Math.max(0, Math.round((Date.now() - Date.parse(t))/60000)); return isNaN(m) ? '' : m < 60 ? m+' min ago' : m < 1440 ? Math.floor(m/60)+' h '+(m%60 ? m%60+' min ' : '')+'ago' : Math.floor(m/1440)+' day(s) ago'; }
function aeCnt(r){ return r.rows ? r.rows+' row(s): '+r.imported+' imported, '+r.skipped+' skipped, '+r.errors+' error(s)' : escH(r.msg || 'no EMI orders'); }
function aeOldTxt(){ return AE.old ? '<span class="muted">'+(AE.old===2 ? '&#9888; could not check now, trying again' : '&#8635; checking for newer...')+' (shown: '+aeAgo(new Date(AE.at))+')</span> ' : ''; }
function aeMini(fail){
  var d = AE.d, more = '<a href="'+ROOT+'emi/#auto" style="color:var(--brand);font-size:13px">Open EMI upload</a>';
  if (fail || !d){ GWEML.set('<b>could not check now</b> <span class="muted">(tries again by itself)</span>'); return; }
  var r = (d.runs||[])[0], p = d.step, msg = AE.msg ? '<div style="line-height:1.5;margin:2px 0">'+AE.msg+'</div>' : '';
  GWEML.set((aeRunning(p) && p.n >= 2 && p.n < 9 ? '<b>&#9203; Uploading now</b> - '+escH(p.s)+'<br>Before this: ' : '')
    + (!r ? '<b>no upload yet</b>' : '<b>'+(r.ok ? '&#9989; Successful' : '&#10060; <span class="red">FAILED</span>')+' ('+aeWhen(r.at)+' ('+aeAgo(r.at)+')) - sales of '+(r.days||[]).map(aeDay).join(', ')+(r.ok ? ' - '+aeCnt(r) : '')+'</b>'+(r.ok ? '' : ' <span class="muted">'+(r.hid ? 'reason: see EMI upload' : escH(r.msg || ''))+'</span>')+' '+aeDl(r))
    + (d.on ? '' : ' <b class="red">Automatic upload is OFF</b>') + msg);
  var tw = AE.box.querySelector('.tblwrap'), top = tw ? tw.scrollTop : 0;
  AE.box.innerHTML = '<div><b>EMI upload automation status</b> <span class="muted">(newest first; automatic upload is '+(d.on ? 'ON' : 'OFF')+'; downloads ask for the password)</span> '+aeOldTxt()+more+(AE.tok ? ' <button class="btn2" style="padding:3px 8px;font-size:12px" onclick="GWEMI.Forget()" title="Clear the saved login for downloads on this browser">Forget saved login</button>' : '')+'</div>'+msg
    + ((d.runs||[]).length ? '<div class="tblwrap" style="max-height:260px;overflow:auto"><table class="tbl"><thead><tr><th class="l">When</th><th class="l">Sales of</th><th class="l">Result</th><th>Rows</th><th>Imported</th><th>Skipped</th><th>Errors</th><th class="l">Download to check</th></tr></thead><tbody>'
      + d.runs.map(function(x){ var n = function(v){ return x.ok || x.total ? v : '-'; }, w = { retry:'try again', redo:'once more', sunday:'Sunday check', test:'test' }[x.why];
          return '<tr><td class="l">'+aeWhen(x.at)+(w ? ' <span class="muted">('+w+')</span>' : '')+'</td><td class="l">'+(x.days||[]).map(aeDay).join(', ')+'</td><td class="l">'+(x.ok ? '&#9989; successful' : '&#10060; <b class="red"'+(x.hid ? '' : ' title="'+escH(x.msg)+'"')+'>FAILED</b>'+(x.msg ? ' <span class="muted">'+escH(x.msg.slice(0,60))+'</span>' : ''))+'</td><td>'+(x.rows||0)+'</td><td>'+n(x.imported)+'</td><td>'+n(x.skipped)+'</td><td>'+n(x.errors)+'</td><td class="l" style="white-space:nowrap">'+aeDl(x)+'</td></tr>'; }).join('')+'</tbody></table></div>'
      : '<p class="muted">The history starts with the first upload.</p>');
  if (top) AE.box.querySelector('.tblwrap').scrollTop = top;
}
function aeDraw(){ if (AE.mini){ aeMini(); return; }
  var d = AE.d, last = (d.runs||[])[0], dis = AE.busy ? ' disabled' : '';
  var lastBox = !last ? '<div class="big2 mut">No automatic upload yet.'+(d.on ? ' The first one runs at the next morning sync.' : '')+'</div>'
    : last.ok ? '<div class="big2 ok"><b class="grn">&#10003; Sync and IMEI upload successful</b><div style="font-size:13px;margin-top:4px">'+aeWhen(last.at)+' &middot; sales of '+(last.days||[]).map(aeDay).join(', ')+' &middot; '+(last.rows ? last.rows+' row(s) uploaded: '+last.imported+' imported, '+last.skipped+' skipped, '+last.errors+' error(s)'+(last.msg ? '<br>'+escH(last.msg) : '') : escH(last.msg || 'no EMI orders'))+'</div>'+(aeDl(last) ? '<div style="margin-top:8px"><b style="font-size:12.5px">Download to check:</b> '+aeDl(last)+'</div>' : '')+'</div>'
    : '<div class="big2 bad"><b class="red">&#10007; Auto EMI upload failed</b><div style="font-size:13px;margin-top:4px">'+aeWhen(last.at)+' &middot; '+(last.days||[]).map(aeDay).join(', ')+' &middot; '+(last.hid ? 'the reason shows after Refresh with the password' : escH(last.msg || 'unknown error'))+(/net::ERR_|ERR_CONNECTION/.test(last.msg || '') ? '<br><b>The shop site could not be reached from that GitHub server - the next morning sync (or its retry on another server) tries again by itself.</b>' : '')+'</div>'+(aeDl(last) ? '<div style="margin-top:8px"><b style="font-size:12.5px">Download to check:</b> '+aeDl(last)+'</div>' : '')
      + '<div style="margin-top:10px"><button class="btn2 pri" onclick="GWEMI.Do(\'run\')"'+dis+(d.force ? ' title="Already waiting for the next sync"' : '')+'>&#8635; Try again'+(d.force ? ' (waiting)' : '')+'</button></div></div>';
  AE.box.innerHTML = '<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center">'+aeHead()+aeOldTxt()+'<div style="display:flex;gap:6px"><button class="btn2" onclick="GWEMI.Do(\'ref\')"'+dis+' title="Asks for the password">&#8635; Refresh</button>'+(AE.tok ? '<button class="btn2" onclick="GWEMI.Forget()" title="Clear the saved login for downloads on this browser">Forget saved login</button>' : '')+'</div></div>'
    + '<p class="sub">Every morning sync (Monday to Saturday) uploads yesterday\'s EMI IMEIs from the 3112 sales report to EZY EMI &rsaquo; IMEI imports on the ecommerce site, with Dry run off - the same file as Manual upload. Every run keeps its files: download the day\'s 3112 report and the exact EMI file it sent from the box below or the History. If it fails it tries once more at the next sync that morning (before 12 noon); after that use Try again. Missed days are picked up the next morning.</p><p class="sub" style="margin-top:-4px">&#128274; Anyone can look and this page updates by itself. On / Off, Refresh, Run it now and Try again ask for the password every time.</p>'
    + '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b style="font-size:13px">Automatic upload every day:</b><button class="chip'+(d.on ? ' on' : '')+'" onclick="GWEMI.Do(\'on\')"'+dis+'>On</button><button class="chip'+(!d.on ? ' on' : '')+'" onclick="GWEMI.Do(\'off\')"'+dis+'>Off</button>'
    + '<span style="font-size:12.5px;color:var(--mut)">'+(d.last ? 'Uploaded up to the sales of '+aeDay(d.last) : 'Nothing uploaded yet')+'</span></div>'
    + (AE.msg ? '<div style="font-size:13px;margin-top:10px">'+AE.msg+'</div>' : '') + (AE.busy ? '<div style="font-size:13px;margin-top:10px;color:var(--mut)">Working...</div>' : '')
    + aeProg()
    + lastBox
    + (last && last.ok ? '<div style="margin:-4px 0 12px"><button class="btn2" onclick="GWEMI.Do(\'run\')"'+dis+' title="Upload the days not uploaded yet again now">&#8635; Run it now</button></div>' : '')
    + '<div style="font-weight:600;margin:6px 0 6px">History</div><div class="tw"><table><thead><tr><th>When</th><th class="l">Sales of</th><th class="l">Result</th><th>Rows</th><th>Imported</th><th>Skipped</th><th>Errors</th><th class="l">Download to check</th></tr></thead><tbody>'
    + ((d.runs||[]).map(function(r){ return '<tr><td>'+aeWhen(r.at)+(r.why==='retry' ? ' <span style="color:var(--mut)">(try again)</span>' : r.why==='redo' ? ' <span style="color:var(--mut)">(once more)</span>' : r.why==='sunday' ? ' <span style="color:var(--mut)">(Sunday check)</span>' : r.why==='test' ? ' <span style="color:var(--mut)">(test)</span>' : '')+'</td><td class="l">'+(r.days||[]).map(aeDay).join(', ')+'</td><td class="l">'+(r.ok ? '<span class="grn">&#10003; OK</span>'+(r.msg ? ' <span style="color:var(--mut)">'+escH(r.msg)+'</span>' : '') : '<span class="red" title="'+(r.hid ? 'Refresh with the password to see the reason' : escH(r.msg||''))+'">&#10007; '+escH((r.msg||'failed').slice(0,60))+'</span>')+'</td><td>'+(r.rows||0)+'</td><td>'+(r.ok||r.total ? r.imported : '-')+'</td><td>'+(r.ok||r.total ? r.skipped : '-')+'</td><td>'+(r.ok||r.total ? r.errors : '-')+'</td><td class="l" style="white-space:nowrap">'+aeDl(r)+'</td></tr>'; }).join('') || '<tr><td colspan="8" style="text-align:left;color:var(--mut)">No runs yet.</td></tr>')
    + '</tbody></table></div><p style="font-size:12px;color:var(--mut);margin:12px 0 0">Only counts are kept on this website. The downloads come from your private, encrypted files on the Google Sheet (the 3112 lines of that day, and the exact EMI file the sync converted and sent) - they are made in your browser and never saved on this website.</p>';
}
var st = document.createElement('style'); st.textContent = `.gwemi .btn2{font:inherit;font-size:13px;font-weight:600;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:9px;padding:8px 14px;cursor:pointer}.gwemi .btn2.pri{background:var(--brand);border-color:var(--brand);color:#fff}.gwemi .btn2:disabled,.gwemi .chip:disabled{opacity:.5;cursor:default}
.gwemi .chip{font:inherit;font-size:13px;font-weight:600;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:999px;padding:7px 16px;cursor:pointer}.gwemi .chip.on{background:var(--brand);border-color:var(--brand);color:#fff}
.gwemi h2{font-size:16px;margin:0 0 4px}.gwemi .sub{color:var(--mut);font-size:13px;margin:0 0 14px;line-height:1.5}.gwemi .red{color:var(--red)}.gwemi .grn{color:var(--green)}
.gwemi .big2{border-radius:12px;padding:14px 16px;margin:12px 0;font-size:14px;line-height:1.5}.gwemi .big2.ok{background:color-mix(in srgb,var(--green) 12%,transparent);border:1px solid var(--green)}.gwemi .big2.bad{background:color-mix(in srgb,var(--red) 10%,transparent);border:1px solid var(--red)}.gwemi .big2.mut{background:var(--soft);border:1px solid var(--line)}
.gwemi .tw{overflow:auto}.gwemi .tw table{width:100%;border-collapse:collapse;font-size:12.5px}.gwemi .tw th,.gwemi .tw td{padding:7px 6px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}.gwemi .tw th{color:var(--mut);font-size:11px;text-transform:uppercase;}.gwemi .tw th:first-child,.gwemi .tw td:first-child,.gwemi .tw td.l,.gwemi .tw th.l{text-align:left}`; document.head.appendChild(st);
return { need:aeNeed, Do:aeDo, Forget:aeForget, Start:aeStart, Sales:aeSales, File:aeFile, AskGo:aeAskGo, AskNo:aeAskNo,
  show: function(box, mini){ AE.box = box; AE.mini = !!mini; box.classList.add('gwemi');
    if (!AE.d){ AE.tok = aeTokGet(); var k = aeKept(); if (k){ aeTake(k.j); AE.at = k.t; if (Date.now() - k.t >= 180000 || AE.tok) AE.old = 1; } }   // under 3 minutes old: not asked again, so opening pages does not load the Sheet
    if (AE.d){ aeDraw(); if (AE.old) aePoll(); } else aeStart(); },
  warm: aeWarm,
  see: function(v){ var was = AE.see; AE.see = v; if (v && !was && AE.d && Date.now() - (AE.at||0) > 60000) aePoll(); } };
})();
