/* "Install as app" for the main site (menu.js) and the purchase phone page (qc/): the browser's own question where there is one, else short steps for exactly this browser.
   GWInstall({ name, share, link, other }): name = the app's name, share = it also takes shared photos, link = the address to open or copy (with the private part after the #), other = manifest of the other app of this site,
   ev = the browser's offer if it has come, take = the same, used up */
window.GWInstall = function (o) {
  var U = navigator.userAgent, D = document, E = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var ios = /iPhone|iPad|iPod/.test(U) || /Macintosh/.test(U) && navigator.maxTouchPoints > 1, and = /Android/.test(U), link = o.link || location.href, N = '<b>' + E(o.name) + '</b>';
  var inApp = /; wv\)|FBAN|FBAV|Instagram|WhatsApp|Line\/|Snapchat|MicroMessenger/.test(U) || ios && !/Safari\//.test(U);
  var kind = inApp ? 'app' : ios ? 'ios' : /SamsungBrowser/.test(U) ? 'sam' : /EdgA?\//.test(U) ? and ? 'edga' : 'edge' : /Firefox|FxiOS/.test(U) ? and ? 'ffa' : 'ff' : /MiuiBrowser|XiaoMi|UCBrowser|OPR\/|OPT\/|HeyTapBrowser|VivoBrowser|HuaweiBrowser|DuckDuckGo|YaBrowser|Brave/i.test(U) ? and ? 'otha' : 'chrome' : /Chrome\//.test(U) ? and ? 'chra' : 'chrome' : /Safari\//.test(U) && /Macintosh/.test(U) ? 'mac' : and ? 'otha' : 'ff';
  var toChrome = and ? '<a class="b go" id="giC" href="' + E('intent://' + link.replace(/^https?:\/\//, '') + '#Intent;scheme=' + location.protocol.replace(':', '') + ';package=com.android.chrome;end') + '">Open in Chrome</a>' : '', copy = '<button type="button" class="b" id="giL">Copy link</button>';
  // what can be told from here: an old Chrome, or a page opened from another app; Incognito and profiles cannot be seen
  var ver = +(U.match(/Chrome\/(\d+)/) || [])[1] || 0, ref = /^android-app:/.test(D.referrer) && !/com\.android\.chrome|googlequicksearch|launcher/i.test(D.referrer), same = 'Without the app everything works the same in the browser' + (o.share ? ', with <b>Take photo</b> and <b>Choose photo</b>.' : '.');
  var S = {
    chra: ver && ver < 108 ? ['This phone has an old Chrome (version ' + ver + ').', ['Update Chrome in the <b>Play Store</b>.', 'Open this page again and tap <b>Install</b>.'], same, '']
      : ref ? ['This page is open inside another app, where Install is missing.', ['Tap <b>Open in Chrome</b>.', 'Tap <b>Install</b> there.'], '', toChrome + copy]
      : ['Do it from Chrome\'s menu:', ['Tap <b>&#8942;</b> at the top right.', 'Tap <b>Add to home screen</b>, then <b>Install</b>.'],
        '<details><summary>Install is not there?</summary><ul><li><b>&#10005;</b> at the top left: the page is inside another app. Tap Open in Chrome.</li><li>Incognito tab: use a normal one.</li><li>Already installed: look in the list of all apps.</li><li>Only a shortcut: update Chrome and Google Play services.</li><li>Second user or work profile: use the main one.</li></ul>' + same + '</details>', toChrome + copy],
    sam: ['In Samsung Internet:', ['Tap <b>&#9776;</b> at the bottom right.', 'Tap <b>Add page to</b>, then <b>Home screen</b>.'], '', toChrome + copy],
    edga: ['In Edge:', ['Tap the menu at the bottom.', 'Tap <b>Add to phone</b>, then <b>Install</b>.'], '', toChrome + copy],
    ffa: ['In Firefox:', ['Tap <b>&#8942;</b>.', 'Tap <b>Install</b> or <b>Add to Home screen</b>.'], '', toChrome + copy],
    otha: ['This browser may not be able to install it. Chrome can:', ['Tap <b>Open in Chrome</b>.', 'Tap <b>Install</b> there.'], '', toChrome + copy],
    app: ['This page is open inside another app. It has to be in ' + (ios ? 'Safari' : 'Chrome') + ' first:', [and ? 'Tap <b>Open in Chrome</b>.' : 'Tap <b>Copy link</b> and paste it in Safari.', 'Tap <b>Install</b> there.'], '', toChrome + copy],
    ios: ['On an iPhone or iPad:', ['Tap the Share button (a square with an arrow up).', 'Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.'], '', ''],
    chrome: ['On the PC:', ['Look for the install sign at the right end of the address bar and click it.', 'Or click <b>&#8942;</b> &rsaquo; <b>Cast, save and share</b> &rsaquo; <b>Install page as app</b>.'], '', ''],
    edge: ['In Edge on the PC:', ['Click <b>&#8943;</b> at the top right.', 'Click <b>Apps</b> (or <b>More tools</b> &rsaquo; <b>Apps</b>) &rsaquo; <b>Install this site as an app</b>.'], '', ''],
    mac: ['In Safari on the Mac:', ['Open the <b>File</b> menu.', 'Click <b>Add to Dock</b>.'], '', ''],
    ff: ['This browser cannot install it. Chrome and Edge can:', ['Copy the link and open it in Chrome or Edge.', 'Click <b>Install as app</b> there.'], '', copy]
  }[kind];
  var old = D.getElementById('gwIns'); if (old) old.remove(); var box = D.createElement('div'); box.id = 'gwIns'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Install as app');
  var dark = D.documentElement.getAttribute('data-theme') === 'dark' || !D.documentElement.getAttribute('data-theme') && window.matchMedia('(prefers-color-scheme: dark)').matches, was = D.activeElement;
  var shut = function () { box.remove(); D.removeEventListener('keydown', key, true); if (was && was.focus) was.focus(); }, key = function (e) { if (e.key === 'Escape') { e.stopPropagation(); shut(); } };
  var own1 = 0;
  function draw(head, steps, note, btn) {
    box.innerHTML = '<style>#gwIns{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(2,6,23,.6);font-family:system-ui,Segoe UI,Roboto,Arial,sans-serif}#gwIns .w{box-sizing:border-box;width:100%;max-width:360px;max-height:100%;overflow:auto;padding:16px 18px 18px;border-radius:18px;font-size:15px;line-height:1.45;text-align:left;' + (dark ? 'background:#131c2e;color:#e6edf7;border:1px solid #2b3a55' : 'background:#fff;color:#1f2937;border:1px solid #e5e7eb') + '}'
      + '#gwIns .h{display:flex;align-items:center;gap:10px;margin:0 -6px 10px 0}#gwIns .h img{width:38px;height:38px;border-radius:9px;flex:none}#gwIns .h b{flex:1;font-size:17px}#gwIns #giX{width:40px;height:40px;border:0;border-radius:10px;background:none;color:inherit;font-size:20px;line-height:1;cursor:pointer;opacity:.75}#gwIns p{margin:0}#gwIns ol{margin:8px 0 0;padding-left:22px}#gwIns li{margin:4px 0}#gwIns .n{margin-top:10px;font-size:13.5px;color:' + (dark ? '#a3b1c6' : '#5b6675') + '}#gwIns summary{cursor:pointer;font-weight:600;padding:4px 0}#gwIns ul{margin:4px 0 8px;padding-left:18px}'
      + '#gwIns .bs{margin-top:14px}#gwIns .b{width:100%;min-height:46px;display:flex;align-items:center;justify-content:center;padding:0 14px;box-sizing:border-box;border:0;border-radius:12px;font:700 15px system-ui,Segoe UI,Roboto,Arial,sans-serif;text-decoration:none;cursor:pointer;color:inherit;background:none}#gwIns .b+.b{margin-top:4px}#gwIns .b:not(.go){min-height:40px;font-weight:600;font-size:14px;opacity:.85}#gwIns .go{background:#0f766e;color:#fff}#gwIns .go[disabled]{opacity:.6;cursor:default}</style>'
      + '<div class="w"><div class="h"><img alt="" src="' + E(o.icon) + '"><b>Install ' + E(o.name) + '</b><button type="button" id="giX" aria-label="Close">&#10005;</button></div><p>' + head + '</p>' + (steps.length ? '<ol><li>' + steps.join('</li><li>') + '</li></ol>' : '') + (note ? '<div class="n">' + note + '</div>' : '')
      + (o.share && steps.length && !own1 ? '<p class="n">' + (ios ? 'On an iPhone, add photos with Take photo or Choose photo.' : 'Only the installed app can receive photos from GPS Map Camera.') + '</p>' : '')
      + (btn ? '<div class="bs">' + btn + '</div>' : '') + '</div>'; D.getElementById('giX').focus({ preventScroll: true });
  }
  // Chrome makes its offer only after a tap and about 30 seconds on the page: wait for it here, then one press opens its question
  var tm = 0, auto = o.ev && !ref && /^(chra|chrome|edge|edga|sam)$/.test(kind) && !(ver && ver < 108), steps = function () { draw(S[0], S[1], S[2], S[3]); };
  function look() {
    if (!box.isConnected) return clearInterval(tm); if (o.ev()) { clearInterval(tm); return draw('Ready.', [], '', '<button type="button" class="b go" id="giN">Install</button>'); }
    var s = Math.ceil(34 - performance.now() / 1000), n = D.getElementById('giS'); if (n) { if (s <= 0) steps(); else n.textContent = s; }
  }
  D.body.appendChild(box); if (auto && performance.now() < 33000) draw('The first time, the browser needs about half a minute before it allows this.', [], '', '<button type="button" class="b go" disabled>Ready in&nbsp;<span id="giS">' + Math.ceil(34 - performance.now() / 1000) + '</span>&nbsp;s</button><button type="button" class="b" id="giH">Do it by hand</button>'); else steps(); if (auto) tm = setInterval(look, 500); D.addEventListener('keydown', key, true);
  box.addEventListener('click', function (e) {
    var t = e.target; if (t === box || t.id === 'giX') return shut(); if (t.id === 'giN') { var q = o.take(); shut(); if (q) q.prompt(); return; } if (t.id === 'giH') return steps(); if (t.id !== 'giL') return; var ok = function () { t.textContent = 'Copied'; };
    var hand = function () { var i = D.createElement('textarea'); i.value = link; box.appendChild(i); i.select(); try { if (D.execCommand('copy')) ok(); } catch (x) {} i.remove(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(ok, hand); else hand();
  });
  // Chrome can say whether it is installed already, and whether the other app of this site stands in the way (on Android the main site's app covers the purchase page)
  if (navigator.getInstalledRelatedApps) navigator.getInstalledRelatedApps().then(function (L) {
    if (!box.isConnected || !L.length || o.ev && o.ev()) return; clearInterval(tm); var own = L.some(function (a) { return a.url && a.url !== o.other; });
    if (own) own1 = 1; if (own) draw('It is installed already on this ' + (and ? 'phone' : 'PC') + '.', ['Open ' + N + ' from the ' + (and ? 'home screen or the list of apps.' : 'desktop or the start menu.')].concat(o.share && and ? ['To send photos to it: in GPS Map Camera tap <b>Share</b>, then <b>' + E(o.name) + '</b> (maybe under More).'] : []), '', '');
    else if (o.other && and) draw('The <b>GoWelMart Stock reports</b> app is on this phone and stands in the way of this one. Do it in this order:', ['Hold the <b>GoWelMart Stock reports</b> icon and uninstall it.', 'Open your private link again in Chrome and tap <b>Install app</b>.', 'Then install the main site again from its menu.'], '', copy);
  }).catch(function () {});
};
