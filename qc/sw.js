// Only for the installed phone page (folder qc/): takes photos that another app shares to it, keeps them on this phone until the page picks them up, and opens the page.
// It touches nothing else: no page and no file of the website is stored or answered from here.
var BOX = 'gwq-shared';
self.addEventListener('install', function(){ self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function(e){
  var u = new URL(e.request.url); if (e.request.method !== 'POST' || u.href.split('?')[0] !== new URL('share', self.registration.scope).href) return;
  e.respondWith(e.request.formData().then(function(d){
    var F = d.getAll('photos').filter(function(f){ return f && f.size; }).slice(0, 10);
    return caches.delete(BOX).then(function(){ return caches.open(BOX); }).then(function(c){
      return Promise.all(F.map(function(f, i){ return c.put(new URL('shared-'+i, self.registration.scope).href, new Response(f, { headers:{ 'Content-Type':f.type || 'image/jpeg', 'x-name':encodeURIComponent(f.name || 'photo.jpg'), 'x-time':String(f.lastModified || Date.now()) } })); })); }).then(function(){ return F.length ? '1' : '0'; });
  }).catch(function(){ return '0'; }).then(function(n){ return Response.redirect(new URL('./?shared='+n, self.registration.scope).href, 303); }));
});
