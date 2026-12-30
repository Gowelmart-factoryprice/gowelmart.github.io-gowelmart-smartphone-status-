// Only for the camera app (this folder): lets it open without internet. Always asks the website first, so a new version is never missed; the kept copy is used only without an answer.
// No photo, position or key is ever stored here.
var BOX = 'gwcam-1', FILES = ['./', 'install.js', 'app.webmanifest', 'icon-192.png'];
self.addEventListener('install', function(e){ self.skipWaiting(); e.waitUntil(caches.open(BOX).then(function(c){ return c.addAll(FILES); })); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function(e){
  var u = e.request.url.split(/[?#]/)[0], S = self.registration.scope; if (e.request.method !== 'GET' || FILES.map(function(f){ return new URL(f, S).href; }).indexOf(u) < 0) return;
  e.respondWith(caches.open(BOX).then(function(c){
    var kept = function(){ return c.match(u); }, net = fetch(e.request).then(function(r){ if (r.ok && !r.redirected) c.put(u, r.clone()); return r; });
    var late = new Promise(function(ok){ setTimeout(ok, 4000); }).then(kept).then(function(r){ return r || net; });
    return Promise.race([net, late]).catch(function(x){ return kept().then(function(r){ if (r) return r; throw x; }); });
  }));
});
